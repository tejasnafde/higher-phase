// People at the table of the grain line: a game in which one seat is played by
// a script and the other three by bots.
import { fx } from '../../src/shared/fixed';
import { plotAt, validSpots } from '../../src/shared/ground';
import type { SimEvent } from '../../src/shared/events';
import type { Command } from '../../src/shared/commands';
import type { BuildingTypeId, GroundId, GroupId, RegionId, SeatId, SiteId } from '../../src/shared/ids';
import { PATH, PROCESS, REGION, SERVICE, STOCK } from '../../src/shared/scenarios/grain-line-ids';
import type { Sim } from '../../src/shared/sim';
import { botCommands } from '../../src/sim/bots';
import { contextOf } from '../../src/sim/base';
import { createSim } from '../../src/sim/clock';
import { lateTrains } from '../../src/sim/trains';
import { week, type Route, type Step } from '../fixtures/grain-line-worked-example';
import { kitchenRoute, railheadRoute } from './grain-routes';
import { BUILDING, GOOD, GROUND, GROUP, grainLine as s, LINE_WORK, SEAT, SITE } from './ground';

/** What a person sends before saying ready, asked at every stage. Several in a row see each what the one before has done. */
export type Person = (sim: Sim) => Step[];

/** One person and three bots, or four bots when nobody is named. */
export const game = (seed: number, seat: SeatId | null, ...people: Person[]) => gameUntil(Infinity, seed, seat, ...people);
/** The same, but only until a round opens for planning. */
export function gameUntil(round: number, seed: number, seat: SeatId | null, ...people: Person[]): { sim: Sim; events: SimEvent[] } {
  const sim = createSim(s, seed);
  const events = sim.step(s.seats.filter((x) => x.id !== seat).map((x): Command => ({ seat: SEAT.plain, round: 0, type: 'setControl', target: x.id, control: 'bot' })));
  for (let i = 0; i < 2000 && sim.state.clock.phase !== 'ended' && (sim.state.clock.round < round || sim.state.clock.phase === 'congress'); i += 1) {
    if (seat === null) { events.push(...sim.step([])); continue; }
    let said = 0;
    const { stage } = sim.state.clock;
    for (const person of people) {
      const { round } = sim.state.clock;
      const mine = person(sim).filter((x) => x.seat === seat).map((x) => ({ seat, round, ...x.act }));
      if (mine.length > 0) events.push(...sim.step(mine));
      said += mine.length;
    }
    // In a sitting they hear what the others answer before they say they are done, and a vote may have opened the round.
    if (sim.state.clock.stage !== stage || (said > 0 && sim.state.clock.phase === 'congress')) continue;
    // Nor do they close a stage in which they are waiting for somebody else to speak.
    const waits = people.length > 0 && sim.state.clock.phase === 'congress' && !botCommands(sim.state, s, seat).some((x) => x.type === 'ready');
    if (waits) { events.push(...sim.step([])); continue; }
    events.push(...sim.step([{ seat, round: sim.state.clock.round, type: 'ready', stage }]));
  }
  return { sim, events };
}

/** The daily work of a seat, done as well as a bot does it. A careful person does this too, after what only a person thinks of. */
export const chores = (seat: SeatId): Person => (sim) => botCommands(sim.state, s, seat).filter((x) => x.type !== 'ready').map(({ seat: by, round: _, ...act }) => ({ seat: by, act }) as Step);

/** Acts of a person by round, sent once when the round opens for planning. */
export const inRound = (route: Record<number, (sim: Sim) => Step[]>, always: Person = () => []): Person => {
  let last = -1;
  return (sim) => {
    const { round, phase } = sim.state.clock;
    if (round === last || phase === 'congress') return [];
    last = round;
    return [...(route[round]?.(sim) ?? []), ...always(sim)];
  };
};

