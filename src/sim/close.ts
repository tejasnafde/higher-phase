// The close of a round and the opening of the next: who was served, what is
// posted to the stores, what falls due, and what is new when the year turns.
import { planPeriodOf, roundOfYear, yearOf } from '../shared/calendar';
import { shareOut, type Fixed } from '../shared/fixed';
import { id, type AppealId, type GoodId, type KitId, type PledgeId, type ProposalId, type SeatId, type SiteId, type TechniqueId } from '../shared/ids';
import { weekPerCrew } from '../shared/opening';
import type { PledgeState, SiteReport } from '../shared/state';
import type { Quantity } from '../shared/terms';
import { addStock, at, copy, depotOf, F, holds, minute, ONE, recipesAt, shiftsOf, stockAt, trainedCrews, type Ctx } from './base';
import { judge } from './measure';
import { balanceRota } from './rota';
import { demandFor, yieldOf, type RoundWork } from './round';
import { judgeGame } from './verdict';

const amountOf = (list: readonly Quantity[], good: GoodId): number => list.reduce((n, q) => n + (q.good === good ? q.amount : 0), 0);

/** Shares out what there is: floors first, then the rest of each need, by need. */
function serve(c: Ctx, rw: RoundWork): void {
  const { s, w } = c;
  for (const g of w.groups) { g.served = []; g.missed = []; }
  for (const g of w.goods) g.uptake = { attended: F(0), unmet: F(0), leftOver: F(0) };
  for (const region of s.regions) {
    const groups = at(c.ix.groupsOf, region.id).map((g) => at(s.groups, g));
    let below = false;
    for (const good of s.goods) {
      const pool = at(at(good.lasts === 'round' ? rw.pool : rw.drawn, region.id), good.id);
      const needs = groups.map((g) => g.needs.filter((n) => n.good === good.id).reduce((n, x) => n + x.perRound, 0));
      const floors = groups.map((g, i) => Math.min(at(needs, i), g.needs.filter((n) => n.good === good.id).reduce((n, x) => n + x.floor, 0)));
      if (needs.every((n) => n === 0)) continue;
      const reach = groups.map((g, i) => {
        const share = at(w.groups, g.id).access.find((a) => a.good === good.id)?.share ?? ONE;
        return Math.floor((at(needs, i) * share) / ONE);
      });
      const total = (list: readonly number[]) => list.reduce((n, x) => n + x, 0);
      const first = shareOut(F(Math.min(pool, total(floors))), floors.map(F));
      const rest = needs.map((n, i) => n - at(floors, i));
      const second = shareOut(F(Math.min(Math.max(0, pool - total(floors)), total(rest))), rest.map(F));
      let eaten = 0;
      groups.forEach((g, i) => {
        const served = Math.min(at(first, i) + at(second, i), at(reach, i));
        const short = at(needs, i) - served;
        const state = at(w.groups, g.id);
        eaten += served;
        if (served > 0) state.served.push({ good: good.id, amount: F(served) });
        if (served < at(floors, i)) below = true;
        if (short <= 0) return;
        state.missed.push({ good: good.id, amount: F(short) });
        c.ev.push({ type: 'shortage', group: g.id, region: region.id, good: good.id, short: F(short) });
        c.trace?.missed.push({ round: rw.round, group: g.id, region: region.id, good: good.id, short });
      });
      const row = at(w.goods, good.id);
      if (row.freeIn.includes(region.id)) {
        row.uptake.attended = F(row.uptake.attended + eaten);
        row.uptake.unmet = F(row.uptake.unmet + total(needs) - eaten);
        row.uptake.leftOver = F(row.uptake.leftOver + Math.max(0, pool - eaten));
      }
      // What people drew and could not reach goes back to the store.
      if (good.lasts === 'stored' && pool > eaten) addStock(w, depotOf(c, region.id, good.id, null), good.id, pool - eaten);
    }
    const state = at(w.regions, region.id);
    state.roundsBelowFloor = below ? state.roundsBelowFloor + 1 : 0;
  }
}

