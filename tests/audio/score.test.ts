import { describe, expect, test } from 'vitest';
import { needsOf } from '../../src/audio/player';
import { SCENES } from '../../src/audio/score';
import type { Mood, Scene, Section } from '../../src/audio/score/scene';
import { REFRAIN } from '../../src/audio/score/refrain';
import { OPENED, TAIL, THEME, tune, under } from '../../src/audio/score/theme';
import { BEATS, midiOf, read, Score, tihai, type Hit } from '../../src/audio/score/write';
import { choose, keyOf, SAMPLES } from '../../src/audio/sources';

/** The files that are really there. Nothing is loaded. */
const FILES = Object.keys(import.meta.glob('../../src/audio/samples/*.ogg', { query: '?url' })).map((f) => f.split('/').at(-1)!).sort();
const DRUMS = ['skinLow', 'skinHigh', 'skinDry', 'wood', 'plate'].map((d) => `model:${d}`);
const MOODS: readonly Mood[] = ['plain', 'open', 'hard', 'win'];
const pitched = (scene: Scene, hits: readonly Hit[]): Hit[] =>
  hits.filter((h) => !DRUMS.includes(scene.voices[h.voice]!.source) && choose(scene.voices[h.voice]!.source, h.midi, 0).base !== null);
const classes = (scene: Scene, mood: Mood, count = scene.form): Set<number> =>
  new Set(Array.from({ length: count }, (_, n) => pitched(scene, scene.write(n, mood).hits).map((h) => h.midi % 12)).flat());
const ROUNDS = SCENES.filter((s) => s.id.endsWith(':round'));
const PLANS = SCENES.filter((s) => s.id.endsWith(':plan'));
const seconds = (s: Section): number => s.time(s.bars * BEATS);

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

test('an announcement lands its last stroke on the next first beat', () => {
  for (const units of [12, 14, 16, 20]) {
    const t = tihai(units);
    expect(t.starts[2] + t.length - 1).toBe(units);
    expect(t.starts[1]).toBeGreaterThanOrEqual(t.length);
  }
});

test('the tune reaches higher each time and keeps its missing note back', () => {
  const notes = read(tune(THEME)).flatMap((t) => t.midi);
  expect(new Set(notes.map((m) => m % 12))).toEqual(new Set([0, 2, 4, 7, 9]));
  const reach = (bar: string): number => Math.max(...read(bar).flatMap((t) => t.midi));
  expect([THEME[0], THEME[2], THEME[4], OPENED[0]].map(reach)).toEqual(['A4', 'C5', 'D5', 'F#5'].map(midiOf));
  expect(read(tune(TAIL)).at(-1)!.midi).toEqual([midiOf('F#4')]);
  expect(read(under(tune(THEME))).every((t) => [0, 2, 4, 7, 9].includes(t.midi[0]! % 12))).toBe(true);
});

test('the refrain begins as De Geyter wrote it: mi re do, sol mi la fa', () => {
  expect(read([REFRAIN[0], REFRAIN[1]].join(' | ')).slice(0, 7).map((t) => t.midi[0]! - midiOf('D3'))).toEqual([16, 14, 12, 7, 4, 9, 5]);
});

test('The Internationale is sung once, at an ending that is won, and nowhere else', () => {
  // Its second bar and a half: do sol mi, la fa.
  const opening = ['D4', 'A3', 'F#3', 'B3', 'G3'].map((n) => midiOf(n) % 12).join();
  const sung = (scene: Scene, mood: Mood, sections: number): number => {
    const lines = new Map<string, number[]>();
    for (let n = 0; n < sections; n++) for (const h of pitched(scene, scene.write(n, mood).hits)) lines.set(h.voice, [...(lines.get(h.voice) ?? []), h.midi % 12]);
    // The line comes twice in one refrain.
    return Math.max(0, ...[...lines.values()].map((l) => l.join().split(opening).length - 1));
  };
  for (const s of SCENES) for (const mood of MOODS) expect(sung(s, mood, 60), `${s.id} ${mood}`).toBe(s.id === 'won' ? 2 : 0);
});

