// Lines and hatching printed on the land: outlines, routes, the ghost's cells,
// the overlays. A line is a ribbon that never gets thinner than the eye can
// follow; every sort has a pattern of its own, so that no meaning hangs on
// colour alone. Plain arrays here; nothing in this file knows the GPU.
import type { Flat, Rect } from './place';

/** Ribbons and fills by the pattern they are printed in. The numbers are read by the shader. */
export const PATTERN = {
  solid: 0, dashed: 1, dotted: 2, dashDot: 3, twoColour: 4, ticks: 5, double: 6, thin: 7, thinDashed: 8,
  flat: 10, hatch: 11, crossHatch: 12, crosses: 13, dots: 14, waves: 15, blocks: 16,
} as const;
export type Pattern = keyof typeof PATTERN;

export type Colour = readonly [r: number, g: number, b: number];
export const colour = (hex: string): Colour => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2.2) as unknown as Colour;

/** Numbers for one corner: place, way out and half width, along and across, colour and strength, pattern. */
export const CORNER = 12;

export class Ink {
  readonly data: number[] = [];
  readonly index: number[] = [];
  get corners(): number { return this.data.length / CORNER; }

  private corner(x: number, y: number, z: number, ox: number, oz: number, half: number, u: number, v: number, c: Colour, strength: number, pattern: Pattern): void {
    // The colour goes as one number of three times eight bits, since a corner has many things to say.
    const packed = Math.round(Math.sqrt(c[0]) * 255) * 65536 + Math.round(Math.sqrt(c[1]) * 255) * 256 + Math.round(Math.sqrt(c[2]) * 255);
    this.data.push(x, y, z, ox, oz, half, u, v, packed, strength, PATTERN[pattern], 0);
  }