/** Puts up a building on the first spot that takes it, on one site if one is named. */
function put(sim: Sim, seat: SeatId, building: BuildingTypeId, ground: GroundId, group: GroupId, shifts: number, site?: SiteId): Step[] {
  const spot = validSpots(s, sim.state, seat, building, ground).find((x) => site === undefined || plotAt(s, ground, x.x, x.y)?.site === site);
  return spot ? [{ seat, act: { type: 'placeBuilding', building, spot, start: true, crews: [{ group, sex: 'men', shifts: fx(shifts) }] } }] : [];
}
/** A load of steel for Punjab in one round. */
const steel = (seat: SeatId, from: RegionId, round: number): Step => ({ seat, act: {
  type: 'offerOrder', title: 'Steel for a roof over the grain', recipient: SEAT.plain, firstRound: round, lastRound: round,
  terms: { kind: 'delivery', good: GOOD.steelwork, from, to: REGION.plain, service: SERVICE.worksNorth, byRound: [0, 1, 2, 3].map((i) => fx(i === round % 4 ? 1 : 0)) },
} });
/** Faridabad's train goes by Rewari, where Rewari's own steel can be put on it. */
const byRewari: Step = { seat: SEAT.junction, act: { type: 'setRoute', service: SERVICE.worksNorth, route: [PATH.trunkNorth, PATH.oldLine] } };
const roof = (shifts: number) => (sim: Sim): Step[] => put(sim, SEAT.plain, BUILDING.coveredStore, GROUND.plain, GROUP.owners, shifts);

/** The crops a person can hold to whatever the forecast says, by the part of the fields under paddy. */
export const HELD = { paddy: 1, maize: 0, half: 0.5 } as const;
/** Sees to it, before each summer, that this part of the fields is paddy and the rest maize. Null leaves it to the daily work, which weighs the forecast. */
const holds = (part: number | null): Person => (sim) => {
  if (part === null || sim.state.clock.round % 4 > 1) return [];
  return ([[PROCESS.paddy, part], [PROCESS.otherCrop, 1 - part]] as const).flatMap(([process, n]): Step[] => (sim.state.planned.runs.find((r) => r.process === process)!.byRound[1] === fx(n) ? []
    : [{ seat: SEAT.plain, act: { type: 'setRuns', site: SITE.fields, process, byRound: [0, n, 0, 0].map(fx) } }]));
};
/** Before each summer it sees to it that half is paddy and half maize. */
const half: Person = (sim) => (sim.state.clock.round % 4 === 1 ? holds(HELD.half)(sim) : []);
/** The daily work once more after the crop is held to, for the hands it needs, and without its own mind about the crop. */
const handsFor = (part: number | null): Person => (sim) => (part === null ? [] : chores(SEAT.plain)(sim).filter(({ act }) => act.type === 'setRota'));
/** A careful Plain by either route, holding to one crop or answering the forecast. */
export const sowing = (route: 'kitchens' | 'railhead', part: number | null): Person[] => [
  ...(route === 'railhead' ? proposesRailhead : [inRound({ 0: roof(4) })]), (sim) => chores(SEAT.plain)(sim).filter(({ act }) => part === null || act.type !== 'setRuns' || act.site !== SITE.fields || act.process > PROCESS.otherCrop), holds(part), handsFor(part),
];

/** In the first year and a half Mumbai lets a load wait in the round in which goods for a building are due at the mandi, so that hands are free to unload them. */
const makesWay: Person = (sim) => {
  const { clock, orders } = sim.state;
  const place = clock.round % 4;
  const o = orders[0]!;
  const due = orders.some((x) => x.status === 'running' && x.terms.kind === 'delivery' && x.terms.to === REGION.plain && x.firstRound === clock.round);
  if (clock.phase !== 'dispatch' || clock.round > 6 || !due || o.terms.kind !== 'delivery' || o.terms.byRound[place]! <= fx(1)) return [];
  return [{ seat: SEAT.harbour, act: { type: 'setOrder', order: o.id, terms: { ...o.terms, byRound: o.terms.byRound.map((n, i) => (i === place ? fx(1) : n)) } } }];
};
/** The second kitchen is begun in good time for the second kit. */
const secondKitchen = (sim: Sim): Step[] => (sim.state.works!.projects.some((p) => p.site === SITE.harbourHomes && p.what.kind === 'building' && p.what.type === BUILDING.commonKitchen)
  ? [] : put(sim, SEAT.harbour, BUILDING.commonKitchen, GROUND.harbour, GROUP.settlement, 6, SITE.harbourHomes));

