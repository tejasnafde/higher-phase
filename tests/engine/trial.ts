// Small worlds set by hand for the traces, and shorthands to read them.
import { at, col, put } from '../../src/engine/block';
import { asksOf, type Claim, grantAll } from '../../src/engine/grant';
import { newGame } from '../../src/engine/round';
import { onHand, type NewLoad } from '../../src/engine/trip';
import { buildWorld, type Game, type StretchData, THINGS, type WorldData } from '../../src/engine/world';

export const start = (data: WorldData, seed = 1): Game => newGame(buildWorld(data), seed);
export const stretch = (name: string, a: string, b: string, days: number, more: Partial<StretchData> = {}): StretchData => ({
  name, a, b, days, home: a, paths: 100, sets: 100, crews: 100, trip: { group: 0, minutes: 0, noon: 0, evening: 0 }, ...more,
});
export const place = (game: Game, name: string): number => game.world.places.indexOf(name);
export const line = (game: Game, name: string): number => game.world.stretches.findIndex((s) => s.name === name);

const YARD = ['stock', 'in the yard'], PROMISED = ['stock', 'promised to a load, pledge or site'], LACKS = ['want', 'still wanted, kg'];
const read = (game: Game, [table, field]: string[], name: string, good: number) => at(game.block, col(table!, field!), place(game, name) * 16 + good);
export const yard = (game: Game, name: string, good: number): number => read(game, YARD, name, good);
export const promised = (game: Game, name: string, good: number): number => read(game, PROMISED, name, good);
export const lacks = (game: Game, name: string, good: number): number => read(game, LACKS, name, good);
export const want = (game: Game, name: string, good: number, kg: number, since: number): void => {
  const row = place(game, name) * 16 + good;
  put(game.block, col('want', 'still wanted, kg'), row, kg);
  put(game.block, col('want', 'since round'), row, since);
};
export const offer = (game: Game, name: string, good: number, kg: number): void => put(game.block, col('want', 'still offered, kg'), place(game, name) * 16 + good, kg);
const PASS = 'minutes of 8 groups, water, noon, evening, 3 kinds of station, 8 rooms on wires';
export const reserved = (game: Game, name: string, thing: number): number => at(game.block, col('committed', `reserved for this round's trips: ${PASS}`, thing), place(game, name));
export const charged = (game: Game, name: string, thing: number): number => at(game.block, col('committed', 'charged', thing), place(game, name));
/** What ranks 0 to 2 took at the last closing. */
export const tookLast = (game: Game, name: string, thing: number, much: number): void => put(game.block, col('aside', 'what ranks 0 to 2 took at the last closing, of each thing', thing), place(game, name), much);
export const load = (game: Game, good: number, from: string, to: string, kg: number, way: string[], pin: number, rank: number, more: Partial<NewLoad> = {}): NewLoad => ({
  good, from: place(game, from), to: place(game, to), kg, way: way.map((w) => line(game, w)), pin, rank, ...more,
});
export const types = (game: Game): string[] => game.events.map((e) => e.type);

/** Hears some claims at the closing, as round.ts does, from what the trips have left. */
export function hear(game: Game, claims: Claim[]): number[] {
  const got = new Float64Array(claims.length);
  grantAll(asksOf(claims), onHand(game), game.world.regions.length, game.world.supplies, game.world.below, got);
  return [...got];
}
export const thing = (game: Game, name: string, t: number): number => place(game, name) * THINGS + t;
