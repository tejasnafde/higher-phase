import { describe, expect, it } from 'vitest';
import type { WorldState } from '../../src/shared/state';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { STATES } from '../../src/render/dev/states';
import { BEARS, KIND, meanOf, standing, worksOf, yearOfFields, type Share, type Year } from '../../src/render/season';

const made = (name: string): WorldState => (STATES[name] as () => WorldState)();
const ALL = Array.from({ length: 256 }, (_, i) => i / 255);
/** How many fields in a hundred bear each thing. */
const count = (at: number, share: Share): Record<string, number> => {
  const out: Record<string, number> = {};
  for (const h of ALL) { const { bears } = standing(h, KIND.main, at, share); const k = Object.entries(BEARS).find(([, v]) => v === bears)?.[0] as string; out[k] = (out[k] ?? 0) + 100 / 256; }
  return out;
};
const paddy: Share = { paddy: 1, rows: 0, wheat: 1 };

describe('the year of the fields', () => {
  it('follows the calendar of the scenario', () => {
    expect(count(0, paddy)).toEqual({ ripe: 100 });
    expect(count(0.95, paddy)).toEqual({ stubble: 100 });
    expect(count(1.45, paddy)).toEqual({ paddy: 100 });
    expect(count(2.33, paddy).stubble).toBeGreaterThan(95);
    expect(count(3.1, paddy)).toEqual({ young: 100 });
  });
  it('shows what the council has planted, in its share of the land', () => {
    expect(count(1.45, { paddy: 0, rows: 1, wheat: 1 })).toEqual({ rows: 100 });
    const half = count(1.45, { paddy: 0.5, rows: 0.5, wheat: 1 });
    expect(half.paddy).toBeGreaterThan(38);
    expect(half.rows).toBeGreaterThan(38);
    expect(count(1.45, { paddy: 0, rows: 0, wheat: 1 })).toEqual({ fallow: 100 });
    expect(count(3.1, { ...paddy, wheat: 0.5 }).fallow).toBeGreaterThan(38);
  });
  it('goes field by field: never does much of the land change at once, over the turn of the year as well', () => {
    const step = 0.01;
    for (let at = 0; at < 4; at += step) {
      const now = ALL.map((h) => standing(h, KIND.main, at, paddy).bears);
      const next = ALL.map((h) => standing(h, KIND.main, (at + step) % 4, paddy).bears);
      // Ripe wheat at the turn of the year is the young wheat of the winter, grown; both have one colour then.
      if (at + step >= 4) continue;
      expect(now.filter((b, i) => b !== next[i]).length / 256).toBeLessThan(0.15);
    }
    const [a, b] = [meanOf({ rounds: 0, at: 3.999, ...paddy }), meanOf({ rounds: 0, at: 0, ...paddy })];
    a.forEach((v, i) => expect(Math.abs(v - (b[i] as number))).toBeLessThan(0.06));
  });
  it('does every work after the one before it', () => {
    for (const h of ALL) { const w = worksOf(h); expect([w.cut, w.flood, w.plant, w.reap, w.sow]).toEqual([w.cut, w.flood, w.plant, w.reap, w.sow].sort((p, q) => p - q)); }
  });
  it('is read from the state: the plan while a crop is planted, and what is in the ground after', () => {
    expect(yearOfFields(grainLine, made('opening'))).toMatchObject({ at: 0, wheat: 1 });
    expect(yearOfFields(grainLine, made('paddy'))).toMatchObject({ paddy: 1, rows: 0 });
    expect(yearOfFields(grainLine, made('maize'))).toMatchObject({ paddy: 0, rows: 1 });
    expect(yearOfFields(grainLine, made('half'))).toMatchObject({ paddy: 0.5, rows: 0.5 });
    expect(yearOfFields(grainLine, made('halfSown')).wheat).toBeCloseTo(0.5);
  });
  it('holds what was planted when the plan is changed for the next year', () => {
    const planted: Year = yearOfFields(grainLine, made('paddy'));
    const after = made('maize');
    after.clock.round = 2;
    after.clock.progress = 0;
    expect(yearOfFields(grainLine, after, planted)).toMatchObject({ paddy: 1, rows: 0 });
    expect(yearOfFields(grainLine, after)).toMatchObject({ paddy: 0, rows: 1 });
  });
});
