// Reads what came in a command. Each function gives back a clean copy with
// only the known fields, or the reason it is refused. A field of the wrong
// shape may throw; applyCommand turns that into a refusal.
import type { RefusalReason } from '../shared/commands';
import type { Fixed } from '../shared/fixed';
import type { RegionId, SeatId, ServiceId, SiteId, TechniqueId } from '../shared/ids';
import type { AmendmentTerms, DraftTerms } from '../shared/state';
import type {
  Burden, Fallback, KitTerms, MandateTerms, Measure, OrderChange, OrderTerms, PledgeTerms, PledgeThing, Quantity, SocialProductCut, ThesisTerms,
} from '../shared/terms';
import { at, F, leads, legsOf, ONE, routeOf, type Ctx } from './base';
import { needsBuilding, waitingFor } from './buildings';

export type Checked<T> = T | RefusalReason;
/** Whether a check ended in a refusal. */
export const refused = <T>(x: Checked<T>): x is RefusalReason & Checked<T> => typeof x === 'string';

/** No order, week or store in any scenario comes near this. It keeps every sum a safe whole number. */
const MOST = 1_000_000_000;
export const isAmount = (n: unknown): n is Fixed => Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= MOST;
export const isRound = (n: unknown): n is number => Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) <= 1_000_000;
/** Whether an id names a row of a list. */
export const known = (list: readonly unknown[], n: unknown): boolean => Number.isSafeInteger(n) && (n as number) >= 0 && (n as number) < list.length;
export const isText = (t: unknown, most = 400): t is string => typeof t === 'string' && t.length <= most;
export const oneOf = <T extends string>(value: unknown, ...all: readonly T[]): value is T => all.includes(value as T);

function pattern(c: Ctx, byRound: readonly Fixed[]): Fixed[] | null {
  if (!Array.isArray(byRound) || byRound.length !== c.s.length.roundsPerYear || !byRound.every(isAmount)) return null;
  return byRound.map((n) => F(n + 0));
}

/** Goods by kind and amount, in order of the good. */
export function checkGoods(c: Ctx, goods: readonly Quantity[]): Quantity[] | null {
  if (!goods.every((q) => known(c.s.goods, q.good) && isAmount(q.amount)) || new Set(goods.map((q) => q.good)).size !== goods.length) return null;
  return goods.map((q) => ({ good: q.good, amount: q.amount })).sort((a, b) => a.good - b.good);
}

/** A mandate with its four terms. */
export function checkMandate(c: Ctx, m: MandateTerms): Checked<MandateTerms> {
  if (!known(c.s.regions, m.region) || !known(c.s.seats, m.successor)) return 'unknownId';
  if (!isAmount(m.size) || m.size === 0 || !isRound(m.endRound) || m.endRound < c.w.clock.round) return 'badAmount';
  const all = ['requisition', 'compulsoryDelivery', 'labourConscription', 'ruleByDecree', 'arrest', 'search', 'detention', 'collection'] as const;
  if (!m.functions.every((f) => oneOf(f, ...all))) return 'notPossible';
  return { region: m.region, size: m.size, endRound: m.endRound, successor: m.successor, functions: all.filter((f) => m.functions.includes(f)) };
}

