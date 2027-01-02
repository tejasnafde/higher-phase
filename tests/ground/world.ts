// A made ground put into a real scenario, so that the rules of the game and not
// rules of the test say what can be built on it.
import type { MadeGround } from '../../src/ground';
import { checkBuilding, checkLineWork, terrainAt } from '../../src/shared/ground';
import type { BuildingId, BuildingTypeId, GroundId, SeatId, SiteId, TrackId } from '../../src/shared/ids';
import { openingState } from '../../src/shared/opening';
import type { Scenario } from '../../src/shared/scenario';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { BUILDING, LINE_WORK } from '../../src/shared/scenarios/grain-line-ids';
import type { WorldState } from '../../src/shared/state';
import type { BuildingSpot, BuildingTypeDef, PlotDef, TouchRule, TrackSpot, Turn } from '../../src/shared/works';

const own = grainLine.map!;
const first = own.buildingTypes.length;
/** Large works that a region is likely to want, each with a different thing to stand beside. */
export const WORKS = { water: first as BuildingTypeId, line: (first + 1) as BuildingTypeId, road: (first + 2) as BuildingTypeId, homes: (first + 3) as BuildingTypeId } as const;
const GROUND = 0 as GroundId;

const type = (id: BuildingTypeId, key: string, w: number, d: number, touches: TouchRule[]): BuildingTypeDef => ({
  ...own.buildingTypes[BUILDING.commonKitchen]!, id, key, name: key, size: { w, d }, siteKinds: [], terrain: ['open', 'field', 'common', 'yard'], touches, most: 0, seats: [], buildable: true,
});
const beside = (what: 'road' | 'line' | 'canal' | 'water', within: number): TouchRule => ({ what, type: null, within, length: 0 });

export interface World { scenario: Scenario; state: WorldState; seat: SeatId; made: MadeGround }
const opening = openingState(grainLine, 1, []);

export function worldOf(made: MadeGround): World {
  const { profile, ground, plots, stretches, places } = made;
  const wet = profile.water === 'canal' ? 'canal' : 'water';
  const scenario: Scenario = {
    ...grainLine,
    sites: places.map((p) => ({ ...grainLine.sites[0]!, id: p.site, key: p.key, name: p.name, kind: p.kind, region: ground.region, techniques: grainLine.techniques.map((x) => x.id) })),
    map: {
      ...own, grounds: [ground], plots, stretches, buildings: [], tracks: [],
      buildingTypes: [
        ...own.buildingTypes,
        type(WORKS.water, 'waterside works', 5, 4, [beside(wet, 3)]),
        // Where no train goes, the third works lies where a boat can.
        type(WORKS.line, 'works by the track', 6, 3, [beside(profile.rail ? 'line' : wet, profile.rail ? 2 : 3)]),
        type(WORKS.road, 'works by the road', 4, 4, [beside('road', 2)]),
        type(WORKS.homes, 'blocks of flats', 4, 3, [beside('road', 4)]),
      ],
    },
  };
  const state: WorldState = { ...opening, works: { ...opening.works!, buildings: [], tracks: [], projects: [], trains: [], stretches: stretches.map((s) => ({ id: s.id, tracks: s.tracks, loops: s.loops })) } };
  return { scenario, state, seat: state.regions[ground.region]!.seat, made };
}

/** The first place in the plots where the rules let a building stand, or null. */
export function placeIn(w: World, building: BuildingTypeId, plots: readonly PlotDef[] = w.made.plots): BuildingSpot | null {
  const { size } = w.scenario.map!.buildingTypes[building]!;
  for (const p of plots) for (const turn of [0, 1] as Turn[]) {
    const [bw, bd] = turn === 0 ? [size.w, size.d] : [size.d, size.w];
    for (let y = p.y; y + bd <= p.y + p.d; y += 1) for (let x = p.x; x + bw <= p.x + p.w; x += 1) {
      const spot: BuildingSpot = { ground: GROUND, x, y, turn };
      if (checkBuilding(w.scenario, w.state, w.seat, building, spot).length === 0) return spot;
    }
  }
  return null;
}
export function stand(w: World, building: BuildingTypeId, spot: BuildingSpot): void {
  w.state.works!.buildings.push({ id: w.state.works!.buildings.length as BuildingId, type: building, spot, site: 0 as SiteId, use: 0, builtRound: 0, idle: null });
}
/** Lays the first siding a railhead can stand beside, and says where the railhead goes. */
export function layRailhead(w: World): BuildingSpot | null {
  const { ground, plots } = w.made;
  const step = [[1, 0], [0, 1]] as const;
  for (const p of plots) for (const turn of [0, 1] as const) for (let y = p.y; y < p.y + p.d; y += 1) for (let x = p.x; x < p.x + p.w; x += 1) {
    const [dx, dy] = step[turn];
    const far = { x: x + dx * 6, y: y + dy * 6 };
    if (far.x >= p.x + p.w || far.y >= p.y + p.d) continue;
    const joins = [{ x, y }, far].some((e) => ([[1, 0], [0, 1], [-1, 0], [0, -1]] as const).some(([ox, oy]) => terrainAt(ground, e.x + ox, e.y + oy) === 'line'));
    if (!joins) continue;
    const spot: TrackSpot = { ground: GROUND, x, y, turn, length: 7 };
    if (checkLineWork(w.scenario, w.state, w.seat, LINE_WORK.siding, { kind: 'ground', spot }).length > 0) continue;
    w.state.works!.tracks.push({ id: w.state.works!.tracks.length as TrackId, work: LINE_WORK.siding, spot, builtRound: 0 });
    const head = placeIn(w, BUILDING.railhead, [p]);
    if (head) return head;
    w.state.works!.tracks.pop();
  }
  return null;
}
