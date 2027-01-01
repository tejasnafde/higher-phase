// Whole numbers, and nothing that wraps or rounds in silence (ENGINE.md section 2, "Arithmetic").
import { mulDivRem } from '../shared/fixed';

/** The engine stops. It never corrects itself, and the message says where the fault stands. */
export class Stop extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'Stop';
  }
}

/** The base of a number kept in two cells. */
export const BASE = 1_000_000_000;

/** Stops unless x is a whole number that a double holds exactly and lies between the two. Turns -0 into 0. */
export function checked(x: number, least: number, most: number, where: string): number {
  if (!Number.isSafeInteger(x) || x < least || x > most) throw new Stop(`${where}: ${x} is not between ${least} and ${most}`);
  return x + 0;
}

/** The upper cell of a two-word number. The lower is what is left, and never below nought. */
export const upper = (x: number): number => Math.floor(x / BASE);
export const lower = (x: number): number => x - Math.floor(x / BASE) * BASE;

/** x times f thousandths, rounded down. Several factors are several steps, never one product. */
export function scale(x: number, f: number): number {
  const product = checked(x, 0, Number.MAX_SAFE_INTEGER, 'scale') * checked(f, 0, 2 ** 21 - 1, 'scale, factor');
  return Math.floor(checked(product, 0, Number.MAX_SAFE_INTEGER, 'scale, product') / 1000);
}

/** All of them added up. Stops when the sum is more than a double holds. */
export function sum(values: ArrayLike<number>, where: string): number {
  let total = 0;
  for (let i = 0; i < values.length; i++) total = checked(total + values[i]!, -Number.MAX_SAFE_INTEGER, Number.MAX_SAFE_INTEGER, where);
  return total;
}

/** Splits n by weight into whole parts that add up to n. What rounding leaves goes to the largest remainders, ties to the first. All weights nought gives noughts. */
export function split(n: number, weights: ArrayLike<number>): number[] {
  const all = sum(weights, 'split');
  const parts = Array.from(weights, (w, index) => (all === 0 ? { index, quotient: 0, remainder: 0 } : { index, ...mulDivRem(n, w, all) }));
  const out = parts.map((p): number => p.quotient);
  let left = all === 0 ? 0 : n - sum(out, 'split');
  for (const p of parts.sort((a, b) => b.remainder - a.remainder || a.index - b.index)) {
    if (left === 0) break;
    out[p.index]!++;
    left--;
  }
  return out;
}

/** Of `going` out of `people`, how many have each trade, and last how many have none. Trades go with the people, so nobody leaves one behind. */
export function withTrades(going: number, people: number, crew: readonly number[]): number[] {
  const none = checked(people - sum(crew, 'trades'), 0, people, 'people with no trade');
  checked(going, 0, people, 'people who go');
  return split(going, [...crew, none]);
}