/** Whether the train that brings steel to Punjab will not be in by the close, or finds its line cut. */
const steelIsLate = (sim: Sim): boolean => lateTrains(contextOf(s, sim.state, [])).includes(SERVICE.worksNorth) || sim.state.works!.stretches.some((x) => x.damage !== undefined);
/**
 * Punjab proposes a railhead by beginning it: the siding in the first round, with an ask for the frame's steel, and
 * the building beside it in the next. When water shuts the single line it asks Rewari to send the steel by Rewari.
 */
const proposesRailhead: Person[] = [
  inRound({
    0: () => [{ seat: SEAT.plain, act: { type: 'placeLineWork', work: LINE_WORK.siding, place: { kind: 'ground', spot: { ground: GROUND.plain, x: 10, y: 10, turn: 0, length: 7 } }, start: true, crews: [{ group: GROUP.owners, sex: 'men', shifts: fx(8) }] } }],
    1: () => [{ seat: SEAT.plain, act: { type: 'placeBuilding', building: BUILDING.railhead, spot: { ground: GROUND.plain, x: 10, y: 11, turn: 0 }, start: true, crews: [{ group: GROUP.owners, sex: 'men', shifts: fx(8) }] } }],
  }),
  (sim) => {
    const siding = sim.state.works!.projects.find((p) => p.what.kind === 'line' && p.what.place.kind === 'ground');
    return sim.state.clock.round === 0 && siding?.asks.length === 0 ? [{ seat: SEAT.plain, act: { type: 'askForGoods', project: siding.id, from: SEAT.works, good: GOOD.steelwork, amount: fx(1) } }] : [];
  },
  (sim) => {
    const { runs, window, priority, route, asks } = sim.state.services[SERVICE.worksNorth]!;
    return sim.state.clock.round === 1 && !route && !asks && steelIsLate(sim)
      ? [{ seat: SEAT.plain, act: { type: 'askForTrain', service: SERVICE.worksNorth, wish: { runs, window, priority, route: [PATH.trunkNorth, PATH.oldLine] } } }] : [];
  },
];
/** A careful Plain that goes by the railhead and not by the kitchens. */
export const byRailhead = (): Person[] => [...proposesRailhead, chores(SEAT.plain), half];
/** The round in which the railhead was in use, or null. */
export const railheadRound = (sim: Sim): number | null => sim.state.works!.buildings.find((b) => b.type === BUILDING.railhead)?.builtRound ?? null;

/** A careful person in each seat, playing with three bots. What each adds to the daily work is what a bot does not settle with the others. */
export const careful: [name: string, seat: SeatId, people: () => Person[]][] = [
  // A roof over the stacks before anything else, and half the summer fields paddy: more to send on, and inside the water limit.
  ['Punjab', SEAT.plain, () => [inRound({ 0: roof(4) }), chores(SEAT.plain), half]],
  ['Mumbai', SEAT.harbour, () => [inRound({ 2: secondKitchen, 3: secondKitchen, 4: secondKitchen }), chores(SEAT.harbour), makesWay]],
  // Steel for that roof before it is asked for; and once the kitchen stands, nothing that takes the place of grain at the mandi.
  ['Faridabad', SEAT.works, () => [inRound({ 0: () => [steel(SEAT.works, REGION.works, 1)] }), (sim) => chores(SEAT.works)(sim).filter(({ act }) => !(sim.state.clock.round >= 4 && act.type === 'offerOrder' && act.terms.kind === 'delivery' && act.terms.to === REGION.plain))]],
  // The same steel out of its own yard, by the line that it alone can choose.
  ['Rewari', SEAT.junction, () => [inRound({ 0: () => [byRewari, steel(SEAT.junction, REGION.junction, 1)] }), chores(SEAT.junction),
    (sim) => (sim.state.clock.round === 1 && sim.state.services[SERVICE.worksNorth]!.route === undefined ? [byRewari] : [])]],
];

