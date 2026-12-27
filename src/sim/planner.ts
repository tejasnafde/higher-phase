// The planner. It replays the plan on reported stocks with the ledger's own
// round, for a fixed number of rounds, and reads the trace back from a need
// that is missed to the limit behind it. Nothing here changes the world.
import type { PlanDraft } from '../shared/commands';
import type { GoodId, GroupId, RegionId, SiteId } from '../shared/ids';
import type { Comparison, DraftTerms, Remedy, ShortageCard, ShortageLink, WorldState } from '../shared/state';
import type { Scenario } from '../shared/scenario';
import type { KitValue } from '../shared/sim';
import type { KitTerms, Quantity } from '../shared/terms';
import {
  addStock, at, copy, depotOf, F, indexOf, longestWeek, nextYear, ONE, rateOf, recipesOf, seatOf, seedHeld, stockIn, type Bump, type Ctx, type Trace,
} from './base';
import { isOpen } from './check';
import { closeRound, setWeek, useTechnique } from './close';
import { enactDraft } from './enact';
import { applyPlanning } from './planning';
import { balanceRota } from './rota';
import { workRound } from './round';

/** A plan replayed: the world it ends in, and what was seen on the way. */
export interface Replay { c: Ctx; trace: Trace; from: number; rounds: number }

/** Replays the plan from reported stocks. `prepare` changes the copy first: a draft, an amendment, a kit. */
export function replay(state: WorldState, s: Scenario, prepare: (c: Ctx) => void = () => {}, bump: Bump | null = null): Replay {
  // The minutes and old receipts have no part in a forecast.
  const w = copy({ ...state, minutes: [], shortages: [], receipts: state.receipts.filter((r) => state.actual.transit.some((t) => t.receipt === r.id)) });
  w.actual.stock = copy(state.reported.stock);
  const trace: Trace = { idle: [], loads: [], held: [], missed: [], spare: [], carbon: 0, broken: [] };
  const c: Ctx = { s, ix: indexOf(s), w, ev: [], trace, bump };
  if (w.clock.phase === 'congress') w.clock.phase = 'dispatch';
  prepare(c);
  const from = w.clock.round;
  const end = s.length.years === null ? Infinity : s.length.years * s.length.roundsPerYear;
  const rounds = w.end ? 0 : Math.min(s.rules.previewRounds, end - from);
  for (let i = 0; i < rounds; i += 1) {
    c.ev.length = 0;
    closeRound(c, workRound(c));
  }
  return { c, trace, from, rounds };
}

/** Everything people went without, of one good or of all. */
export const missedIn = (t: Trace, good: GoodId | null = null): number => t.missed.reduce((n, m) => n + (good === null || m.good === good ? m.short : 0), 0);

/** Applies a draft's commands to a copy. A refused one is left out, as adoption would leave it out. */
export function onDesk(draft: PlanDraft): (c: Ctx) => void {
  return (c) => { for (const command of draft.commands) applyPlanning(c, draft.seat, command); };
}

interface Traced { chain: ShortageLink[]; bump: Bump | { kind: 'good'; region: RegionId; good: GoodId } | null; goods: GoodId[]; regions: RegionId[]; wants: { region: RegionId; good: GoodId; amount: number }[] }

