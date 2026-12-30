// What turns, turns; what is out of use stands still; and the dam holds its lake.
import { describe, expect, it } from 'vitest';
import type { BufferAttribute } from 'three';
import { generateGround, PROFILES } from '../../src/ground';
import { damValley, LEVEL } from '../../src/render/grounds/made/dam';
import { layAny } from '../../src/render/grounds/made/lay';
import { stirred } from '../../src/render/models/campaign';
import { pieceOf } from '../../src/render/models/pieces';
import { modelOf } from '../../src/render/registry';

describe('a rotor', () => {
  const dress = pieceOf('power.turbine').dress![0]!;
  it('is all of it the limb that turns, about its hub', () => {
    for (const key of ['power.rotor', 'power.wheel'] as const) for (const l of modelOf(key).lods) {
      const bend = l.geometry.getAttribute('bend') as BufferAttribute;
      for (const i of l.geometry.index!.array) expect(bend.array[i * 4 + 1]).toBe(6);
      expect(modelOf(key).turns).toBe(true);
    }
  });
  it('keeps its blades in every form, for the eye and for the shadow', () => {
    for (const l of modelOf('power.rotor').lods) {
      const p = l.geometry.getAttribute('position') as BufferAttribute;
      expect(Math.max(...[...l.geometry.index!.array].map((i) => Math.hypot(p.getX(i), p.getY(i))))).toBeGreaterThan(60);
    }
  });
  it('runs while it is in use, stands when it is not, and no two stand alike', () => {
    expect(stirred(dress, { own: 0.2 }).walk![1]).toBeGreaterThan(0);
    expect(stirred(dress, { own: 0.2, idle: true }).walk![1]).toBe(0);
    expect(stirred(dress, { own: 0.2 }).walk![2]).not.toBe(stirred(dress, { own: 0.3 }).walk![2]);
    expect(pieceOf('power.coalShut').dress!.find((d) => d.key === 'power.wheel')!.walk![1]).toBe(0);
  });
  it('stands on the made grounds well off from every home', () => {
    const { layout } = layAny(generateGround(PROFILES.riverWorks, 5));
    const towers = layout.stands.get('power.turbine')!;
    expect(towers.length).toBeGreaterThan(1);
    expect(layout.stands.get('power.rotor')!.length).toBe(towers.length);
    for (const t of towers) for (const [name, list] of layout.stands) if (name.startsWith('home')) for (const h of list) expect(Math.hypot(h.x - t.x, h.z - t.z)).toBeGreaterThan(300);
  }, 30000);
});

describe('the valley of the dam', () => {
  const v = damValley();
  it('holds the lake on every side but the wall, and lets the river out', () => {
    for (let z = -60; z > -3000; z -= 60) for (const side of [-1, 1]) {
      // From the middle of the lake outward the land has to come up out of it.
      let up = false;
      for (let x = 0; x < 1100 && !up; x += 10) up = v.at(-31 + side * x + (z < -700 ? 0 : 0), z) > LEVEL.lake;
      expect(up, `${side} at ${z}`).toBe(true);
    }
    for (const x of [-150, -60, 20, 100]) { expect(v.at(x, 45)).toBeLessThan(LEVEL.river); expect(v.at(x, -60)).toBeLessThan(LEVEL.lake - 20); }
  });
  it('meets the wall with rock at both ends', () => {
    expect(v.at(144, -24)).toBeGreaterThan(55);
    expect(v.at(-206, -24)).toBeGreaterThan(44);
  });
  it('has its trees on dry land', () => { for (const t of v.trees) expect(t.y).toBeGreaterThan(t.z < 0 ? LEVEL.lake : LEVEL.river); });
});
