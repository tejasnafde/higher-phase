// Every number of the rules, each with its source or the word "invented". No rule keeps a number of its own, and the screens read the same ones.
// "Brief n" is docs/research/n-*.md. "From memory" has been read nowhere yet and must be checked.

type Row = readonly [value: unknown, why: string];
/** Everything with a source, for the test that none is missing. */
export const SOURCES: Record<string, string> = {};
export function told<T extends Record<string, Row>>(name: string, rows: T): { readonly [K in keyof T]: Widened<T[K][0]> } {
  const out: Record<string, unknown> = {};
  for (const key of Object.keys(rows)) { const [value, why] = rows[key]!; out[key] = value; SOURCES[`${name}.${key}`] = why; }
  return out as { readonly [K in keyof T]: Widened<T[K][0]> };
}
type Widened<V> = V extends number ? number : V;

const T = 1000; // kg in a tonne

/** The day. The longest way to work that people accept, and the mark to win by, are settings of the game (settings.ts). */
export const DAY = told('day', {
  paid: [411, '48 hours a week spread over seven days, in minutes: the legal week in India (Factories Act 1948, from memory)'],
  most: [720, 'docs/ENGINE.md section 4: twelve hours a day at most'],
  awake: [960, 'docs/ENGINE.md section 5 H: sixteen hours'],
  workDays: [[6, 7], 'six days of seven, as the week of 48 hours'],
  shiftMore: [250, 'brief 29 section 5: two hours more a day give a quarter more output, in thousandths'],
  shift: [8, 'hours of a plain shift: the legal day, as the week of 48 hours'],
  shortest: [2, 'invented: hours of the shortest shift that can be agreed'],
  handOver: [10, 'invented: minutes of every shift in which one hands over to the next and nothing is made'],
  grown: [15, 'docs/ENGINE.md section 9: an adult is 15 or older'],
  old: [65, 'brief 29 section 6: retired at 65'],
});

/** Speeds in seconds for a kilometre, and minutes lost in waiting. */
export const WAYS = told('ways', {
  foot: [[900, 0], 'brief 29 section 2: 15 minutes a kilometre'],
  road: [[360, 2], 'brief 29 section 2: 6 minutes a kilometre, 2 to begin'],
  bus: [[180, 11], 'brief 29 section 2: 3 minutes a kilometre, 11 to walk and wait'],
  rail: [[90, 11], 'brief 29 section 2: 1.5 minutes a kilometre, 11 to walk and wait'],
  detour: [1300, 'invented: a way is 1.3 times the straight line, in thousandths'],
  track: [1100, 'docs/ENGINE.md section 13: a railway is 1.1 times the straight line, in thousandths. Fourteen stretches in Mumbai, 111 km of track against 101 km'],
  within: [10, 'invented: minutes one way inside a town quarter; brief 16 has 61 in 100 men under 20 minutes'],
  mixed: [600, 'invented: set with `half`, so that Mumbai opens near brief 16, C1 table 7: 39 in 100 over 20 minutes and 5 over an hour. Of a thousand who work, those who looked over the whole district'],
  half: [15, 'invented: set with `mixed`: minutes one way at which a post draws half as many'],
  village: [25, 'invented: minutes one way inside a country quarter, which is a small town and its villages over 10 to 16 km: half work in their own village, half ride about 10 km. A mean, so nobody inside one is counted above the mark of 30'],
  busPlaces: [80, 'invented: places in a city bus, seated and standing'],
  buses: [60, 'invented: buses an hour on a trunk line that is placed as one programme'],
  railPlaces: [1500, 'invented: rated places in a short electric train'],
  longTrain: [2400, 'docs/ENGINE.md section 13: rated places in a suburban train of twelve cars (MRVC, Corporate Plan, July 2025, section 1)'],
  crush: [[1500, 2500], 'by bus and by rail, in thousandths of the rated places, the most who get in. Rail from docs/ENGINE.md section 13: more than 6,000 in a train rated for 2,400 (MRVC, Corporate Plan, July 2025, section 1), here for every train; the bus invented'],
  tired: [10, 'invented: minutes a day, each way, that somebody who rides crushed needs to get over it'],
  trains: [12, 'invented: trains an hour on a branch'],
  peak: [3, 'invented: hours over which a shift begins'],
  apart: [12, 'invented: cells (3 km) from the nearest quarter at which a building begins a quarter of its own'],
  cell: [250, 'brief 29 section 3: metres of a cell'],
  hectares: [625, 'brief 29 section 2: 6.25 hectares a cell, in hundredths'],
});

