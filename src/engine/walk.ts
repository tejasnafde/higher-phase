// How far it is on foot (ENGINE.md section 8). Nobody walks over water, through marsh, or outside the border. Where the straight line is dry it is the way,
// and where it is not the way goes round. The ground never changes, so what was worked out from a cell is kept beside it and never saved.
import { WAYS } from './data';
import { type Ground, MARSH, OUTSIDE, WATER_CELL } from './ground';
import { metresBetween } from './journey';

/** Cells each way that are looked at: more than the longest way that any setting allows, four hours. Beyond that a way is only as long as it looks. */
const WINDOW = 50, SIDE = 2 * WINDOW + 1;
/** Metres for where nobody can walk: longer than any day. */
export const NO_WAY = 10_000_000;
/** A step along a side and one across a corner, in tenths of a cell. */
const STEP = 10, ACROSS = 14;

export const isDry = ({ wide, deep, land }: Ground, east: number, north: number): boolean => {
  if (east < 0 || north < 0 || east >= wide || north >= deep) return false;
  const kind = land[north * wide + east]!;
  return kind !== OUTSIDE && kind !== WATER_CELL && kind !== MARSH;
};

/** Whether every cell under the straight line is dry. The same both ways. */
function clear(ground: Ground, a: readonly [number, number], b: readonly [number, number]): boolean {
  const [[x, y], [u, v]] = a[1] < b[1] || (a[1] === b[1] && a[0] <= b[0]) ? [a, b] : [b, a];
  const n = Math.max(Math.abs(u - x), Math.abs(v - y));
  for (let i = 0; i <= n; i++) if (!isDry(ground, n === 0 ? x : x + Math.floor((2 * (u - x) * i + n) / (2 * n)), n === 0 ? y : y + Math.floor((2 * (v - y) * i + n) / (2 * n)))) return false;
  return true;
}

/** Tenths of a cell to every cell of the window round one, or -1. */
function around(ground: Ground, east: number, north: number): Int32Array {
  const far = new Int32Array(SIDE * SIDE).fill(-1), dry = new Uint8Array(SIDE * SIDE), lists: number[][] = [];
  for (let y = 0; y < SIDE; y++) for (let x = 0; x < SIDE; x++) dry[y * SIDE + x] = isDry(ground, east + x - WINDOW, north + y - WINDOW) ? 1 : 0;
  const free = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < SIDE && y < SIDE && dry[y * SIDE + x] === 1;
  if (!free(WINDOW, WINDOW)) return far;
  lists[0] = [WINDOW * SIDE + WINDOW];
  for (let now = 0; now < lists.length; now++) for (const i of lists[now] ?? []) {
    if (far[i]! >= 0) continue;
    far[i] = now;
    const x = i % SIDE, y = Math.floor(i / SIDE);
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if ((dx === 0 && dy === 0) || !free(x + dx, y + dy) || far[(y + dy) * SIDE + x + dx]! >= 0) continue;
      // Nobody slips between two cells of water that touch at a corner.
      if (dx !== 0 && dy !== 0 && (!free(x + dx, y) || !free(x, y + dy))) continue;
      (lists[now + (dx !== 0 && dy !== 0 ? ACROSS : STEP)] ??= []).push((y + dy) * SIDE + x + dx);
    }
  }
  return far;
}

const known = new WeakMap<Ground, Map<number, Int32Array>>();
/** Metres on foot between two cells of a ground. */
export function metresOnFoot(ground: Ground, east: number, north: number, toEast: number, toNorth: number): number {
  const straight = metresBetween(east, north, toEast, toNorth);
  if (Math.max(Math.abs(east - toEast), Math.abs(north - toNorth)) > WINDOW || clear(ground, [east, north], [toEast, toNorth])) return straight;
  let kept = known.get(ground);
  if (!kept) known.set(ground, kept = new Map());
  const cell = north * ground.wide + east;
  let far = kept.get(cell);
  if (!far) kept.set(cell, far = around(ground, east, north));
  const tenths = far[(toNorth - north + WINDOW) * SIDE + toEast - east + WINDOW]!;
  return tenths < 0 ? NO_WAY : Math.max(straight, Math.floor(tenths * WAYS.cell * WAYS.detour / (STEP * 1000)));
}
