// What every part of the sim stands on: the context it works in, tables worked
// out once from the scenario, and the few helpers that touch stocks. Nothing
// here knows a scenario by name.
import { inSeason } from '../shared/calendar';
import { FIXED_ONE, fromRaw, type Fixed } from '../shared/fixed';
import type { SimEvent } from '../shared/events';
import type {
  GoodId, GroundId, GroupId, PathId, ProcessId, ProjectId, RegionId, SeatId, ServiceId, SiteId, StretchId, TechniqueId,
} from '../shared/ids';
import { averageOpeningWeek, relievedTo, weekPerCrew } from '../shared/opening';
import type { EcologyLine, GroupDef, ProcessDef, Scenario } from '../shared/scenario';
import type { MinuteEntry, OrderState, WorldState } from '../shared/state';
import type { OrderTerms, Quantity, RotaLine } from '../shared/terms';
import type { BuildingState, PlotDef, StallReason, StretchDef, TrainState } from '../shared/works';
import { built, builtKey, expectedCrews } from './buildings';

/** The row at an index that must exist. */
export function at<T>(list: readonly T[], index: number): T {
  const row = list[index];
  if (row === undefined) throw new RangeError(`no row ${index}`);
  return row;
}
/** A whole number of thousandths as a Fixed. */
export const F = fromRaw;
export const ONE: number = FIXED_ONE;
/** A list of zeros. */
export const zeros = (n: number): number[] => new Array<number>(n).fill(0);
/** A table of zeros. */
export const table = (rows: number, columns: number): number[][] => {
  const out = new Array<number[]>(rows);
  for (let i = 0; i < rows; i += 1) out[i] = new Array<number>(columns).fill(0);
  return out;
};
/** A deep copy with nothing shared. Plain JSON values only; undefined keys are dropped as JSON.stringify does. */
export function copy<T>(value: T): T {
  if (value === null || typeof value !== 'object') return value;
  if (Array.isArray(value)) {
    const n = value.length;
    const out = new Array(n);
    for (let i = 0; i < n; i += 1) out[i] = copy(value[i]);
    return out as unknown as T;
  }
  const src = value as Record<string, unknown>;
  const out: Record<string, unknown> = {};
  for (const k in src) {
    const v = src[k];
    if (v !== undefined) out[k] = copy(v);
  }
  return out as T;
}

function cloneOrderTerms(t: OrderTerms): OrderTerms {
  if (t.kind === 'delivery' || t.kind === 'travel') return { ...t, byRound: t.byRound.slice() };
  if (t.kind === 'kit' || t.kind === 'crewLoan') return { ...t };
  return copy(t);
}

/** Shallow-clones a Trace so callers can mutate top-level arrays without touching a cached base trace. */
export function cloneTrace(t: Trace): Trace {
  return {
    idle: t.idle.slice(),
    loads: t.loads.slice(),
    held: t.held.slice(),
    missed: t.missed.slice(),
    spare: t.spare.slice(),
    carbon: t.carbon,
    broken: t.broken.slice(),
    stalls: t.stalls.slice(),
    finished: t.finished.slice(),
  };
}