describe.each(SCENES.map((s) => [s.id, s] as const))('%s', (_, scene) => {
  test('every part is written, every note lies inside its section and has a sound near and long enough', () => {
    const heard = new Set<string>();
    for (const mood of MOODS) {
      for (let n = 0; n < scene.form; n++) {
        const section = scene.write(n, mood);
        for (const h of section.hits) {
          heard.add(scene.voices[h.voice]!.part);
          expect(h.at).toBeGreaterThanOrEqual(0);
          expect(h.beat).toBeLessThan(section.bars * BEATS);
        }
        for (const h of pitched(scene, section.hits)) {
          const c = choose(scene.voices[h.voice]!.source, h.midi, 0);
          expect(Math.abs(h.midi - c.base!), `${h.voice} ${h.midi}`).toBeLessThan(4.2);
          if (c.held && c.seconds !== null) expect(h.len, `${h.voice} ${h.midi}`).toBeLessThan(c.seconds);
        }
      }
    }
    expect([...heard].sort()).toEqual(scene.parts.map((p) => p.id).sort());
  });

  test('the same section is the same music', () => {
    expect(scene.write(3, 'plain').hits).toEqual(scene.write(3, 'plain').hits);
  });

  test('however long it plays, it needs no sound that was not asked for', () => {
    const known = new Set([...needsOf(scene).values()].flat().map(keyOf));
    const missing = new Set<string>();
    for (let n = 0; n < 200; n++) {
      for (const mood of MOODS) {
        const turns = new Map<string, number>();
        for (const h of scene.write(n, mood).hits) {
          const turn = turns.get(h.voice) ?? 0;
          turns.set(h.voice, turn + 1);
          const key = keyOf(choose(scene.voices[h.voice]!.source, h.midi, n + turn).need);
          if (!known.has(key)) missing.add(key);
        }
      }
    }
    expect([...missing]).toEqual([]);
  });
});

test('the missing note is heard only where it has been won, and at an ending that is won', () => {
  const FIVE = [0, 2, 4, 7, 9];
  for (const s of SCENES) {
    const has = (mood: Mood): boolean => classes(s, mood).has(6);
    if (s.id === 'won') expect(has('plain'), s.id).toBe(true);
    else for (const mood of ['plain', 'hard'] as const) expect([...classes(s, mood)].every((c) => FIVE.includes(c)), `${s.id} ${mood}`).toBe(true);
    if (ROUNDS.includes(s) || PLANS.includes(s)) expect([has('open'), has('win')], s.id).toEqual([true, true]);
  }
});

describe.each(ROUNDS.map((s) => [s.id, s] as const))('%s', (_, scene) => {
  const lasting = scene.parts.filter((p) => p.cause !== 'win' && p.cause !== 'fill').map((p) => p.id);
  test.each([['first years', 3], ['middle', 7], ['everything', 12]])('%s: no eight bars come back within two minutes', (_name, count) => {
    const on = new Set(lasting.slice(0, count));
    for (const mood of ['plain', 'open', 'hard'] as const) {
      const seen = new Map<string, number>();
      let at = 0;
      let last = '';
      for (let n = 0; n < 48; n++) {
        const s = scene.write(n, mood);
        const now = s.hits.filter((h) => on.has(scene.voices[h.voice]!.part)).map((h) => `${h.voice}${h.beat.toFixed(2)}:${h.midi}`).join();
        const eight = `${last}|${now}`;
        if (n > 0 && seen.has(eight)) expect(at - seen.get(eight)!, `${mood}, section ${n}`).toBeGreaterThan(120);
        seen.set(eight, at);
        last = now;
        at += seconds(s);
      }
    }
  });

  test('the form lasts longer than a round', () => {
    expect(Array.from({ length: scene.form }, (_x, n) => seconds(scene.write(n, 'plain'))).reduce((a, b) => a + b)).toBeGreaterThan(125);
  });
});

test.each(PLANS.map((s) => [s.id, s] as const))('%s has real silences, and nothing that beats time', (_, scene) => {
  const ground = new Set(['ask', 'floor']);
  const busy: [number, number][] = [];
  let at = 0;
  for (let n = 0; n < scene.form; n++) {
    const s = scene.write(n, 'plain');
    for (const h of s.hits) if (ground.has(scene.voices[h.voice]!.part)) busy.push([at + h.at, at + h.at + h.len]);
    at += seconds(s);
  }
  busy.sort((a, b) => a[0] - b[0]);
  let [silent, longest, end] = [0, 0, 0];
  for (const [from, to] of [...busy, [at, at] as [number, number]]) {
    silent += Math.max(0, from - end);
    longest = Math.max(longest, from - end);
    end = Math.max(end, to);
  }
  expect(silent / at).toBeGreaterThan(0.45);
  expect(longest).toBeGreaterThan(12);
});

test('the recordings listed are the recordings there are, and each is used', () => {
  const listed = Object.values(SAMPLES).flat().map((s) => s.file).sort();
  expect(FILES).toEqual(listed);
  const used = new Set(SCENES.flatMap((s) => [...needsOf(s).values()].flat()).flatMap((n) => ('file' in n ? [n.file] : [])));
  expect(listed.filter((f) => !used.has(f))).toEqual([]);
});
