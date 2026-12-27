// Every building act, worked and refused. A refusal must leave no trace.
import { describe, expect, it } from 'vitest';
import type { Act, RefusalReason } from '../../src/shared/commands';
import { fx } from '../../src/shared/fixed';
import type { SeatId } from '../../src/shared/ids';
import { PATH, SERVICE, STRETCH } from '../../src/shared/scenarios/grain-line-ids';
import { textOf } from '../../src/sim/codec';
import { BUILDING, CANTEEN, GOOD, Ground, GROUND, GROUP, LINE_WORK, none, SEAT, SITE } from './ground';

const H = SEAT.harbour;
const lane = { ground: GROUND.harbour, x: 2, y: 11, turn: 0 as const };
const men = (shifts: number) => ({ group: GROUP.settlement, sex: 'men' as const, shifts: fx(shifts) });

/** Refused for this reason, with nothing changed. */
function refuses(g: Ground, seat: SeatId, act: Act, reason: RefusalReason): void {
  const before = textOf(g.w);
  expect(g.act(seat, act), JSON.stringify(act)).toBe(reason);
  expect(textOf(g.w)).toBe(before);
}
/** A canteen that stands, with nobody on it. */
function standing(): Ground {
  const g = new Ground();
  g.give(SITE.harbourHomes, GOOD.masonry, 3);
  expect(g.canteen()).toBeNull();
  while (g.works.projects.length > 0) g.round();
  return g;
}

describe('placing', () => {
  it('marks out a building, begins it and puts its crews on it in one act', () => {
    const g = new Ground();
    expect(g.canteen()).toBeNull();
    expect(g.project(0)).toMatchObject({ what: { kind: 'building', type: BUILDING.canteen, spot: lane }, site: SITE.harbourHomes, seat: H, status: 'building', stage: 0 });
    expect(g.w.groups[GROUP.settlement]!.week.filter((l) => l.project === CANTEEN)).toEqual([{ sex: 'men', kind: 'assigned', site: SITE.harbourHomes, process: null, shifts: fx(5), project: CANTEEN }]);
    expect(g.w.minutes.at(-1)).toMatchObject({ seat: H, what: { kind: 'workBegun', site: SITE.harbourHomes, landOf: GROUP.settlement } });
    expect(g.c.ev.map((e) => e.type)).toEqual(expect.arrayContaining(['projectPlaced', 'constructionStarted']));
  });
  it('does the same with crews as placing and then assigning', () => {
    const [a, b] = [new Ground(), new Ground()];
    a.canteen();
    b.canteen(true, null);
    b.act(H, { type: 'assignCrews', project: CANTEEN, ...men(5) });
    expect(textOf(a.w)).toBe(textOf(b.w));
  });
  it('leaves a survey that draws nothing', () => {
    const g = new Ground();
    expect(g.canteen(false)).toBeNull();
    const had = g.w.actual.stock[SITE.millLand]!.find((q) => q.good === GOOD.masonry)!.amount;
    g.round();
    expect(g.project(0)).toMatchObject({ status: 'surveyed', delivered: [] });
    expect(g.w.actual.stock.flat().filter((q) => q.good === GOOD.masonry).reduce((n, q) => n + q.amount, 0)).toBeGreaterThanOrEqual(had);
  });
  it('refuses bad ground, other people\'s ground, and what does not exist', () => {
    const g = new Ground();
    const at = (spot: object, building = BUILDING.canteen, crews: never[] | ReturnType<typeof men>[] = []): Act => ({ type: 'placeBuilding', building, spot: { ...lane, ...spot }, start: true, crews } as Act);
    refuses(g, H, at({ x: 0 }), 'badGround');
    refuses(g, SEAT.plain, at({}), 'badGround');
    refuses(g, H, at({ ground: none }), 'unknownId');
    refuses(g, H, at({}, none), 'unknownId');
    refuses(g, H, at({ x: 2.5 }), 'badAmount');
    refuses(g, H, at({ turn: 7 }), 'badAmount');
    // The second crew cannot be found, so neither the first nor the building stays.
    refuses(g, H, at({}, BUILDING.canteen, [men(1), { ...men(1), group: none }]), 'unknownId');
    refuses(g, H, at({}, BUILDING.canteen, [{ ...men(1), group: GROUP.owners }]), 'notPossible');
    refuses(g, H, at({}, BUILDING.canteen, [men(900)]), 'badAmount');
    g.w.commonRules.startsSuspended = true;
    refuses(g, H, at({}), 'badGround');
  });
  it('lays sidings on the ground and loops on the line, and refuses what does not fit', () => {
    const g = new Ground();
    const siding = (length: number, x = 10): Act => ({ type: 'placeLineWork', work: LINE_WORK.siding, place: { kind: 'ground', spot: { ground: GROUND.plain, x, y: 10, turn: 0, length } }, start: true, crews: [] });
    refuses(g, SEAT.plain, siding(3), 'badGround');
    refuses(g, SEAT.plain, siding(1e9), 'badGround');
    refuses(g, SEAT.plain, siding(7.5), 'badAmount');
    expect(g.act(SEAT.plain, siding(7))).toBeNull();
    const loop = (stretch: number): Act => ({ type: 'placeLineWork', work: LINE_WORK.loop, place: { kind: 'stretch', stretch: stretch as never }, start: true, crews: [] });
    refuses(g, SEAT.plain, loop(STRETCH.ambalaSaharanpur), 'badGround');
    refuses(g, SEAT.junction, loop(99), 'unknownId');
    refuses(g, SEAT.junction, loop(STRETCH.dadriRewari), 'badGround');
    expect(g.act(SEAT.junction, loop(STRETCH.ambalaSaharanpur))).toBeNull();
    refuses(g, SEAT.junction, loop(STRETCH.ambalaSaharanpur), 'badGround');
    expect(g.project(1)).toMatchObject({ site: SITE.yard, what: { kind: 'line' } });
  });
});