/** Exact deep clone of WorldState without generic reflection (used by Desk, applyCommand, cutsFor, outlook). */
export function cloneWorld(state: WorldState): WorldState {
  const cloneStock = (rows: readonly (readonly Quantity[])[]) => {
    const out = new Array<Quantity[]>(rows.length);
    for (let i = 0; i < rows.length; i += 1) {
      const src = rows[i]!;
      const dst = new Array<Quantity>(src.length);
      for (let j = 0; j < src.length; j += 1) {
        const q = src[j]!;
        dst[j] = { good: q.good, amount: q.amount };
      }
      out[i] = dst;
    }
    return out;
  };
  return {
    scenario: { key: state.scenario.key, version: state.scenario.version },
    clock: { ...state.clock },
    rng: state.rng,
    nextIds: { ...state.nextIds },
    seats: state.seats.map((s) => ({
      ...s,
      lineHistory: s.lineHistory.map((h) => ({ ...h })),
      record: {
        confirmed: s.record.confirmed.slice(),
        refuted: s.record.refuted.slice(),
        void: s.record.void.slice(),
        corrected: s.record.corrected.map((x) => ({ ...x })),
        replicated: s.record.replicated.slice(),
      },
      trust: s.trust.map((t) => ({ ...t })),
    })),
    actual: {
      stock: cloneStock(state.actual.stock),
      runs: state.actual.runs.map((r) => ({ ...r })),
      transit: state.actual.transit.map((t) => ({ ...t })),
      remainders: state.actual.remainders.map((r) => ({ key: r.key, value: r.value })),
    },
    reported: {
      asOfRound: state.reported.asOfRound,
      stock: cloneStock(state.reported.stock),
      sites: state.reported.sites.map((x) => ({
        site: x.site,
        canRun: x.canRun.map((r) => ({ ...r })),
        needs: x.needs.map((q) => ({ good: q.good, amount: q.amount })),
        shifts: x.shifts,
        counteroffer: x.counteroffer ? { ...x.counteroffer } : null,
      })),
      served: cloneStock(state.reported.served),
    },
    planned: {
      finalUses: state.planned.finalUses.map((x) => ({ ...x })),
      floors: state.planned.floors.map((x) => ({ ...x })),
      limits: state.planned.limits.map((x) => ({ ...x })),
      runs: state.planned.runs.map((x) => (x.why ? { site: x.site, process: x.process, byRound: x.byRound.slice(), why: { ...x.why } } : { site: x.site, process: x.process, byRound: x.byRound.slice() })),
      socialProduct: state.planned.socialProduct ? { ...state.planned.socialProduct } : null,
      ...(state.planned.spare ? { spare: { ...state.planned.spare } } : {}),
    },
    regions: state.regions.map((r) => ({
      ...r,
      control: { ...r.control },
      district: r.district ? { ...r.district } : null,
      dead: { ...r.dead },
      tenure: r.tenure.map((t) => ({ ...t })),
    })),
    sites: state.sites.map((x) => ({
      ...x,
      mastery: { ...x.mastery },
      reserves: x.reserves.map((r) => ({ ...r })),
      governance: { ...x.governance },
    })),
    groups: state.groups.map((g) => ({
      ...g,
      week: g.week.map((l) => ({ ...l })),
      weekPerCrew: { ...g.weekPerCrew },
      skills: g.skills.map((k) => ({ ...k })),
      away: g.away.map((a) => (a.class ? { ...a, class: { ...a.class } } : { ...a })),
      served: g.served.map((q) => ({ good: q.good, amount: q.amount })),
      missed: g.missed.map((q) => ({ good: q.good, amount: q.amount })),
      access: g.access.map((a) => ({ ...a })),
      freeTime: { ...g.freeTime },
    })),
    paths: state.paths.map((p) => ({
      ...p,
      reserved: p.reserved.map((r) => ({ ...r })),
      closedBy: p.closedBy ? { ...p.closedBy } : null,
    })),
    services: state.services.map((v) => ({
      ...v,
      ...(v.route ? { route: v.route.slice() } : {}),
      ...(v.asks ? { asks: v.asks.map((a) => ({ ...a, wish: { ...a.wish, route: a.wish.route ? a.wish.route.slice() : null } })) } : {}),
    })),
    stocks: state.stocks.map((x) => ({ ...x, byRegion: x.byRegion.slice() })),
    goods: state.goods.map((g) => ({ ...g, freeIn: g.freeIn.slice(), uptake: { ...g.uptake } })),
    orders: state.orders.map((o) => ({
      ...o,
      terms: cloneOrderTerms(o.terms),
      signedBy: o.signedBy.slice(),
      author: o.author ? { ...o.author } : null,
      ...(o.why ? { why: { ...o.why } } : {}),
    })),
    pledges: state.pledges.map((p) => ({ ...p, terms: { ...p.terms }, signedBy: p.signedBy.slice() })),
    receipts: state.receipts.map((r) => ({ ...r })),
    shortages: state.shortages.slice(),
    theses: state.theses.length === 0 ? [] : copy(state.theses),
    kits: state.kits.map((k) => ({ ...k, lamps: { ...k.lamps } })),
    claims: state.claims.map((cl) => ({ ...cl, drawn: cl.drawn.map((q) => ({ good: q.good, amount: q.amount })) })),
    planning: {
      ...state.planning,
      readersTrained: state.planning.readersTrained.slice(),
      handover: state.planning.handover.map((h) => ({ ...h })),
    },
    proposals: state.proposals.map((p) => ({ ...p, replicatedAt: p.replicatedAt.slice() })),
    congress: state.congress ? copy(state.congress) : null,
    ...(state.waitingAppeals ? { waitingAppeals: state.waitingAppeals.map((a) => ({ ...a })) } : {}),
    commonRules: { ...state.commonRules, noCollectionIn: state.commonRules.noCollectionIn.slice() },
    powers: state.powers.map((p) => ({ ...p, mandate: p.mandate ? { ...p.mandate, functions: p.mandate.functions.slice() } : null })),
    offices: state.offices.length === 0 ? [] : copy(state.offices),
    forces: state.forces.length === 0 ? [] : copy(state.forces),
    columns: state.columns.length === 0 ? [] : copy(state.columns),
    bands: state.bands.length === 0 ? [] : copy(state.bands),
    causes: state.causes.length === 0 ? [] : copy(state.causes),
    accused: state.accused.length === 0 ? [] : copy(state.accused),
    crises: state.crises.length === 0 ? [] : copy(state.crises),
    ...(state.works ? {
      works: {
        nextIds: { ...state.works.nextIds },
        projects: state.works.projects.map((p) => ({
          ...p,
          delivered: p.delivered.map((q) => ({ good: q.good, amount: q.amount })),
          used: p.used.map((q) => ({ good: q.good, amount: q.amount })),
          asks: p.asks.map((a) => ({ ...a })),
          stalled: p.stalled ? { ...p.stalled } : null,
        })),
        buildings: state.works.buildings.map((b) => ({ ...b, spot: { ...b.spot } })),
        tracks: state.works.tracks.map((t) => ({ ...t, spot: { ...t.spot } })),
        stretches: state.works.stretches.map((x) => ({ ...x })),
        trains: state.works.trains.map((t) => ({ ...t, loads: t.loads.map((l) => ({ ...l })) })),
        stalls: state.works.stalls.slice(),
      },
    } : {}),
    ...(state.conditions ? { conditions: state.conditions.map((x) => ({ ...x, weights: x.weights.slice() })) } : {}),
    ...(state.harvests ? { harvests: state.harvests.map((h) => ({ ...h })) } : {}),
    ...(state.sentOn ? { sentOn: state.sentOn.map((x) => ({ ...x })) } : {}),
    ...(state.missedByYear ? { missedByYear: state.missedByYear.slice() } : {}),
    verdict: {
      win: state.verdict.win.map((x) => ({ ...x })),
      defeat: state.verdict.defeat.map((x) => ({ ...x })),
      openingLongestWeek: state.verdict.openingLongestWeek,
      reconveneOffered: state.verdict.reconveneOffered,
    },
    minutes: state.minutes.slice(),
    end: state.end ? { ...state.end } : null,
  };
}

