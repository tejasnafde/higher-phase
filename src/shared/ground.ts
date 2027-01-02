// Questions about the ground that the sim, the map and the ui must all answer
// alike: which cells a building covers, what stands there, whether something
// may be placed. Pure, whole numbers, fixed order. The sim refuses a command
// for the same reasons the ghost on the map shows.
import { add, FIXED_ZERO, fx, maxFixed, minFixed, mul, sub, type Fixed } from './fixed';
import type { BuildingId, BuildingTypeId, GroundId, LineWorkId, PathId, ProjectId, SeatId, SiteId, StretchId, TrackId } from './ids';
import type { MapPoint, Scenario } from './scenario';
import type { WorldState } from './state';
import {
  TERRAIN, type BuildingSpot, type BuildingTypeDef, type Cell, type GroundDef, type LinePlace, type PlacementReason, type PlotDef,
  type StretchDef, type StretchState, type Terrain, type TouchRule, type TrackSpot, type Turn, type WorksState,
} from './works';

const STEP: readonly Cell[] = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: -1, y: 0 }, { x: 0, y: -1 }];

/** What stands on a cell, or is being built there. */
export type Occupant =
  | { kind: 'building'; building: BuildingId }
  | { kind: 'track'; track: TrackId }
  | { kind: 'project'; project: ProjectId };

/** The ground of a cell, or null off the edge. */
export function terrainAt(ground: GroundDef, x: number, y: number): Terrain | null {
  const letter = ground.rows[y]?.[x];
  return letter === undefined ? null : TERRAIN[letter] ?? null;
}

/** Cells a building covers, row by row from the north-west. */
export function buildingCells(type: Pick<BuildingTypeDef, 'size'>, spot: BuildingSpot): Cell[] {
  const [w, d] = spot.turn % 2 === 0 ? [type.size.w, type.size.d] : [type.size.d, type.size.w];
  return Array.from({ length: w * d }, (_, i) => ({ x: spot.x + (i % w), y: spot.y + Math.floor(i / w) }));
}

/** Cells a siding covers, from its first. */
export function trackCells(spot: TrackSpot): Cell[] {
  const step = STEP[spot.turn] as Cell;
  return Array.from({ length: spot.length }, (_, i) => ({ x: spot.x + step.x * i, y: spot.y + step.y * i }));
}

/** The plot a cell lies in, or null. */
export function plotAt(scenario: Scenario, ground: GroundId, x: number, y: number): PlotDef | null {
  return scenario.map?.plots.find((p) => p.ground === ground && x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.d) ?? null;
}

/** The middle of a cell in the frame of RegionDef.at, where y runs north. */
export function cellCentre(ground: GroundDef, x: number, y: number): MapPoint {
  return { x: ground.at.x + x * ground.cell + ground.cell / 2, y: ground.at.y - y * ground.cell - ground.cell / 2 };
}

/** What covers each cell of a ground: one entry for each cell, row by row; null where it is free. */
export function occupantsOf(scenario: Scenario, works: WorksState, ground: GroundId): (Occupant | null)[] {
  const def = scenario.map?.grounds[ground];
  if (!def) return [];
  const width = def.rows[0]?.length ?? 0;
  const out = new Array<Occupant | null>(width * def.rows.length).fill(null);
  const put = (cells: readonly Cell[], who: Occupant): void => {
    for (const c of cells) if (terrainAt(def, c.x, c.y) !== null) out[c.y * width + c.x] = who;
  };
  const type = (id: BuildingTypeId) => scenario.map?.buildingTypes[id];
  for (const b of works.buildings) {
    const t = type(b.type);
    if (t && b.spot.ground === ground) put(buildingCells(t, b.spot), { kind: 'building', building: b.id });
  }
  for (const t of works.tracks) if (t.spot.ground === ground) put(trackCells(t.spot), { kind: 'track', track: t.id });
  for (const p of works.projects) {
    if (p.what.kind === 'building' && p.what.spot.ground === ground) {
      const t = type(p.what.type);
      if (t) put(buildingCells(t, p.what.spot), { kind: 'project', project: p.id });
    } else if (p.what.kind === 'line' && p.what.place.kind === 'ground' && p.what.place.spot.ground === ground) {
      put(trackCells(p.what.place.spot), { kind: 'project', project: p.id });
    }
  }
  return out;
}

