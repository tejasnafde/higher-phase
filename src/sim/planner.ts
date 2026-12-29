// The planner. It replays the plan on reported stocks with the ledger's own
// round, for a fixed number of rounds, and reads the trace back from a need
// that is missed to the limit behind it. Nothing here changes the world.
import type { PlanDraft } from '../shared/commands';
import { tightestStretch } from '../shared/ground';
import type { BuildingId, GoodId, GroupId, RegionId, SiteId } from '../shared/ids';
import type { Comparison, DraftTerms, Remedy, ShortageCard, ShortageLink, WorldState } from '../shared/state';
import type { Scenario } from '../shared/scenario';
import type { KitValue, WorksPreview } from '../shared/sim';
import type { KitTerms, Quantity } from '../shared/terms';
import type { ProjectState, StallReason } from '../shared/works';
import {
  addStock, at, cloneTrace, cloneWorld, cloneWorldForReplay, depotOf, F, indexOf, longestWeek, nextYear, ONE, recipesAt, recipesOf, seatOf, stockIn, stopsOf, type Bump, type Ctx, type Trace,
} from './base';
import { buildsFor, crewOf, goesUp, needsBuilding, readyBy, regionOf, stagesOf, waitingFor } from './buildings';
import { isOpen } from './check';
import { closeRound, setWeek, useTechnique } from './close';
import { openForecasts } from './conditions';
import { enactDraft } from './enact';
import { buildBaseReplay, canUseBase, diffDirty, incremental, incrementalReplay, sameReplayInput, type BaseReplay } from './incremental';
import { applyPlanning } from './planning';
import { balanceRota } from './rota';
import { workRound } from './round';

/** A plan replayed: the world it ends in, and what was seen on the way. */
export interface Replay { c: Ctx; trace: Trace; from: number; rounds: number }

/** A test turns it off, to see that the game is the same without it. */
export const reuse = { on: true };
export { incremental };
/**
 * The last base replay of a plan as it stands, keyed by scenario and every replay-relevant field
 * of WorldState (checked structurally via sameReplayInput: everything except minutes, shortages,
 * harvests, seat readyStage, actual.stock [compared via reported.stock], non-transit receipts, and works.stalls).
 */
let lastBase: BaseReplay | null = null;
/** Consecutive drifted trial replays on the same WorldState reference; triggers a base refresh on bursts (e.g. ahead()). */
let driftedStateRef: WorldState | null = null;
let driftedTrialCount = 0;
/** Changes nothing first: the plan as it stands. */
export const asItStands = (): void => {};