/** Fast deep clone of WorldState tailored for replay: drops minutes/shortages/harvests, resets readyStage, and when `fromReported` is true starts actual.stock from reported.stock. */
export function cloneWorldForReplay(state: WorldState, fromReported = true): WorldState {
  const transitIds = state.actual.transit.length > 0 ? new Set(state.actual.transit.map((t) => t.receipt)) : null;
  const receipts = fromReported
    ? (transitIds ? state.receipts.filter((r) => transitIds.has(r.id)).map((r) => ({ ...r })) : [])
    : state.receipts.map((r) => ({ ...r }));
  const srcStock = fromReported ? state.reported.stock : state.actual.stock;
  const stock = srcStock.map((rows) => {
    const out = new Array<Quantity>(rows.length);
    for (let i = 0; i < rows.length; i += 1) {
      const q = rows[i]!;
      out[i] = { good: q.good, amount: q.amount };
    }
    return out;
  });
  const out: WorldState = {
    scenario: { key: state.scenario.key, version: state.scenario.version },
    clock: { ...state.clock },
    rng: state.rng,
    nextIds: { ...state.nextIds },
    seats: state.seats.map((s) => ({
      ...s,
      readyStage: -1,
      lineHistory: s.lineHistory.map((h) => ({ ...h })),
      record: {
        confirmed: s.record.confirmed.slice(),
        refuted: s.record.refuted.slice(),
        void: s.record.void.slice(),
        corrected: s.record.corrected.map((x) => ({ ...x })),
        replicated: s.record.replicated.slice(),
      },
      trust: s.trust.map((t) => ({ ...t })),
    })),
    actual: {
      stock,
      runs: state.actual.runs.map((r) => ({ ...r })),
      transit: state.actual.transit.map((t) => ({ ...t })),
      remainders: state.actual.remainders.map((r) => ({ key: r.key, value: r.value })),
    },
    reported: state.reported,
    planned: {
      finalUses: state.planned.finalUses.map((x) => ({ ...x })),
      floors: state.planned.floors.map((x) => ({ ...x })),
      limits: state.planned.limits.map((x) => ({ ...x })),
      runs: state.planned.runs.map((x) => (x.why ? { site: x.site, process: x.process, byRound: x.byRound.slice(), why: { ...x.why } } : { site: x.site, process: x.process, byRound: x.byRound.slice() })),
      socialProduct: state.planned.socialProduct ? { ...state.planned.socialProduct } : null,
      ...(state.planned.spare ? { spare: { ...state.planned.spare } } : {}),
    },
    regions: state.regions.map((r) => ({
      ...r,
      control: { ...r.control },
      district: r.district ? { ...r.district } : null,
      dead: { ...r.dead },
      tenure: r.tenure.map((t) => ({ ...t })),
    })),
    sites: state.sites.map((x) => ({
      ...x,
      mastery: { ...x.mastery },
      reserves: x.reserves.map((r) => ({ ...r })),
      governance: { ...x.governance },
    })),
    groups: state.groups.map((g) => ({
      ...g,
      week: g.week.map((l) => ({ ...l })),
      weekPerCrew: { ...g.weekPerCrew },
      skills: g.skills.map((k) => ({ ...k })),
      away: g.away.map((a) => (a.class ? { ...a, class: { ...a.class } } : { ...a })),
      served: g.served.map((q) => ({ good: q.good, amount: q.amount })),
      missed: g.missed.map((q) => ({ good: q.good, amount: q.amount })),
      access: g.access.map((a) => ({ ...a })),
      freeTime: { ...g.freeTime },
    })),
    paths: state.paths.map((p) => ({
      ...p,
      reserved: p.reserved.map((r) => ({ ...r })),
      closedBy: p.closedBy ? { ...p.closedBy } : null,
    })),
    services: state.services.map((v) => ({
      ...v,
      ...(v.route ? { route: v.route.slice() } : {}),
      ...(v.asks ? { asks: v.asks.map((a) => ({ ...a, wish: { ...a.wish, route: a.wish.route ? a.wish.route.slice() : null } })) } : {}),
    })),
    stocks: state.stocks.map((x) => ({ ...x, byRegion: x.byRegion.slice() })),
    goods: state.goods.map((g) => ({ ...g, freeIn: g.freeIn.slice(), uptake: { ...g.uptake } })),
    orders: state.orders.map((o) => ({
      ...o,
      terms: cloneOrderTerms(o.terms),
      signedBy: o.signedBy.slice(),
      author: o.author ? { ...o.author } : null,
    })),
    pledges: state.pledges.map((p) => ({ ...p, signedBy: p.signedBy.slice() })),
    receipts,
    shortages: [],
    theses: state.theses,
    kits: state.kits.map((k) => ({ ...k, lamps: { ...k.lamps } })),
    claims: state.claims.map((cl) => ({ ...cl, drawn: cl.drawn.map((q) => ({ good: q.good, amount: q.amount })) })),
    planning: {
      ...state.planning,
      readersTrained: state.planning.readersTrained.slice(),
      handover: state.planning.handover.map((h) => ({ ...h })),
    },
    proposals: state.proposals.map((p) => ({ ...p, replicatedAt: p.replicatedAt.slice() })),
    congress: state.congress ? { ...state.congress, appeals: state.congress.appeals.slice() } : null,
    ...(state.waitingAppeals ? { waitingAppeals: state.waitingAppeals.slice() } : {}),
    commonRules: { ...state.commonRules, noCollectionIn: state.commonRules.noCollectionIn.slice() },
    powers: state.powers.map((p) => ({ ...p, mandate: p.mandate ? { ...p.mandate, functions: p.mandate.functions.slice() } : null })),
    offices: state.offices,
    forces: state.forces,
    columns: state.columns,
    bands: state.bands,
    causes: state.causes,
    accused: state.accused,
    crises: state.crises,
    ...(state.works ? {
      works: {
        nextIds: { ...state.works.nextIds },
        projects: state.works.projects.map((p) => ({
          ...p,
          delivered: p.delivered.map((q) => ({ good: q.good, amount: q.amount })),
          used: p.used.map((q) => ({ good: q.good, amount: q.amount })),
          asks: p.asks.map((a) => ({ ...a })),
        })),
        buildings: state.works.buildings.map((b) => ({ ...b })),
        tracks: state.works.tracks.map((t) => ({ ...t })),
        stretches: state.works.stretches.map((x) => ({ ...x })),
        trains: state.works.trains.map((t) => ({ ...t, loads: t.loads.map((l) => ({ ...l })) })),
        stalls: [],
      },
    } : {}),
    ...(state.conditions ? { conditions: state.conditions } : {}),
    ...(state.harvests ? { harvests: [] } : {}),
    ...(state.sentOn ? { sentOn: state.sentOn.map((x) => ({ ...x })) } : {}),
    ...(state.missedByYear ? { missedByYear: state.missedByYear.slice() } : {}),
    verdict: state.verdict,
    minutes: [],
    end: state.end,
  };
  return out;
}

/** One input, output or effect of a run: amount * runs / per. */
export interface Line<Key> { key: Key; amount: number; per: number }

/** Something a site can run now. */
export interface Recipe {
  site: SiteId;
  region: RegionId;
  process: ProcessId;
  def: ProcessDef;
  /** Most runs a round. */
  cap: number;
  /** It comes with the technique in use, so mastery bears on it. */
  technique: boolean;
  inputs: Line<GoodId>[];
  ecology: Line<number>[];
}

/** One stretch of a default train journey. */
export interface JourneyLeg { path: PathId; stretch: StretchId | null; east: boolean; ticks: number }

/** Per-round works lookup snapshot, valid while buildings/tracks/projects/planned.runs do not change. */
export interface WorksSnap {
  loadingByGround: number[];
  lostBySite: (Map<ProcessId, number> | null)[];
  buildingsBySite: BuildingState[][];
  recipesBySite: (Recipe[] | undefined)[];
  plannedBySite: { process: ProcessId; byRound: Fixed[] }[][] | null;
}

/** Static need group entry for fast serve(). */
export interface RegionGoodNeeds {
  good: GoodId;
  stored: boolean;
  groups: { id: GroupId; def: GroupDef; perRound: number; floor: number; comes: boolean }[];
}

