// What every part of the sim stands on: the context it works in, tables worked
// out once from the scenario, and the few helpers that touch stocks. Nothing
// here knows a scenario by name.
import { inSeason } from '../shared/calendar';
import { FIXED_ONE, fromRaw, type Fixed } from '../shared/fixed';
import type { SimEvent } from '../shared/events';
import type {
  GoodId, GroundId, GroupId, PathId, ProcessId, ProjectId, RegionId, SeatId, ServiceId, SiteId, TechniqueId,
} from '../shared/ids';
import type { EcologyLine, ProcessDef, Scenario } from '../shared/scenario';
import type { MinuteEntry, OrderState, WorldState } from '../shared/state';
import type { Quantity } from '../shared/terms';
import type { PlotDef, StallReason } from '../shared/works';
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
export const table = (rows: number, columns: number): number[][] => Array.from({ length: rows }, () => zeros(columns));
/** A deep copy with nothing shared. The state is plain JSON by contract. */
export const copy = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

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
}

/** Whether what a process makes of a good is a crop: the weather bears on it. */
export const isCrop = (s: Scenario, process: ProcessId, good: GoodId): boolean => (s.conditions ?? []).some((d) => d.steps.some((x) => x.effects.some((e) => e.kind === 'yield' && e.process === process && e.good === good)));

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
  const index: Index = {
    sitesOf: s.regions.map((r) => s.sites.filter((x) => x.region === r.id).map((x) => x.id)),
    groupsOf: s.regions.map((r) => s.groups.filter((x) => x.region === r.id).map((x) => x.id)),
    servedInRound, cooks, depth,
    sows: s.processes.map((p) => (p.kind !== 'work' || p.sows === false ? []
      : p.inputs.map((i) => i.good).filter((g) => at(s.goods, g).lasts === 'stored' && (p.sows === true || leadsTo(p, g))))),
    seats: s.goods.find((g) => g.source === 'passengerSeats')?.id ?? null,
    stops: s.services.map((v) => stopsAlong(s, v.from, v.route) ?? [v.from]),
    crops: s.sites.flatMap((x) => s.goods.flatMap((g) => {
      const from = x.capacity.map((r) => at(s.processes, r.process)).filter((p) => isCrop(s, p.id, g.id) && makes(p, g.id));
      return from.length > 0 ? [{ site: x.id, good: g.id, seasons: from.map((p) => p.season) }] : [];
    })),
    plotsOn: (s.map?.grounds ?? []).map((g) => (s.map?.plots ?? []).filter((p) => p.ground === g.id)),
    yieldsOn: s.sites.map((x) => (s.map?.plots ?? []).filter((p) => p.yields.some((y) => y.site === x.id)).map((p) => p.ground)),
    recipes: new Map(),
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

/** What the rules work on. A forecast has a trace; the real world has none. */
export interface Ctx {
  s: Scenario;
  ix: Index;
  w: WorldState;
  ev: SimEvent[];
  trace: Trace | null;
  bump: Bump | null;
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
  return list.sort((a, b) => a.process - b.process);
}

/** Shifts one run of a recipe takes, with what workers' proposals have changed. */
export function shiftsOf(c: Ctx, r: Recipe): { assigned: number; household: number; trained: number[] } {
  const out = { assigned: 0, household: 0, trained: zeros(c.s.skills.length) };
  for (const n of r.def.shifts) {
    if (n.kind === 'household') { out.household += n.shifts; continue; }
    out.assigned += n.shifts;
    if (n.skill !== null) out.trained[n.skill] = at(out.trained, n.skill) + n.shifts;
  }
  for (const p of c.w.proposals) {
    if (p.status !== 'accepted' || (p.site !== r.site && !p.replicatedAt.includes(r.site))) continue;
    const effect = c.s.proposals.find((d) => d.key === p.key)?.effect;
    if (effect?.kind === 'shiftsPerRun' && effect.process === r.process) out.assigned = Math.max(0, out.assigned + effect.change);
  }
  return out;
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
  const sites = at(c.ix.sitesOf, region).map((x) => at(c.s.sites, x));
  const stores = sites.filter((x) => x.stock.some((q) => q.good === good));
  const open = stores.find((x) => x.stock.filter((q) => q.good === good).reduce((n, q) => n + q.amount, 0)
    > x.reserves.filter((q) => q.good === good).reduce((n, q) => n + q.amount, 0));
  const site = open ?? stores[0] ?? (madeAt === null ? undefined : at(c.s.sites, madeAt))
    ?? sites.find((x) => x.kind === 'store' || x.kind === 'port' || x.kind === 'yard') ?? sites[0];
  if (!site) throw new RangeError(`region ${region} has no site`);
  return site.id;
}

/**
 * Multiplies and divides with the remainder of earlier rounds, and keeps the
 * new remainder: nothing is lost to rounding, and nothing is made by it.
 */
export function carry(w: WorldState, key: string, product: number, per: number): number {
  const list = w.actual.remainders;
  const i = list.findIndex((r) => r.key === key);
  const total = product + (i < 0 ? 0 : at(list, i).value);
  const rest = ((total % per) + per) % per;
  if (i >= 0) {
    if (rest === 0) list.splice(i, 1);
    else at(list, i).value = rest;
  } else if (rest !== 0) {
    const place = list.findIndex((r) => r.key > key);
    list.splice(place < 0 ? list.length : place, 0, { key, value: rest });
  }
  return (total - rest) / per;
}
/** The remainder kept under a key. */
export function remainder(w: WorldState, key: string): number {
  return w.actual.remainders.find((r) => r.key === key)?.value ?? 0;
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
