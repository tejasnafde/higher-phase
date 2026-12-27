// Fixed-point whole numbers for every quantity in the world state. One unit is
// stored as FIXED_ONE, so 2.5 loads of grain is 2500. No float is ever written
// into state: a value enters through fx() or fxRatio() and leaves through
// toNumber() or formatFixed(), for display only.

/** A quantity in thousandths of its unit. Always a safe whole number. */
export type Fixed = number & { readonly __fixed: true };

/** One whole unit. */
export const FIXED_ONE = 1000 as Fixed;
/** Nothing. */
export const FIXED_ZERO = 0 as Fixed;

function checked(n: number): Fixed {
  if (!Number.isSafeInteger(n)) throw new RangeError(`fixed-point value out of range: ${n}`);
  // Turns -0 into 0, so equal states serialise to equal bytes.
  return (n + 0) as Fixed;
}

/** A literal such as fx(2.5). Throws when the number needs more than three decimals. */
export function fx(n: number): Fixed {
  const scaled = n * FIXED_ONE;
  const whole = Math.round(scaled);
  if (!(Math.abs(scaled - whole) < 1e-6)) throw new RangeError(`${n} has more than three decimals`);
  return checked(whole);
}

/** Reads a number that is already in thousandths, for example out of a save. */
export function fromRaw(raw: number): Fixed {
  return checked(raw);
}

/** The ratio of two whole numbers, rounded down: fxRatio(1, 3) is 0.333. */
export function fxRatio(numerator: number, denominator: number): Fixed {
  return mulDivRem(numerator, FIXED_ONE, denominator).quotient;
}

/** a plus b. */
export function add(a: Fixed, b: Fixed): Fixed {
  return checked(a + b);
}

/** a minus b. */
export function sub(a: Fixed, b: Fixed): Fixed {
  return checked(a - b);
}

/** All of them added up; zero for an empty list. */
export function sum(values: readonly Fixed[]): Fixed {
  let total = 0;
  for (const v of values) total = checked(total + v);
  return total as Fixed;
}

/** a times b, rounded down (towards minus infinity). */
export function mul(a: Fixed, b: Fixed): Fixed {
  return mulDivRem(a, b, FIXED_ONE).quotient;
}

/** a divided by b, rounded down. Throws when b is zero. */
export function div(a: Fixed, b: Fixed): Fixed {
  return mulDivRem(a, FIXED_ONE, b).quotient;
}

/** a * b / c in one exact step, rounded down: use it for shares, so nothing is lost twice. */
export function mulDiv(a: number, b: number, c: number): Fixed {
  return mulDivRem(a, b, c).quotient;
}

/**
 * a * b / c with the remainder that rounding left behind. The remainder has the
 * sign of c and satisfies a * b = quotient * c + remainder, so it can be carried
 * to the next round. Exact at any size: large products go through BigInt.
 */
export function mulDivRem(a: number, b: number, c: number): { quotient: Fixed; remainder: number } {
  if (!Number.isSafeInteger(a) || !Number.isSafeInteger(b) || !Number.isSafeInteger(c)) {
    throw new RangeError('mulDivRem takes whole numbers');
  }
  if (c === 0) throw new RangeError('division by zero');
  const product = a * b;
  if (Number.isSafeInteger(product)) {
    // % is exact on safe integers, and so is the division once the remainder is out.
    let remainder = product % c;
    if (remainder !== 0 && remainder < 0 !== c < 0) remainder += c;
    return { quotient: checked((product - remainder) / c), remainder: remainder + 0 };
  }
  const big = BigInt(a) * BigInt(b);
  const divisor = BigInt(c);
  let rest = big % divisor;
  if (rest !== 0n && rest < 0n !== divisor < 0n) rest += divisor;
  return { quotient: checked(Number((big - rest) / divisor)), remainder: Number(rest) };
}

/** The smaller of two. */
export function minFixed(a: Fixed, b: Fixed): Fixed {
  return a < b ? a : b;
}

/** The larger of two. */
export function maxFixed(a: Fixed, b: Fixed): Fixed {
  return a > b ? a : b;
}

/** v, held between low and high. */
export function clampFixed(v: Fixed, low: Fixed, high: Fixed): Fixed {
  return v < low ? low : v > high ? high : v;
}

/** The whole units in v, rounded down: how many full wagons 2.5 loads fill. */
export function wholeUnits(v: Fixed): number {
  return mulDivRem(v, 1, FIXED_ONE).quotient;
}

/**
 * Splits a total by weight without losing or inventing a thousandth. What
 * rounding leaves over goes to the largest remainders, ties to the lowest index.
 * All weights zero gives all zeros: nobody has a claim. Total and weights must
 * not be negative.
 */
export function shareOut(total: Fixed, weights: readonly Fixed[]): Fixed[] {
  if (total < 0 || weights.some((w) => w < 0)) throw new RangeError('shareOut takes no negative numbers');
  const all = sum(weights);
  if (all === 0) return weights.map(() => FIXED_ZERO);
  const parts = weights.map((w, index) => ({ index, ...mulDivRem(total, w, all) }));
  let left = total - sum(parts.map((p) => p.quotient));
  const shares = parts.map((p) => p.quotient);
  for (const p of [...parts].sort((a, b) => b.remainder - a.remainder || a.index - b.index)) {
    if (left === 0) break;
    shares[p.index] = checked(p.quotient + 1);
    left -= 1;
  }
  return shares;
}

/** For display and drawing only. Never write the result back into state. */
export function toNumber(v: Fixed): number {
  return v / FIXED_ONE;
}

/** "2.5", "-0.25", "8": no trailing zeros, the same on every machine. */
export function formatFixed(v: Fixed): string {
  const size = Math.abs(v);
  const rest = size % FIXED_ONE;
  const whole = (size - rest) / FIXED_ONE;
  const decimals = rest === 0 ? '' : `.${String(rest).padStart(3, '0').replace(/0+$/, '')}`;
  return `${v < 0 ? '-' : ''}${whole}${decimals}`;
}
