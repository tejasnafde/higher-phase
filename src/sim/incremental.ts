// Region-scoped incremental replay. Replays only the regions an act touches,
// following effects through trains, slots, handling, kits, crews and pledges
// as far as they reach. `fullReplay` in planner.ts stays as the exact oracle.
import type { Fixed } from '../shared/fixed';
import type { PathId, RegionId, ServiceId, SiteId } from '../shared/ids';
import type { Scenario } from '../shared/scenario';
import type { WorldState } from '../shared/state';
import type { TrainState } from '../shared/works';
import {
  at, cloneWorldForReplay, copy, F, indexOf, routeOf,
  type BaseRecorder, type Bump, type Ctx, type RecordedShipment, type RoundScope, type Trace,
} from './base';
import { closeRound } from './close';
import { workRound } from './round';

/** Toggle for tests comparing incremental replay against fullReplay. */
export const incremental = { on: true };

/** Per-round trace slice recorded during a base replay. */
export interface BaseRoundTrace {
  idle: Trace['idle'];
  loads: Trace['loads'];
  loadShipKeys: string[];
  held: Trace['held'];
  missed: Trace['missed'];
  spare: Trace['spare'];
  broken: Trace['broken'];
  brokenOwners: BaseRecorder['brokenOwners'];
  stalls: Trace['stalls'];
  finished: Trace['finished'];
}

/** Recorded base replay of a WorldState as it stands, for reuse across trial replays. */
export interface BaseReplay {
  s: Scenario;
  /** Replay-normalised opening state (actual.stock = reported.stock, readyStage = -1, empty minutes/shortages/harvests). */
  input: WorldState;
  from: number;
  rounds: number;
  /** Per-round recorded shipments, capacities, stock/uptake/missed deltas. */
  roundData: BaseRecorder[];
  /** Per-round trace slices. */
  roundTrace: BaseRoundTrace[];
  /** Project ID -> region map across all rounds of the base replay (for filtering stalls/finished). */
  projectRegion: Map<number, RegionId>;
  /** Trains at the start of round k+1 (for skipping timetable when !trainsDirty). */
  nextTrains: TrainState[][];
  /** Total stock delta per round per stock across all regions and paths. */
  roundTotalStockDelta: number[][];
  /** Final state and full trace after all rounds. */
  endState: WorldState;
  endTrace: Trace;
}

/**
 * Exact structural equality between a live WorldState `a` and a normalised BaseReplay input `b`.
 * Checks every replay-relevant field (all fields except minutes, shortages, harvests,
 * seat readyStage, actual.stock [compared against a.reported.stock], non-transit receipts, and works.stalls).
 */
export function sameReplayInput(a: WorldState, b: WorldState): boolean {
  if (a.rng !== b.rng || a.end !== b.end) return false;
  if (a.scenario.key !== b.scenario.key || a.scenario.version !== b.scenario.version) return false;
  const ac = a.clock;
  const bc = b.clock;
  const aPhase = ac.phase === 'congress' ? 'dispatch' : ac.phase;
  const bPhase = bc.phase === 'congress' ? 'dispatch' : bc.phase;
  if (ac.round !== bc.round || ac.progress !== bc.progress || ac.speed !== bc.speed || ac.stage !== bc.stage || ac.turn !== bc.turn || aPhase !== bPhase) return false;
  if (!sameFlatObj(a.nextIds, b.nextIds)) return false;
  if (!sameFlatObj(a.commonRules, b.commonRules)) return false;

  // actual.stock of b was cloned from reported.stock; compare a.reported.stock vs b.actual.stock.
  if (!sameStockTable(a.reported.stock, b.actual.stock)) return false;
  if (!sameObjArray(a.actual.runs, b.actual.runs)) return false;
  if (!sameObjArray(a.actual.transit, b.actual.transit)) return false;
  if (a.actual.remainders.length !== b.actual.remainders.length) return false;
  for (let i = 0; i < a.actual.remainders.length; i += 1) {
    if (a.actual.remainders[i]!.key !== b.actual.remainders[i]!.key || a.actual.remainders[i]!.value !== b.actual.remainders[i]!.value) return false;
  }

  // Active receipts matching transit.
  const transitLen = a.actual.transit.length;
  if (transitLen === 0) {
    if (b.receipts.length !== 0) return false;
  } else {
    const ids = new Set(a.actual.transit.map((t) => t.receipt));
    let bi = 0;
    for (let i = 0; i < a.receipts.length; i += 1) {
      const r = a.receipts[i]!;
      if (!ids.has(r.id)) continue;
      if (bi >= b.receipts.length || !sameFlatObj(r, b.receipts[bi]!)) return false;
      bi += 1;
    }
    if (bi !== b.receipts.length) return false;
  }

  if (!sameSeats(a.seats, b.seats)) return false;
  if (!samePlanned(a.planned, b.planned)) return false;
  if (!sameDeep(a.regions, b.regions)) return false;
  if (!sameDeep(a.sites, b.sites)) return false;
  if (!sameDeep(a.groups, b.groups)) return false;
  if (!sameDeep(a.paths, b.paths)) return false;
  if (!sameDeep(a.services, b.services)) return false;
  if (!sameDeep(a.stocks, b.stocks)) return false;
  if (!sameDeep(a.goods, b.goods)) return false;
  if (!sameDeep(a.orders, b.orders)) return false;
  if (!sameDeep(a.pledges, b.pledges)) return false;
  if (!sameDeep(a.kits, b.kits)) return false;
  if (!sameDeep(a.claims, b.claims)) return false;
  if (!sameDeep(a.planning, b.planning)) return false;
  if (!sameDeep(a.proposals, b.proposals)) return false;
  if (!sameDeep(a.powers, b.powers)) return false;
  if (!sameDeep(a.conditions, b.conditions)) return false;
  if (!sameDeep(a.sentOn, b.sentOn)) return false;
  if (!sameDeep(a.missedByYear, b.missedByYear)) return false;
  if (!sameDeep(a.waitingAppeals, b.waitingAppeals)) return false;
  if ((a.congress === null) !== (b.congress === null)) return false;
  if (a.congress && b.congress && !sameDeep(a.congress.appeals, b.congress.appeals)) return false;

  if (!!a.works !== !!b.works) return false;
  if (a.works && b.works) {
    if (!sameFlatObj(a.works.nextIds, b.works.nextIds)) return false;
    if (!sameDeep(a.works.projects, b.works.projects)) return false;
    if (!sameDeep(a.works.buildings, b.works.buildings)) return false;
    if (!sameDeep(a.works.tracks, b.works.tracks)) return false;
    if (!sameDeep(a.works.stretches, b.works.stretches)) return false;
    if (!sameDeep(a.works.trains, b.works.trains)) return false;
  }
  return true;
}

