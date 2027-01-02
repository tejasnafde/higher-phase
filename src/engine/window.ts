// The first window: Faridabad, the Punjab Malwa, Mumbai and Rewari, four years of sixteen rounds (ENGINE.md section 8). Opening numbers only, and no rule.
// Each block of numbers has its source or the word "invented" beside it, as in data.ts.
import { told, TRIP } from './data';
import type { LifeData, LocalKind, PlaceData, QuarterData } from './life';
import { COAL, EVENING, GOODS, GRAIN, MEDICINE, MINUTES, NOON, PARTS, STATION, STEEL, CEMENT, COPPER, type RegionData, type StretchData, type Take, WATER, WIRE, type WorldData } from './world';

const T = 1000, CLOTH = 13, FERTILISER = 2;
type Works = QuarterData['works'];
const q = (name: string, kind: 'town' | 'country', east: number, north: number, people: number, homes: readonly [poor: number, endangered: number], works: Works): QuarterData => ({ name, kind, east, north, people, homes, works });

/** Quarters, with cells from the south-west corner. Places and people are estimates of this file; only the sums follow a brief. */
const WHERE = told('window', {
  faridabad: [[
    q('Old Faridabad', 'town', 58, 74, 430_000, [300, 10], { machines: 8, offices: 130, schools: 8, clinics: 6, water: 7, cloth: 3, partsWorks: 1 }),
    q('New Town', 'town', 50, 66, 390_000, [160, 0], { machines: 14, offices: 160, schools: 8, clinics: 7, water: 8, partsWorks: 1 }),
    q('Ballabgarh', 'town', 60, 44, 360_000, [320, 10], { machines: 9, offices: 60, schools: 6, clinics: 4, water: 5, cloth: 4, partsWorks: 1 }),
    q('Sarai', 'town', 52, 94, 330_000, [420, 20], { machines: 7, offices: 70, schools: 5, clinics: 3, water: 4, cloth: 4 }),
    q('Neharpar', 'town', 76, 64, 380_000, [120, 0], { offices: 30, schools: 6, clinics: 4, water: 6, builders: 20 }),
    q('Prithla', 'town', 64, 24, 150_000, [350, 10], { machines: 2, offices: 14, schools: 2, clinics: 1, water: 2, builders: 10 }),
    q('River villages', 'country', 92, 50, 160_000, [380, 30], { farmMachinery: 26, offices: 5, schools: 2, clinics: 1, water: 1 }),
    q('Hill villages', 'country', 36, 46, 110_000, [420, 40], { farmMachinery: 14, offices: 3, schools: 1, clinics: 1, water: 1 }),
  ], 'brief 29 section 4: 2.31 million people; brief 09 W1: engineering with 30,240 workers in listed units, here 48,000. The split by quarter is invented'],
  malwa: [[
    q('Bathinda', 'town', 30, 40, 560_000, [240, 10], { offices: 130, schools: 9, clinics: 7, water: 8, cloth: 5, partsWorks: 1, grainStores: 24, builders: 20 }),
    q('Sangrur', 'town', 120, 60, 480_000, [260, 10], { offices: 100, schools: 8, clinics: 6, water: 7, cloth: 4, machines: 2, grainStores: 20, builders: 20 }),
    q('Moga', 'town', 76, 110, 440_000, [260, 10], { offices: 90, schools: 7, clinics: 5, water: 6, cloth: 3, grainStores: 18, builders: 10 }),
    q('Muktsar', 'town', 14, 84, 360_000, [300, 10], { offices: 70, schools: 6, clinics: 4, water: 5, grainStores: 12, builders: 10 }),
    q('Southern villages', 'country', 60, 24, 1_250_000, [380, 20], { farmMachinery: 260, offices: 90, schools: 17, clinics: 8, water: 9 }),
    q('Eastern villages', 'country', 132, 92, 1_320_000, [380, 20], { farmMachinery: 280, offices: 90, schools: 18, clinics: 8, water: 9 }),
    q('Northern villages', 'country', 90, 136, 1_260_000, [380, 20], { farmMachinery: 270, offices: 90, schools: 17, clinics: 8, water: 9 }),
    q('Canal villages', 'country', 24, 120, 1_130_000, [420, 30], { farmMachinery: 240, offices: 80, schools: 15, clinics: 7, water: 8 }),
  ], 'brief 29 section 4: 6.8 million people in five districts; the split is invented. Cells are drawn together: a hectare here is not a hectare of the map'],
  mumbai: [[
    q('Island City', 'town', 30, 22, 1_900_000, [380, 20], { offices: 1100, schools: 36, clinics: 34, water: 34, ports: 6, cloth: 10, medicine: 2 }),
    q('Mill Land', 'town', 34, 42, 1_500_000, [450, 20], { offices: 720, schools: 28, clinics: 24, water: 24, cloth: 22, partsWorks: 2 }),
    q('Bandra and Kurla', 'town', 40, 64, 2_600_000, [480, 30], { offices: 980, schools: 44, clinics: 30, water: 36, cloth: 26, medicine: 3, partsWorks: 2 }),
    q('Andheri', 'town', 34, 88, 2_500_000, [420, 20], { offices: 850, schools: 42, clinics: 30, water: 38, cloth: 20, medicine: 3, partsWorks: 2, builders: 40 }),
    q('Borivali', 'town', 34, 120, 2_300_000, [380, 20], { offices: 380, schools: 38, clinics: 26, water: 36, cloth: 8, builders: 40 }),
    q('Ghatkopar slopes', 'town', 56, 76, 1_700_000, [560, 110], { offices: 240, schools: 24, clinics: 12, water: 18, cloth: 16, machines: 2, builders: 40 }),
    q('Govandi', 'town', 56, 56, 1_100_000, [640, 60], { offices: 110, schools: 13, clinics: 6, water: 10, cloth: 8 }),
    q('Thane', 'town', 72, 104, 1_500_000, [340, 30], { offices: 330, schools: 26, clinics: 18, water: 24, cloth: 10, machines: 6, partsWorks: 2, builders: 20 }),
    q('Navi Mumbai', 'town', 88, 54, 1_300_000, [220, 10], { offices: 320, schools: 24, clinics: 18, water: 24, cloth: 6, ports: 6, medicine: 3, partsWorks: 2, builders: 20 }),
  ], 'brief 29 section 4: 16.4 million people round the harbour; brief 16: 42 to 63 in 100 in informal homes, 249 sites that slide. The split is invented'],
  rewari: [[
    q('Rewari', 'town', 90, 96, 260_000, [260, 10], { offices: 60, schools: 5, clinics: 3, water: 4, railShops: 6, partsWorks: 1, grainStores: 2, cloth: 1, builders: 6 }),
    q('Dharuhera', 'town', 124, 116, 150_000, [280, 0], { offices: 24, schools: 2, clinics: 1, water: 2, machines: 3, cloth: 1, builders: 4 }),
    q('Bawal', 'town', 70, 66, 110_000, [300, 10], { offices: 14, schools: 2, clinics: 1, water: 1, machines: 2 }),
    q('Eastern villages', 'country', 130, 80, 300_000, [400, 20], { farmMachinery: 60, offices: 16, schools: 4, clinics: 1, water: 2 }),
    q('Western villages', 'country', 48, 110, 280_000, [420, 20], { farmMachinery: 56, offices: 14, schools: 4, clinics: 1, water: 2 }),
  ], 'brief 29 section 4: 1.1 million people; brief 09: the freight junction. The split is invented'],
});

