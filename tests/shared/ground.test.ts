import { describe, expect, it } from 'vitest';
import { fx } from '../../src/shared/fixed';
import {
  buildingCells, cellCentre, checkBuilding, checkLineWork, loadingOf, occupantsOf, plotAt, stretchSlots, terrainAt, tightestStretch, trackCells, validSpots,
} from '../../src/shared/ground';
import type { ProjectId, SeatId, TrackId } from '../../src/shared/ids';
import { openingState } from '../../src/shared/opening';
import { corridor } from '../../src/shared/scenarios/corridor';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { BUILDING, GROUND, LINE_WORK, PATH, PLOT, SEAT, SITE, STRETCH } from '../../src/shared/scenarios/grain-line-ids';
import type { WorldState } from '../../src/shared/state';
import type { BuildingSpot, LinePlace, PlacementReason, ProjectState, TrackSpot, WorkWhat } from '../../src/shared/works';

const map = grainLine.map!;
const open = (): WorldState => openingState(grainLine, 1, []);
const kinds = (rs: PlacementReason[]) => rs.map((r) => r.kind);
const spot = (x: number, y: number, turn: 0 | 1 | 2 | 3 = 0, ground = GROUND.plain): BuildingSpot => ({ ground, x, y, turn });
const siding: TrackSpot = { ground: GROUND.plain, x: 10, y: 10, turn: 0, length: 7 };
const onGround = (s: TrackSpot): LinePlace => ({ kind: 'ground', spot: s });
const project = (state: WorldState, what: WorkWhat): ProjectState => ({
  id: state.works!.projects.length as ProjectId, what, site: SITE.mandi, seat: SEAT.plain, placedRound: 0, status: 'surveyed', stage: 0, done: fx(0),
  delivered: [], used: [], kit: null, shiftsLast: fx(0), rank: 0, stalled: null, readyRound: null, asks: [],
});
/** The Plain with its siding laid. */
function withSiding(): WorldState {
  const state = open();
  state.works!.tracks.push({ id: 2 as TrackId, work: LINE_WORK.siding, spot: siding, builtRound: 1 });
  return state;
}

describe('cells', () => {
  it('turns a building and runs a track the way it is laid', () => {
    const railhead = map.buildingTypes[BUILDING.railhead]!;
    expect(buildingCells(railhead, spot(3, 5))).toHaveLength(8);
    expect(buildingCells(railhead, spot(3, 5)).at(-1)).toEqual({ x: 6, y: 6 });
    expect(buildingCells(railhead, spot(3, 5, 1)).at(-1)).toEqual({ x: 4, y: 8 });
    expect(trackCells({ ...siding, turn: 3, length: 3 })).toEqual([{ x: 10, y: 10 }, { x: 10, y: 9 }, { x: 10, y: 8 }]);
  });

  it('reads the ground from the north, and puts cells on the map where y runs north', () => {
    const plain = map.grounds[GROUND.plain]!;
    expect([terrainAt(plain, 0, 2), terrainAt(plain, 0, 9), terrainAt(plain, 32, 0), terrainAt(plain, 0, -1)]).toEqual(['canal', 'line', null, null]);
    expect(cellCentre(plain, 0, 0)).toEqual({ x: plain.at.x + 50, y: plain.at.y - 50 });
    expect(plotAt(grainLine, GROUND.plain, 10, 10)?.id).toBe(PLOT.mandiYard);
    expect(plotAt(grainLine, GROUND.plain, 0, 0)).toBeNull();
  });
});

describe('placing a building', () => {
  it('needs the siding first: a railhead stands beside a track that holds a train', () => {
    expect(kinds(checkBuilding(grainLine, open(), SEAT.plain, BUILDING.railhead, spot(10, 11)))).toEqual(['notTouching']);
    expect(checkBuilding(grainLine, withSiding(), SEAT.plain, BUILDING.railhead, spot(10, 11))).toEqual([]);
  });

  it('gives every reason, in the same order, with the cells at fault', () => {
    const state = open();
    state.commonRules.startsSuspended = true;
    const reasons = checkBuilding(grainLine, state, SEAT.harbour, BUILDING.railhead, spot(17, 12));
    expect(kinds(reasons)).toEqual(['wrongGround', 'occupied', 'notYourRegion', 'outsidePlot', 'notTouching', 'startsSuspended']);
    expect(reasons[1]).toEqual({ kind: 'occupied', cells: [{ x: 18, y: 12 }, { x: 19, y: 12 }, { x: 20, y: 12 }] });
    expect(kinds(checkBuilding(grainLine, state, SEAT.plain, BUILDING.openPlinth, spot(10, 11)))).toEqual(['unknown']);
    expect(kinds(checkBuilding(grainLine, open(), SEAT.plain, BUILDING.creche, spot(30, 19)))).toContain('wrongGround');
    expect(kinds(checkBuilding(grainLine, open(), SEAT.plain, BUILDING.creche, spot(32, 19)))[0]).toBe('offTheGround');
  });

  it('counts what is being built as standing there', () => {
    const state = withSiding();
    state.works!.projects.push(project(state, { kind: 'building', type: BUILDING.railhead, spot: spot(10, 11) }));
    expect(kinds(checkBuilding(grainLine, state, SEAT.plain, BUILDING.railhead, spot(11, 11)))).toEqual(['occupied', 'tooMany']);
    expect(occupantsOf(grainLine, state.works!, GROUND.plain).filter((o) => o?.kind === 'project')).toHaveLength(8);
  });

  it('lists the same spots every time, and each of them holds', () => {
    const state = open();
    const spots = validSpots(grainLine, state, SEAT.harbour, BUILDING.commonKitchen, GROUND.harbour);
    expect(spots.length).toBeGreaterThan(3);
    expect(validSpots(grainLine, state, SEAT.harbour, BUILDING.commonKitchen, GROUND.harbour)).toEqual(spots);
    expect(spots.every((s) => checkBuilding(grainLine, state, SEAT.harbour, BUILDING.commonKitchen, s).length === 0)).toBe(true);
    // The kitchen can stand on the mill land, among the lanes or by the dock lines, and that decides whom it serves.
    expect(new Set(spots.map((s) => plotAt(grainLine, s.ground, s.x, s.y)?.id))).toEqual(new Set([PLOT.millLand, PLOT.laneGround, PLOT.dockersGround]));
  });
});

