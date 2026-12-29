// The kinds of country a ground can be made for. Each is a kind and no claim
// about one town: what decides how it looks is the land, the water, who held
// the fields and what was made there.

export interface Industry {
  /** Its name on the map. */
  name: string;
  /** Halls that stand, and the yard before them, in cells. */
  halls: { w: number; d: number };
  yard: { w: number; d: number };
  /** What it was put beside. */
  beside: 'line' | 'water' | 'both' | 'road';
  /** What it digs or leaves behind. */
  pit?: { w: number; d: number };
  tip?: { w: number; d: number };
  /** Halls that were given up, with the land round them. */
  ruin?: { w: number; d: number };
}

/** How people build there: houses, trees, beasts. It says nothing of the land, and the ground's rules do not ask for it. */
export type Homes =
  | 'southAsia' | 'bengal' | 'southEastAsia' | 'eastAsia' | 'arab' | 'sahel' | 'savanna' | 'southernAfrica' | 'northEurope' | 'southEurope' | 'slavic' | 'siberia' | 'andes' | 'latin' | 'newWorld' | 'islands';

/** All that a region has to say of itself for a ground to be made. */
export interface GroundProfile {
  key: string;
  name: string;
  /** flat; long swells; one deep valley; hills behind a narrow shore. */
  terrain: 'flat' | 'rolling' | 'valley' | 'hills';
  climate: 'dry' | 'monsoon' | 'savanna' | 'temperate' | 'highland' | 'cold' | 'tropical';
  water: 'river' | 'canal' | 'coast' | 'delta' | 'none';
  /** Cells the river is wide. */
  river?: 1 | 2 | 3;
  settlement: {
    /** What the town began as. */
    began: 'crossing' | 'harbour' | 'railway' | 'works';
    /** Cells of a hundred built on in the town, from 4 to 34. */
    density: number;
    /** Villages in its country. */
    villages: number;
    /** Out of a hundred homes of the town: with the choice of place, with none, and in the company's rows. */
    shares: { choice: number; none: number; company: number };
    /** The poor were kept apart from the town by an empty strip. */
    apart?: boolean;
  };
  industry: Industry;
  tenure: 'small' | 'estate' | 'cooperative';
  rail: boolean;
  /** The way the wind mostly blows, in steps east and south. */
  wind: readonly [east: number, south: number];
  /** How much of the country is sown, in a hundred, before water and slope have their say. */
  sown: number;
  /** How people build there. */
  homes: Homes;
}

const kind = (p: GroundProfile): GroundProfile => p;

