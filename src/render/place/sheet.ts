// Turns the cells of a place into smooth sheets for the GPU. A cell of 250 m is a square; nobody lives in a country of
// squares. Each kind is spread by a cubic spline, which rounds a corner and keeps a river one cell wide, and the shore
// of Mumbai comes from its own line. Pure: arrays in, arrays out.
import { CELL_METRES, heightAt, isInside, KIND, kindAt, type RealGround } from '../../ground/real';
import { metresOf, withinPlace, type Flat } from './frame';

/** Lines of a coast as src/ground/real/mumbai-coast.json has them: first a point, then steps, land on the left. */
export interface Coast { perDegree: number; window: readonly number[]; lines: readonly (readonly number[])[] }

export interface Sheet {
  /** Points of the sheet, and metres from one to the next. */
  cols: number;
  rows: number;
  step: number;
  /** Metres the sheet goes past the north-west corner of the place. */
  west: number;
  north: number;
  /** Town, trees, open land and marsh, as shares of 255. What is missing is field. */
  kinds: Uint8Array;
  /** Metres to the shore (above nought in the water), inside the border, people on a hectare of town, light on the slope. */
  facts: Float32Array;
  /** Metres above the lowest land of the place, by cell of the place; nought towards its edges. */
  heights: Float32Array;
}

/** Metres from the shore that the sheet tells apart. */
export const SHORE = 6000;
/** Share of a point that has to be water. Under a half, so that a river that goes across the corners of cells stays whole. */
const WET = 0.43;
/** Metres from the middle of a river to its bank. */
const BANK = 105;
/** How much higher than true hills are drawn. */
export const STEEP = 1.7;
/** Where the sun stands: from the south-west, so that what faces a player who looks north is lit. Of length one. */
export const SUN = unit(-0.62, 0.86, 0.5);
function unit(x: number, y: number, z: number): readonly [number, number, number] { const l = Math.hypot(x, y, z); return [x / l, y / l, z / l]; }

/** Spreads a layer of cells over a finer sheet with a cubic spline. */
export function spread(layer: Float32Array, cols: number, rows: number, by: number): Float32Array {
  const weights = Array.from({ length: by }, (_, k) => {
    const t = (k + 0.5) / by - 0.5, f = t < 0 ? t + 1 : t;
    return { from: t < 0 ? -2 : -1, w: [(1 - f) ** 3 / 6, (3 * f ** 3 - 6 * f ** 2 + 4) / 6, (-3 * f ** 3 + 3 * f ** 2 + 3 * f + 1) / 6, f ** 3 / 6] as const };
  });
  const wide = cols * by, half = new Float32Array(wide * rows), out = new Float32Array(wide * rows * by);
  const clamp = (v: number, most: number): number => (v < 0 ? 0 : v > most ? most : v);
  for (let x = 0; x < wide; x += 1) {
    const { from, w } = weights[x % by]!, c = Math.floor(x / by) + from;
    const a = clamp(c, cols - 1), b = clamp(c + 1, cols - 1), d = clamp(c + 2, cols - 1), e = clamp(c + 3, cols - 1);
    for (let y = 0; y < rows; y += 1) { const r = y * cols; half[y * wide + x] = layer[r + a]! * w[0] + layer[r + b]! * w[1] + layer[r + d]! * w[2] + layer[r + e]! * w[3]; }
  }
  for (let y = 0; y < rows * by; y += 1) {
    const { from, w } = weights[y % by]!, c = Math.floor(y / by) + from;
    const a = clamp(c, rows - 1) * wide, b = clamp(c + 1, rows - 1) * wide, d = clamp(c + 2, rows - 1) * wide, e = clamp(c + 3, rows - 1) * wide, o = y * wide;
    for (let x = 0; x < wide; x += 1) out[o + x] = half[a + x]! * w[0] + half[b + x]! * w[1] + half[d + x]! * w[2] + half[e + x]! * w[3];
  }
  return out;
}