/** Follows a missed need back to the first binding limit, one tracing pass for each step. */
function traceBack(run: Replay, first: { round: number; region: RegionId; good: GoodId; short: number; group: GroupId; groupShort: number }): Traced {
  const { c, trace } = run;
  const { s } = c;
  const chain: ShortageLink[] = [
    { kind: 'need', group: first.group, good: first.good, short: F(first.groupShort) },
    { kind: 'good', region: first.region, good: first.good, short: F(first.short) },
  ];
  const goods = [first.good];
  const regions = [first.region];
  const wants: Traced['wants'] = [{ region: first.region, good: first.good, amount: first.short }];
  const note = <T>(list: T[], x: T) => { if (!list.includes(x)) list.push(x); };
  let limit: Traced['bump'] = { kind: 'good', region: first.region, good: first.good };
  let { region, good, round } = first;
  for (let pass = 0; pass < s.planning.passes; pass += 1) {
    if (at(s.goods, good).lasts === 'round') {
      // Made in the round: the last process that could have covered it, or the one furthest behind.
      const idle = trace.idle.filter((x) => x.round === round && x.region === region && at(s.processes, x.process).outputs.some((o) => o.good === good));
      const last = idle.find((x) => at(s.processes, x.process).kind === 'household') ?? [...idle].sort((a, b) => b.short - a.short)[0];
      if (!last) {
        const slow = at(c.ix.sitesOf, region).map((x) => at(c.w.sites, x)).find((x) => x.mastery.rate < ONE && x.technique !== null
          && recipesOf(s, x.id, x.technique).some((r) => r.def.outputs.some((o) => o.good === good)));
        if (slow) {
          chain.push({ kind: 'mastery', site: slow.id, rate: slow.mastery.rate });
          limit = { kind: 'mastery', site: slow.id };
        }
        break;
      }
      chain.push({ kind: 'process', site: last.site, process: last.process, short: F(last.short) });
      if (last.cause.kind === 'shifts') {
        chain.push({ kind: 'shifts', site: last.site, short: F(last.cause.short) });
        limit = { kind: 'shifts', site: last.site };
        break;
      }
      if (last.cause.kind === 'ecology') {
        chain.push({ kind: 'ecology', stock: at(s.stocks, last.cause.stock).id, over: F(last.cause.over) });
        limit = null;
        break;
      }
      if (last.cause.kind !== 'good') break;
      good = last.cause.good;
      chain.push({ kind: 'good', region, good, short: F(last.cause.short) });
      note(goods, good);
      wants.push({ region, good, amount: last.cause.short });
      limit = { kind: 'good', region, good };
      continue;
    }
    // Kept in store: a load that came short, work that did not post, or a reserve that is held.
    const load = [...trace.loads].reverse().find((x) => x.to === region && x.good === good && x.round < round && x.short > 0);
    if (load?.path !== undefined && load.path !== null) {
      chain.push({ kind: 'path', path: load.path, short: F(load.short), what: 'freight' });
      limit = { kind: 'path', path: load.path };
      break;
    }
    if (load) {
      region = load.from;
      round = load.round;
      note(regions, region);
      chain.push({ kind: 'good', region, good, short: F(load.short) });
      limit = { kind: 'good', region, good };
      continue;
    }
    const behind = trace.idle.find((x) => x.round < round && x.region === region && at(s.processes, x.process).outputs.some((o) => o.good === good));
    if (behind) {
      chain.push({ kind: 'process', site: behind.site, process: behind.process, short: F(behind.short) });
      if (behind.cause.kind === 'good') {
        good = behind.cause.good;
        round = behind.round;
        note(goods, good);
        chain.push({ kind: 'good', region, good, short: F(behind.cause.short) });
        limit = { kind: 'good', region, good };
        continue;
      }
      if (behind.cause.kind === 'shifts') {
        chain.push({ kind: 'shifts', site: behind.site, short: F(behind.cause.short) });
        limit = { kind: 'shifts', site: behind.site };
      } else if (behind.cause.kind === 'ecology') {
        chain.push({ kind: 'ecology', stock: at(s.stocks, behind.cause.stock).id, over: F(behind.cause.over) });
        limit = null;
      }
      break;
    }
    const held = trace.held.find((h) => h.round === round && h.region === region && h.good === good);
    if (held) chain.push({ kind: 'reserve', site: held.site, good, held: F(held.amount) });
    break;
  }
  // Those who send the good, whether or not a load came short, are asked for remedies too.
  for (const o of c.w.orders) {
    if (o.terms.kind === 'delivery' && o.status === 'running' && regions.includes(o.terms.to) && goods.includes(o.terms.good)) note(regions, o.terms.from);
  }
  return { chain, bump: limit, goods, regions, wants };
}