/** Tables worked out once from the scenario. */
export interface Index {
  sitesOf: SiteId[][];
  groupsOf: GroupId[][];
  /** Goods that last a round, are made by a process and are needed by people. */
  servedInRound: boolean[];
  /** Processes that feed people in the round, or supply those that do. */
  cooks: boolean[];
  /** How many processes must run before this one in the same round. */
  depth: number[];
  /** Goods whose seed reserve a process may take, by process. */
  sows: GoodId[][];
  /** The good that counts seats, or null. */
  seats: GoodId | null;
  /** Regions a service passes, in order. */
  stops: RegionId[][];
  /** Every crop a site could bring in, with the seasons of the work that gives it. */
  crops: { site: SiteId; good: GoodId; seasons: number[][] }[];
  /** The plots of each ground, in the order of the map. */
  plotsOn: PlotDef[][];
  /** Grounds with a plot on which a site has work that is lost to what stands there, by site. */
  yieldsOn: GroundId[][];
  recipes: Map<string, Recipe[]>;
  /** Static recipesOf(s, site, technique) cache. */
  baseRecipes: Map<string, Recipe[]>;
  /** Ground id of each region, or null. */
  groundOf: (GroundId | null)[];
  /** O(1) plot grid per ground: grid[y * width + x]. */
  plotGrid: { width: number; height: number; grid: (PlotDef | null)[] }[];
  /** Precomputed depot site for (region, good) when a store holds it, else -1. */
  depotStore: number[][];
  /** Precomputed fallback depot site for region, else -1. */
  depotFallback: number[];
  /** Whether (process, good) is a weather-affected crop. */
  isCrop: boolean[][];
  /** Pre-filtered goods needed by groups in each region. */
  needsOf: RegionGoodNeeds[][];
  /** Stretches along each path, in scenario order. */
  stretchesOfPath: StretchDef[][];
  /** Base shifts per process when no accepted proposal alters shiftsPerRun. */
  baseShifts: { assigned: number; household: number; trained: number[] }[];
  /** Average opening week of the scenario. */
  averageOpeningWeek: Fixed;
  /** Relieved-to target per group and sex. */
  relievedTo: { women: Fixed | null; men: Fixed | null }[];
  /** Opening week per crew for each group. */
  openingWeekPerCrew: { women: Fixed; men: Fixed }[];
  /** Total opening shifts per group and sex. */
  openingWeekShifts: { women: number; men: number }[];
  /** Unpaid housework/care row keys and opening totals for each group. */
  homeRows: { work: 'household' | 'care'; process: ProcessId | null; def: number }[][];
  /** Connected components of groups and plots for homeOwed decomposition. */
  reliefCompOfGroup: number[];
  reliefGroupsOfComp: GroupId[][];
  reliefCompsOfRegion: number[][];
  reliefCompOfPlot: number[];
  /** Precomputed default train journeys and total ticks per service. */
  defaultJourney: JourneyLeg[][];
  defaultJourneyTicks: number[];
  /** True when a building type has any 'houses' effect in any use. */
  hasHousesEffect: Uint8Array;
  /** True when a process outputs any served-in-round good. */
  isFinalProcess: Uint8Array;
}

/** Whether what a process makes of a good is a crop: the weather bears on it. */
export const isCrop = (s: Scenario, process: ProcessId, good: GoodId): boolean => indexOf(s).isCrop[process]?.[good] === true;

const indexes = new WeakMap<Scenario, Index>();

