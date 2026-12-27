// Two ways to win the grain line, as command lists. Each round names what
// every delegation sends before it says it is ready. The numbers behind them
// are worked by hand in tests/fixtures/grain-line-worked-example.ts.
import type { Act } from '../../src/shared/commands';
import { fx } from '../../src/shared/fixed';
import type { GroupId, SeatId, SiteId } from '../../src/shared/ids';
import { PROCESS, REGION, SERVICE, ORDER } from '../../src/shared/scenarios/grain-line-ids';
import type { Sim } from '../../src/shared/sim';
import type { DeliveryTerms, RotaLine, Sex } from '../../src/shared/terms';
import { BUILDING, GOOD, GROUND, GROUP, LINE_WORK, SEAT, SITE, TECHNIQUE } from './ground';

export type Step = { seat: SeatId; act: Act };
/** What is sent before a round, by the running number of the round. */
export type Route = Record<number, (sim: Sim) => Step[]>;

const { plain, harbour, works } = SEAT;
/** A group's week with some lines changed: work, home and care named as on the rota. */
type Change = [Sex, 'cooking' | 'care' | 'housework' | SiteId, number];
export function week(sim: Sim, seat: SeatId, group: GroupId, ...changes: Change[]): Step {
  const lines: RotaLine[] = sim.state.groups[group]!.week.map((l) => ({ ...l }));
  for (const [sex, what, by] of changes) {
    const proto = typeof what === 'number' ? { kind: 'assigned' as const, site: what, process: null }
      : { kind: what === 'care' ? 'care' as const : 'household' as const, site: null, process: what === 'cooking' ? PROCESS.cookAtHome : null };
    const line = lines.find((l) => l.sex === sex && l.kind === proto.kind && l.site === proto.site && l.process === proto.process && l.project === undefined);
    if (line) line.shifts = fx(line.shifts / 1000 + by);
    else lines.push({ sex, ...proto, shifts: fx(by) });
  }
  return { seat, act: { type: 'setRota', group, week: lines } };
}
const grain = (...byRound: number[]): Act => ({
  type: 'setOrder', order: ORDER.schedule,
  terms: { kind: 'delivery', good: GOOD.grain, from: REGION.plain, to: REGION.harbour, service: SERVICE.grainTrain, byRound: byRound.map(fx) } satisfies DeliveryTerms,
});
const signed: Step = { seat: harbour, act: { type: 'signOrder', order: ORDER.schedule } };
/** Maize and pulses in place of the paddy. */
const otherCrop: Step[] = [
  { seat: plain, act: { type: 'setRuns', site: SITE.fields, process: PROCESS.paddy, byRound: [0, 0, 0, 0].map(fx) } },
  { seat: plain, act: { type: 'setRuns', site: SITE.fields, process: PROCESS.otherCrop, byRound: [0, 1, 0, 0].map(fx) } },
];
/** The emergency store carries the Harbour over the first year. */
const openStore: Step = { seat: harbour, act: { type: 'setReserve', site: SITE.borivali, good: GOOD.grain, amount: fx(0), purpose: 'emergency' } };
/** In the fitting round the one seat goes to the fitter. */
const fitterRides = (sim: Sim): Step => {
  const o = sim.state.orders[ORDER.instructor]!;
  return { seat: works, act: { type: 'setOrder', order: ORDER.instructor, terms: { ...o.terms, byRound: [fx(1), fx(1), fx(1), fx(0)] } as never } };
};
const kit = (site: SiteId, technique: number, service: number): Step => ({
  seat: works, act: { type: 'setKit', order: ORDER.kitYear1, site, technique: technique as never, way: 'fitter', custody: 'commonPlan', service: service as never },
});
const creche = (seat: SeatId, ground: number, x: number, y: number, group: GroupId): Step => ({
  seat, act: { type: 'placeBuilding', building: BUILDING.creche, spot: { ground: ground as never, x, y, turn: 0 }, start: true, crews: [{ group, sex: 'men', shifts: fx(5) }] },
});

