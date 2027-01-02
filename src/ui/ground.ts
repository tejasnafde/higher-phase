// What the player's hand holds over the ground: ghosts and their reasons, what
// would fit where, what it needs and from whom. Whether something may stand
// somewhere is answered by src/shared/ground.ts alone, so the ghost and the
// simulation agree.
import type { PlanningAct, PlanningCommand } from '../shared/commands';
import { fx, mul, sub, sum, type Fixed } from '../shared/fixed';
import { buildingCells, checkBuilding, checkLineWork, couldStand, plotAt, sidingServes, stretchSlots, terrainAt, tightestStretch, trackCells, validSpots } from '../shared/ground';
import type { BuildingTypeId, GoodId, GroundId, GroupId, LineWorkId, PlotId, ProjectId, RegionId, SeatId, SkillId, StretchId } from '../shared/ids';
import type { Sex } from '../shared/terms';
import type { MapMode, ScreenPoint, Target } from '../shared/view';
import type { BuildingSpot, Cell, LinePlace, PlacementReason, PlotDef, StageDef, Terrain, TouchRule, TrackSpot, Turn, WorkWhat } from '../shared/works';
import { siteOfWork } from './desk';
import { answered, forecast, inStore, kept, localRegions, planned } from './look';
import { command, type Game, type Menu, type Model, type Placing } from './model';
import { metres, placementLine, uncap } from './words';

export type Ghost = Extract<MapMode, { kind: 'build' | 'line' }>;
const seatOf = (env: Game): SeatId => env.seat ?? (0 as SeatId);
const mapOf = (env: Game) => env.scenario.map!;

/** The first ground of the seat, or the first there is. */
export function homeGround(env: Game): GroundId {
  const own = localRegions(env);
  return (mapOf(env).grounds.find((g) => own.includes(g.region)) ?? mapOf(env).grounds[0]!).id;
}
/** The ground under a point, else the one in sight, else one's own. */
export const groundUnder = (env: Game, at: ScreenPoint): GroundId => env.pick(at, 'ground').cell?.ground ?? env.ground ?? homeGround(env);
export function plotUnder(env: Game, at: ScreenPoint): PlotId | null {
  const c = env.pick(at, 'ground').cell;
  return c ? plotAt(env.scenario, c.ground, c.x, c.y)?.id ?? null : null;
}

const sizeOf = (env: Game, building: BuildingTypeId, turn: Turn): { w: number; d: number } => {
  const { w, d } = mapOf(env).buildingTypes[building]!.size;
  return turn % 2 === 0 ? { w, d } : { w: d, d: w };
};
/** The spot whose middle lies on a cell. */
export function spotAround(env: Game, building: BuildingTypeId, turn: Turn, ground: GroundId, at: Cell): BuildingSpot {
  const { w, d } = sizeOf(env, building, turn);
  return { ground, x: at.x - Math.floor((w - 1) / 2), y: at.y - Math.floor((d - 1) / 2), turn };
}
/** The cell a ghost is held by. */
export function holdOf(env: Game, building: BuildingTypeId, spot: BuildingSpot): Cell {
  const { w, d } = sizeOf(env, building, spot.turn);
  return { x: spot.x + Math.floor((w - 1) / 2), y: spot.y + Math.floor((d - 1) / 2) };
}

export function buildGhost(env: Game, m: Model, building: BuildingTypeId, turn: Turn, spot: BuildingSpot | null): Extract<MapMode, { kind: 'build' }> {
  return { kind: 'build', building, turn, spot, reasons: spot === null ? [] : checkBuilding(env.scenario, planned(env, m), seatOf(env), building, spot) };
}
export function lineGhost(env: Game, m: Model, work: LineWorkId, place: LinePlace | null): Extract<MapMode, { kind: 'line' }> {
  return { kind: 'line', work, place, reasons: place === null ? [] : checkLineWork(env.scenario, planned(env, m), seatOf(env), work, place) };
}