export const PEOPLE = told('people', {
  births: [140_000, 'docs/ENGINE.md section 13: births a quarter for ten million women of 15 to 49: 56 a thousand a year, the children of 0 to 4 in India in 2030 over five years (UN, World Population Prospects 2024)'],
  deaths: [[[0, 4, 15_000], [5, 59, 7_000], [60, 74, 60_000], [75, 89, 210_000]], 'deaths a quarter for ten million of an age band (invented, in the range of UN life tables)'],
  hungerDeaths: [20_000, 'invented: more deaths a quarter for ten million who went a month without food'],
  ages: [[1115, 1124, 1175, 1227, 1251, 1287, 1248, 1189, 1119, 1003, 861, 737, 610, 491, 367, 243, 125, 81], 'docs/ENGINE.md section 13: India in 2030, women and men together, by five years of age from 0 to 4 on, in 100,000; the last is 85 and older (UN, World Population Prospects 2024, medium variant)'],
  sick: [20, 'invented: of so many people without a clinic, one is too ill to work in the round that follows'],
  moveMost: [20, 'invented: of a thousand people in a quarter, the most that move house in a round'],
});

/** What a person needs. Minutes a day unless it says otherwise. */
export const NEED = told('need', {
  ration: [8, 'brief 09, M6: 7.45 kg of cereal a month in towns, and pulses (the pulses invented), in kg'],
  cook: [55, 'brief 19c: 85 minutes a person a day for cooking and cleaning; the split is invented'],
  clean: [30, 'the rest of the 85'],
  cookLeft: [10, 'invented: minutes still cooked at home where a common kitchen gives two meals'],
  child: [120, 'invented: minutes a day for a child under 3; brief 09 has 38 a day for each woman'],
  mind: [60, 'invented: minutes a day at home for a child of 3 to 15 with no creche or school'],
  childAt: [20, 'invented: minutes a day at home for a child with a place'],
  elder: [30, 'invented: minutes a day for a person of 75 or more'],
  carry: [12, 'invented: minutes a day to fetch water for a person without a tap'],
  childFrom: [3, 'invented: age at which a creche takes a child'],
  childTo: [15, 'invented: first year of age that is no longer at school'],
  goods: [2, 'invented: kg of cloth and household goods for a person in a round'],
  noon: [3, 'invented: MWh by day for 100 people in a round'],
  evening: [3, 'invented: MWh in the evening for 100 people in a round'],
  menShare: [110, 'brief 09, T1: men carry about a ninth of the housework and care, in thousandths'],
  menCustom: [500, 'an equal share, in thousandths: where the habit of sharing ends'],
});

/** Who of the grown people without a trade is not looking for work, and who is kept from it (docs/WORK.md). */
export const LOOK = told('look', {
  study: [[[15, 18, 576], [18, 24, 284]], 'from memory, to check: of a thousand from 15 to 17 in higher secondary school (UDISE+ 2021-22), and from 18 to 23 in higher education (AISHE 2021-22)'],
  choose: [500, 'invented: grown persons who stay with a small child by choice, for a thousand children under 3'],
  keeps: [3, 'invented: children from 3 to 14 without a place in a creche or school who keep one grown person at home'],
});

