import { describe, expect, it } from 'vitest';
import source from '../../src/engine/data.ts?raw';
import windowSource from '../../src/engine/window.ts?raw';
import { CROP_LIST, KINDS, OTHER, SOURCES } from '../../src/engine/data';
import { SIZE } from '../../src/engine/layout';
import { KEYS } from '../../src/engine/life';
import { grainForMumbai } from '../../src/engine/window';
import { LAND_KINDS } from '../../src/engine/ground';
import { isInside, kindAt, PLACES, slopeAt } from '../../src/ground/real';
import { SHEETS } from './sheets';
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
  it('the window has the people, the quarters and the size of the real ground, and every quarter stands on a cell that can be built on', () => {
    const world = buildWorld(grainForMumbai());
    expect(world.regions.map((r) => r.people)).toEqual([2_319_000, 5_512_000, 18_270_000, 1_108_000]);
    PLACES.forEach((id, r) => {
      const real = SHEETS[id], p = world.life!.places[r]!;
      expect([p.wide, p.deep]).toEqual([real.cols, real.rows]);
      expect(p.quarters.map((q) => [q.name, q.east, q.north, q.people])).toEqual(real.quarters.map((q) => [q.name, Math.floor(q.x / 16), real.rows - 1 - Math.floor(q.y / 16), q.people]));
      const ground = buildWorld(grainForMumbai(undefined, 'player', SHEETS)).life!.places[r]!.ground!;
      for (const q of p.quarters) expect(LAND_KINDS[ground.land[q.north * ground.wide + q.east]!], q.name).toBe('built');
      // The same cell, asked both ways.
      for (let i = 0; i < 400; i++) {
        const x = (i * 37) % real.cols, y = (i * 53) % real.rows, kind = ground.land[(real.rows - 1 - y) * real.cols + x]!;
        if (!isInside(real, x, y)) expect(kind).toBe(0);
        else if (LAND_KINDS[kind] === 'slope') expect(slopeAt(real, x, y)).toBe(3);
        else expect(kind).toBe([1, 2, 5, 8, 3, 9][kindAt(real, x, y)]);
      }
    });
  });
});