/** Every place on a ground where a building fits, with what is on the desk counted in. */
export const spotsFor = (env: Game, m: Model, building: BuildingTypeId, ground: GroundId): readonly BuildingSpot[] =>
  kept(env, m, `spots:${building}:${ground}`, () => validSpots(env.scenario, planned(env, m), seatOf(env), building, ground));

/** Every siding of a length that fits on a ground, each run of cells once: it lies the same from either end. */
export const sidingsFor = (env: Game, m: Model, work: LineWorkId, ground: GroundId, length = mapOf(env).lineWorks[work]!.minCells): readonly TrackSpot[] => kept(env, m, `sidings:${work}:${ground}:${length}`, () => {
  const def = mapOf(env).lineWorks[work]!;
  const g = mapOf(env).grounds[ground]!;
  const w = planned(env, m);
  const out: TrackSpot[] = [];
  for (let y = 0; y < g.rows.length; y++) for (let x = 0; x < g.rows[0]!.length; x++) {
    if (!def.terrain.includes(terrainAt(g, x, y) as Terrain) || !plotAt(env.scenario, ground, x, y)) continue;
    for (const turn of [0, 1] as const) {
      const spot: TrackSpot = { ground, x, y, turn, length };
      if (checkLineWork(env.scenario, w, seatOf(env), work, { kind: 'ground', spot }).length === 0) out.push(spot);
    }
  }
  return out;
});
/** The cell in the middle of a siding: the hand holds it there. */
export const midOf = (s: TrackSpot): Cell => trackCells(s)[Math.floor(s.length / 2)]!;
/** The siding of a length that fits nearest to a cell. Where none fits on that ground, the one the cell asks for, so that it can be said why not. */
export function nearSiding(env: Game, m: Model, work: LineWorkId, ground: GroundId, at: Cell, length: number): TrackSpot {
  const away = (s: TrackSpot): number => { const c = midOf(s); return Math.abs(c.x - at.x) + Math.abs(c.y - at.y); };
  return sidingsFor(env, m, work, ground, length).reduce<TrackSpot | null>((a, s) => (a === null || away(s) < away(a) ? s : a), null)
    ?? { ground, x: at.x - Math.floor(length / 2), y: at.y, turn: 0, length };
}

const middle = (p: PlotDef): Cell => ({ x: p.x + Math.floor(p.w / 2), y: p.y + Math.floor(p.d / 2) });
/** Where the hand starts when nothing is under the cursor: a plot, or the first one of the district the thing belongs in. */
function startPlot(env: Game, building: BuildingTypeId, ground: GroundId): PlotDef | undefined {
  const kinds = mapOf(env).buildingTypes[building]!.siteKinds;
  const here = mapOf(env).plots.filter((p) => p.ground === ground);
  return here.find((p) => kinds.length === 0 || kinds.includes(env.scenario.sites[p.site]!.kind)) ?? here[0];
}
/** The best place in a plot: one that fits, else the one with the fewest things against it. */
export function bestSpot(env: Game, m: Model, building: BuildingTypeId, plot: PlotDef): { spot: BuildingSpot; reasons: readonly PlacementReason[] } {
  return kept(env, m, `best:${building}:${plot.id}`, () => {
    let best: { spot: BuildingSpot; reasons: readonly PlacementReason[] } | null = null;
    const centre = middle(plot);
    const cells = Array.from({ length: plot.w * plot.d }, (_, i) => ({ x: plot.x + (i % plot.w), y: plot.y + Math.floor(i / plot.w) }));
    for (const turn of [0, 1] as const) for (const c of cells) {
      const spot: BuildingSpot = { ground: plot.ground, x: c.x, y: c.y, turn };
      const { reasons } = buildGhost(env, m, building, turn, spot);
      if (best === null || reasons.length < best.reasons.length) best = { spot, reasons };
      if (reasons.length === 0) return best;
    }
    return best ?? { spot: spotAround(env, building, 0, plot.ground, centre), reasons: [{ kind: 'unknown' }] };
  });
}

