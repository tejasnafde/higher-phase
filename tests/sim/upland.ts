// A second scenario for the tests: six seats, three rounds a year, goods made
// and used within the round, and a well that falls. Nothing of the corridor is
// in it, so what runs here does not lean on the corridor's data.
import { fx } from '../../src/shared/fixed';
import { id, type GoodId, type LineId, type ProcessId, type RegionId, type SeatId, type ServiceId, type SiteId, type SkillId, type StockId, type TechniqueId, type KitTypeId, type GroupId, type PathId, type OrderId } from '../../src/shared/ids';
import { corridor } from '../../src/shared/scenarios/corridor';
import type { GoodDef, GroupDef, OrderDef, ProcessDef, RegionDef, Scenario, SeatDef, SiteDef, TechniqueDef } from '../../src/shared/scenario';

const G = (n: number) => id<GoodId>(n);
const P = (n: number) => id<ProcessId>(n);
const R = (n: number) => id<RegionId>(n);
const S = (n: number) => id<SeatId>(n);
export const UP = { wheat: G(0), flour: G(1), bread: G(2), power: G(3), water: G(4), pump: G(5), standing: G(9), well: id<StockId>(0), drip: id<TechniqueId>(1) };
const council = corridor.sites[0]!.governance;
const q = (good: GoodId, amount: number) => ({ good, amount: fx(amount) });
const crew = (shifts: number) => ({ kind: 'assigned' as const, skill: null, shifts: fx(shifts) });

const goods: GoodDef[] = ([
  ['wheat', 'stored', 'process'], ['flour', 'stored', 'process'], ['bread', 'round', 'process'], ['power', 'round', 'process'], ['water', 'round', 'process'],
  ['pumpset', 'stored', 'process'], ['slots', 'round', 'freightSlots'], ['seats', 'round', 'passengerSeats'], ['trained', 'round', 'trainedShifts'], ['standing', 'stored', 'process'],
] as const).map(([key, lasts, source], i) => ({
  id: G(i), key, name: key, unit: 'unit', sector: 'land', lasts, source, onSheet: true, freeAtStart: false, meansOfProduction: false, tradedAtStart: false,
}));
const process = (n: number, key: string, p: Partial<ProcessDef>): ProcessDef => ({
  id: P(n), key, name: key, kind: 'work', inputs: [], outputs: [], shifts: [], ecology: [], season: [], takes: 1, trains: [], note: '', ...p,
});
const processes: ProcessDef[] = [
  process(0, 'sow', { inputs: [q(UP.wheat, 1), q(UP.water, 2)], outputs: [q(UP.standing, 1)], shifts: [crew(2)], season: [1] }),
  process(1, 'harvest', { inputs: [q(UP.standing, 1)], outputs: [q(UP.wheat, 7)], shifts: [crew(2)], season: [2] }),
  process(2, 'pumpWell', { inputs: [q(UP.power, 0.5)], outputs: [q(UP.water, 1)], shifts: [crew(0.25)], season: [1], ecology: [{ stock: UP.well, amount: fx(-1) }] }),
  process(3, 'drip', { inputs: [q(UP.power, 0.3)], outputs: [q(UP.water, 1)], shifts: [crew(0.25)], season: [1], ecology: [{ stock: UP.well, amount: fx(-0.4) }] }),
  process(4, 'generate', { outputs: [q(UP.power, 1)], shifts: [crew(0.5)] }),
  process(5, 'mill', { inputs: [q(UP.wheat, 1), q(UP.power, 0.1)], outputs: [q(UP.flour, 1)], shifts: [crew(0.5)] }),
  process(6, 'bakeAtHome', { kind: 'household', inputs: [q(UP.flour, 0.333)], outputs: [q(UP.bread, 1)], shifts: [{ kind: 'household', skill: null, shifts: fx(0.5) }] }),
  process(7, 'buildPump', { outputs: [q(UP.pump, 1)], shifts: [crew(6)], season: [1], takes: 2 }),
];

