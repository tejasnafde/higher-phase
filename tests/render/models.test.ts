import { describe, expect, it } from 'vitest';
import { grainLineMap } from '../../src/shared/scenarios/grain-line-map';
import type { GroundDef } from '../../src/shared/works';
import { layPlain } from '../../src/render/plain/layout';
import { HOUSES, modelOf } from '../../src/render/registry';
import { LAYERS } from '../../src/render/surfaces';

const plan = layPlain(grainLineMap.grounds[0] as GroundDef);

describe('models', () => {
  it('are whole: every key that the plain uses makes sound geometry', () => {
    for (const key of plan.stands.keys()) {
      const model = modelOf(key);
      let last = 0;
      for (const { geometry, until } of model.lods) {
        expect(until, key).toBeGreaterThan(last);
        last = until;
        const { position, tone } = geometry.attributes;
        if (!position || !tone || !geometry.index) throw new Error(key);
        expect(Array.from(position.array).every(Number.isFinite), key).toBe(true);
        expect(Math.max(...Array.from(geometry.index.array)), key).toBeLessThan(position.count);
        for (let i = 3; i < tone.array.length; i += 4) expect(tone.array[i] as number, key).toBeLessThan(LAYERS);
      }
    }
  });
  it('get simpler with distance', () => {
    for (const key of plan.stands.keys()) {
      const counts = modelOf(key).lods.map((l) => l.geometry.index?.count ?? 0);
      expect([...counts].sort((a, b) => b - a), key).toEqual(counts);
    }
  });
  it('keep houses inside their lots, eaves aside', () => {
    for (const [name, h] of Object.entries(HOUSES)) {
      const g = modelOf(`house.${name as keyof typeof HOUSES}`).lods[0]?.geometry;
      g?.computeBoundingBox();
      expect((g?.boundingBox?.max.x ?? 99) - h.w / 2, name).toBeLessThan(0.6);
      expect((g?.boundingBox?.max.z ?? 99) - h.d / 2, name).toBeLessThan(1.8);
    }
  });
});

describe('the plain', () => {
  it('is the same for every player', () => {
    const again = layPlain(grainLineMap.grounds[0] as GroundDef);
    expect([...again.stands]).toEqual([...plan.stands]);
    expect(again.map.data).toEqual(plan.map.data);
  });
  it('ties what dresses open ground to the cell it stands on, so that it can make way', () => {
    const g = grainLineMap.grounds[0] as GroundDef;
    let tied = 0;
    for (const [key, list] of plan.stands) {
      for (const s of list) {
        if (s.cell === undefined) continue;
        tied += 1;
        const cx = s.cell % 1000;
        const cy = Math.floor(s.cell / 1000);
        // Sorted out by its middle; a piece may reach a few metres over.
        expect(Math.abs(s.x - g.at.x - (cx + 0.5) * 100), key).toBeLessThan(60);
        expect(Math.abs(s.z + g.at.y - (cy + 0.5) * 100), key).toBeLessThan(60);
      }
    }
    expect(tied).toBeGreaterThan(2000);
  });
});
