// The Last Compulsory Delivery on its real ground: grain from the Malwa plain
// of Punjab to Mumbai, 2030 to 2034 (docs/DESIGN.md, "The first playable";
// docs/research/09).
//
// Tuned by playing it: by hand eight loads leave in a year and the game is lost;
// a railhead or a common kitchen, with what each needs beside it, wins
// (tests/sim/grain-routes.ts). Its first two years are worked by hand in
// tests/fixtures/grain-line-worked-example.ts.
//
// The books count only this line's share of the Plain's wheat. The rest is
// pledged elsewhere; that share is invented. What this line can spare may go on
// to other cities or into the store at Borivali (Scenario.spare). One load is 50,000 tonnes, about 19 trains of 2,600 t (brief 09, s. 4).
//
// The plan year runs from April to March:
//   round 1  wheat harvest, the mandis fill        April to June
//   round 2  paddy goes in, the monsoon, the pumps  July to September
//   round 3  paddy comes in, wheat is sown          October to December
//   round 4  the wheat stands; kits are fitted      January to March
//
// The Plain's year on this line, in loads: 13.5 of wheat, and in the autumn 7 of
// rice or 5 of maize and pulses. Of that 2 are sown, 4.6 eaten at home and 0.25 lost
// on the plinths, so some 11.7 to 13.7 are there in an ordinary year. Mumbai eats 10,
// or fewer once it cooks in common, and the rest can go to others. By hand the mandi loads 2 a round, so 8 leave
// (in 2021-22, 0.79 of Punjab's planned trains did). In the first round only 2 are
// on hand beside the seed. How the year divides between the crops is invented.
//
// Every number is `tuning` unless a comment gives its source. Weeks follow brief
// 09, section 6: they are guides, not measurements.
import { roundAt, type Length } from '../calendar';
import { FIXED_ONE, FIXED_ZERO, fx, type Fixed } from '../fixed';
import { id, type ClaimId, type GoodId, type LineId, type OrderId, type PowerId, type ProcessId, type SiteId } from '../ids';
import { LINES } from '../lines';
import { grainLineConditions } from './grain-line-conditions';
import type { GoodDef, GroupDef, OrderDef, ProcessDef, Scenario, ServiceDef, SiteDef, SiteKind, TechniqueDef } from '../scenario';
import type { Governance, Quantity, RotaLine, Sex } from '../terms';
import { GOOD, GROUP, KIT, ORDER, PATH, PROCESS, REGION, SEAT, SERVICE, SITE, SKILL, STOCK, TECHNIQUE } from './grain-line-ids';
import { grainLineMap } from './grain-line-map';

const LENGTH: Length = { roundsPerYear: 4, years: 4, planPeriodYears: 2 };

const council: Governance = {
  direction: 'council', chosenBy: 'elected', recallable: true, floorShifts: fx(1), incentive: 'none', pieceRates: false,
};
const q = (good: GoodId, amount: number): Quantity => ({ good, amount: fx(amount) });
const byRound = (...amounts: number[]): Fixed[] => amounts.map(fx);
const anyCrew = (shifts: number) => ({ kind: 'assigned' as const, skill: null, shifts: fx(shifts) });
const trainedCrew = (shifts: number) => ({ kind: 'assigned' as const, skill: SKILL.trained, shifts: fx(shifts) });

/** One sex's week: assigned shifts by site, then cooking, the rest of the housework, and care. */
function week(sex: Sex, work: [SiteId, number][], cooking: number, housework: number, care: number): RotaLine[] {
  const line = (kind: RotaLine['kind'], site: SiteId | null, process: ProcessId | null, shifts: number): RotaLine => ({ sex, kind, site, process, shifts: fx(shifts) });
  return [
    ...work.map(([site, shifts]) => line('assigned', site, null, shifts)),
    ...(cooking > 0 ? [line('household', null, PROCESS.cookAtHome, cooking)] : []),
    line('household', null, null, housework), line('care', null, null, care),
  ];
}
function group(g: Pick<GroupDef, 'id' | 'key' | 'name' | 'region' | 'week'> & Partial<GroupDef>, women: number, men: number, dependants: number, meals: number): GroupDef {
  return {
    crews: { women: fx(women), men: fx(men) }, dependants: fx(dependants), skills: [], needs: [{ good: GOOD.meals, perRound: fx(meals), floor: fx(meals) }],
    division: null, access: [], ...g,
  };
}
function process(p: Pick<ProcessDef, 'id' | 'key' | 'name'> & Partial<ProcessDef>): ProcessDef {
  return { kind: 'work', inputs: [], outputs: [], shifts: [], ecology: [], season: [], takes: 1, trains: [], note: '', ...p };
}
function good(g: Pick<GoodDef, 'id' | 'key' | 'name' | 'unit' | 'sector'> & Partial<GoodDef>): GoodDef {
  return { lasts: 'stored', source: 'process', onSheet: true, freeAtStart: false, meansOfProduction: false, tradedAtStart: false, ...g };
}
function site(
  s: Pick<SiteDef, 'id' | 'key' | 'name' | 'region'> & Partial<SiteDef>, kind: SiteKind, x: number, y: number, work: [ProcessId, number][] = [], stock: Quantity[] = [],
): SiteDef {
  return {
    // The opening plan floods the paddy; the other crop is there to be chosen.
    kind, capacity: work.map(([p, runs]) => ({ process: p, runs: fx(runs), ...(p === PROCESS.otherCrop ? { idleAtStart: true } : {}) })), kitSlots: 0, techniques: [], openingTechnique: null, stock, reserves: [],
    governance: council, at: { x, y }, ...s,
  };
}
const noHours = { saved: FIXED_ZERO, build: FIXED_ZERO, staff: FIXED_ZERO, train: FIXED_ZERO, repair: FIXED_ZERO };
function card(t: Pick<TechniqueDef, 'id' | 'key' | 'name' | 'processes' | 'makes'> & Partial<TechniqueDef>): TechniqueDef {
  return {
    answer: null, open: true, hours: noHours, weeks: [], pace: 'same', kits: { kitType: null, count: 0 }, energy: [],
    mastery: { startRate: FIXED_ONE, rounds: 0, crews: [], fitterTeaches: false }, operators: { crews: [], trainedAt: null },
    upkeep: { partsAt: null, drawingsHeldBy: null, canStopIt: [] }, ecology: [], materials: [], crewMayChange: true, fitting: null, ...t,
  };
}
const oneKit = { kitType: KIT, count: 1 };
const worksHolds = { partsAt: SITE.kitShop, drawingsHeldBy: SEAT.works, canStopIt: [SEAT.works] };
const byFitter = { shifts: [trainedCrew(2)], seats: FIXED_ONE, drawingsDelay: 4 };
const learns = { startRate: fx(0.9), rounds: 1, crews: [{ skill: SKILL.trained, crews: FIXED_ONE }], fitterTeaches: true };
const trainedOne = [{ skill: SKILL.trained, crews: FIXED_ONE }];

