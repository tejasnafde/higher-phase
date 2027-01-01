// Eight loads for ten (first called The Last Compulsory Delivery): the first scenario (docs/DESIGN.md, "The first
// playable"; docs/research/05, sections 2 and 4). An invented place.
//
// Mumbai's right to draw ten loads of grain a year has ended. The schedule
// still calls for ten, and Punjab can spare eight.
//
// The year's grain in Punjab, in loads:
//   in the barn when the year opens        20
//   lost to damp in the old shed            2
//   Punjab's own meals, 1.5 a round      6
//   seed, sown in round 2                   4
//   left to send                            8
// Mumbai cooks 2.5 loads a round at home, 10 a year. A common kitchen
// feeds the same people on 2 a round, 8 a year. So a repaired shed or a common
// kitchen closes the balance, each by the same two loads.
//
// A number the documents do not give is marked `// tuning` and is listed in
// docs/BUILD_PLAN.md.
import { roundAt, type Length } from '../calendar';
import { FIXED_ONE, FIXED_ZERO, fx, type Fixed } from '../fixed';
import {
  id, type ClaimId, type GoodId, type GroupId, type KitTypeId, type LineId, type OrderId, type PathId, type PowerId,
  type ProcessId, type RegionId, type SeatId, type ServiceId, type SiteId, type SkillId, type StockId, type TechniqueId,
} from '../ids';
import { LINES } from '../lines';
import type { OrderDef, ProcessDef, Scenario, TechniqueDef } from '../scenario';
import type { Governance, RotaLine, Sex } from '../terms';

/** Delegations. */
export const SEAT = { plain: id<SeatId>(0), harbour: id<SeatId>(1), works: id<SeatId>(2), junction: id<SeatId>(3) } as const;
/** Regions; one for each delegation. */
export const REGION = {
  plain: id<RegionId>(0), harbour: id<RegionId>(1), works: id<RegionId>(2), junction: id<RegionId>(3),
} as const;
/** Goods: the six rows, then the crop in the ground. */
export const GOOD = {
  grain: id<GoodId>(0), meals: id<GoodId>(1), kits: id<GoodId>(2), freight: id<GoodId>(3), seats: id<GoodId>(4),
  trained: id<GoodId>(5), crop: id<GoodId>(6),
} as const;
/** Sites. */
export const SITE = {
  fields: id<SiteId>(0), barn: id<SiteId>(1), plainHomes: id<SiteId>(2), quay: id<SiteId>(3), store: id<SiteId>(4),
  harbourHomes: id<SiteId>(5), kitchen: id<SiteId>(6), school: id<SiteId>(7), fishSheds: id<SiteId>(8),
  kitShop: id<SiteId>(9), worksGardens: id<SiteId>(10), yard: id<SiteId>(11), junctionGardens: id<SiteId>(12),
} as const;
/** Processes. */
export const PROCESS = {
  sow: id<ProcessId>(0), harvest: id<ProcessId>(1), tendLand: id<ProcessId>(2), dampLoss: id<ProcessId>(3),
  turnGrain: id<ProcessId>(4), runDryer: id<ProcessId>(5), cookAtHome: id<ProcessId>(6), kitchen: id<ProcessId>(7),
  workQuay: id<ProcessId>(8), unloadByHand: id<ProcessId>(9), unloadTrained: id<ProcessId>(10),
  benchClass: id<ProcessId>(11), workshopClass: id<ProcessId>(12), workFish: id<ProcessId>(13),
  kitByHand: id<ProcessId>(14), kitWithJig: id<ProcessId>(15), refit: id<ProcessId>(16), gardens: id<ProcessId>(17),
  runYard: id<ProcessId>(18),
} as const;
/** The one trade. */
export const SKILL = { trained: id<SkillId>(0) } as const;
/** Population groups. */
export const GROUP = {
  fieldCrews: id<GroupId>(0), barnCrews: id<GroupId>(1), dockers: id<GroupId>(2), fishCrews: id<GroupId>(3),
  instructors: id<GroupId>(4), fitters: id<GroupId>(5), worksGardeners: id<GroupId>(6), railCrews: id<GroupId>(7),
  junctionGardeners: id<GroupId>(8),
} as const;
/** The three arms of the line; all meet in Rewari. */
export const PATH = { plainLine: id<PathId>(0), harbourLine: id<PathId>(1), worksBranch: id<PathId>(2) } as const;
/** The timetable. */
export const SERVICE = {
  grainTrain: id<ServiceId>(0), morningTrain: id<ServiceId>(1), worksFreight: id<ServiceId>(2), plainMixed: id<ServiceId>(3),
} as const;
/** Technique cards. */
export const TECHNIQUE = {
  oldShed: id<TechniqueId>(0), repairedShed: id<TechniqueId>(1), handUnloading: id<TechniqueId>(2),
  trainedUnloading: id<TechniqueId>(3), commonKitchen: id<TechniqueId>(4), benchClass: id<TechniqueId>(5),
  workshop: id<TechniqueId>(6), kitByHand: id<TechniqueId>(7), jig: id<TechniqueId>(8),
} as const;
/** Opening orders. The kits of the four years follow one another from kitYear1. */
export const ORDER = {
  grain: id<OrderId>(0), instructor: id<OrderId>(1), kitYear1: id<OrderId>(2), kitYear2: id<OrderId>(3),
  kitYear3: id<OrderId>(4), kitYear4: id<OrderId>(5),
} as const;

const KIT = id<KitTypeId>(0);
const FREIGHT_CARBON = id<StockId>(0);
const LENGTH: Length = { roundsPerYear: 4, years: 4, planPeriodYears: 2 };