const apart = (a: ScreenPoint, b: ScreenPoint): number => Math.hypot(a.x - b.x, a.y - b.y);

/** Where a building is first held up when it is taken from the menu: the nearest place that fits, else the ground under the cursor. */
export function firstSpot(env: Game, m: Model, building: BuildingTypeId, at: ScreenPoint, plot: PlotId | null): BuildingSpot | null {
  const cell = env.pick(at, 'ground').cell ?? null;
  const ground = plot !== null ? mapOf(env).plots[plot]!.ground : groundUnder(env, at);
  const inside = (s: BuildingSpot): boolean => plot === null || plotAt(env.scenario, s.ground, s.x, s.y)?.id === plot;
  const all = spotsFor(env, m, building, ground);
  const from = cell ?? (plot !== null ? middle(mapOf(env).plots[plot]!) : null);
  const near = (s: BuildingSpot): number => { const c = holdOf(env, building, s); return from ? Math.abs(c.x - from.x) + Math.abs(c.y - from.y) : 0; };
  const fits = [...all.filter(inside), ...all.filter((s) => !inside(s))];
  const pool = all.some(inside) ? fits.filter(inside) : fits;
  const best = pool.reduce<BuildingSpot | null>((a, s) => (a === null || near(s) < near(a) ? s : a), null);
  if (best) return best;
  if (cell && cell.ground === ground) return spotAround(env, building, 0, ground, cell);
  const p = plot !== null ? mapOf(env).plots[plot]! : startPlot(env, building, ground);
  return p ? bestSpot(env, m, building, p).spot : null;
}

/** The nearest of some things in a direction, by where they are on the screen: straight ahead beats near but aside. */
export function toward<T>(from: ScreenPoint, degrees: number, all: readonly { at: ScreenPoint; item: T }[]): { at: ScreenPoint; item: T } | null {
  const a = (degrees * Math.PI) / 180;
  const [dx, dy] = [Math.sin(a), -Math.cos(a)];
  let best: { at: ScreenPoint; item: T } | null = null;
  let score = Infinity;
  for (const x of all) {
    const [vx, vy] = [x.at.x - from.x, x.at.y - from.y];
    const ahead = vx * dx + vy * dy;
    const aside = Math.abs(vx * dy - vy * dx);
    if (ahead < 1 || aside > ahead * 1.8) continue;
    const s = ahead + aside * 2;
    if (s < score) { score = s; best = x; }
  }
  return best;
}

/** A cell as a point: on the screen where the map can say so, else on the grid itself. */
const pointOf = (env: Game, ground: GroundId, c: Cell): ScreenPoint => env.projectCell(ground, c.x, c.y) ?? { x: c.x * 24, y: c.y * 24 };

const STEPS: readonly Cell[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];
/** The quarter turn a direction on the screen means on the ground, whichever way the camera is turned. */
export function turnToward(env: Game, ground: GroundId, from: Cell, degrees: number): Turn {
  const here = pointOf(env, ground, from);
  const all = STEPS.map((s, turn) => ({ turn: turn as Turn, to: pointOf(env, ground, { x: from.x + s.x, y: from.y + s.y }) }));
  const a = (degrees * Math.PI) / 180;
  const along = (p: ScreenPoint): number => ((p.x - here.x) * Math.sin(a) - (p.y - here.y) * Math.cos(a)) / (apart(p, here) || 1);
  return all.reduce((x, y) => (along(y.to) > along(x.to) + 1e-9 ? y : x)).turn;
}