describe('running a project', () => {
  it('starts, pauses and goes on', () => {
    const g = new Ground();
    g.canteen(false);
    refuses(g, SEAT.plain, { type: 'startProject', project: CANTEEN }, 'notYourSeat');
    refuses(g, H, { type: 'startProject', project: none }, 'unknownId');
    refuses(g, H, { type: 'pauseProject', project: CANTEEN }, 'notPossible');
    expect(g.act(H, { type: 'startProject', project: CANTEEN })).toBeNull();
    refuses(g, H, { type: 'startProject', project: CANTEEN }, 'notPossible');
    expect(g.act(H, { type: 'pauseProject', project: CANTEEN })).toBeNull();
    g.round();
    expect(g.project(0)).toMatchObject({ status: 'paused', delivered: [], done: 0 });
    // Its crews keep their line until somebody moves them.
    expect(g.w.groups[GROUP.settlement]!.week.some((l) => l.project === CANTEEN)).toBe(true);
    // Under a suspension what was begun may go on, and a survey may not begin.
    g.w.commonRules.startsSuspended = true;
    expect(g.act(H, { type: 'startProject', project: CANTEEN })).toBeNull();
    const h = new Ground();
    h.canteen(false);
    h.w.commonRules.startsSuspended = true;
    refuses(h, H, { type: 'startProject', project: CANTEEN }, 'startsSuspended');
  });
  it('gives a project up: goods go back, its crews go home', () => {
    const g = new Ground();
    g.give(SITE.harbourHomes, GOOD.masonry, 1);
    g.canteen(true, 2);
    g.round();
    const has = () => g.w.actual.stock[SITE.harbourHomes]!.find((q) => q.good === GOOD.masonry)?.amount ?? 0;
    const lying = g.project(0).delivered[0]!.amount;
    const before = has();
    refuses(g, SEAT.works, { type: 'cancelProject', project: CANTEEN }, 'notYourSeat');
    expect(g.act(H, { type: 'cancelProject', project: CANTEEN })).toBeNull();
    expect(has() - before).toBe(lying);
    expect(g.works.projects).toEqual([]);
    expect(g.w.groups.flatMap((x) => x.week).some((l) => l.project !== undefined)).toBe(false);
    expect(g.w.minutes.at(-1)?.what.kind).toBe('workGivenUp');
    refuses(g, H, { type: 'cancelProject', project: CANTEEN }, 'unknownId');
  });
  it('ranks projects and puts crews on them', () => {
    const g = new Ground();
    g.canteen(true, null);
    expect(g.act(H, { type: 'rankProject', project: CANTEEN, rank: 0 })).toBeNull();
    expect(g.project(0).rank).toBe(0);
    refuses(g, H, { type: 'rankProject', project: CANTEEN, rank: -1 }, 'badAmount');
    refuses(g, SEAT.plain, { type: 'rankProject', project: CANTEEN, rank: 2 }, 'notYourSeat');
    const before = g.w.groups[GROUP.settlement]!.weekPerCrew.men;
    expect(g.act(H, { type: 'assignCrews', project: CANTEEN, ...men(3) })).toBeNull();
    expect(g.w.groups[GROUP.settlement]!.weekPerCrew.men).toBe(before + 1000);
    // One line for each project and sex: the new one takes the place of the old.
    expect(g.act(H, { type: 'assignCrews', project: CANTEEN, ...men(0) })).toBeNull();
    expect(g.w.groups[GROUP.settlement]!.weekPerCrew.men).toBe(before);
    refuses(g, H, { type: 'assignCrews', project: CANTEEN, ...men(-1) }, 'badAmount');
    refuses(g, H, { type: 'assignCrews', project: CANTEEN, ...men(1), group: GROUP.owners }, 'notPossible');
    refuses(g, SEAT.plain, { type: 'assignCrews', project: CANTEEN, ...men(1) }, 'notYourSeat');
    refuses(g, H, { type: 'assignCrews', project: none, ...men(1) }, 'unknownId');
  });
  it('asks another delegation, once for each good, and only for what is needed', () => {
    const g = new Ground();
    g.canteen();
    const ask = (over: object): Act => ({ type: 'askForGoods', project: CANTEEN, from: SEAT.works, good: GOOD.masonry, amount: fx(1), ...over } as Act);
    expect(g.act(H, ask({}))).toBeNull();
    expect(g.act(H, ask({ amount: fx(2) }))).toBeNull();
    expect(g.project(0).asks).toEqual([{ seat: SEAT.works, good: GOOD.masonry, amount: fx(2), round: 0 }]);
    refuses(g, H, ask({ from: H }), 'notPossible');
    refuses(g, H, ask({ good: GOOD.steelwork }), 'notPossible');
    refuses(g, H, ask({ good: none }), 'unknownId');
    refuses(g, H, ask({ amount: 0 }), 'badAmount');
    refuses(g, SEAT.plain, ask({}), 'notYourSeat');
  });
});