function kitOrder(order: OrderId, year: number): OrderDef {
  const round = roundAt(LENGTH, year, LENGTH.roundsPerYear);
  return {
    id: order, title: `The kit of year ${year}`, giver: SEAT.works, recipient: null,
    terms: { kind: 'kit', kitType: KIT, site: null, technique: null, way: 'fitter', custody: 'commonPlan', service: null },
    basis: 'voluntary', firstRound: round, lastRound: round, claim: null,
  };
}
function train(s: Pick<ServiceDef, 'id' | 'key' | 'name' | 'route' | 'from' | 'to' | 'window'> & Partial<ServiceDef>, freight: number, seats: number): ServiceDef {
  return { freightSlots: fx(freight), passengerSeats: fx(seats), priority: false, ...s };
}
const slotCost = [{ stock: STOCK.freightBudget, amount: FIXED_ONE }];
const publicLand: Scenario['regions'][number]['tenure'] = [{ form: 'public', share: FIXED_ONE }];

/** Punjab to Mumbai. */
export const grainLine: Scenario = {
  key: 'grainLine',
  version: 3,
  title: 'The Last Compulsory Delivery',
  premise:
    'April 2030. An old order, the Schedule, still takes ten loads of grain a year from the Malwa plain for Mumbai, in a good harvest or a bad one. '
    + 'The grain is there, stacked in the open, but only eight loads a year can be put on trains. Two more loads are within reach this month: the seed grain.',
  mode: 'scenario',
  length: LENGTH,

  seats: [
    {
      id: SEAT.plain, key: 'plain', name: 'The Plain', regions: [REGION.plain], openingLine: id<LineId>(2), gives: 'Grain.',
      contradiction: 'It feeds the port with its own water, and those who load the grain do not own the land.',
      firstYear: [
        ['Ten loads are scheduled, eight can leave', 'Landless labourers carry the sacks to the wagons by hand, two loads a round. A siding of 700 metres is the first step to a railhead.'],
        ['Choose what to plant', 'Paddy gives 7 loads and lowers the water table by 0.35 metres. Maize and pulses give 5 loads and lower it by 0.1.'],
        ['Two loads of seed are sown', 'Each can give 6.75 loads of wheat in the spring. Seed that was sent to Mumbai is not sown.'],
        ['One machine kit, two sites', 'Your railhead needs it to load five loads a round. The Harbour needs it for a common kitchen.'],
      ],
      earlySuccess: 'To start: build a siding at the mandi, then sign the grain order at eight loads, so that it stops being compulsory.', firstSite: SITE.mandi,
    },
    {
      id: SEAT.harbour, key: 'harbour', name: 'The Harbour', regions: [REGION.harbour], openingLine: id<LineId>(1), gives: 'The school that trains crews for the whole line.',
      contradiction: 'Its people have a right to eat. Until now the Schedule made the Plain pay for it.',
      firstYear: [
        ['The longest week is worked here', 'Women of the informal settlements work 14 shifts a week, paid and unpaid. A creche in the lanes can be built in one round.'],
        ['The creche can open', 'It takes 5 shifts of care a week off the families near it. It needs 2 shifts a week from public crews.'],
        ['Grain comes in slower than it is eaten', 'Homes here cook 2.5 loads a round. The Plain can load 2 until it has a railhead.'],
        ['One machine kit, two sites', 'A common kitchen on the old mill land needs it, and takes up to 7.5 shifts of cooking a week off the women of the settlements. The Plain wants it for a railhead.'],
      ],
      earlySuccess: 'To start: build a creche on the ground between the lanes, and see whose week gets shorter.', firstSite: SITE.millLand,
    },
    {
      id: SEAT.works, key: 'works', name: 'The Works', regions: [REGION.works], openingLine: id<LineId>(0), gives: 'One machine kit a year, the fitter who knows it, and steel.',
      contradiction: 'Every kit it sends makes someone depend on its parts and its drawings.',
      firstYear: [
        ['Steel is made here and nowhere else', 'You have one load in store and make 1.5 a round. Offer it to a delegation whose site is short.'],
        ['The Plain needs steel for a railhead', 'It takes one load for the frame. Your train to the Plain can carry one load a round.'],
        ['The kit is nearly built', 'It takes three rounds and 20 shifts a week. Trained crews work 5 of them.'],
        ['Choose where the kit goes', 'The Plain wants it for a railhead, the Harbour for a kitchen. One of them waits a year.'],
      ],
      earlySuccess: 'To start: offer steel to a delegation whose building site is short of it.', firstSite: SITE.kitShop,
    },
    {
      id: SEAT.junction, key: 'junction', name: 'The Junction', regions: [REGION.junction], openingLine: id<LineId>(4), gives: 'The timetable, and the gangs who build the line.',
      contradiction: 'Two lines meet here. Whichever train it lets through first, another one waits.',
      firstYear: [
        ['Three loads a round, and no more', 'That is all the single line can carry between Ambala and Saharanpur. You decide which train goes first.'],
        ['The rains reach the line', 'Water can close that stretch until midday, or wash out its bank and leave one slot of three. Your gangs repair it.'],
        ['A passing loop can be ready', 'Begun in the first round, it takes two loads of steel and two rounds. It adds one slot on its own stretch.'],
        ['Fog on the main line', 'It can hold trains between Ludhiana and Ambala until the afternoon. The older line by Bathinda is clear and carries two loads.'],
      ],
      earlySuccess: 'To start: build a passing loop on the stretch of the single line that carries the fewest loads.', firstSite: SITE.yard,
    },
  ],
  lines: LINES,

  // Globe places are the towns themselves: Sangrur, Mumbai, Faridabad, Rewari.
  // Tenure on the Plain: brief 09, T4, gives a third of holdings small with 9% of the area; the split below is the scenario's own.
  regions: [
    {
      id: REGION.plain, key: 'plain', name: 'The Plain', seat: SEAT.plain, inheritance: 'drained', nationalities: [],
      tenure: [{ form: 'smallholder', share: fx(0.7) }, { form: 'cooperative', share: fx(0.2) }, { form: 'unsettled', share: fx(0.1) }],
      localStocks: [STOCK.groundwater], at: { x: -3500, y: 9000 }, globe: { latE4: 302500, lonE4: 758400 },
    },
    { id: REGION.harbour, key: 'harbour', name: 'The Harbour', seat: SEAT.harbour, inheritance: 'formerCore', nationalities: [], tenure: publicLand, localStocks: [], at: { x: -5000, y: -12000 }, globe: { latE4: 189500, lonE4: 728400 } },
    { id: REGION.works, key: 'works', name: 'The Works', seat: SEAT.works, inheritance: 'mixed', nationalities: [], tenure: publicLand, localStocks: [], at: { x: 5000, y: 2000 }, globe: { latE4: 284100, lonE4: 773100 } },
    { id: REGION.junction, key: 'junction', name: 'The Junction', seat: SEAT.junction, inheritance: 'mixed', nationalities: [], tenure: publicLand, localStocks: [], at: { x: 0, y: 0 }, globe: { latE4: 281900, lonE4: 766200 } },
  ],

  sites: [
    site({ id: SITE.fields, key: 'fields', name: 'The fields', region: REGION.plain }, 'farm', -3500, 9500, [[PROCESS.sowWheat, 2], [PROCESS.harvestWheat, 2], [PROCESS.paddy, 1], [PROCESS.otherCrop, 1]], [q(GOOD.crop, 2)]),
    site({ id: SITE.mandi, key: 'mandi', name: 'Mandi and railhead', region: REGION.plain, kitSlots: 1, techniques: [TECHNIQUE.openPlinths, TECHNIQUE.railhead], openingTechnique: TECHNIQUE.openPlinths }, 'store', -3500, 8850, [], [q(GOOD.grain, 3.25), q(GOOD.steelwork, 1.5), q(GOOD.masonry, 2)]),
    // Seed for the five districts is 1.9 loads (brief 09, section 4).
    site({ id: SITE.seedStore, key: 'seedStore', name: 'Seed store', region: REGION.plain, reserves: [{ good: GOOD.grain, amount: fx(2), purpose: 'seed' }] }, 'store', -2450, 8450, [], [q(GOOD.grain, 2)]),
    site({ id: SITE.villages, key: 'villages', name: 'The villages', region: REGION.plain, kitSlots: 1, techniques: [TECHNIQUE.commonKitchen] }, 'homes', -4000, 8450, [[PROCESS.cookAtHome, 5]]),
    site({ id: SITE.canalAndWells, key: 'canalAndWells', name: 'Canal and wells', region: REGION.plain }, 'waterworks', -3700, 9700),
    site({ id: SITE.plainBuilders, key: 'plainBuilders', name: 'Builders\' yard, Plain', region: REGION.plain }, 'works', -2600, 8850, [[PROCESS.masonry, 1]]),
    site({ id: SITE.docks, key: 'docks', name: 'The docks', region: REGION.harbour }, 'port', -4300, -11950, [[PROCESS.workDocks, 1], [PROCESS.unloadByHand, 1]], [q(GOOD.grain, 2.5)]),
    // The depot held 2.7 loads until 2018-19 (brief 09, section 4).
    site({ id: SITE.borivali, key: 'borivali', name: 'Emergency store, Borivali', region: REGION.harbour, reserves: [{ good: GOOD.grain, amount: fx(2), purpose: 'emergency' }] }, 'store', -5500, -12500, [], [q(GOOD.grain, 2)]),
    site({ id: SITE.harbourHomes, key: 'harbourHomes', name: 'Homes of the rationing area', region: REGION.harbour, kitSlots: 1, techniques: [TECHNIQUE.commonKitchen] }, 'homes', -6100, -12200, [[PROCESS.cookAtHome, 10]]),
    site({ id: SITE.millLand, key: 'millLand', name: 'Old mill land', region: REGION.harbour, kitSlots: 1, techniques: [TECHNIQUE.commonKitchen] }, 'kitchen', -5500, -11600, [], [q(GOOD.steelwork, 1), q(GOOD.masonry, 2)]),
    site({ id: SITE.dockSchool, key: 'dockSchool', name: 'Dock school', region: REGION.harbour, techniques: [TECHNIQUE.benchClass], openingTechnique: TECHNIQUE.benchClass }, 'school', -4900, -12350),
    site({ id: SITE.workshops, key: 'workshops', name: 'Small workshops in the lanes', region: REGION.harbour }, 'works', -6300, -11500, [[PROCESS.workshops, 1]]),
    site({ id: SITE.harbourBuilders, key: 'harbourBuilders', name: 'Builders\' yard, Harbour', region: REGION.harbour }, 'works', -6000, -12800, [[PROCESS.masonry, 1]]),
    site({ id: SITE.kitShop, key: 'kitShop', name: 'Kit shop, Faridabad', region: REGION.works, techniques: [TECHNIQUE.kitByHand], openingTechnique: TECHNIQUE.kitByHand }, 'works', 4600, 2350, [[PROCESS.refit, 1], [PROCESS.steelwork, 1]], [q(GOOD.steelwork, 1), q(GOOD.masonry, 2)]),
    site({ id: SITE.worksCanteen, key: 'worksCanteen', name: 'Works canteen', region: REGION.works }, 'kitchen', 5600, 1900, [[PROCESS.localKitchen, 5]]),
    site({ id: SITE.yard, key: 'yard', name: 'Rewari yard', region: REGION.junction }, 'yard', 0, -200, [[PROCESS.runYard, 1]], [q(GOOD.steelwork, 2), q(GOOD.masonry, 2)]),
    site({ id: SITE.colonyCanteen, key: 'colonyCanteen', name: 'Railway colony canteen', region: REGION.junction }, 'kitchen', -350, -600, [[PROCESS.localKitchen, 4]]),
  ],

  goods: [
    good({ id: GOOD.grain, key: 'grain', name: 'Grain', unit: 'load of 50,000 tonnes of wheat, rice or maize and pulses', short: 'load', sector: 'land' }),
    good({ id: GOOD.meals, key: 'meals', name: 'Meals', unit: 'share of a district\'s meals for a round', short: 'share', sector: 'consumption', lasts: 'round' }),
    good({ id: GOOD.kits, key: 'kits', name: 'Machine kits', unit: 'a year of the Works\' spare capacity', short: 'kit', sector: 'machineBuilding', meansOfProduction: true }),
    good({ id: GOOD.freight, key: 'freight', name: 'Freight slots', unit: 'room for one load for a round', short: 'slot', sector: 'services', lasts: 'round', source: 'freightSlots' }),
    good({ id: GOOD.seats, key: 'seats', name: 'Passenger seats', unit: 'party of travellers', short: 'seat', sector: 'services', lasts: 'round', source: 'passengerSeats', freeAtStart: true }),
    good({ id: GOOD.trained, key: 'trained', name: 'Trained crew shifts', unit: 'shift a week', short: 'shift', sector: 'services', lasts: 'round', source: 'trainedShifts' }),
    good({ id: GOOD.crop, key: 'crop', name: 'Wheat in the ground', unit: 'fields sown with one load', short: 'field', sector: 'land', onSheet: false }),
    good({ id: GOOD.steelwork, key: 'steelwork', name: 'Steelwork', unit: 'load of rails, frames and sheeting', short: 'load', sector: 'basicIndustry', onSheet: false, meansOfProduction: true }),
    good({ id: GOOD.masonry, key: 'masonry', name: 'Masonry', unit: 'load of brick, stone and cement', short: 'load', sector: 'basicIndustry', onSheet: false }),
  ],

  processes: [
    process({
      id: PROCESS.sowWheat, key: 'sowWheat', name: 'Sow and water the wheat', inputs: [q(GOOD.grain, 1)], outputs: [q(GOOD.crop, 1)], shifts: [anyCrew(8)], season: [3], takes: 2,
      seedOnly: true,
      ecology: [{ stock: STOCK.groundwater, amount: fx(0.07) }], note: 'Uses the seed grain. With no seed there is no wheat harvest.',
    }),
    process({
      id: PROCESS.harvestWheat, key: 'harvestWheat', name: 'Bring in the wheat', inputs: [q(GOOD.crop, 1)], outputs: [q(GOOD.grain, 6.75)], shifts: [anyCrew(8)], season: [1],
      note: 'What this line can count on after the pledges to other cities. The pledges are invented, and heat in the spring takes a part of it.',
    }),
    // What the summer crops give, what they owe and what each leaves is invented: brief 09 says that both are grown and that maize needs a guarantee, and gives no figure for this line.
    // Brief 09, section 7: the water table falls about 0.49 m a year (the cited page was read on 2026-12-28 and says so). Paddy takes most of it; the split is invented.
    process({ id: PROCESS.paddy, key: 'paddy', name: 'Plant and flood the paddy', outputs: [q(GOOD.grain, 7)], shifts: [anyCrew(16)], season: [2], owed: 'summerCrop', ecology: [{ stock: STOCK.groundwater, amount: fx(0.35) }], note: 'Gives the most to eat, and draws the most water. Weak rains take a part of it.' }),
    process({ id: PROCESS.otherCrop, key: 'otherCrop', name: 'Plant maize and pulses instead', outputs: [q(GOOD.grain, 5)], shifts: [anyCrew(18)], season: [2], owed: 'summerCrop', ecology: [{ stock: STOCK.groundwater, amount: fx(0.1) }], note: 'Gives less to eat, for much less water. The common plan guarantees to take what is grown.' }),
    process({ id: PROCESS.loadByHand, key: 'loadByHand', name: 'Carry sacks to the wagons', shifts: [anyCrew(11)], loads: fx(2), owed: 'loading', note: 'The heaviest work on the Plain, done by those with no land.' }),
    process({ id: PROCESS.coverStacks, key: 'coverStacks', name: 'Cover and uncover the stacks', shifts: [anyCrew(5)], owed: 'covering' }),
    process({ id: PROCESS.plinthLoss, key: 'plinthLoss', name: 'Rain on the plinths', kind: 'loss', inputs: [q(GOOD.grain, 0.25)], season: [2], note: 'Rain spoils little grain. What it stops is the loading of trains.' }),
    process({ id: PROCESS.runRailhead, key: 'runRailhead', name: 'Run the silo and the loader', shifts: [anyCrew(10)], loads: fx(5), owed: 'loading' }),
    process({
      id: PROCESS.cookAtHome, key: 'cookAtHome', name: 'Cook at home', kind: 'household', inputs: [q(GOOD.grain, 0.25)], outputs: [q(GOOD.meals, 1)],
      shifts: [{ kind: 'household', skill: null, shifts: fx(1.5) }], note: 'Unpaid, and on no work plan. Women do nearly all of it.',
    }),
    process({ id: PROCESS.kitchen, key: 'kitchen', name: 'Cook in common', inputs: [q(GOOD.grain, 0.19)], outputs: [q(GOOD.meals, 1)], shifts: [anyCrew(0.3)], note: 'Part of the plate is jowar, bajra and pulses from Maharashtra, so less comes from the Plain.' }),
    process({ id: PROCESS.canteen, key: 'canteen', name: 'Cook in a canteen', inputs: [q(GOOD.grain, 0.25)], outputs: [q(GOOD.meals, 1)], shifts: [anyCrew(0.8)] }),
    process({ id: PROCESS.creche, key: 'creche', name: 'Look after children together', shifts: [anyCrew(2)] }),
    process({ id: PROCESS.workDocks, key: 'workDocks', name: 'Work the docks', shifts: [anyCrew(20)], owed: 'docks', note: 'Work on ships and in stores that this scenario does not count.' }),
    process({ id: PROCESS.unloadByHand, key: 'unloadByHand', name: 'Unload grain by head-load', shifts: [anyCrew(9)], loads: fx(4), owed: 'unloading' }),
    process({ id: PROCESS.workshops, key: 'workshops', name: 'Work the small workshops', shifts: [anyCrew(30)], owed: 'workshops', note: 'What they make goes to the whole city. This scenario does not count it.' }),
    process({ id: PROCESS.masonry, key: 'masonry', name: 'Make brick and block', outputs: [q(GOOD.masonry, 1)], shifts: [anyCrew(6)], owed: 'masonry' }),
    process({ id: PROCESS.benchClass, key: 'benchClass', name: 'Class at the bench', inputs: [q(GOOD.seats, 1)], shifts: [trainedCrew(8), anyCrew(2)], trains: [{ skill: SKILL.trained, crews: fx(0.25) }], note: 'The seat is the instructor\'s, from the Works.' }),
    process({ id: PROCESS.workshopClass, key: 'workshopClass', name: 'Class in the workshop', inputs: [q(GOOD.seats, 1)], shifts: [trainedCrew(8), anyCrew(2)], trains: [{ skill: SKILL.trained, crews: fx(0.5) }] }),
    process({ id: PROCESS.kitByHand, key: 'kitByHand', name: 'Build a kit', outputs: [q(GOOD.kits, 1)], shifts: [trainedCrew(5), anyCrew(15)], season: [1], takes: 3, note: 'Three rounds\' work, ready for the fitting round.' }),
    process({ id: PROCESS.kitWithJig, key: 'kitWithJig', name: 'Build a kit on the jig', outputs: [q(GOOD.kits, 1)], shifts: [trainedCrew(5), anyCrew(11)], season: [1], takes: 3 }),
    process({ id: PROCESS.refit, key: 'refit', name: 'Refit the shop', shifts: [anyCrew(18)], season: [4], note: 'Leaves two trained shifts for the fitter who travels with the kit.' }),
    process({ id: PROCESS.steelwork, key: 'steelwork', name: 'Make rails and frames', outputs: [q(GOOD.steelwork, 1.5)], shifts: [anyCrew(10)] }),
    process({ id: PROCESS.localKitchen, key: 'localKitchen', name: 'Canteen from local farms', outputs: [q(GOOD.meals, 1)], shifts: [anyCrew(3)], note: 'No grain from this line.' }),
    process({ id: PROCESS.runYard, key: 'runYard', name: 'Run the yard and the trains', shifts: [anyCrew(18)], owed: 'yard' }),
    process({
      id: PROCESS.stackHarvest, key: 'stackHarvest', name: 'Weigh, fill and stack the harvest', shifts: [anyCrew(27)], season: [1, 2, 3], owed: 'stacking',
      note: 'Done by those who come from Bihar and eastern Uttar Pradesh for the season. A silo ends it, and with it their wage.',
    }),
  ],

  skills: [{ id: SKILL.trained, key: 'trained', name: 'Trained crew', good: GOOD.trained, shiftsPerCrew: fx(5) }],

  groups: [
    group({ id: GROUP.owners, key: 'owners', name: 'Households with land', region: REGION.plain, week: [...week('women', [[SITE.fields, 2]], 3, 6, 3), ...week('men', [[SITE.fields, 10]], 0, 2, 2)] }, 2, 2, 3, 2),
    group({
      id: GROUP.labourers, key: 'labourers', name: 'Landless labourers', region: REGION.plain, division: 'Dalit',
      week: [...week('women', [[SITE.mandi, 10]], 3, 6, 5), ...week('men', [[SITE.fields, 4], [SITE.plainBuilders, 6], [SITE.mandi, 6]], 0, 2, 2)],
    }, 2, 2, 3, 2),
    group({
      id: GROUP.migrants, key: 'migrants', name: 'Harvest and mandi workers from the east', region: REGION.plain,
      week: [...week('women', [[SITE.mandi, 7]], 1.5, 2, 1.1), ...week('men', [[SITE.mandi, 29]], 0, 4, 0.8)],
      comes: { rounds: [1, 2, 3], from: 'Bihar and eastern Uttar Pradesh', service: SERVICE.migrantsTrain, seats: FIXED_ONE, sheltered: fx(3) },
    }, 1, 3, 0, 1),
    group({ id: GROUP.settlement, key: 'settlement', name: 'Workers of the informal settlements', region: REGION.harbour, week: [...week('women', [[SITE.workshops, 18]], 7.5, 8.5, 8), ...week('men', [[SITE.workshops, 12], [SITE.harbourBuilders, 6]], 0, 4, 3)] }, 3, 3, 4, 5),
    group({ id: GROUP.dockers, key: 'dockers', name: 'Dock workers and head-loaders', region: REGION.harbour, week: [...week('women', [[SITE.docks, 2]], 6, 1, 1), ...week('men', [[SITE.docks, 27]], 0, 4, 2)] }, 1, 3, 3, 4),
    group({ id: GROUP.instructors, key: 'instructors', name: 'Instructors', region: REGION.harbour, skills: [{ skill: SKILL.trained, crews: fx(2) }], week: [...week('women', [[SITE.dockSchool, 5]], 0.75, 1, 1.5), ...week('men', [[SITE.dockSchool, 5]], 0.75, 1, 0.5)] }, 1, 1, 1, 1),
    group({ id: GROUP.engineers, key: 'engineers', name: 'Contract engineering workers', region: REGION.works, skills: [{ skill: SKILL.trained, crews: fx(2) }], week: [...week('women', [[SITE.kitShop, 6]], 0, 2, 2), ...week('men', [[SITE.kitShop, 24]], 0, 4, 2)] }, 1, 3, 3, 3),
    group({ id: GROUP.worksCooks, key: 'worksCooks', name: 'Canteen crews, Works', region: REGION.works, week: [...week('women', [[SITE.worksCanteen, 10]], 0, 4, 4), ...week('men', [[SITE.worksCanteen, 5]], 0, 2, 1)] }, 2, 1, 2, 2),
    group({ id: GROUP.trainCrews, key: 'trainCrews', name: 'Train crews and yard staff', region: REGION.junction, week: [...week('women', [[SITE.yard, 6]], 0, 2, 1.3), ...week('men', [[SITE.yard, 12]], 0, 4, 2.6)] }, 1, 2, 2, 2),
    group({ id: GROUP.colony, key: 'colony', name: 'Railway colony crews', region: REGION.junction, skills: trainedOne, week: [...week('women', [[SITE.colonyCanteen, 8], [SITE.yard, 2]], 0, 4, 4), ...week('men', [[SITE.colonyCanteen, 4], [SITE.yard, 1]], 0, 2, 1)] }, 2, 1, 2, 2),
  ],

  // Freight slots are those of the tightest stretch of the map.
  paths: [
    { id: PATH.singleLine, key: 'singleLine', name: 'The single line, Ludhiana to Dadri', kind: 'rail', ends: [REGION.plain, REGION.works], freightSlots: fx(3), passengerSeats: fx(1), ecologyPerSlot: slotCost },
    { id: PATH.oldLine, key: 'oldLine', name: 'The older line, Bathinda to Rewari', kind: 'rail', ends: [REGION.plain, REGION.junction], freightSlots: fx(2), passengerSeats: fx(1), ecologyPerSlot: slotCost },
    { id: PATH.trunkNorth, key: 'trunkNorth', name: 'Freight line, Dadri to Rewari', kind: 'rail', ends: [REGION.works, REGION.junction], freightSlots: fx(10), passengerSeats: fx(2), ecologyPerSlot: slotCost },
    { id: PATH.trunkSouth, key: 'trunkSouth', name: 'Freight line, Rewari to the port', kind: 'rail', ends: [REGION.junction, REGION.harbour], freightSlots: fx(10), passengerSeats: fx(1), ecologyPerSlot: slotCost },
  ],
  services: [
    train({ id: SERVICE.grainTrain, key: 'grainTrain', name: 'Grain train', route: [PATH.singleLine, PATH.trunkNorth, PATH.trunkSouth], from: REGION.plain, to: REGION.harbour, window: 1, priority: true }, 3, 0),
    train({ id: SERVICE.reliefGrain, key: 'reliefGrain', name: 'Relief grain train by Bathinda', route: [PATH.oldLine, PATH.trunkSouth], from: REGION.plain, to: REGION.harbour, window: 2, idleAtStart: true }, 1, 0),
    train({ id: SERVICE.migrantsTrain, key: 'migrantsTrain', name: 'Harvest workers\' train', route: [PATH.oldLine], from: REGION.junction, to: REGION.plain, window: 1, priority: true }, 0, 1),
    train({ id: SERVICE.morningTrain, key: 'morningTrain', name: 'Morning passenger train', route: [PATH.trunkNorth, PATH.trunkSouth], from: REGION.works, to: REGION.harbour, window: 1, priority: true }, 0, 1),
    train({ id: SERVICE.worksSouth, key: 'worksSouth', name: 'Works freight south', route: [PATH.trunkNorth, PATH.trunkSouth], from: REGION.works, to: REGION.harbour, window: 2 }, 1, 0),
    train({ id: SERVICE.worksNorth, key: 'worksNorth', name: 'Works freight to the Plain', route: [PATH.singleLine], from: REGION.works, to: REGION.plain, window: 2 }, 1, 1),
    train({ id: SERVICE.junctionLocal, key: 'junctionLocal', name: 'Rewari local', route: [PATH.trunkNorth], from: REGION.works, to: REGION.junction, window: 2 }, 1, 1),
  ],

  techniques: [
    card({
      id: TECHNIQUE.openPlinths, key: 'openPlinths', name: 'Open plinths and sacks',
      processes: [
        { process: PROCESS.loadByHand, runs: FIXED_ONE }, { process: PROCESS.stackHarvest, runs: FIXED_ONE }, { process: PROCESS.coverStacks, runs: FIXED_ONE },
        { process: PROCESS.plinthLoss, runs: FIXED_ONE },
      ],
      makes: { goods: [], forRegions: [REGION.plain], need: 'Eight loads leave in a year.' },
    }),
    card({
      id: TECHNIQUE.railhead, key: 'railhead', name: 'Build the railhead', answer: 'holdOutput',
      processes: [{ process: PROCESS.runRailhead, runs: FIXED_ONE }],
      makes: { goods: [GOOD.grain], forRegions: [REGION.plain, REGION.harbour], need: 'Two loads a year that now stand while their trains do not leave.' },
      hours: { saved: fx(43), build: fx(28), staff: fx(10), train: FIXED_ZERO, repair: FIXED_ZERO },
      weeks: [{ group: GROUP.labourers, sex: 'women', change: fx(-6) }, { group: GROUP.migrants, sex: 'men', change: fx(-29) }],
      kits: oneKit, mastery: learns, operators: { crews: trainedOne, trainedAt: SITE.dockSchool }, upkeep: worksHolds, fitting: byFitter,
    }),
    card({
      id: TECHNIQUE.commonKitchen, key: 'commonKitchen', name: 'Equip a common kitchen', answer: 'holdOutput', processes: [{ process: PROCESS.kitchen, runs: fx(10) }],
      makes: { goods: [GOOD.meals], forRegions: [REGION.harbour], need: 'Meals for those who live near, part of them from grain grown in Maharashtra.' },
      hours: { saved: fx(13.5), build: fx(14), staff: fx(2.7), train: FIXED_ZERO, repair: FIXED_ZERO },
      weeks: [{ group: GROUP.settlement, sex: 'women', change: fx(-7.5) }, { group: GROUP.dockers, sex: 'women', change: fx(-6) }],
      kits: oneKit, mastery: learns, operators: { crews: [], trainedAt: SITE.dockSchool }, upkeep: worksHolds, fitting: byFitter,
    }),
    card({ id: TECHNIQUE.benchClass, key: 'benchClass', name: 'Class at the bench', processes: [{ process: PROCESS.benchClass, runs: FIXED_ONE }], makes: { goods: [GOOD.trained], forRegions: [REGION.harbour], need: 'One trained crew a year.' } }),
    card({
      // This card and the jig's are for the campaign: no site here takes them and no one can build their shops. Their ids stay taken.
      id: TECHNIQUE.workshop, key: 'workshop', name: 'Equip the school workshop', open: false, answer: 'spread', processes: [{ process: PROCESS.workshopClass, runs: FIXED_ONE }],
      makes: { goods: [GOOD.trained], forRegions: [REGION.harbour, REGION.plain], need: 'Two trained crews a year.' }, hours: { ...noHours, build: fx(7) }, kits: oneKit, upkeep: worksHolds, fitting: byFitter,
    }),
    card({ id: TECHNIQUE.kitByHand, key: 'kitByHand', name: 'Kits built by hand', processes: [{ process: PROCESS.kitByHand, runs: FIXED_ONE }], makes: { goods: [GOOD.kits], forRegions: [], need: 'One kit a year for the line.' } }),
    card({
      id: TECHNIQUE.jig, key: 'jig', name: 'Keep the kit and build a jig', open: false, answer: 'concentrate', processes: [{ process: PROCESS.kitWithJig, runs: FIXED_ONE }],
      makes: { goods: [GOOD.kits], forRegions: [], need: 'The same kit a year for four shifts a week less, which can make steel.' },
      hours: { saved: fx(20), build: fx(6), staff: fx(16), train: FIXED_ZERO, repair: FIXED_ZERO }, kits: oneKit, upkeep: worksHolds, fitting: { ...byFitter, seats: FIXED_ZERO, drawingsDelay: 0 },
    }),
  ],
  kitTypes: [{ id: KIT, key: 'kit', name: 'Machine kit', good: GOOD.kits, freightSlots: FIXED_ONE }],

  orders: [
    {
      id: ORDER.schedule, title: 'The Schedule: grain for Mumbai', giver: SEAT.plain, recipient: SEAT.harbour,
      terms: { kind: 'delivery', good: GOOD.grain, from: REGION.plain, to: REGION.harbour, service: SERVICE.grainTrain, byRound: byRound(3, 3, 2, 2) },
      basis: 'compulsory', firstRound: 0, lastRound: null, claim: id<ClaimId>(0),
    },
    {
      id: ORDER.instructor, title: 'An instructor for the school', giver: SEAT.works, recipient: SEAT.harbour,
      terms: { kind: 'travel', who: 'instructor', from: REGION.works, to: REGION.harbour, service: SERVICE.morningTrain, byRound: byRound(1, 1, 1, 1) },
      basis: 'voluntary', firstRound: 0, lastRound: null, claim: null,
    },
    {
      id: ORDER.harvestCrews, title: 'Seats for the harvest workers', giver: SEAT.junction, recipient: SEAT.plain,
      terms: { kind: 'travel', who: 'harvest workers', from: REGION.junction, to: REGION.plain, service: SERVICE.migrantsTrain, byRound: byRound(1, 1, 1, 0) },
      basis: 'voluntary', firstRound: 0, lastRound: null, claim: null,
    },
    kitOrder(ORDER.kitYear1, 1), kitOrder(ORDER.kitYear2, 2), kitOrder(ORDER.kitYear3, 3), kitOrder(ORDER.kitYear4, 4),
  ],

  stocks: [
    {
      id: STOCK.freightBudget, key: 'freightBudget', name: 'Freight budget', unit: 'load over one line', regions: [], counts: 'yearlyBudget',
      opening: FIXED_ZERO, limit: fx(60), dangerIs: 'above', irreversible: null, recovery: FIXED_ZERO, byFinalUse: true, source: 'invented',
    },
    {
      id: STOCK.groundwater, key: 'groundwater', name: 'Water table, metres fallen since 2030', unit: 'metre', regions: [REGION.plain], counts: 'level',
      opening: FIXED_ZERO, limit: fx(1.5), dangerIs: 'above', irreversible: null, recovery: FIXED_ZERO, byFinalUse: false,
      before: { perYear: fx(0.49), source: 'About 0.49 m a year in the central and southern districts of Punjab (docs/research/09, section 7).' },
      source: 'The limit is the scenario\'s own. The present fall is from docs/research/09, section 7.',
    },
  ],
  claims: [{ id: id<ClaimId>(0), name: 'The Schedule', from: REGION.plain, to: REGION.harbour, perYear: [q(GOOD.grain, 10)], endedAtStart: true }],
  offices: [],
  powers: [
    {
      id: id<PowerId>(0), name: 'Emergency dispatch', functions: ['compulsoryDelivery', 'requisition'],
      delayedCost: 'When a train would leave short, it is filled from the reserves and then from the seed. Each load of seed taken means 6.75 loads less at the next wheat harvest.', coerciveReach: FIXED_ONE, openingMandate: null,
    },
  ],
  forces: [],
  bands: [],
  causes: [],
  proposals: [
    {
      key: 'nightGang', site: SITE.docks, from: 'workers', text: 'Give us the empty siding for one night and we will clear the last wagon by hand.',
      when: { kind: 'wagonWaits', service: SERVICE.grainTrain }, shifts: fx(1), effect: { kind: 'clearsWaitingWagon', service: SERVICE.grainTrain },
    },
  ],

  socialProduct: null,
  planning: { reach: 'handBalances', access: { read: true, addVariable: false, tableRival: true }, passes: 4, reportLag: 0, reportLean: FIXED_ZERO },
  congress: { firstYear: 2, everyYears: 2, beforeRound: 4, sessions: 1, votingRule: 'onePerDelegation', alternatives: 1, amendmentsPerSeat: 1, thesesPerSeat: 1 },
  win: {
    through: { kind: 'years', years: [3, 4] },
    conditions: [
      { kind: 'needMet', good: GOOD.meals },
      { kind: 'reserveKept', site: SITE.seedStore, good: GOOD.grain, amount: fx(1.8) },
      { kind: 'othersFed' },
      { kind: 'insideLimits', stocks: [STOCK.groundwater] },
      { kind: 'groupWeekCut', groups: [{ group: GROUP.labourers, sex: 'women' }, { group: GROUP.settlement, sex: 'women' }], shifts: FIXED_ONE, nobodyWorse: true },
      { kind: 'deliveriesVoluntary' },
      { kind: 'noEmergencyOrders' },
    ],
  },
  defeat: [{ kind: 'mandateFailed' }],
  rules: {
    crewSize: 50, shiftHours: fx(6), windows: ['Night', 'Morning', 'Afternoon'], previewRounds: 8, famineAfterRounds: 2, famineEndsAfterRounds: 2,
    breakdownEndsAfterRounds: 2, followersPerCause: fx(10), followersLeaveOver: 2, columnStarvesAfter: 2, districtWonAfter: 2, standingForceReach: fx(2), columnWorkShare: fx(0.5),
  },

  // The people whom a load feeds are computed in brief 09, section 4: 50,000 t at the 60 kg a year of the ration. The need and
  // what stands in the plan at the opening are invented. A store of two loads is what Borivali opens with.
  spare: {
    good: GOOD.grain, from: SITE.mandi, path: PATH.oldLine, need: fx(15), opening: { cities: fx(0.5), store: fx(2) }, peoplePerLoad: 833000,
    store: { site: SITE.borivali, service: SERVICE.grainTrain, holds: fx(2) },
    source: 'The need of other cities is invented for this scenario. The people a load feeds: 50,000 tonnes at 60 kg a person a year, the ration of the National Food Security Act (docs/research/09, section 4).',
  },

  map: grainLineMap,
  conditions: grainLineConditions,
  timetable: SEAT.junction,
};
