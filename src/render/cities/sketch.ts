// A rough lie of the land for the page, out of the few lines a place gives: shore, rivers, hills, and how far the town goes.
// The game does not use it; there the land is the real ground.
import { hash2 } from '../chance';
import type { Place } from './place';
import { freeOf, metresFrom, type Land } from './town';

const soft = (x: number, z: number, size: number, seed: number): number => {
  const i = Math.floor(x / size), j = Math.floor(z / size), u = x / size - i, v = z / size - j, s = u * u * (3 - 2 * u), t = v * v * (3 - 2 * v);
  return (hash2(i, j, seed) * (1 - s) + hash2(i + 1, j, seed) * s) * (1 - t) + (hash2(i, j + 1, seed) * (1 - s) + hash2(i + 1, j + 1, seed) * s) * t;
};
const ramp = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
type Pt = readonly [number, number];
function toLine(p: Pt, a: Pt, b: Pt): number { const dx = b[0] - a[0], dz = b[1] - a[1], t = Math.min(1, Math.max(0, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(p[0] - a[0] - dx * t, p[1] - a[1] - dz * t); }
/** Metres to the edge of a ring, above nought inside it. */
function inRing(p: Pt, ring: readonly Pt[]): number {
  let least = Infinity, inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i, i += 1) { const a = ring[i]!, b = ring[j]!; least = Math.min(least, toLine(p, a, b)); if (a[1] > p[1] !== b[1] > p[1] && p[0] < ((b[0] - a[0]) * (p[1] - a[1])) / (b[1] - a[1]) + a[0]) inside = !inside; }
  return inside ? least : -least;
}

/** The land of the sketch on a raster: metres of height, and metres to the shore. */
export interface Lie extends Land { readonly size: number; readonly half: number; readonly heights: Float32Array; readonly shores: Float32Array }
export const CELLS = 240;
export function landOf(p: Place, half = p.sketch.half ?? 9000): Lie {
  const s = p.sketch, N = CELLS + 1, step = (2 * half) / CELLS, heights = new Float32Array(N * N), shores = new Float32Array(N * N), m = (d: readonly [number, number]): Pt => metresFrom(p, d);
  const water = (s.water ?? []).map((r) => r.map(m)), isles = (s.isles ?? []).map((r) => r.map(m)), rivers = (s.rivers ?? []).map((r) => ({ line: r.line.map(m), wide: r.wide })), hills = (s.hills ?? []).map(([lon, lat, high, wide]) => ({ at: m([lon, lat]), high, wide }));
  for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) {
    const x = -half + i * step, z = -half + j * step, at: Pt = [x + (soft(x, z, 420, 1) - 0.5) * 130, z + (soft(x, z, 420, 2) - 0.5) * 130];
    let shore = -4000;
    for (const r of water) shore = Math.max(shore, inRing(at, r));
    for (const r of rivers) for (let k = 0; k + 1 < r.line.length; k += 1) shore = Math.max(shore, r.wide / 2 - toLine(at, r.line[k]!, r.line[k + 1]!));
    for (const r of isles) shore = Math.min(shore, -inRing(at, r));
    let high = 3 + soft(x, z, 900, 5) * 4;
    for (const h of hills) { const d = Math.hypot(x - h.at[0], z - h.at[1]) / h.wide, rough = 0.62 + 0.55 * soft(x, z, h.wide * 0.32, 7) + 0.22 * soft(x, z, h.wide * 0.11, 8) - 0.1; high += h.high * (1 - ramp(0, 1, d)) * rough; }
    shores[j * N + i] = shore;
    heights[j * N + i] = shore > 0 ? -Math.min(6, 0.6 + shore * 0.05) : high * ramp(0, 160, -shore) + 1.2;
  }
  const read = (from: Float32Array, x: number, z: number): number => { const u = Math.min(CELLS - 1e-3, Math.max(0, (x + half) / step)), v = Math.min(CELLS - 1e-3, Math.max(0, (z + half) / step)), i = Math.floor(u), j = Math.floor(v), a = u - i, b = v - j, k = j * N + i; return (from[k]! * (1 - a) + from[k + 1]! * a) * (1 - b) + (from[k + N]! * (1 - a) + from[k + N + 1]! * a) * b; };
  const high = (x: number, z: number): number => read(heights, x, z), steep = (x: number, z: number): number => Math.hypot(high(x + 45, z) - high(x - 45, z), high(x, z + 45) - high(x, z - 45)) / 90;
  const marks = (p.marks ?? []).map((k) => ({ at: m(k.at), free: freeOf(k) })), edge = s.town * 1000;
  const central = (x: number, z: number): number => Math.max(0, 1 - Math.hypot(x, z) / edge);
  const ways = (s.ways ?? []).map((w) => ({ line: w.line.map(m), wide: w.wide, rail: w.rail ?? false })), steepest = s.steep ?? 0.31;
  // Villages and lesser towns lie round about, nearer to each other where the town is near.
  const S = 2100, round = (x: number, z: number): number => {
    if (s.town < 1) return 0;
    let most = 0;
    for (let i = Math.floor(x / S) - 1; i <= Math.floor(x / S) + 1; i += 1) for (let j = Math.floor(z / S) - 1; j <= Math.floor(z / S) + 1; j += 1) {
      const u = (i + 0.2 + 0.6 * hash2(i, j, 31)) * S, v = (j + 0.2 + 0.6 * hash2(i, j, 32)) * S, big = hash2(i, j, 33);
      if (big < 0.35) continue;
      const wide = big > 0.9 ? 1250 : 260 + big * 420;
      most = Math.max(most, 1.25 - Math.hypot(x - u, z - v) / wide + (soft(x, z, 240, 14) - 0.5) * 0.7);
    }
    return Math.min(1, Math.max(0, most));
  };
  return {
    ways, size: step, half, heights, shores, high, central, shore: (x, z) => read(shores, x, z),
    // The town runs out along its roads and stops at steep ground.
    town: (x, z) => { const a = Math.atan2(z, x), arm = 0.86 + 0.3 * soft(Math.cos(a) * 900 + 4000, Math.sin(a) * 900 + 4000, 260, 9), d = Math.hypot(x, z) / (edge * arm); return Math.max(ramp(1.22, 0.72, d + (soft(x, z, 700, 10) - 0.5) * 0.42), round(x, z)) * (1 - ramp(steepest - 0.07, steepest + 0.07, steep(x, z))); },
    wood: (x, z) => Math.min(1, ramp(0.5, 0.72, soft(x, z, 1100, 12) * 0.7 + soft(x, z, 310, 13) * 0.3 + ramp(0.06, 0.25, steep(x, z)) * 0.5)),
    taken: (x, z) => marks.some((k) => Math.hypot(x - k.at[0], z - k.at[1]) < k.free) || ways.some((w) => w.line.some((a, k) => { const b = w.line[k + 1]; return b !== undefined && Math.min(a[0], b[0]) - 80 < x && Math.max(a[0], b[0]) + 80 > x && Math.min(a[1], b[1]) - 80 < z && Math.max(a[1], b[1]) + 80 > z && toLine([x, z], a, b) < w.wide / 2 + 9; })),
  };
}
