// How each climate and each kind of works is shown with the models there are.
// The renderer was made for one corridor in India: where it has nothing nearer,
// the nearest thing stands in.
import type { ModelKey } from '../../render/registry';
import type { Crop } from '../../render/plain/parcels';
import type { GroundProfile } from '..';

type House = 'labourerA' | 'labourerB' | 'farmA' | 'farmB' | 'farmC' | 'farmD' | 'townA' | 'townB' | 'townC';
type Tree = 'eucalyptus' | 'poplar' | 'neem' | 'shisham' | 'kikar' | 'pipal' | 'bush';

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
  trees: readonly Tree[];
  /** Trees on a hectare of wood, and of open ground. */
  wood: number;
  open: number;
  leaf?: string;
  hill: string;
  town: readonly House[];
  village: readonly House[];
  poor: readonly House[];
  walls: readonly string[];
  /** Whether lanes are of earth. */
  earth: boolean;
  snow?: boolean;
}

const WARM = ['#d9cdb4', '#c9b48c', '#cfa58a', '#9fb3a6', '#d8c9a4', '#c58f78', '#a3b8bf', '#e0d8c6'] as const;
const TOWN = ['townA', 'townB', 'townC'] as const;
const FARM = ['farmA', 'farmB', 'farmC', 'farmD'] as const;
const POOR = ['labourerA', 'labourerB'] as const;