/** Finished work goes into store, and is there when the next round opens. */
function post(c: Ctx, rw: RoundWork): void {
  const { s, w } = c;
  const done = w.actual.runs.filter((r) => r.postsRound <= rw.round + 1);
  w.actual.runs = w.actual.runs.filter((r) => r.postsRound > rw.round + 1);
  for (const run of done) {
    const def = at(s.processes, run.process);
    const recipe = recipesAt(c, run.site).find((r) => r.process === run.process)
      ?? { site: run.site, region: at(s.sites, run.site).region, process: run.process, def, cap: 0, technique: false, inputs: [], ecology: [] };
    for (const o of def.outputs) {
      if (at(s.goods, o.good).lasts === 'stored') addStock(w, depotOf(c, recipe.region, o.good, run.site), o.good, yieldOf(c, recipe, o.good, o.amount, run.runs));
    }
    if (def.takes > 1) for (const t of def.trains) rw.classes.push({ site: run.site, skill: t.skill, crews: Math.floor((t.crews * run.runs) / ONE) });
  }
  countKits(c);
}

/** Keeps one kit in the books for each whole kit in a store. */
export function countKits(c: Ctx): void {
  const { s, w } = c;
  for (const type of s.kitTypes) for (const site of s.sites) {
    const booked = w.kits.filter((k) => k.kitType === type.id && k.status === 'inStore' && k.site === site.id).length;
    for (let n = booked; n < Math.floor(stockAt(w, site.id, type.good) / ONE); n += 1) {
      w.kits.push({
        id: id<KitId>(w.nextIds.kit), kitType: type.id, status: 'inStore', site: site.id, technique: null, readyRound: null, way: 'fitter',
        custody: w.commonRules.custody, lamps: { noClaimRenewed: null, localNeedFirst: null, localCrew: null, localParts: null, openDrawings: null },
      });
      w.nextIds.kit += 1;
    }
  }
}

/** Trained crews leave the class: first those who were sent first. */
function graduate(c: Ctx, rw: RoundWork): void {
  for (const k of rw.classes) {
    let left = k.crews;
    for (const g of c.w.groups) {
      for (const row of g.away) {
        if (left <= 0 || row.where !== 'training' || row.class?.site !== k.site || row.class.skill !== k.skill) continue;
        const crews = Math.min(left, row.crews);
        row.crews = F(row.crews - crews);
        left -= crews;
        const have = g.skills.find((x) => x.skill === k.skill);
        if (have) have.crews = F(have.crews + crews);
        else {
          g.skills.push({ skill: row.class.skill, crews: F(crews) });
          g.skills.sort((a, b) => a.skill - b.skill);
        }
        c.ev.push({ type: 'crewsTrained', group: g.id, crews: F(crews) });
      }
      g.away = g.away.filter((row) => row.crews > 0);
    }
  }
}

/** Crews close the mastery gap by working the kit. Time alone does not. */
function master(c: Ctx, rw: RoundWork): void {
  const { s, w } = c;
  for (const site of new Set(rw.worked)) {
    const row = at(w.sites, site);
    if (row.technique === null) continue;
    const card = at(s.techniques, row.technique).mastery;
    if (row.mastery.roundsWorked >= card.rounds) continue;
    const region = at(s.sites, site).region;
    const fitter = card.fitterTeaches && row.mastery.roundsWorked === 0
      && w.kits.some((k) => k.status === 'inUse' && k.site === site && k.technique === row.technique && k.way === 'fitter');
    if (!fitter && !card.crews.every((k) => trainedCrews(c, region, k.skill) >= k.crews)) continue;
    row.mastery.roundsWorked += 1;
    row.mastery.rate = F(card.startRate + Math.floor(((ONE - card.startRate) * row.mastery.roundsWorked) / card.rounds));
    if (row.mastery.roundsWorked === card.rounds) c.ev.push({ type: 'mastered', site, technique: row.technique });
  }
}

/** Stocks recover, and are held against their published limits. */
function limits(c: Ctx): void {
  for (const def of c.s.stocks) {
    const row = at(c.w.stocks, def.id);
    const above = def.dangerIs === 'above';
    if (def.recovery > 0) row.level = F(above ? Math.max(Math.min(row.level, 0), row.level - def.recovery) : row.level + def.recovery);
    const inside = above ? row.level <= def.limit : row.level >= def.limit;
    if (inside !== row.insideLimit) c.ev.push({ type: 'limitCrossed', stock: def.id, inside });
    row.insideLimit = inside;
    if (def.irreversible !== null && (above ? row.level >= def.irreversible : row.level <= def.irreversible)) row.crossed = true;
  }
}