function sameFlatObj(a: object, b: object): boolean {
  if (a === b) return true;
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  let ca = 0;
  for (const k in ra) {
    const va = ra[k];
    if (va === undefined) continue;
    ca += 1;
    if (!sameDeep(va, rb[k])) return false;
  }
  let cb = 0;
  for (const k in rb) if (rb[k] !== undefined) cb += 1;
  return ca === cb;
}

function sameDeep(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) if (!sameDeep(a[i], b[i])) return false;
    return true;
  }
  if (Array.isArray(b)) return false;
  return sameFlatObj(a, b);
}

function sameObjArray(a: readonly object[], b: readonly object[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (!sameFlatObj(a[i]!, b[i]!)) return false;
  return true;
}

function sameStockTable(a: WorldState['actual']['stock'], b: WorldState['actual']['stock']): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const ra = a[i]!;
    const rb = b[i]!;
    if (ra.length !== rb.length) return false;
    for (let j = 0; j < ra.length; j += 1) {
      if (ra[j]!.good !== rb[j]!.good || ra[j]!.amount !== rb[j]!.amount) return false;
    }
  }
  return true;
}

function sameSeats(a: WorldState['seats'], b: WorldState['seats']): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const sa = a[i]!;
    const sb = b[i]!;
    if (sa.id !== sb.id || sa.control !== sb.control || sa.line !== sb.line || sa.standing !== sb.standing || sa.votes !== sb.votes) return false;
    if (!sameObjArray(sa.trust, sb.trust)) return false;
  }
  return true;
}

function samePlanned(a: WorldState['planned'], b: WorldState['planned']): boolean {
  if (!sameObjArray(a.finalUses, b.finalUses)) return false;
  if (!sameObjArray(a.floors, b.floors)) return false;
  if (!sameDeep(a.limits, b.limits)) return false;
  if (a.runs.length !== b.runs.length) return false;
  for (let i = 0; i < a.runs.length; i += 1) {
    const ra = a.runs[i]!;
    const rb = b.runs[i]!;
    if (ra.site !== rb.site || ra.process !== rb.process || ra.byRound.length !== rb.byRound.length) return false;
    for (let j = 0; j < ra.byRound.length; j += 1) if (ra.byRound[j] !== rb.byRound[j]) return false;
  }
  if (!sameDeep(a.socialProduct, b.socialProduct)) return false;
  if (!sameDeep(a.spare, b.spare)) return false;
  return true;
}

/** Runs a full base replay and records per-round snapshots and shipment/stock/trace metadata. */
export function buildBaseReplay(state: WorldState, s: Scenario): BaseReplay {
  const input = cloneWorldForReplay(state, true);
  if (input.clock.phase === 'congress') input.clock.phase = 'dispatch';
  const w = cloneWorldForReplay(input, false);
  const trace: Trace = { idle: [], loads: [], held: [], missed: [], spare: [], carbon: 0, broken: [], stalls: [], finished: [] };
  const c: Ctx = { s, ix: indexOf(s), w, ev: [], trace, bump: null };
  const from = w.clock.round;
  const end = s.length.years === null ? Infinity : s.length.years * s.length.roundsPerYear;
  const rounds = w.end ? 0 : Math.min(s.rules.previewRounds, end - from);

  const roundData: BaseRecorder[] = [];
  const roundTrace: BaseRoundTrace[] = [];
  const projectRegion = new Map<number, RegionId>();
  const nextTrains: TrainState[][] = [];
  const roundTotalStockDelta: number[][] = [];
  const R = s.regions.length;
  const P = s.paths.length;
  const ST = s.stocks.length;
  const G = s.goods.length;

  for (let k = 0; k < rounds; k += 1) {
    if (w.works) {
      for (let i = 0; i < w.works.projects.length; i += 1) {
        const p = w.works.projects[i]!;
        if (!projectRegion.has(p.id)) projectRegion.set(p.id, at(s.sites, p.site).region);
      }
    }
    const rec: BaseRecorder = {
      roundIdx: k,
      late: [],
      handlingAfterLoaders: [],
      handlingAfterShipments: [],
      slotsOpen: [],
      seatsOpen: [],
      serviceSlotsOpen: [],
      serviceSeatsOpen: [],
      shipments: [],
      sendOnAmount: 0,
      sendOnSlots: 0,
      fitterSeats: [],
      clearedServices: [],
      stockByRegion: Array.from({ length: ST }, () => new Array<number>(R).fill(0)),
      stockByPath: Array.from({ length: ST }, () => new Array<number>(P).fill(0)),
      carbonByRegion: new Array<number>(R).fill(0),
      carbonByPath: new Array<number>(P).fill(0),
      missedByRegion: new Array<number>(R).fill(0),
      uptakeByGoodRegion: k === rounds - 1 ? Array.from({ length: G }, () => Array.from({ length: R }, () => ({ attended: 0, unmet: 0, leftOver: 0 }))) : null,
      traceStart: {
        idle: trace.idle.length,
        loads: trace.loads.length,
        held: trace.held.length,
        missed: trace.missed.length,
        spare: trace.spare.length,
        broken: trace.broken.length,
        stalls: trace.stalls.length,
        finished: trace.finished.length,
      },
      loadShipKeys: [],
      brokenOwners: [],
      pledgeStatusAfter: new Map(),
    };
    c.rec = rec;
    c.ev.length = 0;
    const rw = workRound(c);
    closeRound(c, rw);
    c.rec = null;

    roundData.push(rec);
    nextTrains.push(w.works ? w.works.trains.map((t) => ({ ...t, loads: t.loads.map((l) => ({ ...l })) })) : []);
    const totals = new Array<number>(ST).fill(0);
    for (let st = 0; st < ST; st += 1) {
      let sum = 0;
      const byR = rec.stockByRegion[st]!;
      for (let r = 0; r < R; r += 1) sum += byR[r]!;
      const byP = rec.stockByPath[st]!;
      for (let p = 0; p < P; p += 1) sum += byP[p]!;
      totals[st] = sum;
    }
    roundTotalStockDelta.push(totals);
    roundTrace.push({
      idle: trace.idle.slice(rec.traceStart.idle),
      loads: trace.loads.slice(rec.traceStart.loads),
      loadShipKeys: rec.loadShipKeys,
      held: trace.held.slice(rec.traceStart.held),
      missed: trace.missed.slice(rec.traceStart.missed),
      spare: trace.spare.slice(rec.traceStart.spare),
      broken: trace.broken.slice(rec.traceStart.broken),
      brokenOwners: rec.brokenOwners,
      stalls: trace.stalls.slice(rec.traceStart.stalls),
      finished: trace.finished.slice(rec.traceStart.finished),
    });
  }

  return {
    s,
    input,
    from,
    rounds,
    roundData,
    roundTrace,
    projectRegion,
    nextTrains,
    roundTotalStockDelta,
    endState: w,
    endTrace: trace,
  };
}

