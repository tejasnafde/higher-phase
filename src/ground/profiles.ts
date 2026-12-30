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
  | 'southAsia' | 'bengal' | 'southEastAsia' | 'eastAsia' | 'arab' | 'sahel' | 'savanna' | 'southernAfrica' | 'northEurope' | 'southEurope' | 'slavic' | 'siberia' | 'andes' | 'latin' | 'newWorld' | 'islands' | 'innerAsia' | 'mongol' | 'polar';

/** All that a region has to say of itself for a ground to be made. */
export interface GroundProfile {
  key: string;
  name: string;
  /** flat; long swells; one deep valley; hills behind a narrow shore. */
  terrain: 'flat' | 'rolling' | 'valley' | 'hills';
  /** `steppe` is grass and grain with cold winters; `desert` has nothing but what is watered; `polar` has no tree. */
  climate: 'dry' | 'monsoon' | 'savanna' | 'temperate' | 'highland' | 'cold' | 'tropical' | 'steppe' | 'desert' | 'polar' | 'rainforest';
  water: 'river' | 'canal' | 'coast' | 'delta' | 'none';
  /** Water on both sides: the land is a strip between the ocean and its lagoon, so many cells wide. */
  strip?: number;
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
    key: 'irrigatedPlain', name: 'Irrigated plain', terrain: 'flat', climate: 'dry', water: 'canal',
    settlement: { began: 'crossing', density: 8, villages: 6, shares: { choice: 14, none: 26, company: 0 } },
    industry: { name: 'Grain market and flour mill', halls: { w: 4, d: 2 }, yard: { w: 9, d: 3 }, beside: 'line' },
    tenure: 'small', rail: true, wind: [1, 1], sown: 96, homes: 'southAsia',
  }),
  riceDelta: kind({
    key: 'riceDelta', name: 'Rice and jute delta', terrain: 'flat', climate: 'monsoon', water: 'delta',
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
    key: 'savannaRailTown', name: 'Rail town on the savanna', terrain: 'rolling', climate: 'savanna', water: 'none',
    settlement: { began: 'railway', density: 8, villages: 5, shares: { choice: 10, none: 34, company: 6 } },
    industry: { name: 'Cotton gin', halls: { w: 4, d: 3 }, yard: { w: 5, d: 3 }, beside: 'line' },
    tenure: 'cooperative', rail: true, wind: [-1, 1], sown: 40, homes: 'sahel',
  }),
  coalHighveld: kind({
    key: 'coalHighveld', name: 'Coal town on the high grassland', terrain: 'rolling', climate: 'highland', water: 'none',
    settlement: { began: 'works', density: 12, villages: 1, shares: { choice: 24, none: 46, company: 14 }, apart: true },
    industry: { name: 'Colliery and power station', halls: { w: 7, d: 3 }, yard: { w: 6, d: 3 }, beside: 'line', pit: { w: 9, d: 5 }, tip: { w: 5, d: 4 } },
    tenure: 'estate', rail: true, wind: [1, 1], sown: 58, homes: 'southernAfrica',
  }),
  riverWorks: kind({
    key: 'riverWorks', name: 'Industrial river town', terrain: 'rolling', climate: 'temperate', water: 'river', river: 3,
    settlement: { began: 'crossing', density: 22, villages: 4, shares: { choice: 18, none: 18, company: 26 } },
    industry: { name: 'Steelworks', halls: { w: 9, d: 3 }, yard: { w: 7, d: 3 }, beside: 'both', tip: { w: 4, d: 3 }, ruin: { w: 5, d: 3 } },
    tenure: 'estate', rail: true, wind: [1, 0], sown: 72, homes: 'northEurope',
  }),
  andeanMine: kind({
    key: 'andeanMine', name: 'Mining valley', terrain: 'valley', climate: 'highland', water: 'river', river: 1,
    settlement: { began: 'crossing', density: 7, villages: 4, shares: { choice: 10, none: 36, company: 20 } },
    industry: { name: 'Copper mill', halls: { w: 4, d: 3 }, yard: { w: 4, d: 2 }, beside: 'line', pit: { w: 5, d: 4 }, tip: { w: 6, d: 3 } },
    tenure: 'small', rail: true, wind: [1, 0], sown: 80, homes: 'andes',
  }),
  siberianCompany: kind({
    key: 'siberianCompany', name: 'Company town in the taiga', terrain: 'flat', climate: 'cold', water: 'river', river: 3,
    settlement: { began: 'works', density: 10, villages: 2, shares: { choice: 6, none: 16, company: 66 } },
    industry: { name: 'Smelter', halls: { w: 10, d: 4 }, yard: { w: 7, d: 3 }, beside: 'line', tip: { w: 5, d: 4 } },
    tenure: 'cooperative', rail: true, wind: [1, 1], sown: 22, homes: 'siberia',
  }),
  islandChips: kind({
    key: 'islandChips', name: 'Coast with a chip works under the hills', terrain: 'hills', climate: 'tropical', water: 'coast',
    settlement: { began: 'harbour', density: 14, villages: 5, shares: { choice: 18, none: 16, company: 16 } },
    industry: { name: 'Chip works', halls: { w: 6, d: 4 }, yard: { w: 4, d: 3 }, beside: 'road' },
    tenure: 'small', rail: true, wind: [-1, 1], sown: 90, homes: 'islands',
  }),
  atoll: kind({
    key: 'atoll', name: 'Atoll between ocean and lagoon', terrain: 'flat', climate: 'tropical', water: 'coast', strip: 15,
    settlement: { began: 'harbour', density: 6, villages: 3, shares: { choice: 10, none: 24, company: 0 } },
    industry: { name: 'Copra and fish works', halls: { w: 3, d: 2 }, yard: { w: 4, d: 2 }, beside: 'water' },
    tenure: 'small', rail: false, wind: [-1, 0], sown: 26, homes: 'islands',
  }),
  oasis: kind({
    key: 'oasis', name: 'Oasis in the desert', terrain: 'flat', climate: 'desert', water: 'canal',
    settlement: { began: 'crossing', density: 7, villages: 4, shares: { choice: 14, none: 26, company: 0 } },
    industry: { name: 'Date store and pump works', halls: { w: 3, d: 2 }, yard: { w: 5, d: 3 }, beside: 'road' },
    tenure: 'cooperative', rail: false, wind: [1, 1], sown: 97, homes: 'arab',
  }),
  polar: kind({
    key: 'polar', name: 'Settlement on the polar coast', terrain: 'flat', climate: 'polar', water: 'coast',
    settlement: { began: 'harbour', density: 5, villages: 1, shares: { choice: 8, none: 16, company: 40 } },
    industry: { name: 'Fish hall and fuel depot', halls: { w: 4, d: 2 }, yard: { w: 6, d: 3 }, beside: 'water' },
    tenure: 'cooperative', rail: false, wind: [1, 0], sown: 0, homes: 'polar',
  }),
  hillHarbour: kind({
    key: 'hillHarbour', name: 'Harbour town under the hills', terrain: 'hills', climate: 'temperate', water: 'coast',
    settlement: { began: 'harbour', density: 13, villages: 4, shares: { choice: 16, none: 24, company: 14 } },
    industry: { name: 'Shipyard and cannery', halls: { w: 5, d: 3 }, yard: { w: 6, d: 3 }, beside: 'both' },
    tenure: 'small', rail: true, wind: [1, 0], sown: 56, homes: 'northEurope',
  }),
  grainSteppe: kind({
    key: 'grainSteppe', name: 'Grain town on the steppe', terrain: 'rolling', climate: 'steppe', water: 'none',
    settlement: { began: 'railway', density: 8, villages: 4, shares: { choice: 14, none: 22, company: 8 } },
    industry: { name: 'Grain elevator and mill', halls: { w: 5, d: 3 }, yard: { w: 6, d: 3 }, beside: 'line' },
    tenure: 'cooperative', rail: true, wind: [1, 0], sown: 88, homes: 'slavic',
  }),
  forestRiver: kind({
    key: 'forestRiver', name: 'River town in the rain forest', terrain: 'flat', climate: 'rainforest', water: 'river', river: 3,
    settlement: { began: 'crossing', density: 7, villages: 4, shares: { choice: 10, none: 36, company: 14 } },
    industry: { name: 'Sawmill', halls: { w: 4, d: 2 }, yard: { w: 5, d: 3 }, beside: 'water' },
    tenure: 'small', rail: false, wind: [-1, 0], sown: 40, homes: 'latin',
  }),
  plateauMine: kind({
    key: 'plateauMine', name: 'Copper town on the plateau', terrain: 'rolling', climate: 'savanna', water: 'none',
    settlement: { began: 'works', density: 11, villages: 3, shares: { choice: 12, none: 34, company: 38 } },
    industry: { name: 'Copper mine and smelter', halls: { w: 6, d: 3 }, yard: { w: 5, d: 3 }, beside: 'line', pit: { w: 8, d: 6 }, tip: { w: 6, d: 4 } },
    tenure: 'small', rail: true, wind: [1, 1], sown: 40, homes: 'savanna',
  }),
} as const satisfies Record<string, GroundProfile>;
export type ProfileName = keyof typeof PROFILES;

/** A kind as it is in one place: with the houses of the people there, and their sky. */
export function kindIn(kind: ProfileName, homes?: Homes, climate?: GroundProfile['climate']): GroundProfile {
  const own: GroundProfile = PROFILES[kind];
  const p: GroundProfile = { ...own, homes: homes ?? own.homes, climate: climate ?? own.climate };
  // Herds need the grass whole, and where no ditch comes nothing is sown in a desert.
  if (p.homes === 'mongol') p.sown = Math.min(p.sown, 26);
  if (p.climate === 'desert' && p.water !== 'canal') p.sown = Math.min(p.sown, 8);
  // Only one country kept those who dug its coal outside the town by law.
  return own.settlement.apart && p.homes !== 'southernAfrica' ? { ...p, settlement: { ...own.settlement, apart: false } } : p;
}