const apart = (a: Cell, b: Cell): number => Math.abs(a.x - b.x) + Math.abs(a.y - b.y);
const near = (cells: readonly Cell[], others: readonly Cell[], within: number): boolean => cells.some((a) => others.some((b) => apart(a, b) <= within));

/** Whether some cells stand near enough to what a rule asks for. */
function touches(scenario: Scenario, works: WorksState, ground: GroundDef, cells: readonly Cell[], rule: TouchRule): boolean {
  switch (rule.what) {
    case 'road': case 'line': case 'canal': case 'water':
      return cells.some((c) => {
        for (let y = c.y - rule.within; y <= c.y + rule.within; y += 1) {
          for (let x = c.x - rule.within; x <= c.x + rule.within; x += 1) {
            if (apart(c, { x, y }) <= rule.within && terrainAt(ground, x, y) === rule.what) return true;
          }
        }
        return false;
      });
    case 'track':
      return works.tracks.some((t) => t.spot.ground === ground.id && t.spot.length >= rule.length && near(cells, trackCells(t.spot), rule.within));
    case 'building':
      return works.buildings.some((b) => {
        const type = scenario.map?.buildingTypes[b.type];
        return type !== undefined && b.type === rule.type && b.spot.ground === ground.id && near(cells, buildingCells(type, b.spot), rule.within);
      });
  }
}

/** Whether something that stands or is being built needs this siding beside it, and has no other. */
export function needsTrack(scenario: Scenario, works: WorksState, track: TrackId): boolean {
  const without = { ...works, tracks: works.tracks.filter((t) => t.id !== track) };
  const held = [...works.buildings, ...works.projects.flatMap((p) => (p.what.kind === 'building' ? [p.what] : []))];
  return held.some((b) => {
    const type = scenario.map?.buildingTypes[b.type];
    const ground = scenario.map?.grounds[b.spot.ground];
    if (!type || !ground) return false;
    const cells = buildingCells(type, b.spot);
    return type.touches.some((rule) => rule.what === 'track' && touches(scenario, works, ground, cells, rule) && !touches(scenario, without, ground, cells, rule));
  });
}

/** The reasons that hold for any cells: the edge, the ground under them, and what stands there. */
function groundReasons(scenario: Scenario, works: WorksState, ground: GroundDef, cells: readonly Cell[], allowed: readonly Terrain[], taken = occupantsOf(scenario, works, ground.id)): PlacementReason[] {
  const out: PlacementReason[] = [];
  const off = cells.filter((c) => terrainAt(ground, c.x, c.y) === null);
  if (off.length > 0) out.push({ kind: 'offTheGround', cells: off });
  const on = cells.filter((c) => !off.includes(c));
  const wrong = on.filter((c) => !allowed.includes(terrainAt(ground, c.x, c.y) as Terrain));
  if (wrong.length > 0) out.push({ kind: 'wrongGround', cells: wrong });
  const width = ground.rows[0]?.length ?? 0;
  const full = on.filter((c) => taken[c.y * width + c.x] !== null);
  if (full.length > 0) out.push({ kind: 'occupied', cells: full });
  return out;
}

/** The one plot all cells lie in, or null. */
function onePlot(scenario: Scenario, ground: GroundId, cells: readonly Cell[]): PlotDef | null {
  const first = cells[0] ? plotAt(scenario, ground, cells[0].x, cells[0].y) : null;
  return first && cells.every((c) => plotAt(scenario, ground, c.x, c.y) === first) ? first : null;
}

