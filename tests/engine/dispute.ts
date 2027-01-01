// The disputed turn of T9: A wants X, B wants Y, C wants both. X and Y are stretches with one train each.
import type { Act } from '../../src/engine/acts';
import { CEMENT, COAL, type RegionData, STEEL, type StretchData, type WorldData } from '../../src/engine/world';
import { stretch } from './trial';

/** A load that fills a train. */
export const FULL = 2_000_000;
const TOWNS: Record<string, string> = { Ana: 'Ana town', Bo: 'Bo town', Chen: 'Chen town' };

export const regions: RegionData[] = [...Object.values(TOWNS), 'X west', 'X east', 'Y west', 'Y east'].map((name) => ({
  name, people: 10, stock: name.endsWith('town') ? [[COAL, FULL], [CEMENT, 2 * FULL], [STEEL, FULL]] as const : [],
}));
export const stretches: StretchData[] = [
  ...['Ana town', 'Chen town'].map((t) => stretch(`${t} to X`, t, 'X west', 2)), ...['Bo town', 'Chen town'].map((t) => stretch(`${t} to Y`, t, 'Y west', 2)),
  stretch('X', 'X west', 'X east', 2, { paths: 1, sets: 1 }), stretch('Y', 'Y west', 'Y east', 2, { paths: 1, sets: 1 }),
];
/** Coal stands for rank 1, cement for rank 3, steel for rank 5. */
export const ranks = Array.from({ length: 16 }, (_, good) => (good === COAL ? 1 : good === CEMENT ? 3 : 5));

export const dispute = (lobby: string[]): WorldData => ({ key: 'dispute', ranks, regions, stretches, seats: lobby.map((name) => ({ name, regions: [TOWNS[name]!] })) });

/** What each seat sends. Chen's two loads are one joint act. */
export const DISPUTED: Record<string, Act['parts']> = {
  Ana: [{ type: 'send', good: COAL, from: 'Ana town', to: 'X east', kg: FULL }],
  Bo: [{ type: 'send', good: STEEL, from: 'Bo town', to: 'Y east', kg: FULL }],
  Chen: [{ type: 'send', good: CEMENT, from: 'Chen town', to: 'X east', kg: FULL }, { type: 'send', good: CEMENT, from: 'Chen town', to: 'Y east', kg: FULL }],
};
