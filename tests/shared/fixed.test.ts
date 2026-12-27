import { describe, expect, it } from 'vitest';
import {
  add, clampFixed, div, formatFixed, fromRaw, fx, fxRatio, maxFixed, minFixed, mul, mulDiv, mulDivRem, shareOut, sub,
  sum, toNumber, wholeUnits,
} from '../../src/shared/fixed';

describe('fixed', () => {
  it('stores thousandths and refuses what does not fit', () => {
    expect(fx(2.5)).toBe(2500);
    expect(fx(-0.001)).toBe(-1);
    expect(fx(1.005)).toBe(1005);
    expect(() => fx(0.0005)).toThrow(RangeError);
    expect(() => fx(Number.NaN)).toThrow(RangeError);
    expect(() => fx(1e14)).toThrow(RangeError);
    expect(() => fromRaw(1.5)).toThrow(RangeError);
  });

  it('adds, subtracts and compares', () => {
    expect(add(fx(0.1), fx(0.2))).toBe(fx(0.3));
    expect(sub(fx(1), fx(2.5))).toBe(fx(-1.5));
    expect(sum([fx(1), fx(2), fx(0.5)])).toBe(fx(3.5));
    expect(minFixed(fx(1), fx(2))).toBe(fx(1));
    expect(maxFixed(fx(1), fx(2))).toBe(fx(2));
    expect(clampFixed(fx(5), fx(0), fx(3))).toBe(fx(3));
    expect(() => add(fromRaw(Number.MAX_SAFE_INTEGER), fx(1))).toThrow(RangeError);
  });

  it('never yields minus zero, which would hash differently', () => {
    for (const v of [fx(-0), mul(fx(-1), fx(0)), sub(fx(0), fx(0)), mulDivRem(-4, 1, 2).remainder, mulDivRem(0, 5, -3).quotient]) {
      expect(Object.is(v, -0)).toBe(false);
    }
  });

  it('rounds down, also below zero', () => {
    expect(mul(fx(0.001), fx(0.5))).toBe(0);
    expect(mul(fx(-0.001), fx(0.5))).toBe(-1);
    expect(div(fx(1), fx(3))).toBe(fx(0.333));
    expect(div(fx(-1), fx(3))).toBe(fx(-0.334));
    expect(fxRatio(2, 3)).toBe(fx(0.666));
    expect(wholeUnits(fx(2.5))).toBe(2);
    expect(wholeUnits(fx(-2.5))).toBe(-3);
    expect(() => div(fx(1), fx(0))).toThrow(RangeError);
  });

  it('keeps a remainder that gives the product back', () => {
    for (const [a, b, c] of [[7, 3, 5], [-7, 3, 5], [7, 3, -5], [-7, 3, -5], [10, 2, 5]] as const) {
      const { quotient, remainder } = mulDivRem(a, b, c);
      expect(quotient * c + remainder).toBe(a * b);
      expect(Math.abs(remainder)).toBeLessThan(Math.abs(c));
      expect(remainder === 0 || remainder > 0 === c > 0).toBe(true);
    }
  });

  it('is exact when the product outgrows a double', () => {
    const big = 9_007_199_254_740_991;
    expect(mulDiv(big, big, big)).toBe(big);
    const { quotient, remainder } = mulDivRem(-big, 999, 1000);
    // Checked against BigInt, not against floating point.
    expect(BigInt(quotient) * 1000n + BigInt(remainder)).toBe(BigInt(-big) * 999n);
  });

  it('shares out without losing or inventing a thousandth', () => {
    expect(shareOut(fx(1), [fx(1), fx(1), fx(1)])).toEqual([334, 333, 333]);
    expect(shareOut(fx(8), [fx(4), fx(4), fx(2)])).toEqual([fx(3.2), fx(3.2), fx(1.6)]);
    expect(shareOut(fx(5), [fx(0), fx(0)])).toEqual([0, 0]);
    expect(shareOut(fx(5), [])).toEqual([]);
    const shares = shareOut(fromRaw(1_000_003), [fromRaw(7), fromRaw(11), fromRaw(13), fromRaw(0)]);
    expect(sum(shares)).toBe(1_000_003);
    expect(shares[3]).toBe(0);
    expect(() => shareOut(fx(-1), [fx(1)])).toThrow(RangeError);
  });

  it('formats without trailing zeros', () => {
    expect(formatFixed(fx(8))).toBe('8');
    expect(formatFixed(fx(2.5))).toBe('2.5');
    expect(formatFixed(fx(-0.25))).toBe('-0.25');
    expect(formatFixed(fx(0.005))).toBe('0.005');
    expect(toNumber(fx(2.5))).toBe(2.5);
  });
});
