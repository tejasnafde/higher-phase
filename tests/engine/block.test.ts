import { describe, expect, it } from 'vitest';
import { add, at, attempt, col, cols, copyOf, freeRow, inUse, newBlock, put, SPANS, takeRow } from '../../src/engine/block';
import { fieldsOf, TABLES, WORDS } from '../../src/engine/layout';
import { Stop } from '../../src/engine/whole';

describe('the block', () => {
  it('gives every field its own cells, and no cell twice', () => {
    const owner = new Uint8Array(WORDS);
    for (const t of TABLES) for (const f of fieldsOf(t)) for (const c of cols(t[0], f.name)) for (const from of c.high < 0 ? [c.low] : [c.low, c.high]) for (let i = from; i < from + c.rows; i++) owner[i]!++;
    expect(owner.every((n) => n === 1)).toBe(true);
    expect(SPANS.at(-1)!.from + SPANS.at(-1)!.cells).toBe(WORDS);
  });
  it('holds the most and the least of each field at its first and its last row, and nothing beyond', () => {
    const block = newBlock();
    for (const t of TABLES) for (const f of fieldsOf(t)) for (const c of cols(t[0], f.name)) for (const row of [0, c.rows - 1]) for (const v of [c.most, c.least]) {
      put(block, c, row, v);
      expect(at(block, c, row)).toBe(v);
    }
    const c = col('stock', 'in the yard');
    for (const bad of [c.most + 1, -1, 0.5, NaN]) expect(() => put(block, c, 0, bad), String(bad)).toThrow(/stock, in the yard, row 0/);
  });
  it('writes nowhere outside a row', () => {
    const block = newBlock(), c = col('rig', 'practice at taking down and putting up');
    for (const row of [-1, c.rows, 1.5, NaN]) expect(() => put(block, c, row, 1)).toThrow(Stop);
    expect(block.cells.every((x) => x === 0)).toBe(true);
  });
  it('does all of an attempt or nothing, and one inside another', () => {
    const block = newBlock(), c = col('stock', 'in the yard');
    put(block, c, 3, 5e9);
    const before = copyOf(block);
    expect(attempt(block, () => { add(block, c, 3, 7); expect(attempt(block, () => null)).toBeNull(); add(block, c, 4, 7); return 'no train'; })).toBe('no train');
    expect(block.cells).toEqual(before.cells);
    attempt(block, () => { add(block, c, 3, 1); attempt(block, () => { add(block, c, 3, 100); return 'no'; }); return null; });
    expect(at(block, c, 3)).toBe(5e9 + 1);
    expect(block.undo).toBeNull();
  });
  it('refuses an act when a list is full, and finds a row that was given back', () => {
    const block = newBlock(), state = inUse('mandate');
    for (let i = 0; i < state.rows; i++) { const row = takeRow(block, 'mandate'); expect(row).toBe(i); put(block, state, row, 1); }
    expect(takeRow(block, 'mandate')).toBe(-1);
    put(block, col('mandate', 'task'), 200, 9);
    freeRow(block, 'mandate', 300);
    freeRow(block, 'mandate', 200);
    expect(at(block, col('mandate', 'task'), 200)).toBe(0);
    expect(takeRow(block, 'mandate')).toBe(200);
  });
  it('has a fixed place for every fact, so that none needs a row', () => {
    for (const name of ['unserved', 'loss', 'meeting', 'lot', 'door', 'strike']) expect(SPANS.find((s) => s.table === name)!.rows % 315, name).toBe(0);
  });
});
