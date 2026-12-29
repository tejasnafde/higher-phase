// Land with height. A ground gives a height for each of its cells; from that
// comes one smooth surface with everything cut into it that people and water
// cut: beds of rivers, level plots, roads and tracks that climb gently, pits
// and tips. The surface is a mesh of cells, each cut as finely as it needs, and
// `at` gives the height of that mesh to a hair, so that what stands on it
// stands. All in metres from the ground's north-west corner; nought is the
// water. Pure: nothing here knows the GPU.
import type { Rect } from './place';

type P2 = readonly [x: number, z: number];

/** A level piece of ground with a bank round it. */
export interface Pad { rect: Rect; y: number; /** Metres over which it runs out into the land. */ soft: number }
/** A way with a height at each of its points, wide enough for what runs on it. */
export interface Cutting { pts: readonly P2[]; y: readonly number[]; half: number }
/** A hole with benches, or a heap with flanks. */
export interface Dig { rect: Rect; deep: number; heap: boolean }

/** What of its own a piece of land is made of: a paint over the green and the soil, and how far it goes. */
export interface Skin { colour: readonly [number, number, number]; share: number; /** 1 where it is terraced. */ benches: number; /** 1 where it has been dug: benches of bare rock with sharp edges. */ dug?: number }

export interface ReliefPlan {
  /** Cells the surface covers, from the first to the one past the last. */
  x0: number; y0: number; x1: number; y1: number;
  cell: number;
  /** The land before anybody touched it. */
  base(x: number, z: number): number;
  /** 0 on dry land to 1 far out in water; the shore is where it is a half. */
  wet(x: number, z: number): number;
  /** Metres the bank stands over the water. */
  bank: number;
  pads: readonly Pad[];
  ways: readonly Cutting[];
  digs: readonly Dig[];
  skin(x: number, z: number, y: number): Skin;
  /** How finely a cell may be cut at most: 16 near by, less far out. */
  finest(x: number, y: number): number;
}

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);
export const ease = (a: number, b: number, v: number): number => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

/** A smooth number from -1 to 1 for a place. */
export function noise(x: number, z: number, salt: number): number {
  const [ix, iz] = [Math.floor(x), Math.floor(z)];
  const [fx, fz] = [x - ix, z - iz];
  const h = (a: number, b: number): number => { let n = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(salt, 1274126177); n = Math.imul(n ^ (n >>> 13), 1274126177); return ((n ^ (n >>> 16)) >>> 0) / 2147483648 - 1; };
  const [u, v] = [fx * fx * fx * (fx * (fx * 6 - 15) + 10), fz * fz * fz * (fz * (fz * 6 - 15) + 10)];
  const [a, b, c, d] = [h(ix, iz), h(ix + 1, iz), h(ix, iz + 1), h(ix + 1, iz + 1)];
  return a + (b - a) * u + (c - a) * v + (a - b - c + d) * u * v;
}
/** Sharp crests and rounded gullies, 0 to 1. */
export function ridges(x: number, z: number, salt: number): number {
  let [sum, size, all, last] = [0, 1, 0, 1];
  for (let o = 0; o < 4; o += 1) {
    const r = 1 - Math.abs(noise(x, z, salt + o));
    const n = r * r * last;
    sum += n * size; all += size; last = clamp(n * 1.6, 0, 1);
    [x, z] = [x * 1.7 + z * 1.05 + 3.1, z * 1.7 - x * 1.05 + 7.7];
    size *= 0.5;
  }
  return sum / all;
}

/** Metres from a rectangle, 0 within it. */
const off = (r: Rect, x: number, z: number): number => Math.hypot(Math.max(r.x0 - x, 0, x - r.x1), Math.max(r.z0 - z, 0, z - r.z1));
/** Metres to the edge from within, with the corners rounded. */
const into = (r: Rect, x: number, z: number, round: number): number => {
  const [a, b] = [Math.min(x - r.x0, r.x1 - x), Math.min(z - r.z0, r.z1 - z)];
  if (a >= round || b >= round) return Math.min(a, b);
  return round - Math.hypot(round - a, round - b);
};