export interface Kind {
  name: string;
  /** Persons who staff one line, and how many in a thousand are women at the opening. */
  staff: number;
  women: number;
  /** Rank of its claim. */
  rank: number;
  /** For one line and one day: goods taken and made in kg, MWh, and kg of carbon dioxide beside the current's. */
  takes?: readonly (readonly [good: number, kg: number])[];
  makes?: readonly (readonly [good: number, kg: number])[];
  noon?: number;
  evening?: number;
  carbon?: number;
  /** Persons one line serves, all round. */
  serves?: number;
  /** MWh a round one line gives: by day, in the evening, or as room in a station. */
  gives?: readonly [noon: number, evening: number, station: number];
  /** Hours to learn the trade. Nought: the council staffs it at once. */
  learn: number;
  /** Tonnes for one line: cement, steel, copper, parts and machines. */
  site: readonly [cement: number, steel: number, copper: number, parts: number];
  rounds: number;
  cells: readonly [wide: number, deep: number];
  /** Rounds of full running that wear a line out, and tonnes of parts that put a whole life back. */
  life: number;
  parts: number;
}
const rows = told('kind', {
  farmMachinery: [{ name: 'farm machinery', staff: 1000, women: 300, rank: 4, learn: 0, site: [500, 400, 0, 200], rounds: 1, cells: [1, 1], life: 40, parts: 20 }, 'invented: a line is the farmers of a district and their tractors'],
  grainStores: [{ name: 'grain stores', staff: 40, women: 200, rank: 3, evening: 1, learn: 0, site: [1200, 400, 0, 20], rounds: 1, cells: [1, 1], life: 160, parts: 10 }, 'brief 29: a covered store for 50,000 t'],
  kitchens: [{ name: 'kitchens', staff: 1500, women: 600, rank: 1, noon: 20, evening: 20, serves: 50_000, learn: 0, site: [22_500, 8_750, 0, 100], rounds: 1, cells: [3, 3], life: 80, parts: 10 }, 'brief 29 times 25: 100,000 meals a day for a quarter. Current invented, and machines too: 2 kg for each person served. The brief gives each kitchen a cell of 6 hectares; here about 2'],
  water: [{ name: 'water and sewers', staff: 150, women: 200, rank: 1, noon: 20, evening: 10, serves: 50_000, learn: 0, site: [7000, 1000, 0, 150], rounds: 1, cells: [1, 1], life: 120, parts: 20 }, 'brief 29 times 5; the persons served, current and machines invented'],
  clinics: [{ name: 'clinics', staff: 450, women: 550, rank: 1, evening: 4, takes: [[14, 6]], serves: 50_000, learn: 0, site: [5500, 1500, 0, 100], rounds: 1, cells: [2, 2], life: 120, parts: 10 }, 'brief 29 times 5; current, machines and medicine (1 kg for a hundred people a round) invented'],
  schools: [{ name: 'schools and creches', staff: 1000, women: 600, rank: 1, evening: 2, serves: 10_000, learn: 0, site: [10_000, 2500, 0, 0], rounds: 1, cells: [4, 3], life: 160, parts: 2 }, 'brief 29 times 12.5; current invented'],
  cloth: [{ name: 'cloth and household', staff: 1000, women: 400, rank: 5, noon: 10, evening: 4, makes: [[13, 4000]], learn: 120, site: [6000, 2000, 0, 200], rounds: 2, cells: [2, 1], life: 80, parts: 20 }, 'invented: 360 t a round from a thousand people'],
  coalStation: [{ name: 'coal stations', staff: 0, women: 0, rank: 5, gives: [0, 0, 260_000], learn: 0, site: [60_000, 20_000, 500, 3000], rounds: 6, cells: [3, 3], life: 120, parts: 200 }, 'brief 13: 580 kg of coal a MWh; 200 MW at six tenths of the hours'],
  gasStation: [{ name: 'oil and gas stations', staff: 0, women: 0, rank: 5, gives: [0, 0, 200_000], learn: 0, site: [30_000, 15_000, 400, 3000], rounds: 5, cells: [2, 2], life: 120, parts: 200 }, 'invented'],
  sun: [{ name: 'sun and wind', staff: 0, women: 0, rank: 5, gives: [45_000, 6_000, 0], learn: 0, site: [8_000, 9_000, 400, 400], rounds: 2, cells: [4, 4], life: 100, parts: 10 }, 'invented: 100 MW, a little wind in the evening'],
  firm: [{ name: 'firm clean stations', staff: 0, women: 0, rank: 5, gives: [0, 0, 400_000], learn: 0, site: [200_000, 60_000, 2000, 5000], rounds: 16, cells: [3, 3], life: 200, parts: 200 }, 'invented'],
  powerStores: [{ name: 'power stores', staff: 0, women: 0, rank: 5, learn: 0, site: [500, 2000, 300, 300], rounds: 1, cells: [1, 1], life: 48, parts: 50 }, 'brief 13: 85 in 100 come back; the size invented'],
  oreMines: [{ name: 'ore mines', staff: 1500, women: 100, rank: 5, noon: 80, makes: [[6, 9000 * T]], learn: 160, site: [5000, 6000, 0, 800], rounds: 4, cells: [4, 4], life: 80, parts: 200 }, 'invented'],
  coalPits: [{ name: 'coal pits', staff: 1500, women: 100, rank: 5, noon: 60, makes: [[4, 10_000 * T]], learn: 160, site: [5000, 6000, 0, 800], rounds: 4, cells: [4, 4], life: 80, parts: 200 }, 'invented'],
  oilWells: [{ name: 'oil and gas wells', staff: 500, women: 100, rank: 5, noon: 30, makes: [[5, 3000 * T]], learn: 240, site: [3000, 9000, 0, 900], rounds: 4, cells: [2, 2], life: 60, parts: 200 }, 'invented'],
  steel: [{ name: 'steel', staff: 2000, women: 80, rank: 5, noon: 900, evening: 300, takes: [[6, 4800 * T], [4, 2100 * T]], makes: [[7, 3000 * T]], carbon: 5400 * T, learn: 240, site: [60_000, 50_000, 300, 4000], rounds: 8, cells: [4, 4], life: 100, parts: 400 }, 'ore, coal and carbon for a tonne from memory: 1.6, 0.7 and 1.8 t; the rest invented'],
  cement: [{ name: 'cement', staff: 400, women: 80, rank: 5, noon: 250, evening: 60, takes: [[4, 300 * T]], makes: [[9, 3000 * T]], carbon: 1800 * T, learn: 160, site: [20_000, 12_000, 50, 1500], rounds: 5, cells: [3, 2], life: 100, parts: 200 }, 'carbon 0.6 t a tonne from memory; the rest invented'],
  copper: [{ name: 'copper', staff: 600, women: 80, rank: 5, noon: 300, evening: 80, takes: [[6, 2000 * T]], makes: [[8, 60 * T]], learn: 200, site: [15_000, 12_000, 50, 1200], rounds: 5, cells: [2, 2], life: 100, parts: 200 }, 'invented'],
  fertiliser: [{ name: 'fertiliser', staff: 500, women: 80, rank: 5, noon: 200, evening: 60, takes: [[5, 600 * T]], makes: [[2, 1200 * T]], carbon: 1500 * T, learn: 200, site: [15_000, 15_000, 100, 1500], rounds: 5, cells: [2, 2], life: 100, parts: 200 }, 'invented'],
  machines: [{ name: 'machine building', staff: 1200, women: 50, rank: 5, noon: 25, evening: 8, takes: [[7, 1800]], makes: [[12, 1200]], learn: 480, site: [8000, 3200, 0, 300], rounds: 3, cells: [2, 2], life: 80, parts: 30 }, 'brief 29: 1,200 people, 25 ha, 8,000 t of cement, 3,200 t of steel. Output invented: 108 t a round'],
  partsWorks: [{ name: 'parts and repair', staff: 400, women: 50, rank: 5, noon: 8, evening: 3, takes: [[7, 1200]], makes: [[12, 1000]], learn: 320, site: [3000, 1200, 0, 120], rounds: 2, cells: [1, 1], life: 80, parts: 15 }, 'invented'],
  plainChips: [{ name: 'plain chips', staff: 1500, women: 400, rank: 5, noon: 300, evening: 150, takes: [[8, 1000]], makes: [[10, 9_000_000]], learn: 480, site: [20_000, 10_000, 200, 3000], rounds: 8, cells: [2, 2], life: 60, parts: 300 }, 'invented; brief 14 for the time'],
  fineChips: [{ name: 'fine chips', staff: 2500, women: 400, rank: 5, noon: 900, evening: 450, takes: [[8, 500]], makes: [[11, 900_000]], learn: 960, site: [60_000, 30_000, 500, 9000], rounds: 16, cells: [3, 3], life: 40, parts: 900 }, 'invented; brief 14 for the time'],
  medicine: [{ name: 'medicine', staff: 300, women: 400, rank: 5, noon: 6, evening: 3, makes: [[14, 6000]], learn: 320, site: [2000, 800, 0, 150], rounds: 3, cells: [1, 1], life: 80, parts: 20 }, 'invented'],
  railShops: [{ name: 'rail shops', staff: 800, women: 50, rank: 4, noon: 10, evening: 4, learn: 320, site: [4000, 3000, 0, 300], rounds: 3, cells: [2, 1], life: 80, parts: 30 }, 'invented'],
  ports: [{ name: 'ports', staff: 1500, women: 50, rank: 4, noon: 15, evening: 15, learn: 80, site: [30_000, 12_000, 50, 1500], rounds: 6, cells: [4, 2], life: 120, parts: 60 }, 'invented'],
  halls: [{ name: 'computing halls', staff: 60, women: 300, rank: 5, noon: 150, evening: 150, learn: 320, site: [3000, 3000, 300, 900], rounds: 3, cells: [1, 1], life: 24, parts: 200 }, 'invented: 7 MW all day'],
  robotWorks: [{ name: 'robot works', staff: 900, women: 200, rank: 5, noon: 25, evening: 10, takes: [[7, 1000], [8, 100], [10, 50_000]], makes: [[12, 200]], learn: 640, site: [8000, 3200, 50, 900], rounds: 6, cells: [2, 2], life: 60, parts: 60 }, 'invented'],
  airWorks: [{ name: 'air works', staff: 200, women: 200, rank: 6, noon: 400, learn: 320, site: [6000, 9000, 200, 2500], rounds: 6, cells: [2, 2], life: 60, parts: 300 }, 'invented'],
  pumps: [{ name: 'pumps and drains', staff: 80, women: 100, rank: 4, noon: 10, evening: 5, learn: 0, site: [1400, 200, 0, 40], rounds: 1, cells: [1, 1], life: 80, parts: 15 }, 'brief 29: a recharge works'],
  dykes: [{ name: 'dykes and dams', staff: 20, women: 100, rank: 4, learn: 0, site: [40_000, 4000, 0, 50], rounds: 4, cells: [6, 1], life: 200, parts: 5 }, 'invented'],
  forestry: [{ name: 'forestry', staff: 500, women: 400, rank: 6, learn: 0, site: [100, 50, 0, 20], rounds: 1, cells: [1, 1], life: 80, parts: 5 }, 'invented: plants 2,000 ha a round'],
  workshops: [{ name: 'technical workshops', staff: 400, women: 300, rank: 6, noon: 6, evening: 2, learn: 0, site: [7000, 2250, 0, 300], rounds: 2, cells: [3, 2], life: 120, parts: 20 }, 'brief 29 times 5: room for 3,000 who learn. Their teachers come from the trade itself'],
  builders: [{ name: 'builders', staff: 1000, women: 150, rank: 6, learn: 80, site: [200, 200, 0, 50], rounds: 1, cells: [1, 1], life: 40, parts: 15 }, 'invented: a line is a thousand builders and their cranes'],
  offices: [{ name: 'offices, shops and all other work that is needed', staff: 1000, women: 180, rank: 5, evening: 1, learn: 0, site: [2000, 800, 0, 0], rounds: 1, cells: [1, 1], life: 200, parts: 0 }, 'brief 19c: 37 minutes a person in trade, finance and government; here also all that the other kinds do not name: sharing out goods, records, settling disputes, care of stock, the councils, and services. What was done for profit alone stands in the four kinds below'],
  rivalSelling: [{ name: 'advertising and rival selling', staff: 1000, women: 180, rank: 6, evening: 1, learn: 0, site: [2000, 800, 0, 0], rounds: 1, cells: [1, 1], life: 200, parts: 0 }, 'brief 19 section 3: ends because its purpose ends. How much there is of it: `OFFICE.needless`'],
  speculation: [{ name: 'speculation and insurance for profit', staff: 1000, women: 180, rank: 6, evening: 1, learn: 0, site: [2000, 800, 0, 0], rounds: 1, cells: [1, 1], life: 200, parts: 0 }, 'brief 19 section 3: ends because its purpose ends. How much there is of it: `OFFICE.needless`'],
  dealing: [{ name: 'property dealing', staff: 1000, women: 180, rank: 6, evening: 1, learn: 0, site: [2000, 800, 0, 0], rounds: 1, cells: [1, 1], life: 200, parts: 0 }, 'brief 19 section 3: ends because its purpose ends. How much there is of it: `OFFICE.needless`'],
  guards: [{ name: 'private guards', staff: 1000, women: 180, rank: 6, evening: 1, learn: 0, site: [2000, 800, 0, 0], rounds: 1, cells: [1, 1], life: 200, parts: 0 }, 'brief 19 section 3: ends because its purpose ends. How much there is of it: `OFFICE.needless`'],
} satisfies Record<string, readonly [Kind, string]>);
/** The kinds of works by number, in the order of ENGINE.md section 1. */
export const KINDS: readonly Kind[] = Object.values(rows);
const numberOf = (key: keyof typeof rows): number => Object.keys(rows).indexOf(key);
export const FARMING = numberOf('farmMachinery'), GRAIN_STORES = numberOf('grainStores'), KITCHENS = numberOf('kitchens'), WATERWORKS = numberOf('water'), CLINICS = numberOf('clinics'), SCHOOLS = numberOf('schools');
export const POWER_STORES = numberOf('powerStores'), COAL_STATION = numberOf('coalStation'), GAS_STATION = numberOf('gasStation'), FIRM = numberOf('firm'), COAL_PITS = numberOf('coalPits'), OIL_WELLS = numberOf('oilWells');
export const MACHINES = numberOf('machines'), PARTS_WORKS = numberOf('partsWorks'), RAIL_SHOPS = numberOf('railShops'), HALLS = numberOf('halls'), ROBOT_WORKS = numberOf('robotWorks'), AIR_WORKS = numberOf('airWorks');
export const PUMPS = numberOf('pumps'), DYKES = numberOf('dykes'), FORESTRY = numberOf('forestry'), WORKSHOPS = numberOf('workshops'), BUILDERS = numberOf('builders'), OFFICES = numberOf('offices'), GUARDS = numberOf('guards');
/** Work that only profit needed. It makes nothing that anybody misses, and a council can end it. */
export const isNeedless = (kind: number): boolean => kind > OFFICES && kind <= GUARDS;
/** Services that a council staffs at once. */
export const SERVICES: readonly number[] = [KITCHENS, WATERWORKS, CLINICS, SCHOOLS];