export const PROFILES = {
  irrigatedPlain: kind({
    key: 'irrigatedPlain', name: 'Irrigated plain, Punjab', terrain: 'flat', climate: 'dry', water: 'canal',
    settlement: { began: 'crossing', density: 8, villages: 6, shares: { choice: 14, none: 26, company: 0 } },
    industry: { name: 'Grain market and flour mill', halls: { w: 4, d: 2 }, yard: { w: 9, d: 3 }, beside: 'line' },
    tenure: 'small', rail: true, wind: [1, 1], sown: 96, homes: 'southAsia',
  }),
  riceDelta: kind({
    key: 'riceDelta', name: 'Rice and jute delta, Bengal', terrain: 'flat', climate: 'monsoon', water: 'delta',
    settlement: { began: 'crossing', density: 9, villages: 11, shares: { choice: 8, none: 34, company: 12 } },
    industry: { name: 'Jute mill', halls: { w: 6, d: 3 }, yard: { w: 4, d: 3 }, beside: 'water' },
    tenure: 'small', rail: false, wind: [0, -1], sown: 94, homes: 'bengal',
  }),
  megacityEdge: kind({
    key: 'megacityEdge', name: 'Edge of a coastal megacity', terrain: 'flat', climate: 'tropical', water: 'coast',
    settlement: { began: 'harbour', density: 40, villages: 2, shares: { choice: 14, none: 38, company: 6 } },
    industry: { name: 'Docks', halls: { w: 6, d: 2 }, yard: { w: 10, d: 4 }, beside: 'both', ruin: { w: 7, d: 5 } },
    tenure: 'small', rail: true, wind: [1, 0], sown: 34, homes: 'southEastAsia',
  }),
  savannaRailTown: kind({
    key: 'savannaRailTown', name: 'Savanna rail town, West Africa', terrain: 'rolling', climate: 'savanna', water: 'none',
    settlement: { began: 'railway', density: 8, villages: 5, shares: { choice: 10, none: 34, company: 6 } },
    industry: { name: 'Cotton gin', halls: { w: 4, d: 3 }, yard: { w: 5, d: 3 }, beside: 'line' },
    tenure: 'cooperative', rail: true, wind: [-1, 1], sown: 40, homes: 'sahel',
  }),
  coalHighveld: kind({
    key: 'coalHighveld', name: 'Coal town on the Highveld', terrain: 'rolling', climate: 'highland', water: 'none',
    settlement: { began: 'works', density: 12, villages: 1, shares: { choice: 24, none: 46, company: 14 }, apart: true },
    industry: { name: 'Colliery and power station', halls: { w: 7, d: 3 }, yard: { w: 6, d: 3 }, beside: 'line', pit: { w: 9, d: 5 }, tip: { w: 5, d: 4 } },
    tenure: 'estate', rail: true, wind: [1, 1], sown: 58, homes: 'southernAfrica',
  }),
  riverWorks: kind({
    key: 'riverWorks', name: 'Industrial river town, northern Europe', terrain: 'rolling', climate: 'temperate', water: 'river', river: 3,
    settlement: { began: 'crossing', density: 22, villages: 4, shares: { choice: 18, none: 18, company: 26 } },
    industry: { name: 'Steelworks', halls: { w: 9, d: 3 }, yard: { w: 7, d: 3 }, beside: 'both', tip: { w: 4, d: 3 }, ruin: { w: 5, d: 3 } },
    tenure: 'estate', rail: true, wind: [1, 0], sown: 72, homes: 'northEurope',
  }),
  andeanMine: kind({
    key: 'andeanMine', name: 'Mining valley in the Andes', terrain: 'valley', climate: 'highland', water: 'river', river: 1,
    settlement: { began: 'crossing', density: 7, villages: 4, shares: { choice: 10, none: 36, company: 20 } },
    industry: { name: 'Copper mill', halls: { w: 4, d: 3 }, yard: { w: 4, d: 2 }, beside: 'line', pit: { w: 5, d: 4 }, tip: { w: 6, d: 3 } },
    tenure: 'small', rail: true, wind: [1, 0], sown: 80, homes: 'andes',
  }),
  siberianCompany: kind({
    key: 'siberianCompany', name: 'Company town in Siberia', terrain: 'flat', climate: 'cold', water: 'river', river: 3,
    settlement: { began: 'works', density: 10, villages: 2, shares: { choice: 6, none: 16, company: 66 } },
    industry: { name: 'Smelter', halls: { w: 10, d: 4 }, yard: { w: 7, d: 3 }, beside: 'line', tip: { w: 5, d: 4 } },
    tenure: 'cooperative', rail: true, wind: [1, 1], sown: 22, homes: 'siberia',
  }),
  islandChips: kind({
    key: 'islandChips', name: 'Pacific island coast with a chip works', terrain: 'hills', climate: 'tropical', water: 'coast',
    settlement: { began: 'harbour', density: 14, villages: 5, shares: { choice: 18, none: 16, company: 16 } },
    industry: { name: 'Chip works', halls: { w: 6, d: 4 }, yard: { w: 4, d: 3 }, beside: 'road' },
    tenure: 'small', rail: true, wind: [-1, 1], sown: 90, homes: 'islands',
  }),
} as const satisfies Record<string, GroundProfile>;
export type ProfileName = keyof typeof PROFILES;