/** Goods that come in from the rest of the world each round, or go out to it, in tonnes. What goes out is promised, and is heard at rank 3. */
const EDGE = told('edge', {
  faridabad: [{ come: [[CEMENT, 150_000], [STEEL, 52_000], [COPPER, 200], [COAL, 420_000], [MEDICINE, 130], [CLOTH, 500]], go: [[PARTS, 2200]] }, 'invented: cement near the Indian average for a head in the plan (290 kg a year, from memory); half of the machines are promised elsewhere'],
  malwa: [{ come: [[CEMENT, 260_000], [STEEL, 80_000], [COAL, 1_150_000], [FERTILISER, 130_000], [MEDICINE, 420], [CLOTH, 9500], [PARTS, 900]], go: [[GRAIN, 1_350_000]] }, 'brief 09 section 4: other cities hold the rest of the harvest by pledge; the amounts invented'],
  mumbai: [{ come: [[GRAIN, 262_000], [CEMENT, 620_000], [STEEL, 200_000], [COPPER, 800], [COAL, 2_650_000], [MEDICINE, 200], [PARTS, 1100]], go: [] }, 'brief 09 section 6: the ration, ten loads a year, is under a quarter of the cereal the city eats, and the rest is bought elsewhere: here the Malwa owes a third'],
  rewari: [{ come: [[CEMENT, 70_000], [STEEL, 26_000], [COAL, 190_000], [FERTILISER, 16_000], [MEDICINE, 70], [CLOTH, 1500], [PARTS, 120]], go: [] }, 'invented'],
});