/** Where a kit goes, and whether it can get there and be fitted. */
export function checkKit(c: Ctx, giver: SeatId, t: KitTerms, order: number | null): Checked<KitTerms> {
  const { s, w } = c;
  if (!known(s.kitTypes, t.kitType) || !known(s.sites, t.site) || !known(s.techniques, t.technique)) return 'unknownId';
  if (!oneOf(t.way, 'fitter', 'drawings') || !oneOf(t.custody, 'commonPlan', 'localCouncil')) return 'notPossible';
  const site = at(s.sites, t.site as SiteId);
  const technique = at(s.techniques, t.technique as TechniqueId);
  if (!site.techniques.includes(technique.id) || technique.kits.kitType !== t.kitType || !isOpen(c, technique.id)) return 'notPossible';
  const there = w.kits.filter((k) => k.site === site.id && k.technique !== null && k.status !== 'wornOut').length
    + w.orders.filter((o) => o.id !== order && o.status === 'running' && o.terms.kind === 'kit' && o.terms.site === site.id
      && !w.kits.some((k) => k.site === site.id && k.technique !== null)).length;
  if (there >= site.kitSlots) return 'slotTaken';
  const home = at(s.seats, giver).regions;
  const base: Omit<KitTerms, 'service'> = { kind: 'kit', kitType: t.kitType, site: site.id, technique: technique.id, way: t.way, custody: t.custody };
  if (needsBuilding(c, technique.id)) {
    // The card comes with a building, so the kit goes to a building project: the one named, or the first that nobody has sent one to.
    const waiting = waitingFor(c, site.id, technique.id);
    const taken = (id: number) => w.orders.some((o) => o.id !== order && o.status === 'running' && o.terms.kind === 'kit' && o.terms.project === id);
    const project = t.project === undefined ? waiting.find((p) => !taken(p.id)) ?? waiting[0] : waiting.find((p) => p.id === t.project);
    if (!project) return 'notPossible';
    base.project = project.id;
  } else if (t.project !== undefined) return 'notPossible';
  if (t.service === null) return home.includes(site.region) ? { ...base, service: null } : 'notPossible';
  if (!known(s.services, t.service)) return 'unknownId';
  const service = t.service;
  return home.some((r) => legsOf(c, service, r, site.region)) ? { ...base, service } : 'notPossible';
}

/** Whether a technique is on the table: from the start, or opened by an accepted proposal. */
export function isOpen(c: Ctx, technique: TechniqueId): boolean {
  return at(c.s.techniques, technique).open || c.w.proposals.some((p) => p.status === 'accepted'
    && c.s.proposals.some((d) => d.key === p.key && d.effect.kind === 'opensTechnique' && d.effect.technique === technique));
}

/** Both cuts of the social product add up to one. */
export function checkCut(cut: SocialProductCut): Checked<SocialProductCut> {
  const { replacement, expansion, reserves, consumption, administration, commonServices, support, shares, toMeansOfProduction } = cut;
  const all = [replacement, expansion, reserves, consumption, administration, commonServices, support, shares, toMeansOfProduction];
  if (!all.every((n) => isAmount(n) && n <= ONE)) return 'badAmount';
  if (replacement + expansion + reserves + consumption !== ONE || administration + commonServices + support + shares !== ONE) return 'badAmount';
  return { replacement, expansion, reserves, consumption, administration, commonServices, support, shares, toMeansOfProduction };
}