const NAMES = ['North farms', 'South farms', 'Mill town', 'City', 'Dam', 'Foundry'];
const seats: SeatDef[] = NAMES.map((name, i) => ({
  id: S(i), key: `s${i}`, name, regions: [R(i)], openingLine: id<LineId>(i % 5), gives: '', contradiction: '', earlySuccess: '', firstSite: id<SiteId>(i * 3),
}));
const regions: RegionDef[] = NAMES.map((name, i) => ({
  id: R(i), key: `r${i}`, name, seat: S(i), inheritance: 'mixed', nationalities: [], tenure: [], localStocks: i < 2 ? [UP.well] : [], at: { x: i, y: 0 }, globe: null,
}));
// Every region has a store, homes and a works of its own.
const sites: SiteDef[] = NAMES.flatMap((name, i): SiteDef[] => {
  const farm = i < 2;
  const one = (n: number, kind: SiteDef['kind'], part: Partial<SiteDef>): SiteDef => ({
    id: id<SiteId>(i * 3 + n), key: `x${i}${n}`, name: `${name} ${kind}`, region: R(i), kind, capacity: [], kitSlots: 0, techniques: [], openingTechnique: null,
    stock: [], reserves: [], governance: council, at: { x: i, y: n }, ...part,
  });
  return [
    one(0, 'store', {
      stock: farm ? [q(UP.wheat, 14), q(UP.flour, 3)] : [q(UP.wheat, i === 2 ? 6 : 0), q(UP.flour, 4)],
      reserves: farm ? [{ good: UP.wheat, amount: fx(4), purpose: 'seed' }] : [{ good: UP.flour, amount: fx(1), purpose: 'emergency' }],
    }),
    one(1, 'homes', { capacity: [{ process: P(6), runs: fx(6) }] }),
    farm ? one(2, 'farm', {
      capacity: [{ process: P(0), runs: fx(4) }, { process: P(1), runs: fx(4) }, { process: P(4), runs: fx(5) }, { process: P(5), runs: fx(2) }],
      kitSlots: 1, techniques: [id<TechniqueId>(0), UP.drip], openingTechnique: id<TechniqueId>(0),
    }) : one(2, 'works', { capacity: [{ process: P(4), runs: fx(2) }, ...(i === 2 ? [{ process: P(5), runs: fx(10) }] : []), ...(i === 5 ? [{ process: P(7), runs: fx(1) }] : [])] }),
  ];
});
const groups: GroupDef[] = NAMES.map((name, i) => ({
  id: id<GroupId>(i), key: `g${i}`, name, region: R(i), crews: { women: fx(2), men: fx(2) }, dependants: fx(2), skills: i === 5 ? [{ skill: id<SkillId>(0), crews: fx(1) }] : [],
  week: [
    { sex: 'women', kind: 'assigned', site: id<SiteId>(i * 3 + 2), process: null, shifts: fx(8) }, { sex: 'women', kind: 'household', site: null, process: P(6), shifts: fx(3) },
    { sex: 'women', kind: 'care', site: null, process: null, shifts: fx(5) }, { sex: 'men', kind: 'assigned', site: id<SiteId>(i * 3 + 2), process: null, shifts: fx(8) },
    { sex: 'men', kind: 'care', site: null, process: null, shifts: fx(1) },
  ],
  needs: [{ good: UP.bread, perRound: fx(6), floor: fx(4) }], division: null, access: [],
}));
const card = corridor.techniques[0]!;
const techniques: TechniqueDef[] = [
  { ...card, id: id<TechniqueId>(0), key: 'wells', name: 'Open pumping', processes: [{ process: P(2), runs: fx(8) }], makes: { goods: [UP.water], forRegions: [], need: '' } },
  {
    ...card, id: UP.drip, key: 'drip', name: 'Drip lines', answer: 'holdOutput', processes: [{ process: P(3), runs: fx(8) }], makes: { goods: [UP.water], forRegions: [], need: '' },
    kits: { kitType: id<KitTypeId>(0), count: 1 }, fitting: { shifts: [crew(1)], seats: fx(1), drawingsDelay: 3 },
    mastery: { startRate: fx(0.8), rounds: 1, crews: [], fitterTeaches: true },
  },
];
/** Every region is one stop from the mill town, which is the middle of the line. */
const spokes = [0, 1, 3, 4, 5];
const order = (n: number, giver: number, to: number, good: GoodId, service: number, byRound: number[], basis: OrderDef['basis']): OrderDef => ({
  id: id<OrderId>(n), title: `Order ${n}`, giver: S(giver), recipient: S(to), terms: { kind: 'delivery', good, from: R(giver), to: R(to), service: id<ServiceId>(service), byRound: byRound.map(fx) },
  basis, firstRound: 0, lastRound: null, claim: null,
});
const kit = (n: number, round: number): OrderDef => ({
  id: id<OrderId>(n), title: `Pump set ${round}`, giver: S(5), recipient: null,
  terms: { kind: 'kit', kitType: id<KitTypeId>(0), site: null, technique: null, way: 'fitter', custody: 'commonPlan', service: null }, basis: 'voluntary', firstRound: round, lastRound: round, claim: null,
});

