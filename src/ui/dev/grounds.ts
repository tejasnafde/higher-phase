// The grain line as the map has to show it, each state played in the real simulation.
import type { Act } from '../../shared/commands';
import { fx } from '../../shared/fixed';
import type { SeatId, ServiceId, SiteId, TechniqueId } from '../../shared/ids';
import { grainLine } from '../../shared/scenarios/grain-line';
import { BUILDING, GOOD, GROUND, GROUP, LINE_WORK, ORDER, PATH, REGION, SEAT, SERVICE, SITE, TECHNIQUE } from '../../shared/scenarios/grain-line-ids';
import type { WorldState } from '../../shared/state';
import type { Condition } from './conditions';
import { playTo, resumed, type Play, type Said } from './world';

const by = (seat: SeatId, act: Act): Said => ({ seat, act });
const siding = by(SEAT.plain, {
  type: 'placeLineWork', work: LINE_WORK.siding, place: { kind: 'ground', spot: { ground: GROUND.plain, x: 10, y: 10, turn: 0, length: 7 } }, start: true, crews: [{ group: GROUP.labourers, sex: 'men', shifts: fx(8) }],
});
const railhead = by(SEAT.plain, { type: 'placeBuilding', building: BUILDING.railhead, spot: { ground: GROUND.plain, x: 12, y: 11, turn: 0 }, start: true, crews: [{ group: GROUP.labourers, sex: 'men', shifts: fx(10) }] });
const grain = (...rounds: number[]): Said[] => [
  by(SEAT.plain, { type: 'setOrder', order: ORDER.schedule, terms: { kind: 'delivery', good: GOOD.grain, from: REGION.plain, to: REGION.harbour, service: SERVICE.grainTrain, byRound: rounds.map(fx) } }),
  by(SEAT.harbour, { type: 'signOrder', order: ORDER.schedule }),
];
const steel = by(SEAT.works, {
  type: 'offerOrder', title: 'Steel for the railhead', recipient: SEAT.plain, firstRound: 1, lastRound: 1,
  terms: { kind: 'delivery', good: GOOD.steelwork, from: REGION.works, to: REGION.plain, service: SERVICE.worksNorth, byRound: [0, 1, 0, 0].map(fx) },
});
const kit = by(SEAT.works, { type: 'setKit', order: ORDER.kitYear1, site: SITE.mandi as SiteId, technique: TECHNIQUE.railhead as TechniqueId, way: 'fitter', custody: 'commonPlan', service: SERVICE.worksNorth as ServiceId });
const kitchen = by(SEAT.harbour, { type: 'placeBuilding', building: BUILDING.commonKitchen, spot: { ground: GROUND.harbour, x: 12, y: 3, turn: 0 }, start: true, crews: [{ group: GROUP.settlement, sex: 'men', shifts: fx(6) }] });
/** Nobody is left at the mandi: the silo stands there and no one works it. */
const nobody = (s: WorldState): Said[] => s.groups.filter((g) => g.week.some((l) => l.site === SITE.mandi)).map((g) => by(SEAT.plain, { type: 'setRota', group: g.id, week: g.week.filter((l) => l.site !== SITE.mandi) }));
/** The Junction sends the train of the Works up the single line in the window in which the grain comes down. */
const meeting = [by(SEAT.junction, { type: 'setService', service: SERVICE.grainTrain, runs: true, window: 1, priority: true }), by(SEAT.junction, { type: 'setService', service: SERVICE.worksNorth, runs: true, window: 1, priority: false })];

/** Two councils want the grain train to run otherwise: round the single line, and in another window. */
const asks = (): Said[] => [
  by(SEAT.harbour, { type: 'askForTrain', service: SERVICE.grainTrain, wish: { runs: true, window: 1, priority: true, route: [PATH.oldLine, PATH.trunkSouth] } }),
  by(SEAT.plain, { type: 'askForTrain', service: SERVICE.worksNorth, wish: { runs: true, window: 1, priority: true, route: null } }),
];

const nothing = (): Said[] => [];
const cut = (): Said[] => [siding, steel, ...grain(2, 1, 2, 1)];

/** Seeds by what the weather does to the single line in round II. */
const SEED = { washout: 1, water: 5, dry: 8 };

function played(play: Play, until?: (s: WorldState) => boolean, seed = SEED.washout): Condition['make'] {
  const kept = new Map<SeatId, Uint8Array>();
  return (seat) => {
    if (!kept.has(seat)) kept.set(seat, playTo(grainLine, seat, play, until, seed).snapshot());
    const sim = resumed(grainLine, kept.get(seat)!);
    return { scenario: grainLine, state: sim.state, sim };
  };
}

export const GROUNDS: Condition[] = [
  { key: 'opening', name: 'The opening: ten loads, and eight can leave', make: played([nothing]) },
  { key: 'siding', name: 'The siding lies there; the railhead can be placed', make: played([() => [siding], nothing]) },
  { key: 'stalled', name: 'The railhead waits for steel', make: played([() => [siding], () => [railhead], nothing, nothing]) },
  { key: 'held', name: 'A train held behind the grain train', make: played([() => [siding, ...meeting], nothing], (s) => s.works!.trains.some((t) => t.status === 'held')) },
  { key: 'secondYear', name: 'Year two: a railhead without a crew, a kitchen going up', make: played([cut, () => [railhead], nothing, () => [kit], nothing, (s) => [kitchen, ...nobody(s)], nothing], undefined, SEED.dry) },
  { key: 'washout', name: 'Round II: a bank has washed out on the single line', make: played([nothing, nothing]) },
  { key: 'water', name: 'Round II: water over the rails, and the grain train waits', make: played([nothing, nothing], (s) => s.works!.trains.some((t) => t.status === 'held' && t.behind === null), SEED.water) },
  { key: 'asked', name: 'The Harbour and the Plain have asked the Junction for a train change', make: played([asks]) },
];