/** Whether a building belongs on the site of a plot. One that waits for a machine needs a site that can take the machine, or it would never be finished. */
function suits(scenario: Scenario, type: BuildingTypeDef, plot: PlotDef): boolean {
  const site = scenario.sites[plot.site];
  return site !== undefined && (type.siteKinds.length === 0 || type.siteKinds.includes(site.kind)) && (type.kit === null || type.technique === null || site.techniques.includes(type.technique));
}

/** The delegation that leads the region of a site, when it is not this one. */
function otherSeat(scenario: Scenario, state: WorldState, seat: SeatId, site: SiteId): PlacementReason[] {
  const region = scenario.sites[site]?.region;
  const leader = region === undefined ? undefined : state.regions[region]?.seat;
  return leader === undefined || leader === seat ? [] : [{ kind: 'notYourRegion', seat: leader }];
}

/** Why a delegation cannot place a building here: every reason, in a fixed order; an empty list means it can. `taken` is what occupantsOf says, for one who asks about many spots. */
export function checkBuilding(scenario: Scenario, state: WorldState, seat: SeatId, building: BuildingTypeId, spot: BuildingSpot, taken?: (Occupant | null)[]): PlacementReason[] {
  const { works } = state;
  const type = scenario.map?.buildingTypes[building];
  const ground = scenario.map?.grounds[spot.ground];
  if (!works || !type || !ground || !type.buildable) return [{ kind: 'unknown' }];
  const cells = buildingCells(type, spot);
  const out = groundReasons(scenario, works, ground, cells, type.terrain, taken);
  const leader = state.regions[ground.region]?.seat;
  if (leader !== undefined && leader !== seat) out.push({ kind: 'notYourRegion', seat: leader });
  if (type.seats.length > 0 && !type.seats.includes(seat)) out.push({ kind: 'notYourWork' });
  const plot = onePlot(scenario, ground.id, cells);
  if (!plot) out.push({ kind: 'outsidePlot' });
  else {
    if (!suits(scenario, type, plot)) out.push({ kind: 'wrongSite', site: plot.site });
    const there = works.buildings.filter((b) => b.type === building && b.site === plot.site).length
      + works.projects.filter((p) => p.what.kind === 'building' && p.what.type === building && p.site === plot.site).length;
    if (type.most > 0 && there >= type.most) out.push({ kind: 'tooMany' });
  }
  for (const rule of type.touches) if (!touches(scenario, works, ground, cells, rule)) out.push({ kind: 'notTouching', rule });
  if (state.commonRules.startsSuspended) out.push({ kind: 'startsSuspended' });
  return out;
}

/** Whether a siding meets the line at one of its ends. */
const joined = (ground: GroundDef, cells: readonly Cell[]): boolean => [cells[0] as Cell, cells[cells.length - 1] as Cell]
  .some((e) => STEP.some((s) => terrainAt(ground, e.x + s.x, e.y + s.y) === 'line'));

