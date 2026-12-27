// One frozen worked example of the corridor, computed by hand. It is data: the
// commands four delegations send from the opening to the end of the Congress,
// and what must then be true. src/sim must reproduce it (docs/BUILD_PLAN.md,
// Job 1); do not change a number here to make the sim pass.
//
// What happens: the Plain cuts the delivery from ten loads to eight and the
// Harbour signs. The Works sends the first kit to the common kitchen, with its
// fitter. In round 1 the Junction moves the grain train to the morning window,
// where it stands behind the passenger train: three loads are sent and two
// received. It moves it back, and the third load comes in a round late. In
// year two the kitchen feeds the Harbour. At the Congress the Plain asks for
// the second kit for its drying shed, the Harbour amends, and the amended
// draft beats the Works' jig and then carrying on.
//
// How a round is worked, as far as this example needs it:
// 1. A round opens with what the last one posted: harvests, kits, arrivals.
// 2. Losses come first, then cooking (the kitchen before the homes), then
//    signed orders, then other work. Sowing takes the seed reserve.
// 3. Everything draws on what was in store when the round opened. What arrives
//    in a round can be used from the next.
// 4. In the last round of the year kits are fitted after they arrive, and the
//    technique is in use when the new year opens.
//
// The Plain's barn, at the opening of each round:
//   round 0   20
//   round 1   20 - 2 damp - 1.5 meals - 3 sent  = 13.5
//   round 2   13.5 - 1.5 - 3 sent - 4 sown      = 5
//   round 3   5 - 1.5 - 2 sent                  = 1.5
//   round 4   1.5 - 1.5 + 20 harvested          = 20, and so again to round 7
// The Harbour's grain, quay and emergency store together:
//   round 0   2.5 + 2                           = 4.5
//   round 1   4.5 - 2.5 cooked + 3              = 5
//   round 2   5 - 2.5 + 2 (one wagon waits)     = 4.5
//   round 3   4.5 - 2.5 + 2 + 1 late            = 5
//   round 4   5 - 2.5                           = 2.5, and the store is opened
//   round 5   2.5 - 2 - 0.25 + 3                = 3.25
//             (the new kitchen makes 9 meals of 10 from 2 loads; homes make
//             the tenth from a quarter load)
//   round 6   3.25 - 2 + 3                      = 4.25
//   round 7   4.25 - 2 + 2                      = 4.25
import type { Act, Command } from '../../src/shared/commands';
import { fx, type Fixed } from '../../src/shared/fixed';
import { id, type AmendmentId, type DraftId, type GroupId, type OrderId, type PledgeId, type SeatId } from '../../src/shared/ids';
import { corridor, GOOD, GROUP, ORDER, PROCESS, REGION, SEAT, SERVICE, SITE, TECHNIQUE } from '../../src/shared/scenarios/corridor';
import type { Phase } from '../../src/shared/state';
import type { DeliveryTerms, KitTerms, PledgeTerms, RotaLine, TravelTerms } from '../../src/shared/terms';

/** The commands of one call to sim.step, all given in the same stage. */
export interface WorkedStep {
  /** state.clock.stage when they are given. */
  stage: number;
  /** What the step is about. */
  label: string;
  /** In seat order. */
  commands: Command[];
}

const ALL: SeatId[] = [SEAT.plain, SEAT.harbour, SEAT.works, SEAT.junction];

function act(seat: SeatId, round: number, a: Act): Command {
  return { seat, round, ...a };
}
function allReady(stage: number, round: number): Command[] {
  return ALL.map((seat) => act(seat, round, { type: 'ready', stage }));
}

const eightLoads: DeliveryTerms = {
  kind: 'delivery', good: GOOD.grain, from: REGION.plain, to: REGION.harbour, service: SERVICE.grainTrain,
  byRound: [fx(3), fx(3), fx(2), fx(0)],
};
/** The instructor stays at home in the last round of the year: the fitter needs the seat. */
const threeClasses: TravelTerms = {
  kind: 'travel', who: 'instructor', from: REGION.works, to: REGION.harbour, service: SERVICE.morningTrain,
  byRound: [fx(1), fx(1), fx(1), fx(0)],
};

