// Roads, lanes and the railway over the land. Each takes the cheapest way it
// can find, so a road goes round a hill, bridges where the water is narrow and
// meets the line square.
import type { Course, Lay } from './land';
import { swell } from './dice';
import { ALL, CELLS, FAR, get, isEdge, ofTerrain, route, spread, step, WAYS, xOf, yOf, type Sheet } from './sheet';

/** The sea and what lies as deep; no road is laid through it. */
export const isSea = (s: Sheet, i: number): boolean => s.terrain[i] === 'water' && (s.height[i] as number) <= -8;

/** Which way the rails, or the canal, run at a cell: 0 east and west, 1 north and south, 2 where they bend or meet. */
export function runOf(s: Sheet, i: number, of: 'line' | 'canal'): 0 | 1 | 2 {
  const has = WAYS.map((way) => { const n = step(i, way); return n < 0 || s.terrain[n] === of; });
  const [e, so, w, no] = has as [boolean, boolean, boolean, boolean];
  // A run that a road has already been taken through is still a run.
  const [flat, up] = [e || w, so || no];
  return flat && !up ? 0 : up && !flat ? 1 : 2;
}

/** Small things in the way, too small for the map, so that no road is ruled with a ruler. */
const ROUGH: readonly number[] = ALL.map((i) => (swell(xOf(i), yOf(i), 5, 77) * 5) >> 10);

/** Marks that a road would rather leave whole. */
const HARD: Readonly<Record<string, number>> = { m: 70, e: 6, g: 10, o: 3, v: 14, t: 60, q: 400, j: 4, b: 10, d: 40 };

/** Takes a road from some cells to a goal and lays it. Empty when there is no way. */
export function pave(s: Sheet, lay: Lay, from: readonly number[], goal: (i: number) => boolean, kind: 'road' | 'lane', turn: number): number[] {
  const crossing = (i: number, way: number): boolean => {
    const t = s.terrain[i];
    if (t !== 'line' && t !== 'canal') return true;
    const run = runOf(s, i, t);
    return run !== 2 && run !== way % 2;
  };
  const beside = (i: number, way: number): boolean => [way + 1, way + 3].some((w) => { const n = step(i, w % 4); return n >= 0 && s.terrain[n] === 'road'; });
  const found = route(from, goal, (i, before, way, was) => {
    if (isSea(s, i) || !crossing(i, way) || !crossing(before, way)) return -1;
    // A bridge goes straight over: it neither bends on the water nor meets another there.
    if (way !== was && (s.terrain[before] === 'water' || get(s.bridge, before) > 0)) return -1;
    if (get(s.bridge, i) > 0 && get(s.bridge, i) !== (way % 2) + 1) return -1;
    const t = s.terrain[i];
    if (t === 'road') return 3;
    const slope = get(s.slope, i);
    return 10 + Math.floor((slope * slope) / 500) + (t === 'water' ? (kind === 'road' ? 70 : 110) : 0) + (t === 'line' ? 30 : 0) + (t === 'canal' ? 16 : 0) + (get(s.kept, i) > 0 ? 300 : 0)
      + (t === 'built' ? 5 : 0) + (HARD[s.mark[i] as string] ?? 0) + (beside(i, way) ? 14 : 0) + get(s.flood, i) * 2 + (isEdge(i) ? 26 : 0) + (ROUGH[i] as number);
  }, turn);
  // A lane goes up to a piece of land that is kept whole, not into it.
  const cells = found.length > 1 && get(s.kept, found[0] as number) > 0 ? found.slice(1) : found;
  const fresh = cells.filter((i) => s.terrain[i] !== 'road');
  cells.forEach((i, n) => { if (s.terrain[i] === 'water') s.bridge[i] = Math.abs(i - (cells[n === 0 ? 1 : n - 1] as number)) === 1 ? 1 : 2; });
  for (const i of cells) if (s.terrain[i] !== 'line') { s.terrain[i] = 'road'; if (s.mark[i] !== 'j') s.mark[i] = ' '; s.kept[i] = 0; }
  if (fresh.length > 0) lay.courses.push({ kind, cells, wide: 1 });
  return cells;
}

/** Steps from the nearest road over land that can be walked: not over the line and not through water. */
export const fromRoads = (s: Sheet): Int32Array => spread(ofTerrain(s, 'road'), (i) => s.terrain[i] !== 'water' && s.terrain[i] !== 'line' && s.terrain[i] !== 'canal' && get(s.slope, i) < 260);

/** Lanes are walked out until nobody who lives or works here is further from one than `most` says. */
export function reach(s: Sheet, lay: Lay, most: (i: number) => number, cap = 70): void {
  const lost = new Set<number>();
  for (let n = 0; n < cap; n += 1) {
    const off = fromRoads(s);
    let worst = -1;
    let by = 0;
    for (const i of ALL) {
      if (lost.has(i)) continue;
      const over = Math.min(get(off, i), 60) - most(i);
      if (over > by) { by = over; worst = i; }
    }
    if (worst < 0) return;
    const cells = pave(s, lay, [worst], (i) => s.terrain[i] === 'road', 'lane', 14);
    // Nobody can get there, so nobody lives there.
    if (cells.length === 0) { s.terrain[worst] = 'open'; s.mark[worst] = ' '; s.kept[worst] = 0; lost.add(worst); }
  }
}

/** Roads that hang together: the cells of the largest net, a level crossing being part of it. */
export function netOf(s: Sheet): Uint8Array {
  const out = new Uint8Array(CELLS);
  const seen = new Uint8Array(CELLS);
  let best: number[] = [];
  for (const i of ALL) {
    if (s.terrain[i] !== 'road' || get(seen, i) === 1) continue;
    const net = [i];
    seen[i] = 1;
    for (let q = 0; q < net.length; q += 1) for (const way of WAYS) {
      let n = step(net[q] as number, way);
      if (n >= 0 && s.terrain[n] === 'line') n = step(n, way);
      if (n >= 0 && s.terrain[n] === 'road' && get(seen, n) === 0) { seen[n] = 1; net.push(n); }
    }
    if (net.length > best.length) best = net;
  }
  for (const i of best) out[i] = 1;
  return out;
}

/** The railway from one edge to the other. It pays for every rise and every pier, and leans towards the town. */
export function railway(s: Sheet, from: readonly number[], goal: (i: number) => boolean, town: Int32Array | null): Course | null {
  const water = spread(ofTerrain(s, 'water'));
  const cells = route(from, goal, (i, before) => {
    if (isSea(s, i) || get(s.kept, i) > 0) return -1;
    if (town && get(town, i) <= 3) return -1;
    const rise = Math.abs(get(s.height, i) - get(s.height, before));
    const t = s.terrain[i];
    return 10 + Math.floor((rise * rise) / 14) + Math.floor(get(s.slope, i) / 6) + (t === 'water' ? 130 : get(water, i) <= 1 ? 14 : 0) + (t === 'canal' ? 12 : 0) + get(s.flood, i) * 7 + (town ? Math.max(0, Math.min(get(town, i), FAR) - 5) * 2 : 0);
  }, 55);
  if (cells.length === 0) return null;
  for (const i of cells) { s.terrain[i] = 'line'; s.mark[i] = ' '; }
  return { kind: 'line', cells, wide: 1 };
}
