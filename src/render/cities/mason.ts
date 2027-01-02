// The mason of the cities. Everything that stands in a town is laid here out of flat faces of four corners, in metres, with y up
// and the front to the south (+z). A maker runs twice: once for near by, once for far off (`m.near` is false), so that both
// forms come from one text. Pure of any GPU.
import { chance, type Chance } from '../chance';

export type P3 = readonly [x: number, y: number, z: number];

/** What a face is made of. The number is the one the shader knows (`glsl.ts`). */
export const FINISH = {
  plain: 0, plaster: 1, brick: 2, concrete: 3, sheet: 4, tile: 5, thatch: 6, boards: 7, glass: 8, patched: 9, leaf: 10, felt: 11,
  stone: 12, lattice: 13, sign: 14, rail: 15, bark: 16, panel: 17, slate: 18, frond: 19, planks: 20,
} as const;
export type Finish = keyof typeof FINISH;

/** A paint is a colour, or one of the four inks that each building gets for itself from its place. */
export type Ink = 'wall' | 'roof' | 'trim' | 'accent';
const INKS: readonly Ink[] = ['wall', 'roof', 'trim', 'accent'];
export type Paint = Ink | `#${string}`;

/** A wall with windows, floor by floor. Sizes in metres; the mason stretches bays and floors so that whole ones fit. */
export interface Front {
  /** From window to window, and from floor to floor. */
  bay: number; storey: number;
  /** The window: across, high, and over the floor. */
  w: number; h: number; sill?: number;
  pane?: `#${string}`; frame?: `#${string}`;
  /** Metres of the frame, and panes across and up in one window. */
  edge?: number; panes?: readonly [number, number];
  /** How round the head is: 0 straight, 1 a half circle. */
  arch?: number;
  /** Share of windows with shutters beside them, and of those that are shut. They take the accent. */
  shutters?: number; shut?: number;
  /** A ledge over each window, a moulding at each floor, a rail before the lower part: metres high. */
  brow?: number; band?: number; rail?: number;
  /** Share of bays that have a window at all. */
  odds?: number;
  /** A box of a cooler or a cage under this share of windows. */
  boxes?: number;
}
/** The fronts a stock uses, for the table of the shader. Nought is no front. */
export class Fronts {
  readonly list: Front[] = [];
  private readonly known = new Map<string, number>();
  numberOf(f: Front): number {
    const key = JSON.stringify(f);
    let n = this.known.get(key);
    if (n === undefined) { this.list.push(f); n = this.list.length; this.known.set(key, n); if (n > 2047) throw new Error('more than 2047 fronts in one place'); }
    return n;
  }
}

/** Numbers in one face: four corners with their place across, four leanings, paint, finish. Written by `Stock` into the texture. */
export const FACE = 32;
const cm = (v: number): number => Math.round(v * 100);
const byte = (v: number): number => Math.max(-127, Math.min(127, Math.round(v * 127)));
/** A direction as two bytes on the eight faces of an octahedron. */
function oct(x: number, y: number, z: number): number {
  const s = Math.abs(x) + Math.abs(y) + Math.abs(z) || 1;
  let a = x / s, b = z / s;
  if (y < 0) { const t = a; a = (1 - Math.abs(b)) * (t < 0 ? -1 : 1); b = (1 - Math.abs(t)) * (b < 0 ? -1 : 1); }
  return (byte(a) << 8) | (byte(b) & 255);
}

