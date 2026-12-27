// Bots: delegations that play by the same commands as anyone. They read the
// reported state, try each act on a copy, and send only what would be worked.
// Order of judgement: unmet basic needs, broken signed obligations, the line's
// tie-break, the lower draft id.
import type { Act, Command, PlanningAct } from '../shared/commands';
import type { DraftId, GoodId, PathId, RegionId, SeatId, ServiceId, SiteId, TechniqueId } from '../shared/ids';
import type { AmendmentTerms, BotReason, Comparison, CongressState, DraftTerms, OrderState, WorldState } from '../shared/state';
import type { Scenario } from '../shared/scenario';
import type { DeliveryTerms, KitTerms } from '../shared/terms';
import { at, copy, F, holds, indexOf, legsOf, ONE, seatOf, type Ctx } from './base';
import { checkDraft, refused } from './check';
import { amended, mustSign, qualifies, sessionAt } from './congress';
import { comparisonOf, missedIn, openings, replay, replayDraft, valueKits, type Replay } from './planner';
import { applyPlanning } from './planning';
import { balanceRota, siteNeeds } from './rota';

/** A command, and for a vote what decided it. */
export interface BotAct { command: Command; reason?: BotReason }

// Judging.

interface Judged { id: DraftId | null; rows: Comparison; broken: number }

function judged(state: WorldState, s: Scenario, id: DraftId | null, terms: DraftTerms | null): Judged {
  const run = replayDraft(state, s, terms);
  return { id, rows: comparisonOf(run, state, terms), broken: run.trace.broken.length };
}

/** The first difference between two drafts, in the bots' fixed order. Positive when `a` is better. */
function firstDifference(s: Scenario, line: number, a: Judged, b: Judged): { reason: BotReason; better: number } {
  const said = (decidedBy: BotReason['decidedBy'], row: BotReason['row'], better: number) => ({ reason: { decidedBy, row, difference: F(Math.abs(better)) }, better });
  if (a.rows.needsMissed !== b.rows.needsMissed) return said('unmetNeeds', 'needsMissed', b.rows.needsMissed - a.rows.needsMissed);
  if (a.broken !== b.broken) return said('brokenObligations', null, (b.broken - a.broken) * ONE);
  for (const row of at(s.lines, line).tieBreak) {
    if (row === 'reserves') {
      const other = a.rows.reserves.find((q, i) => q.amount !== b.rows.reserves[i]?.amount);
      if (other) return said('linePriority', row, other.amount - (b.rows.reserves.find((q) => q.good === other.good)?.amount ?? 0));
    } else if (a.rows[row] !== b.rows[row]) return said('linePriority', row, b.rows[row] - a.rows[row]);
  }
  // Nothing differs: the lower id, and a draft before carrying on.
  return { reason: { decidedBy: 'draftOrder', row: null, difference: F(0) }, better: (b.id ?? Infinity) > (a.id ?? Infinity) ? 1 : -1 };
}

/** The best of some drafts, and what set it apart from the next best. */
function best(s: Scenario, line: number, list: readonly Judged[]): { choice: Judged | null; reason: BotReason } {
  const order = [...list].sort((a, b) => -firstDifference(s, line, a, b).better);
  const [first, second] = order;
  if (!first || !second) return { choice: first ?? null, reason: { decidedBy: 'draftOrder', row: null, difference: F(0) } };
  return { choice: first, reason: firstDifference(s, line, first, second).reason };
}

/** See PreviewVote in src/shared/sim.ts. */
export function previewVote(state: WorldState, s: Scenario, seat: SeatId, ballot: 'draftVote' | 'finalVote'): { choice: DraftId | null; reason: BotReason } {
  const sitting = state.congress;
  const { line } = at(state.seats, seat);
  const drafts = (sitting?.drafts ?? []).filter((d) => qualifies({ w: state }, d));
  if (ballot === 'finalVote') {
    const last = drafts.find((d) => d.id === sitting?.surviving) ?? (drafts.length === 1 ? drafts[0] : undefined);
    if (!last) return { choice: null, reason: { decidedBy: 'draftOrder', row: null, difference: F(0) } };
    const { choice, reason } = best(s, line, [judged(state, s, last.id, last.terms), judged(state, s, null, null)]);
    return { choice: choice?.id ?? null, reason };
  }
  const { choice, reason } = best(s, line, drafts.map((d) => judged(state, s, d.id, d.terms)));
  return { choice: choice?.id ?? null, reason };
}