const OPEN = told('opening', {
  stock: [{
    Faridabad: [[GRAIN, 70_000], [COAL, 420_000], [STEEL, 60_000], [CEMENT, 160_000], [COPPER, 300], [PARTS, 1300], [CLOTH, 5000], [MEDICINE, 160]],
    Malwa: [[GRAIN, 4_200_000], [COAL, 1_150_000], [STEEL, 80_000], [CEMENT, 260_000], [FERTILISER, 150_000], [PARTS, 1200], [CLOTH, 15_000], [MEDICINE, 500]],
    Mumbai: [[GRAIN, 420_000], [COAL, 2_700_000], [STEEL, 200_000], [CEMENT, 620_000], [COPPER, 900], [PARTS, 1900], [CLOTH, 36_000], [MEDICINE, 1300]],
    Rewari: [[GRAIN, 40_000], [COAL, 190_000], [STEEL, 26_000], [CEMENT, 70_000], [FERTILISER, 20_000], [PARTS, 250], [CLOTH, 2500], [MEDICINE, 90]],
  } as Record<string, readonly (readonly [number, number])[]>, 'about a round of use, in tonnes, invented; grain in the Malwa from brief 09 D1: the stores of Punjab are full'],
  reserve: [{ Faridabad: 18_000, Malwa: 54_000, Mumbai: 130_000, Rewari: 9000 } as Record<string, number>, 'a month of bread, in tonnes; brief 09 K1: Mumbai once held a store of 134,000 t'],
  restart: [{ Faridabad: 40_000, Malwa: 110_000, Mumbai: 250_000, Rewari: 18_000 } as Record<string, number>, 'docs/ENGINE.md section 4: ten days of fuel, in tonnes; invented'],
  kept: [{ Faridabad: 260, Malwa: 330, Mumbai: 300, Rewari: 280 } as Record<string, number>, 'brief 09 P1: nearly a third of Punjab is Dalit and mostly landless; the others invented. In thousandths'],
  crops: [{ Faridabad: [['wheat', 26_000], ['rice', 9000]], Malwa: [['wheat', 941_503], ['rice', 800_000], ['coarse', 40_000]], Mumbai: [], Rewari: [['wheat', 62_000], ['coarse', 50_000]] } as Record<string, PlaceData['crops']>, 'brief 09 D7 for the wheat of the Malwa; the others invented, in hectares'],
  other: [{ Faridabad: [4000, 9000, 2000, 24_000], Malwa: [60_000, 20_000, 9000, 120_000], Mumbai: [0, 30_000, 14_000, 60_000], Rewari: [9000, 6000, 1000, 14_000] } as Record<string, PlaceData['other']>, 'invented: hectares resting, of forest, of wet land, built on'],
  water: [{ Faridabad: [200e6, 260e6, 130e6, 110e6], Malwa: [2200e6, 2500e6, 900e6, 800e6], Mumbai: [700e6, 900e6, 700e6, 700e6], Rewari: [60e6, 90e6, 50e6, 50e6] } as Record<string, PlaceData['water']>, 'invented: cubic metres from rivers, canals and the yearly rain, by round'],
  wells: [{ Faridabad: [150e6, 9000e6, 25e6], Malwa: [3800e6, 160_000e6, 700e6], Mumbai: [20e6, 400e6, 5e6], Rewari: [110e6, 6000e6, 18e6] } as Record<string, PlaceData['wells']>, 'the most that can be pumped in a round, the whole store, and what comes back in a round, in cubic metres, invented; brief 09 E1: Punjab draws 157 in 100 of what comes back'],
  hot: [{ Faridabad: [90, 60, 10, 0], Malwa: [90, 60, 5, 0], Mumbai: [70, 30, 30, 10], Rewari: [100, 60, 10, 0] } as Record<string, PlaceData['hot']>, 'invented: minutes a day too hot to work outside, by round'],
  flood: [{ Faridabad: 1000, Malwa: 1000, Mumbai: 4000, Rewari: 300 } as Record<string, number>, 'brief 16: Mumbai floods every monsoon; the factors invented, in thousandths'],
  power: [{ Faridabad: [3, 1], Malwa: [8, 8], Mumbai: [18, 4], Rewari: [2, 2] } as Record<string, readonly [number, number]>, 'invented: lines of coal stations, and of sun and wind'],
});

