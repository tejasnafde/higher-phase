// How each climate and each kind of works is shown with the models there are.
// The climate says what grows, what lies on the land and what colour it has; how
// people build is said apart from it, since two peoples may share one sky.
import type { Growth, Plan } from '../../render/lay';
import { WASHES } from '../../render/models/homes';
import type { TreeName } from '../../render/models/trees';
import type { PieceKey } from '../../render/models/pieces';
import type { ModelKey } from '../../render/registry';
import type { Crop } from '../../render/plain/parcels';
import type { GroundProfile, Homes } from '..';

/** What is sown: of a hundred parcels, how many bear it, and in what colours. Without a colour the renderer's own season paints it. */
export interface Sown { crop: Crop; share: number; colours?: readonly string[]; height?: number }

export interface Look {
  /** The time of the year from 0 to 4, and how much of the land bears paddy, rows and wheat. */
  year: readonly [at: number, paddy: number, rows: number, wheat: number];
  /** The colour of the far country against the plain in April. */
  far: readonly [number, number, number];
  /** How green the bare land is, 0 to 1. */
  lush: number;
  green: number;
  sown: readonly Sown[];
  trees: readonly TreeName[];
  /** Trees on a hectare of wood, and of open ground. */
  wood: number;
  open: number;
  leaf?: string;
  hill: string;
  /** Whether lanes are of earth. */
  earth: boolean;
  snow?: boolean;
}

export const LOOKS: Readonly<Record<GroundProfile['climate'], Look>> = {
  dry: {
    year: [0.12, 1, 0, 1], far: [1, 1, 1], lush: 0, green: 0.45, trees: ['neem', 'shisham', 'kikar', 'eucalyptus'], wood: 34, open: 5, hill: '#8f7f55', earth: true,
    sown: [{ crop: 'wheat', share: 74 }, { crop: 'stubble', share: 10 }, { crop: 'fodder', share: 9 }, { crop: 'cane', share: 4 }, { crop: 'ploughed', share: 3 }],
  },
  monsoon: {
    year: [1.6, 1, 0, 0], far: [0.5, 0.86, 0.72], lush: 1, green: 0.95, trees: ['pipal', 'neem', 'coconut', 'banana', 'bush', 'shisham'], wood: 60, open: 9, leaf: '#dcf0c4', hill: '#5d7040', earth: true,
    sown: [{ crop: 'wheat', share: 74 }, { crop: 'cane', share: 20, colours: ['#6f8a45', '#7a934c'], height: 2.1 }, { crop: 'fodder', share: 6 }],
  },
  tropical: {
    year: [1.9, 1, 0, 0], far: [0.42, 0.74, 0.62], lush: 1, green: 0.9, trees: ['coconut', 'pipal', 'coconut', 'neem', 'banana', 'shisham', 'bush'], wood: 62, open: 9, leaf: '#d2ecc0', hill: '#4e653a', earth: false,
    sown: [{ crop: 'wheat', share: 50 }, { crop: 'fodder', share: 34, colours: ['#6d8a4a', '#5f7d42', '#7b9654'], height: 0.7 }, { crop: 'cane', share: 16, colours: ['#6f8a45'] }],
  },
  savanna: {
    year: [0.9, 0, 0, 0], far: [1.02, 0.8, 0.62], lush: 0.15, green: 0.25, trees: ['acacia', 'acacia', 'kikar', 'neem', 'baobab', 'bush'], wood: 20, open: 7, leaf: '#f0e6b4', hill: '#a3734a', earth: true,
    sown: [{ crop: 'ploughed', share: 30, colours: ['#a5673f', '#99603c', '#b0744a'] }, { crop: 'fodder', share: 34, colours: ['#93934f', '#a39a58', '#84894a'], height: 1.2 }, { crop: 'stubble', share: 36, colours: ['#c4a264', '#b8935a'] }],
  },
  temperate: {
    year: [3.4, 0, 0, 1], far: [0.52, 0.78, 0.6], lush: 0.8, green: 0.95, trees: ['oak', 'lime', 'birch', 'poplar', 'oak', 'bush'], wood: 58, open: 5, hill: '#5f6d40', earth: false,
    sown: [{ crop: 'fodder', share: 44, colours: ['#6f8748', '#7d9250', '#5f7a40', '#8a9a58'], height: 0.35 }, { crop: 'fodder', share: 26, colours: ['#cdb464', '#c4aa5e', '#bfae6e'], height: 0.7 }, { crop: 'ploughed', share: 18, colours: ['#6f5a48', '#7a6350'] }, { crop: 'fodder', share: 12, colours: ['#d2c43e'], height: 1.1 }],
  },
  highland: {
    year: [0.4, 0, 0, 0], far: [0.9, 0.82, 0.62], lush: 0.1, green: 0.4, trees: ['eucalyptus', 'eucalyptus', 'bush', 'poplar'], wood: 26, open: 1.6, leaf: '#e4e6c0', hill: '#8a7452', earth: true,
    sown: [{ crop: 'fodder', share: 34, colours: ['#7f8a48', '#8f9650', '#6d7c42'], height: 0.7 }, { crop: 'fodder', share: 26, colours: ['#c2a55c', '#b0934e', '#a86e4a'], height: 0.9 }, { crop: 'ploughed', share: 24, colours: ['#7c5a42', '#8a6348'] }, { crop: 'stubble', share: 16 }],
  },
  cold: {
    year: [2.9, 0, 0, 0], far: [2.0, 2.75, 5.0], lush: 0, green: 0.2, trees: ['spruce', 'spruce', 'spruce', 'birchBare', 'birchBare', 'larch', 'pine'], wood: 74, open: 6, hill: '#dfe4e6', earth: false, snow: true,
    sown: [{ crop: 'fodder', share: 70, colours: ['#dde3e6', '#e4e8ea', '#d3dadd'], height: 0.08 }, { crop: 'stubble', share: 30, colours: ['#d8d5c8', '#cfcab8'] }],
  },
};
/** The Highveld is grass, and the Andes stone: one climate word, two countries. */
export const GRASSLAND: Partial<Look> = {
  far: [0.98, 0.9, 0.62], green: 0.35, open: 0.7, trees: ['eucalyptus', 'eucalyptus', 'poplar', 'kikar'], hill: '#a3925c',
  sown: [{ crop: 'fodder', share: 46, colours: ['#b9a763', '#ad9c5a', '#c2b172'], height: 1.6 }, { crop: 'fodder', share: 14, colours: ['#7f8d4c'], height: 1.9 }, { crop: 'ploughed', share: 22, colours: ['#7f4f38', '#8a583e'] }, { crop: 'stubble', share: 18 }],
};