/** The dockers' women staff the kitchen, two shifts for the two they cooked at home. */
const dockersWithKitchen: RotaLine[] = [
  { sex: 'women', kind: 'assigned', site: SITE.quay, process: null, shifts: fx(5) },
  { sex: 'women', kind: 'assigned', site: SITE.kitchen, process: null, shifts: fx(2) },
  { sex: 'women', kind: 'household', site: null, process: null, shifts: fx(2) },
  { sex: 'women', kind: 'care', site: null, process: null, shifts: fx(2) },
  { sex: 'men', kind: 'assigned', site: SITE.quay, process: null, shifts: fx(15) },
  { sex: 'men', kind: 'household', site: null, process: null, shifts: fx(6) },
  { sex: 'men', kind: 'care', site: null, process: null, shifts: fx(3) },
];
/** The fish crews' week, with what is left of their cooking at home. */
function fishCrewsCooking(shifts: Fixed): RotaLine[] {
  const cooking: RotaLine[] = shifts === 0 ? []
    : [{ sex: 'women', kind: 'household', site: null, process: PROCESS.cookAtHome, shifts }];
  return [
    { sex: 'women', kind: 'assigned', site: SITE.fishSheds, process: null, shifts: fx(15) },
    ...cooking,
    { sex: 'women', kind: 'household', site: null, process: null, shifts: fx(8) },
    { sex: 'women', kind: 'care', site: null, process: null, shifts: fx(9) },
    { sex: 'men', kind: 'assigned', site: SITE.fishSheds, process: null, shifts: fx(5) },
    { sex: 'men', kind: 'household', site: null, process: null, shifts: fx(2) },
    { sex: 'men', kind: 'care', site: null, process: null, shifts: fx(1) },
  ];
}

const shedKit: KitTerms = {
  kind: 'kit', kitType: corridor.kitTypes[0]!.id, site: SITE.barn, technique: TECHNIQUE.repairedShed, way: 'fitter',
  custody: 'localCouncil', service: SERVICE.plainMixed,
};
const shedKitAmended: KitTerms = { ...shedKit, custody: 'commonPlan' };
const jigKit: KitTerms = {
  ...shedKit, site: SITE.kitShop, technique: TECHNIQUE.jig, custody: 'commonPlan', service: null,
};
/** The two loads the shed will save go to refill the Harbour's store. Round 10 is the third round of year three. */
const refill: PledgeTerms = {
  giver: SEAT.plain, recipient: SEAT.harbour,
  thing: { kind: 'goods', good: GOOD.grain, amount: fx(2), from: REGION.plain, to: REGION.harbour, service: SERVICE.grainTrain },
  dueRound: 10, fallback: { kind: 'firstAppeal' },
};

/** The Plain speaks before the Works, so its draft is the first. */
const SHED = id<DraftId>(0);
const JIG = id<DraftId>(1);

