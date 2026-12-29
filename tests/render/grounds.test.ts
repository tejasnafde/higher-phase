import { describe, expect, it } from 'vitest';
import { generateGround, keyOf, madeFrom, NOWHERE, PROFILES } from '../../src/ground';
import { lie } from '../../src/render/land';
import { madeOf, trackOf } from '../../src/render/grounds/made/known';
import { carriedOn } from '../../src/render/grounds/made/line';
import { CORNER, colour, drape, Ink } from '../../src/render/ink';
import { Network } from '../../src/render/network';
import { grainLine } from '../../src/shared/scenarios/grain-line';

describe('grounds of different sizes', () => {
  it('lays a small picture into the corner of a large sheet and carries its edge on', () => {
    const small = { w: 2, d: 2, data: new Uint8Array([1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3, 4, 4, 4, 4]) };
    const sheet = new Uint8Array(4 * 3 * 4);
    lie(small, sheet, 4, 3);
    expect(Array.from({ length: 12 }, (_, i) => sheet[i * 4])).toEqual([1, 2, 2, 2, 3, 4, 4, 4, 3, 4, 4, 4]);
    expect(() => lie(small, sheet, 1, 3)).toThrow();
  });
});

describe('a made ground found by its name', () => {
  it('comes out as it was made, also when people build otherwise there', () => {
    for (const p of [PROFILES.andeanMine, { ...PROFILES.riceDelta, homes: 'southEastAsia' as const }]) {
      const made = generateGround(p, 3, { ...NOWHERE, at: { x: 1200, y: -700 } });
      const again = madeOf(made.ground);
      expect(again?.ground).toEqual(made.ground);
      expect(again?.survey).toEqual(made.survey);
      expect(again?.profile.homes).toBe(p.homes);
      expect(madeFrom(keyOf(p, 3))?.profile).toEqual(p);
    }
    expect(madeFrom('plain')).toBeNull();
    expect(madeFrom('plain.3')).toBeNull();
  });
  it('has a line that meets the stretches of its map without a break', () => {
    for (const p of Object.values(PROFILES).filter((k) => k.rail)) {
      const made = generateGround(p, 3);
      const map = { ...grainLine.map!, grounds: [made.ground], stretches: made.stretches };
      const net = new Network(map);
      const track = carriedOn(trackOf(made), net.lines, 0, 0, 3000);
      const gaps = track.slice(1).map((q, i) => Math.hypot(q[0] - track[i]![0], q[1] - track[i]![1]));
      expect(Math.max(...gaps), p.key).toBeLessThan(75);
      expect(net.yardOf(made.ground), p.key).toBeDefined();
    }
  });
});

describe('what is printed on hills', () => {
  it('goes over them, in pieces no longer than a stride', () => {
    const high = (x: number, z: number): number => 0.1 * x + 0.05 * z;
    const ink = new Ink().line([{ x: 0, z: 0 }, { x: 900, z: 0 }], 4, 2, colour('#ffffff'));
    ink.fill({ x0: 0, z0: 0, x1: 300, z1: 200 }, colour('#ff0000'), 'hatch');
    const flat = ink.data.filter((_, i) => i % CORNER === 1);
    drape(ink, high, () => true);
    expect(ink.corners).toBeGreaterThan(flat.length * 4);
    let area = 0;
    for (let i = 0; i < ink.index.length; i += 3) {
      const [a, b, c] = [0, 1, 2].map((k) => { const at = (ink.index[i + k] as number) * CORNER; return { x: ink.data[at]!, y: ink.data[at + 1]!, z: ink.data[at + 2]! }; }) as [{ x: number; y: number; z: number }, { x: number; y: number; z: number }, { x: number; y: number; z: number }];
      for (const [p, q] of [[a, b], [b, c], [c, a]] as const) expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeLessThanOrEqual(40);
      for (const p of [a, b, c]) expect(p.y - high(p.x, p.z)).toBeGreaterThan(0.3);
      area += Math.abs((b.x - a.x) * (c.z - a.z) - (b.z - a.z) * (c.x - a.x)) / 2;
    }
    expect(area).toBeCloseTo(300 * 200, 3);
  });
});
