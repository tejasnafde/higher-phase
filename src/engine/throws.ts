// Chance and order by key. A throw belongs to a name and a round, never to a row or a place in the lobby, and nobody gains by loading again.
import { Stop } from './whole';

/** A number made from a name. */
export function keyOf(name: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < name.length; i++) h = Math.imul(h ^ name.charCodeAt(i), 0x01000193);
  return h | 0;
}

/** Any whole numbers into one of 2^32. */
export function mix(...parts: number[]): number {
  let h = 0x9e3779b1;
  for (const part of parts) {
    h = Math.imul(h ^ part, 0x85ebca6b);
    h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
    h ^= h >>> 13;
  }
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return (h ^ (h >>> 15)) >>> 0;
}

/** Kinds of throw, so that one name has different luck in different matters. */
export const FOR_ACTS = 1, FOR_CLAIMS = 2, FOR_PLACES = 3, FOR_WANTS = 4;

/** A throw in millionths. */
export const chance = (seed: number, kind: number, name: string, round: number): number => mix(seed, kind, keyOf(name), round) % 1_000_000;

/** Names by throw, and then by name: for each row its place in the order. Names must differ, or the order would hang on the row. */
export function turnOf(names: readonly string[], seed: number, kind: number, round: number): Int32Array {
  const rows = names.map((name, row) => ({ name, row, throw_: mix(seed, kind, keyOf(name), round) }));
  rows.sort((a, b) => a.throw_ - b.throw_ || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  const turn = new Int32Array(names.length);
  rows.forEach((r, i) => {
    if (i > 0 && rows[i - 1]!.name === r.name) throw new Stop(`two are called ${r.name}`);
    turn[r.row] = i;
  });
  return turn;
}
