import { describe, expect, test } from 'vitest';
import { finish } from '../../src/audio/dsp';
import { PIECES } from '../../src/audio/sketches';
import { integrated, master } from '../../src/audio/sketches/loudness';
import { choose, SAMPLES } from '../../src/audio/sketches/sources';
import { OPENED, TAIL, THEME, tune, under } from '../../src/audio/sketches/theme';
import { choir, pipe } from '../../src/audio/sketches/voices';
import { midiOf, read, Score } from '../../src/audio/sketches/write';

/** The files that are really there. Nothing is loaded. */
const FILES = Object.keys(import.meta.glob('../../src/audio/sketches/samples/*.ogg', { query: '?url' })).map((f) => f.split('/').at(-1)!).sort();
const DRUMS = ['skinLow', 'skinHigh', 'skinDry', 'wood'].map((d) => `model:${d}`);

test('notes are read as written, and a bar line in the wrong place is refused', () => {
  expect(read('D4:1.5 G4>A4:.5 -:2 | D3+A3:4')).toEqual([
    { at: 0, len: 1.5, midi: [62], from: null }, { at: 1.5, len: 0.5, midi: [69], from: 67 }, { at: 4, len: 4, midi: [50, 57], from: null },
  ]);
  for (const bad of ['H4:1', 'D4:0', 'D4:3 | D4:1', 'D4:x']) expect(() => read(bad)).toThrow();
});

test('a tempo that moves keeps time running forward, and a jump is a jump', () => {
  const s = new Score({}, 8, [[0, 60], [2, 60], [2, 120]]);
  expect(s.time(8)).toBeCloseTo(8, 5);
  expect(s.time(16)).toBeCloseTo(12, 5);
});

test('the tune reaches higher each time and keeps its missing note back', () => {
  const notes = read(tune(THEME)).flatMap((t) => t.midi);
  expect(new Set(notes.map((m) => m % 12))).toEqual(new Set([0, 2, 4, 7, 9]));
  const reach = (bar: string): number => Math.max(...read(bar).flatMap((t) => t.midi));
  const reaches = [THEME[0], THEME[2], THEME[4], OPENED[0]].map(reach);
  expect(reaches).toEqual(['A4', 'C5', 'D5', 'F#5'].map(midiOf));
  expect(read(tune(TAIL)).at(-1)!.midi).toEqual([midiOf('F#4')]);
  expect(read(under(tune(THEME))).every((t) => [0, 2, 4, 7, 9].includes(t.midi[0]! % 12))).toBe(true);
});

test('three directions, each with the same two pieces', () => {
  expect(PIECES.map((p) => p.id).sort()).toEqual(['a-round', 'a-theme', 'b-round', 'b-theme', 'c-round', 'c-theme']);
});

describe.each(PIECES.map((p) => [p.id, p] as const))('%s', (_, p) => {
  const pitched = p.hits.filter((h) => !DRUMS.includes(p.voices[h.voice]!.source) && choose(p.voices[h.voice]!.source, h.midi, 0).base !== null);

  test('lasts 60 to 90 seconds, and nothing is cut off at the end', () => {
    expect(p.seconds).toBeGreaterThanOrEqual(60);
    expect(p.seconds).toBeLessThanOrEqual(90);
    for (const h of p.hits) {
      expect(h.at).toBeGreaterThanOrEqual(0);
      expect(h.at + h.len).toBeLessThan(p.seconds);
    }
  });

  test('the missing note is not heard before its time', () => {
    const early = pitched.filter((h) => p.opens === null || h.at < p.opens - 0.1).map((h) => h.midi % 12);
    expect([...new Set(early)].sort((a, b) => a - b)).toEqual([0, 2, 4, 7, 9]);
    if (p.opens !== null) expect(pitched.some((h) => h.midi % 12 === 6 && Math.abs(h.at - p.opens!) < 0.1)).toBe(true);
  });

  test('every note has a sound near enough to it and long enough for it', () => {
    for (const h of pitched) {
      const c = choose(p.voices[h.voice]!.source, h.midi, 0);
      expect(Math.abs(h.midi - c.base!), `${h.voice} ${h.midi}`).toBeLessThan(4.2);
      if (c.held && c.seconds !== null) expect(h.len, `${h.voice} ${h.midi}`).toBeLessThan(c.seconds);
    }
  });
});

test('the recordings listed are the recordings there are, and each is used', () => {
  const listed = Object.values(SAMPLES).flat().map((s) => s.file).sort();
  expect(FILES).toEqual(listed);
  const used = new Set<string>();
  for (const p of PIECES) {
    const turns = new Map<string, number>();
    for (const h of p.hits) {
      const turn = turns.get(h.voice) ?? 0;
      turns.set(h.voice, turn + 1);
      const { need } = choose(p.voices[h.voice]!.source, h.midi, turn);
      if ('file' in need) used.add(need.file);
    }
  }
  expect([...used].sort()).toEqual(listed);
});

test('the choir and the pipe are loops without a seam, at an even loudness', () => {
  for (const sound of [finish(choir('men', 'A', 51)), finish(pipe(66))]) {
    const { left } = sound;
    expect(sound.loop).toBe(true);
    let jump = 0;
    let power = 0;
    for (let i = 1; i < left.length; i++) {
      jump = Math.max(jump, Math.abs(left[i]! - left[i - 1]!));
      power += left[i]! ** 2;
    }
    expect(Math.abs(left[0]! - left[left.length - 1]!)).toBeLessThanOrEqual(jump * 1.1);
    expect(Math.sqrt(power / left.length)).toBeGreaterThan(0.06);
    expect(Math.sqrt(power / left.length)).toBeLessThan(0.2);
  }
});

test('a finished piece has the loudness asked for and no peak over the ceiling', () => {
  const rate = 44100;
  // A tone of 1 kHz at full scale in both channels is 0 LUFS, by the standard.
  const tone = Float32Array.from({ length: rate * 3 }, (_, i) => Math.sin((2 * Math.PI * 1000 * i) / rate));
  expect(integrated(tone, tone, rate)).toBeCloseTo(0, 0);
  const left = tone.map((v, i) => v * (i % rate < 300 ? 0.9 : 0.05));
  const right = left.slice();
  master(left, right, rate, -14);
  for (const v of left) expect(Math.abs(v)).toBeLessThanOrEqual(0.8401);
});