/** Whether a building could stand somewhere on a ground if nothing else did: its kind of plot is there, and what it must stand beside is there or can be built. */
export function couldStand(scenario: Scenario, building: BuildingTypeId, ground: GroundId): boolean {
  const { map } = scenario;
  const type = map?.buildingTypes[building];
  const def = map?.grounds[ground];
  if (!map || !type?.buildable || !def) return false;
  const nothing = { buildings: [], tracks: [], projects: [] } as unknown as WorksState;
  const fits = (cells: readonly Cell[], allowed: readonly Terrain[]): PlotDef | null => (cells.every((c) => allowed.includes(terrainAt(def, c.x, c.y) as Terrain)) ? onePlot(scenario, ground, cells) : null);
  const plots = map.plots.filter((p) => p.ground === ground);
  const places = <T>(make: (x: number, y: number, turn: 0 | 1) => T): T[] => plots.flatMap((p) => Array.from({ length: p.w * p.d }, (_, i) => [0, 1].map((t) => make(p.x + (i % p.w), p.y + Math.floor(i / p.w), t as 0 | 1))).flat());
  const sidings = (least: number): Cell[][] => map.lineWorks.filter((w) => w.kind === 'siding').flatMap((w) => places((x, y, turn) => trackCells({ ground, x, y, turn, length: Math.max(w.minCells, least) }))
    .filter((cells) => fits(cells, w.terrain) && joined(def, cells)));
  const beside = type.touches.map((rule) => ({ rule, tracks: rule.what === 'track' ? sidings(rule.length) : [] }));
  return places((x, y, turn) => buildingCells(type, { ground, x, y, turn })).some((cells) => {
    const plot = fits(cells, type.terrain);
    if (!plot || !suits(scenario, type, plot)) return false;
    return beside.every(({ rule, tracks }) => (rule.what === 'track' ? tracks.some((t) => near(cells, t, rule.within) && !near(cells, t, 0))
      : rule.what === 'building' ? rule.type !== null && couldStand(scenario, rule.type as BuildingTypeId, ground) : touches(scenario, nothing, def, cells, rule)));
  });
}
/** Whether a siding on a ground could ever serve: it loads by itself, or something that could stand there needs one beside it. */
export const sidingServes = (scenario: Scenario, ground: GroundId): boolean => (scenario.map?.lineWorks ?? []).some((w) => w.kind === 'siding' && w.loading > 0)
  || (scenario.map?.buildingTypes ?? []).some((t) => t.touches.some((r) => r.what === 'track') && couldStand(scenario, t.id, ground));

/** Why a delegation cannot do a line work here, in a fixed order; an empty list means it can. */
export function checkLineWork(scenario: Scenario, state: WorldState, seat: SeatId, work: LineWorkId, place: LinePlace): PlacementReason[] {
  const { works } = state;
  const def = scenario.map?.lineWorks[work];
  if (!works || !def || (def.kind === 'siding') !== (place.kind === 'ground')) return [{ kind: 'unknown' }];
  const out: PlacementReason[] = [];
  if (place.kind === 'ground') {
    const { spot } = place;
    const ground = scenario.map?.grounds[spot.ground];
    if (!ground) return [{ kind: 'unknown' }];
    // Bounded before any list is made of it: a length may come from a peer.
    if (!(spot.length >= def.minCells && spot.length <= def.maxCells)) return [{ kind: 'wrongLength', least: def.minCells, most: def.maxCells }];
    const cells = trackCells(spot);
    out.push(...groundReasons(scenario, works, ground, cells, def.terrain));
    const leader = state.regions[ground.region]?.seat;
    if (leader !== undefined && leader !== seat) out.push({ kind: 'notYourRegion', seat: leader });
    if (!onePlot(scenario, ground.id, cells)) out.push({ kind: 'outsidePlot' });
    if (!joined(ground, cells)) out.push({ kind: 'notJoined' });
  } else {
    const stretch = scenario.map?.stretches[place.stretch];
    const now = works.stretches[place.stretch];
    if (!stretch || !now) return [{ kind: 'unknown' }];
    out.push(...otherSeat(scenario, state, seat, stretch.site));
    // Damage is repaired whatever else is being built there.
    const same = (id: LineWorkId) => (scenario.map?.lineWorks[id]?.kind === 'repair') === (def.kind === 'repair');
    const busy = works.projects.some((p) => p.what.kind === 'line' && p.what.place.kind === 'stretch' && p.what.place.stretch === place.stretch && same(p.what.work));
    if (def.kind === 'repair') {
      if (!now.damage) return [{ kind: 'unknown' }];
      if (busy) out.push({ kind: 'tooMany' });
      return out;
    }
    if (busy || now.tracks === 2 || (def.kind === 'loop' && now.loops >= stretch.mostLoops)) out.push({ kind: 'tooMany' });
  }
  if (state.commonRules.startsSuspended) out.push({ kind: 'startsSuspended' });
  return out;
}