/** The next place for a ghost in a direction: the next that fits, or one cell on where nothing does. */
export function nextSpot(env: Game, m: Model, mode: Extract<MapMode, { kind: 'build' }>, from: BuildingSpot, degrees: number): BuildingSpot {
  const all = spotsFor(env, m, mode.building, from.ground);
  const hold = (s: BuildingSpot): Cell => holdOf(env, mode.building, s);
  // The way it is turned is the player's: other turns are offered only where this one fits nowhere.
  const same = all.filter((s) => s.turn % 2 === from.turn % 2);
  const pool = same.length > 0 ? same : all;
  const to = toward(pointOf(env, from.ground, hold(from)), degrees, pool.map((s) => ({ at: pointOf(env, s.ground, hold(s)), item: s })));
  if (to) return { ...to.item, turn: same.length > 0 ? from.turn : to.item.turn };
  if (pool.length > 0) return from;
  const step = STEPS[turnToward(env, from.ground, hold(from), degrees)]!;
  const g = mapOf(env).grounds[from.ground]!;
  const next = { x: from.x + step.x, y: from.y + step.y };
  return terrainAt(g, next.x, next.y) === null ? from : { ...from, ...next };
}

/** A siding drawn out along itself as far as a cell, whichever end is nearer to it. It never gets shorter, and no longer than allowed. */
export function stretchTo(env: Game, work: LineWorkId, from: TrackSpot, to: Cell): TrackSpot {
  const most = mapOf(env).lineWorks[work]!.maxCells;
  const axis = from.turn % 2 === 0 ? 'x' : 'y';
  const last = from[axis] + from.length - 1;
  if (to[axis] < from[axis]) { const start = Math.max(to[axis], last - most + 1); return { ...from, [axis]: start, length: last - start + 1 }; }
  return { ...from, length: Math.min(most, Math.max(from.length, to[axis] - from[axis] + 1)) };
}
export const cellPoint = pointOf;

/** Stretches a council decides on. */
export const ownStretches = (env: Game): StretchId[] => mapOf(env).stretches.filter((s) => localRegions(env).includes(env.scenario.sites[s.site]!.region)).map((s) => s.id);

/** The stretches a repair is for: those that are damaged. None for any other work. */
const damaged = (env: Game, work: LineWorkId): StretchId[] => (mapOf(env).lineWorks[work]!.kind === 'repair' ? env.state.works!.stretches.filter((s) => s.damage).map((s) => s.id) : []);

/** The stretch a loop helps most: the tightest of the busiest line that is one's own. */
export function firstStretch(env: Game, m: Model, work: LineWorkId): StretchId | null {
  const w = planned(env, m);
  const own = ownStretches(env);
  const fits = (mapOf(env).lineWorks[work]!.kind === 'repair' ? mapOf(env).stretches.map((s) => s.id) : own).filter((s) => lineGhost(env, m, work, { kind: 'stretch', stretch: s }).reasons.length === 0);
  const tight = env.scenario.paths.map((p) => tightestStretch(env.scenario, w.works!.stretches, p.id)?.stretch).filter((s): s is StretchId => s !== undefined && fits.includes(s));
  return tight[0] ?? fits[0] ?? damaged(env, work)[0] ?? own[0] ?? mapOf(env).stretches[0]?.id ?? null;
}

// ------------------------------------------------------------------ the menu

/** One line of the build menu. */
export interface BuildRow {
  id: string;
  what: { kind: 'building'; building: BuildingTypeId } | { kind: 'line'; work: LineWorkId };
  name: string;
  note: string;
  /** Why it fits nowhere here, or null when it fits. */
  against: string | null;
  cost: { goods: { good: GoodId; amount: Fixed }[]; shifts: Fixed; rounds: number; kit: boolean };
}

