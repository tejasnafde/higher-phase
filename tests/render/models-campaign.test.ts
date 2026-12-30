import { describe, expect, it } from 'vitest';
import type { BufferGeometry } from 'three';
import { STAGES, JOURNEYS } from '../../src/render/models/moving';
import { pieceOf, PIECE_KEYS } from '../../src/render/models/pieces';
import { POLE_HANGS, strung, turnOfLine } from '../../src/render/models/power';
import { modelOf } from '../../src/render/registry';

const count = (g: BufferGeometry): number => (g.index?.count ?? 0) / 3;
function bounds(g: BufferGeometry): { lo: number[]; hi: number[]; finite: boolean } {
  const p = g.getAttribute('position').array;
  const [lo, hi] = [[Infinity, Infinity, Infinity], [-Infinity, -Infinity, -Infinity]];
  let finite = true;
  for (let i = 0; i < p.length; i += 1) { const v = p[i] as number; const k = i % 3; if (!Number.isFinite(v)) finite = false; lo[k] = Math.min(lo[k] as number, v); hi[k] = Math.max(hi[k] as number, v); }
  return { lo, hi, finite };
}

describe.each(PIECE_KEYS)('the piece %s', (key) => {
  const piece = pieceOf(key);
  const model = modelOf(key);
  const { lods } = model;
  // Its forms go from whole through those that leave small parts out; the cheap one is that which throws the shadow.
  const [near, far] = [lods[0]!.geometry, lods[model.shade!]!.geometry] as [BufferGeometry, BufferGeometry];
  it('is made of finite numbers, stands on the ground and keeps inside its footprint', () => {
    for (const g of [near, far]) {
      const { lo, hi, finite } = bounds(g);
      expect(finite).toBe(true);
      // The foot of a leaning strut may be a hand deep in the earth, and the quay's wall goes down to the bed of the harbour.
      if (piece.afloat) expect(lo[1]).toBeLessThan(0);
      else expect(lo[1], `${key} below`).toBeGreaterThanOrEqual(key === 'heavy.quay' ? -9.01 : -0.3);
      expect(lo[1], `${key} above`).toBeLessThan(0.5);
      expect(hi[1]).toBeGreaterThan(1);
      // A roof may reach half a metre over the line.
      expect(Math.max(-(lo[0] as number), hi[0] as number), `${key} across`).toBeLessThanOrEqual(piece.w / 2 + 0.5);
      expect(Math.max(-(lo[2] as number), hi[2] as number), `${key} deep`).toBeLessThanOrEqual(piece.d / 2 + 0.5);
    }
  });
  it('keeps to its triangles, near and far', () => {
    expect(count(near), `${key} near`).toBeLessThanOrEqual(piece.most ?? 3000);
    expect(count(far), `${key} far`).toBeLessThanOrEqual(Math.max(count(near) * (count(near) > 2500 ? 0.55 : 0.7), 250));
    expect(count(far)).toBeGreaterThan(0);
  });
  it('gets lighter with every form, and over 3,000 triangles are drawn only from near by', () => {
    for (let i = 1; i < lods.length; i += 1) { expect(count(lods[i]!.geometry), `${key} ${i}`).toBeLessThan(count(lods[i - 1]!.geometry)); expect(lods[i]!.until).toBeGreaterThan(lods[i - 1]!.until); }
    for (const l of lods) if (l.until > 900) expect(count(l.geometry), key).toBeLessThanOrEqual(3000);
  });
  it('has lights that sit within it, and people and trees that have a model', () => {
    const { lo, hi, finite } = bounds(modelOf(`lit.${key}`).lods[0]?.geometry as BufferGeometry);
    expect(finite).toBe(true);
    expect(Math.max(-(lo[0] as number), hi[0] as number)).toBeLessThanOrEqual(piece.w / 2 + 1);
    expect(Math.max(-(lo[2] as number), hi[2] as number)).toBeLessThanOrEqual(piece.d / 2 + 1);
    for (const d of piece.dress ?? []) {
      expect(modelOf(d.key as Parameters<typeof modelOf>[0]).lods.length).toBeGreaterThan(0);
      expect(Math.abs(d.x)).toBeLessThanOrEqual(piece.w / 2 + 1);
      expect(Math.abs(d.z)).toBeLessThanOrEqual(piece.d / 2 + 1);
    }
  });
});

describe('a plant on the move', () => {
  it('has something to show at every stage', () => {
    for (const plant of ['hall', 'cement'] as const) for (const stage of STAGES) {
      expect(JOURNEYS[plant][stage].length).toBeGreaterThan(0);
      for (const name of JOURNEYS[plant][stage]) expect(PIECE_KEYS).toContain(`move.${name}`);
    }
  });
  it('has people at work where work is done', () => {
    for (const plant of ['hall', 'cement'] as const) for (const stage of ['down', 'up'] as const) {
      const people = (pieceOf(`move.${JOURNEYS[plant][stage][0] as 'hallDown'}`).dress ?? []).filter((d) => d.key.startsWith('crew.'));
      expect(people.length).toBeGreaterThan(8);
    }
  });
});

describe('a line', () => {
  it('hangs from mast to mast and does not cross itself when one mast faces the other way', () => {
    const [a, b] = [{ x: 0, z: 0 }, { x: 30, z: 40 }];
    const turn = turnOfLine(a, b);
    const same = strung(POLE_HANGS, { ...a, turn }, { ...b, turn });
    const back = strung(POLE_HANGS, { ...a, turn }, { ...b, turn: turn + 180 });
    expect(same).toHaveLength(POLE_HANGS.length);
    for (const [i, s] of same.entries()) {
      expect(Math.hypot(s.to[0] - s.from[0], s.to[2] - s.from[2])).toBeCloseTo(50, 5);
      expect(Math.hypot(...s.to.map((v, k) => v - (back[i]?.to[k] as number)))).toBeLessThan(0.001);
    }
  });
});