/** The acts of a person who is asked once a stage. */
const onceAStage = (person: Person) => (): Person => {
  let done = -1;
  return (sim) => {
    const { stage } = sim.state.clock;
    if (stage === done) return [];
    done = stage;
    return person(sim);
  };
};
/** Rewari does its daily work, Punjab sends on the grain that nobody at home misses, and in the last round Mumbai and Faridabad even out the weeks. */
const besides: Person = (sim) => [...chores(SEAT.junction)(sim), ...chores(SEAT.plain)(sim).filter(({ act }) => act.type === 'setSpare'),
  ...(sim.state.clock.round === 15 ? [SEAT.harbour, SEAT.works].flatMap((x) => chores(x)(sim)).filter(({ act }) => act.type === 'setRota') : [])];
const isSummerCrop = ({ act }: Step): boolean => act.type === 'setRuns' && act.site === SITE.fields && act.process <= PROCESS.otherCrop;
const everybody = (sim: Sim): Step[] => s.seats.flatMap((x) => chores(x.id)(sim)).filter((x) => !isSummerCrop(x));
/** The fall of the groundwater, before each summer, up to which half the fields can still be paddy. In the second year all is maize. */
const WATER_LEFT: Record<number, number> = { 5: 0, 9: 0.85, 13: 1.15 };
/** Once the railhead stands all four do their daily work: a railhead alone frees hands and no grain, so they go on to the kitchen. */
const afterRailhead: Person = (sim) => {
  const { round } = sim.state.clock;
  if (round < 5) return besides(sim);
  const left = WATER_LEFT[round];
  return [...everybody(sim), ...(left === undefined ? [] : sows(sim.state.stocks[STOCK.groundwater]!.level <= fx(left) ? 0.5 : 0))];
};
const sows = (part: number): Step[] => ([[PROCESS.paddy, part], [PROCESS.otherCrop, 1 - part]] as const).map(([process, n]) => ({ seat: SEAT.plain, act: { type: 'setRuns', site: SITE.fields, process, byRound: [0, n, 0, 0].map(fx) } }));
/** In the third year half the fields are paddy, if the rains have left water for it: others need the grain. */
const halfOnce: Route = { 8: (sim) => (sim.state.stocks[STOCK.groundwater]!.level <= fx(0.8) ? sows(0.5) : []), 12: () => sows(0) };

const and = (a: Route, b: Route): Route => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, (sim: Sim) => [...(a[+k]?.(sim) ?? []), ...(b[+k]?.(sim) ?? [])]]));
/** Four people on one route, and what they do beside it. */
export const teams: [name: string, route: Route, also: () => Person][] = [
  ['the kitchen', and(and(kitchenRoute, { 1: roof(6), 15: (sim) => [
    // The roof has ended the covering of the stacks. The labourers' hands it freed take a part of the fields from the households with land.
    week(sim, SEAT.plain, GROUP.labourers, ['women', SITE.mandi, -4], ['women', SITE.fields, 4]), week(sim, SEAT.plain, GROUP.owners, ['men', SITE.fields, -4]),
  ] }), halfOnce), onceAStage(besides)],
  ['the railhead', railheadRoute, onceAStage(afterRailhead)],
];

/** Four people who do their daily work, put up nothing and mend nothing, and hold the fields to one crop: what the line gives as it stands. */
export const asItStands = (part: number): Person => {
  const crop = holds(part);
  return onceAStage((sim) => [...everybody(sim).filter(({ act }) => act.type !== 'placeBuilding' && act.type !== 'placeLineWork' && act.type !== 'setKit'), ...crop(sim)])();
};