// The desk: a copy of the world on which a bot tries its acts.

class Desk {
  readonly acts: BotAct[] = [];
  readonly c: Ctx;
  constructor(state: WorldState, readonly s: Scenario, readonly seat: SeatId) {
    this.c = { s, ix: indexOf(s), w: copy(state), ev: [], trace: null, bump: null };
  }
  get w(): WorldState { return this.c.w; }
  get regions(): readonly RegionId[] { return this.w.regions.filter((r) => r.seat === this.seat).map((r) => r.id); }
  /** Tries a planning act, and keeps it if it would be worked. */
  plan(act: PlanningAct): boolean {
    if (applyPlanning(this.c, this.seat, act) !== null) return false;
    this.send(act);
    return true;
  }
  send(act: Act, reason?: BotReason): void {
    const command = { seat: this.seat, round: this.w.clock.round, ...act };
    this.acts.push(reason ? { command, reason } : { command });
  }
  replay(): Replay { return replay(this.w, this.s); }
  /** What people in the seat's own regions go without in a replay. */
  own(run: Replay): number { return run.trace.missed.reduce((n, m) => n + (this.regions.includes(m.region) ? m.short : 0), 0); }
}

/** What an order carries in a running round. */
const loadIn = (s: Scenario, o: OrderState, t: DeliveryTerms, round: number) => (holds(o, round) ? t.byRound[round % s.length.roundsPerYear] ?? 0 : 0);

/** The deliveries a region would have to cut so that its own people eat, as new terms by order. */
function cutsFor(state: WorldState, s: Scenario, regions: readonly RegionId[]): Map<number, DeliveryTerms> {
  const w = copy(state);
  const cuts = new Map<number, DeliveryTerms>();
  for (let turn = 0; turn < 16; turn += 1) {
    const { trace } = replay(w, s);
    const miss = trace.idle.find((x) => regions.includes(x.region) && x.cause.kind === 'good' && at(s.goods, x.cause.good).lasts === 'stored'
      && trace.missed.some((m) => m.region === x.region && m.round >= x.round))
      ?? null;
    if (!miss || miss.cause.kind !== 'good') break;
    const { good, short } = miss.cause;
    let cut = false;
    for (let r = miss.round - 1; r >= w.clock.round && !cut; r -= 1) {
      for (const o of w.orders) {
        if (o.terms.kind !== 'delivery' || o.terms.from !== miss.region || o.terms.good !== good) continue;
        const load = loadIn(s, o, o.terms, r);
        if (load <= 0) continue;
        const place = r % s.length.roundsPerYear;
        // Whole wagons where it can be: people argue about wagons, not about tenths.
        const less = Math.min(load, Math.max(short, 0));
        o.terms = { ...o.terms, byRound: o.terms.byRound.map((n, i) => (i === place ? F(n - less) : n)) };
        cuts.set(o.id, o.terms);
        cut = true;
        break;
      }
    }
    if (!cut) break;
  }
  return cuts;
}

/** A train that can take a kit from one of the giver's regions to a site. */
function trainFor(c: Ctx, giver: SeatId, site: SiteId): { service: ServiceId | null; legs: PathId[] } | null {
  const to = at(c.s.sites, site).region;
  const home = at(c.s.seats, giver).regions;
  if (home.includes(to)) return { service: null, legs: [] };
  for (const v of c.s.services) {
    if (v.freightSlots === 0 || !at(c.w.services, v.id).runs) continue;
    for (const from of home) {
      const legs = legsOf(c, v.id, from, to);
      if (legs) return { service: v.id, legs };
    }
  }
  return null;
}

// Practice.

/** Sends no more than the region can spare, and says so with its signature. */
function protectFloors(d: Desk): void {
  for (const [order, terms] of cutsFor(d.w, d.s, d.regions)) {
    const o = d.w.orders.find((x) => x.id === order);
    if (o?.giver === d.seat) d.plan({ type: 'setOrder', order: o.id, terms });
  }
}