/** What a project can be beside a line of works: numbers after those of the kinds. */
export const HOMES = 40, ROAD = 41, BUS = 42, RAIL = 43, TOOLS = 44;
export interface Other { name: string; site: readonly [number, number, number, number]; rounds: number; cells: readonly [number, number] }
export const OTHER = told('other', {
  40: [{ name: 'homes', site: [3900, 1300, 0, 0], rounds: 2, cells: [1, 1] }, 'brief 29 and brief 16: an estate of 520 flats. One line of homes is one estate. The brief gives it two cells; one is enough, for 31,000 square metres of floor on 62,500 of ground, and Mumbai has no more room'],
  41: [{ name: 'paved road', site: [500, 0, 0, 0], rounds: 1, cells: [0, 0] }, 'brief 29: for a kilometre'],
  42: [{ name: 'bus line', site: [0, 20, 0, 6], rounds: 1, cells: [0, 0] }, 'invented, for a kilometre: stops, and buses at a tonne of new parts each ten'],
  43: [{ name: 'branch rail', site: [900, 450, 10, 20], rounds: 2, cells: [0, 0] }, 'brief 29: for a kilometre; copper and machines invented'],
  44: [{ name: 'better tools', site: [0, 200, 0, 100], rounds: 1, cells: [0, 0] }, 'brief 29 section 5: a shop of jigs takes machines for a year; for each ten lines, invented'],
} satisfies Record<number, readonly [Other, string]>);
export const isLineOf = (kind: number): boolean => kind === ROAD || kind === BUS || kind === RAIL;

