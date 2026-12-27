import { describe, expect, it } from 'vitest';
import { cellCentre, terrainAt } from '../../src/shared/ground';
import { grainLineMap } from '../../src/shared/scenarios/grain-line-map';
import type { GroundDef } from '../../src/shared/works';
import { blocksOf, cellAt, cellsRect, flatOf, groundRect, middle } from '../../src/render/place';
import { harvesting, ParcelMap, parcelsOf } from '../../src/render/plain/parcels';

const plain = grainLineMap.grounds[0] as GroundDef;

describe('cells and metres', () => {
  it('agrees with the shared middle of every cell of every ground, and back', () => {
    for (const g of grainLineMap.grounds) {
      for (let y = 0; y < g.rows.length; y += 1) {
        for (let x = 0; x < (g.rows[0]?.length ?? 0); x += 1) {
          const at = middle(cellsRect(g, x, y));
          expect(at).toEqual(flatOf(cellCentre(g, x, y)));
          expect(cellAt(g, at)).toEqual({ x, y });
        }
      }
    }
  });
  it('gives no cell off the edge', () => {
    const r = groundRect(plain);
    expect(cellAt(plain, { x: r.x0 - 1, z: r.z0 + 5 })).toBeNull();
    expect(cellAt(plain, { x: r.x1 + 1, z: r.z0 + 5 })).toBeNull();
    expect(cellAt(plain, { x: r.x0 + 5, z: r.z1 })).toBeNull();
  });
  it('covers each cell of a terrain once with its blocks', () => {
    const blocks = blocksOf(plain, 'field');
    plain.rows.forEach((row, y) => [...row].forEach((_, x) => {
      const p = middle(cellsRect(plain, x, y));
      const over = blocks.filter((b) => p.x > b.x0 && p.x < b.x1 && p.z > b.z0 && p.z < b.z1).length;
      expect(over).toBe(terrainAt(plain, x, y) === 'field' ? 1 : 0);
    }));
  });
});

describe('fields', () => {
  const blocks = blocksOf(plain, 'field');
  const { near } = parcelsOf(blocks, [], 47);
  it('lie inside field cells, do not overlap, and are the same each time', () => {
    expect(near.length).toBeGreaterThan(80);
    expect(parcelsOf(blocks, [], 47).near).toEqual(near);
    for (const p of near) for (const c of [[p.x0, p.z0], [p.x1, p.z1]] as const) {
      const cell = cellAt(plain, { x: c[0], z: c[1] });
      expect(cell && terrainAt(plain, cell.x, cell.y)).toBe('field');
    }
    near.forEach((a, i) => near.slice(i + 1).forEach((b) => expect(a.x0 < b.x1 && b.x0 < a.x1 && a.z0 < b.z1 && b.z0 < a.z1).toBe(false)));
  });
  it('are found again by a point', () => {
    const map = new ParcelMap(near, groundRect(plain));
    for (const p of near) expect(map.at((p.x0 + p.x1) / 2, (p.z0 + p.z1) / 2)).toBe(p);
    expect(map.at(-1e6, 0)).toBeNull();
  });
  it('are cut in two by the combine without losing land', () => {
    const p = near[0];
    if (!p) throw new Error('no parcel');
    const [cut, stand] = harvesting(p, 0.4);
    const size = (q: typeof p): number => (q.x1 - q.x0) * (q.z1 - q.z0);
    expect(size(cut) + size(stand)).toBeCloseTo(size(p));
    expect([cut.crop, stand.crop]).toEqual(['cut', 'wheat']);
  });
});
