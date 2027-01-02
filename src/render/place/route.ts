// How a line goes from one quarter to another. The engine knows its two ends; on the land it goes round the hills and over
// the narrowest water, and through the town where there is one. Pure.
import type { Flat } from './frame';
import rails from './rails.json';

/** Metres of a step, and what a step costs at a point; Infinity where nothing can go. */
export interface Terrain { wide: number; deep: number; step: number; cost(x: number, z: number): number }

/** The cheapest way over the land, as points of a smooth line from one end to the other. */
export function routeOf(t: Terrain, from: Flat, to: Flat): Flat[] {
  const cols = Math.ceil(t.wide / t.step), rows = Math.ceil(t.deep / t.step), n = cols * rows, cost = new Float32Array(n).fill(-1), best = new Float32Array(n).fill(Infinity), back = new Int32Array(n).fill(-1);
  const cell = (p: Flat): number => Math.min(rows - 1, Math.max(0, Math.floor(p.z / t.step))) * cols + Math.min(cols - 1, Math.max(0, Math.floor(p.x / t.step)));
  const costAt = (i: number): number => { if (cost[i]! < 0) cost[i] = t.cost(((i % cols) + 0.5) * t.step, (Math.floor(i / cols) + 0.5) * t.step); return cost[i]!; };
  const start = cell(from), end = cell(to), ex = end % cols, ey = Math.floor(end / cols);
  // A heap of cells by what the way to them and on to the end is worth at least.
  const heap: number[] = [], worth = new Float32Array(n);
  const swap = (a: number, b: number): void => { const h = heap[a]!; heap[a] = heap[b]!; heap[b] = h; };
  const push = (i: number): void => { heap.push(i); for (let k = heap.length - 1; k > 0;) { const p = (k - 1) >> 1; if (worth[heap[p]!]! <= worth[heap[k]!]!) break; swap(p, k); k = p; } };
  const pop = (): number => {
    const top = heap[0]!, last = heap.pop()!;
    if (heap.length > 0) { heap[0] = last; for (let k = 0; ;) { const a = k * 2 + 1, b = a + 1; let m = k; if (a < heap.length && worth[heap[a]!]! < worth[heap[m]!]!) m = a; if (b < heap.length && worth[heap[b]!]! < worth[heap[m]!]!) m = b; if (m === k) break; swap(m, k); k = m; } }
    return top;
  };
  // A cell is done once. Without this a way that rounding makes a hair dearer is looked at again and again.
  const done = new Uint8Array(n);
  best[start] = 0; push(start);
  while (heap.length > 0) {
    const i = pop();
    if (i === end) break;
    if (done[i]) continue;
    done[i] = 1;
    const x = i % cols, y = Math.floor(i / cols);
    for (let dy = -1; dy <= 1; dy += 1) for (let dx = -1; dx <= 1; dx += 1) {
      if ((dx === 0 && dy === 0) || x + dx < 0 || y + dy < 0 || x + dx >= cols || y + dy >= rows) continue;
      const j = (y + dy) * cols + x + dx; if (done[j]) continue; const c = best[i]! + Math.hypot(dx, dy) * (costAt(i) + costAt(j)) * 0.5;
      if (!done[j] && c < best[j]!) { best[j] = c; back[j] = i; worth[j] = c + Math.hypot(x + dx - ex, y + dy - ey) * 0.15; push(j); }
    }
  }
  const way: Flat[] = [];
  for (let i = back[end]!; i >= 0 && i !== start; i = back[i]!) way.push({ x: ((i % cols) + 0.5) * t.step, z: (Math.floor(i / cols) + 0.5) * t.step });
  return rounded(simpler([from, ...way.reverse(), to], t.step * 0.8));
}
/** Leaves out the points that lie within so many metres of the line between others. Douglas and Peucker. */
export function simpler(line: readonly Flat[], off: number): Flat[] {
  if (line.length < 3) return [...line];
  const a = line[0]!, b = line.at(-1)!, l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  let far = 0, at = 0;
  for (let i = 1; i < line.length - 1; i += 1) { const p = line[i]!, d = Math.abs((b.x - a.x) * (a.z - p.z) - (a.x - p.x) * (b.z - a.z)) / l; if (d > far) { far = d; at = i; } }
  return far <= off ? [a, b] : [...simpler(line.slice(0, at + 1), off).slice(0, -1), ...simpler(line.slice(at), off)];
}
/** Cuts the corners three times over; the ends stay. Chaikin. */
export function rounded(line: readonly Flat[], times = 3): Flat[] {
  let out = [...line];
  for (let n = 0; n < times; n += 1) {
    const next = [out[0]!];
    for (let i = 0; i + 1 < out.length; i += 1) { const a = out[i]!, b = out[i + 1]!; next.push({ x: a.x * 0.75 + b.x * 0.25, z: a.z * 0.75 + b.z * 0.25 }, { x: a.x * 0.25 + b.x * 0.75, z: a.z * 0.25 + b.z * 0.75 }); }
    next.push(out.at(-1)!);
    out = next;
  }
  return out;
}