/** Local lines at the opening: kind, two quarters by their number, and how many programmes of buses or trains run there. */
const LOCAL = told('local', {
  Faridabad: [[['road', 0, 1, 1], ['road', 0, 3, 1], ['road', 1, 2, 1], ['road', 1, 3, 1], ['road', 2, 5, 1], ['road', 0, 4, 1], ['bus', 0, 1, 3], ['bus', 1, 2, 2], ['bus', 0, 3, 2], ['rail', 0, 2, 1], ['road', 6, 2, 1], ['road', 7, 1, 1]], 'invented'],
  Malwa: [[['road', 0, 4, 1], ['road', 1, 5, 1], ['road', 2, 6, 1], ['road', 3, 7, 1], ['bus', 0, 4, 2], ['bus', 1, 5, 2], ['bus', 2, 6, 2], ['bus', 3, 7, 1]], 'invented'],
  Mumbai: [[['rail', 0, 1, 9], ['rail', 1, 2, 9], ['rail', 2, 3, 8], ['rail', 3, 4, 7], ['rail', 2, 5, 5], ['rail', 5, 7, 4], ['rail', 2, 6, 3], ['rail', 6, 8, 2], ['bus', 0, 1, 6], ['bus', 1, 2, 6], ['bus', 2, 3, 8], ['bus', 3, 5, 6], ['bus', 5, 6, 3], ['road', 0, 1, 1], ['road', 1, 2, 1], ['road', 2, 3, 1], ['road', 3, 4, 1], ['road', 2, 5, 1], ['road', 5, 6, 1], ['road', 5, 7, 1], ['road', 6, 8, 1]], 'brief 16 C2: a city on its suburban railway; the numbers invented'],
  Rewari: [[['road', 0, 1, 1], ['road', 0, 2, 1], ['road', 0, 3, 1], ['road', 0, 4, 1], ['road', 1, 3, 1], ['bus', 0, 1, 1], ['bus', 0, 4, 1]], 'invented'],
});

/** The railway between the four, with the stretches where the world is cut off left out. */
const LINES = told('line', {
  'Bathinda line': [{ a: 'Malwa', b: 'Rewari', days: 1, km: 301, single: true, paths: 540, sets: 4, crews: 5, home: 'Malwa' }, 'brief 09 F4: 301 km. Paths, sets and crews invented: the line also carries others'],
  'Ludhiana line': [{ a: 'Malwa', b: 'Faridabad', days: 2, km: 447, single: true, paths: 360, sets: 2, crews: 3, home: 'Malwa' }, 'brief 09 F2: 447 km, single track; the rest invented'],
  'Dadri line': [{ a: 'Faridabad', b: 'Rewari', days: 1, km: 127, single: false, paths: 900, sets: 2, crews: 3, home: 'Rewari' }, 'brief 09 F3: 127 km; the rest invented'],
  'Western line': [{ a: 'Rewari', b: 'Mumbai', days: 3, km: 1377, single: false, paths: 900, sets: 9, crews: 10, home: 'Rewari' }, 'brief 09 F1: 1,504 km less 127; the rest invented'],
} satisfies Record<string, readonly [StretchData | object, string]>) as Record<string, Omit<StretchData, 'name' | 'trip'> & { km: number }>;