/** What a load of seed not sown takes from the next harvest, by good. */
function harvestLost(c: Ctx, site: SiteId, good: GoodId, amount: number): Quantity[] {
  const region = at(c.s.sites, site).region;
  const processes = at(c.ix.sitesOf, region).flatMap((x) => recipesOf(c.s, x, at(c.w.sites, x).technique)).map((r) => r.def);
  const sow = processes.find((p) => at(c.ix.sows, p.id).includes(good));
  if (!sow) return [];
  let line: Quantity = { good, amount: F(amount) };
  const through = (p: (typeof processes)[number]): Quantity | null => {
    const input = p.inputs.find((i) => i.good === line.good);
    const output = p.outputs.find((o) => o.good === good) ?? p.outputs[0];
    if (!input || !output || input.amount === 0) return null;
    return { good: output.good, amount: F(Math.floor((line.amount * output.amount) / input.amount)) };
  };
  for (let step = 0, p: (typeof processes)[number] | undefined = sow; p && step < 4; step += 1) {
    const next = through(p);
    if (!next) return [];
    line = next;
    if (line.good === good) return [line];
    p = processes.find((q) => q.inputs.some((i) => i.good === line.good));
  }
  return [];
}

/** Whether a technique would ease a shortage of these goods: it makes them for less, or ends their loss. */
function eases(c: Ctx, site: SiteId, technique: number, goods: readonly GoodId[]): boolean {
  const now = recipesOf(c.s, site, at(c.w.sites, site).technique);
  const then = recipesOf(c.s, site, at(c.s.techniques, technique).id);
  const lost = (list: typeof now) => list.filter((r) => r.def.kind === 'loss').reduce((n, r) => n + r.inputs.reduce((m, l) => m + (goods.includes(l.key) ? Math.floor((l.amount * r.cap) / l.per) : 0), 0), 0);
  const made = (list: typeof now) => list.reduce((n, r) => n + r.def.outputs.reduce((m, o) => m + (goods.includes(o.good) ? Math.floor((o.amount * r.cap) / ONE) : 0), 0), 0);
  return lost(then) < lost(now) || made(then) > made(now);
}

/** What can be done, in a fixed order. The planner proposes and the player chooses. */
function remediesFor(run: Replay, state: WorldState, card: { round: number; region: RegionId; good: GoodId; short: number }, t: Traced): Remedy[] {
  const { c, trace } = run;
  const { s } = c;
  const out: Remedy[] = [{ kind: 'cutUse', region: card.region, good: card.good, by: F(card.short) }];
  const wanted = (good: GoodId) => t.wants.filter((x) => x.good === good).reduce((n, x) => Math.max(n, x.amount), 0);
  const stored = t.goods.filter((g) => at(s.goods, g).lasts === 'stored');
  // A region that runs short of what it sends can send less.
  for (const o of state.orders) {
    if (o.terms.kind === 'delivery' && o.status === 'running' && o.terms.from === card.region && stored.includes(o.terms.good)) {
      out.push({ kind: 'cutUse', region: o.terms.to, good: o.terms.good, by: F(wanted(o.terms.good)) });
    }
  }
  const fits = (kit: boolean) => s.sites.flatMap((x) => (!t.regions.includes(x.region) ? [] : x.techniques.filter((k) => at(state.sites, x.id).technique !== k
    && (at(s.techniques, k).kits.kitType !== null) === kit && isOpen(c, k) && eases(c, x.id, k, t.goods)).map((technique) => ({ site: x.id, technique }))));
  for (const f of fits(false)) out.push({ kind: 'switchTechnique', ...f, readyRound: state.clock.round });
  for (const good of stored) {
    for (const region of [card.region, ...t.regions.filter((r) => r !== card.region).sort((a, b) => a - b)]) {
      for (const site of at(c.ix.sitesOf, region)) {
        const held = trace.held.filter((h) => h.site === site && h.good === good && h.round <= card.round);
        const most = held.reduce((n, h) => Math.max(n, h.amount), 0);
        if (most === 0) continue;
        const amount = Math.min(most, wanted(good));
        const seed = held.some((h) => h.purpose === 'seed');
        out.push({ kind: 'drawReserve', site, good, amount: F(amount), costsLater: seed ? harvestLost(c, site, good, amount) : [] });
      }
    }
  }
  for (const good of stored) {
    for (const region of s.regions) {
      if (region.id === card.region || !s.services.some((v) => {
        const stops = at(c.ix.stops, v.id);
        const a = stops.indexOf(region.id);
        return v.freightSlots > 0 && a >= 0 && stops.indexOf(card.region, a + 1) > 0;
      })) continue;
      const spare = trace.spare.filter((x) => x.region === region.id && x.good === good).reduce((n, x) => Math.min(n, x.amount), Infinity);
      if (Number.isFinite(spare) && spare > 0) out.push({ kind: 'askSeat', seat: seatOf(state, region.id), good, amount: F(Math.min(spare, wanted(good))) });
    }
  }
  for (const l of t.chain) {
    if (l.kind !== 'shifts') continue;
    const region = at(s.sites, l.site).region;
    const rested = at(c.ix.groupsOf, region).map((g) => at(state.groups, g)).reduce<{ id: GroupId; week: number } | null>((a, g) => {
      const week = Math.max(g.weekPerCrew.women, g.weekPerCrew.men);
      return !a || week < a.week ? { id: g.id, week } : a;
    }, null);
    if (rested) out.push({ kind: 'lengthenWeek', group: rested.id, shifts: l.short });
  }
  // The next kit that nobody has a claim on yet.
  const inStore = state.kits.some((k) => k.status === 'inStore');
  const next = state.orders.filter((o) => o.terms.kind === 'kit' && o.status === 'unsettled').reduce((n, o) => Math.min(n, Math.max(o.firstRound, state.clock.round)), Infinity);
  const fitted = Number.isFinite(next) ? next : inStore ? state.clock.round : null;
  if (fitted !== null) {
    for (const f of fits(true)) {
      if (state.kits.some((k) => k.site === f.site && k.technique !== null)) continue;
      if (state.orders.some((o) => o.status === 'running' && o.terms.kind === 'kit' && o.terms.site === f.site)) continue;
      out.push({ kind: 'fitKit', ...f, readyRound: nextYear(s, fitted) });
    }
  }
  return out;
}

