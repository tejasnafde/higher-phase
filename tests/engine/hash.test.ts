import { expect, it } from 'vitest';
import { copyOf } from '../../src/engine/block';
import { fullHash, Hasher } from '../../src/engine/hash';
import { PLAY, TABLES, cellsOf } from '../../src/engine/layout';
import { newGame } from '../../src/engine/round';
import { buildWorld } from '../../src/engine/world';

it('T18: one cell changed in each table that acts and ticks can write: the hash by parts is the whole hash', () => {
  const { block } = newGame(buildWorld({ key: 't18', regions: [{ name: 'Town', people: 1 }], stretches: [], seats: [] }), 1);
  const parts = new Hasher();
  let last = parts.hash(block), from = 0;
  expect(last).toBe(fullHash(block));
  for (const t of TABLES) {
    const n = cellsOf(t);
    if (PLAY.includes(t[0])) for (const cell of [from, from + Math.floor(n / 2), from + n - 1]) {
      block.cells[cell]! += 1;
      const now = parts.hash(block);
      expect(now, t[0]).not.toBe(last);
      expect(now, t[0]).toBe(fullHash(block));
      last = now;
    }
    from += n;
  }
  expect(fullHash(copyOf(block))).toBe(last);
});