const costOf = (stages: readonly StageDef[], kit: boolean, cells = 1): BuildRow['cost'] => ({
  goods: addUp(stages.flatMap((s) => s.goods.map((q) => ({ good: q.good, amount: (q.amount * cells) as Fixed })))),
  shifts: stages.reduce((a, s) => Math.max(a, sum(s.shifts.map((x) => x.shifts))), 0) as Fixed,
  rounds: stages.reduce((a, s) => a + s.rounds, 0), kit,
});
function addUp(all: readonly { good: GoodId; amount: Fixed }[]): { good: GoodId; amount: Fixed }[] {
  return [...new Set(all.map((q) => q.good))].sort((a, b) => a - b).map((good) => ({ good, amount: sum(all.filter((q) => q.good === good).map((q) => q.amount)) }));
}
/** Kinds of ground under the cells a reason names. */
export function under(env: Game, ground: GroundId, r: PlacementReason): Terrain[] {
  const g = mapOf(env).grounds[ground]!;
  return r.kind === 'wrongGround' ? [...new Set(r.cells.map((c) => terrainAt(g, c.x, c.y)).filter((t): t is Terrain => t !== null))] : [];
}
/** Something a building must stand beside that is not on this ground yet. */
export interface FirstStep {
  /** What to do, in the words of the card, the menu and the ghost alike. */
  words: string;
  /** The work that brings it, or null when it is under way or nobody can build it. */
  take: BuildRow['what'] | null;
  /** The work that is bringing it. */
  project: ProjectId | null;
}
/** What has to be there before a rule about standing beside something can be met anywhere on a ground, or null when it can be met. */
function stepFor(env: Game, m: Model, ground: GroundId, rule: TouchRule): FirstStep | null {
  const { works } = planned(env, m);
  const { lineWorks, buildingTypes } = mapOf(env);
  if (!works) return null;
  if (rule.what === 'track') {
    const here = works.tracks.filter((t) => t.spot.ground === ground);
    if (here.some((t) => t.spot.length >= rule.length)) return null;
    const def = lineWorks.find((w) => w.kind === 'siding' && w.maxCells >= rule.length);
    const name = uncap(def?.name ?? 'siding');
    const coming = works.projects.find((p) => p.what.kind === 'line' && p.what.place.kind === 'ground' && p.what.place.spot.ground === ground && p.what.place.spot.length >= rule.length);
    if (coming) return { words: `The ${name} is not laid yet`, take: null, project: coming.id };
    return { words: here.length > 0 ? `Lay a ${name} of ${metres(env, rule.length, ground)} or more first` : `Lay a ${name} first`, take: def ? { kind: 'line', work: def.id } : null, project: null };
  }
  if (rule.what === 'building' && rule.type !== null) {
    if (works.buildings.some((b) => b.type === rule.type && b.spot.ground === ground)) return null;
    const def = buildingTypes[rule.type]!;
    const coming = works.projects.find((p) => p.what.kind === 'building' && p.what.type === rule.type && p.what.spot.ground === ground);
    if (coming) return { words: `The ${uncap(def.name)} is not built yet`, take: null, project: coming.id };
    return { words: `Build a ${uncap(def.name)} first`, take: def.buildable ? { kind: 'building', building: def.id } : null, project: null };
  }
  return null;
}
/** The first thing a type of building still waits for on a ground, by its own rules. */
export function firstStep(env: Game, m: Model, building: BuildingTypeId, ground: GroundId): FirstStep | null {
  for (const rule of mapOf(env).buildingTypes[building]!.touches) { const s = stepFor(env, m, ground, rule); if (s) return s; }
  return null;
}

/** What a player can do something about comes first: a thing that is missing beside it, then where it lies. */
export function firstReason(env: Game, m: Model, ground: GroundId | null, reasons: readonly PlacementReason[]): string | null {
  const order: PlacementReason['kind'][] = ['notYourRegion', 'notYourWork', 'startsSuspended', 'tooMany', 'wrongSite', 'notTouching'];
  const r = order.map((k) => reasons.find((x) => x.kind === k)).find(Boolean) ?? reasons[0];
  if (!r) return null;
  const step = r.kind === 'notTouching' && ground !== null ? stepFor(env, m, ground, r.rule) : null;
  return step?.words ?? placementLine(env, r, ground === null ? [] : under(env, ground, r), ground ?? undefined);
}