export const TRAIN: Readonly<Record<string, ModelKey>> = { irrigatedPlain: 'rail.wagonGrain', megacityEdge: 'rail.wagonGoods', savannaRailTown: 'rail.wagonGoods', coalHighveld: 'rail.wagonMasonry', riverWorks: 'rail.wagonSteel', andeanMine: 'rail.wagonMasonry', siberianCompany: 'rail.wagonSteel', islandChips: 'rail.wagonKit' };

/** How people build: the houses along the lanes, the blocks, what is planted, what grazes. */
export interface Dwell {
  /** The old town; the villages; where the poorest live. */
  town: readonly Plan[];
  village: readonly Plan[];
  poor: readonly Plan[];
  /** Houses of those who had the choice, each in its garden. */
  garden: readonly Plan[];
  /** Quarters laid out later: blocks of flats, or nothing where the town only went on as it was. */
  flats?: Blocks;
  /** What a company built for those who worked for it. */
  company: Blocks;
  walls: readonly string[];
  /** Instead of those of the climate. */
  trees?: readonly TreeName[];
  growth: Growth;
  /** Along the roads. */
  avenue: readonly TreeName[];
  beasts: readonly ModelKey[];
  /** The house everybody knows: school, council, clinic. */
  hall: PieceKey;
}
export interface Blocks { keys: readonly ModelKey[]; w: number; d: number; street: number; court: number; paint: readonly string[] }

