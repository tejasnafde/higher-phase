// The routes that win the grain line, as command lists. The railhead's is part of
// the frozen example in tests/fixtures/grain-line-worked-example.ts.
import { fx } from '../../src/shared/fixed';
import type { Sim } from '../../src/shared/sim';
import { ORDER, SERVICE } from '../../src/shared/scenarios/grain-line-ids';
import { creche, grain, kit, openStore, otherCrop, railheadRoute, signed, week, type Route, type Step } from '../fixtures/grain-line-worked-example';
import { BUILDING, GROUND, GROUP, SEAT, SITE, TECHNIQUE, grainLine } from './ground';

export { railheadRoute };
export type { Route };
const { plain, harbour, works } = SEAT;

/** In the fitting round the one seat goes to the fitter. */
const fitterRides = (sim: Sim): Step => {
  const o = sim.state.orders[ORDER.instructor]!;
  return { seat: works, act: { type: 'setOrder', order: ORDER.instructor, terms: { ...o.terms, byRound: [fx(1), fx(1), fx(1), fx(0)] } as never } };
};
/** Eight loads are enough where most of Mumbai eats from one kitchen. */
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

/** A route alone writes every week itself from the first round, as the sum does: no council changes one. With people who do their daily work, the councils do theirs. */
const ownWeeks = (sim: Sim): Step[] => sim.state.groups.map((g) => ({ seat: sim.state.regions.find((r) => r.id === grainLine.groups[g.id]!.region)!.seat, act: { type: 'setRota', group: g.id, week: g.week } }));

/** Sends each step of a route once, in the first stage of its round. */
export function follow(route: Route, also?: (sim: Sim) => Step[]): (sim: Sim) => Step[] {
  let last = -1;
  return (sim) => {
    const { round, phase } = sim.state.clock;
    if (round === last || phase === 'congress') return also?.(sim) ?? [];
    last = round;
    return [...(round === 0 && !also ? ownWeeks(sim) : []), ...(route[round]?.(sim) ?? []), ...(also?.(sim) ?? [])];
  };
}