/** One card for each region and good that runs short, soonest first. */
export function cardsOf(state: WorldState, s: Scenario, prepare: (c: Ctx) => void): ShortageCard[] {
  const run = replay(state, s, prepare);
  const keys: { round: number; region: RegionId; good: GoodId }[] = [];
  for (const m of run.trace.missed) {
    if (!keys.some((k) => k.region === m.region && k.good === m.good)) keys.push({ round: m.round, region: m.region, good: m.good });
  }
  keys.sort((a, b) => a.round - b.round || a.region - b.region || a.good - b.good);
  // The state the remedies speak of is the one with the draft in it.
  const desk: Ctx = { ...run.c, w: copy(state), ev: [], trace: null };
  if (keys.length > 0) prepare(desk);
  return keys.map((k): ShortageCard => {
    const now = run.trace.missed.filter((m) => m.round === k.round && m.region === k.region && m.good === k.good);
    const short = now.reduce((n, m) => n + m.short, 0);
    const most = now.reduce((a, b) => (b.short > a.short ? b : a));
    const traced = traceBack(run, { ...k, short, group: most.group, groupShort: most.short });
    return {
      round: k.round, good: k.good, region: k.region, short: F(short),
      shortInAll: F(run.trace.missed.filter((m) => m.region === k.region && m.good === k.good).reduce((n, m) => n + m.short, 0)),
      chain: traced.chain, oneMore: { worth: F(worthOfOne(state, s, prepare, traced.bump, run.trace, k.good)), good: k.good },
      goesWithout: now.map((m) => ({ group: m.group, short: F(m.short) })),
      remedies: remediesFor(run, desk.w, { ...k, short }, traced),
    };
  });
}

/** The plan replayed with one more unit of the limit, against the plan as it is. */
function worthOfOne(state: WorldState, s: Scenario, prepare: (c: Ctx) => void, bump: Traced['bump'], before: Trace, good: GoodId): number {
  if (!bump) return 0;
  const more = (c: Ctx) => {
    prepare(c);
    if (bump.kind === 'good' && at(s.goods, bump.good).lasts === 'stored') addStock(c.w, depotOf(c, bump.region, bump.good, null), bump.good, ONE);
  };
  const after = replay(state, s, more, bump.kind === 'good' ? null : bump).trace;
  return Math.max(0, missedIn(before, good) - missedIn(after, good));
}

