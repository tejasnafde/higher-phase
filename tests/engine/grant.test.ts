import { describe, expect, it } from 'vitest';
import { asksOf, type Claim, grantAll } from '../../src/engine/grant';

type Supply = [number, number][];
/** One region. Things: 0 coal, 1 water, 2 workers, 3 free current. */
function grant(claims: Claim[], have: number[], supplies: Supply[], before?: (rank: number, asks: ReturnType<typeof asksOf>, got: Float64Array) => void, below = have.map(() => -1)): { got: number[]; left: number[] } {
  const asks = asksOf(claims), left = Float64Array.from(have), got = new Float64Array(claims.length);
  grantAll(asks, left, 1, { many: supplies.length, noon: supplies, evening: supplies }, Int32Array.from(below), got, before && ((rank) => before(rank, asks, got)));
  expect(left.every((x) => x >= 0)).toBe(true);
  return { got: [...got], left: [...left] };
}

describe('T5: one water, for a station\'s cooling or to drink', () => {
  it('is drunk. The mill does not run and nothing is burnt', () => {
    const coal: Supply = [[0, 580], [1, 1]];
    const { got, left } = grant([{ rank: 1, units: 1, takes: [[1, 1]] }, { rank: 5, units: 1, evening: 1, takes: [] }], [9999, 1, 0, 0], [coal]);
    expect(got).toEqual([1, 0]);
    expect(left).toEqual([9999, 0, 0, 0]);
  });
});

describe('T6: a worker for the generator, for the kitchen, or for a meal by hand', () => {
  const generator: Supply = [[2, 1]];
  const kitchen: Claim = { rank: 1, units: 1, evening: 1, takes: [[2, 1]] }, byHand: Claim = { rank: 2, units: 0, takes: [[2, 1]] };
  // What rank 1 was really refused is written after rank 1 is granted.
  const write = (rank: number, asks: ReturnType<typeof asksOf>, got: Float64Array) => { if (rank === 2) asks.units[1] = 1 - got[0]!; };
  it('one worker cooks by hand', () => expect(grant([kitchen, byHand], [0, 0, 1, 0], [generator], write).got).toEqual([0, 1]));
  it('two run the generator and the kitchen, and nobody cooks by hand', () => expect(grant([kitchen, byHand], [0, 0, 2, 0], [generator], write).got).toEqual([1, 0]));
});