/** Squares of the way to the nearest point where `at` is set, in points. Felzenszwalb and Huttenlocher, in two passes. */
function squares(at: Uint8Array, cols: number, rows: number): Float32Array {
  const FAR = 1e12, d = new Float32Array(cols * rows), n = Math.max(cols, rows), f = new Float64Array(n), v = new Int32Array(n), z = new Float64Array(n + 1);
  for (let i = 0; i < d.length; i += 1) d[i] = at[i] ? 0 : FAR;
  const pass = (start: number, step: number, count: number): void => {
    for (let i = 0; i < count; i += 1) f[i] = d[start + i * step]!;
    let k = 0;
    v[0] = 0; z[0] = -Infinity; z[1] = Infinity;
    for (let q = 1; q < count; q += 1) {
      let s = (f[q]! + q * q - f[v[k]!]! - v[k]! * v[k]!) / (2 * q - 2 * v[k]!);
      while (s <= z[k]!) { k -= 1; s = (f[q]! + q * q - f[v[k]!]! - v[k]! * v[k]!) / (2 * q - 2 * v[k]!); }
      k += 1; v[k] = q; z[k] = s; z[k + 1] = Infinity;
    }
    for (let q = 0, j = 0; q < count; q += 1) { while (z[j + 1]! < q) j += 1; d[start + q * step] = (q - v[j]!) ** 2 + f[v[j]!]!; }
  };
  for (let x = 0; x < cols; x += 1) pass(x, cols, rows);
  for (let y = 0; y < rows; y += 1) pass(y * cols, 1, cols);
  return d;
}

/** Metres to the line where a soft sheet passes a level: above nought inside. Right to a part of a point at the line itself. */
export function wayTo(soft: Float32Array, cols: number, rows: number, level: number, step: number, most: number): Float32Array {
  const within = Uint8Array.from(soft, (v) => (v > level ? 1 : 0)), without = within.map((v) => 1 - v);
  const out = squares(without, cols, rows), inn = squares(within, cols, rows);
  for (let y = 0, i = 0; y < rows; y += 1) for (let x = 0; x < cols; x += 1, i += 1) {
    let far = within[i] ? Math.sqrt(out[i]!) - 0.5 : 0.5 - Math.sqrt(inn[i]!);
    if (Math.abs(far) < 1.6) {
      const dx = (soft[i + (x < cols - 1 ? 1 : 0)]! - soft[i - (x > 0 ? 1 : 0)]!) / 2, dy = (soft[i + (y < rows - 1 ? cols : 0)]! - soft[i - (y > 0 ? cols : 0)]!) / 2, lean = Math.hypot(dx, dy);
      if (lean > 0.02) far = Math.max(-1.6, Math.min(1.6, (soft[i]! - level) / lean));
    }
    out[i] = Math.max(-most, Math.min(most, far * step));
  }
  return out;
}

/** Takes the kinks out of a field: each point with the eight round it. */
function eased(from: Float32Array, cols: number, rows: number): Float32Array {
  const half = new Float32Array(from.length), out = new Float32Array(from.length);
  for (let y = 0, i = 0; y < rows; y += 1) for (let x = 0; x < cols; x += 1, i += 1) half[i] = (from[i - (x > 0 ? 1 : 0)]! + 2 * from[i]! + from[i + (x < cols - 1 ? 1 : 0)]!) / 4;
  for (let y = 0, i = 0; y < rows; y += 1) for (let x = 0; x < cols; x += 1, i += 1) out[i] = (half[i - (y > 0 ? cols : 0)]! + 2 * half[i]! + half[i + (y < rows - 1 ? cols : 0)]!) / 4;
  return out;
}