/** The tables of a scenario; worked out on first use. */
export function indexOf(s: Scenario): Index {
  const known = indexes.get(s);
  if (known) return known;
  const roundMade = s.goods.map((g) => g.lasts === 'round' && g.source === 'process');
  const servedInRound = s.goods.map((g) => roundMade[g.id] === true && s.groups.some((x) => x.needs.some((n) => n.good === g.id)));
  // A technique's energy and materials count as inputs of its first process.
  const inputs = s.processes.map((p) => new Set<GoodId>(p.inputs.map((q) => q.good)));
  for (const t of s.techniques) {
    const first = t.processes.find((p) => at(s.processes, p.process).kind !== 'loss');
    if (first) for (const q of [...t.energy, ...t.materials]) at(inputs, first.process).add(q.good);
  }
  const makes = (p: ProcessDef, good: GoodId) => p.outputs.some((o) => o.good === good);
  const cooks = s.processes.map((p) => p.kind !== 'loss' && p.outputs.some((o) => servedInRound[o.good]));
  const depth = zeros(s.processes.length);
  for (let pass = 0; pass < s.processes.length; pass += 1) {
    let moved = false;
    for (const p of s.processes) {
      for (const good of at(inputs, p.id)) {
        if (!roundMade[good]) continue;
        for (const q of s.processes) {
          if (q.id === p.id || !makes(q, good)) continue;
          if (cooks[p.id] && !cooks[q.id]) { cooks[q.id] = true; moved = true; }
          // The cap stops two processes that feed each other from climbing for ever.
          if (at(depth, p.id) <= at(depth, q.id) && at(depth, q.id) < s.processes.length) { depth[p.id] = at(depth, q.id) + 1; moved = true; }
        }
      }
    }
    if (!moved) break;
  }
  /** Goods that lead from these outputs, through stores, to more of the same good. */
  const leadsTo = (from: ProcessDef, good: GoodId): boolean => {
    const seen = new Set<GoodId>();
    const next = from.outputs.map((o) => o.good);
    while (next.length > 0) {
      const g = next.shift() as GoodId;
      if (g === good) return true;
      if (seen.has(g) || at(s.goods, g).lasts !== 'stored') continue;
      seen.add(g);
      for (const q of s.processes) if (q.inputs.some((i) => i.good === g)) next.push(...q.outputs.map((o) => o.good));
    }
    return false;
  };
  const sitesOf = s.regions.map((r) => s.sites.filter((x) => x.region === r.id).map((x) => x.id));
  const groupsOf = s.regions.map((r) => s.groups.filter((x) => x.region === r.id).map((x) => x.id));
  const isCropTable: boolean[][] = s.processes.map(() => new Array<boolean>(s.goods.length).fill(false));
  for (const d of s.conditions ?? []) {
    for (const st of d.steps) {
      for (const e of st.effects) if (e.kind === 'yield') at(isCropTable, e.process)[e.good] = true;
    }
  }
  const plotsOn = (s.map?.grounds ?? []).map((g) => (s.map?.plots ?? []).filter((p) => p.ground === g.id));
  const groundOf: (GroundId | null)[] = s.regions.map((r) => s.map?.grounds.find((g) => g.region === r.id)?.id ?? null);
  const plotGrid = (s.map?.grounds ?? []).map((g) => {
    const height = g.rows.length;
    const width = g.rows[0]?.length ?? 0;
    const grid = new Array<PlotDef | null>(width * height).fill(null);
    const plots = plotsOn[g.id] ?? [];
    for (let i = plots.length - 1; i >= 0; i -= 1) {
      const p = plots[i]!;
      for (let y = p.y; y < p.y + p.d; y += 1) {
        for (let x = p.x; x < p.x + p.w; x += 1) {
          if (x >= 0 && x < width && y >= 0 && y < height) grid[y * width + x] = p;
        }
      }
    }
    return { width, height, grid };
  });
  const depotStore = s.regions.map((r) => {
    const sites = at(sitesOf, r.id).map((x) => at(s.sites, x));
    return s.goods.map((g) => {
      const stores = sites.filter((x) => x.stock.some((q) => q.good === g.id));
      const open = stores.find((x) => x.stock.filter((q) => q.good === g.id).reduce((n, q) => n + q.amount, 0)
        > x.reserves.filter((q) => q.good === g.id).reduce((n, q) => n + q.amount, 0));
      return (open ?? stores[0])?.id ?? -1;
    });
  });
  const depotFallback = s.regions.map((r) => {
    const sites = at(sitesOf, r.id).map((x) => at(s.sites, x));
    return (sites.find((x) => x.kind === 'store' || x.kind === 'port' || x.kind === 'yard') ?? sites[0])?.id ?? -1;
  });
  const needsOf: RegionGoodNeeds[][] = s.regions.map((r) => {
    const gs = at(groupsOf, r.id).map((id) => at(s.groups, id));
    const list: RegionGoodNeeds[] = [];
    for (const good of s.goods) {
      const entries = gs.map((g) => ({
        id: g.id,
        def: g,
        perRound: g.needs.reduce((n, x) => n + (x.good === good.id ? x.perRound : 0), 0),
        floor: g.needs.reduce((n, x) => n + (x.good === good.id ? x.floor : 0), 0),
        comes: g.comes !== undefined,
      }));
      if (entries.some((e) => e.perRound > 0)) list.push({ good: good.id, stored: good.lasts === 'stored', groups: entries });
    }
    return list;
  });
  const stretchesOfPath: StretchDef[][] = s.paths.map((p) => (s.map?.stretches ?? []).filter((x) => x.path === p.id));
  const baseShifts = s.processes.map((p) => {
    const out = { assigned: 0, household: 0, trained: zeros(s.skills.length) };
    for (const n of p.shifts) {
      if (n.kind === 'household') { out.household += n.shifts; continue; }
      out.assigned += n.shifts;
      if (n.skill !== null) out.trained[n.skill] = at(out.trained, n.skill) + n.shifts;
    }
    return out;
  });
  const homeWorkSum = (week: readonly RotaLine[], work: 'household' | 'care', process: ProcessId | null): number =>
    week.reduce((n, l) => n + (l.kind === work && l.process === process ? l.shifts : 0), 0);
  const homeRows = s.groups.map((g) => {
    const rows: { work: 'household' | 'care'; process: ProcessId | null; def: number }[] = [
      { work: 'care', process: null, def: homeWorkSum(g.week, 'care', null) },
      { work: 'household', process: null, def: homeWorkSum(g.week, 'household', null) },
    ];
    const seen = new Set<ProcessId>();
    for (const l of g.week) {
      if (l.kind === 'household' && l.process !== null && !seen.has(l.process)) {
        seen.add(l.process);
        rows.push({ work: 'household', process: l.process, def: homeWorkSum(g.week, 'household', l.process) });
      }
    }
    return rows;
  });
  // Connected components of groups connected by plots that serve them.
  const parent = s.groups.map((_, i) => i);
  const find = (x: number): number => {
    let r = x;
    while (parent[r] !== r) r = parent[r]!;
    while (parent[x] !== r) { const p = parent[x]!; parent[x] = r; x = p; }
    return r;
  };
  for (const p of s.map?.plots ?? []) {
    if (p.serves.length < 2) continue;
    const first = find(p.serves[0]!);
    for (let i = 1; i < p.serves.length; i += 1) parent[find(p.serves[i]!)] = first;
  }
  const compId = new Map<number, number>();
  const reliefCompOfGroup: number[] = [];
  const reliefGroupsOfComp: GroupId[][] = [];
  for (const g of s.groups) {
    const root = find(g.id);
    let cid = compId.get(root);
    if (cid === undefined) { cid = reliefGroupsOfComp.length; compId.set(root, cid); reliefGroupsOfComp.push([]); }
    reliefCompOfGroup[g.id] = cid;
    reliefGroupsOfComp[cid]!.push(g.id);
  }
  const reliefCompsOfRegion = s.regions.map((r) => [...new Set(at(groupsOf, r.id).map((g) => reliefCompOfGroup[g]!))].sort((a, b) => a - b));
  const reliefCompOfPlot = (s.map?.plots ?? []).map((p) => (p.serves.length > 0 ? reliefCompOfGroup[p.serves[0]!]! : -1));

  const stops = s.services.map((v) => stopsAlong(s, v.from, v.route) ?? [v.from]);
  const defaultJourney: JourneyLeg[][] = s.map ? s.services.map((v) => {
    const vStops = stops[v.id] ?? [v.from];
    return v.route.flatMap((path, i): JourneyLeg[] => {
      const forward = at(s.paths, path).ends[0] === vStops[i];
      const along = at(stretchesOfPath, path).map((x): JourneyLeg => {
        const w = Math.abs(x.at[0].x - x.at[1].x);
        const h = Math.abs(x.at[0].y - x.at[1].y);
        return { path, stretch: x.id, east: forward, ticks: Math.max(5, Math.floor((Math.max(w, h) + Math.floor(Math.min(w, h) / 2)) / 150)) };
      });
      if (along.length === 0) return [{ path, stretch: null, east: forward, ticks: 20 }];
      return forward ? along : along.reverse();
    });
  }) : [];
  const defaultJourneyTicks = defaultJourney.map((legs) => legs.reduce((n, l) => n + l.ticks, 0));
  const bTypes = s.map?.buildingTypes ?? [];
  const hasHousesEffect = new Uint8Array(bTypes.length);
  for (let i = 0; i < bTypes.length; i += 1) {
    const t = bTypes[i]!;
    if (t.uses.some((u) => u.effects.some((e) => e.kind === 'houses'))) hasHousesEffect[i] = 1;
  }
  const isFinalProcess = new Uint8Array(s.processes.length);
  for (let i = 0; i < s.processes.length; i += 1) {
    if (s.processes[i]!.outputs.some((o) => servedInRound[o.good])) isFinalProcess[i] = 1;
  }

  const index: Index = {
    sitesOf,
    groupsOf,
    servedInRound, cooks, depth,
    sows: s.processes.map((p) => (p.kind !== 'work' || p.sows === false ? []
      : p.inputs.map((i) => i.good).filter((g) => at(s.goods, g).lasts === 'stored' && (p.sows === true || leadsTo(p, g))))),
    seats: s.goods.find((g) => g.source === 'passengerSeats')?.id ?? null,
    stops,
    crops: s.sites.flatMap((x) => s.goods.flatMap((g) => {
      const from = x.capacity.map((r) => at(s.processes, r.process)).filter((p) => isCropTable[p.id]![g.id] && makes(p, g.id));
      return from.length > 0 ? [{ site: x.id, good: g.id, seasons: from.map((p) => p.season) }] : [];
    })),
    plotsOn,
    yieldsOn: s.sites.map((x) => (s.map?.plots ?? []).filter((p) => p.yields.some((y) => y.site === x.id)).map((p) => p.ground)),
    recipes: new Map(),
    baseRecipes: new Map(),
    groundOf,
    plotGrid,
    depotStore,
    depotFallback,
    isCrop: isCropTable,
    needsOf,
    stretchesOfPath,
    baseShifts,
    averageOpeningWeek: averageOpeningWeek(s),
    relievedTo: s.groups.map((g) => ({ women: relievedTo(s, g.id, 'women'), men: relievedTo(s, g.id, 'men') })),
    openingWeekPerCrew: s.groups.map((g) => weekPerCrew(g.week, g.crews)),
    openingWeekShifts: s.groups.map((g) => ({
      women: g.week.reduce((n, l) => n + (l.sex === 'women' ? l.shifts : 0), 0),
      men: g.week.reduce((n, l) => n + (l.sex === 'men' ? l.shifts : 0), 0),
    })),
    homeRows,
    reliefCompOfGroup,
    reliefGroupsOfComp,
    reliefCompsOfRegion,
    reliefCompOfPlot,
    defaultJourney,
    defaultJourneyTicks,
    hasHousesEffect,
    isFinalProcess,
  };
  indexes.set(s, index);
  return index;
}