/** Raises a delivery when others go without and there is grain to spare. */
function shareSpare(d: Desk): void {
  const { s } = d;
  for (const o of [...d.w.orders]) {
    if (o.giver !== d.seat || o.terms.kind !== 'delivery' || o.status !== 'running') continue;
    const t = o.terms;
    const before = d.replay();
    const need = before.trace.idle.filter((x) => x.region === t.to && x.cause.kind === 'good' && x.cause.good === t.good)
      .reduce((n, x) => n + (x.cause.kind === 'good' ? x.cause.short : 0), 0);
    if (need === 0) continue;
    const spare = before.trace.spare.filter((x) => x.region === t.from && x.good === t.good).reduce((n, x) => Math.min(n, x.amount), Infinity);
    const slots = at(s.services, t.service).freightSlots;
    for (let place = t.byRound.length - 1; place >= 0; place -= 1) {
      const more = Math.min(need, spare, slots - at(t.byRound, place));
      if (!Number.isFinite(more) || more < ONE) continue;
      const terms = { ...t, byRound: t.byRound.map((n, i) => (i === place ? F(n + more) : n)) };
      const after = replay(d.w, s, (c) => { applyPlanning(c, d.seat, { type: 'setOrder', order: o.id, terms }); });
      if (missedIn(after.trace) < missedIn(before.trace) && d.own(after) <= d.own(before)) {
        d.plan({ type: 'setOrder', order: o.id, terms });
        break;
      }
    }
  }
}

/** Signs what it carries and what it receives. */
function signOrders(d: Desk): void {
  for (const o of [...d.w.orders]) {
    if (o.status !== 'running' || o.signedBy.includes(d.seat)) continue;
    // The recipient does not put its name to a levy the giver has not signed.
    if (o.giver === d.seat || (o.recipient === d.seat && o.signedBy.includes(o.giver))) d.plan({ type: 'signOrder', order: o.id });
  }
}

/** Opens an emergency store in the round people would go without. */
function openStores(d: Desk): void {
  const run = d.replay();
  const { round } = d.w.clock;
  if (!run.trace.missed.some((m) => m.round === round && d.regions.includes(m.region))) return;
  const lacks = new Set(run.trace.idle.flatMap((x) => (x.round === round && d.regions.includes(x.region) && x.cause.kind === 'good' ? [x.cause.good] : [])));
  for (const h of run.trace.held) {
    if (h.round === round && h.purpose !== 'seed' && d.regions.includes(h.region) && lacks.has(h.good)) {
      d.plan({ type: 'setReserve', site: h.site, good: h.good, amount: F(0), purpose: h.purpose });
    }
  }
}

/** Keeps the fitter's seat free of the delegation's own travellers in the round a kit goes out. */
function clearSeat(d: Desk, o: OrderState): void {
  const { s } = d;
  if (o.terms.kind !== 'kit' || o.terms.site === null) return;
  const { site, technique } = o.terms;
  const arrives = () => d.replay().c.w.kits.some((k) => k.site === site && k.technique === technique && (k.status === 'inUse' || k.status === 'fitting'));
  if (arrives()) return;
  const place = Math.max(o.firstRound, d.w.clock.round) % s.length.roundsPerYear;
  for (const x of [...d.w.orders]) {
    if (x.giver !== d.seat || x.terms.kind !== 'travel' || x.status !== 'running' || at(x.terms.byRound, place) === 0) continue;
    d.plan({ type: 'setOrder', order: x.id, terms: { ...x.terms, byRound: x.terms.byRound.map((n, i) => (i === place ? F(0) : n)) } });
    if (arrives()) return;
  }
}

/** Settles a kit, unless a Congress will: to a site it was promised to, or where it meets most need. */
function settleKits(d: Desk): void {
  const { s, w } = d;
  const { round } = w.clock;
  for (const o of [...w.orders]) {
    if (o.giver !== d.seat || o.terms.kind !== 'kit') continue;
    if (o.status === 'running' && o.firstRound <= round + 1) { clearSeat(d, o); continue; }
    if (o.status !== 'unsettled' || w.commonRules.startsSuspended || round < o.firstRound - 1 || round > (o.lastRound ?? round)) continue;
    let heard = false;
    for (let r = round; r <= o.firstRound; r += 1) heard ||= sessionAt(s, r) !== null && (r > round || w.clock.phase === 'revision');
    if (heard) continue;
    const promised = w.pledges.find((p) => p.status === 'open' && p.terms.giver === d.seat && p.terms.thing.kind === 'kit')?.terms.thing;
    const values = valueKits(w, s).sort((a, b) => b.needsMet - a.needsMet || b.shifts - a.shifts || a.site - b.site);
    const pick = (promised?.kind === 'kit' ? values.find((v) => v.site === promised.site) : undefined) ?? values[0];
    if (!pick) continue;
    const train = trainFor(d.c, d.seat, pick.site);
    if (!train) continue;
    if (d.plan({ type: 'setKit', order: o.id, site: pick.site, technique: pick.technique, way: 'fitter', custody: w.commonRules.custody, service: train.service })) {
      const settled = d.w.orders.find((x) => x.id === o.id);
      if (settled) clearSeat(d, settled);
    }
  }
}