/** The land of a coast as closed lines in the metres of a place. Lines that end at the window's edge are led round it with the land on the left. */
export function landOf(coast: Coast, g: RealGround): Flat[][] {
  const [west, south, east, north] = coast.window as [number, number, number, number], per = coast.perDegree;
  const wide = east - west, deep = north - south, all = 2 * (wide + deep);
  // How far round the window, against the clock from its south-west corner.
  const round = (x: number, y: number): number => { const s = Math.abs(y - south), e = Math.abs(x - east), n = Math.abs(y - north), w = Math.abs(x - west), m = Math.min(s, e, n, w); return m === s ? x - west : m === e ? wide + y - south : m === n ? wide + deep + east - x : 2 * wide + deep + north - y; };
  const corners: readonly (readonly [number, number, number])[] = [[wide, east, south], [wide + deep, east, north], [2 * wide + deep, west, north], [all, west, south]];
  const lines = coast.lines.map((line) => { const out: [number, number][] = []; for (let i = 0, x = 0, y = 0; i < line.length; i += 2) { x += line[i]!; y += line[i + 1]!; out.push([x, y]); } return out; });
  const isClosed = (l: [number, number][]): boolean => Math.hypot(l[0]![0] - l.at(-1)![0], l[0]![1] - l.at(-1)![1]) < 3;
  const closed = lines.filter(isClosed), open = lines.filter((l) => !isClosed(l)), starts = open.map((l) => round(...l[0]!));
  const used = new Set<number>();
  open.forEach((_, first) => {
    if (used.has(first)) return;
    const ring: [number, number][] = [];
    for (let k = first; !used.has(k);) {
      used.add(k);
      ring.push(...open[k]!);
      const from = round(...open[k]!.at(-1)!), ahead = (s: number): number => ((s - from) % all + all) % all;
      const next = starts.reduce((best, s, i) => (ahead(s) < ahead(starts[best]!) ? i : best), k);
      const till = next === k && starts.length === 1 ? ahead(starts[k]!) : ahead(starts[next]!);
      for (const [at, x, y] of [...corners].sort((a, b) => ahead(a[0]) - ahead(b[0]))) if (ahead(at) > 0 && ahead(at) < till) ring.push([x, y]);
      k = next;
    }
    closed.push(ring);
  });
  return closed.map((l) => l.map(([x, y]) => withinPlace(g, x / per, y / per)));
}

/** The share of each point of a sheet that lies within closed lines, where a line in a line is a hole. */
export function filled(rings: readonly (readonly Flat[])[], cols: number, rows: number, step: number, west: number, north: number): Float32Array {
  const out = new Float32Array(cols * rows), FINE = 3, cuts: number[][] = Array.from({ length: rows * FINE }, () => []);
  for (const ring of rings) for (let i = 0; i < ring.length; i += 1) {
    const a = ring[i]!, b = ring[(i + 1) % ring.length]!, ay = ((a.z + north) / step) * FINE - 0.5, by = ((b.z + north) / step) * FINE - 0.5;
    if (ay === by) continue;
    const ax = (a.x + west) / step, bx = (b.x + west) / step, [lo, hi] = ay < by ? [ay, by] : [by, ay];
    for (let y = Math.max(0, Math.ceil(lo)); y < hi && y < cuts.length; y += 1) cuts[y]!.push(ax + ((y - ay) / (by - ay)) * (bx - ax));
  }
  cuts.forEach((row, y) => {
    row.sort((a, b) => a - b);
    const o = Math.floor(y / FINE) * cols;
    for (let k = 0; k + 1 < row.length; k += 2) {
      const a = Math.max(0, row[k]!), b = Math.min(cols, row[k + 1]!);
      for (let x = Math.floor(a); x < b; x += 1) out[o + x] = out[o + x]! + (Math.min(b, x + 1) - Math.max(a, x)) / FINE;
    }
  });
  return out;
}

/** People on a hectare of town by cell: each quarter's people on the town cells nearest to it, closer together towards its middle. */
export function crowding(g: RealGround): Float32Array {
  const { cols, rows } = g, out = new Float32Array(cols * rows), own = new Int8Array(cols * rows).fill(-1), weight = new Float32Array(cols * rows), sums = new Float64Array(g.quarters.length);
  const q = g.quarters.map((x) => ({ x: metresOf(x.x), z: metresOf(x.y), people: x.people }));
  for (let y = 0, i = 0; y < rows; y += 1) for (let x = 0; x < cols; x += 1, i += 1) {
    if (kindAt(g, x, y) !== KIND.town) continue;
    let best = Infinity;
    for (let k = 0; k < q.length; k += 1) { const d = Math.hypot(q[k]!.x - (x + 0.5) * CELL_METRES, q[k]!.z - (y + 0.5) * CELL_METRES); if (d < best) { best = d; own[i] = k; } }
    weight[i] = 1 / (1 + (best / 3200) ** 2) + 0.12;
    if (isInside(g, x, y)) sums[own[i]!]! += weight[i]!; else weight[i] = weight[i]! * 0.6;
  }
  const HECTARES = (CELL_METRES * CELL_METRES) / 10_000;
  // Nobody counted the towns past the border. They are drawn like the edge of the nearest quarter, and as towns.
  for (let i = 0; i < out.length; i += 1) if (own[i]! >= 0) out[i] = Math.max(isInside(g, i % cols, Math.floor(i / cols)) ? 0 : 110, Math.min(1600, (q[own[i]!]!.people * weight[i]!) / Math.max(sums[own[i]!]!, 8) / HECTARES));
  return out;
}