/** What a forecast writes down on its way, so that a shortage can be traced back. */
export interface Trace {
  idle: { round: number; site: SiteId; region: RegionId; process: ProcessId; short: number; cause: Cause }[];
  loads: { round: number; from: RegionId; to: RegionId; good: GoodId; short: number; path: PathId | null; loading?: RegionId }[];
  held: { round: number; region: RegionId; site: SiteId; good: GoodId; amount: number; purpose: 'seed' | 'emergency' | 'working' }[];
  missed: { round: number; group: GroupId; region: RegionId; good: GoodId; short: number }[];
  /** What a region had left over, unreserved, when a round had been worked. */
  spare: { round: number; region: RegionId; good: GoodId; amount: number }[];
  /** Use of budgeted stocks over the rounds looked at. */
  carbon: number;
  /** Signed orders and pledges that fell short. */
  broken: { seat: SeatId }[];
  /** Projects that stood still, the first round of each. */
  stalls: { round: number; project: ProjectId; reason: StallReason }[];
  /** Projects that were finished, with the round from which they are in use. */
  finished: { round: number; project: ProjectId }[];
}

/** Why a run fell short of what was wanted. */
export type Cause =
  | { kind: 'good'; good: GoodId; short: number }
  | { kind: 'shifts'; short: number }
  | { kind: 'mastery'; rate: number }
  | { kind: 'ecology'; stock: number; over: number };

/** One more unit of a limit, to see what it is worth. */
export type Bump =
  | { kind: 'shifts'; site: SiteId }
  | { kind: 'path'; path: PathId }
  | { kind: 'loading'; region: RegionId }
  | { kind: 'mastery'; site: SiteId };

/** One shipment recorded during a base or partial round for exact cross-region propagation checks. */
export interface RecordedShipment {
  key: string;
  kind: 'departed' | 'seasonal' | 'order' | 'pledge' | 'kit' | 'spareStore';
  order: number | null;
  pledge: number | null;
  service: ServiceId;
  from: RegionId;
  to: RegionId;
  good: GoodId;
  legs: PathId[];
  legIndices?: number[];
  ordered: number;
  there: number;
  fits: number;
  left: number;
  slotsUsed: number;
  seatsUsed: number;
  received: number;
  waits: number;
  kitId: number | null;
  handlingFromDelta: number;
  handlingToDelta: number;
  people: boolean;
  pathEco?: { stock: number; delta: number; carbon: number }[];
}

/** Records per-round base replay data so incremental replays can reuse unchanged regions. */
export interface BaseRecorder {
  roundIdx: number;
  late: ServiceId[];
  handlingAfterLoaders: number[];
  handlingAfterShipments: number[];
  slotsOpen: number[];
  seatsOpen: number[];
  serviceSlotsOpen: number[][];
  serviceSeatsOpen: number[][];
  shipments: RecordedShipment[];
  sendOnAmount: number;
  sendOnSlots: number;
  sendOnLimited: boolean;
  sendOnEco: { stock: number; delta: number; carbon: number }[];
  /** True when path p had a non-zero fractional remainder on any ecologyPerSlot in this round. */
  pathHasRem: Uint8Array;
  /** Temporary accumulator for current shipment or sendOn path ecology during base recording. */
  curPathEco: { stock: number; delta: number; carbon: number }[] | null;
  fitterSeats: { order: number; service: ServiceId; legs: PathId[]; legIndices?: number[]; seats: number }[];
  fitterBlocked: boolean;
  clearedServices: ServiceId[];
  stockByRegion: number[][];
  stockByPath: number[][];
  carbonByRegion: number[];
  carbonByPath: number[];
  missedByRegion: number[];
  uptakeByGoodRegion: { attended: number; unmet: number; leftOver: number }[][] | null;
  /** Trace array lengths at round start for per-round slicing. */
  traceStart: { idle: number; loads: number; held: number; missed: number; spare: number; broken: number; stalls: number; finished: number };
  /** Parallel region/shipment tags for trace entries emitted in this round. */
  loadShipKeys: string[];
  brokenOwners: { kind: 'ship' | 'pledge'; key: string; id: number }[];
  pledgeStatusAfter: Map<number, string>;
}

/** Active scope for a region-scoped incremental round. */
export interface RoundScope {
  roundIdx: number;
  isLastRound: boolean;
  dirty: Uint8Array;
  dirtyList: RegionId[];
  dirtyServices: Uint8Array;
  dirtyPaths: Uint8Array;
  trainsDirty: boolean;
  baseRound: BaseRecorder;
  baseStart: WorldState;
  baseNextTrains: TrainState[];
  /** Shipments executed in this partial round. */
  actualShipments: RecordedShipment[];
  actualSendOnAmount: number;
  actualSendOnSlots: number;
  actualFitterSeats: { order: number; service: ServiceId; legs: PathId[]; seats: number }[];
  actualCleared: ServiceId[];
  /** Which base shipments are clean in this round (not re-executed). */
  cleanBaseShipments: Set<string>;
  /** True when clean shipments also ran on this path in baseRound. */
  cleanPathTraffic: Uint8Array;
  cleanSlots: number[];
  cleanSeats: number[];
  cleanServiceSlots: (number[] | null)[];
  cleanServiceSeats: (number[] | null)[];
  cleanLimitedPathSlots: Uint8Array;
  cleanLimitedPathSeats: Uint8Array;
  cleanLimitedServiceSlots: Uint8Array;
  cleanLimitedServiceSeats: Uint8Array;
  cleanHandling: number[];
  sendOnTouched: boolean;
  /** Deltas accumulated by dirty regions/paths in this round. */
  dirtyStockDelta: number[];
  dirtyCarbon: number;
  dirtyMissed: number;
  dirtyUptake: { attended: number; unmet: number; leftOver: number }[] | null;
  /** Set to true when a new region/path/service is added mid-round and round k must restart. */
  restart: boolean;
  /** Set to true when a global condition requires falling back to full replay. */
  fallbackFull: boolean;
  /** Current shipment key being executed (for tagging trace.loads / trace.broken). */
  curShipKey: string;
  addRegion(r: RegionId): void;
  addService(v: ServiceId): void;
  addPath(p: PathId): void;
  isOrderDirty(orderId: number): boolean;
  isPledgeDirty(pledgeId: number): boolean;
  isKitDirty(kitId: number): boolean;
}

