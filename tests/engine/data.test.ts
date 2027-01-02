import { describe, expect, it } from 'vitest';
import source from '../../src/engine/data.ts?raw';
import windowSource from '../../src/engine/window.ts?raw';
import { CROP_LIST, KINDS, OTHER, SOURCES } from '../../src/engine/data';
import { SIZE } from '../../src/engine/layout';
import { KEYS } from '../../src/engine/life';
import { grainForMumbai } from '../../src/engine/window';
import { buildWorld } from '../../src/engine/world';

describe('the data file', () => {
  it('gives every number a source or the word invented', () => {
    grainForMumbai();
    expect(Object.keys(SOURCES).length).toBeGreaterThan(150);
    for (const [name, why] of Object.entries(SOURCES)) expect(why, name).toMatch(/brief \d|docs\/|the owner|from memory|invented|as the week|the rest of|an equal share|so that it/);
  });
  it('has no number outside a row with a reason', () => {
    for (const [name, text] of [['data.ts', source], ['window.ts', windowSource]] as const) {
      const bare = text.split('\n').filter((line) => /^(export )?const [A-Z_]+ = [\d_.]+;/.test(line));
      expect(bare.map((line) => line.trim()), name).toEqual(name === 'data.ts' ? ['const T = 1000; // kg in a tonne'] : []);
    }
  });
  it('has the kinds the tables have room for, each whole', () => {
    expect(KINDS).toHaveLength(SIZE.W);
    expect(KEYS).toHaveLength(SIZE.W);
    for (const k of KINDS) { expect(k.site, k.name).toHaveLength(4); expect(k.women, k.name).toBeLessThanOrEqual(1000); expect(k.life, k.name).toBeGreaterThan(0); }
    for (const c of CROP_LIST) expect(c.area, c.name).toBeLessThan(12);
    for (const o of Object.values(OTHER)) for (const n of o.site) expect(Number.isSafeInteger(n)).toBe(true);
  });
  it('the window has the people of brief 29, and every quarter stands on its ground', () => {
    const world = buildWorld(grainForMumbai());
    expect(world.regions.map((r) => r.people)).toEqual([2_310_000, 6_800_000, 16_400_000, 1_100_000]);
    for (const p of world.life!.places) for (const q of p.quarters) { expect(q.east, q.name).toBeLessThan(p.wide); expect(q.north, q.name).toBeLessThan(p.deep); }
  });
});