const council: Governance = {
  direction: 'council', chosenBy: 'elected', recallable: true, floorShifts: fx(1), incentive: 'none', pieceRates: false,
};

/** Assigned work at a site. */
function assigned(sex: Sex, site: SiteId, shifts: number): RotaLine {
  return { sex, kind: 'assigned', site, process: null, shifts: fx(shifts) };
}
/** Cooking at home, which a common kitchen would end. */
function cooking(sex: Sex, shifts: number): RotaLine {
  return { sex, kind: 'household', site: null, process: PROCESS.cookAtHome, shifts: fx(shifts) };
}
/** The rest of the housework. */
function housework(sex: Sex, shifts: number): RotaLine {
  return { sex, kind: 'household', site: null, process: null, shifts: fx(shifts) };
}
/** Care of children, the old and the sick. */
function care(sex: Sex, shifts: number): RotaLine {
  return { sex, kind: 'care', site: null, process: null, shifts: fx(shifts) };
}

/** A process with nothing special about it. */
function process(p: Pick<ProcessDef, 'id' | 'key' | 'name'> & Partial<ProcessDef>): ProcessDef {
  return { kind: 'work', inputs: [], outputs: [], shifts: [], ecology: [], season: [], takes: 1, trains: [], note: '', ...p };
}
/** General shifts on the rota. */
function anyCrew(shifts: number) {
  return { kind: 'assigned' as const, skill: null, shifts: fx(shifts) };
}
/** Trained crew shifts. */
function trainedCrew(shifts: number) {
  return { kind: 'assigned' as const, skill: SKILL.trained, shifts: fx(shifts) };
}

const noHours = { saved: FIXED_ZERO, build: FIXED_ZERO, staff: FIXED_ZERO, train: FIXED_ZERO, repair: FIXED_ZERO };
const mastered = { startRate: FIXED_ONE, rounds: 0, crews: [], fitterTeaches: false };
/** A card for something that is already there: nothing to fit, nothing to master. */
function card(t: Pick<TechniqueDef, 'id' | 'key' | 'name' | 'processes' | 'makes'> & Partial<TechniqueDef>): TechniqueDef {
  return {
    answer: null, open: true, hours: noHours, weeks: [], pace: 'same', kits: { kitType: null, count: 0 }, energy: [],
    mastery: mastered, operators: { crews: [], trainedAt: null }, upkeep: { partsAt: null, drawingsHeldBy: null, canStopIt: [] },
    ecology: [], materials: [], crewMayChange: true, fitting: null, ...t,
  };
}
/** Row 7 of every kit from Faridabad: its parts, its drawings, and so its hand on the switch. */
const worksHolds = { partsAt: SITE.kitShop, drawingsHeldBy: SEAT.works, canStopIt: [SEAT.works] };
const oneKit = { kitType: KIT, count: 1 };
/** A fitter's visit, or a year's wait for local training (brief 05: "delaying installation a year"). */
const byFitter = { shifts: [trainedCrew(2)], seats: FIXED_ONE, drawingsDelay: 4 }; // tuning: 2 shifts

/** The kit of one plan year. Where it goes is what the game is about. */
function kitOrder(order: OrderId, year: number): OrderDef {
  const fittingRound = roundAt(LENGTH, year, LENGTH.roundsPerYear);
  return {
    id: order,
    title: `The kit of year ${year}`,
    giver: SEAT.works,
    recipient: null,
    terms: {
      kind: 'kit', kitType: KIT, site: null, technique: null, way: 'fitter', custody: 'commonPlan', service: null,
    },
    basis: 'voluntary',
    firstRound: fittingRound,
    lastRound: fittingRound,
    claim: null,
  };
}

/** One entry per round of the year. */
function byRound(...amounts: number[]): Fixed[] {
  return amounts.map(fx);
}