const PALE = ['#cfc6b0', '#c2b49c', '#d8cdb4', '#b9b3a2'] as const;
const flats = (name: 'panel' | 'walkupNorth' | 'walkupWest' | 'walkupSouth' | 'tenement' | 'onPiles', w: number, d: number, street = 14, court = 20, paint: readonly string[] = PALE): Blocks => ({ keys: [`home.${name}`], w, d, street, court, paint: name === 'onPiles' ? paint : (WASHES[name] ?? paint) });
const QUARTERS: Blocks = { keys: ['rail.quarters'], w: 16, d: 16, street: 9, court: 9, paint: ['#d9cdb4', '#c9b48c', '#cfa58a', '#9fb3a6', '#d8c9a4', '#c58f78'] };
const SOUTH: Growth = { square: ['pipal', 'neem', 'neem'], yard: ['neem', 'neem', 'shisham', 'kikar'], lot: ['neem', 'shisham'], low: 'kikar', heaps: ['yard.fuelStack', 'yard.brickStack', 'yard.strawRick'] };
const TROPIC: Growth = { square: ['pipal', 'coconut', 'neem'], yard: ['coconut', 'banana', 'banana', 'neem'], lot: ['coconut', 'banana'], low: 'banana', heaps: ['yard.brickStack', 'yard.woodpile'] };
const NORTH: Growth = { square: ['lime', 'lime', 'oak'], yard: ['lime', 'birch', 'bush', 'bush'], lot: ['lime', 'oak'], low: 'bush', heaps: ['yard.woodpile', 'yard.brickStack'] };
const TAIGA: Growth = { square: ['spruce', 'birchBare', 'larch'], yard: ['birchBare', 'spruce', 'birchBare', 'larch'], lot: ['spruce', 'birchBare'], low: 'birchBare', heaps: ['yard.woodpile', 'yard.woodpile', 'yard.brickStack'] };
const SAVANNA: Growth = { square: ['neem', 'baobab', 'acacia'], yard: ['neem', 'neem', 'acacia', 'kikar'], lot: ['neem', 'acacia'], low: 'kikar', heaps: ['yard.granary', 'yard.granary', 'yard.brickStack'] };
const DESERT: Growth = { square: ['datePalm', 'datePalm', 'kikar'], yard: ['datePalm', 'datePalm', 'kikar', 'bush'], lot: ['datePalm', 'kikar'], low: 'bush', heaps: ['yard.brickStack', 'yard.strawRick'] };
const PUNA: Growth = { square: ['eucalyptus', 'eucalyptus', 'poplar'], yard: ['eucalyptus', 'bush', 'bush', 'poplar'], lot: ['eucalyptus', 'bush'], low: 'bush', heaps: ['yard.strawRick', 'yard.brickStack', 'yard.woodpile'] };