/** What the rules work on. A forecast has a trace; the real world has none. */
export interface Ctx {
  s: Scenario;
  ix: Index;
  w: WorldState;
  ev: SimEvent[];
  trace: Trace | null;
  bump: Bump | null;
  /** Transient per-round lookup snapshot; cleared before any mutation to works or planned.runs. */
  snap?: WorksSnap | null;
  /** Transient base-replay recorder; set only while building a BaseReplay. */
  rec?: BaseRecorder | null;
  /** Transient region-scoped incremental round state; set only during incremental replay. */
  scope?: RoundScope | null;
}

/** A context for the real world. */
export function contextOf(s: Scenario, w: WorldState, ev: SimEvent[]): Ctx {
  return { s, ix: indexOf(s), w, ev, trace: null, bump: null };
}

/** Enters something in the minutes. A forecast leaves none. */
export function minute(c: Ctx, seat: SeatId | null, what: MinuteEntry['what']): void {
  if (!c.trace) c.w.minutes.push({ round: c.w.clock.round, seat, what });
}

/** What a site can run now, sorted by process. */
export function recipesAt(c: Ctx, site: SiteId): Recipe[] {
  if (c.snap) {
    const cached = c.snap.recipesBySite[site];
    if (cached) return cached;
    const technique = at(c.w.sites, site).technique;
    const list = built(c, site, recipesOf(c.s, site, technique));
    c.snap.recipesBySite[site] = list;
    return list;
  }
  const technique = at(c.w.sites, site).technique;
  const key = `${site}:${technique ?? ''}${builtKey(c, site)}`;
  let list = c.ix.recipes.get(key);
  if (!list) {
    list = built(c, site, recipesOf(c.s, site, technique));
    c.ix.recipes.set(key, list);
  }
  return list;
}

/** What one run of a process takes, line by line. */
export const inputsOf = (p: ProcessDef): Pick<Recipe, 'inputs' | 'ecology'> => ({
  inputs: p.inputs.map((q: Quantity) => ({ key: q.good, amount: q.amount, per: ONE })),
  ecology: p.ecology.map((e: EcologyLine) => ({ key: e.stock, amount: e.amount, per: ONE })),
});

/** What a site could run with a technique in use. */
export function recipesOf(s: Scenario, site: SiteId, technique: TechniqueId | null): Recipe[] {
  const ix = indexOf(s);
  const key = `${site}:${technique ?? ''}`;
  const known = ix.baseRecipes.get(key);
  if (known) return known;
  const def = at(s.sites, site);
  const one = (process: ProcessId, cap: number, fromTechnique: boolean): Recipe => {
    const p = at(s.processes, process);
    return {
      site, region: def.region, process, def: p, cap, technique: fromTechnique, ...inputsOf(p),
    };
  };
  const list = def.capacity.map((r) => one(r.process, r.runs, false));
  if (technique !== null) {
    const card = at(s.techniques, technique);
    const own = card.processes.map((r) => one(r.process, r.runs, true));
    const first = own.find((r) => r.def.kind !== 'loss' && r.cap > 0);
    // The card counts energy, materials and its effect on the land for a full round.
    if (first) {
      for (const q of [...card.energy, ...card.materials]) first.inputs.push({ key: q.good, amount: q.amount, per: first.cap });
      for (const e of card.ecology) first.ecology.push({ key: e.stock, amount: e.amount, per: first.cap });
    }
    list.push(...own);
  }
  list.sort((a, b) => a.process - b.process);
  ix.baseRecipes.set(key, list);
  return list;
}

/** Shifts one run of a recipe takes, with what workers' proposals have changed. */
export function shiftsOf(c: Ctx, r: Recipe): { assigned: number; household: number; trained: number[] } {
  const base = at(c.ix.baseShifts, r.process);
  if (c.w.proposals.length === 0) return base;
  let assigned = base.assigned;
  let changed = false;
  for (const p of c.w.proposals) {
    if (p.status !== 'accepted' || (p.site !== r.site && !p.replicatedAt.includes(r.site))) continue;
    const effect = c.s.proposals.find((d) => d.key === p.key)?.effect;
    if (effect?.kind === 'shiftsPerRun' && effect.process === r.process) {
      assigned = Math.max(0, assigned + effect.change);
      changed = true;
    }
  }
  return changed ? { assigned, household: base.household, trained: base.trained } : base;
}

/** Its rate now, as a share of the rated output. */
export function rateOf(c: Ctx, r: Recipe): number {
  if (!r.technique || (c.bump?.kind === 'mastery' && c.bump.site === r.site)) return ONE;
  return at(c.w.sites, r.site).mastery.rate;
}

/** Runs the plan asks for in a round, inside the season and the capacity. Household work is not planned; it follows. */
export function wantedRuns(c: Ctx, r: Recipe, round: number): number {
  if (!inSeason(c.s.length, r.def.season, round)) return 0;
  if (r.def.kind !== 'work') return r.cap;
  const bySite = c.snap?.plannedBySite?.[r.site];
  if (bySite) {
    for (let i = 0; i < bySite.length; i += 1) {
      const row = bySite[i]!;
      if (row.process === r.process) return Math.min(r.cap, row.byRound[round % c.s.length.roundsPerYear] ?? 0);
    }
    return 0;
  }
  const row = c.w.planned.runs.find((p) => p.site === r.site && p.process === r.process);
  return Math.min(r.cap, row?.byRound[round % c.s.length.roundsPerYear] ?? 0);
}

/** How much of a good a site has. */
export function stockAt(w: WorldState, site: SiteId, good: GoodId): number {
  return at(w.actual.stock, site).find((q) => q.good === good)?.amount ?? 0;
}
/** Adds to a store, or takes from it. Never below zero. */
export function addStock(w: WorldState, site: SiteId, good: GoodId, amount: number): void {
  if (amount === 0) return;
  const rows = at(w.actual.stock, site);
  const row = rows.find((q) => q.good === good);
  const next = (row?.amount ?? 0) + amount;
  if (next < 0) throw new RangeError('stock below zero');
  if (row) row.amount = F(next);
  else {
    rows.push({ good, amount: F(next) });
    rows.sort((a, b) => a.good - b.good);
  }
}
/** How much of a good a region has in all its stores. */
export function stockIn(c: Ctx, region: RegionId, good: GoodId): number {
  return at(c.ix.sitesOf, region).reduce((sum, site) => sum + stockAt(c.w, site, good), 0);
}

/**
 * Where a good is put in a region: the first site the scenario stores it at
 * beyond a reserve, then any site that stores it, then the site that made it,
 * then the first store, port or yard.
 */
export function depotOf(c: Ctx, region: RegionId, good: GoodId, madeAt: SiteId | null): SiteId {
  const found = at(c.ix.depotStore, region)[good] ?? -1;
  if (found >= 0) return found as SiteId;
  if (madeAt !== null) return madeAt;
  const fb = c.ix.depotFallback[region] ?? -1;
  if (fb < 0) throw new RangeError(`region ${region} has no site`);
  return fb as SiteId;
}