describe('work on the line', () => {
  it('lays a siding that meets the line and holds a train', () => {
    const check = (s: Partial<TrackSpot>) => kinds(checkLineWork(grainLine, open(), SEAT.plain, LINE_WORK.siding, onGround({ ...siding, ...s })));
    expect(check({})).toEqual([]);
    expect(check({ length: 6 })).toEqual(['wrongLength']);
    expect(check({ length: Number.MAX_SAFE_INTEGER })).toEqual(['wrongLength']);
    expect(check({ y: 11 })).toEqual(['notJoined']);
    expect(check({ x: 4 })).toEqual(['outsidePlot']);
  });

  it('puts a loop on one stretch, by the delegation that leads its site', () => {
    const loop = (seat: SeatId, stretch: number, state = open()) => kinds(checkLineWork(grainLine, state, seat, LINE_WORK.loop, { kind: 'stretch', stretch: stretch as never }));
    expect(loop(SEAT.junction, STRETCH.ambalaSaharanpur)).toEqual([]);
    expect(loop(SEAT.plain, STRETCH.ambalaSaharanpur)).toEqual(['notYourRegion']);
    expect(loop(SEAT.junction, STRETCH.dadriRewari)).toEqual(['tooMany']);
    const state = open();
    state.works!.projects.push(project(state, { kind: 'line', work: LINE_WORK.loop, place: { kind: 'stretch', stretch: STRETCH.ambalaSaharanpur } }));
    expect(loop(SEAT.junction, STRETCH.ambalaSaharanpur, state)).toEqual(['tooMany']);
    expect(kinds(checkLineWork(grainLine, open(), SEAT.junction, LINE_WORK.loop, onGround(siding)))).toEqual(['unknown']);
  });

  it('gives a path what its tightest stretch can carry, so a loop elsewhere gains nothing', () => {
    const { stretches } = open().works!;
    const slots = () => tightestStretch(grainLine, stretches, PATH.singleLine);
    expect(slots()).toEqual({ stretch: STRETCH.ambalaSaharanpur, slots: fx(3) });
    stretches[STRETCH.khurjaDadri]!.loops = 1;
    expect(slots()?.slots).toBe(fx(3));
    stretches[STRETCH.ambalaSaharanpur]!.loops = 1;
    expect(slots()).toEqual({ stretch: STRETCH.ludhianaAmbala, slots: fx(4) });
    expect(stretchSlots(map.stretches[STRETCH.ludhianaAmbala]!, { tracks: 2, loops: 0 })).toBe(fx(8));
  });

  it('counts sidings into what a district can load', () => {
    expect(loadingOf(grainLine, open().works!, GROUND.plain)).toBe(fx(2));
    // A siding of the grain line loads nothing by itself; one that did would count.
    const loads = structuredClone(grainLine);
    loads.map!.lineWorks[LINE_WORK.siding]!.loading = fx(1);
    expect(loadingOf(grainLine, withSiding().works!, GROUND.plain)).toBe(fx(2));
    expect(loadingOf(loads, withSiding().works!, GROUND.plain)).toBe(fx(3));
    expect(loadingOf(grainLine, open().works!, GROUND.harbour)).toBe(fx(4));
  });
});

it('leaves a scenario without a map as it was: no works, and nothing can be placed', () => {
  const state = openingState(corridor, 1, []);
  expect('works' in state).toBe(false);
  expect(kinds(checkBuilding(corridor, state, 0 as SeatId, BUILDING.creche, spot(0, 0)))).toEqual(['unknown']);
});