/** Whether what was promised is there at the end of the due round. */
function kept(c: Ctx, p: PledgeState, rw: RoundWork): boolean {
  const { s, w } = c;
  const t = p.terms.thing;
  switch (t.kind) {
    case 'goods': return p.received >= t.amount;
    case 'shifts': {
      const lent = w.orders.reduce((n, o) => n + (o.giver === p.terms.giver && o.terms.kind === 'crewLoan' && o.terms.to === t.to && o.terms.skill === t.skill
        && holds(o, rw.round) ? Math.floor((o.terms.crews * (t.skill === null ? 5 * ONE : at(s.skills, t.skill).shiftsPerCrew)) / ONE) : 0), 0);
      return lent >= t.shifts;
    }
    case 'seats': return at(w.services, t.service).runs && at(rw.serviceSeats, t.service).every((n) => n >= t.seats);
    case 'training': {
      const opening = at(c.ix.groupsOf, t.region).reduce((n, g) => n + at(s.groups, g).skills.reduce((m, k) => m + (k.skill === t.skill ? k.crews : 0), 0), 0);
      return trainedCrews(c, t.region, t.skill) >= opening + t.crews;
    }
    case 'kit': return w.kits.some((k) => k.kitType === t.kitType && k.site === t.site && k.status !== 'inStore');
    case 'settlement': return false;
  }
}

/** Settles a pledge, and enters it in the giver's record with the recipient. */
export function settlePledge(c: Ctx, p: PledgeState, as: 'kept' | 'missed' | 'madeGood' | 'released'): void {
  p.status = as;
  const row = at(c.w.seats, p.terms.giver).trust.find((t) => t.by === p.terms.recipient);
  if (row && as === 'kept') row.kept += 1;
  if (row && as === 'missed') row.broken += 1;
  if (row && as === 'madeGood') row.madeGood += 1;
  c.ev.push({ type: 'pledgeSettled', pledge: p.id, as });
  if (as !== 'madeGood') minute(c, p.terms.giver, { kind: as === 'kept' ? 'pledgeKept' : as === 'missed' ? 'pledgeMissed' : 'pledgeReleased', pledge: p.id });
  if (as !== 'missed') return;
  c.trace?.broken.push({ seat: p.terms.giver });
  // The creditor is always first for the next appeal.
  bringAppeal(c, p.terms.recipient, { pledge: p.id }, true);
  const f = p.terms.fallback;
  if (f.kind === 'nextKit') {
    const next = c.w.orders.find((o) => o.giver === p.terms.giver && o.status === 'unsettled' && o.terms.kind === 'kit');
    const technique = at(c.s.sites, f.site).techniques.find((t) => at(c.s.techniques, t).kits.kitType !== null);
    const from = at(at(c.s.seats, p.terms.giver).regions, 0);
    const to = at(c.s.sites, f.site).region;
    const service = c.s.services.find((v) => {
      const stops = at(c.ix.stops, v.id);
      return v.freightSlots > 0 && stops.indexOf(from) >= 0 && stops.indexOf(to) > stops.indexOf(from);
    });
    if (next && next.terms.kind === 'kit' && technique !== undefined && (service || from === to)) {
      next.terms = { ...next.terms, site: f.site, technique, service: from === to ? null : service?.id ?? null };
      next.status = 'running';
      next.recipient = p.terms.recipient;
      c.ev.push({ type: 'orderChanged', order: next.id, by: p.terms.giver });
    }
  }
}

/** Enters an appeal: in the session that is open, or on the floor until the next one. */
export function bringAppeal(c: Ctx, seat: SeatId, about: { order: import('../shared/ids').OrderId } | { pledge: PledgeId } | { accused: import('../shared/ids').AccusedId }, first: boolean): void {
  const { w } = c;
  const appeal = { id: id<AppealId>(w.nextIds.appeal), seat, about, round: w.clock.round, first };
  w.nextIds.appeal += 1;
  if (w.congress) w.congress.appeals.push(appeal);
  else (w.waitingAppeals ??= []).push(appeal);
  c.ev.push({ type: 'appealBrought', appeal: appeal.id, seat });
}