  /** A ribbon along points. `width` is in metres, `least` in CSS pixels. */
  line(points: readonly Flat[], width: number, least: number, c: Colour, pattern: Pattern = 'solid', strength = 1, y = 0.5): this {
    if (points.length < 2) return this;
    let u = 0;
    const from = this.corners;
    for (let i = 0; i < points.length; i += 1) {
      const p = points[i] as Flat;
      const a = points[Math.max(0, i - 1)] as Flat;
      const b = points[Math.min(points.length - 1, i + 1)] as Flat;
      if (i > 0) u += Math.hypot(p.x - a.x, p.z - a.z);
      // At a corner the way out is the middle of both, and longer by as much as the corner is sharp.
      const [l0, l1] = [Math.hypot(p.x - a.x, p.z - a.z) || 1, Math.hypot(b.x - p.x, b.z - p.z) || 1];
      const d0 = i > 0 ? { x: (p.x - a.x) / l0, z: (p.z - a.z) / l0 } : { x: (b.x - p.x) / l1, z: (b.z - p.z) / l1 };
      const d1 = i < points.length - 1 ? { x: (b.x - p.x) / l1, z: (b.z - p.z) / l1 } : d0;
      const [mx, mz] = [d0.x + d1.x, d0.z + d1.z];
      const m = Math.hypot(mx, mz) || 1;
      const long = Math.min(2.2, 2 / Math.max(0.6, m));
      const [ox, oz] = [(-mz / m) * long, (mx / m) * long];
      this.corner(p.x, y, p.z, ox, oz, width / 2, u, -1, c, strength, pattern);
      this.corner(p.x, y, p.z, -ox, -oz, width / 2, u, 1, c, strength, pattern);
      this.data[this.data.length - 1] = least;
      this.data[this.data.length - 1 - CORNER] = least;
      if (i > 0) { const k = from + i * 2; this.index.push(k - 2, k - 1, k, k - 1, k + 1, k); }
    }
    return this;
  }
  /** The edge of a rectangle, drawn as four ribbons that meet. */
  edge(r: Rect, width: number, least: number, c: Colour, pattern: Pattern = 'solid', strength = 1, y = 0.5): this {
    const [p, q, s, t] = [{ x: r.x0, z: r.z0 }, { x: r.x1, z: r.z0 }, { x: r.x1, z: r.z1 }, { x: r.x0, z: r.z1 }];
    for (const [a, b] of [[p, q], [q, s], [s, t], [t, p]] as const) this.line([a, b], width, least, c, pattern, strength, y);
    return this;
  }
  /** Only the corners of a rectangle, as a cursor. */
  brackets(r: Rect, long: number, width: number, least: number, c: Colour, y = 0.6): this {
    const [lx, lz] = [Math.min(long, (r.x1 - r.x0) * 0.4), Math.min(long, (r.z1 - r.z0) * 0.4)];
    for (const [x, z, sx, sz] of [[r.x0, r.z0, 1, 1], [r.x1, r.z0, -1, 1], [r.x1, r.z1, -1, -1], [r.x0, r.z1, 1, -1]] as const) this.line([{ x: x + lx * sx, z }, { x, z }, { x, z: z + lz * sz }], width, least, c, 'solid', 1, y);
    return this;
  }
  /** A closed ring. */
  ring(at: Flat, radius: number, width: number, least: number, c: Colour, pattern: Pattern = 'solid', strength = 1, y = 0.5): this {
    return this.line(Array.from({ length: 49 }, (_, i) => ({ x: at.x + Math.cos((i / 24) * Math.PI) * radius, z: at.z + Math.sin((i / 24) * Math.PI) * radius })), width, least, c, pattern, strength, y);
  }
  /** A rectangle filled with a pattern. */
  fill(r: Rect, c: Colour, pattern: Pattern, strength = 0.6, y = 0.35): this {
    const k = this.corners;
    for (const [x, z] of [[r.x0, r.z0], [r.x1, r.z0], [r.x1, r.z1], [r.x0, r.z1]] as const) this.corner(x, y, z, 0, 0, 0, x, z, c, strength, pattern);
    this.index.push(k, k + 2, k + 1, k, k + 3, k + 2);
    return this;
  }
  /** A shape without hollows, by its corners, clockwise from above. */
  polygon(points: readonly Flat[], c: Colour, pattern: Pattern, strength = 0.6, y = 0.35): this {
    const k = this.corners;
    for (const p of points) this.corner(p.x, y, p.z, 0, 0, 0, p.x, p.z, c, strength, pattern);
    for (let i = 2; i < points.length; i += 1) this.index.push(k, k + i, k + i - 1);
    return this;
  }
  /** Any shape, by its corners and the faces between them. */
  shape(points: readonly Flat[], faces: readonly (readonly number[])[], c: Colour, pattern: Pattern, strength = 0.6, y = 0.35): this {
    const k = this.corners;
    for (const p of points) this.corner(p.x, y, p.z, 0, 0, 0, p.x, p.z, c, strength, pattern);
    for (const [a, b, d] of faces) this.index.push(k + (a as number), k + (b as number), k + (d as number));
    return this;
  }
  /** A disc filled with a pattern. */
  disc(at: Flat, radius: number, c: Colour, pattern: Pattern, strength = 0.6, y = 0.35): this {
    const k = this.corners;
    this.corner(at.x, y, at.z, 0, 0, 0, at.x, at.z, c, strength, pattern);
    for (let i = 0; i <= 32; i += 1) { const a = (i / 16) * Math.PI; const [x, z] = [at.x + Math.cos(a) * radius, at.z + Math.sin(a) * radius]; this.corner(x, y, z, 0, 0, 0, x, z, c, strength, pattern); if (i > 0) this.index.push(k, k + i + 1, k + i); }
    return this;
  }
}

