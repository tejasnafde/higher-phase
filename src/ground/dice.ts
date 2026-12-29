// Chance for the making of a ground. A ground is part of the game's state, so
// everything here is whole numbers and comes out alike on every machine.

/** A seeded stream of whole numbers (mulberry32, kept as 32-bit integers). */
export interface Dice {
  /** A whole number from 0 up to n, n left out. */
  below(n: number): number;
  /** A whole number from a to b, both possible. */
  span(a: number, b: number): number;
  /** One of a list. */
  of<T>(list: readonly T[]): T;
  /** True this often in a hundred. */
  odds(percent: number): boolean;
}

export function diceOf(seed: number): Dice {
  let a = seed >>> 0;
  const next = (): number => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (t ^ (t >>> 14)) >>> 0;
  };
  const below = (n: number): number => next() % n;
  return { below, span: (lo, hi) => lo + below(hi - lo + 1), of: <T>(list: readonly T[]): T => list[below(list.length)] as T, odds: (percent) => below(100) < percent };
}

/** One whole number of 32 bits for a few others. */
export function mix(a: number, b: number, c = 0): number {
  let h = (Math.imul(a | 0, 0x27d4eb2d) ^ Math.imul(b | 0, 0x165667b1) ^ Math.imul(c | 0, 0x9e3779b1)) >>> 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b);
  h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return (h ^ (h >>> 16)) >>> 0;
}

/** Soft hills of chance: 0 to 1023 at a cell, with a knot every `wide` cells. */
export function swell(x: number, y: number, wide: number, seed: number): number {
  const [kx, ky] = [Math.floor(x / wide), Math.floor(y / wide)];
  const ease = (t: number): number => Math.floor((t * t * (3 * wide - 2 * t) * 1024) / (wide * wide * wide));
  const [u, v] = [ease(x - kx * wide), ease(y - ky * wide)];
  const knot = (i: number, j: number): number => mix(kx + i, ky + j, seed) & 1023;
  const row = (j: number): number => knot(0, j) * (1024 - u) + knot(1, j) * u;
  return Math.floor((row(0) * (1024 - v) + row(1) * v) / 1048576);
}

/** A name as a number, so that two kinds of ground do not share their chance. */
export function hashOf(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i += 1) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}