const ORDER = ['Faridabad', 'Malwa', 'Mumbai', 'Rewari'] as const;
const SIZES: Record<string, readonly [wide: number, deep: number, quarters: readonly QuarterData[], edge: keyof typeof EDGE]> = {
  Faridabad: [128, 128, WHERE.faridabad, 'faridabad'], Malwa: [160, 160, WHERE.malwa, 'malwa'], Mumbai: [160, 192, WHERE.mumbai, 'mumbai'], Rewari: [192, 192, WHERE.rewari, 'rewari'],
};

/** What a MWh takes: free current first, then coal, then a wire from a neighbour that burns coal there and loses 3 in 100. */
export const coalPower = (at?: string): readonly Take[] => {
  if (at === undefined) return [[STATION, 1], [GOODS + COAL, 580], [MINUTES + 1, 12], [WATER, 2]];
  return [[STATION, 1, at], [GOODS + COAL, 598, at], [MINUTES + 1, 12, at], [WATER, 2, at], [WIRE, 1]];
};
const SOURCES_OF: Record<string, string> = { Faridabad: 'Rewari', Malwa: 'Rewari', Mumbai: 'Rewari', Rewari: 'Malwa' };

const WHERE_PEOPLE = (name: string): number => SIZES[name]![2].reduce((n, x) => n + x.people, 0);

/** Grain for Mumbai on open ground. `seats` are the names of the four delegations, in the order of Faridabad, Malwa, Mumbai and Rewari. */
export function grainForMumbai(seats: readonly string[] = ORDER, control: 'player' | 'bot' = 'player'): WorldData {
  const regions: RegionData[] = ORDER.map((name) => ({
    name, people: WHERE_PEOPLE(name), stock: OPEN.stock[name]!.map(([good, t]) => [good, t * T] as const), reserve: [[GRAIN, OPEN.reserve[name]! * T]], restart: OPEN.restart[name]! * T,
    noon: [[[NOON, 1]], coalPower(), coalPower(SOURCES_OF[name])], evening: [[[EVENING, 1]], coalPower(), coalPower(SOURCES_OF[name])],
  }));
  const places: PlaceData[] = ORDER.map((name) => {
    const [wide, deep, quarters, edge] = SIZES[name]!;
    return {
      at: name, wide, deep, quarters, lines: LOCAL[name] as unknown as readonly (readonly [LocalKind, number, number, number])[], kept: OPEN.kept[name]!, crops: OPEN.crops[name]!, other: OPEN.other[name]!, water: OPEN.water[name]!, wells: OPEN.wells[name]!, hot: OPEN.hot[name]!, flood: OPEN.flood[name]!,
      stations: OPEN.power[name]!, wire: 40_000, come: EDGE[edge].come as unknown as PlaceData['come'], go: EDGE[edge].go as unknown as PlaceData['go'],
    };
  });
  const stretches: StretchData[] = Object.entries(LINES).map(([name, { km: _, ...s }]) => ({ ...s, name, trip: { group: 1, minutes: TRIP.minutes * s.days + TRIP.loading, noon: TRIP.noon * s.days, evening: TRIP.evening * s.days } }));
  const life: LifeData = { places, kilometres: Object.fromEntries(Object.entries(LINES).map(([name, s]) => [name, s.km])), rounds: 16, whole: false };
  return { key: 'grain-for-mumbai-open-ground', ration: 8, regions, stretches, seats: seats.map((name, i) => ({ name, regions: [ORDER[i]!], control })), life };
}