interface DirtyInit {
  dirty: Uint8Array;
  dirtyServices: Uint8Array;
  dirtyPaths: Uint8Array;
  dirtyOrderIds: Set<number>;
  dirtyPledgeIds: Set<number>;
  dirtyKitIds: Set<number>;
  trainsDirty: boolean;
  spareDirty: boolean;
  globalDirty: boolean;
  dirtyCount: number;
  anyDiff: boolean;
}

/** Diffs `w` (after `prepare(c)`) against `base0` (base.roundStart[0]) to find all touched regions, services, and paths. */
function diffDirty(base0: WorldState, w: WorldState, s: Scenario, bump: Bump | null): DirtyInit {
  const ix = indexOf(s);
  const R = s.regions.length;
  const dirty = new Uint8Array(R);
  const dirtyServices = new Uint8Array(s.services.length);
  const dirtyPaths = new Uint8Array(s.paths.length);
  const dirtyOrderIds = new Set<number>();
  const dirtyPledgeIds = new Set<number>();
  const dirtyKitIds = new Set<number>();
  let trainsDirty = false;
  let spareDirty = false;
  let globalDirty = false;
  let anyDiff = bump !== null;
  let dirtyCount = 0;

  const markRegion = (r: number) => {
    if (r < 0 || r >= R || dirty[r]) return;
    dirty[r] = 1;
    dirtyCount += 1;
    anyDiff = true;
    // Static closure: relief components and cross-region yield grounds.
    for (const comp of ix.reliefCompsOfRegion[r]!) {
      for (const g of ix.reliefGroupsOfComp[comp]!) markRegion(at(s.groups, g).region);
    }
    const ground = ix.groundOf[r];
    if (ground !== null && ground !== undefined) {
      for (const p of ix.plotsOn[ground] ?? []) {
        for (const y of p.yields) markRegion(at(s.sites, y.site).region);
      }
    }
  };

  if (w.end !== base0.end || w.clock.round !== base0.clock.round || w.clock.progress !== base0.clock.progress) globalDirty = true;
  if (!sameFlatObj(w.commonRules, base0.commonRules)) globalDirty = true;
  if (!sameDeep(w.powers, base0.powers)) globalDirty = true;
  if (!sameDeep(w.conditions, base0.conditions)) globalDirty = true;
  if (!sameDeep(w.claims, base0.claims)) globalDirty = true;
  if (!sameDeep(w.proposals, base0.proposals)) globalDirty = true;
  if (!sameDeep(w.pledges, base0.pledges)) globalDirty = true;
  if (!sameDeep(w.goods, base0.goods)) globalDirty = true;
  if (!sameDeep(w.paths, base0.paths)) globalDirty = true;
  if (!sameSeats(w.seats, base0.seats)) globalDirty = true;
  if (!sameDeep(w.actual.transit, base0.actual.transit)) globalDirty = true;

  if (globalDirty) {
    return { dirty, dirtyServices, dirtyPaths, dirtyOrderIds, dirtyPledgeIds, dirtyKitIds, trainsDirty, spareDirty, globalDirty: true, dirtyCount: R, anyDiff: true };
  }

  // Bump
  if (bump) {
    if (bump.kind === 'shifts' || bump.kind === 'mastery') markRegion(at(s.sites, bump.site).region);
    else if (bump.kind === 'loading') markRegion(bump.region);
    else if (bump.kind === 'path') {
      dirtyPaths[bump.path] = 1;
      const [a, b] = at(s.paths, bump.path).ends;
      markRegion(a);
      markRegion(b);
    }
  }

  // Regions
  for (let r = 0; r < R; r += 1) {
    if (!sameDeep(w.regions[r], base0.regions[r])) {
      if (w.regions[r]!.seat !== base0.regions[r]!.seat) globalDirty = true;
      markRegion(r);
    }
  }
  // Sites & stocks
  for (let i = 0; i < s.sites.length; i += 1) {
    if (!sameDeep(w.sites[i], base0.sites[i]) || !sameObjArray(w.actual.stock[i]!, base0.actual.stock[i]!)) {
      markRegion(at(s.sites, i).region);
    }
  }
  // Groups
  for (let i = 0; i < s.groups.length; i += 1) {
    if (!sameDeep(w.groups[i], base0.groups[i])) {
      markRegion(at(s.groups, i).region);
      for (const l of w.groups[i]!.week) if (l.site !== null) markRegion(at(s.sites, l.site).region);
      for (const l of base0.groups[i]!.week) if (l.site !== null) markRegion(at(s.sites, l.site).region);
      for (const a of w.groups[i]!.away) if (a.class) markRegion(at(s.sites, a.class.site).region);
      for (const a of base0.groups[i]!.away) if (a.class) markRegion(at(s.sites, a.class.site).region);
    }
  }
  // Planned runs, floors, finalUses, limits, spare
  if (!sameObjArray(w.planned.floors, base0.planned.floors)) {
    const map = new Map(base0.planned.floors.map((x) => [`${x.region}:${x.good}`, x.perRound]));
    for (const x of w.planned.floors) if (map.get(`${x.region}:${x.good}`) !== x.perRound) markRegion(x.region);
    const map2 = new Map(w.planned.floors.map((x) => [`${x.region}:${x.good}`, x.perRound]));
    for (const x of base0.planned.floors) if (map2.get(`${x.region}:${x.good}`) !== x.perRound) markRegion(x.region);
  }
  if (!sameObjArray(w.planned.finalUses, base0.planned.finalUses)) {
    const map = new Map(base0.planned.finalUses.map((x) => [`${x.region}:${x.good}`, x.perRound]));
    for (const x of w.planned.finalUses) if (map.get(`${x.region}:${x.good}`) !== x.perRound) markRegion(x.region);
    const map2 = new Map(w.planned.finalUses.map((x) => [`${x.region}:${x.good}`, x.perRound]));
    for (const x of base0.planned.finalUses) if (map2.get(`${x.region}:${x.good}`) !== x.perRound) markRegion(x.region);
  }
  if (!sameDeep(w.planned.limits, base0.planned.limits)) {
    const markLimit = (l: WorldState['planned']['limits'][number]) => {
      if (l.kind === 'week') markRegion(at(s.groups, l.group).region);
      else markRegion(l.region);
    };
    for (const l of w.planned.limits) markLimit(l);
    for (const l of base0.planned.limits) markLimit(l);
  }
  if (w.planned.runs.length !== base0.planned.runs.length) {
    const map = new Map(base0.planned.runs.map((r) => [`${r.site}:${r.process}`, r]));
    for (const r of w.planned.runs) {
      const prev = map.get(`${r.site}:${r.process}`);
      if (!prev || !sameDeep(r.byRound, prev.byRound)) markRegion(at(s.sites, r.site).region);
    }
    const map2 = new Map(w.planned.runs.map((r) => [`${r.site}:${r.process}`, r]));
    for (const r of base0.planned.runs) if (!map2.has(`${r.site}:${r.process}`)) markRegion(at(s.sites, r.site).region);
  } else {
    for (let i = 0; i < w.planned.runs.length; i += 1) {
      const a = w.planned.runs[i]!;
      const b = base0.planned.runs[i]!;
      if (a.site !== b.site || a.process !== b.process || !sameDeep(a.byRound, b.byRound)) {
        markRegion(at(s.sites, a.site).region);
        markRegion(at(s.sites, b.site).region);
      }
    }
  }
  if (!sameDeep(w.planned.spare, base0.planned.spare)) {
    spareDirty = true;
    anyDiff = true;
    if (s.spare) {
      markRegion(at(s.sites, s.spare.from).region);
      markRegion(at(s.sites, s.spare.store.site).region);
      dirtyPaths[s.spare.path] = 1;
      dirtyServices[s.spare.store.service] = 1;
    }
  }

  // Services
  for (let i = 0; i < s.services.length; i += 1) {
    if (!sameDeep(w.services[i], base0.services[i])) {
      trainsDirty = true;
      anyDiff = true;
      dirtyServices[i] = 1;
      for (const p of routeOf({ s, w }, i as ServiceId)) dirtyPaths[p] = 1;
      for (const p of routeOf({ s, w: base0 }, i as ServiceId)) dirtyPaths[p] = 1;
    }
  }

  // Orders
  const baseOrders = new Map(base0.orders.map((o) => [o.id, o]));
  const curOrders = new Map(w.orders.map((o) => [o.id, o]));
  const markOrder = (o: WorldState['orders'][number]) => {
    dirtyOrderIds.add(o.id);
    anyDiff = true;
    const t = o.terms;
    if (t.kind === 'delivery' || t.kind === 'travel') {
      markRegion(t.from);
      markRegion(t.to);
      dirtyServices[t.service] = 1;
    } else if (t.kind === 'kit') {
      for (const r of at(s.seats, o.giver).regions) markRegion(r);
      if (t.site !== null) markRegion(at(s.sites, t.site).region);
      if (t.service !== null) dirtyServices[t.service] = 1;
    } else if (t.kind === 'crewLoan') {
      markRegion(at(s.groups, t.group).region);
      markRegion(t.to);
    } else {
      globalDirty = true;
    }
  };
  for (const o of w.orders) {
    const prev = baseOrders.get(o.id);
    if (!prev || !sameDeep(o, prev)) {
      markOrder(o);
      if (prev) markOrder(prev);
    }
  }
  for (const o of base0.orders) if (!curOrders.has(o.id)) markOrder(o);

  // Kits
  const baseKits = new Map(base0.kits.map((k) => [k.id, k]));
  for (const k of w.kits) {
    const prev = baseKits.get(k.id);
    if (!prev || !sameDeep(k, prev)) {
      dirtyKitIds.add(k.id);
      markRegion(at(s.sites, k.site).region);
      if (prev) markRegion(at(s.sites, prev.site).region);
    }
  }

  // Works (buildings, tracks, projects, stretches, trains)
  if (w.works && base0.works) {
    for (let i = 0; i < w.works.stretches.length; i += 1) {
      if (!sameFlatObj(w.works.stretches[i]!, base0.works.stretches[i]!)) {
        trainsDirty = true;
        anyDiff = true;
        const stDef = at(s.map!.stretches, i);
        dirtyPaths[stDef.path] = 1;
        markRegion(at(s.sites, stDef.site).region);
      }
    }
    if (!sameDeep(w.works.trains, base0.works.trains)) {
      trainsDirty = true;
      anyDiff = true;
    }
    const baseB = new Map(base0.works.buildings.map((b) => [b.id, b]));
    const curB = new Map(w.works.buildings.map((b) => [b.id, b]));
    for (const b of w.works.buildings) {
      const prev = baseB.get(b.id);
      if (!prev || !sameDeep(b, prev)) markRegion(at(s.sites, b.site).region);
    }
    for (const b of base0.works.buildings) if (!curB.has(b.id)) markRegion(at(s.sites, b.site).region);

    const baseT = new Map(base0.works.tracks.map((t) => [t.id, t]));
    const curT = new Map(w.works.tracks.map((t) => [t.id, t]));
    for (const t of w.works.tracks) {
      const prev = baseT.get(t.id);
      if (!prev || !sameDeep(t, prev)) markRegion(at(s.map!.grounds, t.spot.ground).region);
    }
    for (const t of base0.works.tracks) if (!curT.has(t.id)) markRegion(at(s.map!.grounds, t.spot.ground).region);

    const baseP = new Map(base0.works.projects.map((p) => [p.id, p]));
    const curP = new Map(w.works.projects.map((p) => [p.id, p]));
    for (const p of w.works.projects) {
      const prev = baseP.get(p.id);
      if (!prev || !sameDeep(p, prev)) markRegion(at(s.sites, p.site).region);
    }
    for (const p of base0.works.projects) if (!curP.has(p.id)) markRegion(at(s.sites, p.site).region);
  }

  // Pull in spare source region if spare path is dirty.
  if (s.spare && dirtyPaths[s.spare.path]) markRegion(at(s.sites, s.spare.from).region);
  // Pull in cross-region crewLoans / railGangs / away training originating from dirty regions.
  for (let pass = 0; pass < 2; pass += 1) {
    for (const o of w.orders) {
      if (o.terms.kind === 'crewLoan' && dirty[at(s.groups, o.terms.group).region]) markRegion(o.terms.to);
    }
    for (let r = 0; r < R; r += 1) {
      if (!dirty[r]) continue;
      for (const g of ix.groupsOf[r]!) {
        for (const l of w.groups[g]!.week) if (l.site !== null) markRegion(at(s.sites, l.site).region);
        for (const a of w.groups[g]!.away) if (a.class) markRegion(at(s.sites, a.class.site).region);
      }
    }
  }

  return { dirty, dirtyServices, dirtyPaths, dirtyOrderIds, dirtyPledgeIds, dirtyKitIds, trainsDirty, spareDirty, globalDirty, dirtyCount, anyDiff };
}

