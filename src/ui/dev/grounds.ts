// Edited copies of the opening of the grain line: what the map has to show.
import { fx } from '../../shared/fixed';
import type { BuildingId, OrderId, ProjectId, SeatId, ServiceId, StretchId, TrackId } from '../../shared/ids';
import { openingState, weekPerCrew } from '../../shared/opening';
import { grainLine } from '../../shared/scenarios/grain-line';
import { BUILDING, GOOD, GROUND, GROUP, LINE_WORK, ORDER, PATH, SEAT, SERVICE, SITE, STOCK, STRETCH } from '../../shared/scenarios/grain-line-ids';
import type { WorldState } from '../../shared/state';
import type { ProjectState, TrainState, WorkWhat } from '../../shared/works';
import type { Condition } from './conditions';
import { refresh } from './fake';

const made = (change: (s: WorldState) => void = () => {}): Condition['make'] => (seat: SeatId) => {
  const state = openingState(grainLine, 1, [seat]);
  // The scenario opens at the harvest with no wheat noted in the fields. Here it stands there.
  if (state.reported.stock[SITE.fields]!.length === 0) for (const all of [state.reported.stock, state.actual.stock]) all[SITE.fields] = [{ good: GOOD.crop, amount: fx(2) }];
  change(state);
  // After the harvest the mandi is full and the fields are bare until the sowing.
  if (state.clock.round > 0) { state.reported.stock[SITE.fields] = []; const q = state.reported.stock[SITE.mandi]!.find((x) => x.good === GOOD.grain)!; q.amount = fx(14); state.reported.stock[SITE.docks]!.find((x) => x.good === GOOD.grain)!.amount = fx(5); }
  refresh(state, grainLine);
  return { scenario: grainLine, state };
};
const dispatch = (s: WorldState, round: number, progress = 210): void => { s.clock = { ...s.clock, round, stage: round + 1, phase: 'dispatch', progress }; };
function project(s: WorldState, what: WorkWhat, site: number, seat: SeatId, more: Partial<ProjectState> = {}): ProjectState {
  const p: ProjectState = {
    id: s.works!.nextIds.project++ as ProjectId, what, site: site as ProjectState['site'], seat, placedRound: 0, status: 'building', stage: 0, done: fx(0), delivered: [], used: [], kit: null,
    shiftsLast: fx(0), rank: 0, stalled: null, readyRound: null, asks: [], ...more,
  };
  s.works!.projects.push(p);
  return p;
}
function crew(s: WorldState, group: number, sex: 'women' | 'men', p: ProjectState, shifts: number): void {
  const g = s.groups[group]!;
  g.week.push({ sex, kind: 'assigned', site: p.site, process: null, shifts: fx(shifts), project: p.id });
  g.weekPerCrew = weekPerCrew(g.week, grainLine.groups[group]!.crews);
}
const siding = (s: WorldState): void => { s.works!.tracks.push({ id: s.works!.nextIds.track++ as TrackId, work: LINE_WORK.siding, spot: { ground: GROUND.plain, x: 10, y: 10, turn: 0, length: 7 }, builtRound: 1 }); };
const train = (service: ServiceId, more: Partial<TrainState>): TrainState => ({ service, status: 'running', leavesAt: 60, arrivesAt: 300, path: PATH.singleLine, stretch: STRETCH.ludhianaAmbala, along: fx(0.5), behind: null, loads: [], seats: fx(0), ...more });
const steel = (s: WorldState, amount: number): void => { for (const all of [s.reported.stock, s.actual.stock]) for (const q of all[SITE.mandi]!) if (q.good === GOOD.steelwork) q.amount = fx(amount); };

function stalled(s: WorldState): void {
  dispatch(s, 2);
  siding(s);
  steel(s, 0.1);
  const p = project(s, { kind: 'building', type: BUILDING.railhead, spot: { ground: GROUND.plain, x: 12, y: 11, turn: 0 } }, SITE.mandi, SEAT.plain, {
    placedRound: 1, status: 'stalled', stage: 1, used: [{ good: GOOD.masonry, amount: fx(2) }], stalled: { kind: 'goods', good: GOOD.steelwork, short: fx(0.9) },
    asks: [{ seat: SEAT.works, good: GOOD.steelwork, amount: fx(1), round: 2 }],
  });
  crew(s, GROUP.labourers, 'men', p, 8);
}
function held(s: WorldState): void {
  dispatch(s, 1);
  s.works!.trains = [
    train(SERVICE.grainTrain, { stretch: STRETCH.ambalaSaharanpur, along: fx(0.3), loads: [{ order: ORDER.schedule as OrderId, good: GOOD.grain, amount: fx(3) }] }),
    train(SERVICE.worksNorth, { status: 'held', stretch: STRETCH.saharanpurKhurja as StretchId, along: fx(0.1), behind: SERVICE.grainTrain }),
  ];
}
function secondYear(s: WorldState): void {
  dispatch(s, 5);
  siding(s);
  s.works!.buildings.push({ id: s.works!.nextIds.building++ as BuildingId, type: BUILDING.railhead, spot: { ground: GROUND.plain, x: 12, y: 11, turn: 0 }, site: SITE.mandi, use: 0, builtRound: 4, idle: 'noCrew' });
  const k = project(s, { kind: 'building', type: BUILDING.commonKitchen, spot: { ground: GROUND.harbour, x: 2, y: 11, turn: 0 } }, SITE.harbourHomes, SEAT.harbour, { placedRound: 4, stage: 1 });
  crew(s, GROUP.settlement, 'women', k, 6);
  s.stocks[STOCK.groundwater]!.level = fx(1.55);
  const o = s.orders.find((x) => x.id === ORDER.kitYear2)!;
  o.signedBy = [SEAT.works];
}

export const GROUNDS: Condition[] = [
  { key: 'opening', name: 'The opening: ten loads, and eight can leave', make: made() },
  { key: 'siding', name: 'The siding lies there; the railhead can be placed', make: made((s) => { dispatch(s, 1); siding(s); steel(s, 0.1); }) },
  { key: 'stalled', name: 'The railhead waits for steel', make: made(stalled) },
  { key: 'held', name: 'A train held behind the grain train', make: made(held) },
  { key: 'secondYear', name: 'Year two: a railhead without a crew, a kitchen going up', make: made(secondYear) },
];
