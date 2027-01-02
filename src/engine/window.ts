// The first window: Faridabad, the Punjab Malwa, Mumbai and Rewari, four years of sixteen rounds (ENGINE.md section 8). Opening numbers only, and no rule.
// Each block of numbers has its source or the word "invented" beside it, as in data.ts.
import { told, TRIP } from './data';
import { fromSheet, type Sheet } from './ground';
import type { LifeData, LocalKind, PlaceData, QuarterData } from './life';
import type { Settings } from './settings';
import { COAL, EVENING, GOODS, GRAIN, MEDICINE, MINUTES, NOON, PARTS, STATION, STEEL, CEMENT, COPPER, type RegionData, type StretchData, type Take, WATER, WIRE, type WorldData } from './world';

const T = 1000, CLOTH = 13, FERTILISER = 2;
type Works = QuarterData['works'];
const q = (name: string, kind: 'town' | 'country', east: number, north: number, people: number, homes: readonly [poor: number, endangered: number], works: Works): QuarterData => ({ name, kind, east, north, people, homes, works });

/** Quarters, with cells from the south-west corner. */
const WHERE = told('window', {
  faridabad: [[
    q('Old Faridabad', 'town', 75, 107, 226_000, [320, 10], { offices: 110, schools: 4, clinics: 3, water: 3, machines: 6, cloth: 2, partsWorks: 1 }),
    q('New Industrial Township', 'town', 67, 95, 340_000, [180, 0], { offices: 130, schools: 6, clinics: 4, water: 5, machines: 14, partsWorks: 1, builders: 10 }),
    q('Dabua and Jawahar Colony', 'town', 60, 89, 356_000, [460, 30], { offices: 30, schools: 6, clinics: 4, water: 5, machines: 3, cloth: 4 }),
    q('Sarai Khwaja', 'town', 70, 132, 190_000, [420, 20], { offices: 30, schools: 3, clinics: 2, water: 3, machines: 4, cloth: 2 }),
    q('Surajkund', 'town', 61, 138, 72_000, [380, 30], { offices: 8, schools: 1, clinics: 1, water: 1 }),
    q('Badkhal and Sainik Colony', 'town', 60, 102, 124_000, [200, 10], { offices: 40, schools: 2, clinics: 1, water: 2, machines: 2 }),
    q('Ballabgarh', 'town', 77, 74, 258_000, [330, 10], { offices: 60, schools: 4, clinics: 3, water: 4, machines: 8, cloth: 3, partsWorks: 1 }),
    q('Sectors by the canal', 'town', 79, 83, 131_000, [120, 0], { offices: 40, schools: 2, clinics: 2, water: 2 }),
    q('Neharpar', 'town', 91, 101, 306_000, [150, 0], { offices: 24, schools: 5, clinics: 4, water: 4, builders: 20 }),
    q('Tigaon', 'country', 105, 78, 88_000, [380, 30], { offices: 6, schools: 1, clinics: 1, water: 1, farmMachinery: 14 }),
    q('Pali', 'country', 41, 99, 38_000, [420, 40], { offices: 2, schools: 1, water: 1, farmMachinery: 4 }),
    q('Dhauj', 'country', 32, 62, 56_000, [440, 40], { offices: 3, schools: 1, clinics: 1, water: 1, farmMachinery: 7 }),
    q('Sikri and Fatehpur Biloch', 'country', 64, 45, 65_000, [380, 20], { offices: 4, schools: 1, clinics: 1, water: 1, machines: 3, farmMachinery: 7 }),
    q('Chhainsa', 'country', 133, 40, 37_000, [400, 30], { offices: 2, schools: 1, water: 1, farmMachinery: 4 }),
    q('Mohna', 'country', 124, 20, 32_000, [400, 40], { offices: 2, farmMachinery: 4 }),
  ], 'places, cells and people: docs/open-ground/REAL-GROUND.md, estimates for 2030 from the census of 2011; brief 09 W1: engineering with 30,240 workers in listed units, here 48,000. Works and homes by quarter are invented'],
  malwa: [[
    q('Bathinda', 'town', 276, 225, 869_000, [260, 10], { offices: 150, schools: 12, clinics: 7, water: 8, cloth: 4, partsWorks: 1, grainStores: 14, builders: 20 }),
    q('Rampura Phul', 'country', 388, 252, 348_000, [380, 20], { offices: 30, schools: 5, clinics: 3, water: 3, farmMachinery: 75, grainStores: 5 }),
    q('Talwandi Sabo', 'country', 329, 125, 348_000, [380, 20], { offices: 25, schools: 5, clinics: 3, water: 3, farmMachinery: 75, grainStores: 5 }),
    q('Moga', 'town', 363, 494, 671_000, [280, 10], { offices: 110, schools: 10, clinics: 5, water: 6, cloth: 2, grainStores: 12, builders: 10 }),
    q('Nihal Singh Wala', 'country', 404, 394, 184_000, [380, 20], { offices: 12, schools: 3, clinics: 1, water: 2, farmMachinery: 40, grainStores: 2 }),
    q('Bagha Purana', 'country', 334, 437, 244_000, [380, 20], { offices: 16, schools: 3, clinics: 2, water: 2, farmMachinery: 52, grainStores: 3 }),
    q('Sri Muktsar Sahib', 'country', 110, 343, 370_000, [400, 30], { offices: 35, schools: 5, clinics: 3, water: 3, farmMachinery: 72, grainStores: 5 }),
    q('Malout', 'country', 104, 216, 390_000, [420, 30], { offices: 35, schools: 6, clinics: 3, water: 4, farmMachinery: 80, grainStores: 5 }),
    q('Giddarbaha', 'country', 169, 221, 245_000, [420, 30], { offices: 16, schools: 4, clinics: 2, water: 2, farmMachinery: 53, grainStores: 3 }),
    q('Malerkotla', 'country', 636, 365, 494_000, [360, 10], { offices: 48, schools: 7, clinics: 4, water: 5, farmMachinery: 95, cloth: 2, grainStores: 4 }),
    q('Dhuri', 'country', 630, 296, 287_000, [360, 10], { offices: 30, schools: 4, clinics: 2, water: 3, farmMachinery: 62, cloth: 1, grainStores: 4 }),
    q('Sangrur', 'country', 621, 241, 406_000, [340, 10], { offices: 45, schools: 6, clinics: 3, water: 4, farmMachinery: 82, cloth: 1, machines: 2, grainStores: 5, builders: 20 }),
    q('Sunam', 'country', 604, 189, 368_000, [360, 20], { offices: 28, schools: 5, clinics: 3, water: 3, farmMachinery: 78, cloth: 1, grainStores: 4 }),
    q('Lehragaga', 'country', 607, 105, 143_000, [400, 20], { offices: 9, schools: 2, clinics: 1, water: 1, farmMachinery: 32, grainStores: 2 }),
    q('Moonak', 'country', 638, 52, 145_000, [400, 20], { offices: 9, schools: 2, clinics: 1, water: 1, farmMachinery: 32, grainStores: 1 }),
  ], 'places, cells and people: docs/open-ground/REAL-GROUND.md, estimates from the census of 2011 by tehsil. A quarter is a town with the villages round it. Two are counted as town, so that 72 in 100 live in the country, near the census (from memory). Works and homes by quarter are invented'],
  mumbai: [[
    q('Colaba and Fort', 'town', 39, 39, 185_000, [250, 10], { offices: 500, schools: 3, clinics: 2, water: 3, ports: 2 }),
    q('Girgaon and Dongri', 'town', 36, 55, 608_000, [420, 20], { offices: 300, schools: 10, clinics: 7, water: 9, cloth: 4 }),
    q('Byculla and Mazgaon', 'town', 41, 63, 385_000, [440, 20], { offices: 200, schools: 7, clinics: 5, water: 6, cloth: 6, ports: 3 }),
    q('Parel and the mill land', 'town', 42, 73, 739_000, [400, 20], { offices: 550, schools: 12, clinics: 9, water: 11, cloth: 14, partsWorks: 2 }),
    q('Dharavi and Dadar', 'town', 49, 89, 1_128_000, [620, 30], { offices: 350, schools: 19, clinics: 14, water: 17, cloth: 22, partsWorks: 1 }),
    q('Bandra', 'town', 44, 100, 891_000, [440, 20], { offices: 550, schools: 15, clinics: 11, water: 13, cloth: 8 }),
    q('Andheri', 'town', 49, 127, 1_667_000, [430, 20], { offices: 850, schools: 28, clinics: 20, water: 25, cloth: 18, medicine: 4, partsWorks: 2, builders: 30 }),
    q('Goregaon and Malad', 'town', 47, 154, 1_517_000, [480, 40], { offices: 380, schools: 25, clinics: 18, water: 23, cloth: 10, machines: 1, builders: 20 }),
    q('Borivali', 'town', 51, 175, 1_820_000, [360, 20], { offices: 270, schools: 31, clinics: 22, water: 27, cloth: 6, builders: 20 }),
    q('Kurla and Ghatkopar', 'town', 65, 107, 1_601_000, [540, 90], { offices: 360, schools: 27, clinics: 19, water: 24, cloth: 14, partsWorks: 1, builders: 20 }),
    q('Govandi and Chembur', 'town', 74, 98, 1_317_000, [600, 50], { offices: 130, schools: 22, clinics: 16, water: 20, cloth: 8, machines: 1 }),
    q('Bhandup and Mulund', 'town', 85, 138, 1_172_000, [520, 80], { offices: 200, schools: 20, clinics: 14, water: 17, cloth: 6, medicine: 2, machines: 2, partsWorks: 1, builders: 10 }),
    q('Mira-Bhayandar', 'town', 50, 202, 1_093_000, [360, 20], { offices: 100, schools: 18, clinics: 13, water: 16, cloth: 4, builders: 10 }),
    q('Thane', 'town', 101, 161, 2_394_000, [340, 30], { offices: 420, schools: 40, clinics: 29, water: 36, cloth: 12, medicine: 2, machines: 5, partsWorks: 3, builders: 30 }),
    q('Navi Mumbai', 'town', 113, 106, 1_513_000, [220, 10], { offices: 400, schools: 25, clinics: 18, water: 22, cloth: 6, medicine: 4, machines: 1, partsWorks: 2, builders: 20 }),
    q('Uran and Nhava Sheva', 'town', 86, 21, 240_000, [340, 20], { offices: 40, schools: 4, clinics: 3, water: 3, ports: 8 }),
  ], 'places, cells and people: docs/open-ground/REAL-GROUND.md, estimates from the census of 2011 by ward; brief 16: 42 to 63 in 100 in informal homes, 249 sites that slide. Works and homes by quarter are invented'],
  rewari: [[
    q('Rewari old town', 'town', 138, 109, 126_000, [280, 10], { offices: 30, schools: 2, clinics: 1, water: 1, railShops: 3, cloth: 1, grainStores: 1 }),
    q('Rewari north', 'town', 136, 117, 145_000, [240, 10], { offices: 36, schools: 2, clinics: 1, water: 1, railShops: 3, partsWorks: 1, builders: 6 }),
    q('Dharuhera', 'town', 208, 117, 147_000, [280, 0], { offices: 20, schools: 2, clinics: 1, water: 1, machines: 3, cloth: 1, builders: 4 }),
    q('Masani and Meerpur', 'country', 177, 114, 80_000, [360, 10], { offices: 6, schools: 1, clinics: 1, water: 1, farmMachinery: 14 }),
    q('Gokalgarh', 'country', 139, 132, 75_000, [400, 20], { offices: 5, schools: 1, water: 1, farmMachinery: 15 }),
    q('Jatusana', 'country', 108, 170, 101_000, [420, 20], { offices: 6, schools: 2, clinics: 1, water: 1, farmMachinery: 20, grainStores: 1 }),
    q('Kund and Khol', 'country', 48, 92, 126_000, [420, 20], { offices: 6, schools: 2, clinics: 1, water: 1, farmMachinery: 25 }),
    q('Bawal', 'town', 124, 59, 115_000, [300, 10], { offices: 12, schools: 2, clinics: 1, water: 1, machines: 2 }),
    q('Bawal villages, south', 'country', 118, 36, 50_000, [400, 20], { offices: 2, schools: 1, water: 1, farmMachinery: 10 }),
    q('Kosli', 'country', 86, 199, 78_000, [420, 20], { offices: 4, schools: 1, water: 1, farmMachinery: 16 }),
    q('Nahar', 'country', 52, 204, 65_000, [420, 20], { offices: 3, schools: 1, water: 1, farmMachinery: 13 }),
  ], 'places, cells and people: docs/open-ground/REAL-GROUND.md, estimates from the census of 2011; brief 09: the freight junction. Works and homes by quarter are invented'],
});

