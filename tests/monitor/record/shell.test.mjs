// The files the desktop writes: piece by piece at their place, under names of our own, and only for so many games.
import { existsSync, mkdtempSync, readdirSync, readFileSync, rmSync, utimesSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';
import { prune, writePiece } from '../../../desktop/recordings.mjs';

const home = mkdtempSync(join(tmpdir(), 'higher-phase-recordings-'));
afterAll(() => rmSync(home, { recursive: true, force: true }));
const game = 'a'.repeat(16);
const id = 'b'.repeat(16);

test('a piece twice does no harm, and one out of order, out of form or with a path for a name is not written', () => {
  const own = { game, number: 0, id };
  expect(writePiece(home, { ...own, at: 0, text: 'one\n' })).toBe(true);
  expect(writePiece(home, { ...own, at: 4, text: 'two\n' })).toBe(true);
  expect(writePiece(home, { ...own, at: 4, text: 'two\n' })).toBe(true);
  expect(readFileSync(join(home, game, `own-${id}.ndjson`), 'utf8')).toBe('one\ntwo\n');
  expect(writePiece(home, { ...own, at: 99, text: 'x' })).toBe(false);
  for (const wrong of [{ game: '../../x' }, { id: '../x' }, { number: '../x' }, { at: 2 ** 24, text: 'x' }, { text: '\u00e9' }]) expect(writePiece(home, { ...own, at: 0, text: 'x', ...wrong })).toBe(false);
  expect(writePiece(home, { game, number: 3, id, at: 0, text: 'sent\n' })).toBe(true);
  expect(readdirSync(join(home, game)).sort()).toEqual([`own-${id}.ndjson`, 'player-3.ndjson']);
});

test('the oldest games go', () => {
  for (let i = 0; i < 5; i++) {
    const g = `${i}`.repeat(16);
    writePiece(home, { game: g, number: 0, id, at: 0, text: 'x' });
    utimesSync(join(home, g, `own-${id}.ndjson`), 1000 + i, 1000 + i);
  }
  prune(home, 3);
  expect(existsSync(join(home, game))).toBe(true);
  expect(readdirSync(home).sort()).toEqual(['3'.repeat(16), '4'.repeat(16), game]);
});
