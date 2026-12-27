import { describe, expect, it } from 'vitest';
import { fx } from '../../src/shared/fixed';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { grainLineMap } from '../../src/shared/scenarios/grain-line-map';
import type { GroundDef } from '../../src/shared/works';
import { layBuilt, partOf, phaseOf, type Built } from '../../src/render/building';
import { berthsOf } from '../../src/render/fleet';
import { consistOf, SORTS, WAGONS } from '../../src/render/consist';
import { STATES } from '../../src/render/dev/states';
import { builtKey, PARTS, type Phase } from '../../src/render/models/built';
import { Network } from '../../src/render/network';
import { modelOf, type ModelKey } from '../../src/render/registry';

const net = new Network(grainLineMap);
const ground = (key: string): GroundDef => grainLineMap.grounds.find((g) => g.key === key) as GroundDef;
const lay = (state: string, key = 'plain'): Built => {
  const s = STATES[state]?.();
  if (!s?.works) throw new Error(state);
  return layBuilt(grainLine, s, s.works, ground(key), net);
};
const many = (b: Built, start: string): number => [...b.layout.stands].filter(([k]) => k.startsWith(start)).reduce((n, [, l]) => n + l.length, 0);

describe('a train', () => {
  const sorts = (c: ReturnType<typeof consistOf>): string[] => [...c.sorts].map((i) => SORTS[i] as string);
  it('has room for what its service carries, and shows what was loaded and what went empty', () => {
    const s = sorts(consistOf(3, 0, [{ good: 'grain', amount: 2.5 }]));
    expect(s.filter((k) => k === 'wagonGrain')).toHaveLength(2.5 * WAGONS);
    expect(s.filter((k) => k === 'wagon')).toHaveLength(0.5 * WAGONS);
    expect(s[0]).toBe('loco');
    expect(s.at(-1)).toBe('brake');
  });
  it('is emptied wagon by wagon, and keeps its length', () => {
    const [full, half, none] = [1, 0.5, 0].map((left) => consistOf(1, 0, [{ good: 'steelwork', amount: 1 }], left)) as [ReturnType<typeof consistOf>, ReturnType<typeof consistOf>, ReturnType<typeof consistOf>];
    expect(sorts(half).filter((k) => k === 'wagonSteel')).toHaveLength(WAGONS / 2);
    expect(sorts(none)).not.toContain('wagonSteel');
    expect(none.length).toBe(full.length);
  });
  it('never shows more than there is room for, and shows the least that was sent', () => {
    expect(sorts(consistOf(1, 0, [{ good: 'grain', amount: 9 }])).filter((k) => k === 'wagonGrain')).toHaveLength(WAGONS);
    expect(sorts(consistOf(1, 0, [{ good: 'grain', amount: 0.01 }]))).toContain('wagonGrain');
  });
  it('has a track to itself where it starts and where it ends', () => {
    const { services } = grainLine;
    for (const g of grainLineMap.grounds) {
      const taken = services.flatMap((s) => { const [a, b] = berthsOf(services, s); return [...(s.from === g.region ? [a] : []), ...(s.to === g.region ? [b] : [])]; });
      expect(new Set(taken).size, g.key).toBe(taken.length);
    }
  });
});

describe('a stage', () => {
  it('is drawn by its key', () => {
    const [ground0, frame, fitting] = ['ground', 'frame', 'fitting'].map((key) => ({ key }));
    const all = [ground0, frame, fitting] as { key: string }[];
    expect(phaseOf(all, 0, 0.9).phase).toBe('ground');
    expect(phaseOf(all, 1, 0.2)).toEqual({ phase: 'frame', part: 0.2 });
    expect(phaseOf(all, 2, 0).phase).toBe('fitting');
  });
  it('goes from the pit to the roof where it is the only one', () => {
    const one = [{ key: 'ground' }];
    expect(phaseOf(one, 0, 0.1).phase).toBe('ground');
    expect(phaseOf(one, 0, 0.7).phase).toBe('frame');
    expect(phaseOf(one, 0, 1).part).toBe(1);
  });
  it('counts rounds of full work', () => {
    expect(partOf({ done: fx(1.5) }, { rounds: 3 })).toBe(0.5);
    expect(partOf({ done: fx(5) }, { rounds: 3 })).toBe(1);
  });
});

