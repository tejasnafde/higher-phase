// Chance for the look of the land. It is seeded, so a village has the same
// houses each time and for every player. The sim has its own; this one never
// feeds back into the world.

/** A stream of numbers. */
export interface Chance {
  /** From 0 up to 1. */
  next(): number;
  /** Between two numbers. */
  span(a: number, b: number): number;
  /** One of a list. */
  of<T>(list: readonly T[]): T;
  /** True this often. */
  odds(p: number): boolean;
}

/** A seeded stream (mulberry32). */
export function chance(seed: number): Chance {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return {
    next,
    span: (lo, hi) => lo + (hi - lo) * next(),
    of: <T>(list: readonly T[]): T => list[Math.floor(next() * list.length)] as T,
    odds: (p) => next() < p,
  };
}

/** One number from 0 up to 1 for a pair of whole numbers. */
export function hash2(x: number, y: number, seed = 0): number {
  let h = (Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1) ^ Math.imul(seed | 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