/** Whether this seat can ever build something that stands under an entry of the menu. */
export const leadsSomewhere = (env: Game, m: Model, menu: Menu): boolean => kept(env, m, `leads:${menu}`, () => {
  const { buildingTypes, grounds } = mapOf(env);
  const own = grounds.filter((g) => localRegions(env).includes(g.region));
  return buildingTypes.some((t) => t.menu === menu && own.some((g) => couldStand(env.scenario, t.id, g.id)))
    || (menu === 'rail' && (ownStretches(env).length > 0 || own.some((g) => sidingServes(env.scenario, g.id))));
});

/** What stands under an entry of the menu, or everything: what fits the plot, or the district, first. */
export function buildRows(env: Game, m: Model, menu: Menu | null, plot: PlotId | null, ground: GroundId): BuildRow[] {
  return kept(env, m, `rows:${menu}:${plot}:${ground}`, () => {
    const { buildingTypes, lineWorks, plots } = mapOf(env);
    const p = plot === null ? null : plots[plot]!;
    const rows: BuildRow[] = [];
    if (menu === null || menu === 'rail') for (const w of lineWorks) {
      if (w.kind !== 'siding' && p) continue;
      if (w.kind === 'siding' && !sidingServes(env.scenario, p?.ground ?? ground)) continue;
      // Nothing is broken: there is nothing to repair.
      const broken = damaged(env, w.id);
      if (w.kind === 'repair' && broken.length === 0) continue;
      const fits = w.kind === 'siding' ? sidingsFor(env, m, w.id, p?.ground ?? ground).filter((s) => !p || plotAt(env.scenario, s.ground, s.x, s.y) === p).length > 0
        : ownStretches(env).some((s) => lineGhost(env, m, w.id, { kind: 'stretch', stretch: s }).reasons.length === 0);
      const seat = env.state.regions[w.kind === 'siding' ? mapOf(env).grounds[p?.ground ?? ground]!.region : env.scenario.sites[mapOf(env).stretches[broken[0] ?? 0]!.site]!.region]!.seat;
      rows.push({
        id: `line:${w.id}`, what: { kind: 'line', work: w.id }, name: w.name, note: w.note, cost: costOf(w.stages, false, w.kind === 'siding' ? w.minCells : 1),
        against: fits ? null : seat !== env.seat ? placementLine(env, { kind: 'notYourRegion', seat }) : w.kind === 'siding' ? 'No free strip of ground joins the railway line here' : w.kind === 'repair' ? 'Track crews are already repairing it' : 'No stretch has room for it',
      });
    }
    for (const t of buildingTypes) {
      if (!t.buildable || (menu !== null && t.menu !== menu)) continue;
      const fits = spotsFor(env, m, t.id, p?.ground ?? ground).filter((s) => !p || plotAt(env.scenario, s.ground, s.x, s.y) === p).length > 0;
      const at = p ?? startPlot(env, t.id, ground);
      rows.push({
        id: `type:${t.id}`, what: { kind: 'building', building: t.id }, name: t.name, note: t.note, cost: costOf(t.stages, t.kit !== null),
        against: fits ? null : at ? firstReason(env, m, at.ground, bestSpot(env, m, t.id, at).reasons) ?? 'It fits nowhere here' : 'It fits nowhere here',
      });
    }
    return [...rows.filter((r) => r.against === null), ...rows.filter((r) => r.against !== null)];
  });
}

// ------------------------------------------------------ what a placed thing asks