/** A line that can be asked where one is after so many metres. */
export class Track {
  readonly length: number;
  private readonly sum: Float64Array;
  constructor(readonly points: readonly Flat[]) {
    this.sum = new Float64Array(points.length);
    for (let i = 1; i < points.length; i += 1) this.sum[i] = this.sum[i - 1]! + Math.hypot(points[i]!.x - points[i - 1]!.x, points[i]!.z - points[i - 1]!.z);
    this.length = this.sum.at(-1) ?? 0;
  }
  /** Writes x, z and the two parts of the way ahead. */
  at(metres: number, out: [number, number, number, number]): void {
    const { sum, points } = this;
    let a = 0, b = sum.length - 1;
    while (b - a > 1) { const m = (a + b) >> 1; if (sum[m]! <= metres) a = m; else b = m; }
    const p = points[a]!, q = points[b]!, l = sum[b]! - sum[a]! || 1, t = Math.max(0, Math.min(1, (metres - sum[a]!) / l));
    out[0] = p.x + (q.x - p.x) * t; out[1] = p.z + (q.z - p.z) * t; out[2] = (q.x - p.x) / l; out[3] = (q.z - p.z) / l;
  }
}

interface Trunk { from: string; to: string; by: readonly (readonly [lon: number, lat: number])[] }
/** Natural Earth's tracks (assets/map/rails.py). */
const drawn = (key: keyof typeof rails.lines, ...more: Trunk['by']): Trunk => {
  const { from, to, by } = rails.lines[key], out: [number, number][] = [];
  for (let i = 0, x = 0, y = 0; i < by.length; i += 2) { x += by[i]!; y += by[i + 1]!; out.push([x / rails.perDegree, y / rails.perDegree]); }
  return { from, to, by: [...out, ...more] };
};
/** The last stations of the two lines into Bombay. Natural Earth joins its lines at Dadar, half a kilometre out in Mahim Bay, and goes no farther south, so these are from general knowledge, good to about half a kilometre. */
const CHURCHGATE = [[72.842, 19.081], [72.84, 19.055], [72.8465, 19.041], [72.847, 19.028], [72.843, 19.018], [72.827, 18.982], [72.819, 18.969], [72.827, 18.935]] as const;
const TERMINUS = [[72.8505, 19.028], [72.844, 19.018], [72.833, 18.976], [72.836, 18.94]] as const;
/** The railway between the places, by longitude and latitude. */
export const TRUNKS: Readonly<Record<string, Trunk>> = {
  'Bathinda line': drawn('Bathinda line'), 'Delhi line': drawn('Delhi line'), 'Rewari line': drawn('Rewari line'),
  'Western line': drawn('Western line', ...CHURCHGATE), 'Central line': drawn('Central line', ...TERMINUS),
  // The freight corridor: it goes south of Faridabad and over the Yamuna there, and does not touch the town. It is newer than
  // Natural Earth's tracks, so its points are from general knowledge: good to some kilometres.
  'Dadri line': { from: 'rewari', to: 'faridabad', by: [[76.62, 28.19], [76.95, 28.2], [77.1, 28.22], [77.29, 28.215], [77.45, 28.28], [77.53, 28.42], [77.55, 28.55]] },
};
/** A smooth line through all of these. */
export function through(points: readonly Flat[], each = 14): Flat[] {
  const out: Flat[] = [], p = (i: number): Flat => points[Math.max(0, Math.min(points.length - 1, i))]!;
  for (let i = 0; i + 1 < points.length; i += 1) for (let k = 0; k < each; k += 1) {
    const t = k / each, a = p(i - 1), b = p(i), c = p(i + 1), d = p(i + 2), f = (u: number, v: number, w: number, x: number): number => 0.5 * (2 * v + (w - u) * t + (2 * u - 5 * v + 4 * w - x) * t * t + (3 * v - u - 3 * w + x) * t ** 3);
    out.push({ x: f(a.x, b.x, c.x, d.x), z: f(a.z, b.z, c.z, d.z) });
  }
  out.push(points.at(-1)!);
  return out;
}
/** A line that keeps to the nearest of other lines wherever it comes within so many metres of one, so that two railways of one town are not drawn side by side. */
export function along(line: readonly Flat[], others: readonly (readonly Flat[])[], metres: number): Flat[] {
  return line.map((p) => {
    let best = metres, at = p;
    for (const o of others) for (let i = 1; i < o.length; i += 1) {
      const a = o[i - 1]!, b = o[i]!, dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / (dx * dx + dz * dz || 1))), x = a.x + dx * t, z = a.z + dz * t, d = Math.hypot(p.x - x, p.z - z);
      if (d < best) { best = d; at = { x, z }; }
    }
    return at;
  });
}
/** The same line with a point at least every so many metres. */
export function evenly(line: readonly Flat[], metres: number): Flat[] {
  const out: Flat[] = [line[0]!];
  for (let i = 1; i < line.length; i += 1) { const a = line[i - 1]!, b = line[i]!, n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / metres)); for (let k = 1; k <= n; k += 1) out.push({ x: a.x + ((b.x - a.x) * k) / n, z: a.z + ((b.z - a.z) * k) / n }); }
  return out;
}
