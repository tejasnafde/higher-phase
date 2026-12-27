import { describe, expect, test } from 'vitest';
import { composeCycle, type Note } from '../../src/audio/compose';
import { phrase, step, tihai } from '../../src/audio/notation';
import type { Movement } from '../../src/audio/palette';
import { paletteFor } from '../../src/audio/palettes';
import { commonSong } from '../../src/audio/palettes/common';

const palette = paletteFor('corridor');
const movements: [string, Movement][] = [['work', palette.work], ['congress', palette.congress], ['song', commonSong]];
const cycle = (movement: Movement, n: number, count = movement.voices.length, announce = false): Note[] =>
  composeCycle({ movement, home: palette.home, cycle: n, voices: movement.voices.slice(0, count).map((v) => v.id), intensity: count / movement.voices.length, announce });
const DRUMS = ['skinLow', 'skinHigh', 'skinDry', 'wood'];

test('notation', () => {
  expect([step('S'), step('P,'), step("R'"), step('N')]).toEqual([0, -5, 14, 11]);
  expect(phrase('m>R:3 -:1 S:4')).toEqual({ units: 8, tones: [{ at: 0, len: 3, step: 2, from: 5 }, { at: 4, len: 4, step: 0, from: null }] });
  for (const bad of ['X:2', 'S', 'S:0', "S,':2"]) expect(() => phrase(bad)).toThrow();
});

test('a tihai lands its last stroke on the next first beat', () => {
  for (const units of [12, 14, 16, 20, 24, 28, 32]) {
    const t = tihai(units);
    expect(t.starts[2] + t.length - 1).toBe(units);
    expect(t.starts[0]).toBeGreaterThanOrEqual(0);
    expect(t.starts[1] - t.starts[0]).toBe(t.starts[2] - t.starts[1]);
    expect(t.starts[1]).toBeGreaterThanOrEqual(t.length);
  }
});

describe.each(movements)('%s', (_, m) => {
  test('every line fills its cycle, and every reference holds', () => {
    expect(m.parts.reduce((a, b) => a + b, 0) * 2).toBe(m.units);
    expect(new Set(m.voices.map((v) => v.id)).size).toBe(m.voices.length);
    for (const c of m.chords) expect(c.reduce((s, x) => s + x.units, 0)).toBe(m.units);
    for (const { part } of m.voices) {
      if (part.kind === 'phrases') {
        for (const p of part.book) expect(p.units).toBe(m.units);
        for (const i of [...part.form, ...(part.open ?? [])]) if (i !== null) expect(part.book[i]).toBeDefined();
      } else if (part.kind === 'strokes') for (const line of [...part.form, ...(part.open ?? [])]) expect(line).toHaveLength(m.units);
      else if (part.kind === 'double') expect(m.voices.some((v) => v.id === part.of)).toBe(true);
    }
  });

  test('every pitch belongs to the scale and to a singable range', () => {
    for (let n = 0; n < 16; n++) {
      for (const note of cycle(m, n).filter((x) => !DRUMS.includes(x.instrument))) {
        expect(m.scale).toContain((((note.midi - palette.home) % 12) + 12) % 12);
        expect(note.midi).toBeGreaterThanOrEqual(30);
        expect(note.midi).toBeLessThanOrEqual(88);
        expect(note.at).toBeLessThan(m.units + 1);
      }
    }
  });

  test('the same cycle is the same music', () => {
    expect(cycle(m, 5)).toEqual(cycle(m, 5));
  });
});

test('the two sevenths never sound against each other', () => {
  for (const count of [6, 8, 12]) {
    for (let n = 0; n < 16; n++) {
      const notes = cycle(palette.work, n, count).filter((x) => ['bowed', 'reed'].includes(x.instrument));
      const seventh = (k: number): Note[] => notes.filter((x) => (x.midi - palette.home + 48) % 12 === k);
      for (const a of seventh(10)) for (const b of seventh(11)) expect(a.at >= b.at + b.len || b.at >= a.at + a.len).toBe(true);
    }
  }
});

test('the opening leaves room, and the full score does not fill every moment of the line', () => {
  const lines = (count: number): number => Array.from({ length: 8 }, (_, n) => cycle(palette.work, n, count).some((x) => x.voice === 'line')).filter(Boolean).length;
  expect(lines(3)).toBe(4);
  expect(lines(12)).toBeLessThan(8);
  const notes = (count: number): number => Array.from({ length: 8 }, (_, n) => cycle(palette.work, n, count).length).reduce((a, b) => a + b);
  expect(notes(12)).toBeGreaterThan(notes(3) * 3);
});

test('a voice is announced by the drums', () => {
  const drums = (announce: boolean): number => cycle(palette.work, 1, 3, announce).filter((x) => x.voice === 'pulse').length;
  expect(drums(true)).toBeGreaterThan(drums(false));
});

test('the common song begins as De Geyter wrote it: mi re do, sol mi la fa', () => {
  const song = [0, 1].flatMap((n) => cycle(commonSong, n)).filter((x) => x.voice === 'song').map((x) => x.midi - palette.home);
  expect(song.slice(0, 7)).toEqual([16, 14, 12, 7, 4, 9, 5]);
});

test('a scenario without a palette of its own borrows the first', () => {
  expect(paletteFor('toString')).toBe(palette);
  expect(paletteFor('elsewhere')).toBe(palette);
});