/** Takes up a technique that needs no kit when it saves shifts and the trained crews are there, then fits the rota. */
function fitWork(d: Desk): void {
  const { s, c } = d;
  for (const region of d.regions) {
    const trained = s.skills.map((k) => at(c.ix.groupsOf, region).reduce((n, g) => n + at(d.w.groups, g).skills.reduce((m, x) => m + (x.skill === k.id ? Math.floor((x.crews * k.shiftsPerCrew) / ONE) : 0), 0), 0));
    for (const site of at(c.ix.sitesOf, region)) {
      const now = at(d.w.sites, site).technique;
      for (const t of at(s.sites, site).techniques) {
        if (t === now || at(s.techniques, t).kits.kitType !== null || now === null || at(s.techniques, now).kits.kitType !== null) continue;
        const before = siteNeeds(c, site).assigned;
        const trial = new Desk(d.w, s, d.seat);
        if (!trial.plan({ type: 'setTechnique', site, technique: t }) || siteNeeds(trial.c, site).assigned >= before) continue;
        const wants = zerosLike(trained);
        for (const x of at(c.ix.sitesOf, region)) siteNeeds(trial.c, x).trained.forEach((n, i) => { wants[i] = at(wants, i) + n; });
        if (wants.every((n, i) => n <= at(trained, i))) d.plan({ type: 'setTechnique', site, technique: t });
      }
    }
    for (const x of balanceRota(c, region)) d.plan({ type: 'setRota', group: x.group, week: x.week });
  }
}
const zerosLike = (list: readonly number[]): number[] => list.map(() => 0);

/** Fills the class with crews who have no trade yet. */
function fillClasses(d: Desk): void {
  const { s, c } = d;
  for (const region of d.regions) for (const site of at(c.ix.sitesOf, region)) {
    const technique = at(d.w.sites, site).technique;
    const runs = [...at(s.sites, site).capacity, ...(technique === null ? [] : at(s.techniques, technique).processes)];
    for (const t of runs.flatMap((r) => at(s.processes, r.process).trains)) {
      if (d.w.groups.some((g) => g.away.some((a) => a.where === 'training' && a.class?.site === site && a.class.skill === t.skill))) continue;
      const free = at(c.ix.groupsOf, region).map((g) => {
        const def = at(s.groups, g);
        return { g, crews: def.crews.women + def.crews.men - at(d.w.groups, g).skills.reduce((n, k) => n + (k.skill === t.skill ? k.crews : 0), 0) };
      }).sort((a, b) => b.crews - a.crews || a.g - b.g)[0];
      if (free && free.crews > 0) d.plan({ type: 'train', group: free.g, skill: t.skill, crews: F(Math.min(free.crews, t.crews * s.length.roundsPerYear)), site });
    }
  }
}

function practice(d: Desk): void {
  const { clock } = d.w;
  const ready = at(d.w.seats, d.seat).readyStage === clock.stage;
  if (ready) { signOrders(d); return; }
  protectFloors(d);
  shareSpare(d);
  signOrders(d);
  settleKits(d);
  fitWork(d);
  openStores(d);
  fillClasses(d);
  for (const p of d.w.proposals) {
    if (p.status === 'open' && d.regions.includes(at(d.s.sites, p.site).region)) d.send({ type: 'answerProposal', proposal: p.id, accept: true });
  }
  d.send({ type: 'ready', stage: clock.stage });
}

// The Congress.