export const whatOf = (p: Placing): WorkWhat => (p.kind === 'building' ? { kind: 'building', type: p.building, spot: p.spot } : { kind: 'line', work: p.work, place: p.place });
export const cellsOf = (env: Game, what: WorkWhat): Cell[] => (what.kind === 'building' ? buildingCells(mapOf(env).buildingTypes[what.type]!, what.spot) : what.kind === 'line' && what.place.kind === 'ground' ? trackCells(what.place.spot) : []);
/** The stages of a piece of work, with the goods for a siding counted for its whole length. */
export function stagesOf(env: Game, state: Game['state'], what: WorkWhat): StageDef[] {
  const { buildingTypes, lineWorks } = mapOf(env);
  switch (what.kind) {
    case 'building': return buildingTypes[what.type]!.stages;
    case 'line': {
      const cells = what.place.kind === 'ground' ? what.place.spot.length : 1;
      return lineWorks[what.work]!.stages.map((s) => ({ ...s, goods: s.goods.map((q) => ({ ...q, amount: mul(q.amount, fx(cells)) })) }));
    }
    case 'demolish': { const b = state.works?.buildings.find((x) => x.id === what.building); return [{ key: 'down', name: 'Taking it down', goods: [], shifts: b ? buildingTypes[b.type]!.demolition : [], rounds: 1, season: [] }]; }
    case 'lift': return [{ key: 'down', name: 'Removing it', goods: [], shifts: [], rounds: 1, season: [] }];
  }
}
export function regionOfWork(env: Game, state: Game['state'], what: WorkWhat): RegionId | null {
  const site = siteOfWork(state, env.scenario, what);
  return site === null ? null : env.scenario.sites[site]!.region;
}

export interface Needs {
  region: RegionId | null;
  plot: PlotDef | null;
  goods: { good: GoodId; amount: Fixed; store: Fixed }[];
  /** Shifts a week in the stage that asks most, and those that only a trade can give. */
  shifts: Fixed;
  trained: Fixed;
  skill: SkillId | null;
  rounds: number;
  kit: boolean;
  /** Runs a round of other work that the ground gives now and would lose. */
  loses: { process: number; runs: Fixed }[];
}
export function needsOf(env: Game, m: Model, what: WorkWhat): Needs {
  const w = planned(env, m);
  const stages = stagesOf(env, w, what);
  const region = regionOfWork(env, w, what);
  const cells = cellsOf(env, what);
  const ground = what.kind === 'building' ? what.spot.ground : what.kind === 'line' && what.place.kind === 'ground' ? what.place.spot.ground : null;
  const plot = ground !== null && cells[0] ? plotAt(env.scenario, ground, cells[0].x, cells[0].y) : null;
  const goods = addUp(stages.flatMap((s) => s.goods)).map((q) => {
    const s = region === null ? null : inStore(env, w, region, q.good);
    return { ...q, store: s ? sub(s.stock, s.held) : (0 as Fixed) };
  });
  const shifts = stages.map((s) => sum(s.shifts.filter((x) => x.skill === null).map((x) => x.shifts)));
  const trades = stages.flatMap((s) => s.shifts.filter((x) => x.skill !== null));
  return {
    region, plot, goods, shifts: Math.max(0, ...shifts) as Fixed, trained: Math.max(0, ...trades.map((t) => t.shifts)) as Fixed, skill: trades[0]?.skill ?? null,
    rounds: stages.reduce((a, s) => a + s.rounds, 0), kit: what.kind === 'building' && mapOf(env).buildingTypes[what.type]!.kit !== null,
    loses: plot ? plot.yields.map((y) => ({ process: y.process, runs: (y.runs * cells.length) as Fixed })) : [],
  };
}

/** Crews that live in a region, the shortest week first. */
export function crewsAt(env: Game, m: Model, region: RegionId): { group: GroupId; sex: Sex; week: Fixed; assigned: Fixed; crews: Fixed }[] {
  const w = planned(env, m);
  return env.scenario.groups.filter((g) => g.region === region).flatMap((g) => (['women', 'men'] as const).filter((sex) => g.crews[sex] > 0).map((sex) => ({
    group: g.id, sex, week: w.groups[g.id]!.weekPerCrew[sex], crews: g.crews[sex], assigned: sum(w.groups[g.id]!.week.filter((l) => l.sex === sex && l.kind === 'assigned').map((l) => l.shifts)),
  }))).sort((a, b) => a.week - b.week || a.group - b.group);
}

