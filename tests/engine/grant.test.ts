import { describe, expect, it } from 'vitest';
import { asksOf, type Claim, grantAll } from '../../src/engine/grant';
import { dice } from './dice';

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

describe('the grant', () => {
  const coal: Supply = [[0, 580], [1, 1]];
  it('58 t of coal make 100 MWh, and no steel', () => {
    expect(grant([{ rank: 1, units: 100, evening: 1, takes: [] }, { rank: 5, units: 58, takes: [[0, 1000]] }], [58_000, 999, 0, 0], [coal]).got).toEqual([100, 0]);
  });
  it('free current goes before coal', () => {
    expect(grant([{ rank: 4, units: 10, noon: 1, takes: [] }], [580 * 4, 4, 0, 3], [[[3, 1]], coal]).got).toEqual([7]);
  });
  it('two towns on one river that ask 80 each of 100 get 50 each', () => {
    const towns: Claim[] = [{ rank: 1, units: 80, takes: [[0, 1]] }, { rank: 1, units: 80, takes: [[1, 1]] }];
    expect(grant(towns, [100, 100], [], undefined, [1, -1]).got).toEqual([50, 50]);
  });
  it('gives the last unit by turn', () => {
    const asks = asksOf([{ rank: 1, units: 1, takes: [[0, 1]] }, { rank: 1, units: 1, takes: [[0, 1]] }], Int32Array.of(1, 0)), got = new Float64Array(2);
    grantAll(asks, Float64Array.of(1), 1, { many: 0, noon: [], evening: [] }, Int32Array.of(-1), got);
    expect([...got]).toEqual([0, 1]);
  });
  it('shares amounts near 2^53 without giving out more than there is', () => {
    const { got, left } = grant([{ rank: 1, units: 4e15, takes: [[0, 1]] }, { rank: 1, units: 4e15, takes: [[0, 1]] }], [5e15], []);
    expect(got[0]! + got[1]!).toBe(5e15);
    expect(left).toEqual([0]);
    expect(() => grant([{ rank: 1, units: 9e15, takes: [[0, 1]] }, { rank: 1, units: 9e15, takes: [[0, 1]] }], [5], [])).toThrow(/more is asked/);
  });
});

// The independent answer that every award and every debit is compared with stands in review.test.ts: 5,000 small worlds, written by another hand.
type Small = { claims: Claim[]; have: number[]; regions: number; many: number; noon: Supply[]; evening: Supply[]; below: number[]; turn: number[] };

function smallWorld(seed: number): Small {
  const d = dice(seed), regions = 1 + d(3), many = d(4), things = regions * 5;
  const pick = (most: number): Supply => Array.from({ length: d(3) + (most > 2 ? 1 : 0) }, () => [d(things), 1 + d(most)] as [number, number]);
  const supplies = () => Array.from({ length: regions * many }, () => (d(6) === 0 ? [] : pick(4)));
  const claims = Array.from({ length: 1 + d(9) }, (): Claim => ({ rank: d(3), place: d(regions), units: d(12), noon: many && d(2) ? 1 + d(3) : 0, evening: many && d(2) ? 1 + d(3) : 0, takes: pick(3) }));
  return {
    claims, regions, many, noon: supplies(), evening: supplies(), have: Array.from({ length: things }, () => d(40)),
    // Thing 0 of a region is water, and the river runs through the regions in order.
    below: Array.from({ length: things }, (_, t) => (t % 5 === 0 && t + 5 < things ? t + 5 : -1)),
    turn: claims.map((_, i) => i).sort((a, b) => (a * 7 + seed) % 11 - (b * 7 + seed) % 11 || a - b),
  };
}

describe('the grant on 2,000 small worlds', () => {
  it('leaves no unit refused that could still run, but for a few that want noon and evening both', () => {
    // A region stands at one noon and one evening supply at a time, so a pair it has passed is not tried again. ENGINE.md section 13 says so.
    let missed = 0, both = 0;
    for (let seed = 1; seed <= 2000; seed++) {
      const w = smallWorld(seed), left = Float64Array.from(w.have), got = new Float64Array(w.claims.length);
      grantAll(asksOf(w.claims, Int32Array.from(w.turn)), left, w.regions, w, Int32Array.from(w.below), got);
      w.claims.forEach((c, i) => {
        if (got[i]! >= c.units) return;
        const r = c.place ?? 0, all = (n: number | undefined) => (n ? Array.from({ length: w.many }, (_, s) => s) : [-1]);
        const can = all(c.noon).some((a) => all(c.evening).some((b) => {
          if ((a >= 0 && !w.noon[r * w.many + a]!.length) || (b >= 0 && !w.evening[r * w.many + b]!.length)) return false;
          const take = new Map<number, number>();
          const need = (l: readonly (readonly [number, number])[], x: number) => { for (const [f, m] of l) for (let t = f; t >= 0; t = w.below[t]!) take.set(t, (take.get(t) ?? 0) + m * x); };
          need(c.takes, 1); if (a >= 0) need(w.noon[r * w.many + a]!, c.noon!); if (b >= 0) need(w.evening[r * w.many + b]!, c.evening!);
          return [...take].every(([t, x]) => left[t]! >= x);
        }));
        if (can && c.noon && c.evening) both++; else if (can) missed++;
      });
    }
    expect(missed).toBe(0);
    expect(both).toBe(19);
  });
});