/** Drafts a council could table on the dispute. */
function answers(d: Desk, sitting: CongressState): DraftTerms[] {
  const { s, w, c } = d;
  const o = w.orders.find((x) => x.id === sitting.dispute?.order);
  if (!o) return [];
  const until = o.lastRound;
  if (o.terms.kind === 'kit') {
    const { kitType } = o.terms;
    return openings(w, s).flatMap(({ site, technique }): DraftTerms[] => {
      const card = at(s.techniques, technique);
      const train = trainFor(c, o.giver, site);
      if (card.kits.kitType !== kitType || !train) return [];
      const terms: KitTerms = { kind: 'kit', kitType, site, technique: technique as TechniqueId, way: 'fitter', custody: w.commonRules.custody, service: train.service };
      const shifts = (card.fitting?.shifts ?? []).reduce((n, x) => n + x.shifts, 0);
      const skill = card.fitting?.shifts.find((x) => x.skill !== null)?.skill ?? null;
      const group = s.groups.find((g) => seatOf(w, g.region) === o.giver && (skill === null || at(w.groups, g.id).skills.some((k) => k.skill === skill)))?.id ?? null;
      return [{
        title: `${o.title}: ${card.name}`,
        changes: [{ order: o.id, terms, giver: o.giver, recipient: seatOf(w, at(s.sites, site).region), firstRound: Math.max(o.firstRound, w.clock.round), lastRound: until === null ? null : Math.max(until, w.clock.round) }],
        burdens: shifts > 0 ? [{ seat: o.giver, group, shifts: F(shifts), goods: [] }] : [],
        pledges: [],
      }];
    });
  }
  if (o.terms.kind === 'delivery') {
    const cut = cutsFor(w, s, [o.terms.from]).get(o.id) ?? o.terms;
    return [{ title: `${o.title}: what can be spared`, changes: [{ order: o.id, terms: cut, giver: o.giver, recipient: o.recipient, firstRound: o.firstRound, lastRound: until }], burdens: [], pledges: [] }];
  }
  return [];
}

/** Whether a council can put its name to a draft: its own people eat as before, and its word is kept. */
function canCarry(d: Desk, terms: DraftTerms): boolean {
  const now = replayDraft(d.w, d.s, null);
  const then = replayDraft(d.w, d.s, terms);
  const broken = (r: Replay) => r.trace.broken.filter((b) => b.seat === d.seat).length;
  const kits = (list: readonly { giver: SeatId; thing: { kind: string } }[]) => list.filter((p) => p.giver === d.seat && p.thing.kind === 'kit').length;
  // One kit cannot be promised twice.
  const promised = kits(terms.pledges) + kits(d.w.pledges.filter((p) => p.status === 'open').map((p) => p.terms));
  const coming = d.w.orders.filter((o) => o.giver === d.seat && o.status === 'unsettled' && o.terms.kind === 'kit' && !terms.changes.some((x) => x.order === o.id)).length;
  return d.own(then) <= d.own(now) && broken(then) <= broken(now) && promised <= coming;
}

/** The one amendment on a bot's menu: if this kit goes elsewhere, the next one is promised here. */
function claimNext(d: Desk, sitting: CongressState): { draft: DraftId; version: number; amendment: AmendmentTerms } | null {
  const { s, w } = d;
  if (sitting.amendments.some((a) => a.seat === d.seat)) return null;
  for (const draft of sitting.drafts) {
    const kit = draft.terms.changes.find((x) => x.terms?.kind === 'kit');
    if (kit?.terms?.kind !== 'kit' || kit.giver === d.seat || kit.terms.site === null || draft.sponsor === d.seat) continue;
    if (d.regions.includes(at(s.sites, kit.terms.site).region) || draft.terms.pledges.some((p) => p.thing.kind === 'kit')) continue;
    if (sitting.amendments.some((a) => a.draft === draft.id && a.answer === 'open')) continue;
    const next = w.orders.filter((o) => o.id !== kit.order && o.giver === kit.giver && o.status === 'unsettled' && o.terms.kind === 'kit')
      .sort((a, b) => a.firstRound - b.firstRound || a.id - b.id)[0];
    const here = openings(w, s).find((x) => d.regions.includes(at(s.sites, x.site).region));
    if (!next || !here) continue;
    const amendment: AmendmentTerms = {
      change: null, burdens: [],
      pledges: [{ giver: kit.giver, recipient: d.seat, thing: { kind: 'kit', kitType: kit.terms.kitType, site: here.site }, dueRound: next.lastRound ?? next.firstRound, fallback: { kind: 'firstAppeal' } }],
    };
    if (!refused(checkDraft(d.c, amended(draft.terms, amendment)))) return { draft: draft.id, version: draft.version, amendment };
  }
  return null;
}

