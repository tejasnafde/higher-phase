import { describe, expect, it } from 'vitest';
import { generateGround, PROFILES, type GroundProfile } from '../../src/ground';
import { DWELL } from '../../src/render/grounds/made/looks';
import { layAny } from '../../src/render/grounds/made/lay';
import { lotOf } from '../../src/render/lay';
import { modelOf } from '../../src/render/registry';

const laid = new Map<string, ReturnType<typeof layAny>>();
const lay = (p: GroundProfile): ReturnType<typeof layAny> => { const l = laid.get(p.key) ?? layAny(generateGround(p, 3)); laid.set(p.key, l); return l; };

describe('the ways of building', () => {
  it.each(Object.keys(DWELL))('%s has a model for every house, tree, beast and hall', (name) => {
    const d = DWELL[name as keyof typeof DWELL];
    for (const plan of [...d.town, ...d.village, ...d.poor, ...d.garden]) expect(modelOf(lotOf(plan).key).lods.length, plan).toBeGreaterThan(0);
    for (const t of [...(d.trees ?? []), ...d.avenue, ...d.growth.square, ...d.growth.yard, ...d.growth.lot]) expect(modelOf(`tree.${t}`).lods.length, t).toBeGreaterThan(0);
    for (const k of [...d.beasts, ...d.growth.heaps, d.hall]) expect(modelOf(k).lods.length, k).toBeGreaterThan(0);
  });
});

describe.each(Object.values(PROFILES))('the ground of $key', (p) => {
  it('is laid with models that there are', () => {
    const { layout } = lay(p);
    let n = 0;
    for (const [key, list] of layout.stands) { expect(modelOf(key).lods.length, key).toBeGreaterThan(0); n += list.length; }
    expect(n).toBeGreaterThan(1500);
  });
  it('shows the houses of the Punjab in South Asia alone', () => {
    const homes = [...lay(p).layout.stands.keys()].filter((k) => k.startsWith('house.'));
    expect(homes.length > 0).toBe(p.homes === 'southAsia' || p.homes === 'bengal');
  });
});
