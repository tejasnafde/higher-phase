// The first two years of the grain line with a railhead, computed by hand. It is
// data: what four delegations send, and what must then be true. The sim must
// reproduce it; do not change a number here to make the sim pass.
//
// What happens: the Schedule becomes a delivery both councils sign, cut to what
// can be loaded: 2, 1, 2 and 1. The Plain lays a siding in round 0 and starts
// the railhead beside it in round 1. The siding took nearly all its steel, so
// the frame waits for a load from the Works, and the kit of year one follows
// with its fitter. Each takes one of the two loads that hands can shift in a
// round, and the grain that stayed behind for them is missed in Mumbai. From
// round 4 trains are loaded by machine, three at a time.
//
// The Plain's grain, mandi and seed store together, at the opening of each round.
// Its people eat 4 shares of meals at a quarter load, 1 a round. While the harvest workers are here they eat
// as well: 3 crews of their 4 have a roof and come, so 0.75 of a share, and the round takes 4.75 / 4 = 1.1875.
// The wheat harvest is 2 fields at 6.75 = 13.5. The summer crop is in when round III opens: 7 loads
// of paddy or 5 of maize and pulses. In every round half a load goes on to other
// cities, as the plan says when nobody changes it, and as much of it in round 0 as is there once the seed is
// put by: 5.25 - 1.1875 - 2 - 2 of seed = 0.0625. Half a thousandth of a load waits for the next round's
// cooking or was eaten in the last, so 19.5625 stands in the books as 19.562.
//   round 0   3.25 + 2 of seed                          = 5.25
//   round 1   5.25 - 1.1875 - 2 sent - 0.0625 on + 13.5 harvested        = 15.5
//   round 2   15.5 - 1.1875 - 1 sent - 0.5 on - 0.25 rained on + 7 of paddy = 19.5625
//   round 3   19.5625 - 1.1875 - 2 sent - 0.5 on - 2 sown                = 13.875
//   round 4   13.875 - 1 - 1 sent - 0.5 on                               = 11.375
//   round 5   11.375 - 1.1875 - 3 sent - 0.5 on + 13.5                   = 20.1875
//   round 6   20.1875 - 1.1875 - 3 sent - 0.5 on + 5 of maize            = 20.5   (the silo keeps the rain off)
//   round 7   20.5 - 1.1875 - 2 sent - 1 to be kept - 0.5 on - 2 sown    = 13.8125
//   round 8   13.8125 - 1 - 2 sent - 1 to be kept - 0.5 on               = 9.3125
// The store at Borivali was opened in round 0 and eaten by round 5. It is filled again when the machine has a
// load to spare: 3 a round, so 1 in rounds 6 and 7, when 2 are sent for eating.
// The Harbour's, docks and Borivali together. It eats 10 shares, 2.5 loads, a round.
//   round 0   2.5 + 2 in Borivali                       = 4.5
//   round 1   4.5 - 2.5 + 2                             = 4
//   round 2   4 - 2.5 + 1                               = 2.5
//   round 3   2.5 - 2.5 + 2                             = 2
//   round 4   2 - 2 + 1     8 shares cooked, 2 missed   = 1
//   round 5   1 - 1 + 3     4 shares cooked, 6 missed   = 3
//   round 6   3 - 2.5 + 3                               = 3.5
//   round 7   3.5 - 2.5 + 2 + 1 to be kept              = 4
//   round 8   4 - 2.5 + 2 + 1 to be kept                = 4.5
// The Plain's steel: 1.5 - 7 cells at 0.2 = 0.1, + 1 from the Works = 1.1, - 1 in the frame = 0.1.
// Its masonry, with 1 made in every round: 2 - 7 at 0.1 + 1 = 2.3, - 2 in the ground + 1 = 1.3, and 1 more each round.
// The water table: paddy takes 2 x 0.175 = 0.35 m in the monsoon, the wheat 2 x 0.07 = 0.14 when it is
// sown, maize and pulses 0.1. Year one 0.35 + 0.14 = 0.49, year two 0.1 + 0.14 = 0.24, together 0.73.
// Weeks for each crew: labourers' women 24 shifts / 2 = 12, and (24 - 6) / 2 = 9 with no stacks to fill or
// cover. Settlement women 42 / 3 = 14, and (42 - 5) / 3 = 12.333 with a creche. The men from the east
// 33.8 / 3 = 11.266, and (33.8 - 29) / 3 = 1.6: the silo takes their wage with the work.
import type { Act } from '../../src/shared/commands';
import { fx, fromRaw, type Fixed } from '../../src/shared/fixed';
import type { GroupId, SeatId, SiteId } from '../../src/shared/ids';
import { BUILDING, GOOD, GROUND, GROUP, LINE_WORK, ORDER, PROCESS, REGION, SEAT, SERVICE, SITE, TECHNIQUE } from '../../src/shared/scenarios/grain-line-ids';
import type { Sim } from '../../src/shared/sim';
import type { DeliveryTerms, RotaLine, Sex } from '../../src/shared/terms';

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
export const grain = (...byRound: number[]): Act => ({
  type: 'setOrder', order: ORDER.schedule,
  terms: { kind: 'delivery', good: GOOD.grain, from: REGION.plain, to: REGION.harbour, service: SERVICE.grainTrain, byRound: byRound.map(fx) } satisfies DeliveryTerms,
});
export const signed: Step = { seat: harbour, act: { type: 'signOrder', order: ORDER.schedule } };
/** Maize and pulses in place of the paddy. */
export const otherCrop: Step[] = [
  { seat: plain, act: { type: 'setRuns', site: SITE.fields, process: PROCESS.paddy, byRound: [0, 0, 0, 0].map(fx) } },
  { seat: plain, act: { type: 'setRuns', site: SITE.fields, process: PROCESS.otherCrop, byRound: [0, 1, 0, 0].map(fx) } },
];
/** The emergency store carries the Harbour over the first year. */
export const openStore: Step = { seat: harbour, act: { type: 'setReserve', site: SITE.borivali, good: GOOD.grain, amount: fx(0), purpose: 'emergency' } };
export const kit = (site: SiteId, technique: number, service: number): Step => ({
  seat: works, act: { type: 'setKit', order: ORDER.kitYear1, site, technique: technique as never, way: 'fitter', custody: 'commonPlan', service: service as never },
});
export const creche = (seat: SeatId, ground: number, x: number, y: number, group: GroupId): Step => ({
  seat, act: { type: 'placeBuilding', building: BUILDING.creche, spot: { ground: ground as never, x, y, turn: 0 }, start: true, crews: [{ group, sex: 'men', shifts: fx(5) }] },
});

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