/** The first scenario. */
export const corridor: Scenario = {
  key: 'corridor',
  version: 1,
  title: 'Eight loads for ten (no map)',
  premise:
    'The first, smaller version of Grain for Mumbai: no map, only the tables of stores, trains and working weeks. Punjab can spare eight of the ten trainloads of grain Mumbai eats, and each year you choose the one workplace that gets new machines.',
  mode: 'scenario',
  length: LENGTH,

  seats: [
    {
      id: SEAT.plain, key: 'plain', name: 'Punjab', regions: [REGION.plain], openingLine: id<LineId>(2),
      gives: 'Grain.',
      contradiction: 'The harvest that feeds others is grown from the seed it must keep back.',
      firstYear: [
        ['Ten trainloads owed, eight to spare', 'Of 20 trainloads in the barn, two rot in the old shed, six are your own meals and four are seed.'],
        ['Four trainloads of seed are sown', 'Each gives five trainloads at the harvest. Seed sent to Mumbai is not sown.'],
        ['Agree to send eight', 'Grain you agree to send is no longer taken by order. Mumbai cooks ten trainloads a year at home.'],
        ['One machine kit a year', 'A kit is the machines for one workplace. It can repair your drying shed and save two trainloads a year.'],
      ],
      earlySuccess: 'First lower the grain delivery to eight trainloads and sign it. Then nothing is taken from you by order, and the seed stays.',
      firstSite: SITE.barn,
    },
    {
      id: SEAT.harbour, key: 'harbour', name: 'Mumbai', regions: [REGION.harbour], openingLine: id<LineId>(1),
      gives: 'Trained crews.',
      contradiction: 'It ate by a right it no longer has. Its women work the longest week of all.',
      firstYear: [
        ['Ten trainloads eaten, eight can come', 'Mumbai cooks ten trainloads of grain a year. Punjab can spare eight.'],
        ['The longest week is worked here', 'Women of the fish and net crews work 12 shifts of six hours a week. Seven are unpaid.'],
        ['The school trains one crew a year', 'Its instructor comes from Faridabad by train. That train has one seat.'],
        ['One machine kit a year', 'With it a common kitchen feeds the same people on eight trainloads, and saves women here 6 shifts of cooking a week.'],
      ],
      earlySuccess: 'The aim of the first year: everyone here eats, on the eight trainloads Punjab can spare.',
      firstSite: SITE.quay,
    },
    {
      id: SEAT.works, key: 'works', name: 'Faridabad', regions: [REGION.works], openingLine: id<LineId>(0),
      gives: 'Machine kits.',
      contradiction: 'Whoever gets its machines then depends on it for parts and drawings.',
      firstYear: [
        ['One machine kit a year', 'A kit is the machines for one workplace. It takes three rounds and 20 shifts of work a week.'],
        ['Four sites could use it', 'Punjab\'s drying shed, Mumbai\'s kitchen, the school, or your own shop, to build later kits with less work.'],
        ['One seat on your train', 'Each round it carries the fitter who installs the kit, or the school\'s instructor. It cannot carry both.'],
        ['Choose where the kit goes', 'That site then depends on your parts and your drawings. The others wait a year.'],
      ],
      earlySuccess: 'First choose where the first kit goes. That place gains this year, and the others wait for the next kit.',
      firstSite: SITE.kitShop,
    },
    {
      id: SEAT.junction, key: 'junction', name: 'Rewari', regions: [REGION.junction], openingLine: id<LineId>(4),
      gives: 'The timetable and a spare crew.',
      contradiction: 'It decides which train goes first. The other one is late.',
      firstYear: [
        ['Four trainloads in the first round', 'The track to Mumbai has room for five a round, so one place is left over.'],
        ['You decide which train goes first', 'The morning passenger train goes first. A grain train sent at the same time of day can leave its last wagon behind.'],
        ['A trained crew to spare', 'Lent to Mumbai, it unloads the grain in half the shifts.'],
        ['The kit travels on your track', 'It takes the room of one trainload, and its fitter takes a seat. The school\'s instructor needs the same seat.'],
      ],
      earlySuccess: 'First open the timetable and see which trains leave at the same time of day. One of each pair arrives late.',
      firstSite: SITE.yard,
    },
  ],
  lines: LINES,

  regions: [
    {
      id: REGION.plain, key: 'plain', name: 'Punjab', seat: SEAT.plain, inheritance: 'drained', nationalities: [],
      tenure: [{ form: 'cooperative', share: FIXED_ONE }], localStocks: [], at: { x: -4000, y: 1500 }, globe: null,
    },
    {
      id: REGION.harbour, key: 'harbour', name: 'Mumbai', seat: SEAT.harbour, inheritance: 'formerCore', nationalities: [],
      tenure: [{ form: 'public', share: FIXED_ONE }], localStocks: [], at: { x: 4000, y: -500 }, globe: null,
    },
    {
      id: REGION.works, key: 'works', name: 'Faridabad', seat: SEAT.works, inheritance: 'mixed', nationalities: [],
      tenure: [{ form: 'public', share: FIXED_ONE }], localStocks: [], at: { x: -500, y: -2500 }, globe: null,
    },
    {
      id: REGION.junction, key: 'junction', name: 'Rewari', seat: SEAT.junction, inheritance: 'mixed', nationalities: [],
      tenure: [{ form: 'public', share: FIXED_ONE }], localStocks: [], at: { x: 0, y: 0 }, globe: null,
    },
  ],

  sites: [
    {
      id: SITE.fields, key: 'fields', name: 'The fields', region: REGION.plain, kind: 'farm',
      capacity: [
        { process: PROCESS.sow, runs: fx(4) }, { process: PROCESS.harvest, runs: fx(4) }, { process: PROCESS.tendLand, runs: fx(4) },
      ],
      kitSlots: 0, techniques: [], openingTechnique: null, stock: [], reserves: [], governance: council, at: { x: -4600, y: 2100 },
    },
    {
      id: SITE.barn, key: 'barn', name: 'Barn and drying shed', region: REGION.plain, kind: 'store', capacity: [], kitSlots: 1,
      techniques: [TECHNIQUE.oldShed, TECHNIQUE.repairedShed], openingTechnique: TECHNIQUE.oldShed,
      stock: [{ good: GOOD.grain, amount: fx(20) }], // tuning: 20, 2 lost, 6 eaten, 4 sown
      reserves: [{ good: GOOD.grain, amount: fx(4), purpose: 'seed' }], governance: council, at: { x: -3900, y: 1500 },
    },
    {
      id: SITE.plainHomes, key: 'plainHomes', name: 'Village homes', region: REGION.plain, kind: 'homes',
      capacity: [{ process: PROCESS.cookAtHome, runs: fx(6) }],
      kitSlots: 0, techniques: [], openingTechnique: null, stock: [], reserves: [], governance: council, at: { x: -4300, y: 1000 },
    },
    {
      id: SITE.quay, key: 'quay', name: 'The quay', region: REGION.harbour, kind: 'port', capacity: [], kitSlots: 0,
      techniques: [TECHNIQUE.handUnloading, TECHNIQUE.trainedUnloading], openingTechnique: TECHNIQUE.handUnloading,
      stock: [{ good: GOOD.grain, amount: fx(2.5) }], // tuning: the first round's cooking, already unloaded
      reserves: [], governance: council, at: { x: 4300, y: -700 },
    },
    {
      id: SITE.store, key: 'store', name: 'Emergency store', region: REGION.harbour, kind: 'store', capacity: [], kitSlots: 0,
      techniques: [], openingTechnique: null, stock: [{ good: GOOD.grain, amount: fx(2) }],
      reserves: [{ good: GOOD.grain, amount: fx(2), purpose: 'emergency' }], governance: council, at: { x: 4100, y: -300 },
    },
    {
      id: SITE.harbourHomes, key: 'harbourHomes', name: 'Mumbai homes', region: REGION.harbour, kind: 'homes',
      capacity: [{ process: PROCESS.cookAtHome, runs: fx(10) }],
      kitSlots: 0, techniques: [], openingTechnique: null, stock: [], reserves: [], governance: council, at: { x: 3700, y: -100 },
    },
    {
      id: SITE.kitchen, key: 'kitchen', name: 'Common kitchen', region: REGION.harbour, kind: 'kitchen', capacity: [], kitSlots: 1,
      techniques: [TECHNIQUE.commonKitchen], openingTechnique: null, stock: [], reserves: [], governance: council,
      at: { x: 4000, y: -600 },
    },
    {
      id: SITE.school, key: 'school', name: 'School and workshop', region: REGION.harbour, kind: 'school', capacity: [], kitSlots: 1,
      techniques: [TECHNIQUE.benchClass, TECHNIQUE.workshop], openingTechnique: TECHNIQUE.benchClass, stock: [], reserves: [],
      governance: council, at: { x: 3600, y: -700 },
    },
    {
      id: SITE.fishSheds, key: 'fishSheds', name: 'Fish and net sheds', region: REGION.harbour, kind: 'works',
      capacity: [{ process: PROCESS.workFish, runs: fx(1) }],
      kitSlots: 0, techniques: [], openingTechnique: null, stock: [], reserves: [], governance: council, at: { x: 4600, y: -200 },
    },
    {
      id: SITE.kitShop, key: 'kitShop', name: 'Kit shop', region: REGION.works, kind: 'works',
      capacity: [{ process: PROCESS.refit, runs: fx(1) }], kitSlots: 1,
      techniques: [TECHNIQUE.kitByHand, TECHNIQUE.jig], openingTechnique: TECHNIQUE.kitByHand, stock: [], reserves: [],
      governance: council, at: { x: -500, y: -2500 },
    },
    {
      id: SITE.worksGardens, key: 'worksGardens', name: 'Faridabad gardens and canteen', region: REGION.works, kind: 'farm',
      capacity: [{ process: PROCESS.gardens, runs: fx(6) }],
      kitSlots: 0, techniques: [], openingTechnique: null, stock: [], reserves: [], governance: council, at: { x: -1000, y: -2900 },
    },
    {
      id: SITE.yard, key: 'yard', name: 'Rail yard, Rewari', region: REGION.junction, kind: 'yard',
      capacity: [{ process: PROCESS.runYard, runs: fx(1) }],
      kitSlots: 0, techniques: [], openingTechnique: null, stock: [], reserves: [], governance: council, at: { x: 0, y: 0 },
    },
    {
      id: SITE.junctionGardens, key: 'junctionGardens', name: 'Rewari gardens and canteen', region: REGION.junction, kind: 'farm',
      capacity: [{ process: PROCESS.gardens, runs: fx(4) }],
      kitSlots: 0, techniques: [], openingTechnique: null, stock: [], reserves: [], governance: council, at: { x: 300, y: 500 },
    },
  ],

  goods: [
    { id: GOOD.grain, key: 'grain', name: 'Grain', unit: 'trainload', short: 'load', sector: 'land', lasts: 'stored', source: 'process', onSheet: true, freeAtStart: false, meansOfProduction: false, tradedAtStart: false },
    { id: GOOD.meals, key: 'meals', name: 'Meals', unit: 'share of a district\'s meals for a round', short: 'share', sector: 'consumption', lasts: 'round', source: 'process', onSheet: true, freeAtStart: false, meansOfProduction: false, tradedAtStart: false },
    { id: GOOD.kits, key: 'kits', name: 'Machine kits', unit: 'kit', short: 'kit', sector: 'machineBuilding', lasts: 'stored', source: 'process', onSheet: true, freeAtStart: false, meansOfProduction: true, tradedAtStart: false },
    { id: GOOD.freight, key: 'freight', name: 'Freight slots', unit: 'room for one load for a round', short: 'slot', sector: 'services', lasts: 'round', source: 'freightSlots', onSheet: true, freeAtStart: false, meansOfProduction: false, tradedAtStart: false },
    { id: GOOD.seats, key: 'seats', name: 'Passenger seats', unit: 'party of travellers', short: 'seat', sector: 'services', lasts: 'round', source: 'passengerSeats', onSheet: true, freeAtStart: true, meansOfProduction: false, tradedAtStart: false },
    { id: GOOD.trained, key: 'trained', name: 'Trained crew shifts', unit: 'shift a week', short: 'shift', sector: 'services', lasts: 'round', source: 'trainedShifts', onSheet: true, freeAtStart: false, meansOfProduction: false, tradedAtStart: false },
    { id: GOOD.crop, key: 'crop', name: 'Crop in the ground', unit: 'field sown with one load', short: 'field', sector: 'land', lasts: 'stored', source: 'process', onSheet: false, freeAtStart: false, meansOfProduction: false, tradedAtStart: false },
  ],

  processes: [
    process({
      id: PROCESS.sow, key: 'sow', name: 'Sow and tend the crop', inputs: [{ good: GOOD.grain, amount: fx(1) }],
      outputs: [{ good: GOOD.crop, amount: fx(1) }], shifts: [anyCrew(5)], season: [2], takes: 2,
      note: 'Uses the seed reserve. Each load sown gives five loads at harvest.',
    }),
    process({
      id: PROCESS.harvest, key: 'harvest', name: 'Harvest', inputs: [{ good: GOOD.crop, amount: fx(1) }],
      outputs: [{ good: GOOD.grain, amount: fx(5) }], shifts: [anyCrew(5)], season: [4], // tuning: five for one
      note: 'In store when the next year starts.',
    }),
    process({
      id: PROCESS.tendLand, key: 'tendLand', name: 'Drains and hedges', shifts: [anyCrew(5)], season: [1],
      note: 'Winter work that keeps the land in good condition. It makes no goods.',
    }),
    process({
      id: PROCESS.dampLoss, key: 'dampLoss', name: 'Damp in the shed', kind: 'loss',
      inputs: [{ good: GOOD.grain, amount: fx(2) }], season: [1], note: 'Two loads spoil every winter.',
    }),
    process({ id: PROCESS.turnGrain, key: 'turnGrain', name: 'Turn the grain by hand', shifts: [anyCrew(15)] }), // tuning
    process({ id: PROCESS.runDryer, key: 'runDryer', name: 'Run the dryer', shifts: [anyCrew(12)] }), // tuning
    process({
      id: PROCESS.cookAtHome, key: 'cookAtHome', name: 'Cook at home', kind: 'household',
      inputs: [{ good: GOOD.grain, amount: fx(0.25) }], outputs: [{ good: GOOD.meals, amount: fx(1) }],
      shifts: [{ kind: 'household', skill: null, shifts: fx(0.6) }],
      note: 'Six unpaid shifts a week in Mumbai, on no work plan.',
    }),
    process({
      id: PROCESS.kitchen, key: 'kitchen', name: 'Cook in common', inputs: [{ good: GOOD.grain, amount: fx(0.2) }],
      outputs: [{ good: GOOD.meals, amount: fx(1) }], shifts: [anyCrew(0.2)],
      note: 'The same meals from a fifth less grain, with two public shifts a week in place of six at home.',
    }),
    process({
      id: PROCESS.workQuay, key: 'workQuay', name: 'Work the quay', shifts: [anyCrew(14)], // tuning
      note: 'Work on ships and in stores that this scenario does not count.',
    }),
    process({ id: PROCESS.unloadByHand, key: 'unloadByHand', name: 'Unload by hand', shifts: [anyCrew(6)] }), // tuning
    process({
      id: PROCESS.unloadTrained, key: 'unloadTrained', name: 'Unload with a trained crew', shifts: [trainedCrew(1), anyCrew(2)], // tuning
    }),
    process({
      id: PROCESS.benchClass, key: 'benchClass', name: 'Class at the bench', inputs: [{ good: GOOD.seats, amount: fx(1) }],
      shifts: [trainedCrew(8), anyCrew(2)], trains: [{ skill: SKILL.trained, crews: fx(0.25) }], // tuning
      note: 'The train seat is for the instructor from Faridabad. Without it there is no class. One crew is trained in a year.',
    }),
    process({
      id: PROCESS.workshopClass, key: 'workshopClass', name: 'Class in the workshop', inputs: [{ good: GOOD.seats, amount: fx(1) }],
      shifts: [trainedCrew(8), anyCrew(2)], trains: [{ skill: SKILL.trained, crews: fx(0.5) }],
      note: 'Twice the trainees in the same class.',
    }),
    process({
      id: PROCESS.workFish, key: 'workFish', name: 'Work the catch and the nets', shifts: [anyCrew(20)], // tuning
      note: 'What they make goes to the whole coast. This scenario does not count it.',
    }),
    process({
      id: PROCESS.kitByHand, key: 'kitByHand', name: 'Build a kit', outputs: [{ good: GOOD.kits, amount: fx(1) }],
      shifts: [trainedCrew(5), anyCrew(15)], season: [1], takes: 3, // tuning
      note: 'Three rounds\' work, ready for the fitting round.',
    }),
    process({
      id: PROCESS.kitWithJig, key: 'kitWithJig', name: 'Build a kit on the jig', outputs: [{ good: GOOD.kits, amount: fx(1) }],
      shifts: [trainedCrew(5), anyCrew(14)], season: [1], takes: 3,
      note: 'One shift a week less for every kit after it.',
    }),
    process({
      id: PROCESS.refit, key: 'refit', name: 'Refit the shop', shifts: [anyCrew(18)], season: [4], // tuning
      note: 'Leaves two trained shifts for the fitter who travels with the kit.',
    }),
    process({
      id: PROCESS.gardens, key: 'gardens', name: 'Gardens and canteen', outputs: [{ good: GOOD.meals, amount: fx(1) }],
      shifts: [anyCrew(3)], // tuning
      note: 'Feeds the district from its own land. No grain from the line.',
    }),
    process({ id: PROCESS.runYard, key: 'runYard', name: 'Run the yard and the trains', shifts: [anyCrew(15)] }), // tuning
  ],

  skills: [{ id: SKILL.trained, key: 'trained', name: 'Trained crew', good: GOOD.trained, shiftsPerCrew: fx(5) }],

  // Every number in the weeks is tuning, except that Mumbai cooks six
  // shifts at home. The fish crews' women work the longest week: 36 shifts for
  // three crews, 12 each. To cut it by one, they must be rid of three.
  groups: [
    {
      id: GROUP.fieldCrews, key: 'fieldCrews', name: 'Field crews', region: REGION.plain, crews: { women: fx(2), men: fx(2) }, dependants: fx(3), skills: [],
      week: [
        assigned('women', SITE.fields, 10), cooking('women', 1.6), housework('women', 3), care('women', 5.4),
        assigned('men', SITE.fields, 10), housework('men', 4), care('men', 2),
      ],
      needs: [{ good: GOOD.meals, perRound: fx(3), floor: fx(3) }], division: null, access: [],
    },
    {
      id: GROUP.barnCrews, key: 'barnCrews', name: 'Barn crews', region: REGION.plain, crews: { women: fx(2), men: fx(1) }, dependants: fx(2), skills: [],
      week: [
        assigned('women', SITE.barn, 10), cooking('women', 2), housework('women', 4), care('women', 5),
        assigned('men', SITE.barn, 5), housework('men', 1), care('men', 1),
      ],
      needs: [{ good: GOOD.meals, perRound: fx(3), floor: fx(3) }], division: null, access: [],
    },
    {
      id: GROUP.dockers, key: 'dockers', name: 'Dockers', region: REGION.harbour, crews: { women: fx(1), men: fx(3) }, dependants: fx(3), skills: [],
      week: [
        assigned('women', SITE.quay, 5), cooking('women', 2), housework('women', 2), care('women', 2),
        assigned('men', SITE.quay, 15), housework('men', 6), care('men', 3),
      ],
      needs: [{ good: GOOD.meals, perRound: fx(4), floor: fx(4) }], division: null, access: [],
    },
    {
      id: GROUP.fishCrews, key: 'fishCrews', name: 'Fish and net crews', region: REGION.harbour, crews: { women: fx(3), men: fx(1) }, dependants: fx(4), skills: [],
      week: [
        assigned('women', SITE.fishSheds, 15), cooking('women', 4), housework('women', 8), care('women', 9),
        assigned('men', SITE.fishSheds, 5), housework('men', 2), care('men', 1),
      ],
      needs: [{ good: GOOD.meals, perRound: fx(4), floor: fx(4) }], division: null, access: [],
    },
    {
      id: GROUP.instructors, key: 'instructors', name: 'Instructors', region: REGION.harbour, crews: { women: fx(1), men: fx(1) }, dependants: fx(1),
      skills: [{ skill: SKILL.trained, crews: fx(2) }],
      week: [
        assigned('women', SITE.school, 5), housework('women', 2), care('women', 3),
        assigned('men', SITE.school, 5), housework('men', 2), care('men', 1),
      ],
      needs: [{ good: GOOD.meals, perRound: fx(2), floor: fx(2) }], division: null, access: [],
    },
    {
      id: GROUP.fitters, key: 'fitters', name: 'Fitters', region: REGION.works, crews: { women: fx(1), men: fx(3) }, dependants: fx(3),
      skills: [{ skill: SKILL.trained, crews: fx(2) }],
      week: [
        assigned('women', SITE.kitShop, 5), housework('women', 2), care('women', 3),
        assigned('men', SITE.kitShop, 15), housework('men', 6), care('men', 3),
      ],
      needs: [{ good: GOOD.meals, perRound: fx(3), floor: fx(3) }], division: null, access: [],
    },
    {
      id: GROUP.worksGardeners, key: 'worksGardeners', name: 'Faridabad garden crews', region: REGION.works, crews: { women: fx(2), men: fx(2) }, dependants: fx(3), skills: [],
      week: [
        assigned('women', SITE.worksGardens, 10), housework('women', 6), care('women', 5),
        assigned('men', SITE.worksGardens, 10), housework('men', 4), care('men', 2),
      ],
      needs: [{ good: GOOD.meals, perRound: fx(3), floor: fx(3) }], division: null, access: [],
    },
    {
      id: GROUP.railCrews, key: 'railCrews', name: 'Rail crews', region: REGION.junction, crews: { women: fx(1), men: fx(2) }, dependants: fx(2), skills: [],
      week: [
        assigned('women', SITE.yard, 5), housework('women', 3), care('women', 2),
        assigned('men', SITE.yard, 10), housework('men', 4), care('men', 2),
      ],
      needs: [{ good: GOOD.meals, perRound: fx(2), floor: fx(2) }], division: null, access: [],
    },
    {
      id: GROUP.junctionGardeners, key: 'junctionGardeners', name: 'Rewari garden and unloading crews', region: REGION.junction,
      crews: { women: fx(2), men: fx(1) }, dependants: fx(2), skills: [{ skill: SKILL.trained, crews: fx(1) }],
      week: [
        assigned('women', SITE.junctionGardens, 10), housework('women', 5), care('women', 6),
        assigned('men', SITE.junctionGardens, 5), housework('men', 2), care('men', 1),
      ],
      needs: [{ good: GOOD.meals, perRound: fx(2), floor: fx(2) }], division: null, access: [],
    },
  ],

  paths: [
    {
      id: PATH.plainLine, key: 'plainLine', name: 'Punjab line', kind: 'rail', ends: [REGION.plain, REGION.junction],
      freightSlots: fx(5), passengerSeats: fx(1), ecologyPerSlot: [{ stock: FREIGHT_CARBON, amount: FIXED_ONE }], // tuning
    },
    {
      id: PATH.harbourLine, key: 'harbourLine', name: 'Mumbai line', kind: 'rail', ends: [REGION.junction, REGION.harbour],
      freightSlots: fx(5), passengerSeats: fx(1), ecologyPerSlot: [{ stock: FREIGHT_CARBON, amount: FIXED_ONE }], // tuning
    },
    {
      id: PATH.worksBranch, key: 'worksBranch', name: 'Faridabad branch', kind: 'rail', ends: [REGION.works, REGION.junction],
      freightSlots: fx(1), passengerSeats: fx(1), ecologyPerSlot: [{ stock: FREIGHT_CARBON, amount: FIXED_ONE }], // tuning
    },
  ],
  // The Works branch has one seat a round, whichever train takes it: the
  // fitter's or the instructor's.
  services: [
    {
      id: SERVICE.grainTrain, key: 'grainTrain', name: 'Grain train', route: [PATH.plainLine, PATH.harbourLine],
      from: REGION.plain, to: REGION.harbour, window: 0, freightSlots: fx(4), passengerSeats: FIXED_ZERO, priority: false, // tuning
    },
    {
      id: SERVICE.morningTrain, key: 'morningTrain', name: 'Morning passenger train', route: [PATH.worksBranch, PATH.harbourLine],
      from: REGION.works, to: REGION.harbour, window: 1, freightSlots: FIXED_ZERO, passengerSeats: fx(1), priority: true, // tuning
    },
    {
      id: SERVICE.worksFreight, key: 'worksFreight', name: 'Faridabad freight', route: [PATH.worksBranch, PATH.harbourLine],
      from: REGION.works, to: REGION.harbour, window: 2, freightSlots: fx(1), passengerSeats: FIXED_ZERO, priority: false, // tuning
    },
    {
      id: SERVICE.plainMixed, key: 'plainMixed', name: 'Punjab mixed train', route: [PATH.worksBranch, PATH.plainLine],
      from: REGION.works, to: REGION.plain, window: 2, freightSlots: fx(1), passengerSeats: fx(1), priority: false, // tuning
    },
  ],

  techniques: [
    card({
      id: TECHNIQUE.oldShed, key: 'oldShed', name: 'The old drying shed',
      processes: [{ process: PROCESS.dampLoss, runs: FIXED_ONE }, { process: PROCESS.turnGrain, runs: FIXED_ONE }],
      makes: { goods: [], forRegions: [REGION.plain], need: 'Keeps the year\'s grain, less two loads.' },
    }),
    card({
      id: TECHNIQUE.repairedShed, key: 'repairedShed', name: 'Repair the drying shed', answer: 'holdOutput',
      processes: [{ process: PROCESS.runDryer, runs: FIXED_ONE }],
      makes: { goods: [GOOD.grain], forRegions: [REGION.plain, REGION.harbour], need: 'Two loads a year that now rot.' },
      hours: { saved: fx(15), build: fx(2), staff: fx(12), train: FIXED_ZERO, repair: FIXED_ZERO },
      kits: oneKit, upkeep: worksHolds, fitting: byFitter,
    }),
    card({
      id: TECHNIQUE.handUnloading, key: 'handUnloading', name: 'Unloading by hand',
      processes: [{ process: PROCESS.workQuay, runs: FIXED_ONE }, { process: PROCESS.unloadByHand, runs: FIXED_ONE }],
      makes: { goods: [], forRegions: [REGION.harbour], need: 'Unloads the grain.' },
    }),
    card({
      id: TECHNIQUE.trainedUnloading, key: 'trainedUnloading', name: 'Unloading with a trained crew', answer: 'holdTechnique',
      processes: [{ process: PROCESS.workQuay, runs: FIXED_ONE }, { process: PROCESS.unloadTrained, runs: FIXED_ONE }],
      makes: { goods: [], forRegions: [REGION.harbour], need: 'Unloads the grain in half the shifts. It needs no kit.' },
      hours: { ...noHours, saved: fx(6), staff: fx(3) },
      operators: { crews: [{ skill: SKILL.trained, crews: FIXED_ONE }], trainedAt: SITE.school },
    }),
    card({
      id: TECHNIQUE.commonKitchen, key: 'commonKitchen', name: 'Equip the common kitchen', answer: 'holdOutput',
      processes: [{ process: PROCESS.kitchen, runs: fx(10) }],
      makes: { goods: [GOOD.meals], forRegions: [REGION.harbour], need: 'Every meal in Mumbai, from eight loads a year.' },
      hours: { saved: fx(6), build: fx(2), staff: fx(2), train: FIXED_ZERO, repair: FIXED_ZERO },
      weeks: [
        { group: GROUP.dockers, sex: 'women', change: fx(-2) }, { group: GROUP.fishCrews, sex: 'women', change: fx(-4) },
      ],
      kits: oneKit,
      mastery: { startRate: fx(0.9), rounds: 1, crews: [{ skill: SKILL.trained, crews: FIXED_ONE }], fitterTeaches: true }, // tuning: 0.9
      operators: { crews: [], trainedAt: SITE.school }, upkeep: worksHolds, fitting: byFitter,
    }),
    card({
      id: TECHNIQUE.benchClass, key: 'benchClass', name: 'Class at the bench',
      processes: [{ process: PROCESS.benchClass, runs: FIXED_ONE }],
      makes: { goods: [GOOD.trained], forRegions: [REGION.harbour], need: 'One trained crew a year.' },
    }),
    card({
      id: TECHNIQUE.workshop, key: 'workshop', name: 'Equip the school workshop', answer: 'spread',
      processes: [{ process: PROCESS.workshopClass, runs: FIXED_ONE }],
      makes: { goods: [GOOD.trained], forRegions: [REGION.harbour, REGION.junction], need: 'Two trained crews a year.' },
      hours: { ...noHours, build: fx(2) }, kits: oneKit, upkeep: worksHolds, fitting: byFitter,
    }),
    card({
      id: TECHNIQUE.kitByHand, key: 'kitByHand', name: 'Kits built by hand',
      processes: [{ process: PROCESS.kitByHand, runs: FIXED_ONE }],
      makes: { goods: [GOOD.kits], forRegions: [], need: 'One kit a year for the line.' },
    }),
    card({
      id: TECHNIQUE.jig, key: 'jig', name: 'Keep the kit and build a jig', answer: 'concentrate',
      processes: [{ process: PROCESS.kitWithJig, runs: FIXED_ONE }],
      makes: { goods: [GOOD.kits], forRegions: [], need: 'The same kit a year, for a shift a week less.' },
      hours: { saved: fx(20), build: fx(2), staff: fx(19), train: FIXED_ZERO, repair: FIXED_ZERO },
      kits: oneKit, upkeep: worksHolds, fitting: { ...byFitter, seats: FIXED_ZERO, drawingsDelay: 0 },
    }),
  ],
  kitTypes: [{ id: KIT, key: 'kit', name: 'Machine kit', good: GOOD.kits, freightSlots: FIXED_ONE }],

  orders: [
    {
      id: ORDER.grain, title: 'Grain for Mumbai', giver: SEAT.plain, recipient: SEAT.harbour,
      terms: {
        kind: 'delivery', good: GOOD.grain, from: REGION.plain, to: REGION.harbour, service: SERVICE.grainTrain,
        byRound: byRound(4, 3, 3, 0), // tuning: how the ten fall over the year
      },
      basis: 'compulsory', firstRound: 0, lastRound: null, claim: id<ClaimId>(0),
    },
    {
      id: ORDER.instructor, title: 'An instructor for the school', giver: SEAT.works, recipient: SEAT.harbour,
      terms: {
        kind: 'travel', who: 'instructor', from: REGION.works, to: REGION.harbour, service: SERVICE.morningTrain,
        byRound: byRound(1, 1, 1, 1), // tuning
      },
      basis: 'voluntary', firstRound: 0, lastRound: null, claim: null,
    },
    kitOrder(ORDER.kitYear1, 1),
    kitOrder(ORDER.kitYear2, 2),
    kitOrder(ORDER.kitYear3, 3),
    kitOrder(ORDER.kitYear4, 4),
  ],

  stocks: [
    {
      id: FREIGHT_CARBON, key: 'freightCarbon', name: 'Freight budget', unit: 'load over one stretch of line', regions: [],
      counts: 'yearlyBudget', opening: FIXED_ZERO, limit: fx(24), dangerIs: 'above', irreversible: null, recovery: FIXED_ZERO, // tuning
      byFinalUse: true, source: 'invented',
    },
  ],
  claims: [
    {
      id: id<ClaimId>(0), name: 'Mumbai\'s draw', from: REGION.plain, to: REGION.harbour,
      perYear: [{ good: GOOD.grain, amount: fx(10) }], endedAtStart: true,
    },
  ],
  offices: [],
  powers: [
    {
      id: id<PowerId>(0), name: 'Emergency dispatch', functions: ['compulsoryDelivery', 'requisition'],
      delayedCost: 'When a train would leave short, it is filled from the reserves and then from the seed. Each load of seed taken means 5 loads less at the next harvest, unless other grain is sown.', coerciveReach: FIXED_ONE, openingMandate: null, // tuning
    },
  ],
  forces: [],
  bands: [],
  causes: [],
  proposals: [
    {
      key: 'westGate', site: SITE.quay, from: 'workers',
      text: 'Open the west gate and unload the last wagon by hand while the passenger train stands.',
      when: { kind: 'wagonWaits', service: SERVICE.grainTrain }, shifts: fx(1), // tuning
      effect: { kind: 'clearsWaitingWagon', service: SERVICE.grainTrain },
    },
  ],

  socialProduct: null,
  planning: {
    reach: 'handBalances', access: { read: true, addVariable: false, tableRival: true },
    passes: 4, reportLag: 0, reportLean: FIXED_ZERO, // tuning
  },
  congress: {
    firstYear: 2, everyYears: 2, beforeRound: 4, sessions: 1, votingRule: 'onePerDelegation', alternatives: 1,
    amendmentsPerSeat: 1, thesesPerSeat: 1,
  },
  win: {
    through: { kind: 'years', years: [3, 4] },
    conditions: [
      { kind: 'needMet', good: GOOD.meals },
      { kind: 'reserveKept', site: SITE.barn, good: GOOD.grain, amount: fx(4) },
      { kind: 'insideLimits', stocks: [FREIGHT_CARBON] },
      { kind: 'longestWeekCut', shifts: FIXED_ONE },
      { kind: 'deliveriesVoluntary' },
      { kind: 'noEmergencyOrders' },
    ],
  },
  defeat: [{ kind: 'mandateFailed' }],
  // Most of these wait for later scenarios; the values are from briefs 05 and 08.
  rules: {
    crewSize: 50, // tuning
    shiftHours: fx(6), // tuning
    windows: ['Night', 'Morning', 'Afternoon'], // tuning
    previewRounds: 8,
    famineAfterRounds: 2,
    famineEndsAfterRounds: 2,
    breakdownEndsAfterRounds: 2,
    followersPerCause: fx(10),
    followersLeaveOver: 2,
    columnStarvesAfter: 2,
    districtWonAfter: 2,
    standingForceReach: fx(2),
    columnWorkShare: fx(0.5),
  },
};
