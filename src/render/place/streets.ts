// The main streets of a town. Its lanes lie on a bent grid; these do not: they go from crossing to crossing as the town
// grew, and lead out of its quarters. From high up they are what holds its picture together. Pure.
import { hash2 } from '../chance';
import type { Flat } from './frame';
import { rounded } from './route';

/** What the map calls them among its ways. */
export const STREETS = 40;
/** Metres from crossing to crossing, about, and the longest street between two. */
const APART = 1750, LONG = 4300;

export interface Town { wide: number; deep: number; /** Share of town at a point. */ town(x: number, z: number): number; dry(x: number, z: number): boolean }

export function mainStreets(t: Town, quarters: readonly Flat[], seed: number): Flat[][] {
  const at: Flat[] = [...quarters], side = APART, cells = new Map<string, Flat[]>(), key = (x: number, z: number): string => `${Math.floor(x / side)} ${Math.floor(z / side)}`;
  const near = (x: number, z: number, r: number): Flat[] => { const out: Flat[] = [], n = Math.ceil(r / side); for (let j = -n; j <= n; j += 1) for (let i = -n; i <= n; i += 1) out.push(...(cells.get(key(x + i * side, z + j * side)) ?? [])); return out; };
  const put = (p: Flat): void => { const k = key(p.x, p.z), list = cells.get(k); if (list) list.push(p); else cells.set(k, [p]); };
  quarters.forEach(put);
  // Crossings, none nearer to another than most of that way.
  for (let j = 0; j * side * 0.5 < t.deep; j += 1) for (let i = 0; i * side * 0.5 < t.wide; i += 1) {
    const x = (i + hash2(i, j, seed)) * side * 0.5, z = (j + hash2(i, j, seed + 1)) * side * 0.5;
    if (x > t.wide || z > t.deep || t.town(x, z) < 0.55 || !t.dry(x, z) || near(x, z, side).some((p) => Math.hypot(p.x - x, p.z - z) < side * (0.72 + 0.4 * hash2(j, i, seed + 2)))) continue;
    at.push({ x, z }); put({ x, z });
  }
  const out: Flat[][] = [];
  at.forEach((a, i) => at.forEach((b, j) => {
    const long = Math.hypot(a.x - b.x, a.z - b.z);
    if (j <= i || long > LONG) return;
    // Two crossings are joined when no third lies in the circle between them. Such streets never cross each other.
    const mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    if (near(mx, mz, long / 2 + side).some((p) => Math.hypot(p.x - mx, p.z - mz) < long / 2 - 2)) return;
    let town = 0;
    const N = 12;
    for (let k = 1; k < N; k += 1) { const x = a.x + ((b.x - a.x) * k) / N, z = a.z + ((b.z - a.z) * k) / N; if (!t.dry(x, z)) return; if (t.town(x, z) > 0.45) town += 1; }
    if (town < (N - 1) * 0.6) return;
    const bend = (hash2(i, j, seed + 3) - 0.5) * 0.22;
    out.push(rounded([a, { x: a.x + (b.x - a.x) * 0.35 - (b.z - a.z) * bend, z: a.z + (b.z - a.z) * 0.35 + (b.x - a.x) * bend }, { x: a.x + (b.x - a.x) * 0.68 - (b.z - a.z) * bend * 0.8, z: a.z + (b.z - a.z) * 0.68 + (b.x - a.x) * bend * 0.8 }, b], 2));
  }));
  return out;
}