export const BUILD = told('build', {
  forWork: [800, 'brief 29 section 5: homes go by a public list, danger and the longest ways first. Of a thousand places in new homes, those that go by the way to work; the others stay with the quarter they stand in. The number invented'],
  flats: [2400, 'brief 29: people in an estate of 520 flats'],
  minutes: [11, 'brief 16: 32 hours and 165 kg of cement a square metre, so 11.6 minutes a kg, rounded down'],
  least: [200_000, 'invented: minutes for a project that takes little cement'],
  parts: [100, 'a site is granted in hundredths of itself, so that it can go on with what is there'],
  tools: [200, 'brief 29 section 5: a fifth less work for good, in thousandths'],
  shut: [300, 'docs/ENGINE.md section 5 W: a line under repair 300 stops'],
  opening: [600, 'invented: repair at the opening. Half worn, after years in which nobody mended what made no profit'],
  idleWear: [4, 'docs/ENGINE.md section 5 W: a quarter of the wear standing still'],
  mendTo: [900, 'invented: councils mend up to this'],
  mendMost: [60, 'invented: repair points a line can win back in a round'],
  mendMinutes: [10, 'invented: minutes to fit a kg of parts'],
});

export const LEARN = told('learn', {
  ratio: [15, 'brief 29 section 5: one teacher for fifteen who learn'],
  onFloor: [5, 'invented: on the floor one teacher can take five'],
  floorSlow: [500, 'invented: who learns on the floor learns half as fast, in thousandths'],
  seats: [3000, 'brief 29 times 5: a workshop has room for so many at once'],
  day: [240, 'invented: minutes a day a person learns'],
  onFloorMost: [50, 'invented: of a thousand in a trade, the most that learn on the floor in a round'],
  season: [25, 'from memory: rice is set out and wheat is cut within three to four weeks, and not over a whole round. Days in a round in which the work of a field counts'],
  hire: [100, 'invented: of a thousand posts that need no long learning, the most filled in a round'],
});