/** Replays the plan from reported stocks. `prepare` changes the copy first: a draft, an amendment, a kit. */
export function replay(state: WorldState, s: Scenario, prepare: (c: Ctx) => void = asItStands, bump: Bump | null = null): Replay {
  // The minutes and old receipts have no part in a forecast.
  // Nor has who is ready, so that the next bot finds the replay of the one before.
  const plain = reuse.on && prepare === asItStands && !bump;
  if (reuse.on && incremental.on) {
    const R = s.regions.length;
    const compat = canUseBase(state, s, lastBase);
    if (plain) {
      if (compat) {
        const init = diffDirty(lastBase!.input, state, s, null, true);
        if (!init.anyDiff) {
          const w = cloneWorldForReplay(lastBase!.endState, false);
          const trace = cloneTrace(lastBase!.endTrace);
          return { c: { s, ix: indexOf(s), w, ev: [], trace, bump }, trace, from: lastBase!.from, rounds: lastBase!.rounds };
        }
        // Reuse the round's base incrementally across small bot edits; rebuild once edits accumulate.
        const maxDrift = Math.min(4, Math.floor(R / 2));
        if (!init.globalDirty && init.dirtyCount < maxDrift) {
          const w = cloneWorldForReplay(state, true);
          if (w.clock.phase === 'congress') w.clock.phase = 'dispatch';
          const inc = incrementalReplay(lastBase!, state, w, s, asItStands, null, init);
          if (inc) return inc;
        }
      }
      const built = buildBaseReplay(state, s);
      lastBase = built;
      driftedStateRef = null;
      driftedTrialCount = 0;
      const w = cloneWorldForReplay(built.endState, false);
      const trace = cloneTrace(built.endTrace);
      return { c: { s, ix: indexOf(s), w, ev: [], trace, bump }, trace, from: built.from, rounds: built.rounds };
    }
    // Trial replay (`prepare` or `bump`).
    if (compat && R >= 8) {
      if (state === driftedStateRef) {
        driftedTrialCount += 1;
        // On a burst of trials against a drifted desk (e.g. 20+ ahead() calls), refresh base once so trials run on 1 region.
        if (driftedTrialCount === 2) {
          const stInit = diffDirty(lastBase!.input, state, s, null, true);
          if (stInit.dirtyCount >= 2 || stInit.globalDirty) {
            lastBase = buildBaseReplay(state, s);
            driftedStateRef = null;
            driftedTrialCount = 0;
          }
        }
      } else {
        driftedStateRef = state;
        driftedTrialCount = 0;
      }
    }
    const w = cloneWorldForReplay(state, true);
    const trace: Trace = { idle: [], loads: [], held: [], missed: [], spare: [], carbon: 0, broken: [], stalls: [], finished: [] };
    const c: Ctx = { s, ix: indexOf(s), w, ev: [], trace, bump };
    if (w.clock.phase === 'congress') w.clock.phase = 'dispatch';
    prepare(c);
    if (compat) {
      const inc = incrementalReplay(lastBase!, state, w, s, prepare, bump);
      if (inc) return inc;
      // If `state` itself drifted from `lastBase.input`, refresh `lastBase` once and retry incrementally.
      if (diffDirty(lastBase!.input, state, s, null, true).anyDiff) {
        lastBase = buildBaseReplay(state, s);
        driftedStateRef = null;
        driftedTrialCount = 0;
        const w2 = cloneWorldForReplay(state, true);
        if (w2.clock.phase === 'congress') w2.clock.phase = 'dispatch';
        prepare({ s, ix: indexOf(s), w: w2, ev: [], trace: null, bump });
        const inc2 = incrementalReplay(lastBase, state, w2, s, prepare, bump);
        if (inc2) return inc2;
      }
      return fullReplay(state, s, prepare, bump);
    }
    lastBase = buildBaseReplay(state, s);
    driftedStateRef = null;
    driftedTrialCount = 0;
    const inc = incrementalReplay(lastBase, state, w, s, prepare, bump);
    if (inc) return inc;
    return fullReplay(state, s, prepare, bump);
  }
  const baseHit = reuse.on && lastBase !== null && lastBase.s === s && sameReplayInput(state, lastBase.input);
  if (plain && baseHit) {
    const w = cloneWorldForReplay(lastBase!.endState, false);
    const trace = cloneTrace(lastBase!.endTrace);
    return { c: { s, ix: indexOf(s), w, ev: [], trace, bump }, trace, from: lastBase!.from, rounds: lastBase!.rounds };
  }
  const w = cloneWorldForReplay(state, true);
  const trace: Trace = { idle: [], loads: [], held: [], missed: [], spare: [], carbon: 0, broken: [], stalls: [], finished: [] };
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
  if (plain && !incremental.on) {
    lastBase = {
      s, input: cloneWorldForReplay(state, true), from, rounds, roundData: [], roundTrace: [], projectRegion: new Map(),
      nextTrains: [], roundTotalStockDelta: [], endState: cloneWorldForReplay(w, false), endTrace: cloneTrace(trace),
    };
  }
  return { c, trace, from, rounds };
}