/** Terms of an order this giver could carry. */
export function checkTerms(c: Ctx, giver: SeatId, t: OrderTerms, order: number | null): Checked<OrderTerms> {
  const { s, w } = c;
  const region = (r: RegionId) => known(s.regions, r);
  switch (t.kind) {
    case 'delivery': case 'travel': {
      if (!region(t.from) || !region(t.to) || !known(s.services, t.service)) return 'unknownId';
      if (!leads(w, giver, t.from)) return 'notYourSeat';
      if (!legsOf(c, t.service, t.from, t.to)) return 'notPossible';
      const byRound = pattern(c, t.byRound);
      if (!byRound) return 'badAmount';
      if (t.kind === 'travel') {
        return isText(t.who, 60) ? { kind: 'travel', who: t.who, from: t.from, to: t.to, service: t.service, byRound } : 'notPossible';
      }
      if (!known(s.goods, t.good)) return 'unknownId';
      if (at(s.goods, t.good).source !== 'process' || w.commonRules.noCollectionIn.includes(t.from)) return 'notPossible';
      return { kind: 'delivery', good: t.good, from: t.from, to: t.to, service: t.service, byRound };
    }
    case 'kit': return checkKit(c, giver, t, order);
    case 'crewLoan': {
      if (!known(s.groups, t.group) || !region(t.to) || (t.skill !== null && !known(s.skills, t.skill))) return 'unknownId';
      const group = at(s.groups, t.group);
      if (!leads(w, giver, group.region)) return 'notYourSeat';
      if (group.region === t.to) return 'notPossible';
      const have = t.skill === null ? group.crews.women + group.crews.men
        : at(w.groups, t.group).skills.reduce((n, k) => n + (k.skill === t.skill ? k.crews : 0), 0);
      const lent = w.orders.reduce((n, o) => n + (o.id !== order && o.status === 'running' && o.terms.kind === 'crewLoan' && o.terms.group === t.group ? o.terms.crews : 0), 0);
      if (!isAmount(t.crews) || t.crews + lent > have) return 'badAmount';
      return { kind: 'crewLoan', group: t.group, skill: t.skill, to: t.to, crews: t.crews };
    }
    case 'freeGood':
      if (!known(s.goods, t.good) || !t.regions.every(region)) return 'unknownId';
      return { kind: 'freeGood', good: t.good, regions: [...new Set(t.regions)].sort((a, b) => a - b) };
    case 'workingDay': return isAmount(t.maxShifts) && t.maxShifts > 0 ? { kind: 'workingDay', maxShifts: t.maxShifts } : 'badAmount';
    case 'socialProduct': {
      const cut = checkCut(t.cut);
      return refused(cut) ? cut : { kind: 'socialProduct', cut };
    }
    case 'tradeRule': return known(s.goods, t.good) ? { kind: 'tradeRule', good: t.good, allowed: t.allowed === true } : 'unknownId';
    case 'custodyRule': return oneOf(t.custody, 'commonPlan', 'localCouncil') ? { kind: 'custodyRule', custody: t.custody } : 'notPossible';
    case 'cancelClaim': return known(s.claims, t.claim) ? { kind: 'cancelClaim', claim: t.claim } : 'unknownId';
    case 'collectionBan': return region(t.region) ? { kind: 'collectionBan', region: t.region } : 'unknownId';
    case 'ecologyLimit':
      if (!known(s.stocks, t.stock) || !region(t.region)) return 'unknownId';
      return isAmount(t.perYear) ? { kind: 'ecologyLimit', stock: t.stock, region: t.region, perYear: t.perYear } : 'badAmount';
    case 'votingRule': return oneOf(t.rule, 'onePerDelegation', 'byPopulation') ? { kind: 'votingRule', rule: t.rule } : 'notPossible';
    case 'power': {
      if (!known(s.powers, t.power)) return 'unknownId';
      if (!oneOf(t.action, 'invoke', 'extend', 'retire')) return 'notPossible';
      const mandate = checkMandate(c, t.mandate);
      return refused(mandate) ? mandate : { kind: 'power', power: t.power, action: t.action, mandate };
    }
    // Exchange by a route, forces, relief, settlements, offices and the planners' own technique wait for the scenarios that use them.
    default: return 'notPossible';
  }
}

/** Kinds of order that bind everyone, and so need a Congress. */
export const bindsAll = (t: OrderTerms): boolean => t.kind !== 'delivery' && t.kind !== 'travel' && t.kind !== 'kit' && t.kind !== 'crewLoan';

function checkThing(c: Ctx, giver: SeatId, t: PledgeThing): Checked<PledgeThing> {
  const { s, w } = c;
  switch (t.kind) {
    case 'goods':
      if (!known(s.goods, t.good) || !known(s.regions, t.from) || !known(s.regions, t.to) || !known(s.services, t.service)) return 'unknownId';
      if (!leads(w, giver, t.from)) return 'notYourSeat';
      if (!legsOf(c, t.service, t.from, t.to) || at(s.goods, t.good).lasts !== 'stored') return 'notPossible';
      if (!isAmount(t.amount) || t.amount === 0) return 'badAmount';
      return { kind: 'goods', good: t.good, amount: t.amount, from: t.from, to: t.to, service: t.service };
    case 'shifts':
      if (!known(s.regions, t.to) || (t.skill !== null && !known(s.skills, t.skill))) return 'unknownId';
      return isAmount(t.shifts) && t.shifts > 0 ? { kind: 'shifts', skill: t.skill, shifts: t.shifts, to: t.to } : 'badAmount';
    case 'seats':
      if (!known(s.services, t.service)) return 'unknownId';
      return isAmount(t.seats) && t.seats > 0 ? { kind: 'seats', seats: t.seats, service: t.service } : 'badAmount';
    case 'training':
      if (!known(s.skills, t.skill) || !known(s.regions, t.region)) return 'unknownId';
      return isAmount(t.crews) && t.crews > 0 ? { kind: 'training', skill: t.skill, crews: t.crews, region: t.region } : 'badAmount';
    case 'kit':
      if (!known(s.kitTypes, t.kitType) || !known(s.sites, t.site)) return 'unknownId';
      return at(s.sites, t.site).kitSlots > 0 ? { kind: 'kit', kitType: t.kitType, site: t.site } : 'notPossible';
    default: return 'notPossible';
  }
}