describe('what stands', () => {
  it('is opened, shut and taken down', () => {
    const g = standing();
    const canteen = g.works.buildings.find((b) => b.type === BUILDING.canteen)!;
    const use = (n: number | null): Act => ({ type: 'setBuildingUse', building: canteen.id, use: n });
    refuses(g, H, use(0), 'notPossible');
    refuses(g, H, use(5), 'unknownId');
    refuses(g, SEAT.plain, use(null), 'notYourSeat');
    refuses(g, H, { type: 'setBuildingUse', building: none, use: null }, 'unknownId');
    expect(g.act(H, use(null))).toBeNull();
    expect(canteen.id === 2 && g.works.buildings.at(-1)).toMatchObject({ use: null, idle: 'shut' });
    expect(g.act(H, use(0))).toBeNull();
    const down: Act = { type: 'demolish', what: { kind: 'building', building: canteen.id } };
    refuses(g, SEAT.plain, down, 'notYourSeat');
    refuses(g, H, { type: 'demolish', what: { kind: 'building', building: none } }, 'unknownId');
    expect(g.act(H, down)).toBeNull();
    expect(g.works.buildings.at(-1)?.idle).toBe('comingDown');
    refuses(g, H, down, 'notPossible');
    refuses(g, H, use(null), 'notPossible');
    // Given up, it opens again.
    expect(g.act(H, { type: 'cancelProject', project: g.works.projects[0]!.id })).toBeNull();
    expect(g.works.buildings.at(-1)?.idle).toBeNull();
    g.w.commonRules.startsSuspended = true;
    refuses(g, H, down, 'startsSuspended');
  });
  it('lifts a siding, but not one that a railhead stands beside', () => {
    const g = new Ground();
    const lift = (track: number): Act => ({ type: 'demolish', what: { kind: 'track', track: track as never } });
    refuses(g, H, lift(9), 'unknownId');
    refuses(g, SEAT.plain, lift(0), 'notYourSeat');
    expect(g.act(H, lift(0))).toBeNull();
    refuses(g, H, lift(0), 'notPossible');
    g.works.tracks.push({ id: 2 as never, work: LINE_WORK.siding, spot: { ground: GROUND.plain, x: 10, y: 10, turn: 0, length: 7 }, builtRound: 0 });
    expect(g.act(SEAT.plain, { type: 'placeBuilding', building: BUILDING.railhead, spot: { ground: GROUND.plain, x: 10, y: 11, turn: 0 }, start: false, crews: [] })).toBeNull();
    refuses(g, SEAT.plain, lift(2), 'notPossible');
  });
  it('sends a train another way between the same ends, until it has left', () => {
    const g = new Ground();
    const by = (...route: number[]): Act => ({ type: 'setRoute', service: SERVICE.grainTrain, route: route as never });
    refuses(g, SEAT.junction, by(PATH.oldLine), 'notPossible');
    refuses(g, SEAT.junction, by(PATH.trunkSouth, PATH.oldLine), 'notPossible');
    refuses(g, SEAT.junction, by(PATH.singleLine, PATH.trunkNorth, PATH.trunkSouth), 'notPossible');
    refuses(g, SEAT.junction, by(), 'notPossible');
    refuses(g, SEAT.junction, by(77), 'unknownId');
    refuses(g, SEAT.junction, { type: 'setRoute', service: none, route: [PATH.oldLine] }, 'unknownId');
    refuses(g, SEAT.plain, by(PATH.oldLine, PATH.trunkSouth), 'notYourSeat');
    refuses(g, SEAT.works, { type: 'setRoute', service: SERVICE.migrantsTrain, route: [PATH.trunkNorth, PATH.singleLine] }, 'notYourSeat');
    expect(g.act(SEAT.junction, by(PATH.oldLine, PATH.trunkSouth))).toBeNull();
    expect(g.w.services[SERVICE.grainTrain]!.route).toEqual([PATH.oldLine, PATH.trunkSouth]);
    expect(g.act(SEAT.junction, by(PATH.singleLine, PATH.trunkNorth, PATH.trunkSouth))).toBeNull();
    expect('route' in g.w.services[SERVICE.grainTrain]!).toBe(false);
    g.works.trains[0]!.status = 'running';
    refuses(g, SEAT.junction, by(PATH.oldLine, PATH.trunkSouth), 'trainGone');
    refuses(g, SEAT.junction, { type: 'setService', service: SERVICE.grainTrain, runs: true, window: 1, priority: true }, 'trainGone');
  });
});

it('refuses every building act during a Congress and in a world without a map', async () => {
  const { corridor } = await import('../../src/shared/scenarios/corridor');
  const act: Act = { type: 'startProject', project: CANTEEN };
  const g = new Ground();
  g.w.clock.phase = 'congress';
  refuses(g, H, act, 'wrongPhase');
  const flat = new Ground(corridor);
  refuses(flat, H, act, 'notPossible');
});