function inSession(d: Desk): void {
  const { s, w } = d;
  const sitting = w.congress;
  if (!sitting) return;
  const { stage } = w.clock;
  const me = at(w.seats, d.seat);
  const ready = me.readyStage === stage;
  const sign = () => {
    for (const x of sitting.drafts) {
      if (mustSign(d.c, x.terms).includes(d.seat) && !x.signedBy.includes(d.seat) && canCarry(d, x.terms)) d.send({ type: 'signBurden', draft: x.id, version: x.version });
    }
  };
  if (sitting.stage === 'draftVote' || sitting.stage === 'finalVote') {
    if (ready) return;
    if (!me.votes) { d.send({ type: 'ready', stage }); return; }
    const { choice, reason } = previewVote(w, s, d.seat, sitting.stage);
    d.send({ type: 'vote', ballot: sitting.stage, choice }, reason);
    return;
  }
  if (sitting.stage === 'drafts') {
    sign();
    if (ready) return;
    const { dispute } = sitting;
    const repair = sitting.drafts.find((x) => x.role === 'repair');
    if (dispute && !sitting.drafts.some((x) => x.sponsor === d.seat)) {
      const mine = dispute.affected === d.seat;
      // The affected council speaks first; the others wait to hear it.
      if (!mine && !repair && at(w.seats, dispute.affected).readyStage !== stage) return;
      const list = answers(d, sitting);
      const { choice } = best(s, me.line, list.map((terms, i) => judged(w, s, i as DraftId, terms)));
      const wish = choice === null ? undefined : list[choice.id ?? 0];
      const same = wish && sitting.drafts.find((x) => JSON.stringify(x.terms.changes) === JSON.stringify(wish.changes));
      if (wish && !same) {
        // Tabling reopens the floor, so readiness waits for the next turn.
        d.send({ type: 'tableDraft', role: mine ? 'repair' : 'alternative', draft: wish });
        return;
      }
      if (same?.role === 'alternative' && !same.endorsedBy.includes(d.seat)) d.send({ type: 'endorseDraft', draft: same.id });
    }
    d.send({ type: 'ready', stage });
    return;
  }
  if (sitting.stage === 'amendments') {
    const open = sitting.amendments.find((a) => a.answer === 'open' && sitting.drafts.some((x) => x.id === a.draft && x.sponsor === d.seat));
    if (open) {
      const draft = sitting.drafts.find((x) => x.id === open.draft);
      const next = draft && amended(draft.terms, open.terms);
      const accept = !!draft && !!next && draft.version === open.version && !refused(checkDraft(d.c, next)) && canCarry(d, next)
        && comparisonOf(replayDraft(w, s, next), w, next).needsMissed <= draft.comparison.needsMissed;
      d.send({ type: 'answerAmendment', amendment: open.id, accept });
      return;
    }
    sign();
    if (ready) return;
    const offer = claimNext(d, sitting);
    if (offer) {
      d.send({ type: 'amend', ...offer });
      return;
    }
    // While an amendment waits for its answer there may be a new version to sign.
    if (sitting.amendments.some((a) => a.answer === 'open' && sitting.drafts.some((x) => x.id === a.draft && x.version === a.version && at(w.seats, x.sponsor).control === 'bot'))) return;
  }
  if (!ready) d.send({ type: 'ready', stage });
}

/** What a bot in this seat would do now, with its reasons. */
export function botActs(state: WorldState, s: Scenario, seat: SeatId): BotAct[] {
  const me = at(state.seats, seat);
  const { phase, stage } = state.clock;
  if (phase === 'ended') return [];
  const d = new Desk(state, s, seat);
  if (me.control === 'botHolding') {
    // It keeps to the standing orders, votes to carry on, and starts nothing new.
    const voting = state.congress?.stage;
    for (const a of state.congress?.amendments ?? []) {
      if (state.congress?.stage === 'amendments' && a.answer === 'open' && state.congress.drafts.some((x) => x.id === a.draft && x.sponsor === seat)) d.send({ type: 'answerAmendment', amendment: a.id, accept: false });
    }
    if (me.readyStage !== stage) {
      if ((voting === 'draftVote' || voting === 'finalVote') && me.votes) d.send({ type: 'vote', ballot: voting, choice: null });
      else d.send({ type: 'ready', stage });
    }
  } else if (phase === 'congress') inSession(d);
  else practice(d);
  return d.acts;
}

/** See BotCommands in src/shared/sim.ts. */
export function botCommands(state: WorldState, s: Scenario, seat: SeatId): Command[] {
  return botActs(state, s, seat).map((a) => a.command);
}
export type { GoodId };