/** See PreviewPlan in src/shared/sim.ts. */
export function previewPlan(state: WorldState, s: Scenario, draft: PlanDraft): ShortageCard[] {
  return cardsOf(state, s, onDesk(draft));
}

/** The four rows of a replay, against the weeks people work now. */
export function comparisonOf(run: Replay, state: WorldState, draft: DraftTerms | null): Comparison {
  const { c, trace } = run;
  const { s, w } = c;
  const kept = new Set(s.sites.flatMap((x) => x.reserves.map((r) => r.good)));
  const losesShift: Comparison['losesShift'] = [];
  let longest: number = longestWeek(w).perCrew;
  for (const g of w.groups) {
    const def = at(s.groups, g.id);
    const crews = def.crews.women + def.crews.men;
    const added = crews === 0 ? 0 : (draft?.burdens ?? []).reduce((n, b) => n + (b.group === g.id ? Math.floor((b.shifts * ONE) / crews) : 0), 0);
    for (const sex of ['women', 'men'] as const) {
      if (def.crews[sex] === 0) continue;
      const more = g.weekPerCrew[sex] + added - at(state.groups, g.id).weekPerCrew[sex];
      longest = Math.max(longest, g.weekPerCrew[sex] + added);
      if (more > 0) losesShift.push({ group: g.id, sex, shifts: F(more) });
    }
  }
  return {
    needsMissed: F(missedIn(trace)), longestWeek: F(longest),
    reserves: [...kept].sort((a, b) => a - b).map((good) => ({ good, amount: F(s.regions.reduce((n, r) => n + stockIn(c, r.id, good), 0)) })),
    carbon: F(trace.carbon), losesShift,
  };
}

/** A replay with a Congress draft adopted, or with the standing orders. */
export function replayDraft(state: WorldState, s: Scenario, draft: DraftTerms | null): Replay {
  return replay(state, s, (c) => { if (draft) enactDraft(c, draft, s.seats.map((x) => x.id), null); });
}

/** See CompareDraft in src/shared/sim.ts. */
export function compareDraft(state: WorldState, s: Scenario, draft: DraftTerms | null): Comparison {
  return comparisonOf(replayDraft(state, s, draft), state, draft);
}

/** The kits a site has room for, by technique. */
export function openings(state: WorldState, s: Scenario): { site: SiteId; technique: KitTerms['technique'] & number }[] {
  const c: Ctx = { s, ix: indexOf(s), w: state, ev: [], trace: null, bump: null };
  return s.sites.flatMap((x) => {
    const taken = state.kits.filter((k) => k.site === x.id && k.technique !== null && k.status !== 'wornOut').length
      + state.orders.filter((o) => o.status === 'running' && o.terms.kind === 'kit' && o.terms.site === x.id
        && !state.kits.some((k) => k.site === x.id && k.technique !== null)).length;
    if (taken >= x.kitSlots) return [];
    return x.techniques.filter((t) => at(s.techniques, t).kits.kitType !== null && at(state.sites, x.id).technique !== t && isOpen(c, t))
      .map((technique) => ({ site: x.id, technique: technique as KitTerms['technique'] & number }));
  });
}

/**
 * See ValueKits in src/shared/sim.ts. The kit is taken to be there and mastered
 * now, so that sites are compared and not delivery dates. Shifts are those the
 * card returns each week, net of staff and repair; building it is paid once.
 */
export function valueKits(state: WorldState, s: Scenario): KitValue[] {
  const before = missedIn(replay(state, s).trace);
  return openings(state, s).map(({ site, technique }) => {
    const { hours } = at(s.techniques, technique);
    const with_ = replay(state, s, (c) => {
      useTechnique(c, site, technique);
      at(c.w.sites, site).mastery.rate = F(ONE);
      for (const m of balanceRota(c, at(s.sites, site).region)) setWeek(c, m.group, m.week);
    });
    return { site, technique, shifts: F(hours.saved - hours.staff - hours.repair), needsMet: F(Math.max(0, before - missedIn(with_.trace))) };
  });
}
export { rateOf, seedHeld };