describe('a site', () => {
  it('has three people for each shift of its gang', () => expect(many(lay('railheadFrame'), 'person.') - many(lay('railheadStalled'), 'person.')).toBe(30));
  it('has nobody on it while it is stalled', () => {
    const g = ground('plain');
    const { layout } = lay('railheadStalled');
    const inside = [...layout.stands].filter(([k]) => k.startsWith('person.')).flatMap(([, l]) => l).filter((s) => { const [x, y] = [(s.x - g.at.x) / 100, (s.z + g.at.y) / 100]; return x > 12 && x < 16 && y > 11 && y < 13; });
    expect(inside).toHaveLength(0);
    expect(many(lay('railheadStalled'), 'site.barrier')).toBeGreaterThan(0);
  });
  it('takes the ground it stands on, and the siding what it crosses', () => {
    const { covered } = lay('railhead');
    for (const cell of [11012, 12015, 10010, 10017]) expect(covered.has(cell), String(cell)).toBe(true);
    // The lead goes over the platform at both ends and leaves the middle of it.
    expect(covered.has(9014)).toBe(false);
    expect([...covered].filter((c) => Math.floor(c / 1000) === 9).length).toBeGreaterThan(1);
  });
});

describe('the stores', () => {
  it('show what the state has, no more and no less', () => {
    expect(many(lay('quayEmpty', 'harbour'), 'works.steelBay')).toBe(6);
    const quay = (state: string): number => [...lay(state, 'harbour').layout.stands].filter(([k]) => k.startsWith('mandi.stack')).flatMap(([, l]) => l).filter((s) => s.x > -6600 + 2380).length;
    expect(quay('quayEmpty')).toBe(0);
    expect(quay('quayFull')).toBe(6 * 64);
  });
});

describe('what is built', () => {
  const keys: ModelKey[] = grainLineMap.buildingTypes.flatMap((t) => (['ground', 'frame', 'fitting', 'whole'] as Phase[]).flatMap((phase) => Array.from({ length: phase === 'ground' || phase === 'frame' ? PARTS : 1 }, (_, i) => builtKey(t.key, phase, (i + 0.5) / PARTS))));
  it('has a sound model at every step, and stays on its footprint', () => {
    for (const key of new Set(keys)) {
      const type = grainLineMap.buildingTypes.find((t) => t.key === key.split('.')[1]);
      for (const { geometry } of modelOf(key).lods) {
        const { position } = geometry.attributes;
        if (!position || !geometry.index || !type) throw new Error(key);
        expect(position.array.every(Number.isFinite), key).toBe(true);
        geometry.computeBoundingBox();
        const b = geometry.boundingBox;
        // A pit is dug a little wider than its walls. The arm of the railhead reaches over the track to the north.
        const spare = key.split('.')[2] === 'ground' ? 3 : 1;
        expect(b?.max.x ?? 999, key).toBeLessThanOrEqual(type.size.w * 50 + spare);
        expect(b?.max.z ?? 999, key).toBeLessThanOrEqual(type.size.d * 50 + spare);
        expect(-(b?.min.z ?? -999), key).toBeLessThanOrEqual(type.size.d * 50 + (type.key === 'railhead' ? 52 : spare));
      }
    }
  });
  it('looks different at each stage', () => {
    for (const t of grainLineMap.buildingTypes) {
      if (t.key === 'openPlinth') continue;
      const sizes = [builtKey(t.key, 'ground', 0.1), builtKey(t.key, 'frame', 0.5), builtKey(t.key, 'whole')].map((k) => modelOf(k).lods[0]?.geometry.index?.count);
      expect(new Set(sizes).size, t.key).toBe(3);
    }
  });
});