/** Goods that come in from the rest of the world each round, or go out to it, in tonnes. What goes out is promised, and is heard at rank 3. */
const EDGE = told('edge', {
  faridabad: [{ come: [[CEMENT, 150_000], [STEEL, 52_000], [COPPER, 200], [COAL, 420_000], [MEDICINE, 130], [CLOTH, 500]], go: [[PARTS, 2200]] }, 'invented: cement near the Indian average for a head in the plan (290 kg a year, from memory); half of the machines are promised elsewhere'],
  malwa: [{ come: [[CEMENT, 260_000], [STEEL, 80_000], [COAL, 1_150_000], [FERTILISER, 130_000], [MEDICINE, 420], [CLOTH, 9500], [PARTS, 300]], go: [[GRAIN, 1_350_000]] }, 'brief 09 section 4: other cities hold the rest of the harvest by pledge; the amounts invented'],
  mumbai: [{ come: [[GRAIN, 290_000], [CEMENT, 620_000], [STEEL, 200_000], [COPPER, 800], [COAL, 2_650_000], [MEDICINE, 200], [PARTS, 400]], go: [] }, 'brief 09 section 6: the ration, ten loads a year, is under a quarter of the cereal the city eats, and the rest is bought elsewhere: here the Malwa owes a third'],
  rewari: [{ come: [[CEMENT, 70_000], [STEEL, 26_000], [COAL, 190_000], [FERTILISER, 16_000], [MEDICINE, 70], [CLOTH, 1500], [PARTS, 120]], go: [] }, 'invented'],
});

