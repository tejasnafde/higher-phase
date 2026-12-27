// From the ground's letters to metres in the scene and back. The scene is the
// frame of RegionDef.at with one unit to a metre: x runs east, y up, z SOUTH.
// So z is minus MapPoint.y, and the rows of a ground read down the screen when
// the camera looks north. Pure; nothing here knows three.js.
import { terrainAt } from '../shared/ground';
import type { MapPoint } from '../shared/scenario';
import type { Cell, GroundDef, PlotDef, Terrain } from '../shared/works';

/** A point on the flat of the land, in metres of the scene. */
export interface Flat { x: number; z: number }

/** A rectangle on the flat, in metres of the scene. */
export interface Rect { x0: number; z0: number; x1: number; z1: number }

/** A point of the scenario's folded map in the scene. */
export const flatOf = (p: MapPoint): Flat => ({ x: p.x, z: -p.y });

/** The whole of a ground. */
export function groundRect(ground: GroundDef): Rect {
  const x0 = ground.at.x;
  const z0 = -ground.at.y;
  return { x0, z0, x1: x0 + (ground.rows[0]?.length ?? 0) * ground.cell, z1: z0 + ground.rows.length * ground.cell };
}

/** A block of cells, w across and d deep. */
export function cellsRect(ground: GroundDef, x: number, y: number, w = 1, d = 1): Rect {
  const x0 = ground.at.x + x * ground.cell;
  const z0 = -ground.at.y + y * ground.cell;
  return { x0, z0, x1: x0 + w * ground.cell, z1: z0 + d * ground.cell };
}

/** A plot. */
export const plotRect = (ground: GroundDef, plot: PlotDef): Rect => cellsRect(ground, plot.x, plot.y, plot.w, plot.d);

/** The middle of a rectangle. */
export const middle = (r: Rect): Flat => ({ x: (r.x0 + r.x1) / 2, z: (r.z0 + r.z1) / 2 });

/** The cell a point lies in, or null off the edge of the ground. */
export function cellAt(ground: GroundDef, p: Flat): Cell | null {
  const x = Math.floor((p.x - ground.at.x) / ground.cell);
  const y = Math.floor((p.z + ground.at.y) / ground.cell);
  return terrainAt(ground, x, y) === null ? null : { x, y };
}

/** Straight runs of one terrain along a row, as rectangles: the fewest that cover it when equal runs are stacked. */
export function blocksOf(ground: GroundDef, terrain: Terrain): Rect[] {
  const open: { x: number; w: number; y: number; d: number }[] = [];

  for (let y = 0; y < ground.rows.length; y += 1) {
    const width = ground.rows[y]?.length ?? 0;
    for (let x = 0; x < width; x += 1) {
      if (terrainAt(ground, x, y) !== terrain) continue;
      const from = x;
      while (x + 1 < width && terrainAt(ground, x + 1, y) === terrain) x += 1;
      const w = x - from + 1;
      const above = open.find((b) => b.x === from && b.w === w && b.y + b.d === y);
      if (above) above.d += 1;
      else open.push({ x: from, w, y, d: 1 });
    }
  }

  return open.map((b) => cellsRect(ground, b.x, b.y, b.w, b.d));
}