export function placeAct(what: Placing, start: boolean, crews: Extract<PlanningAct, { type: 'placeBuilding' }>['crews']): PlanningAct {
  return what.kind === 'building' ? { type: 'placeBuilding', building: what.building, spot: what.spot, start, crews: [...crews] } : { type: 'placeLineWork', work: what.work, place: what.place, start, crews: [...crews] };
}
/** The number a thing placed now would get. */
export const nextProject = (env: Game, m: Model): ProjectId => (planned(env, m).works?.nextIds.project ?? 0) as ProjectId;
/** The round from which a thing would be in use, by the preview of the simulation; undefined where there is none, or none yet. */
export function readyIf(env: Game, m: Model, act: PlanningAct): number | null | undefined {
  const more = command(env, act) as PlanningCommand;
  if (!answered(env, m, more)) return undefined;
  const f = forecast(env, m, more);
  if (!f) return undefined;
  const id = nextProject(env, m);
  return f.projects.find((p) => p.project === id)?.readyRound ?? null;
}
/** A thing put down at once, with the crew that has the shortest week on it. Who really builds it is asked next. */
export function trialOf(env: Game, m: Model, what: Placing): PlanningAct {
  const n = needsOf(env, m, whatOf(what));
  const crew = n.region === null ? undefined : crewsAt(env, m, n.region)[0];
  return placeAct(what, true, crew ? [{ group: crew.group, sex: crew.sex, shifts: Math.max(n.shifts, n.trained) as Fixed }] : []);
}
/** The line work in the hand. What the rules let through is laid in the preview of the simulation as well, and has the last word there. */
export function heldLine(env: Game, m: Model, work: LineWorkId, place: LinePlace | null): Extract<MapMode, { kind: 'line' }> {
  const ghost = lineGhost(env, m, work, place);
  if (place === null || ghost.reasons.length > 0) return ghost;
  const more = command(env, trialOf(env, m, { kind: 'line', work, place })) as PlanningCommand;
  if (!answered(env, m, more)) return ghost;
  const f = forecast(env, m, more);
  const id = nextProject(env, m);
  return f === null || f.projects.some((p) => p.project === id) ? ghost : { ...ghost, reasons: [{ kind: 'unknown' }] };
}

// --------------------------------------------------------------- taking down, kits

/** Whether a building or a siding can be taken down by this council, and if not, why. */
export function checkDemolish(env: Game, m: Model, t: Target | null): string | null {
  const w = planned(env, m);
  if (!t || (t.kind !== 'building' && t.kind !== 'track')) return 'Point at a building or a siding';
  const what: WorkWhat = t.kind === 'building' ? { kind: 'demolish', building: t.building } : { kind: 'lift', track: t.track };
  const region = regionOfWork(env, w, what);
  if (region === null) return 'There is nothing here to take down';
  const seat = w.regions[region]!.seat;
  if (seat !== env.seat) return placementLine(env, { kind: 'notYourRegion', seat });
  if (w.works!.projects.some((p) => (p.what.kind === 'demolish' && what.kind === 'demolish' && p.what.building === what.building) || (p.what.kind === 'lift' && what.kind === 'lift' && p.what.track === what.track))) return 'It is already being taken down';
  return null;
}
/** Buildings and sidings that this council could take down. */
export function standing(env: Game, m: Model): Target[] {
  const { works } = planned(env, m);
  return [...works!.buildings.map((b): Target => ({ kind: 'building', building: b.id })), ...works!.tracks.map((t): Target => ({ kind: 'track', track: t.id }))].filter((t) => checkDemolish(env, m, t) === null);
}
/** What a stretch can carry now. */
export const slotsOf = (env: Game, state: Game['state'], s: StretchId): Fixed => stretchSlots(mapOf(env).stretches[s]!, state.works!.stretches[s]!);