/** Squares of a list of things, each noted in every square it may be asked for from. */
class Near<T> {
  private readonly at = new Map<number, T[]>();
  constructor(private readonly size: number) {}
  private key(i: number, k: number): number { return (i + 4096) * 16384 + k + 4096; }
  add(x0: number, z0: number, x1: number, z1: number, one: T): void {
    const s = this.size;
    for (let i = Math.floor(x0 / s); i <= Math.floor(x1 / s); i += 1) for (let k = Math.floor(z0 / s); k <= Math.floor(z1 / s); k += 1) { const key = this.key(i, k); const list = this.at.get(key); if (list) list.push(one); else this.at.set(key, [one]); }
  }
  get(x: number, z: number): readonly T[] { return this.at.get(this.key(Math.floor(x / this.size), Math.floor(z / this.size))) ?? NONE; }
}
const NONE: readonly never[] = [];
interface Leg { ax: number; az: number; bx: number; bz: number; ya: number; yb: number; half: number }

/** The surface before it is cut into faces: any point can be asked for. */
export class Field {
  private readonly pads = new Near<Pad>(100);
  private readonly legs = new Near<Leg>(25);
  private readonly digs = new Near<Dig>(100);
  /** How far a way may shape the land beside it. */
  static readonly BESIDE = 52;
  constructor(private readonly plan: Omit<ReliefPlan, 'ways' | 'skin' | 'finest'> & { ways: readonly Cutting[] }) {
    for (const p of plan.pads) this.pads.add(p.rect.x0 - p.soft, p.rect.z0 - p.soft, p.rect.x1 + p.soft, p.rect.z1 + p.soft, p);
    for (const d of plan.digs) this.digs.add(d.rect.x0, d.rect.z0, d.rect.x1, d.rect.z1, d);
    for (const w of plan.ways) for (let i = 1; i < w.pts.length; i += 1) {
      const [a, b] = [w.pts[i - 1] as P2, w.pts[i] as P2];
      const r = w.half + Field.BESIDE;
      if (Math.max(a[0], b[0]) + r < plan.x0 * plan.cell || Math.min(a[0], b[0]) - r > plan.x1 * plan.cell || Math.max(a[1], b[1]) + r < plan.y0 * plan.cell || Math.min(a[1], b[1]) - r > plan.y1 * plan.cell) continue;
      this.legs.add(Math.min(a[0], b[0]) - r, Math.min(a[1], b[1]) - r, Math.max(a[0], b[0]) + r, Math.max(a[1], b[1]) + r, { ax: a[0], az: a[1], bx: b[0], bz: b[1], ya: w.y[i - 1] as number, yb: w.y[i] as number, half: w.half });
    }
  }
  at(x: number, z: number): number {
    const { plan } = this;
    let h = plan.base(x, z);
    // Pits and tips are older than the roads round them and younger than the hill.
    for (const d of this.digs.get(x, z)) {
      const e = into(d.rect, x, z, 60) + noise(x / 47, z / 47, 5) * 5;
      if (e <= 0) continue;
      if (d.heap) h += Math.min(d.deep, e * 0.6) * (1 + 0.05 * noise(x / 31, z / 31, 6));
      else {
        // The benches wind down like a screw, which is how the lorries get out.
        const turn = Math.atan2(z - (d.rect.z0 + d.rect.z1) / 2, x - (d.rect.x0 + d.rect.x1) / 2) / (Math.PI * 2);
        const [run, fall] = [27, 9.5];
        const s = Math.max(0, e - 4) / run + (turn + 0.5) * ease(8, 60, e);
        h -= Math.min(d.deep, fall * (Math.floor(s) + ease(0.5, 0.95, s - Math.floor(s))));
      }
    }
    // Plots are level, and the more firmly so the nearer one comes.
    let [sum, weight] = [0, 0];
    for (const p of this.pads.get(x, z)) { const w = 1 - ease(0, 1, off(p.rect, x, z) / p.soft); if (w <= 0) continue; const k = w > 0.9999 ? 1e7 : w / (1 - w); sum += p.y * k; weight += k; }
    const wet = plan.wet(x, z);
    if (weight > 0) h = (h + sum) / (1 + weight);
    // Down to the water, and under it.
    if (wet > 0.06 && weight < 1e6) {
      h = h + (Math.min(h, plan.bank) - h) * ease(0.06, 0.4, wet);
      if (wet > 0.4) h -= (wet - 0.4) * plan.bank * 10;
      h = Math.max(h, -3.2);
    }
    [sum, weight] = [0, 0];
    // Where one builds the land stays level, whatever a road beside it does; only its shoulder comes over the edge.
    let free = 1;
    for (const p of this.pads.get(x, z)) if (off(p.rect, x, z) === 0) free = Math.min(free, 1 - ease(0, 7, into(p.rect, x, z, 0)));
    if (free > 0) for (const l of this.legs.get(x, z)) {
      const [dx, dz] = [l.bx - l.ax, l.bz - l.az];
      const t = clamp(((x - l.ax) * dx + (z - l.az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const d = Math.hypot(x - l.ax - dx * t, z - l.az - dz * t) - l.half;
      if (d >= Field.BESIDE) continue;
      const y = l.ya + (l.yb - l.ya) * t;
      // Over water the way is a bridge, and the land does not come up to it.
      if (wet > 0.4) continue;
      const run = clamp(7 + Math.abs(y - h) * 1.9, 7, Field.BESIDE);
      const w = free * (1 - ease(0, 1, d / run));
      if (w <= 0) continue;
      const k = w > 0.9999 ? 1e4 : Math.min(1e4, w / (1 - w));
      sum += y * k; weight += k;
    }
    if (weight > 0) h = (h * 1 + sum) / (1 + weight);
    return h;
  }
}

/** One cell as it is cut: how many squares along a side, and where its corners' heights begin. */
interface Cut { n: number; from: number }
/** Metres a face may lie off the true surface near by; further out it may be more. */
const TRUE = 0.3;

export interface ReliefMesh { pos: Float32Array; nor: Int8Array; tone: Uint8Array; bend: Uint8Array; index: Uint32Array; /** Patches, each a run of the index, with the ball it lies in: its middle and how far it reaches. */ patches: { start: number; count: number; ball: readonly [number, number, number, number] }[] }

export class Relief {
  private readonly cuts: Cut[] = [];
  private readonly heights: number[] = [];
  private readonly wide: number;
  readonly field: Field;
  constructor(readonly plan: ReliefPlan) {
    this.field = new Field(plan);
    this.wide = plan.x1 - plan.x0;
    for (let y = plan.y0; y < plan.y1; y += 1) for (let x = plan.x0; x < plan.x1; x += 1) this.cut(x, y);
  }
  private cut(cx: number, cy: number): void {
    const { cell, finest } = this.plan;
    const most = finest(cx, cy);
    const [ox, oz] = [cx * cell, cy * cell];
    // Asked for once each, however often a coarser cut looks at the same corner.
    const side = most + 1;
    const got = new Float64Array(side * side).fill(Number.NaN);
    const high = (i: number, k: number): number => { const at = k * side + i; let v = got[at] as number; if (Number.isNaN(v)) { v = this.field.at(ox + (i * cell) / most, oz + (k * cell) / most); got[at] = v; } return v; };
    const allow = TRUE * (most >= 8 ? 1 : 8);
    let n = most >= 8 ? 2 : 1;
    for (; n < most; n *= 2) {
      // The next finer cut's corners against this one's faces.
      const s = most / n;
      const h = s / 2;
      let worst = 0;
      for (let k = 0; k < n && worst <= allow; k += 1) for (let i = 0; i < n; i += 1) {
        const [a, b, c, d] = [high(i * s, k * s), high(i * s + s, k * s), high(i * s, k * s + s), high(i * s + s, k * s + s)];
        worst = Math.max(worst, Math.abs(high(i * s + h, k * s) - (a + b) / 2), Math.abs(high(i * s, k * s + h) - (a + c) / 2), Math.abs(high(i * s + h, k * s + h) - (b + c) / 2), Math.abs(high(i * s + s, k * s + h) - (b + d) / 2), Math.abs(high(i * s + h, k * s + s) - (c + d) / 2));
        if (worst > allow) break;
      }
      if (worst <= allow) break;
    }
    this.cuts.push({ n, from: this.heights.length });
    const s = most / n;
    for (let k = 0; k <= n; k += 1) for (let i = 0; i <= n; i += 1) this.heights.push(high(i * s, k * s));
  }
  /** The highest point of it. */
  get top(): number { return this.heights.reduce((n, h) => Math.max(n, h), 0); }
  private of(cx: number, cy: number): Cut | null { const { x0, y0, x1, y1 } = this.plan; return cx < x0 || cy < y0 || cx >= x1 || cy >= y1 ? null : (this.cuts[(cy - y0) * this.wide + cx - x0] as Cut); }
  /** How many squares a cell is cut into along each side; 1 outside. */
  finely(cx: number, cy: number): number { return this.of(cx, cy)?.n ?? 1; }
  /** The height of the drawn land at a point; 0 outside of it. */
  at(x: number, z: number): number {
    const { cell } = this.plan;
    const [cx, cy] = [Math.floor(x / cell), Math.floor(z / cell)];
    const cut = this.of(cx, cy);
    if (!cut) return 0;
    const { n, from } = cut;
    const [u, v] = [(x / cell - cx) * n, (z / cell - cy) * n];
    const [i, k] = [Math.min(n - 1, Math.floor(u)), Math.min(n - 1, Math.floor(v))];
    const [fu, fv] = [u - i, v - k];
    const w = n + 1;
    const h = this.heights;
    const b = h[from + k * w + i + 1] as number;
    const c = h[from + (k + 1) * w + i] as number;
    // Each square is two faces that meet from its north-east to its south-west corner.
    if (fu + fv <= 1) { const a = h[from + k * w + i] as number; return a + (b - a) * fu + (c - a) * fv; }
    const d = h[from + (k + 1) * w + i + 1] as number;
    return d + (c - d) * (1 - fu) + (b - d) * (1 - fv);
  }
  /** The way the land leans there: metres it rises for each to the east and to the south. */
  lean(x: number, z: number, e = 4): P2 { return [(this.at(x + e, z) - this.at(x - e, z)) / (2 * e), (this.at(x, z + e) - this.at(x, z - e)) / (2 * e)]; }
  /** Where a ray first meets the land, as a share of its way from `from` along `to`; null when it does not within `far` metres. */
  meet(from: readonly [number, number, number], to: readonly [number, number, number], far: number): number | null {
    let last = 0;
    for (let t = 0; t <= far;) {
      const [x, y, z] = [from[0] + to[0] * t, from[1] + to[1] * t, from[2] + to[2] * t];
      const over = y - this.at(x, z);
      if (over <= 0) {
        let [a, b] = [last, t];
        for (let i = 0; i < 24; i += 1) { const m = (a + b) / 2; if (from[1] + to[1] * m - this.at(from[0] + to[0] * m, from[2] + to[2] * m) > 0) a = m; else b = m; }
        return (a + b) / 2;
      }
      last = t;
      // Slopes are seldom steeper than one to one, so half of the height above ground is a safe step.
      t += Math.max(1.5, over * 0.5);
    }
    return null;
  }
  /** The surface as faces, with a hem where a finely cut cell meets a coarse one. In metres of the scene, moved by where the ground lies. */
  mesh(ox: number, oz: number, patch = 28): ReliefMesh {
    const { x0, y0, x1, y1, cell, skin } = this.plan;
    const pos: number[] = [];
    const nor: number[] = [];
    const tone: number[] = [];
    const bend: number[] = [];
    const index: number[] = [];
    const patches: ReliefMesh['patches'] = [];
    const corner = (x: number, z: number, y: number): number => {
      const at = pos.length / 3;
      // Of the drawn surface, but always over the same span, so that neighbours agree however they are cut.
      const s = skin(x, z, y);
      const [gx, gz] = this.lean(x, z, s.dug ? cell / 26 : cell / 11);
      const l = Math.hypot(gx, gz, 1);
      pos.push(x + ox, y, z + oz);
      nor.push((-gx / l) * 127, 127 / l, (-gz / l) * 127, 0);
      tone.push(s.colour[0], s.colour[1], s.colour[2], 0);
      bend.push(s.benches * 255, (s.dug ?? 0) * 255, s.share * 255, 255);
      return at;
    };
    for (let py = y0; py < y1; py += patch) for (let px = x0; px < x1; px += patch) {
      const start = index.length;
      for (let cy = py; cy < Math.min(y1, py + patch); cy += 1) for (let cx = px; cx < Math.min(x1, px + patch); cx += 1) {
        const { n, from } = this.of(cx, cy) as Cut;
        const first = pos.length / 3;
        const s = cell / n;
        for (let k = 0; k <= n; k += 1) for (let i = 0; i <= n; i += 1) corner(cx * cell + i * s, cy * cell + k * s, this.heights[from + k * (n + 1) + i] as number);
        for (let k = 0; k < n; k += 1) for (let i = 0; i < n; i += 1) { const a = first + k * (n + 1) + i; index.push(a, a + n + 1, a + 1, a + 1, a + n + 1, a + n + 2); }
        // The hem hangs from the side that has more corners.
        for (const [dx, dy, a, b] of [[0, -1, 0, 1], [0, 1, n * (n + 1), 1], [-1, 0, 0, n + 1], [1, 0, n, n + 1]] as const) {
          const next = this.of(cx + dx, cy + dy);
          if (!next || next.n >= n) continue;
          const flip = dy === 1 || dx === -1;
          for (let i = 0; i < n; i += 1) {
            const [p, q] = [first + a + i * b, first + a + (i + 1) * b];
            const at = pos.length / 3;
            for (const v of [p, q]) {
              // It reaches down to where the neighbour's coarser edge lies, and a little past it.
              const [vx, vy, vz] = [(pos[v * 3] as number) - ox, pos[v * 3 + 1] as number, (pos[v * 3 + 2] as number) - oz];
              pos.push(vx + ox, Math.min(vy, this.at(vx + dx * 0.02, vz + dy * 0.02)) - 0.8, vz + oz);
              for (let c = 0; c < 4; c += 1) { nor.push(nor[v * 4 + c] as number); tone.push(tone[v * 4 + c] as number); bend.push(bend[v * 4 + c] as number); } }
            if (flip) index.push(p, at, q, q, at, at + 1); else index.push(p, q, at, q, at + 1, at);
          }
        }
      }
      const [x, z] = [(px + Math.min(x1, px + patch)) / 2, (py + Math.min(y1, py + patch)) / 2];
      let [lo, hi] = [Infinity, -Infinity];
      for (let i = start; i < index.length; i += 1) { const y = pos[(index[i] as number) * 3 + 1] as number; if (y < lo) lo = y; if (y > hi) hi = y; }
      patches.push({ start, count: index.length - start, ball: [x * cell + ox, (lo + hi) / 2, z * cell + oz, Math.hypot((Math.min(x1, px + patch) - px) * cell, (Math.min(y1, py + patch) - py) * cell, hi - lo) / 2] });
    }
    return { pos: new Float32Array(pos), nor: new Int8Array(nor), tone: new Uint8Array(tone), bend: new Uint8Array(bend), index: new Uint32Array(index), patches };
  }
}

/**
 * Heights along a way over land: it follows the land, but smoothly, climbs no steeper than it may, and goes through
 * the points that are held. `least` lifts it, over water.
 */
export function graded(land: readonly number[], every: number, calm: number, slope: number, held: ReadonlyMap<number, number>, least: (i: number) => number = () => -Infinity): number[] {
  const n = land.length;
  let y = [...land];
  // A running mean three times over is as good as a bell.
  for (let pass = 0; pass < 3; pass += 1) {
    const sum = [0];
    for (const v of y) sum.push((sum[sum.length - 1] as number) + v);
    y = y.map((_, i) => { const r = Math.min(calm, i, n - 1 - i); return ((sum[i + r + 1] as number) - (sum[i - r] as number)) / (r * 2 + 1); });
  }
  const pins = [...held.entries()].filter(([i]) => i >= 0 && i < n).sort((a, b) => a[0] - b[0]);
  if (pins.length > 0) {
    const gap = pins.map(([i, v]) => v - (y[i] as number));
    let p = 0;
    y = y.map((v, i) => {
      while (p < pins.length - 1 && i > (pins[p + 1] as [number, number])[0]) p += 1;
      const [a, b] = [pins[p] as [number, number], pins[Math.min(pins.length - 1, p + 1)] as [number, number]];
      if (i <= a[0] || a === b) return v + (gap[p] as number);
      const t = (i - a[0]) / (b[0] - a[0]);
      return v + (gap[p] as number) * (1 - t) + (gap[p + 1] as number) * t;
    });
  }
  const step = slope * every;
  // Too steep a climb is split between a cutting above and a bank below.
  const [up, down] = [[...y], [...y]];
  for (let i = 1; i < n; i += 1) { up[i] = Math.max(up[i] as number, (up[i - 1] as number) - step); down[i] = Math.min(down[i] as number, (down[i - 1] as number) + step); }
  for (let i = n - 2; i >= 0; i -= 1) { up[i] = Math.max(up[i] as number, (up[i + 1] as number) - step); down[i] = Math.min(down[i] as number, (down[i + 1] as number) + step); }
  // The way up to a bridge is as gentle as the rest.
  const ramp = y.map((_, i) => least(i));
  for (let i = 1; i < n; i += 1) ramp[i] = Math.max(ramp[i] as number, (ramp[i - 1] as number) - step);
  for (let i = n - 2; i >= 0; i -= 1) ramp[i] = Math.max(ramp[i] as number, (ramp[i + 1] as number) - step);
  return up.map((v, i) => Math.max((v + (down[i] as number)) / 2, ramp[i] as number));
}