/** Every command, step by step. Between two steps the test may step the sim with no commands. */
export const steps: WorkedStep[] = [
  {
    stage: 0, label: 'Revision, year one: eight loads, and the kit for the kitchen',
    commands: [
      act(SEAT.plain, 0, { type: 'setOrder', order: ORDER.grain, terms: eightLoads }),
      act(SEAT.harbour, 0, { type: 'signOrder', order: ORDER.grain }),
      act(SEAT.works, 0, {
        type: 'setKit', order: ORDER.kitYear1, site: SITE.kitchen, technique: TECHNIQUE.commonKitchen, way: 'fitter',
        custody: 'commonPlan', service: SERVICE.worksFreight,
      }),
      act(SEAT.works, 0, { type: 'setOrder', order: ORDER.instructor, terms: threeClasses }),
    ],
  },
  {
    stage: 0, label: 'The Harbour signs for three classes and everyone is ready',
    commands: [
      allReady(0, 0)[0]!,
      act(SEAT.harbour, 0, { type: 'signOrder', order: ORDER.instructor }),
      ...allReady(0, 0).slice(1),
    ],
  },
  { stage: 1, label: 'Round 0', commands: allReady(1, 0) },
  {
    stage: 2, label: 'Round 1: the grain train moves behind the morning passenger train',
    commands: [
      ...allReady(2, 1).slice(0, 3),
      act(SEAT.junction, 1, { type: 'setService', service: SERVICE.grainTrain, runs: true, window: 1, priority: false }),
      allReady(2, 1)[3]!,
    ],
  },
  {
    stage: 3, label: 'Round 2: it moves back to the night',
    commands: [
      ...allReady(3, 2).slice(0, 3),
      act(SEAT.junction, 2, { type: 'setService', service: SERVICE.grainTrain, runs: true, window: 0, priority: false }),
      allReady(3, 2)[3]!,
    ],
  },
  { stage: 4, label: 'Round 3: the kit and the fitter reach the kitchen', commands: allReady(4, 3) },
  {
    stage: 5, label: 'Revision, year two: the store is opened and the kitchen is staffed',
    commands: [
      allReady(5, 4)[0]!,
      act(SEAT.harbour, 4, { type: 'setReserve', site: SITE.store, good: GOOD.grain, amount: fx(0), purpose: 'emergency' }),
      act(SEAT.harbour, 4, { type: 'setRota', group: GROUP.dockers, week: dockersWithKitchen }),
      act(SEAT.harbour, 4, { type: 'setRota', group: GROUP.fishCrews, week: fishCrewsCooking(fx(0.6)) }),
      ...allReady(5, 4).slice(1),
    ],
  },
  { stage: 6, label: 'Round 4: the kitchen learns its work', commands: allReady(6, 4) },
  {
    stage: 7, label: 'Round 5: nobody at the Harbour cooks at home for the rota\'s sake',
    commands: [
      allReady(7, 5)[0]!,
      act(SEAT.harbour, 5, { type: 'setRota', group: GROUP.fishCrews, week: fishCrewsCooking(fx(0)) }),
      ...allReady(7, 5).slice(1),
    ],
  },
  { stage: 8, label: 'Round 6', commands: allReady(8, 6) },
  { stage: 9, label: 'Congress: readback', commands: allReady(9, 7) },
  { stage: 10, label: 'Congress: the kit of year two is the disputed order', commands: allReady(10, 7) },
  {
    stage: 11, label: 'Congress: the shed against the jig',
    commands: [
      act(SEAT.plain, 7, {
        type: 'tableDraft', role: 'alternative',
        draft: {
          title: 'The second kit repairs the drying shed',
          changes: [{ order: ORDER.kitYear2, terms: shedKit, giver: SEAT.works, recipient: SEAT.plain, firstRound: 7, lastRound: 7 }],
          burdens: [{ seat: SEAT.works, group: GROUP.fitters, shifts: fx(2), goods: [] }],
          pledges: [],
        },
      }),
      act(SEAT.works, 7, {
        type: 'tableDraft', role: 'repair',
        draft: {
          title: 'The second kit stays at the Works as a jig',
          changes: [{ order: ORDER.kitYear2, terms: jigKit, giver: SEAT.works, recipient: SEAT.works, firstRound: 7, lastRound: 7 }],
          burdens: [{ seat: SEAT.works, group: GROUP.fitters, shifts: fx(2), goods: [] }],
          pledges: [],
        },
      }),
      act(SEAT.works, 7, { type: 'signBurden', draft: JIG, version: 1 }),
    ],
  },
  { stage: 11, label: 'Congress: both drafts are read', commands: allReady(11, 7) },
  {
    stage: 12, label: 'Congress: the Harbour amends the first draft',
    commands: [
      act(SEAT.harbour, 7, {
        type: 'amend', draft: SHED, version: 1,
        amendment: {
          change: { order: ORDER.kitYear2, terms: shedKitAmended, giver: SEAT.works, recipient: SEAT.plain, firstRound: 7, lastRound: 7 },
          burdens: [{ seat: SEAT.plain, group: null, shifts: fx(0), goods: [{ good: GOOD.grain, amount: fx(2) }] }],
          pledges: [refill],
        },
      }),
    ],
  },
  {
    stage: 12, label: 'Congress: the sponsor accepts, and those who carry the second version sign it',
    commands: [
      act(SEAT.plain, 7, { type: 'answerAmendment', amendment: id<AmendmentId>(0), accept: true }),
      act(SEAT.plain, 7, { type: 'signBurden', draft: SHED, version: 2 }),
      act(SEAT.works, 7, { type: 'signBurden', draft: SHED, version: 2 }),
    ],
  },
  { stage: 12, label: 'Congress: versions are frozen', commands: allReady(12, 7) },
  {
    stage: 13, label: 'Congress: the vote between drafts',
    commands: ALL.map((seat) => act(seat, 7, { type: 'vote', ballot: 'draftVote', choice: seat === SEAT.works ? JIG : SHED })),
  },
  {
    stage: 14, label: 'Congress: the vote against carrying on',
    commands: ALL.map((seat) => act(seat, 7, { type: 'vote', ballot: 'finalVote', choice: seat === SEAT.works ? null : SHED })),
  },
];