/** Eight loads are enough where most of the Harbour eats from one kitchen. */
export const kitchenRoute: Route = {
  0: () => [
    { seat: plain, act: grain(2, 2, 2, 2) }, signed, openStore,
    { seat: harbour, act: { type: 'placeBuilding', building: BUILDING.commonKitchen, spot: { ground: GROUND.harbour, x: 12, y: 3, turn: 0 }, start: true, crews: [{ group: GROUP.settlement, sex: 'men', shifts: fx(6) }] } },
    creche(plain, GROUND.plain, 15, 14, GROUP.owners),
  ],
  // The creche stands: five shifts of care leave the labourers' week, and two come into the owners'.
  1: (sim) => [week(sim, plain, GROUP.labourers, ['women', 'care', -5]), week(sim, plain, GROUP.owners, ['men', SITE.villages, 2])],
  3: (sim) => [fitterRides(sim), kit(SITE.millLand, TECHNIQUE.commonKitchen, SERVICE.worksSouth)],
  // The kitchen opens at nine tenths of its rate: 8.1 of its nine meals in the first round.
  4: (sim) => [
    week(sim, harbour, GROUP.settlement, ['women', 'cooking', -7.5], ['men', SITE.millLand, 2.7]), week(sim, harbour, GROUP.dockers, ['women', 'cooking', -4.65]),
    ...otherCrop, week(sim, plain, GROUP.owners, ['men', SITE.fields, 2]),
  ],
  5: (sim) => [week(sim, harbour, GROUP.dockers, ['women', 'cooking', -1.35])],
};

/** Ten loads, once trains are loaded by machine. */
export const railheadRoute: Route = {
  0: () => [
    { seat: plain, act: grain(2, 1, 2, 1) }, signed, openStore,
    { seat: plain, act: { type: 'placeLineWork', work: LINE_WORK.siding, place: { kind: 'ground', spot: { ground: GROUND.plain, x: 10, y: 10, turn: 0, length: 7 } }, start: true, crews: [{ group: GROUP.owners, sex: 'men', shifts: fx(8) }] } },
    { seat: works, act: {
      type: 'offerOrder', title: 'Steel for the railhead', recipient: plain, firstRound: 1, lastRound: 1,
      terms: { kind: 'delivery', good: GOOD.steelwork, from: REGION.works, to: REGION.plain, service: SERVICE.worksNorth, byRound: [0, 1, 0, 0].map(fx) },
    } },
    creche(harbour, GROUND.harbour, 2, 11, GROUP.settlement),
  ],
  1: (sim) => [
    { seat: plain, act: { type: 'placeBuilding', building: BUILDING.railhead, spot: { ground: GROUND.plain, x: 10, y: 11, turn: 0 }, start: true, crews: [{ group: GROUP.owners, sex: 'men', shifts: fx(10) }] } },
    week(sim, harbour, GROUP.settlement, ['women', 'care', -5], ['men', SITE.harbourHomes, 2]),
  ],
  // The kit and its fitter go up the single line together, and take one load's place at the mandi.
  3: () => [kit(SITE.mandi, TECHNIQUE.railhead, SERVICE.worksNorth)],
  4: (sim) => [
    { seat: plain, act: grain(3, 3, 2, 2) }, signed,
    week(sim, plain, GROUP.labourers, ['women', SITE.mandi, -6]), week(sim, plain, GROUP.migrants, ['women', SITE.mandi, -7], ['men', SITE.mandi, -29]),
    ...otherCrop, week(sim, plain, GROUP.owners, ['men', SITE.fields, 2]),
  ],
};

/** Sends each step of a route once, in the first stage of its round. */
export function follow(route: Route, also: (sim: Sim) => Step[] = () => []): (sim: Sim) => Step[] {
  let last = -1;
  return (sim) => {
    const { round, phase } = sim.state.clock;
    if (round === last || phase === 'congress') return also(sim);
    last = round;
    return [...(route[round]?.(sim) ?? []), ...also(sim)];
  };
}