/** Cells of water that the coast does not know: lakes and tanks. What hangs together with the sea is the coast's to draw. */
function lakes(g: RealGround, pad: readonly [number, number], land: Float32Array, by: number): Uint8Array {
  const { cols, rows } = g, out = new Uint8Array(cols * rows), seen = new Uint8Array(cols * rows), wide = (cols + 2 * pad[0]) * by;
  for (let s = 0; s < seen.length; s += 1) {
    if (seen[s] || kindAt(g, s % cols, Math.floor(s / cols)) !== KIND.water) continue;
    const all = [s];
    let sea = false;
    seen[s] = 1;
    for (let n = 0; n < all.length; n += 1) {
      const i = all[n]!, x = i % cols, y = Math.floor(i / cols);
      if (land[Math.floor((y + pad[1] + 0.5) * by) * wide + Math.floor((x + pad[0] + 0.5) * by)]! < 0.5) sea = true;
      for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        const a = x + dx, b = y + dy, j = b * cols + a;
        if (a >= 0 && b >= 0 && a < cols && b < rows && !seen[j] && kindAt(g, a, b) === KIND.water) { seen[j] = 1; all.push(j); }
      }
    }
    if (!sea) for (const i of all) out[i] = 1;
  }
  return out;
}

/** The sheets of a place. `by` is how many points a cell has each way, `pad` how many cells the sheet goes on past the data. */
export function sheetOf(g: RealGround, by: number, coast?: Coast, rivers: readonly (readonly Flat[])[] = []): Sheet {
  const pad: readonly [number, number] = coast ? padOf(g, coast) : [8, 8], { cols, rows } = g;
  const wide = cols + 2 * pad[0], deep = rows + 2 * pad[1], W = wide * by, D = deep * by, step = CELL_METRES / by, west = pad[0] * CELL_METRES, north = pad[1] * CELL_METRES;
  // Under water each cell takes the kind of the land beside it, so that a shore between cells has land up to the line.
  const kind = Int8Array.from({ length: cols * rows }, (_, i) => { const k = kindAt(g, i % cols, Math.floor(i / cols)); return k === KIND.water ? -1 : k; });
  for (let n = 0; n < 3; n += 1) {
    const was = kind.slice();
    for (let i = 0; i < kind.length; i += 1) if (was[i] === -1) for (const d of [1, -1, cols, -cols, cols + 1, cols - 1, 1 - cols, -1 - cols]) { const k = was[i + d]; if (k !== undefined && k >= 0 && Math.abs((i % cols) - ((i + d + cols) % cols)) <= 1) { kind[i] = k; break; } }
  }
  const padded = (of: (i: number, x: number, y: number) => number): Float32Array => {
    const out = new Float32Array(wide * deep);
    for (let y = 0, i = 0; y < rows; y += 1) for (let x = 0; x < cols; x += 1, i += 1) out[(y + pad[1]) * wide + x + pad[0]] = of(i, x, y);
    return out;
  };
  const kinds = new Uint8Array(W * D * 4);
  [KIND.town, KIND.trees, KIND.open, KIND.marsh].forEach((k, c) => { const s = spread(padded((i) => (kind[i] === k ? 1 : 0)), wide, deep, by); for (let i = 0; i < s.length; i += 1) kinds[i * 4 + c] = Math.round(s[i]! * 255); });

  let wet: Float32Array;
  if (coast) {
    const land = filled(landOf(coast, g), W, D, step, west, north), own = lakes(g, pad, land, by), inner = spread(padded((i) => own[i]!), wide, deep, by);
    wet = land;
    for (let i = 0; i < wet.length; i += 1) wet[i] = Math.max(1 - land[i]!, inner[i]! > 0 ? Math.min(1, inner[i]! + 0.5 - WET) : 0);
  } else wet = spread(padded((_, x, y) => (kindAt(g, x, y) === KIND.water ? 1 : 0)), wide, deep, by);
  // A river keeps its width where the cells lost it.
  for (const line of rivers) for (let k = 1; k < line.length; k += 1) {
    const a = line[k - 1]!, b = line[k]!, HALF = BANK, lo = (u: number, v: number, o: number, most: number): number => Math.max(0, Math.min(most, Math.floor((Math.min(u, v) + o - HALF * 2) / step))), hi = (u: number, v: number, o: number, most: number): number => Math.max(0, Math.min(most, Math.ceil((Math.max(u, v) + o + HALF * 2) / step)));
    for (let y = lo(a.z, b.z, north, D); y < hi(a.z, b.z, north, D); y += 1) for (let x = lo(a.x, b.x, west, W); x < hi(a.x, b.x, west, W); x += 1) {
      const px = (x + 0.5) * step - west, pz = (y + 0.5) * step - north, dx = b.x - a.x, dz = b.z - a.z, t = Math.max(0, Math.min(1, ((px - a.x) * dx + (pz - a.z) * dz) / (dx * dx + dz * dz || 1))), d = Math.hypot(a.x + dx * t - px, a.z + dz * t - pz);
      wet[y * W + x] = Math.max(wet[y * W + x]!, Math.min(1, WET + (HALF - d) / 260));
    }
  }
  const shore = eased(eased(wayTo(wet, W, D, coast ? 0.5 : WET, step, SHORE), W, D), W, D);
  const inside = spread(padded((_, x, y) => (isInside(g, x, y) ? 1 : 0)), wide, deep, by);
  const crowds = crowding(g), crowd = spread(padded((i) => crowds[i]!), wide, deep, by), towns = spread(padded((i) => (crowds[i]! > 0 ? 1 : 0)), wide, deep, by);

  const low = lowestOf(g), heights = Float32Array.from({ length: cols * rows }, (_, i) => {
    const x = i % cols, y = Math.floor(i / cols), edge = Math.min(x, y, cols - 1 - x, rows - 1 - y) / 10;
    return Math.max(0, heightAt(g, x, y) - low) * smooth(edge);
  });
  const high = spread(padded((i) => heights[i]!), wide, deep, by), facts = new Float32Array(W * D * 4);
  for (let y = 0, i = 0; y < D; y += 1) for (let x = 0; x < W; x += 1, i += 1) {
    const dx = ((high[i + (x < W - 1 ? 1 : 0)]! - high[i - (x > 0 ? 1 : 0)]!) / (2 * step)) * STEEP, dz = ((high[i + (y < D - 1 ? W : 0)]! - high[i - (y > 0 ? W : 0)]!) / (2 * step)) * STEEP, l = Math.hypot(dx, 1, dz);
    facts[i * 4] = shore[i]!;
    facts[i * 4 + 1] = inside[i]!;
    facts[i * 4 + 2] = towns[i]! > 0.02 ? crowd[i]! / towns[i]! : 0;
    // One on the flat.
    facts[i * 4 + 3] = Math.max(0, (-dx * SUN[0] + SUN[1] - dz * SUN[2]) / l) / SUN[1];
  }
  return { cols: W, rows: D, step, west, north, kinds, facts, heights };
}
const smooth = (t: number): number => { const c = Math.max(0, Math.min(1, t)); return c * c * (3 - 2 * c); };
/** The height that a place is measured from: five cells in a hundred of its dry land lie lower. By the sea it is the sea. */
export function lowestOf(g: RealGround): number {
  const all: number[] = [];
  for (let y = 0; y < g.rows; y += 1) for (let x = 0; x < g.cols; x += 1) if (kindAt(g, x, y) !== KIND.water) all.push(heightAt(g, x, y));
  all.sort((a, b) => a - b);
  const low = all[Math.floor(all.length / 20)] ?? 0;
  return low < 12 ? 0 : low;
}
/** Cells from the data to the edge of the coast's window, the wider of the two ways. */
function padOf(g: RealGround, coast: Coast): readonly [number, number] {
  const [west, south, east, north] = coast.window as [number, number, number, number], a = withinPlace(g, west / coast.perDegree, north / coast.perDegree), b = withinPlace(g, east / coast.perDegree, south / coast.perDegree);
  return [Math.max(8, Math.floor(Math.min(-a.x, b.x - g.cols * CELL_METRES) / CELL_METRES)), Math.max(8, Math.floor(Math.min(-a.z, b.z - g.rows * CELL_METRES) / CELL_METRES))];
}