export const LAND = told('land', {
  loss: [960, 'brief 09, D3: about 4 in 100 are lost after the harvest, in thousandths'],
  bare: [650, 'docs/ENGINE.md section 5 L: without fertiliser (invented)'],
  fertiliser: [150, 'invented: kg of fertiliser for a hectare of wheat or rice'],
  heat: [[74, 60, 32, 31, 60, 50, 50], 'brief 21: harvest lost for a degree: maize 7.4, wheat 6.0, rice 3.2, soy 3.1 in 100; the others invented. In thousandths'],
  soilDown: [400, 'invented: millionths of soil lost in a round under two crops a year'],
  spoilOpen: [6, 'brief 09: grain on plinths; 6 of 1,000 a round (invented)'],
  spoilStore: [1, 'brief 11: dry grain hardly spoils; 1 of 1,000 a round'],
  store: [50_000 * T, 'brief 29: a covered store holds 50,000 t'],
  methane: [90, 'invented: kg of carbon dioxide, counted as methane, for a hectare of rice in a round'],
  plant: [2000, 'invented: hectares a line of forestry plants in a round'],
});

export const GROUNDS = told('grounds', {
  opening: [[620_000, 640_000, 1_000_000, 450_000, 0], 'invented: soil, wells, river store, cover and ice at the opening, in millionths'],
  damaged: [650_000, 'invented: soil, wells or cover that open under this, in millionths, count as damaged; the rule is in docs/ENGINE.md section 13'],
  will: [800, 'invented: will to sow at the opening, in thousandths'],
  soilUp: [60, 'invented: millionths of soil that fields with pulses or rest win back in a round'],
  uptake: [1500, 'brief 21: 100 million hectares take in about 1.3 Gt a year at full growth; here kg for a hectare of young or grown wood in a round, rounded down to half'],
  grow: [50, 'docs/ENGINE.md section 5 D: young wood needs 20 years, so 50 of 1,000 a year are grown'],
});

export const POWER = told('power', {
  store: [20_000, 'invented: MWh a line of power stores holds'],
  back: [850, 'brief 13: 85 in 100 come back from a battery, in thousandths'],
});

