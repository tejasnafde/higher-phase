// What a yard does to the land it is laid on: the ground under it is made level, and streets end at its gate. Pure.
import { CELL_METRES } from '../../ground/real';
import type { Flat } from './frame';

/** A yard, from corner to corner in metres of the place. */
export interface Yard { x0: number; z0: number; x1: number; z1: number }

/** The heights with a level floor under every yard. Yards that share a cell lie on one floor, so that none cuts into another. */
export function levelled(heights: Float32Array, cols: number, rows: number, yards: readonly Yard[]): Float32Array {
  const out = heights.slice(), group = yards.map((_, i) => i), owner = new Int32Array(heights.length).fill(-1);
  const top = (i: number): number => { let k = i; while (group[k] !== k) k = group[k]!; return k; };
  yards.forEach((y, n) => {
    // Heights lie in the middle of cells and are drawn straight from one to the next, so one more row all round is needed.
    const i0 = Math.max(0, Math.floor(y.x0 / CELL_METRES - 0.5)), i1 = Math.min(cols - 1, Math.ceil(y.x1 / CELL_METRES - 0.5)), j0 = Math.max(0, Math.floor(y.z0 / CELL_METRES - 0.5)), j1 = Math.min(rows - 1, Math.ceil(y.z1 / CELL_METRES - 0.5));
    for (let j = j0; j <= j1; j += 1) for (let i = i0; i <= i1; i += 1) { const k = j * cols + i; if (owner[k]! < 0) owner[k] = n; else group[top(n)] = top(owner[k]!); }
  });
  const sum = new Float64Array(yards.length), count = new Uint32Array(yards.length);
  owner.forEach((o, k) => { if (o >= 0) { sum[top(o)]! += heights[k]!; count[top(o)]! += 1; } });
  owner.forEach((o, k) => { if (o >= 0) out[k] = sum[top(o)]! / count[top(o)]!; });
  return out;
}

/** The stretches of a street that lie outside every yard. What is left of it between two yards and is shorter than `least` goes. */
export function outsideOf(line: readonly Flat[], yards: readonly Yard[], least = 150): Flat[][] {
  const near = yards.filter((y) => line.some((p, i) => { const q = line[Math.max(0, i - 1)]!; return Math.max(p.x, q.x) > y.x0 && Math.min(p.x, q.x) < y.x1 && Math.max(p.z, q.z) > y.z0 && Math.min(p.z, q.z) < y.z1; }));
  if (near.length === 0) return [[...line]];
  const within = (p: Flat): boolean => near.some((y) => p.x > y.x0 && p.x < y.x1 && p.z > y.z0 && p.z < y.z1), out: Flat[][] = [];
  let run: Flat[] = [], long = 0;
  const end = (): void => { if (run.length > 1 && long >= least) out.push(run); run = []; long = 0; };
  for (let i = 0; i < line.length; i += 1) {
    const b = line[i]!, a = line[i - 1] ?? b, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 15));
    for (let k = i === 0 ? n : 1; k <= n; k += 1) {
      const p = k === n ? b : { x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n };
      if (within(p)) { end(); continue; }
      const last = run.at(-1);
      if (last) long += Math.hypot(p.x - last.x, p.z - last.z);
      run.push(p);
    }
  }
  end();
  return out;
}