const OPEN = told('opening', {
  stock: [{
    Faridabad: [[GRAIN, 70_000], [COAL, 420_000], [STEEL, 60_000], [CEMENT, 160_000], [COPPER, 300], [PARTS, 1300], [CLOTH, 5000], [MEDICINE, 160]],
    Malwa: [[GRAIN, 4_200_000], [COAL, 1_150_000], [STEEL, 80_000], [CEMENT, 260_000], [FERTILISER, 150_000], [PARTS, 1200], [CLOTH, 15_000], [MEDICINE, 500]],
    Mumbai: [[GRAIN, 330_000], [COAL, 2_700_000], [STEEL, 200_000], [CEMENT, 620_000], [COPPER, 900], [PARTS, 1900], [CLOTH, 36_000], [MEDICINE, 1300]],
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
  Faridabad: [[['rail', 3, 5, 1], ['rail', 5, 1, 1], ['rail', 1, 6, 1], ['bus', 0, 1, 3], ['bus', 1, 2, 2], ['bus', 0, 3, 2], ['bus', 0, 8, 2], ['bus', 6, 7, 2], ['road', 4, 3, 1], ['road', 2, 5, 1], ['road', 7, 8, 1], ['road', 8, 9, 1], ['road', 10, 2, 1], ['road', 11, 10, 1], ['road', 12, 6, 1], ['road', 13, 9, 1], ['road', 14, 13, 1]], 'invented, along the lines that are there (from memory)'],
  Malwa: [[['bus', 0, 1, 1], ['bus', 0, 2, 1], ['bus', 3, 5, 1], ['bus', 3, 4, 1], ['bus', 7, 8, 1], ['bus', 0, 8, 1], ['bus', 11, 10, 1], ['bus', 10, 9, 1], ['bus', 11, 12, 1], ['road', 0, 1, 1], ['road', 0, 2, 1], ['road', 3, 5, 1], ['road', 3, 4, 1], ['road', 6, 7, 1], ['road', 7, 8, 1], ['road', 9, 10, 1], ['road', 10, 11, 1], ['road', 11, 12, 1], ['road', 12, 13, 1], ['road', 13, 14, 1]], 'invented, along the lines that are there (from memory)'],
  Mumbai: [[['suburban', 0, 1, 100], ['suburban', 1, 2, 100], ['suburban', 2, 3, 100], ['suburban', 3, 4, 100], ['suburban', 4, 5, 50], ['suburban', 5, 6, 50], ['suburban', 6, 7, 50], ['suburban', 7, 8, 40], ['suburban', 8, 12, 40], ['suburban', 4, 9, 50], ['suburban', 9, 11, 40], ['suburban', 11, 13, 40], ['suburban', 9, 10, 10], ['suburban', 10, 14, 10], ['suburban', 13, 14, 6], ['bus', 0, 1, 5], ['bus', 4, 5, 6], ['bus', 5, 9, 6], ['bus', 6, 9, 5], ['bus', 6, 7, 5], ['bus', 13, 14, 3], ['bus', 8, 7, 4], ['road', 14, 15, 1], ['road', 12, 13, 1]], 'trains an hour each way, derived in docs/ENGINE.md section 13: two corridors on the Western, two on the Central and one on the Harbour line (MRVC, Corporate Plan, July 2025, section 6), each with a train every three minutes (section 7.1); the Harbour trains halved where the line splits. The six from Thane to Navi Mumbai and all buses invented'],
  Rewari: [[['bus', 0, 1, 1], ['bus', 1, 3, 1], ['bus', 3, 2, 1], ['bus', 0, 7, 1], ['road', 0, 1, 1], ['road', 1, 4, 1], ['road', 1, 3, 1], ['road', 3, 2, 1], ['road', 0, 7, 1], ['road', 7, 8, 1], ['road', 4, 5, 1], ['road', 5, 9, 1], ['road', 9, 10, 1], ['road', 0, 6, 1]], 'invented, along the lines that are there (from memory)'],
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
  Faridabad: [176, 160, WHERE.faridabad, 'faridabad'], Malwa: [768, 624, WHERE.malwa, 'malwa'], Mumbai: [160, 224, WHERE.mumbai, 'mumbai'], Rewari: [240, 240, WHERE.rewari, 'rewari'],
};

/** What a MWh takes: free current first, then coal, then a wire from a neighbour that burns coal there and loses 3 in 100. */
export const coalPower = (at?: string): readonly Take[] => {
  if (at === undefined) return [[STATION, 1], [GOODS + COAL, 580], [MINUTES + 1, 12], [WATER, 2]];
  return [[STATION, 1, at], [GOODS + COAL, 598, at], [MINUTES + 1, 12, at], [WATER, 2, at], [WIRE, 1]];
};
const SOURCES_OF: Record<string, string> = { Faridabad: 'Rewari', Malwa: 'Rewari', Mumbai: 'Rewari', Rewari: 'Malwa' };

const WHERE_PEOPLE = (name: string): number => SIZES[name]![2].reduce((n, x) => n + x.people, 0);

/** The sheets of `src/ground/real`, by the names of their files. */
export type Sheets = Readonly<Record<'faridabad' | 'malwa' | 'mumbai' | 'rewari', Sheet>>;
/**
 * Grain for Mumbai on open ground. `seats` are the names of the four delegations, in the order of Faridabad, Malwa, Mumbai and Rewari. The real ground is
 * handed in: every peer must have the same. Without it the land between the quarters is invented, and the save belongs to another world.
 */
export function grainForMumbai(seats: readonly string[] = ORDER, control: 'player' | 'bot' = 'player', sheets?: Sheets, settings: Partial<Settings> = {}): WorldData {
  const regions: RegionData[] = ORDER.map((name) => ({
    name, people: WHERE_PEOPLE(name), stock: OPEN.stock[name]!.map(([good, t]) => [good, t * T] as const), reserve: [[GRAIN, OPEN.reserve[name]! * T]], restart: OPEN.restart[name]! * T,
    noon: [[[NOON, 1]], coalPower(), coalPower(SOURCES_OF[name])], evening: [[[EVENING, 1]], coalPower(), coalPower(SOURCES_OF[name])],
  }));
  const places: PlaceData[] = ORDER.map((name) => {
    const [wide, deep, quarters, edge] = SIZES[name]!;
    return {
      at: name, wide, deep, quarters, ...(sheets ? { ground: fromSheet(sheets[edge]) } : {}), lines: LOCAL[name] as unknown as readonly (readonly [LocalKind, number, number, number])[], kept: OPEN.kept[name]!, crops: OPEN.crops[name]!, other: OPEN.other[name]!, water: OPEN.water[name]!, wells: OPEN.wells[name]!, hot: OPEN.hot[name]!, flood: OPEN.flood[name]!,
      stations: OPEN.power[name]!, wire: 40_000, come: EDGE[edge].come as unknown as PlaceData['come'], go: EDGE[edge].go as unknown as PlaceData['go'],
    };
  });
  const stretches: StretchData[] = Object.entries(LINES).map(([name, { km: _, ...s }]) => ({ ...s, name, trip: { group: 1, minutes: TRIP.minutes * s.days + TRIP.loading, noon: TRIP.noon * s.days, evening: TRIP.evening * s.days } }));
  const life: LifeData = { places, kilometres: Object.fromEntries(Object.entries(LINES).map(([name, s]) => [name, s.km])), rounds: 16, whole: false };
  return { key: sheets ? 'grain-for-mumbai-real-ground' : 'grain-for-mumbai-open-ground', settings, ration: 8, regions, stretches, seats: seats.map((name, i) => ({ name, regions: [ORDER[i]!], control })), life };
}