function checkFallback(c: Ctx, giver: SeatId, f: Fallback): Checked<Fallback> {
  const { s, w } = c;
  switch (f.kind) {
    case 'openReserve':
      if (!known(s.sites, f.site) || !known(s.goods, f.good)) return 'unknownId';
      if (!leads(w, giver, at(s.sites, f.site).region)) return 'notYourSeat';
      return isAmount(f.amount) ? { kind: 'openReserve', site: f.site, good: f.good, amount: f.amount } : 'badAmount';
    case 'shifts':
      if (!known(s.regions, f.to)) return 'unknownId';
      return isAmount(f.shifts) ? { kind: 'shifts', shifts: f.shifts, to: f.to } : 'badAmount';
    case 'nextKit': return known(s.sites, f.site) ? { kind: 'nextKit', site: f.site } : 'unknownId';
    case 'firstAppeal': return { kind: 'firstAppeal' };
    default: return 'notPossible';
  }
}

/** The stretches and room a pledge needs in its due round. */
export function pledgeRoom(c: Ctx, p: PledgeTerms): { service: ServiceId; legs: readonly number[]; slots: number; seats: number } | null {
  const t = p.thing;
  if (t.kind === 'goods') return { service: t.service, legs: legsOf(c, t.service, t.from, t.to) ?? [], slots: t.amount, seats: 0 };
  if (t.kind === 'seats') return { service: t.service, legs: routeOf(c, t.service), slots: 0, seats: t.seats };
  return null;
}

/** A promise that could be kept: a giver, a due round still ahead, and room on the train. */
export function checkPledge(c: Ctx, p: PledgeTerms): Checked<PledgeTerms> {
  const { s, w } = c;
  if (!known(s.seats, p.giver) || !known(s.seats, p.recipient)) return 'unknownId';
  if (p.giver === p.recipient) return 'notPossible';
  if (!isRound(p.dueRound) || p.dueRound < w.clock.round || (s.length.years !== null && p.dueRound >= s.length.years * s.length.roundsPerYear)) return 'badAmount';
  const thing = checkThing(c, p.giver, p.thing);
  if (refused(thing)) return thing;
  const fallback = checkFallback(c, p.giver, p.fallback);
  if (refused(fallback)) return fallback;
  const clean: PledgeTerms = { giver: p.giver, recipient: p.recipient, thing, dueRound: p.dueRound, fallback };
  const wants = pledgeRoom(c, clean);
  if (wants) {
    const service = at(s.services, wants.service);
    for (const path of wants.legs) {
      const held = at(w.paths, path).reserved.filter((r) => r.round === p.dueRound);
      const slots = held.reduce((n, r) => n + r.slots, 0) + wants.slots;
      const seats = held.reduce((n, r) => n + r.seats, 0) + wants.seats;
      const def = at(s.paths, path);
      if (slots > (w.works ? at(w.paths, path).freightSlots : def.freightSlots) || seats > def.passengerSeats || wants.slots > service.freightSlots || wants.seats > service.passengerSeats) return 'slotTaken';
    }
  }
  return clean;
}

/** One change to the standing commitments. */
export function checkChange(c: Ctx, x: OrderChange): Checked<OrderChange> {
  const { s, w } = c;
  if (!known(s.seats, x.giver) || (x.recipient !== null && !known(s.seats, x.recipient))) return 'unknownId';
  if (x.order === null && x.terms === null) return 'notPossible';
  if (x.order !== null) {
    const o = w.orders.find((y) => y.id === x.order);
    if (!o) return 'unknownId';
    if (o.status === 'ended') return 'notPossible';
    if (x.terms !== null && x.terms.kind !== o.terms.kind) return 'notPossible';
  }
  if (!isRound(x.firstRound) || (x.lastRound !== null && (!isRound(x.lastRound) || x.lastRound < x.firstRound))) return 'badAmount';
  if (x.terms !== null && x.firstRound < w.clock.round && x.lastRound !== null && x.lastRound < w.clock.round) return 'roundGone';
  let terms: OrderTerms | null = null;
  if (x.terms !== null) {
    const checked = checkTerms(c, x.giver, x.terms, x.order);
    if (refused(checked)) return checked;
    terms = checked;
  }
  return { order: x.order, terms, giver: x.giver, recipient: x.recipient, firstRound: x.firstRound, lastRound: x.lastRound };
}