function pledges(c: Ctx, rw: RoundWork): void {
  for (const p of c.w.pledges) {
    if (p.status === 'open' && p.terms.dueRound <= rw.round) settlePledge(c, p, kept(c, p, rw) ? 'kept' : 'missed');
    else if (p.status === 'missed' && kept(c, p, rw)) settlePledge(c, p, 'madeGood');
  }
}

/** Puts a technique into use at a site: its work, its mastery and its place in the plan. */
export function useTechnique(c: Ctx, site: SiteId, technique: TechniqueId): void {
  const { s, w } = c;
  const row = at(w.sites, site);
  row.technique = technique;
  const card = at(s.techniques, technique).mastery;
  row.mastery = { roundsWorked: 0, rate: card.rounds > 0 ? card.startRate : F(ONE) };
  const old = w.planned.runs.filter((r) => r.site === site);
  const { roundsPerYear } = s.length;
  const next = recipesAt(c, site).filter((r) => r.def.kind === 'work').map((r) => old.find((x) => x.process === r.process) ?? {
    site, process: r.process,
    byRound: Array.from({ length: roundsPerYear }, (_, i) => F(r.def.season.length === 0 || r.def.season.includes(i + 1) ? r.cap : 0)),
  });
  w.planned.runs = [...w.planned.runs.filter((r) => r.site < site), ...next, ...w.planned.runs.filter((r) => r.site > site)];
  c.ev.push({ type: 'techniqueInUse', site, technique });
}

/** Kits that are ready come into use, once a site has as many as the card asks for. */
function readyKits(c: Ctx): void {
  const { s, w } = c;
  const sites = new Set<SiteId>();
  for (const k of w.kits) {
    if (k.status !== 'fitting' || k.readyRound === null || k.readyRound > w.clock.round) continue;
    k.status = 'inUse';
    c.ev.push({ type: 'kitMoved', kit: k.id, site: k.site, status: 'inUse' });
    sites.add(k.site);
  }
  for (const site of sites) {
    for (const t of at(s.sites, site).techniques) {
      const card = at(s.techniques, t);
      const own = w.kits.filter((k) => k.status === 'inUse' && k.site === site && k.technique === t).length;
      if (card.kits.kitType === null || own < card.kits.count || at(w.sites, site).technique === t) continue;
      useTechnique(c, site, t);
      // Nobody can set a rota for a kit that is not there yet, so a forecast staffs it from the work it ends.
      if (c.trace) for (const m of balanceRota(c, at(s.sites, site).region)) setWeek(c, m.group, m.week);
    }
  }
}

/** Gives a group a new week and counts it. */
export function setWeek(c: Ctx, group: number, week: import('../shared/terms').RotaLine[]): void {
  const g = at(c.w.groups, group);
  const def = at(c.s.groups, group);
  g.week = week;
  g.weekPerCrew = weekPerCrew(week, def.crews);
  const opening = weekPerCrew(def.week, def.crews);
  g.freeTime = { women: F(opening.women - g.weekPerCrew.women), men: F(opening.men - g.weekPerCrew.men) };
}

/** What workplaces and regions now say. */
export function report(c: Ctx): void {
  const { s, w } = c;
  const round = w.clock.round;
  if (round % (s.planning.reportLag + 1) !== 0) return;
  w.reported.asOfRound = round;
  w.reported.stock = copy(w.actual.stock);
  if (s.planning.reportLean > 0) {
    // Asked for more than they have, stores report part of the difference as if it were there.
    for (const o of w.orders) {
      if (o.terms.kind !== 'delivery' || !holds(o, round)) continue;
      const asked = o.terms.byRound[round % s.length.roundsPerYear] ?? 0;
      const site = depotOf(c, o.terms.from, o.terms.good, null);
      const has = stockAt(w, site, o.terms.good);
      if (asked <= has) continue;
      const rows = at(w.reported.stock, site).filter((q) => q.good !== (o.terms as { good: GoodId }).good);
      rows.push({ good: o.terms.good, amount: F(has + Math.floor(((asked - has) * s.planning.reportLean) / ONE)) });
      at(w.reported.stock, site).splice(0, Infinity, ...rows.sort((a, b) => a.good - b.good));
    }
  }
  w.reported.sites = w.sites.map((x): SiteReport => {
    const own = recipesAt(c, x.id).filter((r) => r.def.kind !== 'loss');
    const needs = new Map<GoodId, number>();
    for (const r of own) for (const l of r.inputs) needs.set(l.key, (needs.get(l.key) ?? 0) + Math.floor((r.cap * l.amount) / l.per));
    return {
      site: x.id, canRun: own.map((r) => ({ process: r.process, runs: F(r.cap) })),
      needs: [...needs].sort((a, b) => a[0] - b[0]).map(([good, amount]) => ({ good, amount: F(amount) })),
      shifts: F(own.reduce((n, r) => Math.max(n, 0) + (r.def.kind === 'work' && (r.def.season.length === 0 || r.def.season.includes(roundOfYear(s.length, round)))
        ? Math.ceil((shiftsOf(c, r).assigned * r.cap) / ONE) : 0), 0)),
      counteroffer: null,
    };
  });
  w.reported.served = w.groups.map((g) => copy(g.served));
}