export const upland: Scenario = {
  ...corridor, key: 'upland', version: 1, title: 'Upland', premise: '', length: { roundsPerYear: 3, years: 4, planPeriodYears: 1 },
  seats, regions, sites, goods, processes, groups, techniques,
  skills: [{ id: id<SkillId>(0), key: 't', name: 'Trained', good: G(8), shiftsPerCrew: fx(5) }],
  paths: spokes.map((r, i) => ({ id: id<PathId>(i), key: `p${i}`, name: `Line ${i}`, kind: 'road', ends: [R(r), R(2)], freightSlots: fx(9), passengerSeats: fx(2), ecologyPerSlot: [{ stock: id<StockId>(1), amount: fx(0.333) }] })),
  services: [
    ...spokes.map((r, i) => ({ id: id<ServiceId>(i), key: `in${i}`, name: `In ${i}`, route: [id<PathId>(i)], from: R(r), to: R(2), window: 0, freightSlots: fx(9), passengerSeats: fx(1), priority: false })),
    ...spokes.map((r, i) => ({ id: id<ServiceId>(5 + i), key: `out${i}`, name: `Out ${i}`, route: [id<PathId>(i)], from: R(2), to: R(r), window: 1, freightSlots: fx(9), passengerSeats: fx(1), priority: false })),
    { id: id<ServiceId>(10), key: 'north', name: 'North carrier', route: [id<PathId>(4), id<PathId>(0)], from: R(5), to: R(0), window: 2, freightSlots: fx(1), passengerSeats: fx(1), priority: false },
  ],
  kitTypes: [{ id: id<KitTypeId>(0), key: 'pump', name: 'Pump set', good: UP.pump, freightSlots: fx(1) }],
  orders: [
    order(0, 0, 2, UP.wheat, 0, [3, 0, 3], 'compulsory'), order(1, 1, 2, UP.wheat, 1, [3, 0, 3], 'compulsory'),
    order(2, 2, 3, UP.flour, 7, [2, 2, 2], 'voluntary'), order(3, 2, 4, UP.flour, 8, [2, 2, 2], 'voluntary'), order(4, 2, 5, UP.flour, 9, [2, 2, 2], 'voluntary'),
    kit(5, 2), kit(6, 5), kit(7, 8), kit(8, 11),
  ],
  stocks: [
    { id: UP.well, key: 'well', name: 'Water under the fields', unit: 'metre', regions: [R(0), R(1)], counts: 'level', opening: fx(100), limit: fx(60), dangerIs: 'below', irreversible: fx(20), recovery: fx(1), byFinalUse: false, source: 'invented' },
    { id: id<StockId>(1), key: 'haul', name: 'Haulage', unit: 'slot', regions: [], counts: 'yearlyBudget', opening: fx(0), limit: fx(40), dangerIs: 'above', irreversible: null, recovery: fx(0), byFinalUse: true, source: 'invented' },
  ],
  claims: [], powers: [], proposals: [],
  congress: { ...corridor.congress, firstYear: 1, everyYears: 1, beforeRound: 3, sessions: null },
  win: { through: { kind: 'planPeriods', count: 2 }, conditions: [{ kind: 'needMet', good: UP.bread }, { kind: 'insideLimits', stocks: [UP.well] }, { kind: 'deliveriesVoluntary' }] },
  defeat: [{ kind: 'irreversibleThreshold' }, { kind: 'mandateFailed' }],
};