/** Full uncached replay over all regions: the permanent oracle for incrementalReplay. */
export function fullReplay(state: WorldState, s: Scenario, prepare: (c: Ctx) => void = asItStands, bump: Bump | null = null): Replay {
  const w = cloneWorldForReplay(state, true);
  const trace: Trace = { idle: [], loads: [], held: [], missed: [], spare: [], carbon: 0, broken: [], stalls: [], finished: [] };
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

/** Follows a missed need back to the first binding limit. */
function traceNeed(run: Replay, first: { round: number; region: RegionId; good: GoodId; short: number; group: GroupId; groupShort: number }): Traced {
  return traceBack(run, first, { kind: 'need', group: first.group, good: first.good, short: F(first.groupShort) });
}

/** Follows a good that is short, from what wants it to the first binding limit, one tracing pass for each step. */
function traceBack(run: Replay, first: { round: number; region: RegionId; good: GoodId; short: number }, from: ShortageLink): Traced {
  const { c, trace } = run;
  const { s } = c;
  const chain: ShortageLink[] = [from, { kind: 'good', region: first.region, good: first.good, short: F(first.short) }];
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
      const tight = c.w.works ? tightestStretch(s, c.w.works.stretches, load.path) : null;
      if (tight) chain.push({ kind: 'stretch', stretch: tight.stretch, short: F(load.short) });
      break;
    }
    if (load?.loading !== undefined) {
      chain.push({ kind: 'loading', region: load.loading, short: F(load.short) });
      limit = { kind: 'loading', region: load.loading };
      note(regions, load.loading);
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
  // A card that needs a building comes by kit only where that building waits for it.
  const fits = (kit: boolean) => s.sites.flatMap((x) => (!t.regions.includes(x.region) ? [] : x.techniques.filter((k) => at(state.sites, x.id).technique !== k
    && (at(s.techniques, k).kits.kitType !== null) === kit && isOpen(c, k) && eases(c, x.id, k, t.goods)
    && (!needsBuilding(c, k) || waitingFor(c, x.id, k).length > 0)).map((technique) => ({ site: x.id, technique }))));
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
        const stops = stopsOf(c, v.id);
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
  if (state.works) out.push(...toBuild(c, state, card.region, t));
  return out;
}

/** What could be put up or laid against a shortage, in the order of the catalogue. */
function toBuild(c: Ctx, state: WorldState, home: RegionId, t: Traced): Remedy[] {
  const { s } = c;
  const { map } = s;
  if (!map || !state.works) return [];
  const now: Ctx = { ...c, w: state };
  const out: Remedy[] = [];
  const at0 = state.clock.round;
  const has = <K extends ShortageLink['kind']>(kind: K) => t.chain.filter((l): l is Extract<ShortageLink, { kind: K }> => l.kind === kind);
  const shifts = new Set(has('shifts').map((l) => regionOf(c, l.site)));
  const loading = new Set(has('loading').map((l) => l.region));
  const ecology = new Set(has('ecology').map((l) => l.stock));
  for (const region of [home, ...t.regions.filter((r) => r !== home).sort((a, b) => a - b)]) {
    for (const type of map.buildingTypes) {
      const sites = buildsFor(now, type, region);
      if (sites.length === 0) continue;
      const helps = type.uses.some((u) => u.effects.some((e) => (e.kind === 'loading' && loading.has(region))
        || (e.kind === 'relieves' && shifts.has(region)) || (e.kind === 'ecology' && ecology.has(e.stock))
        || (e.kind === 'houses' && shifts.has(region) && at(c.ix.groupsOf, region).some((g) => at(s.groups, g).comes))
        || (e.kind === 'process' && at(s.processes, e.process).outputs.some((o) => t.goods.includes(o.good) && shifts.has(region)))
        || (e.kind === 'takesOver' && at(s.processes, e.process).inputs.some((i) => t.goods.includes(i.good))
          && sites.some((x) => recipesAt(now, x).some((r) => r.process === e.process && r.cap > 0)))))
        || (type.technique !== null && isOpen(c, type.technique) && sites.some((x) => waitingFor(now, x, type.technique as never).length === 0 && eases(now, x, type.technique as number, t.goods)));
      if (helps) out.push({ kind: 'build', building: type.id, region, readyRound: readyBy(s, type.stages, at0) });
    }
  }
  for (const l of has('stretch')) {
    const def = at(map.stretches, l.stretch);
    const row = at(state.works.stretches, l.stretch);
    const busy = state.works.projects.some((p) => p.what.kind === 'line' && p.what.place.kind === 'stretch' && p.what.place.stretch === l.stretch);
    if (busy || row.tracks === 2) continue;
    for (const work of map.lineWorks) {
      if (work.kind === 'siding' || (work.kind === 'repair') !== (row.damage !== undefined) || (work.kind === 'loop' && row.loops >= def.mostLoops)) continue;
      out.push({ kind: 'lineWork', work: work.id, stretch: l.stretch, readyRound: readyBy(s, work.stages, at0) });
    }
  }
  return out;
}

/** A card for each project that stands still or will, unless what it waits for is on its way. */
function stallsOf(run: Replay, state: WorldState): ShortageCard[] {
  const { trace } = run;
  const out: ShortageCard[] = [];
  for (const p of state.works?.projects ?? []) {
    const own = trace.stalls.filter((x) => x.project === p.id && x.reason.kind !== 'season');
    // A kit that is posted for the fitting round is not missing before then.
    const first = own.find((x) => x.reason.kind !== 'kit' || x.reason.order === null || !trace.finished.some((f) => f.project === p.id));
    if (!first) continue;
    out.push(stallCard(run, state, p, first.round, first.reason));
  }
  return out;
}

function stallCard(run: Replay, state: WorldState, p: ProjectState, round: number, reason: StallReason): ShortageCard {
  const { c, trace } = run;
  const { s } = c;
  const region = regionOf(c, p.site);
  const link: ShortageLink = { kind: 'project', project: p.id, reason };
  const kit = goesUp(c, p)?.kit;
  const stage = stagesOf({ ...c, w: state }, p.what)[p.stage];
  // A card must name a good. One that waits for hands of no trade names what the stage is built of.
  const good = (reason.kind === 'goods' ? reason.good : reason.kind === 'kit' && kit ? at(s.kitTypes, kit.kitType).good
    : reason.kind === 'crew' && reason.skill !== null ? at(s.skills, reason.skill).good : null) ?? stage?.goods[0]?.good ?? at(s.goods, 0).id;
  const short = reason.kind === 'goods' || reason.kind === 'crew' ? reason.short : F(reason.kind === 'kit' ? ONE : 0);
  const card: ShortageCard = {
    round, good, region, short, shortInAll: short, chain: [link], oneMore: { worth: F(0), good }, goesWithout: [], remedies: [], project: p.id,
  };
  if (reason.kind === 'goods') {
    const traced = traceBack(run, { round, region, good, short }, link);
    // Asking for less makes no sense of a building: it takes what it takes.
    card.chain = traced.chain;
    card.remedies = remediesFor(run, state, { round, region, good, short }, traced).filter((r) => r.kind !== 'cutUse');
  } else if (reason.kind === 'crew') {
    card.remedies.push({ kind: 'staffProject', project: p.id, shifts: reason.short });
  } else if (reason.kind === 'kit' && kit) {
    const technique = goesUp(c, p)?.technique;
    const next = state.orders.filter((o) => o.terms.kind === 'kit' && o.status === 'unsettled').reduce((n, o) => Math.min(n, Math.max(o.firstRound, state.clock.round)), Infinity);
    if (technique !== null && technique !== undefined && Number.isFinite(next)) card.remedies.push({ kind: 'fitKit', site: p.site, technique, readyRound: nextYear(s, next) });
  }
  if (reason.kind === 'goods' && !card.remedies.some((r) => r.kind === 'staffProject')) {
    const need = crewOf(c, stage?.shifts ?? []).any;
    const crew = state.groups.reduce((n, g) => n + g.week.reduce((m, l) => m + (l.project === p.id ? l.shifts : 0), 0), 0);
    if (crew < need && trace.finished.every((f) => f.project !== p.id)) card.remedies.push({ kind: 'staffProject', project: p.id, shifts: F(need - crew) });
  }
  return card;
}

/** What the desk shows of a plan: who goes without, which projects stand still, and when each will be ready. */
export interface Outlook { cards: ShortageCard[]; stalls: ShortageCard[]; ready: { project: ProjectState['id']; round: number }[] }

/** One card for each region and good that runs short, soonest first. */
export const cardsOf = (state: WorldState, s: Scenario, prepare: (c: Ctx) => void): ShortageCard[] => outlook(state, s, prepare).cards;

/** The conditions still to come that a forecast has counted by their likelihood. */
function restsOn(run: Replay, from: number, to: number): Pick<ShortageCard, 'restsOn'> {
  const list = openForecasts(run.c.s, from, to);
  return list.length > 0 ? { restsOn: list } : {};
}

/** The cards of a plan, and what becomes of its projects, all from one replay. */
export function outlook(state: WorldState, s: Scenario, prepare: (c: Ctx) => void): Outlook {
  const run = replay(state, s, prepare);
  const keys: { round: number; region: RegionId; good: GoodId }[] = [];
  for (const m of run.trace.missed) {
    if (!keys.some((k) => k.region === m.region && k.good === m.good)) keys.push({ round: m.round, region: m.region, good: m.good });
  }
  keys.sort((a, b) => a.round - b.round || a.region - b.region || a.good - b.good);
  // The state the remedies speak of is the one with the draft in it.
  const desk: Ctx = prepare === asItStands ? { ...run.c, w: state, ev: [], trace: null } : { ...run.c, w: cloneWorld(state), ev: [], trace: null };
  if (prepare !== asItStands && (keys.length > 0 || state.works)) prepare(desk);
  const cards = keys.map((k): ShortageCard => {
    const now = run.trace.missed.filter((m) => m.round === k.round && m.region === k.region && m.good === k.good);
    const short = now.reduce((n, m) => n + m.short, 0);
    const most = now.reduce((a, b) => (b.short > a.short ? b : a));
    const traced = traceNeed(run, { ...k, short, group: most.group, groupShort: most.short });
    return {
      round: k.round, good: k.good, region: k.region, short: F(short),
      shortInAll: F(run.trace.missed.filter((m) => m.region === k.region && m.good === k.good).reduce((n, m) => n + m.short, 0)),
      ...restsOn(run, state.clock.round, k.round),
      chain: traced.chain, oneMore: { worth: F(worthOfOne(state, s, prepare, traced.bump, run.trace, k.good)), good: k.good },
      goesWithout: now.map((m) => ({ group: m.group, short: F(m.short) })),
      remedies: remediesFor(run, desk.w, { ...k, short }, traced),
    };
  });
  return { cards, stalls: stallsOf(run, desk.w), ready: run.trace.finished };
}

/** See PreviewWorks in src/shared/sim.ts. */
export function previewWorks(state: WorldState, s: Scenario, draft: PlanDraft): WorksPreview {
  let desk = state;
  const with_ = replay(state, s, (c) => { onDesk(draft)(c); desk = cloneWorld(c.w); });
  const stalls = stallsOf(with_, desk);
  return {
    projects: (desk.works?.projects ?? []).map((p) => ({
      project: p.id, what: p.what, readyRound: with_.trace.finished.find((f) => f.project === p.id)?.round ?? null,
      card: stalls.find((x) => x.project === p.id) ?? null,
    })),
    withDraft: comparisonOf(with_, state, null), asNow: comparisonOf(replay(state, s), state, null),
  };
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
  return replay(state, s, draft ? (c) => { enactDraft(c, draft, s.seats.map((x) => x.id), null); } : asItStands);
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
    return x.techniques.filter((t) => at(s.techniques, t).kits.kitType !== null && at(state.sites, x.id).technique !== t && isOpen(c, t)
      && (!needsBuilding(c, t) || waitingFor(c, x.id, t).length > 0))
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
      const p = needsBuilding(c, technique) ? waitingFor(c, site, technique)[0] : undefined;
      if (p?.what.kind === 'building' && c.w.works) {
        // The building is taken to stand as well.
        const { works } = c.w;
        works.projects = works.projects.filter((x) => x !== p);
        works.buildings.push({ id: works.nextIds.building as BuildingId, type: p.what.type, spot: p.what.spot, site, use: 0, builtRound: c.w.clock.round, idle: null });
        works.nextIds.building += 1;
      }
      useTechnique(c, site, technique);
      at(c.w.sites, site).mastery.rate = F(ONE);
      for (const m of balanceRota(c, at(s.sites, site).region)) setWeek(c, m.group, m.week);
    });
    return { site, technique, shifts: F(hours.saved - hours.staff - hours.repair), needsMet: F(Math.max(0, before - missedIn(with_.trace))) };
  });
}