export const SKY = told('sky', {
  coal: [1100, 'brief 13: kg of carbon dioxide for a MWh from coal'],
  gas: [450, 'from memory: kg for a MWh from gas'],
  fires: [30, 'invented: kg of carbon dioxide for a person in a round from cooking and heating'],
  heat: [1_500_000, 'docs/ENGINE.md section 5 K'],
  methane: [500_000, 'docs/ENGINE.md section 5 K'],
  haze: [400_000, 'docs/ENGINE.md section 5 K'],
  rest: [[8_700_000_000, 9_200_000_000], 'brief 21: the world outside a window gives off about 35 Gt a year, in tonnes a round now and, unhelped, after forty years (the second invented)'],
  hotMost: [480, 'docs/ENGINE.md section 5 K'],
  tenth: [60, 'docs/ENGINE.md section 5 K: thousandths more hot minutes for a tenth of a degree'],
});

export const TRUST = told('trust', {
  broken: [60, 'docs/JOB-10-TRUST.md (invented there)'],
  power: [100, 'docs/JOB-10-TRUST.md'],
  order: [20, 'docs/JOB-10-TRUST.md'],
  longer: [40, 'docs/JOB-10-TRUST.md: a longer week unexplained'],
  without: [40, 'docs/JOB-10-TRUST.md: people went without'],
  kept: [10, 'docs/JOB-10-TRUST.md'],
  inUse: [40, 'docs/JOB-10-TRUST.md: something in use. Here it is won whole only when it reaches the whole place'],
  heard: [4, 'invented: for each who uses something new, so many hear of it'],
  lighter: [60, 'docs/JOB-10-TRUST.md: lighter work at the year\'s end'],
  word: [40, 'docs/JOB-10-TRUST.md: a meeting\'s word kept'],
  up: [80, 'docs/JOB-10-TRUST.md: the most won in a round'],
  down: [150, 'docs/JOB-10-TRUST.md: the most lost in a round'],
  consentMet: [400, 'invented: with an open meeting about a live act people agree from here'],
  consent: [500, 'docs/ENGINE.md section 5 U: people lend a hand from 500. Extra shifts are then agreed to'],
  putOut: [20, 'invented: lost in every round in which more than one in a hundred people wait for a place since their work was ended'],
  shift: [30, 'invented: lost in a round of extra shifts that were not agreed to'],
  holdUnder: [250, 'docs/ENGINE.md section 5 U'],
  come: [1200, 'invented: of a thousand who are called to work, those who stay away for each point of trust under `holdUnder`, in thousandths of a person: 300 at nought. Strikes, slow work, and people who see to their own'],
  holdMost: [200, 'docs/ENGINE.md section 5 U: a fifth of what is above the need, in thousandths'],
  longerBy: [30, 'docs/JOB-10-TRUST.md: half a shift a week, here minutes a day'],
  journey: [20, 'invented: lost when more than a tenth of those who work travel over the mark for two rounds'],
  crushed: [20, 'invented: lost when more than a tenth of those who work ride crushed, on top of what a long way costs, and like that only while it is new'],
  opening: [[350, 350, 300, 300, 350, 350, 300, 300], 'docs/ENGINE.md section 5 U: 300 to 400 at the opening; by group'],
});

export const COUNCIL = told('council', {
  tasks: [2, 'docs/ENGINE.md section 5 C: tasks a round before anything is built'],
  minutes: [60_000, 'invented: a task takes a thousand hours of meetings in a district of a million'],
  meets: [1000, 'invented: minutes of one person who takes a turn'],
  checks: [0b1010111, 'invented: recall, rotation, open books, a court that no office appoints and an end date on every power are there; inspection and arms held by the district are not'],
  sitesPer: [400_000, 'invented: people for each live site a council runs by itself'],
  reserve: [2, 'invented: of these, months of bread a council wants to keep beside the round'],
  worth: [{ water: 20, care: 30, school: 60, danger: 240, poor: 30 }, 'invented: minutes a day that one person without it counts for, beside the hours it costs'],
  atOnce: [4, 'invented: lines a council begins at one site at most'],
  ahead: [250, 'invented: of a thousand of a good in the yard, what a council keeps back from new sites'],
});

export const REACTION = told('reaction', {
  core: [40, 'invented: persons in the old armed core for a million people'],
  recruit: [50, 'docs/ENGINE.md section 5 R: one in fifty with an open cause'],
  feeds: [600, 'invented: kg of goods for a hundred followers in a round'],
  guards: [400, 'brief 25 (invented): hands for a guard a round, for each million people'],
  door: [200, 'invented: kg of grain a round that leave by a hidden door, for each in the core'],
  stores: [200_000, 'invented: kg a band has hidden at the opening'],
  losesAt: [4, 'docs/ENGINE.md section 5 R: without stores a quarter of the followers go each round'],
  won: [2, 'docs/ENGINE.md section 5 R: quiet rounds after which a district is won'],
});