export const LOOKS: Readonly<Record<GroundProfile['climate'], Look>> = {
  dry: {
    year: [0.12, 1, 0, 1], far: [1, 1, 1], lush: 0, green: 0.45, trees: ['neem', 'shisham', 'kikar', 'eucalyptus'], wood: 34, open: 5, hill: '#8f7f55', earth: true,
    sown: [{ crop: 'wheat', share: 74 }, { crop: 'stubble', share: 10 }, { crop: 'fodder', share: 9 }, { crop: 'cane', share: 4 }, { crop: 'ploughed', share: 3 }], town: TOWN, village: FARM, poor: POOR, walls: WARM,
  },
  monsoon: {
    year: [1.6, 1, 0, 0], far: [0.5, 0.86, 0.72], lush: 1, green: 0.95, trees: ['pipal', 'neem', 'bush', 'eucalyptus', 'shisham'], wood: 60, open: 9, leaf: '#dcf0c4', hill: '#5d7040', earth: true,
    sown: [{ crop: 'wheat', share: 74 }, { crop: 'cane', share: 20, colours: ['#6f8a45', '#7a934c'], height: 2.1 }, { crop: 'fodder', share: 6 }], town: ['townA', 'townC'], village: ['labourerA', 'labourerB', 'farmA', 'farmD'], poor: POOR, walls: WARM,
  },
  tropical: {
    year: [1.9, 1, 0, 0], far: [0.42, 0.74, 0.62], lush: 1, green: 0.9, trees: ['pipal', 'neem', 'shisham', 'eucalyptus', 'bush'], wood: 62, open: 9, leaf: '#d2ecc0', hill: '#4e653a', earth: false,
    sown: [{ crop: 'wheat', share: 50 }, { crop: 'fodder', share: 34, colours: ['#6d8a4a', '#5f7d42', '#7b9654'], height: 0.7 }, { crop: 'cane', share: 16, colours: ['#6f8a45'] }], town: TOWN, village: ['farmB', 'farmC', 'townA'], poor: POOR, walls: ['#dcd8cc', '#c9ccc4', '#d8c9b0', '#b9c4c2', '#cfc0ae', '#e4e0d4'],
  },
  savanna: {
    year: [0.9, 0, 0, 0], far: [1.02, 0.8, 0.62], lush: 0.15, green: 0.25, trees: ['kikar', 'kikar', 'neem', 'shisham'], wood: 20, open: 7, leaf: '#f0e6b4', hill: '#a3734a', earth: true,
    sown: [{ crop: 'ploughed', share: 30, colours: ['#a5673f', '#99603c', '#b0744a'] }, { crop: 'fodder', share: 34, colours: ['#93934f', '#a39a58', '#84894a'], height: 1.2 }, { crop: 'stubble', share: 36, colours: ['#c4a264', '#b8935a'] }], town: ['townA', 'townC', 'farmA'], village: ['labourerA', 'labourerB', 'farmA'], poor: POOR, walls: ['#c98f66', '#b97f58', '#d3a47a', '#c7a07c', '#d9bd98', '#a9b0a4'],
  },
  temperate: {
    year: [3.4, 0, 0, 1], far: [0.52, 0.78, 0.6], lush: 0.8, green: 0.95, trees: ['poplar', 'shisham', 'shisham', 'neem', 'bush'], wood: 58, open: 5, leaf: '#cfe2b8', hill: '#5f6d40', earth: false,
    sown: [{ crop: 'fodder', share: 44, colours: ['#6f8748', '#7d9250', '#5f7a40', '#8a9a58'], height: 0.35 }, { crop: 'fodder', share: 26, colours: ['#cdb464', '#c4aa5e', '#bfae6e'], height: 0.7 }, { crop: 'ploughed', share: 18, colours: ['#6f5a48', '#7a6350'] }, { crop: 'fodder', share: 12, colours: ['#d2c43e'], height: 1.1 }], town: ['townB', 'townB', 'townA', 'townC'], village: ['farmB', 'farmC', 'townA'], poor: ['townB'], walls: ['#9c5a48', '#a8644e', '#8d5344', '#b98e74', '#c9bba4', '#7f6a60'],
  },
  highland: {
    year: [0.4, 0, 0, 0], far: [0.9, 0.82, 0.62], lush: 0.1, green: 0.4, trees: ['eucalyptus', 'eucalyptus', 'bush', 'poplar'], wood: 26, open: 1.6, leaf: '#e4e6c0', hill: '#8a7452', earth: true,
    sown: [{ crop: 'fodder', share: 34, colours: ['#7f8a48', '#8f9650', '#6d7c42'], height: 0.7 }, { crop: 'fodder', share: 26, colours: ['#c2a55c', '#b0934e', '#a86e4a'], height: 0.9 }, { crop: 'ploughed', share: 24, colours: ['#7c5a42', '#8a6348'] }, { crop: 'stubble', share: 16 }], town: ['townA', 'townC', 'farmB'], village: ['labourerA', 'labourerB', 'farmC'], poor: POOR, walls: ['#c08a64', '#b57c58', '#d9c8a8', '#cbb090', '#a8745a'],
  },
  cold: {
    year: [2.9, 0, 0, 0], far: [2.0, 2.75, 5.0], lush: 0, green: 0.2, trees: ['poplar', 'poplar', 'poplar', 'bush'], wood: 74, open: 6, leaf: '#46604f', hill: '#dfe4e6', earth: false, snow: true,
    sown: [{ crop: 'fodder', share: 70, colours: ['#dde3e6', '#e4e8ea', '#d3dadd'], height: 0.08 }, { crop: 'stubble', share: 30, colours: ['#d8d5c8', '#cfcab8'] }], town: ['townC', 'townA'], village: ['labourerA', 'labourerB', 'farmD'], poor: POOR, walls: ['#8a7058', '#7c6450', '#9a8468', '#6f8088', '#a59880'],
  },
};
/** The Highveld is grass, and the Andes stone: one climate word, two countries. */
export const GRASSLAND: Partial<Look> = {
  far: [0.98, 0.9, 0.62], green: 0.35, open: 0.7, trees: ['eucalyptus', 'eucalyptus', 'poplar', 'kikar'], hill: '#a3925c', town: ['townA', 'townC', 'farmA'], poor: POOR,
  sown: [{ crop: 'fodder', share: 46, colours: ['#b9a763', '#ad9c5a', '#c2b172'], height: 1.6 }, { crop: 'fodder', share: 14, colours: ['#7f8d4c'], height: 1.9 }, { crop: 'ploughed', share: 22, colours: ['#7f4f38', '#8a583e'] }, { crop: 'stubble', share: 18 }],
  walls: ['#b0694c', '#a85f46', '#cdbb9a', '#d8cdb4', '#b98a68'],
};

export const TRAIN: Readonly<Record<string, ModelKey>> = { irrigatedPlain: 'rail.wagonGrain', megacityEdge: 'rail.wagonGoods', savannaRailTown: 'rail.wagonGoods', coalHighveld: 'rail.wagonMasonry', riverWorks: 'rail.wagonSteel', andeanMine: 'rail.wagonMasonry', siberianCompany: 'rail.wagonSteel', islandChips: 'rail.wagonKit' };
