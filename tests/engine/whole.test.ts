import { describe, expect, it } from 'vitest';
import { at, col, newBlock, put } from '../../src/engine/block';
import { BASE, checked, lower, scale, split, Stop, sum, upper, withTrades } from '../../src/engine/whole';

describe('T13: the cement of 220,000 homes', () => {
  it('stands to the kilogram at the site, in the books and in the ledger', () => {
    const kg = 220_000 * 60 * 165;
    expect(kg).toBe(2_178_000_000);
    const block = newBlock();
    for (const [c, row] of [[col('project', 'goods brought', 0), 4095], [col('books', 'stock of 16 goods', 9), 0], [col('ledger', 'opened, made, used, eaten, spoiled, lost, salvaged, on the way', 0), 9]] as const) {
      put(block, c, row, kg);
      expect(at(block, c, row)).toBe(kg);
    }
  });
});

describe('T14: a region\'s only adult is a fitter', () => {
  it('takes the trade with him when he grows older, and when he dies', () => {
    const young = { people: 1, crew: [0, 1, 0] }, old = { people: 0, crew: [0, 0, 0] };
    const cross = withTrades(1, young.people, young.crew);
    young.people -= 1; old.people += 1;
    cross.forEach((n, k) => { if (k < 3) { young.crew[k]! -= n; old.crew[k]! += n; } });
    expect([young, old]).toEqual([{ people: 0, crew: [0, 0, 0] }, { people: 1, crew: [0, 1, 0] }]);
    const dead = withTrades(1, old.people, old.crew);
    expect(dead).toEqual([0, 1, 0, 0]);
  });
  it('never leaves a band with more of a trade than people', () => {
    for (let people = 1; people <= 12; people++) for (let a = 0; a <= people; a++) for (let b = 0; a + b <= people; b++) for (let going = 0; going <= people; going++) {
      const gone = withTrades(going, people, [a, b]);
      expect(gone.reduce((x, y) => x + y, 0)).toBe(going);
      expect(gone[0]!).toBeLessThanOrEqual(a);
      expect(gone[1]!).toBeLessThanOrEqual(b);
      expect(gone[2]!).toBeLessThanOrEqual(people - a - b);
    }
  });
});

describe('whole numbers', () => {
  it('keep their two words at every edge, below nought too', () => {
    for (const k of [0, 1, 999, 8_000_000, 9_007_198, -1, -8_000_000]) for (const d of [-1, 0, 1]) {
      const x = k * BASE + d;
      expect(upper(x) * BASE + lower(x)).toBe(x);
      expect(lower(x)).toBeGreaterThanOrEqual(0);
      expect(lower(x)).toBeLessThan(BASE);
    }
  });
  it('are scaled one factor at a time, exactly', () => {
    // Three factors in one product are nine below the truth here (review, finding 3).
    expect(scale(1_999_999_999, 999)).toBe(1_997_999_999);
    expect(scale(scale(scale(1_999_999_999, 999), 999), 999)).toBe(Number(1_999_999_999n * 999n / 1000n * 999n / 1000n * 999n / 1000n));
    expect(() => scale(2e13, 1000)).toThrow(Stop);
    expect(() => scale(-1, 1000)).toThrow(Stop);
    expect(() => scale(1, 2 ** 21)).toThrow(Stop);
  });
  it('stop instead of wrapping', () => {
    expect(() => sum([Number.MAX_SAFE_INTEGER, 1], 'test')).toThrow(/test/);
    expect(() => checked(1.5, 0, 9, 'half')).toThrow(/half/);
    expect(Object.is(checked(-0, 0, 9, 'nought'), 0)).toBe(true);
  });
  it('split to the last one, largest remainder first', () => {
    expect(split(10, [1, 1, 1])).toEqual([4, 3, 3]);
    expect(split(5, [0, 3, 7])).toEqual([0, 2, 3]);
    expect(split(5, [0, 0])).toEqual([0, 0]);
    expect(split(2e8 - 1, [2e8 - 1, 2e8]).reduce((a, b) => a + b)).toBe(2e8 - 1);
  });
});
