import { describe, expect, it } from 'vitest';
import { copyOf, newBlock } from '../../src/engine/block';
import { fullHash, Hasher } from '../../src/engine/hash';
import { PLAY, TABLES, cellsOf } from '../../src/engine/layout';

it('T18: one cell changed in each table that acts and ticks can write: the hash by parts is the whole hash', () => {
  const block = newBlock();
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

describe('the hash', () => {
  it('sees a change in any table once the whole is worked again', () => {
    const block = newBlock(), parts = new Hasher(), before = parts.hash(block);
    let from = 0;
    for (const t of TABLES) {
      block.cells[from]! ^= 1;
      parts.closed();
      expect(parts.hash(block), t[0]).not.toBe(before);
      block.cells[from]! ^= 1;
      from += cellsOf(t);
    }
  });
  it('is not fooled by two changes of the same high bit, or by two cells that change places', () => {
    const block = newBlock(), none = fullHash(block), seen = new Set([none]);
    for (let i = 1; i < 60; i++) {
      block.cells[0] = 1 << 30; block.cells[i] = 1 << 30;
      seen.add(fullHash(block));
      block.cells[0] = 0; block.cells[i] = 0;
    }
    expect(seen.size).toBe(60);
  });
});