/** Metres a line or a fill may go without asking how high the land is. */
const STRIDE = 40;
/** Lays what is printed on land with hills: long pieces are cut, and every corner goes up to the land under it. */
export function drape(ink: Ink, high: (x: number, z: number) => number, near: (x: number, z: number) => boolean): void {
  const { data } = ink;
  const halves = new Map<number, number>();
  const at = (i: number, k: number): number => data[i * CORNER + k] as number;
  const half = (a: number, b: number): number => {
    const key = Math.min(a, b) * 1e7 + Math.max(a, b);
    let m = halves.get(key);
    if (m === undefined) { m = ink.corners; halves.set(key, m); for (let k = 0; k < CORNER; k += 1) data.push((at(a, k) + at(b, k)) / 2); }
    return m;
  };
  const long = (a: number, b: number): number => Math.hypot(at(a, 0) - at(b, 0), at(a, 2) - at(b, 2));
  const out: number[] = [];
  const todo = [...ink.index];
  while (todo.length > 0) {
    const [c, b, a] = [todo.pop() as number, todo.pop() as number, todo.pop() as number];
    const [ab, bc, ca] = [long(a, b), long(b, c), long(c, a)];
    const most = Math.max(ab, bc, ca);
    if (most <= STRIDE || ![a, b, c].some((i) => near(at(i, 0), at(i, 2)))) { out.push(a, b, c); continue; }
    if (most === ab) { const m = half(a, b); todo.push(a, m, c, m, b, c); } else if (most === bc) { const m = half(b, c); todo.push(a, b, m, a, m, c); } else { const m = half(c, a); todo.push(a, b, m, m, b, c); }
  }
  for (let i = 0; i < ink.corners; i += 1) data[i * CORNER + 1] = at(i, 1) + high(at(i, 0), at(i, 2));
  ink.index.length = 0;
  for (const i of out) ink.index.push(i);
}

/** Blocks of neighbouring cells as few rectangles: runs along the rows, stacked where they are equal. */
export function blocks(cells: readonly { x: number; y: number }[]): { x: number; y: number; w: number; d: number }[] {
  const rows = new Map<number, number[]>();
  for (const c of cells) { const row = rows.get(c.y); if (row) { if (!row.includes(c.x)) row.push(c.x); } else rows.set(c.y, [c.x]); }
  const out: { x: number; y: number; w: number; d: number }[] = [];
  for (const y of [...rows.keys()].sort((a, b) => a - b)) {
    const row = (rows.get(y) as number[]).sort((a, b) => a - b);
    for (let i = 0; i < row.length; i += 1) {
      const x = row[i] as number;
      let w = 1;
      while (row[i + 1] === x + w) { w += 1; i += 1; }
      const above = out.find((b) => b.x === x && b.w === w && b.y + b.d === y);
      if (above) above.d += 1; else out.push({ x, y, w, d: 1 });
    }
  }
  return out;
}

/** The outline of a set of cells: the sides that no two of them share, as long straight pieces. */
export function outline(cells: readonly { x: number; y: number }[]): [x0: number, y0: number, x1: number, y1: number][] {
  const has = new Set(cells.map((c) => c.y * 4096 + c.x));
  const out: [number, number, number, number][] = [];
  const add = (x0: number, y0: number, x1: number, y1: number): void => {
    const before = out.find((s) => s[2] === x0 && s[3] === y0 && (s[0] === s[2]) === (x0 === x1));
    if (before) { before[2] = x1; before[3] = y1; } else out.push([x0, y0, x1, y1]);
  };
  const sorted = [...cells].sort((a, b) => a.y - b.y || a.x - b.x);
  for (const c of sorted) { if (!has.has((c.y - 1) * 4096 + c.x)) add(c.x, c.y, c.x + 1, c.y); }
  for (const c of sorted) { if (!has.has((c.y + 1) * 4096 + c.x)) add(c.x, c.y + 1, c.x + 1, c.y + 1); }
  const down = [...cells].sort((a, b) => a.x - b.x || a.y - b.y);
  for (const c of down) { if (!has.has(c.y * 4096 + c.x - 1)) add(c.x, c.y, c.x, c.y + 1); }
  for (const c of down) { if (!has.has(c.y * 4096 + c.x + 1)) add(c.x + 1, c.y, c.x + 1, c.y + 1); }
  return out;
}