function checkBurden(c: Ctx, b: Burden): Checked<Burden> {
  if (!known(c.s.seats, b.seat) || (b.group !== null && !known(c.s.groups, b.group))) return 'unknownId';
  if (b.group !== null && !leads(c.w, b.seat, at(c.s.groups, b.group).region)) return 'notYourSeat';
  const goods = checkGoods(c, b.goods);
  if (!goods || !isAmount(b.shifts)) return 'badAmount';
  return { seat: b.seat, group: b.group, shifts: b.shifts, goods };
}

/** Checks each of a list and stops at the first refusal. */
function each<T>(list: readonly T[], check: (x: T) => Checked<T>): T[] | RefusalReason {
  if (!Array.isArray(list) || list.length > 40) return 'limitReached';
  const out: T[] = [];
  for (const x of list) {
    const clean = check(x);
    if (refused(clean)) return clean;
    out.push(clean);
  }
  return out;
}

/** A draft as it can be tabled. */
export function checkDraft(c: Ctx, d: DraftTerms): Checked<DraftTerms> {
  if (!isText(d.title, 200) || d.title.length === 0) return 'notPossible';
  const changes = each(d.changes, (x) => checkChange(c, x));
  if (typeof changes === 'string') return changes;
  const named = changes.filter((x) => x.order !== null).map((x) => x.order);
  if (new Set(named).size !== named.length || changes.length === 0) return 'notPossible';
  const burdens = each(d.burdens, (x) => checkBurden(c, x));
  if (typeof burdens === 'string') return burdens;
  const pledges = each(d.pledges, (x) => checkPledge(c, x));
  if (typeof pledges === 'string') return pledges;
  return { title: d.title, changes, burdens, pledges };
}

/** An amendment: one order and its compensation. */
export function checkAmendment(c: Ctx, a: AmendmentTerms): Checked<AmendmentTerms> {
  const change = a.change === null ? null : checkChange(c, a.change);
  if (typeof change === 'string') return change;
  const burdens = each(a.burdens, (x) => checkBurden(c, x));
  if (typeof burdens === 'string') return burdens;
  const pledges = each(a.pledges, (x) => checkPledge(c, x));
  if (typeof pledges === 'string') return pledges;
  return change === null && burdens.length === 0 && pledges.length === 0 ? 'notPossible' : { change, burdens, pledges };
}

function checkMeasure(c: Ctx, m: Measure): Checked<Measure> {
  const { s } = c;
  switch (m.kind) {
    case 'needsMissed': case 'stock': return known(s.regions, m.region) && known(s.goods, m.good) ? { kind: m.kind, region: m.region, good: m.good } : 'unknownId';
    case 'longestWeek': return known(s.regions, m.region) ? { kind: 'longestWeek', region: m.region } : 'unknownId';
    case 'output': return known(s.sites, m.site) && known(s.goods, m.good) ? { kind: 'output', site: m.site, good: m.good } : 'unknownId';
    case 'shiftsNeeded': return known(s.sites, m.site) ? { kind: 'shiftsNeeded', site: m.site } : 'unknownId';
    case 'ecology': return known(s.stocks, m.stock) ? { kind: 'ecology', stock: m.stock } : 'unknownId';
    default: return 'notPossible';
  }
}

/** A forecast that can be judged. */
export function checkThesis(c: Ctx, t: ThesisTerms): Checked<ThesisTerms> {
  const measure = checkMeasure(c, t.measure);
  if (refused(measure)) return measure;
  const protects = t.protects === null ? null : checkMeasure(c, t.protects);
  if (typeof protects === 'string') return protects;
  if (t.control !== null && !known(c.s.sites, t.control)) return 'unknownId';
  const { years, roundsPerYear } = c.s.length;
  if (!Number.isSafeInteger(t.change) || Math.abs(t.change) > MOST || !isRound(t.dueRound) || t.dueRound < c.w.clock.round
    || (years !== null && t.dueRound >= years * roundsPerYear)) return 'badAmount';
  return { measure, change: F(t.change), dueRound: t.dueRound, protects, control: t.control, forecastsFailure: t.forecastsFailure === true };
}