export const EVENTS = told('events', {
  flood: [100_000, 'brief 22 has floods each monsoon; the odds a monsoon for a place that floods like most, in millionths, invented'],
  dry: [200_000, 'from memory: about one monsoon in five is weak in India. Odds a year for a place'],
  dryWater: [500, 'invented: of a thousand, what rivers, canals and rain still bring in a dry season'],
  dryLoss: [150, 'invented: of a thousand kg of a crop that stood through a dry season, lost beside what its water costs'],
  late: [200_000, 'brief 09, C1: of a hundred planned grain trains 21 did not leave in 2021-22. Here a line stands still in one round of five; the form is invented'],
  lateTicks: [200, 'invented: for a month'],
  washTicks: [300, 'invented: a flood shuts a line for a month and a half'],
  heat: [150_000, 'brief 09: the heat of spring 2022; the odds invented, higher than in the past because the world is warmer'],
  slide: [100_000, 'brief 16: landslides in Mumbai in 2021 and 2026; the odds for a place with endangered homes invented'],
  breakdown: [20_000, 'invented: a works with worn lines loses some, in millionths'],
  most: [900_000, 'docs/ENGINE.md section 5 V'],
  floodLoss: [60, 'invented: of a thousand kg in open yards, lost to a flood'],
  heatLoss: [135, 'brief 09, D2: the wheat of 2022 was 13 in 100 smaller, in thousandths'],
  killed: [[20, 1_000_000], 'brief 16, L1: 8 to 32 dead in a slide; for a million in endangered homes'],
});

export const OFFICE = told('office', {
  needless: [[100, 45, 28, 30], 'of a thousand posts in offices, shops and other work at the opening, those of the four kinds that only profit needed. Together 203: brief 19 section 3 gives trade, finance, law and government 37 of 60.6 minutes of such work and lets a third of it end; that the whole third is this work, and how it falls on the four, is invented'],
  slack: [100, 'invented: of a thousand parts of the office work that is needed, those that can be left undone before goods come late'],
  rooms: [6, 'invented: lines of empty offices that make one estate of homes or one workshop: 10 square metres of floor for each who worked there, half of it fit to use, against 31,000 in an estate (brief 29)'],
  refit: [250, 'invented: of a thousand parts of the goods and the work of a new building, what it takes to make it in rooms that stand'],
  drafts: [100, 'invented: of a thousand office minutes, what drafts save at full use'],
  opening: [100, 'invented: use of drafts at the opening, in thousandths'],
  skill: [900, 'invented: skill by hand at the opening, in thousandths'],
  grows: [25, 'invented: use of drafts, in thousandths more a round where there is current'],
  check: [20, 'invented: of a thousand office minutes, spent on checking drafts by hand'],
  fade: [10, 'docs/ENGINE.md section 5 M: skill by hand lost in a round with little handwork'],
  floor: [200, 'docs/ENGINE.md section 5 M'],
});

export const HABIT = told('habit', {
  rounds: [[12, 8, 6, 4], 'docs/ENGINE.md section 5 O and brief 20: a question closes in 4 to 12 rounds'],
  means: [200, 'invented: of a thousand people who need a kitchen, those served, before sharing the housework can be argued'],
});

/** Crops: when they are in the ground, kg and water (cubic metres) and minutes of work for a hectare, and the row of `area`. */
export interface Crop { name: string; area: number; sow: number; reap: number; kg: number; water: number; work: number; reaping: number; of: number }
export const CROPS = told('crops', {
  wheat: [{ name: 'wheat', area: 1, sow: 2, reap: 0, kg: 5410, water: 1500, work: 2400, reaping: 2400, of: 1 }, 'brief 09, D7: 5.09 Mt on 941,503 ha. Water a round and work invented. Round 0 is April to June'],
  rice: [{ name: 'rice', area: 2, sow: 0, reap: 2, kg: 4490, water: 5000, work: 12_500, reaping: 4800, of: 2 }, 'brief 09, D2: 14.36 Mt in Punjab on about 3.2 million ha (the area from memory). Work worked out from brief 09, P5: about a million migrants come to Punjab for the paddy, by area a quarter of them to the Malwa, so planting takes the hands that live there and 250,000 more. A window has nobody outside it who could come. Water and reaping invented'],
  millet: [{ name: 'coarse grain and pulses', area: 5, sow: 1, reap: 2, kg: 1400, water: 300, work: 3600, reaping: 3600, of: 5 }, 'invented'],
} satisfies Record<string, readonly [Crop, string]>);
export const CROP_LIST: readonly Crop[] = Object.values(CROPS);

/** What one trip costs its home stretch, for each day of the way one way. */
export const TRIP = told('trip', {
  minutes: [24_000, 'invented: two crews of four, and the yard, for a day out and a day back'],
  loading: [41_600, 'invented: 20 minutes for a tonne by hand and crane, on 2,080 t'],
  noon: [45, 'invented: MWh by day for a day of the way; brief 15 has about 10 to 15 Wh a tonne and km'],
  evening: [15, 'invented: the same in the evening'],
  wear: [8, 'invented: repair a track loses in a round, in thousandths'],
  mend: [20, 'invented: repair a track can win back in a round'],
  steel: [40, 'invented: kg of steel for a point of repair and a kilometre'],
  work: [600, 'invented: minutes for the same'],
});