/** Verifies that all shipments, sendOn, fitters and cleared wagons in a partial round did not leak effects to clean regions. */
export function verifyPartialRound(c: Ctx): void {
  const scope = c.scope;
  if (!scope) return;
  const { baseRound, dirty, dirtyServices, dirtyPaths, cleanBaseShipments } = scope;
  const baseByKey = new Map<string, RecordedShipment>();
  for (const sh of baseRound.shipments) baseByKey.set(sh.key, sh);
  const actualByKey = new Map<string, RecordedShipment>();
  for (const sh of scope.actualShipments) actualByKey.set(sh.key, sh);

  const expandForResource = (sh: RecordedShipment) => {
    scope.addRegion(sh.from);
    scope.addRegion(sh.to);
    scope.addService(sh.service);
    for (const p of sh.legs) scope.addPath(p);
  };

  // Check every actual shipment against its base counterpart.
  for (const sh of scope.actualShipments) {
    const b = baseByKey.get(sh.key);
    if (!b) {
      expandForResource(sh);
      continue;
    }
    const diffOutcome = sh.left !== b.left || sh.received !== b.received || sh.waits !== b.waits
      || sh.slotsUsed !== b.slotsUsed || sh.seatsUsed !== b.seatsUsed
      || sh.kitId !== b.kitId || sh.handlingFromDelta !== b.handlingFromDelta || sh.handlingToDelta !== b.handlingToDelta;
    if (diffOutcome) {
      scope.addRegion(sh.from);
      scope.addRegion(sh.to);
      if (sh.slotsUsed !== b.slotsUsed || sh.seatsUsed !== b.seatsUsed) {
        scope.addService(sh.service);
        for (const p of sh.legs) scope.addPath(p);
      }
      continue;
    }
    // Condition S: capacity-limited in partial run where clean shipments also used the same resource,
    // and inputs (ordered or there) differed from base (so this shipment might have claimed more before a clean one).
    const capLimited = sh.left < Math.min(sh.ordered, sh.there);
    if (capLimited && (sh.ordered !== b.ordered || sh.there !== b.there)) {
      const sharesClean = sh.legs.some((p) => (sh.people ? scope.cleanSeats[p]! > 0 : scope.cleanSlots[p]! > 0))
        || (!sh.people && !dirty[sh.to] && scope.cleanHandling[sh.to]! > 0)
        || (!sh.people && !dirty[sh.from] && scope.cleanHandling[sh.from]! > 0);
      if (sharesClean) expandForResource(sh);
    }
  }
  // Check if any non-clean base shipment disappeared in the partial run.
  for (const b of baseRound.shipments) {
    if (cleanBaseShipments.has(b.key)) continue;
    if (!actualByKey.has(b.key)) expandForResource(b);
  }
  // Check sendOn
  if (scope.sendOnTouched && (scope.actualSendOnAmount !== baseRound.sendOnAmount || scope.actualSendOnSlots !== baseRound.sendOnSlots) && c.s.spare) {
    scope.addPath(c.s.spare.path);
  }
  // Check fitters
  for (const f of scope.actualFitterSeats) {
    const bf = baseRound.fitterSeats.find((x) => x.order === f.order);
    if (!bf || bf.service !== f.service || bf.seats !== f.seats) {
      scope.addService(f.service);
      for (const p of f.legs) scope.addPath(p);
      if (bf) {
        scope.addService(bf.service);
        for (const p of bf.legs) scope.addPath(p);
      }
    }
  }
  for (const bf of baseRound.fitterSeats) {
    const orderDirty = scope.isOrderDirty(bf.order) || dirtyServices[bf.service] || bf.legs.some((p) => dirtyPaths[p]);
    if (!orderDirty) continue;
    if (!scope.actualFitterSeats.some((x) => x.order === bf.order)) {
      scope.addService(bf.service);
      for (const p of bf.legs) scope.addPath(p);
    }
  }
  // Check cleared services from proposals in D
  for (const v of scope.actualCleared) if (!baseRound.clearedServices.includes(v)) scope.addService(v);
  for (const v of baseRound.clearedServices) {
    // Only check if the proposal's site is in D
    const prop = c.w.proposals.find((p) => p.status === 'accepted' && c.s.proposals.some((d) => d.key === p.key && d.effect.kind === 'clearsWaitingWagon' && d.effect.service === v));
    if (prop && dirty[at(c.s.sites, prop.site).region] && !scope.actualCleared.includes(v)) scope.addService(v);
  }
}