/** What must be true. All of it was worked out by hand. */
export const expected = {
  /** The grain order once giver and recipient have signed, from the first step on. */
  grainOrder: { order: ORDER.grain, terms: eightLoads, basis: 'voluntary' as const, signedBy: [SEAT.plain, SEAT.harbour] },

  /** Grain in each region when a round opens, by round. */
  openingGrain: {
    plain: [fx(20), fx(13.5), fx(5), fx(1.5), fx(20), fx(13.5), fx(5), fx(1.5)],
    harbour: [fx(4.5), fx(5), fx(4.5), fx(5), fx(2.5), fx(3.25), fx(4.25), fx(4.25)],
  },

  /** The double entry for the grain order, round by round, once the late wagon is in. Rounds 3 and 7 send nothing. */
  receipts: [
    { round: 0, ordered: fx(3), sent: fx(3), received: fx(3), receivedLate: fx(0) },
    { round: 1, ordered: fx(3), sent: fx(3), received: fx(2), receivedLate: fx(1) },
    { round: 2, ordered: fx(2), sent: fx(2), received: fx(2), receivedLate: fx(0) },
    { round: 4, ordered: fx(3), sent: fx(3), received: fx(3), receivedLate: fx(0) },
    { round: 5, ordered: fx(3), sent: fx(3), received: fx(3), receivedLate: fx(0) },
    { round: 6, ordered: fx(2), sent: fx(2), received: fx(2), receivedLate: fx(0) },
  ],

  /** The one missed receipt: the only receiptMismatch event in the example. */
  mismatch: { round: 1, sent: fx(3), received: fx(2), gap: fx(1), waits: 'behindPassengerTrain' as const, lateInRound: 2 },

  /** Nobody goes without a meal in any round. */
  mealsMissed: fx(0),

  /** Freight budget used in the plan year when rounds 3 and 7 open: eight loads over two stretches. */
  freightUsed: [{ round: 3, level: fx(16) }, { round: 7, level: fx(16) }],

  /** Weeks per crew when round 6 opens. The longest on the whole line is 11, one shift less than at the start. */
  weeks: {
    openingLongest: fx(12),
    longest: fx(11),
    fishCrewsWomen: { group: GROUP.fishCrews as GroupId, perCrew: fx(10.666) },
  },

  /** The kitchen from round 4: nine tenths of its rate in the first round, all of it after. */
  kitchen: { inUseFromRound: 4, rateByRound: [{ round: 4, rate: fx(0.9) }, { round: 5, rate: fx(1) }] },

  /** The Congress. */
  congress: {
    /** The kit of year two: the only unsettled order due this round. */
    dispute: { order: ORDER.kitYear2 as OrderId, affected: SEAT.works },
    amended: { draft: SHED, version: 2 },
    draftVote: { winner: SHED, votes: ALL.map((seat) => ({ seat, choice: seat === SEAT.works ? JIG : SHED })), majority: 3 },
    finalVote: { winner: SHED, votes: ALL.map((seat) => ({ seat, choice: seat === SEAT.works ? null : SHED })), majority: 3 },
    /** The kit order as adopted. */
    order: { order: ORDER.kitYear2 as OrderId, terms: shedKitAmended, basis: 'adopted' as const },
    /** The promise that came with it, with its slots reserved on both stretches of line. */
    pledge: { pledge: id<PledgeId>(0), terms: refill, status: 'open' as const, reservedSlots: fx(2) },
  },

  /** Where the clock stands after the last step. */
  end: { stage: 15, round: 7, phase: 'dispatch' as Phase },
};
