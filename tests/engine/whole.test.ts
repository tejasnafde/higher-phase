import { describe, expect, it } from 'vitest';
import { at, col, put } from '../../src/engine/block';
import { withTrades } from '../../src/engine/whole';
import { newGame } from '../../src/engine/round';
import { buildWorld } from '../../src/engine/world';

describe('T13: the cement of 220,000 homes', () => {
  it('stands to the kilogram at the site, in the books and in the ledger', () => {
    const kg = 220_000 * 60 * 165;
    expect(kg).toBe(2_178_000_000);
    const { block } = newGame(buildWorld({ key: 't13', regions: [{ name: 'Town', people: 1 }], stretches: [], seats: [] }), 1);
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