/** Runs an incremental replay against a cached BaseReplay, returning null to fall back to fullReplay when global state changed. */
export function incrementalReplay(
  base: BaseReplay,
  state: WorldState,
  wAfterPrepare: WorldState,
  s: Scenario,
  prepare: (c: Ctx) => void,
  bump: Bump | null,
): { c: Ctx; trace: Trace; from: number; rounds: number } | null {
  const ix = indexOf(s);
  const { rounds, from } = base;
  if (rounds === 0) {
    const trace: Trace = { idle: [], loads: [], held: [], missed: [], spare: [], carbon: 0, broken: [], stalls: [], finished: [] };
    return { c: { s, ix, w: wAfterPrepare, ev: [], trace, bump }, trace, from, rounds };
  }

  const init = diffDirty(base.input, wAfterPrepare, s, bump);
  if (init.globalDirty) return null;

  // Fast path: prepare changed nothing at all.
  if (!init.anyDiff) {
    const w = cloneWorldForReplay(base.endState, false);
    const trace = copy(base.endTrace);
    return { c: { s, ix, w, ev: [], trace, bump }, trace, from, rounds };
  }

  const R = s.regions.length;
  const ST = s.stocks.length;
  const G = s.goods.length;
  // If half or more of regions are already dirty, full replay is simpler and just as fast.
  if (init.dirtyCount * 2 >= R) return null;

  const dirty = init.dirty;
  const dirtyServices = init.dirtyServices;
  const dirtyPaths = init.dirtyPaths;
  const dirtyOrderIds = init.dirtyOrderIds;
  const dirtyPledgeIds = init.dirtyPledgeIds;
  const dirtyKitIds = init.dirtyKitIds;
  let trainsDirty = init.trainsDirty;
  const spareDirty = init.spareDirty;
  let dirtyCount = init.dirtyCount;
  let dirtyList: RegionId[] = [];
  const rebuildDirtyList = () => {
    dirtyList = [];
    for (let r = 0; r < R; r += 1) if (dirty[r]) dirtyList.push(r as RegionId);
  };
  rebuildDirtyList();

  let w = wAfterPrepare;
  let perRoundCleanShips: Set<string>[] = [];
  let perRoundCleanPathTraffic: Uint8Array[] = [];
  let perRoundDirtyTraces: Trace[] = [];
  let perRoundDirtyStockDelta: number[][] = [];
  let perRoundDirtyCarbon: number[] = [];
  let perRoundDirtyMissed: number[] = [];
  let lastRoundDirtyUptake: { attended: number; unmet: number; leftOver: number }[] | null = null;
  let anySendOnTouched = false;

  // Outer pass loop: runs once in ~95% of trials (zero savepoints needed!).
  // Only if a cross-region effect expands `dirty`, restarts cleanly from round 0 with the expanded `dirty` set.
  let pass = 0;
  while (true) {
    pass += 1;
    if (pass > R + 2 || dirtyCount * 2 >= R) return null;
    if (pass > 1) {
      w = cloneWorldForReplay(state, true);
      if (w.clock.phase === 'congress') w.clock.phase = 'dispatch';
      const prepCtx: Ctx = { s, ix, w, ev: [], trace: null, bump };
      prepare(prepCtx);
    }
    // Avoid ID collisions between objects created in dirty regions during replay and
    // clean objects already created in `base.endState`.
    const beIds = base.endState.nextIds;
    if (w.nextIds.run < beIds.run) w.nextIds.run = beIds.run;
    if (w.nextIds.receipt < beIds.receipt) w.nextIds.receipt = beIds.receipt;
    if (w.nextIds.kit < beIds.kit) w.nextIds.kit = beIds.kit;
    if (w.nextIds.proposal < beIds.proposal) w.nextIds.proposal = beIds.proposal;
    if (w.nextIds.appeal < beIds.appeal) w.nextIds.appeal = beIds.appeal;
    if (w.works && base.endState.works) {
      const bwIds = base.endState.works.nextIds;
      if (w.works.nextIds.building < bwIds.building) w.works.nextIds.building = bwIds.building;
      if (w.works.nextIds.track < bwIds.track) w.works.nextIds.track = bwIds.track;
      if (w.works.nextIds.project < bwIds.project) w.works.nextIds.project = bwIds.project;
    }
    perRoundCleanShips = [];
    perRoundCleanPathTraffic = [];
    perRoundDirtyTraces = [];
    perRoundDirtyStockDelta = [];
    perRoundDirtyCarbon = [];
    perRoundDirtyMissed = [];
    lastRoundDirtyUptake = null;
    anySendOnTouched = false;

    let restarted = false;
    for (let k = 0; k < rounds; k += 1) {
      const baseRound = base.roundData[k]!;
      const baseNextTrains = base.nextTrains[k]!;

      // Compute which base shipments are clean vs touched under current dirty sets.
      const cleanBaseShipments = new Set<string>();
      const cleanPathTraffic = new Uint8Array(s.paths.length);
      const cleanSlots = new Array<number>(s.paths.length).fill(0);
      const cleanSeats = new Array<number>(s.paths.length).fill(0);
      const cleanServiceSlots = s.services.map((v) => routeOf({ s, w }, v.id).map(() => 0));
      const cleanServiceSeats = s.services.map((v) => routeOf({ s, w }, v.id).map(() => 0));
      const cleanHandling = new Array<number>(R).fill(0);

      for (const sh of baseRound.shipments) {
        const orderDirty = sh.order !== null && dirtyOrderIds.has(sh.order);
        const pledgeDirty = sh.pledge !== null && dirtyPledgeIds.has(sh.pledge);
        const kitDirty = sh.kitId !== null && dirtyKitIds.has(sh.kitId);
        const isSpareStore = sh.kind === 'spareStore' && spareDirty;
        const touched = dirty[sh.from] || dirty[sh.to] || dirtyServices[sh.service]
          || sh.legs.some((p) => dirtyPaths[p]) || orderDirty || pledgeDirty || kitDirty || isSpareStore;
        if (touched) continue;
        cleanBaseShipments.add(sh.key);
        const route = routeOf({ s, w }, sh.service);
        for (const p of sh.legs) {
          if (sh.people) cleanSeats[p] = cleanSeats[p]! + sh.seatsUsed;
          else {
            cleanSlots[p] = cleanSlots[p]! + sh.slotsUsed;
            if (sh.slotsUsed > 0) cleanPathTraffic[p] = 1;
          }
          const leg = route.indexOf(p);
          if (leg >= 0) {
            if (sh.people) cleanServiceSeats[sh.service]![leg] = cleanServiceSeats[sh.service]![leg]! + sh.seatsUsed;
            else cleanServiceSlots[sh.service]![leg] = cleanServiceSlots[sh.service]![leg]! + sh.slotsUsed;
          }
        }
        if (!sh.people) {
          cleanHandling[sh.from] = cleanHandling[sh.from]! + sh.handlingFromDelta;
          cleanHandling[sh.to] = cleanHandling[sh.to]! + sh.handlingToDelta;
        }
      }
      // Clean sendOn
      const spareFromRegion = s.spare ? at(s.sites, s.spare.from).region : -1;
      const sendOnTouched = s.spare !== undefined && (spareDirty || dirty[spareFromRegion] === 1 || dirtyPaths[s.spare.path] === 1);
      if (sendOnTouched) anySendOnTouched = true;
      if (s.spare && !sendOnTouched && baseRound.sendOnSlots > 0) {
        cleanSlots[s.spare.path] = cleanSlots[s.spare.path]! + baseRound.sendOnSlots;
        cleanPathTraffic[s.spare.path] = 1;
      }
      // Clean fitter seats
      for (const f of baseRound.fitterSeats) {
        const fTouched = dirtyOrderIds.has(f.order) || dirtyServices[f.service] === 1 || f.legs.some((p) => dirtyPaths[p] === 1);
        if (fTouched) continue;
        const route = routeOf({ s, w }, f.service);
        for (const p of f.legs) {
          cleanSeats[p] = cleanSeats[p]! + f.seats;
          const leg = route.indexOf(p);
          if (leg >= 0) cleanServiceSeats[f.service]![leg] = cleanServiceSeats[f.service]![leg]! + f.seats;
        }
      }

      const roundTrace: Trace = { idle: [], loads: [], held: [], missed: [], spare: [], carbon: 0, broken: [], stalls: [], finished: [] };
      const scope: RoundScope = {
        roundIdx: k,
        isLastRound: k === rounds - 1,
        dirty,
        dirtyList,
        dirtyServices,
        dirtyPaths,
        trainsDirty,
        baseRound,
        baseStart: base.input,
        baseNextTrains,
        actualShipments: [],
        actualSendOnAmount: 0,
        actualSendOnSlots: 0,
        actualFitterSeats: [],
        actualCleared: [],
        cleanBaseShipments,
        cleanPathTraffic,
        cleanSlots,
        cleanSeats,
        cleanServiceSlots,
        cleanServiceSeats,
        cleanHandling,
        sendOnTouched,
        dirtyStockDelta: new Array<number>(ST).fill(0),
        dirtyCarbon: 0,
        dirtyMissed: 0,
        dirtyUptake: k === rounds - 1 ? Array.from({ length: G }, () => ({ attended: 0, unmet: 0, leftOver: 0 })) : null,
        restart: false,
        fallbackFull: false,
        curShipKey: '',
        addRegion(r: RegionId) {
          if (dirty[r]) return;
          dirty[r] = 1;
          dirtyCount += 1;
          scope.restart = true;
          for (const comp of ix.reliefCompsOfRegion[r]!) {
            for (const g of ix.reliefGroupsOfComp[comp]!) scope.addRegion(at(s.groups, g).region);
          }
          const ground = ix.groundOf[r];
          if (ground !== null && ground !== undefined) {
            for (const p of ix.plotsOn[ground] ?? []) {
              for (const y of p.yields) scope.addRegion(at(s.sites, y.site).region);
            }
          }
          for (const o of w.orders) {
            if (o.terms.kind === 'crewLoan' && at(s.groups, o.terms.group).region === r) scope.addRegion(o.terms.to);
          }
          for (const g of ix.groupsOf[r]!) {
            for (const l of base.input.groups[g]!.week) if (l.site !== null) scope.addRegion(at(s.sites, l.site).region);
            for (const a of base.input.groups[g]!.away) if (a.class) scope.addRegion(at(s.sites, a.class.site).region);
          }
        },
        addService(v: ServiceId) {
          if (!dirtyServices[v]) {
            dirtyServices[v] = 1;
            scope.restart = true;
          }
          for (const sh of baseRound.shipments) {
            if (sh.service === v) {
              scope.addRegion(sh.from);
              scope.addRegion(sh.to);
            }
          }
          for (const g of s.groups) if (g.comes && g.comes.service === v) scope.addRegion(g.region);
        },
        addPath(p: PathId) {
          if (!dirtyPaths[p]) {
            dirtyPaths[p] = 1;
            scope.restart = true;
          }
          for (const sh of baseRound.shipments) {
            if (sh.legs.includes(p)) {
              scope.addRegion(sh.from);
              scope.addRegion(sh.to);
              if (!dirtyServices[sh.service]) { dirtyServices[sh.service] = 1; scope.restart = true; }
            }
          }
          if (s.spare && s.spare.path === p) scope.addRegion(at(s.sites, s.spare.from).region);
        },
        isOrderDirty: (id) => dirtyOrderIds.has(id),
        isPledgeDirty: (id) => dirtyPledgeIds.has(id),
        isKitDirty: (id) => dirtyKitIds.has(id),
      };

      const c: Ctx = { s, ix, w, ev: [], trace: roundTrace, bump, scope };
      const rw = workRound(c);
      if (scope.fallbackFull) return null;
      if (scope.restart) {
        trainsDirty = scope.trainsDirty;
        rebuildDirtyList();
        restarted = true;
        break;
      }
      closeRound(c, rw);
      if (scope.fallbackFull) return null;
      if (scope.restart) {
        trainsDirty = scope.trainsDirty;
        rebuildDirtyList();
        restarted = true;
        break;
      }

      trainsDirty = scope.trainsDirty;
      perRoundCleanShips.push(cleanBaseShipments);
      perRoundCleanPathTraffic.push(cleanPathTraffic);
      perRoundDirtyTraces.push(roundTrace);
      perRoundDirtyStockDelta.push(scope.dirtyStockDelta);
      perRoundDirtyCarbon.push(scope.dirtyCarbon);
      perRoundDirtyMissed.push(scope.dirtyMissed);
      if (k === rounds - 1) lastRoundDirtyUptake = scope.dirtyUptake;
    }
    if (!restarted) break;
  }

  // Assemble exact final WorldState directly into `w` (zero full-world clone!):
  // Dirty regions in `w` are already exact; clean regions take read-only slices from `base.endState`.
  const be = base.endState;
  for (let r = 0; r < R; r += 1) {
    if (dirty[r]) continue;
    w.regions[r] = be.regions[r]!;
    for (const sid of ix.sitesOf[r]!) {
      w.sites[sid] = be.sites[sid]!;
      w.actual.stock[sid] = be.actual.stock[sid]!;
    }
    for (const gid of ix.groupsOf[r]!) w.groups[gid] = be.groups[gid]!;
    for (let st = 0; st < ST; st += 1) w.stocks[st]!.byRegion[r] = be.stocks[st]!.byRegion[r]!;
  }
  const siteDirty = (sid: SiteId) => dirty[at(s.sites, sid).region] === 1;
  w.actual.runs = [...w.actual.runs.filter((r) => siteDirty(r.site)), ...be.actual.runs.filter((r) => !siteDirty(r.site))];
  w.planned.runs = [...w.planned.runs.filter((r) => siteDirty(r.site)), ...be.planned.runs.filter((r) => !siteDirty(r.site))].sort((a, b) => a.site - b.site || a.process - b.process);
  if (w.works && be.works) {
    const groundDirty = (g: number) => dirty[at(s.map!.grounds, g).region] === 1;
    w.works.buildings = [...w.works.buildings.filter((b) => siteDirty(b.site)), ...be.works.buildings.filter((b) => !siteDirty(b.site))].sort((a, b) => a.id - b.id);
    w.works.tracks = [...w.works.tracks.filter((t) => groundDirty(t.spot.ground)), ...be.works.tracks.filter((t) => !groundDirty(t.spot.ground))].sort((a, b) => a.id - b.id);
    w.works.projects = [...w.works.projects.filter((p) => siteDirty(p.site)), ...be.works.projects.filter((p) => !siteDirty(p.site))].sort((a, b) => a.id - b.id);
    if (!trainsDirty) w.works.trains = be.works.trains.slice();
  }
  w.kits = [...w.kits.filter((k) => siteDirty(k.site)), ...be.kits.filter((k) => !siteDirty(k.site))].sort((a, b) => a.id - b.id);
  for (let ci = 0; ci < s.claims.length; ci += 1) {
    const cl = s.claims[ci]!;
    if (!dirty[cl.from] && !dirty[cl.to]) w.claims[ci] = be.claims[ci]!;
  }
  w.pledges = be.pledges.slice();
  w.powers = be.powers.slice();
  if (!anySendOnTouched && be.sentOn) w.sentOn = be.sentOn.slice();

  // Merge remainders (dirty site/building/path from w, clean from base.endState).
  const lastCleanPathTraffic = perRoundCleanPathTraffic[rounds - 1]!;
  const isDirtyRem = (key: string): boolean => {
    const c1 = key.indexOf(':');
    const prefix = key.slice(0, c1);
    if (prefix === 'in' || prefix === 'rate' || prefix === 'out' || prefix === 'eco') {
      const c2 = key.indexOf(':', c1 + 1);
      return siteDirty(Number(key.slice(c1 + 1, c2)) as SiteId);
    }
    if (prefix === 'path') {
      const c2 = key.indexOf(':', c1 + 1);
      return !lastCleanPathTraffic[Number(key.slice(c1 + 1, c2))];
    }
    if (prefix === 'built' && w.works) {
      const c2 = key.indexOf(':', c1 + 1);
      const bid = Number(key.slice(c1 + 1, c2));
      const b = w.works.buildings.find((x) => x.id === bid);
      return b !== undefined && siteDirty(b.site);
    }
    return false;
  };
  w.actual.remainders = [
    ...w.actual.remainders.filter((r) => isDirtyRem(r.key)),
    ...be.actual.remainders.filter((r) => !isDirtyRem(r.key)),
  ].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

  // Recompute exact ecological stocks (level, insideLimit, crossed) across all rounds.
  for (let st = 0; st < ST; st += 1) {
    const def = s.stocks[st]!;
    const row = w.stocks[st]!;
    const open = base.input.stocks[st]!;
    row.level = open.level;
    row.insideLimit = open.insideLimit;
    row.crossed = open.crossed;
    const above = def.dangerIs === 'above';
    for (let k = 0; k < rounds; k += 1) {
      const round = from + k;
      const cleanPT = perRoundCleanPathTraffic[k]!;
      const br = base.roundData[k]!;
      let removed = 0;
      const byR = br.stockByRegion[st]!;
      for (let i = 0; i < dirtyList.length; i += 1) removed += byR[dirtyList[i]!]!;
      const byP = br.stockByPath[st]!;
      for (let p = 0; p < s.paths.length; p += 1) if (!cleanPT[p]) removed += byP[p]!;
      const delta = base.roundTotalStockDelta[k]![st]! - removed + perRoundDirtyStockDelta[k]![st]!;
      row.level = F(row.level + delta);
      if (def.recovery > 0) row.level = F(above ? Math.max(Math.min(row.level, 0), row.level - def.recovery) : row.level + def.recovery);
      row.insideLimit = above ? row.level <= def.limit : row.level >= def.limit;
      if (def.irreversible !== null && (above ? row.level >= def.irreversible : row.level <= def.irreversible)) row.crossed = true;
      if ((round + 1) % s.length.roundsPerYear === 0 && def.counts === 'yearlyBudget') {
        row.level = def.opening as Fixed;
        row.insideLimit = above ? row.level <= def.limit : row.level >= def.limit;
      }
    }
  }

  // Recompute exact missedByYear.
  if (be.missedByYear) {
    w.missedByYear = be.missedByYear.slice();
    for (let k = 0; k < rounds; k += 1) {
      const year = Math.floor((from + k) / s.length.roundsPerYear);
      const br = base.roundData[k]!;
      let removed = 0;
      for (let i = 0; i < dirtyList.length; i += 1) removed += br.missedByRegion[dirtyList[i]!]!;
      const diff = perRoundDirtyMissed[k]! - removed;
      if (diff !== 0) {
        while (w.missedByYear.length <= year) w.missedByYear.push(F(0));
        w.missedByYear[year] = F(w.missedByYear[year]! + diff);
      }
    }
  }

  // Recompute exact goods uptake from last round.
  const lastBaseUptake = base.roundData[rounds - 1]!.uptakeByGoodRegion;
  if (lastBaseUptake && lastRoundDirtyUptake) {
    for (let g = 0; g < G; g += 1) {
      const baseUp = be.goods[g]!.uptake;
      const row = w.goods[g]!.uptake;
      let remA = 0;
      let remU = 0;
      let remL = 0;
      const byR = lastBaseUptake[g]!;
      for (let i = 0; i < dirtyList.length; i += 1) {
        const u = byR[dirtyList[i]!]!;
        remA += u.attended;
        remU += u.unmet;
        remL += u.leftOver;
      }
      const du = lastRoundDirtyUptake[g]!;
      row.attended = F(baseUp.attended - remA + du.attended);
      row.unmet = F(baseUp.unmet - remU + du.unmet);
      row.leftOver = F(baseUp.leftOver - remL + du.leftOver);
    }
  }

  // Assemble exact merged Trace across rounds 0 .. rounds - 1.
  let carbon = base.endTrace.carbon;
  const trace: Trace = { idle: [], loads: [], held: [], missed: [], spare: [], carbon: 0, broken: [], stalls: [], finished: [] };
  for (let k = 0; k < rounds; k += 1) {
    const cleanShips = perRoundCleanShips[k]!;
    const cleanPT = perRoundCleanPathTraffic[k]!;
    const bt = base.roundTrace[k]!;
    const br = base.roundData[k]!;
    const dt = perRoundDirtyTraces[k]!;

    // Carbon
    let remCarbon = 0;
    for (let i = 0; i < dirtyList.length; i += 1) remCarbon += br.carbonByRegion[dirtyList[i]!]!;
    for (let p = 0; p < s.paths.length; p += 1) if (!cleanPT[p]) remCarbon += br.carbonByPath[p]!;
    carbon = carbon - remCarbon + perRoundDirtyCarbon[k]!;

    for (const x of bt.idle) if (!dirty[x.region]) trace.idle.push(x);
    for (const x of dt.idle) trace.idle.push(x);
    for (let i = 0; i < bt.loads.length; i += 1) if (cleanShips.has(bt.loadShipKeys[i]!)) trace.loads.push(bt.loads[i]!);
    for (const x of dt.loads) trace.loads.push(x);
    for (const x of bt.held) if (!dirty[x.region]) trace.held.push(x);
    for (const x of dt.held) trace.held.push(x);
    for (const x of bt.missed) if (!dirty[x.region]) trace.missed.push(x);
    for (const x of dt.missed) trace.missed.push(x);
    for (const x of bt.spare) if (!dirty[x.region]) trace.spare.push(x);
    for (const x of dt.spare) trace.spare.push(x);
    for (let i = 0; i < bt.broken.length; i += 1) {
      const owner = bt.brokenOwners[i]!;
      if (owner.kind === 'ship' && cleanShips.has(owner.key)) trace.broken.push(bt.broken[i]!);
      else if (owner.kind === 'pledge' && !dirtyPledgeIds.has(owner.id)) trace.broken.push(bt.broken[i]!);
    }
    for (const x of dt.broken) trace.broken.push(x);
    for (const x of bt.stalls) {
      const pr = base.projectRegion.get(x.project);
      if (pr === undefined || !dirty[pr]) trace.stalls.push(x);
    }
    for (const x of dt.stalls) trace.stalls.push(x);
    for (const x of bt.finished) {
      const pr = base.projectRegion.get(x.project);
      if (pr === undefined || !dirty[pr]) trace.finished.push(x);
    }
    for (const x of dt.finished) trace.finished.push(x);
  }
  trace.carbon = carbon;

  return { c: { s, ix, w, ev: [], trace, bump }, trace, from, rounds };
}