/** Every spot on a ground where a delegation could place a building, row by row; a square one is listed unturned. */
export function validSpots(scenario: Scenario, state: WorldState, seat: SeatId, building: BuildingTypeId, ground: GroundId): BuildingSpot[] {
  const def = scenario.map?.grounds[ground];
  const type = scenario.map?.buildingTypes[building];
  if (!def || !type) return [];
  const turns: Turn[] = type.size.w === type.size.d ? [0] : [0, 1];
  const taken = state.works && occupantsOf(scenario, state.works, ground);
  const out: BuildingSpot[] = [];
  for (let y = 0; y < def.rows.length; y += 1) {
    for (let x = 0; x < (def.rows[0]?.length ?? 0); x += 1) {
      // Most cells fail on the ground alone, so that is looked at first.
      if (!type.terrain.includes(terrainAt(def, x, y) as Terrain)) continue;
      for (const turn of turns) {
        const spot: BuildingSpot = { ground, x, y, turn };
        if (checkBuilding(scenario, state, seat, building, spot, taken).length === 0) out.push(spot);
      }
    }
  }
  return out;
}

/** Freight slots a round that a stretch can carry. */
export function stretchSlots(def: StretchDef, now: Pick<StretchState, 'tracks' | 'loops' | 'damage'>): Fixed {
  const whole = now.tracks === 2 ? def.slots.double : add(def.slots.single, mul(def.slots.perLoop, fx(now.loops)));
  return maxFixed(FIXED_ZERO, sub(whole, now.damage ?? FIXED_ZERO));
}

/** The stretch that sets what a path can carry, the lowest id among equals, or null for a path without stretches. */
export function tightestStretch(scenario: Scenario, stretches: readonly StretchState[], path: PathId): { stretch: StretchId; slots: Fixed } | null {
  let best: { stretch: StretchId; slots: Fixed } | null = null;
  for (const def of scenario.map?.stretches ?? []) {
    const now = stretches[def.id];
    if (def.path !== path || !now) continue;
    const slots = stretchSlots(def, now);
    if (best === null || slots < best.slots) best = { stretch: def.id, slots };
  }
  return best;
}

/** Wagon loads a district can load or unload in a round, its sidings and open buildings included. */
export function loadingOf(scenario: Scenario, works: WorksState, ground: GroundId): Fixed {
  let slots = scenario.map?.grounds[ground]?.loading ?? FIXED_ZERO;
  for (const t of works.tracks) if (t.spot.ground === ground) slots = add(slots, scenario.map?.lineWorks[t.work]?.loading ?? FIXED_ZERO);
  for (const b of works.buildings) {
    if (b.spot.ground !== ground || b.use === null || b.idle === 'comingDown') continue;
    for (const e of scenario.map?.buildingTypes[b.type]?.uses[b.use]?.effects ?? []) if (e.kind === 'loading') slots = add(slots, e.slots);
  }
  return slots;
}

/** What a journey can carry past its narrowest place. */
export const narrowest = (slots: readonly Fixed[]): Fixed => slots.reduce(minFixed, slots[0] ?? FIXED_ZERO);

/** Everything built when a scenario opens, or undefined when it has no map. */
export function openingWorks(scenario: Scenario): WorksState | undefined {
  const { map } = scenario;
  if (!map) return undefined;
  const siteOf = (ground: GroundId, x: number, y: number): SiteId => {
    const plot = plotAt(scenario, ground, x, y);
    if (!plot) throw new RangeError(`nothing at ${x}, ${y} belongs to a plot`);
    return plot.site;
  };
  return {
    nextIds: { project: 0, building: map.buildings.length, track: map.tracks.length },
    projects: [],
    buildings: map.buildings.map((b, i) => ({
      id: i as BuildingId, type: b.type, spot: b.spot, site: siteOf(b.spot.ground, b.spot.x, b.spot.y), use: 0, builtRound: 0, idle: null,
    })),
    tracks: map.tracks.map((t, i) => ({ id: i as TrackId, work: t.work, spot: t.spot, builtRound: 0 })),
    stretches: map.stretches.map((s) => ({ id: s.id, tracks: s.tracks, loops: s.loops })),
    // The sim sends the first trains out when it opens the first round.
    trains: [],
    stalls: [],
  };
}