export class Mason {
  /** The faces so far, 32 numbers of 16 bits each. */
  readonly faces: number[] = [];
  readonly r: Chance;
  high = 0;
  /** How far it reaches from its middle, east and west, south and north. */
  reach: [number, number] = [0, 0];
  private colour: readonly [number, number, number, number] = [255, 255, 255, 1];
  private finish: number = 0;
  private front: Front | null = null;
  private m: readonly number[] = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0];
  /** `unit` is how many metres one metre of the drawing stands for, for what is larger than 300 m. */
  constructor(readonly near: boolean, seed = 1, readonly unit = 1, private readonly fronts = new Fronts()) { this.r = chance(seed); }
  get count(): number { return this.faces.length / FACE; }

  /** Paints what follows. `shade` makes it darker or lighter. */
  paint(colour: Paint, finish: Finish = 'plain', front: Front | null = null, shade = 1): this {
    const k = INKS.indexOf(colour as Ink), c = (v: number): number => Math.max(0, Math.min(255, Math.round(v)));
    this.colour = k >= 0 ? [c(128 * shade), c(128 * shade), c(128 * shade), k + 1] : [c(parseInt(colour.slice(1, 3), 16) * shade), c(parseInt(colour.slice(3, 5), 16) * shade), c(parseInt(colour.slice(5, 7), 16) * shade), 0];
    this.finish = FINISH[finish]; this.front = front;
    return this;
  }
  /** Works in a frame of its own: moved, then turned by degrees about y, then leaned about x. */
  within(x: number, y: number, z: number, turn: number, work: (m: this) => void, lean = 0): this {
    const was = this.m, a = (turn * Math.PI) / 180, b = (lean * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const n = [ca, -sa * sb, -sa * cb, x, 0, cb, -sb, y, sa, ca * sb, ca * cb, z], out: number[] = [];
    for (let i = 0; i < 3; i += 1) for (let j = 0; j < 4; j += 1) out.push(was[i * 4]! * n[j]! + was[i * 4 + 1]! * n[4 + j]! + was[i * 4 + 2]! * n[8 + j]! + (j === 3 ? was[i * 4 + 3]! : 0));
    this.m = out;
    work(this);
    this.m = was;
    return this;
  }
  private put(p: P3): P3 { const m = this.m, [x, y, z] = p; return [m[0]! * x + m[1]! * y + m[2]! * z + m[3]!, m[4]! * x + m[5]! * y + m[6]! * z + m[7]!, m[8]! * x + m[9]! * y + m[10]! * z + m[11]!]; }
  private aim(p: P3): P3 { const m = this.m, [x, y, z] = p; return [m[0]! * x + m[1]! * y + m[2]! * z, m[4]! * x + m[5]! * y + m[6]! * z, m[8]! * x + m[9]! * y + m[10]! * z]; }

  /** A face by its corners, against the clock seen from outside: first the foot from left to right, then the head back. `round` gives the leaning of each corner. */
  quad(a: P3, b: P3, c: P3, d: P3, round?: readonly [P3, P3, P3, P3]): this {
    const len = (p: P3, q: P3): number => Math.hypot(q[0] - p[0], q[1] - p[1], q[2] - p[2]);
    const P = [a, b, c, d].map((p) => this.put(p));
    const e = [b[0] - a[0], b[1] - a[1], b[2] - a[2]] as const, g = [c[0] - a[0], c[1] - a[1], c[2] - a[2]] as const, h = [d[0] - b[0], d[1] - b[1], d[2] - b[2]] as const;
    let n: P3 = [g[1] * h[2] - g[2] * h[1], g[2] * h[0] - g[0] * h[2], g[0] * h[1] - g[1] * h[0]];
    const l = Math.hypot(...n);
    if (l < 1e-9) return this;
    n = [n[0] / l, n[1] / l, n[2] / l];
    const wide = Math.max(len(a, b), len(d, c)), tall = Math.max(len(a, d), len(b, c)), lean = (round ?? [n, n, n, n]).map((v) => oct(...this.aim(v)));
    let us: number[], v0 = 0, v1 = cm(tall);
    const f = this.front;
    if (f) {
      const bays = Math.max(1, Math.round(wide / f.bay)), floors = Math.max(1, Math.round(tall / f.storey));
      us = [0, bays * 256, bays * 256, 0]; v1 = floors * 256;
    } else {
      // Where a face narrows to its head its pattern must not spread: each corner keeps its own place along the foot.
      const on = (p: P3): number => cm(((p[0] - a[0]) * e[0] + (p[1] - a[1]) * e[1] + (p[2] - a[2]) * e[2]) / (len(a, b) || 1));
      us = len(a, b) > 1e-6 ? [0, cm(len(a, b)), on(c), on(d)] : [0, 0, cm(len(d, c)), 0];
      if (!round && Math.abs(n[1]) < 0.3) { v0 = cm(a[1]); v1 = v0 + cm(tall); }
    }
    for (let k = 0; k < 4; k += 1) {
      const p = P[k]!;
      this.faces.push(cm(p[0] / this.unit), cm(p[1] / this.unit), cm(p[2] / this.unit), us[k]!);
      this.high = Math.max(this.high, p[1]);
      this.reach = [Math.max(this.reach[0], Math.abs(p[0])), Math.max(this.reach[1], Math.abs(p[2]))];
    }
    this.faces.push(...lean, ...this.colour, this.finish | ((f ? this.fronts.numberOf(f) : 0) << 5), v0, v1, 0, 0, 0, 0, 0);
    return this;
  }
  tri(a: P3, b: P3, c: P3): this { return this.quad(a, b, c, c); }
  /** A block between two corners. Sides to leave out: n, s, e, w, u, d. The underside is left out unless asked for. */
  box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number, skip = 'd'): this {
    if (!skip.includes('s')) this.quad([x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]);
    if (!skip.includes('e')) this.quad([x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]);
    if (!skip.includes('n')) this.quad([x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]);
    if (!skip.includes('w')) this.quad([x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]);
    if (!skip.includes('u')) this.quad([x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]);
    if (!skip.includes('d')) this.quad([x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]);
    return this;
  }
  /** A block by the middle of its foot. */
  block(x: number, y: number, z: number, w: number, h: number, d: number, skip = 'd'): this { return this.box(x - w / 2, y, z - d / 2, x + w / 2, y + h, z + d / 2, skip); }
  /** A roof of two halves with its ridge along x, over a block of w by d, reaching `over` past the walls. The gables take `gable`. */
  gable(x: number, y: number, z: number, w: number, d: number, rise: number, over = 0.5, gable?: () => void): this {
    const a = w / 2 + over, b = d / 2 + over, lip = y - (over * rise) / (d / 2), t = y + rise;
    this.quad([x - a, lip, z + b], [x + a, lip, z + b], [x + a, t, z], [x - a, t, z]).quad([x + a, lip, z - b], [x - a, lip, z - b], [x - a, t, z], [x + a, t, z]);
    gable?.();
    const g = w / 2;
    return this.tri([x + g, y, z + d / 2], [x + g, y, z - d / 2], [x + g, t, z]).tri([x - g, y, z - d / 2], [x - g, y, z + d / 2], [x - g, t, z]);
  }
  /** A roof that falls to all four sides. `flat` is how much of the longer side the ridge keeps, at least. */
  hip(x: number, y: number, z: number, w: number, d: number, rise: number, over = 0.5): this {
    const a = w / 2 + over, b = d / 2 + over, lip = y - 0.05, t = y + rise, rx = Math.max(0, a - b), rz = Math.max(0, b - a);
    return this.quad([x - a, lip, z + b], [x + a, lip, z + b], [x + rx, t, z + rz], [x - rx, t, z + rz]).quad([x + a, lip, z + b], [x + a, lip, z - b], [x + rx, t, z - rz], [x + rx, t, z + rz])
      .quad([x + a, lip, z - b], [x - a, lip, z - b], [x - rx, t, z - rz], [x + rx, t, z - rz]).quad([x - a, lip, z - b], [x - a, lip, z + b], [x - rx, t, z + rz], [x - rx, t, z - rz]);
  }
  /** A roof that leans one way, from high in the north to low in the south, with its thin edge. */
  lean(x: number, y: number, z: number, w: number, d: number, rise: number, over = 0.3): this {
    const a = w / 2 + over, b = d / 2 + over;
    return this.quad([x - a, y, z + b], [x + a, y, z + b], [x + a, y + rise, z - b], [x - a, y + rise, z - b]);
  }
  /** A flat roof with a wall round it, seen from above and from the street. */
  parapet(x: number, y: number, z: number, w: number, d: number, h: number, floor: Paint = '#a89f8e', thick = 0.25, finish: Finish = 'concrete'): this {
    if (!this.near) return this.block(x, y, z, w, h, d, 'du').paint(floor, finish).quad([x - w / 2, y + h * 0.6, z + d / 2], [x + w / 2, y + h * 0.6, z + d / 2], [x + w / 2, y + h * 0.6, z - d / 2], [x - w / 2, y + h * 0.6, z - d / 2]);
    const a = w / 2, b = d / 2, t = thick, k = this.colour, f = this.finish;
    for (const [turn, l, off] of [[0, a, b], [90, b, a], [180, a, b], [270, b, a]] as const) this.within(x, y, z, turn, (m) => m.quad([-l, 0, off], [l, 0, off], [l, h, off], [-l, h, off]).quad([-l, h, off], [l, h, off], [l - t, h, off - t], [-l + t, h, off - t]).quad([l - t, 0, off - t], [-l + t, 0, off - t], [-l + t, h, off - t], [l - t, h, off - t]));
    this.paint(floor, finish).quad([x - a + t, y + 0.02, z + b - t], [x + a - t, y + 0.02, z + b - t], [x + a - t, y + 0.02, z - b + t], [x - a + t, y + 0.02, z - b + t]);
    this.colour = k; this.finish = f;
    return this;
  }
  /** Turned on a wheel: radius and height from the foot up. Its sides are round to the light. `from` and `to` in turns leave a part out. */
  lathe(x: number, y: number, z: number, profile: readonly (readonly [r: number, y: number])[], sides = 12, from = 0, to = 1, flat = false): this {
    for (let k = 1; k < profile.length; k += 1) {
      const [r0, y0] = profile[k - 1]!, [r1, y1] = profile[k]!, step = Math.hypot(r1 - r0, y1 - y0) || 1, ny = (r0 - r1) / step, nr = (y1 - y0) / step;
      for (let i = 0; i < sides; i += 1) {
        const at = (j: number): number => -(from + ((to - from) * j) / sides) * Math.PI * 2, a = at(i + 1), b = at(i), on = (t: number, r: number, h: number): P3 => [x + Math.cos(t) * r, y + h, z + Math.sin(t) * r], n = (t: number): P3 => [Math.cos(t) * nr, ny, Math.sin(t) * nr];
        this.quad(on(b, r0, y0), on(a, r0, y0), on(a, r1, y1), on(b, r1, y1), flat ? undefined : [n(b), n(a), n(a), n(b)]);
      }
    }
    return this;
  }
  dome(x: number, y: number, z: number, r: number, h: number, sides = 12, rings = 4, bulge = 0): this {
    return this.lathe(x, y, z, Array.from({ length: rings + 1 }, (_, i) => { const t = i / rings; return [r * Math.cos((t * Math.PI) / 2) * (1 + bulge * Math.sin(t * Math.PI)), h * Math.sin((t * Math.PI) / 2)] as const; }), sides);
  }
  /** A square beam between two points. Three sides of it are enough for what is thin. */
  beam(p: P3, q: P3, w: number, h = w): this {
    const d = [q[0] - p[0], q[1] - p[1], q[2] - p[2]], l = Math.hypot(...d) || 1, [dx, dy, dz] = [d[0]! / l, d[1]! / l, d[2]! / l];
    const flat = Math.hypot(dx, dz), a: P3 = flat < 0.05 ? [w / 2, 0, 0] : [(-dz / flat) * (w / 2), 0, (dx / flat) * (w / 2)], u: P3 = flat < 0.05 ? [0, 0, h / 2] : [((-dx * dy) / flat) * (h / 2), flat * (h / 2), ((-dz * dy) / flat) * (h / 2)];
    const c = (e: P3, s: number, t: number): P3 => [e[0] + a[0] * s + u[0] * t, e[1] + a[1] * s + u[1] * t, e[2] + a[2] * s + u[2] * t];
    for (const [s0, t0, s1, t1] of [[1, -1, 1, 1], [1, 1, -1, 1], [-1, 1, -1, -1], [-1, -1, 1, -1]] as const) this.quad(c(q, s0, t0), c(p, s0, t0), c(p, s1, t1), c(q, s1, t1));
    return this;
  }
  /** A thin sheet seen from both sides. */
  leaf(a: P3, b: P3, c: P3, d: P3, round?: readonly [P3, P3, P3, P3]): this { return this.quad(a, b, c, d, round).quad(b, a, d, c, round && [round[1], round[0], round[3], round[2]]); }
}
