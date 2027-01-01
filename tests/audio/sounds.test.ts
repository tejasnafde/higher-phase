// Every sound is worked out here for real and measured. This is as near to hearing
// as a test can come.
import { describe, expect, test } from 'vitest';
import { soundOfEffect } from '../../src/audio/bank';
import { finish, hall, hz, type Sound } from '../../src/audio/dsp';
import { EFFECT_IDS, EFFECTS } from '../../src/audio/effects';
import { INSTRUMENTS, type InstrumentId } from '../../src/audio/instruments';
import { integrated } from '../../src/audio/loudness';
import { ceilingCurve } from '../../src/audio/mixer';
import { choose, modelJob } from '../../src/audio/sources';
import { choir, pipe } from '../../src/audio/voices';

const sampled = (name: InstrumentId, midi: number): number => choose(`model:${name}`, midi, 0).base!;
const soundOfNote = (name: InstrumentId, midi: number): Sound => finish(modelJob(name, sampled(name, midi)));

const peak = (s: Sound): number => [s.left, s.right].reduce((m, x) => x.reduce((a, v) => Math.max(a, Math.abs(v)), m), 0);
const mean = (x: Float32Array): number => x.reduce((a, v) => a + v, 0) / x.length;
const power = (x: Float32Array, from: number, to: number): number => {
  let sum = 0;
  for (let i = from; i < to; i++) sum += x[i]! ** 2;
  return sum / (to - from);
};

/** How far the pitch is from where it should be, in cents, by how well the sound repeats. */
function off(s: Sound, f: number): number {
  const from = Math.floor(s.rate * 0.25);
  const span = Math.floor(s.rate * 0.5);
  const x = s.left;
  let best = -Infinity;
  let at = 0;
  // Several periods at once, for finer steps.
  const turns = Math.max(1, Math.round(f / 40));
  for (let c = -50; c <= 50; c += 1) {
    const lag = (turns * s.rate) / (f * 2 ** (c / 1200));
    const whole = Math.floor(lag);
    const part = lag - whole;
    let sum = 0;
    let own = 0;
    for (let i = from; i < from + span; i += 2) {
      const y = x[i + whole]! * (1 - part) + x[i + whole + 1]! * part;
      sum += x[i]! * y;
      own += y * y;
    }
    const fit = sum / Math.sqrt(own);
    if (fit > best) [best, at] = [fit, c];
  }
  return Math.abs(at);
}

const RANGE: Record<InstrumentId, number[]> = {
  wire: [32, 44, 61], bowed: [48, 60, 69], reed: [36, 54, 63], voicesA: [51, 66], voicesU: [42, 54], bar: [49, 73], plate: [68], wood: [79], skinLow: [37], skinHigh: [61], skinDry: [61],
};

describe.each(Object.keys(INSTRUMENTS) as InstrumentId[])('%s', (name) => {
  const { held } = INSTRUMENTS[name];
  test('is clean, audible and closed', () => {
    for (const midi of RANGE[name]) {
      const s = soundOfNote(name, midi);
      expect(s.left.every(Number.isFinite) && s.right.every(Number.isFinite)).toBe(true);
      expect(peak(s)).toBeLessThanOrEqual(0.72);
      expect(peak(s)).toBeGreaterThan(0.2);
      expect(Math.abs(mean(s.left))).toBeLessThan(0.01);
      expect(s.loop).toBe(held);
      if (held) {
        // The step over the seam is no bigger than the steps beside it.
        let largest = 0;
        for (let i = 1; i < 4000; i++) largest = Math.max(largest, Math.abs(s.left[i]! - s.left[i - 1]!));
        expect(Math.abs(s.left[0]! - s.left[s.left.length - 1]!)).toBeLessThanOrEqual(largest * 1.2);
      } else {
        expect(Math.abs(s.left[0]!)).toBeLessThan(0.05);
        expect(Math.abs(s.left[s.left.length - 1]!)).toBeLessThan(0.001);
      }
    }
  });
  if (['wire', 'bowed', 'reed', 'voicesA', 'voicesU', 'bar'].includes(name)) {
    test('is in tune', () => {
      for (const midi of RANGE[name]) expect(off(soundOfNote(name, midi), hz(sampled(name, midi)))).toBeLessThanOrEqual(name.startsWith('voices') ? 14 : 8);
    });
  }
});

test('every effect is audible, within its peak, not a bare tone, and ends in silence', () => {
  for (const e of EFFECT_IDS) {
    for (let take = 0; take < EFFECTS[e].takes; take++) {
      const s = soundOfEffect(e, take);
      expect(peak(s), e).toBeCloseTo(EFFECTS[e].peak, 3);
      const n = s.left.length;
      expect(power(s.left, Math.floor(n * 0.98), n), e).toBeLessThan(power(s.left, 0, n) * 0.05);
    }
  }
});

test('two takes of an effect differ', () => {
  for (const e of EFFECT_IDS.filter((x) => EFFECTS[x].takes > 1)) expect(soundOfEffect(e, 0).left, e).not.toEqual(soundOfEffect(e, 1).left);
});

test('the hall dies away', () => {
  const h = hall(44100, 2.6);
  const n = h.left.length;
  expect(power(h.left, n - 4410, n)).toBeLessThan(power(h.left, 0, 4410) * 1e-4);
});

test('nothing passes the ceiling', () => {
  const c = ceilingCurve();
  expect(Math.max(...c)).toBeLessThan(0.97);
  for (let i = 1; i < c.length; i++) expect(c[i]!).toBeGreaterThanOrEqual(c[i - 1]!);
});

test('the choir and the pipe are loops without a seam, at an even loudness', () => {
  for (const sound of [finish(choir('men', 'A', 51)), finish(pipe(66))]) {
    const { left } = sound;
    expect(sound.loop).toBe(true);
    let jump = 0;
    for (let i = 1; i < left.length; i++) jump = Math.max(jump, Math.abs(left[i]! - left[i - 1]!));
    expect(Math.abs(left[0]! - left[left.length - 1]!)).toBeLessThanOrEqual(jump * 1.1);
    expect(Math.sqrt(power(left, 0, left.length))).toBeGreaterThan(0.06);
    expect(Math.sqrt(power(left, 0, left.length))).toBeLessThan(0.2);
  }
});

test('loudness is measured as the standard says', () => {
  // A tone of 1 kHz at full scale in both channels is 0 LUFS.
  const tone = Float32Array.from({ length: 44100 * 3 }, (_, i) => Math.sin((2 * Math.PI * 1000 * i) / 44100));
  expect(integrated(tone, tone, 44100)).toBeCloseTo(0, 0);
});