function findRemainder(list: readonly { key: string; value: number }[], key: string): number {
  let lo = 0;
  let hi = list.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    const k = list[mid]!.key;
    if (k < key) lo = mid + 1;
    else if (k > key) hi = mid;
    else return mid;
  }
  return ~lo;
}

/**
 * Multiplies and divides with the remainder of earlier rounds, and keeps the
 * new remainder: nothing is lost to rounding, and nothing is made by it.
 */
export function carry(w: WorldState, key: string, product: number, per: number): number {
  const list = w.actual.remainders;
  const pos = findRemainder(list, key);
  const total = product + (pos < 0 ? 0 : list[pos]!.value);
  const rest = ((total % per) + per) % per;
  if (pos >= 0) {
    if (rest === 0) list.splice(pos, 1);
    else list[pos]!.value = rest;
  } else if (rest !== 0) {
    list.splice(~pos, 0, { key, value: rest });
  }
  return (total - rest) / per;
}
/** The remainder kept under a key. */
export function remainder(w: WorldState, key: string): number {
  const list = w.actual.remainders;
  const pos = findRemainder(list, key);
  return pos < 0 ? 0 : list[pos]!.value;
}

/** The paths a service runs now. */
export const routeOf = (c: Pick<Ctx, 's' | 'w'>, service: ServiceId): PathId[] => at(c.w.services, service).route ?? at(c.s.services, service).route;
/** Regions some paths pass from a start, or null where two of them do not meet. */
export function stopsAlong(s: Scenario, from: RegionId, route: readonly PathId[]): RegionId[] | null {
  const stops = [from];
  for (const path of route) {
    const here = at(stops, stops.length - 1);
    const [a, b] = at(s.paths, path).ends;
    if (here !== a && here !== b) return null;
    stops.push(here === a ? b : a);
  }
  return stops;
}
/** Regions a service passes now, in order. */
export function stopsOf(c: Pick<Ctx, 's' | 'ix' | 'w'>, service: ServiceId): RegionId[] {
  const own = c.w.services[service]?.route;
  return own ? stopsAlong(c.s, at(c.s.services, service).from, own) ?? [] : c.ix.stops[service] ?? [];
}

/** The paths a service works between two regions, or null when it does not go that way. */
export function legsOf(c: Pick<Ctx, 's' | 'ix' | 'w'>, service: ServiceId, from: RegionId, to: RegionId): PathId[] | null {
  const stops = stopsOf(c, service);
  const a = stops.indexOf(from);
  const b = a < 0 ? -1 : stops.indexOf(to, a + 1);
  return b < 0 ? null : routeOf(c, service).slice(a, b);
}
/** Stretches on which a service stands behind another that goes first in the same window. */
export function behindOn(c: Ctx, service: ServiceId): PathId[] {
  const own = at(c.w.services, service);
  if (!own.runs || own.priority) return [];
  return routeOf(c, service).filter((path) => c.w.services.some((o) => o.id !== service && o.runs && o.priority && o.window === own.window
    && routeOf(c, o.id).includes(path)));
}

/** The delegation that leads a region now. */
export const seatOf = (w: WorldState, region: RegionId): SeatId => at(w.regions, region).seat;
/** Whether a delegation leads a region. */
export const leads = (w: WorldState, seat: SeatId, region: RegionId): boolean => w.regions[region]?.seat === seat;

/** Whether an order is worked in a round. A kit order stays open until its kit is fitted. */
export function holds(o: OrderState, round: number): boolean {
  return o.status === 'running' && o.firstRound <= round && (o.lastRound === null || round <= o.lastRound || o.terms.kind === 'kit');
}

/** The first round of the next plan year. */
export function nextYear(s: Scenario, round: number): number {
  return (Math.floor(round / s.length.roundsPerYear) + 1) * s.length.roundsPerYear;
}

/** Trained crews in a region, those on loan to it included. */
export function trainedCrews(c: Ctx, region: RegionId, skill: number): number {
  let crews = 0;
  for (const g of at(c.ix.groupsOf, region)) for (const k of at(c.w.groups, g).skills) if (k.skill === skill) crews += k.crews;
  for (const o of c.w.orders) {
    if (o.terms.kind !== 'crewLoan' || o.terms.skill !== skill || !holds(o, c.w.clock.round)) continue;
    if (o.terms.to === region) crews += o.terms.crews;
    else if (at(c.s.groups, o.terms.group).region === region) crews -= o.terms.crews;
  }
  return crews;
}

/**
 * Whether seed is held back now: only while the next sowing comes before the
 * next harvest is in store. Once sown, what is left in the barn is to be eaten.
 */
export function seedHeld(c: Ctx, region: RegionId, good: GoodId, round: number): boolean {
  const { roundsPerYear } = c.s.length;
  let sowing = Infinity;
  let harvest = Infinity;
  let sown = false;
  for (const site of at(c.ix.sitesOf, region)) {
    for (const r of recipesAt(c, site)) {
      const takesSeed = at(c.ix.sows, r.process).includes(good);
      const makes = r.def.kind === 'work' && r.def.outputs.some((o) => o.good === good);
      if (!takesSeed && !makes) continue;
      sown ||= takesSeed;
      for (let k = 0; k <= roundsPerYear; k += 1) {
        if (!inSeason(c.s.length, r.def.season, round + k)) continue;
        if (takesSeed) sowing = Math.min(sowing, k);
        if (makes) harvest = Math.min(harvest, k + r.def.takes);
      }
    }
  }
  for (const run of c.w.actual.runs) {
    if (at(c.s.sites, run.site).region === region && at(c.s.processes, run.process).outputs.some((o) => o.good === good)) {
      harvest = Math.min(harvest, run.postsRound - round);
    }
  }
  return !sown || sowing < harvest;
}

/** Of a group's crews, the part that is at home and not away on loan or in a force. */
export function homeShare(c: Ctx, group: GroupId): { here: number; all: number } {
  const def = at(c.s.groups, group);
  const all = def.crews.women + def.crews.men;
  // Those who come for the season and are not here count as away.
  let away = c.w.works && def.comes ? all - (at(c.w.groups, group).here ?? expectedCrews(c, group, c.w.clock.round)) : 0;
  for (const a of at(c.w.groups, group).away) if (a.where !== 'training') away += a.crews;
  for (const o of c.w.orders) if (o.terms.kind === 'crewLoan' && o.terms.group === group && holds(o, c.w.clock.round)) away += o.terms.crews;
  return { here: Math.max(0, all - away), all };
}

/** The longest combined week of any crews now. */
export function longestWeek(w: WorldState): { group: GroupId; sex: 'women' | 'men'; perCrew: Fixed } {
  let best = { group: 0 as GroupId, sex: 'women' as 'women' | 'men', perCrew: 0 as Fixed };
  for (const g of w.groups) for (const sex of ['women', 'men'] as const) {
    if (g.here !== 0 && g.weekPerCrew[sex] > best.perCrew) best = { group: g.id, sex, perCrew: g.weekPerCrew[sex] };
  }
  return best;
}