const all = (...n: number[]): Fixed[] => n.map(fx);
export const expected = {
  /** At the opening of rounds 0 to 8. */
  grain: { plain: all(5.25, 15.5, 19.562, 13.875, 11.375, 20.187, 20.5, 13.812, 9.312), harbour: all(4.5, 4, 2.5, 2, 1, 3, 3.5, 4, 4.5) },
  sent: all(2, 1, 2, 1, 3, 3, 2, 2),
  /** Put by at Borivali, and sent on to other cities. */
  kept: all(1, 1),
  sentOn: all(0.063, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5, 0.5),
  /** Shares of meals missed in the Harbour, by round. */
  missed: all(0, 0, 0, 2, 6, 0, 0, 0),
  /** At the opening of rounds 0 to 4. */
  steel: all(1.5, 0.1, 1.1, 0.1, 0.1),
  masonry: all(2, 2.3, 1.3, 2.3, 3.3),
  water: all(0, 0, 0.35, 0.49, 0.49, 0.49, 0.59, 0.73, 0.73),
  /** What stands when a round opens. */
  sidingFrom: 1, railheadFrom: 4, loading: { byHand: fx(2), withRailhead: fx(5) },
  weeks: { labourersWomen: { before: fx(12), after: fx(9) }, settlementWomen: { before: fx(14), after: fromRaw(12333) }, menFromTheEast: { before: fromRaw(11266), after: fx(1.6) } },
};