export const DWELL: Readonly<Record<Homes, Dwell>> = {
  southAsia: {
    town: ['townA', 'townB', 'townC'], village: ['farmA', 'farmB', 'farmC', 'farmD'], poor: ['labourerA', 'labourerB'], garden: ['farmB', 'farmC', 'townC'], company: QUARTERS, walls: QUARTERS.paint,
    growth: SOUTH, avenue: ['neem', 'shisham', 'eucalyptus'], beasts: ['yard.buffalo', 'yard.buffaloRests', 'yard.zebu'], hall: 'civic.school',
  },
  bengal: {
    town: ['townA', 'townC', 'townA', 'home.plinth'], village: ['home.plinth', 'home.plinth', 'home.plinth', 'labourerB'], poor: ['home.plinth', 'labourerB'], garden: ['farmB', 'townC'], company: QUARTERS, walls: QUARTERS.paint,
    growth: { ...TROPIC, heaps: ['yard.strawRick', 'yard.strawRick', 'yard.brickStack'] }, avenue: ['pipal', 'coconut', 'neem'], beasts: ['yard.zebu', 'yard.zebu', 'yard.buffalo'], hall: 'civic.school',
  },
  southEastAsia: {
    town: ['home.shophouse', 'home.shophouse', 'home.shophouse', 'home.joglo'], village: ['home.joglo', 'home.stilts', 'home.joglo'], poor: ['home.stilts'], garden: ['home.joglo', 'home.stoep'], flats: flats('walkupSouth', 47, 19, 12, 14), company: QUARTERS, walls: ['#dcd8cc', '#c9ccc4', '#d8c9b0', '#c9b8a0'],
    growth: TROPIC, avenue: ['pipal', 'coconut', 'coconut'], beasts: ['yard.buffalo', 'yard.zebu'], hall: 'civic.council',
  },
  eastAsia: {
    town: ['home.tiled', 'home.shophouse', 'home.tiled'], village: ['home.tiled'], poor: ['home.tiled', 'home.shophouse'], garden: ['home.tiled'], flats: flats('panel', 57, 16, 14, 22, ['#d6d0c2', '#c9c6ba', '#cfc2a6']), company: flats('walkupNorth', 51, 15, 12, 16), walls: PALE,
    trees: ['poplar', 'lime', 'pine', 'bush', 'cypress'], growth: { square: ['lime', 'pine'], yard: ['lime', 'poplar', 'bush', 'pine'], lot: ['poplar', 'lime'], low: 'bush', heaps: ['yard.brickStack', 'yard.strawRick'] }, avenue: ['poplar', 'poplar', 'lime'], beasts: ['yard.cow', 'yard.buffalo'], hall: 'civic.council',
  },
  arab: {
    town: ['home.court', 'home.court', 'home.cube'], village: ['home.cube', 'home.cube', 'home.court'], poor: ['home.cube'], garden: ['home.court'], flats: flats('walkupSouth', 47, 19, 12, 14), company: { ...QUARTERS, paint: ['#d6c39c', '#cbb48a', '#dccba8'] }, walls: ['#d6c39c', '#cbb48a', '#dccba8', '#c4a87c'],
    trees: ['datePalm', 'datePalm', 'kikar', 'bush'], growth: DESERT, avenue: ['datePalm', 'datePalm', 'cypress'], beasts: ['yard.camel', 'yard.sheep', 'yard.sheep'], hall: 'civic.council',
  },
  sahel: {
    town: ['home.yard', 'home.yard', 'home.cube'], village: ['home.compound', 'home.rounds', 'home.yard'], poor: ['home.yard'], garden: ['home.stoep'], flats: flats('walkupWest', 51, 22), company: { ...QUARTERS, paint: ['#c98f66', '#d3a47a', '#d9bd98'] }, walls: ['#c98f66', '#b97f58', '#d3a47a', '#c7a07c', '#d9bd98'],
    growth: SAVANNA, avenue: ['neem', 'neem', 'baobab'], beasts: ['yard.zebu', 'yard.zebu', 'yard.sheep'], hall: 'civic.clinic',
  },
  savanna: {
    town: ['home.yard', 'home.yard', 'home.stoep'], village: ['home.rounds', 'home.rounds', 'home.yard'], poor: ['home.yard', 'home.matchbox'], garden: ['home.stoep'], flats: flats('walkupWest', 51, 22), company: { ...QUARTERS, paint: ['#d9c8a4', '#c79468', '#cfb88e'] }, walls: ['#d9c8a4', '#c79468', '#cfb88e', '#b97f58'],
    growth: { ...SAVANNA, yard: ['neem', 'banana', 'acacia', 'neem'] }, avenue: ['neem', 'eucalyptus', 'acacia'], beasts: ['yard.zebu', 'yard.zebu', 'yard.cow'], hall: 'civic.clinic',
  },
  southernAfrica: {
    town: ['home.stoep', 'home.stoep', 'home.shophouse'], village: ['home.stoep', 'home.rounds'], poor: ['home.matchbox'], garden: ['home.stoep'], flats: flats('walkupNorth', 51, 15), company: { keys: ['home.matchbox'], w: 14, d: 20, street: 9, court: 5, paint: ['#a8604a', '#b06a50', '#cbb894', '#b9a68a'] }, walls: ['#b0694c', '#cdbb9a', '#d8cdb4', '#b98a68'],
    growth: { square: ['eucalyptus', 'oak'], yard: ['eucalyptus', 'bush', 'poplar', 'kikar'], lot: ['eucalyptus', 'kikar'], low: 'bush', heaps: ['yard.brickStack', 'yard.woodpile'] }, avenue: ['eucalyptus', 'oak', 'eucalyptus'], beasts: ['yard.cow', 'yard.cow', 'yard.sheep'], hall: 'civic.council',
  },
  northEurope: {
    town: ['home.gabled'], village: ['home.farmstead', 'home.farmstead', 'home.timber'], poor: ['home.row'], garden: ['home.timber', 'home.stoep', 'home.farmstead'], flats: flats('walkupNorth', 51, 15), company: flats('tenement', 42, 17, 12, 14, ['#b98a5c', '#a8604a']), walls: PALE,
    growth: NORTH, avenue: ['lime', 'poplar', 'oak'], beasts: ['yard.cowPied', 'yard.cowPied', 'yard.sheep'], hall: 'civic.council',
  },
  southEurope: {
    town: ['home.patio', 'home.gabled', 'home.balcony'], village: ['home.patio', 'home.farmstead'], poor: ['home.patio', 'home.cube'], garden: ['home.stoep', 'home.patio'], flats: flats('walkupSouth', 47, 19), company: flats('walkupNorth', 51, 15), walls: ['#ded3bb', '#d6c4a0', '#e2dac8'],
    trees: ['cypress', 'kikar', 'kikar', 'pine', 'oak', 'bush'], growth: { square: ['pine', 'lime'], yard: ['cypress', 'kikar', 'kikar', 'bush'], lot: ['kikar', 'pine'], low: 'bush', heaps: ['yard.woodpile', 'yard.brickStack'] }, avenue: ['cypress', 'pine', 'lime'], beasts: ['yard.sheep', 'yard.sheep', 'yard.cow'], hall: 'civic.council',
  },
  slavic: {
    town: ['home.gabled', 'home.izba', 'home.izba'], village: ['home.izba', 'home.izba', 'home.farmstead'], poor: ['home.izba'], garden: ['home.izba', 'home.timber'], flats: flats('panel', 57, 16, 16, 26), company: flats('panel', 57, 16, 16, 26), walls: PALE,
    trees: ['birch', 'birch', 'spruce', 'oak', 'poplar', 'bush'], growth: { ...NORTH, yard: ['birch', 'birch', 'spruce', 'bush'], square: ['birch', 'lime'] }, avenue: ['poplar', 'birch', 'birch'], beasts: ['yard.cowPied', 'yard.cow'], hall: 'civic.council',
  },
  siberia: {
    town: ['home.izba'], village: ['home.izba'], poor: ['home.izba'], garden: ['home.izba', 'home.timber'], flats: flats('panel', 57, 16, 18, 26), company: flats('panel', 57, 16, 18, 26), walls: PALE,
    growth: TAIGA, avenue: ['spruce', 'birchBare', 'larch'], beasts: [], hall: 'civic.council',
  },
  andes: {
    town: ['home.balcony', 'home.balcony', 'home.adobe', 'home.selfBuilt'], village: ['home.adobe'], poor: ['home.adobe', 'home.selfBuilt', 'home.selfBuilt'], garden: ['home.patio', 'home.stoep'], company: { ...QUARTERS, paint: ['#d9c8a8', '#c08a64', '#cbb090'] }, walls: ['#c08a64', '#b57c58', '#d9c8a8', '#cbb090', '#a8745a'],
    growth: PUNA, avenue: ['eucalyptus', 'eucalyptus', 'poplar'], beasts: ['yard.llama', 'yard.llama', 'yard.sheep', 'yard.sheep'], hall: 'civic.council',
  },
  latin: {
    town: ['home.patio', 'home.selfBuilt', 'home.balcony'], village: ['home.patio', 'home.lanai'], poor: ['home.selfBuilt'], garden: ['home.stoep', 'home.patio'], flats: flats('walkupSouth', 47, 19), company: { ...QUARTERS, paint: ['#d9a860', '#c9785a', '#8fa9a0', '#e0d6c0'] }, walls: ['#d9a860', '#c9785a', '#e0d6c0', '#8fa9a0'],
    growth: { ...TROPIC, square: ['pipal', 'coconut', 'shisham'], yard: ['shisham', 'banana', 'coconut', 'neem'] }, avenue: ['coconut', 'shisham', 'pipal'], beasts: ['yard.zebu', 'yard.cow'], hall: 'civic.council',
  },
  newWorld: {
    town: ['home.timber', 'home.stoep', 'home.stoep', 'home.gabled'], village: ['home.farmstead', 'home.stoep'], poor: ['home.timber', 'home.row'], garden: ['home.stoep', 'home.timber', 'home.villa'], flats: flats('walkupNorth', 51, 15), company: { keys: ['home.timber'], w: 14, d: 14, street: 12, court: 12, paint: ['#d9d2c0', '#b9b7a8', '#a9b3b0', '#c9b48a'] }, walls: PALE,
    growth: NORTH, avenue: ['oak', 'lime', 'pine'], beasts: ['yard.cow', 'yard.cow', 'yard.cowPied'], hall: 'civic.council',
  },
  islands: {
    town: ['home.lanai', 'home.shophouse', 'home.lanai'], village: ['home.lanai', 'home.fale', 'home.lanai'], poor: ['home.lanai', 'home.fale'], garden: ['home.lanai', 'home.stoep'], flats: flats('walkupSouth', 47, 19), company: { keys: ['home.lanai'], w: 14, d: 14, street: 10, court: 9, paint: ['#dfe0d2', '#9dbab0', '#d9c58f', '#c98f76'] }, walls: ['#dfe0d2', '#9dbab0', '#d9c58f', '#c7d0cc'],
    trees: ['coconut', 'coconut', 'coconut', 'banana', 'pipal', 'bush'], growth: TROPIC, avenue: ['coconut', 'coconut', 'banana'], beasts: ['yard.cow', 'yard.sheep'], hall: 'civic.council',
  },
};