/** Workers' proposals from a site's worst row, once a year, where the floor has a say and pay is not by the piece. */
function propose(c: Ctx): void {
  const { s, w } = c;
  for (const d of s.proposals) {
    if (d.when.kind !== 'worstRow' || w.proposals.some((p) => p.key === d.key)) continue;
    const g = at(w.sites, d.site).governance;
    if (g.pieceRates || (d.from === 'workers' && g.floorShifts === 0)) continue;
    const e = d.effect;
    if (e.kind === 'shiftsPerRun' && !recipesAt(c, d.site).some((r) => r.process === e.process)) continue;
    const made = id<ProposalId>(w.nextIds.proposal);
    w.nextIds.proposal += 1;
    w.proposals.push({ id: made, key: d.key, site: d.site, round: w.clock.round, status: 'open', replicatedAt: [], critic: null });
    c.ev.push({ type: 'proposal', proposal: made, site: d.site, what: 'made' });
  }
}

/** Closes the round that was worked and opens the next. In the real world it also judges the game. */
export function closeRound(c: Ctx, rw: RoundWork): void {
  const { s, w } = c;
  for (const p of w.powers) if (p.status === 'inForce') p.uses += 1;
  serve(c, rw);
  post(c, rw);
  graduate(c, rw);
  master(c, rw);
  limits(c);
  pledges(c, rw);
  if (!c.trace) {
    judge(c, rw.round);
    judgeGame(c, rw);
    if (w.end) return;
  }

  w.clock.round += 1;
  w.clock.progress = 0;
  const { round } = w.clock;
  const newYear = round % s.length.roundsPerYear === 0;
  for (const o of w.orders) {
    if (o.status === 'ended' || o.lastRound === null || o.lastRound >= round || (o.terms.kind === 'kit' && o.status === 'running')) continue;
    o.status = 'ended';
    c.ev.push({ type: 'orderEnded', order: o.id });
    if (!c.trace) minute(c, o.giver, { kind: 'orderEnded', order: o.id });
  }
  for (const p of w.powers) if (p.status === 'inForce' && p.mandate && p.mandate.endRound < round) p.status = 'expired';
  for (const g of w.groups) {
    g.away = g.away.filter((a) => a.until === null || a.until >= round);
    if (g.goodwill < ONE) g.goodwill = F(Math.min(ONE, g.goodwill + 50));
  }
  for (const p of w.paths) p.reserved = p.reserved.filter((r) => r.round >= round);
  if (newYear) {
    w.commonRules.startsSuspended = false;
    for (const x of w.stocks) {
      x.byRegion = x.byRegion.map(() => F(0));
      const def = at(s.stocks, x.id);
      if (def.counts !== 'yearlyBudget') continue;
      x.level = def.opening as Fixed;
      x.insideLimit = def.dangerIs === 'above' ? x.level <= def.limit : x.level >= def.limit;
    }
  }
  const period = planPeriodOf(s.length, round);
  w.receipts = w.receipts.filter((r) => period - planPeriodOf(s.length, r.round) <= 1);
  readyKits(c);
  if (c.trace) return;
  if (newYear) propose(c);
  report(c);
  c.ev.push({ type: 'roundAdvanced', round, year: yearOf(s.length, round), roundOfYear: roundOfYear(s.length, round) });
}
export { amountOf, demandFor };
