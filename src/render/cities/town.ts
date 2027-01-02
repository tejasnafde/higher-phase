// Lays a town. The land is cut in pieces of 250 m by streets that run as the place says; each piece belongs to a quarter, and the
// quarter's pattern cuts it further and sets down houses, trees and things. A house stands only where the land is town, so that
// the edge frays. The same piece comes out the same each time and on every machine that draws it. Pure of any GPU.
import { chance, hash2, type Chance } from '../chance';
import { Block, far, type P2 } from './block';
import { FLOOR, type Floor } from './glsl';
import { of, type Inks, type Part } from './kind';
import type { Mark, Place, Quarter } from './place';
import { inkOf, type Choice, type Model, type Stock } from './stock';
import plotWall from './kinds/wall';

/** What the kit asks of the land. Metres of the town, x to the east and z to the south. */
export interface Land {
  high(x: number, z: number): number;
  /** How much of the ground is town here, from 0 to 1. */
  town(x: number, z: number): number;
  /** From 0 at the edge of the town to 1 where it is thickest. */
  central(x: number, z: number): number;
  /** Metres to the shore: above nought in the water. */
  shore(x: number, z: number): number;
  /** How much of it is woodland, from 0 to 1. */
  wood(x: number, z: number): number;
  /** Something else stands or runs here. */
  taken(x: number, z: number): boolean;
  /** The bent grid of 250 m, when the map has one: from metres to metres along the streets, and back. Then the kit's own grid is not used. */
  readonly streets?: { to(x: number, z: number): readonly [number, number]; from(u: number, v: number): readonly [number, number] };
  /** Big roads and railways that the kit is to draw. Left out when the map draws them. */
  readonly ways?: readonly { readonly line: readonly P2[]; readonly wide: number; readonly rail: boolean }[];
}
export interface Stand { m: Model; x: number; y: number; z: number; turn: number; sx: number; sz: number; inks: readonly [number, number, number, number]; seed: number; age: number; sink: number }
/** A piece of ground: its corners round with the sun, colour, what it is, and over which others it lies. */
export interface Patch { at: readonly [P2, P2, P2, P2]; ink: number; floor: number; level: number; seed: number }
export interface Tile { i: number; j: number; quarter: Quarter | null; stands: Stand[]; patches: Patch[]; middle: P2 }

export const TILE = 250;
const RAD = Math.PI / 180;

/** How much nearer a point of the grid lies when its squares are drawn as rings: the corners come in, the sides stay. */
const bent = (x: number, z: number, rings: number): number => 1 - rings + (rings * Math.max(Math.abs(x), Math.abs(z), 1e-6)) / Math.max(Math.hypot(x, z), 1e-6);
/** Where streets cross. Neighbours ask for the same corner and get the same answer. */
export function cornerOf(p: Place, i: number, j: number, land?: Land): P2 {
  if (land?.streets) return land.streets.from(i * TILE, j * TILE);
  const { turn, crooked, rings = 0 } = p.grid, k = crooked * 105, bend = bent(i, j, rings), x = i * bend * TILE + (hash2(i, j, 11) - 0.5) * k, z = j * bend * TILE + (hash2(i, j, 12) - 0.5) * k, b = crooked * 130;
  const bx = x + Math.sin(z * 0.00187 + 1.3) * b + Math.sin(z * 0.00071 + x * 0.00042) * b * 1.5, bz = z + Math.sin(x * 0.00163 + 0.4) * b + Math.sin(x * 0.00083 - z * 0.00037 + 2) * b * 1.5;
  const c = Math.cos(turn * RAD), s = Math.sin(turn * RAD);
  return [bx * c - bz * s, bx * s + bz * c];
}
/** About which piece a point lies in. */
export function pieceAt(p: Place, x: number, z: number, land?: Land): readonly [number, number] {
  if (land?.streets) { const [u, v] = land.streets.to(x, z); return [Math.floor(u / TILE), Math.floor(v / TILE)]; }
  const c = Math.cos(p.grid.turn * RAD), s = Math.sin(p.grid.turn * RAD);
  const u = (x * c + z * s) / TILE, v = (-x * s + z * c) / TILE, bend = bent(u, v, p.grid.rings ?? 0);
  return [Math.floor(u / bend), Math.floor(v / bend)];
}
/** From degrees to metres of the town. */
export function metresFrom(p: Place, [lon, lat]: readonly [number, number]): P2 { return [(lon - p.at[0]) * 111_320 * Math.cos(p.at[1] * RAD), (p.at[1] - lat) * 110_574]; }

const width = (p: Place, line: number): number => (((line % p.grid.every) + p.grid.every) % p.grid.every === 0 ? p.grid.main : p.grid.minor);
const slopeAt = (l: Land, x: number, z: number): number => Math.hypot(l.high(x + 30, z) - l.high(x - 30, z), l.high(x, z + 30) - l.high(x, z - 30)) / 60;

/** The quarter of a piece. Pieces near to each other go together in a hood of about half a mile. */
export function quarterOf(p: Place, land: Land, i: number, j: number, at: P2): Quarter {
  for (const k of p.known ?? []) { const m = metresFrom(p, k.at); if (far(m, at) + (hash2(i, j, 5) - 0.5) * 160 < k.round) return p.quarters.find((q) => q.name === k.quarter)!; }
  let best = Infinity, hi = 0, hj = 0;
  const S = 3, a = Math.floor(i / S), b = Math.floor(j / S);
  for (let u = a - 1; u <= a + 1; u += 1) for (let v = b - 1; v <= b + 1; v += 1) { const d = Math.hypot((u + 0.15 + 0.7 * hash2(u, v, 21)) * S - i, (v + 0.15 + 0.7 * hash2(u, v, 22)) * S - j); if (d < best) { best = d; hi = u; hj = v; } }
  const central = Math.min(1, Math.max(0, land.central(...at) + (hash2(hi, hj, 23) - 0.5) * 0.14)), shore = -land.shore(...at), slope = slopeAt(land, ...at);
  const fits = (q: Quarter): boolean => (q.on?.shore === undefined || shore < q.on.shore) && (q.on?.slope === undefined || slope >= q.on.slope) && (q.on?.flat === undefined || slope <= q.on.flat);
  const all = p.quarters.filter((q) => q.share > 0 && fits(q)), here = all.filter((q) => central >= q.where[0] && central <= q.where[1]), list = here.length > 0 ? here : all.length > 0 ? all : p.quarters;
  // A hood keeps one chance; now and then a single piece is of another kind than those round it.
  let u = (hash2(i, j, 24) < 0.12 ? hash2(i, j, 25) : hash2(hi, hj, 26)) * list.reduce((n, q) => n + q.share, 0);
  for (const q of list) { u -= q.share; if (u <= 0) return q; }
  return list.at(-1)!;
}

/** Metres round a landmark that stay free. */
export const freeOf = (m: Mark): number => m.free ?? Math.hypot(m.kind.base.w, m.kind.base.d) / 2 + 12;
/** Metres from a point to the ground that a landmark keeps, below nought on it. */
export function offMark(m: Mark, at: P2, x: number, z: number): number {
  const dx = x - at[0], dz = z - at[1];
  if (!m.square) return Math.hypot(dx, dz) - freeOf(m);
  const t = (m.turn ?? 0) * RAD, c = Math.cos(t), s = Math.sin(t);
  return Math.max(Math.abs(dx * c + dz * s) - m.square[0] / 2, Math.abs(-dx * s + dz * c) - m.square[1] / 2);
}

/** What a pattern of streets works with. */
export class Tiler {
  readonly stands: Stand[] = [];
  readonly patches: Patch[] = [];
  readonly choices: readonly Choice[];
  private readonly hue: number;
  private readonly marks: readonly { mark: Mark; at: P2; ground?: string | undefined }[];
  constructor(readonly stock: Stock, readonly land: Land, readonly quarter: Quarter, readonly r: Chance, alikeAt = 0) { this.choices = this.of(quarter.mix); this.hue = alikeAt; this.marks = (stock.place.marks ?? []).map((m) => ({ mark: m, at: metresFrom(stock.place, m.at), ground: m.ground })); }
  get place(): Place { return this.stock.place; }
  of(parts: readonly Part[]): Choice[] { const inks: Inks = { ...this.place.inks, ...this.quarter.inks }; return parts.flatMap((p) => this.stock.few(p, inks)); }

  /** Takes a model by chance that is no wider and deeper than this. */
  pick(wide: number, deep: number, from: readonly Choice[] = this.choices): Choice | null {
    let all = 0, whole = 0;
    const fits = (c: Choice): boolean => c.model.w <= wide && c.model.d <= deep;
    for (const c of from) { whole += c.weight; if (fits(c)) all += c.weight; }
    // What is rare stays rare: a short gap that only a church would fill is mostly left open.
    if (all < whole * 0.06 && this.r.next() * whole * 0.06 > all) return null;
    let u = this.r.next() * all;
    for (const c of from) if (fits(c)) { u -= c.weight; if (u <= 0) return c; }
    return null;
  }
  /** Whether the town reaches here. Towards its edge there is less and less of it: first gaps, then a house here and there. */
  reaches(x: number, z: number): boolean { const t = this.land.town(x, z); return t > 0.5 && (t > 0.9 || this.r.next() < 0.16 + (t - 0.5) * 2.1); }

  /** Sets a thing down with its front to where `turn` looks. Says whether it stands. */
  put(c: Choice, x: number, z: number, turn: number, sx = 1, sz = 1, wild = false): boolean {
    const { land, r } = this, { model: m } = c, a = (m.w * sx) / 2, b = (m.d * sz) / 2;
    if (land.taken(x, z) || (!wild && !this.reaches(x, z))) return false;
    const ca = Math.cos(turn), sa = Math.sin(turn);
    let top = land.high(x, z), low = top, wet = land.shore(x, z);
    if (m.kind.size !== 'tree') for (const [u, v] of [[a, b], [-a, b], [a, -b], [-a, -b]] as const) { const X = x + ca * u - sa * v, Z = z + sa * u + ca * v, h = land.high(X, Z); top = Math.max(top, h); low = Math.min(low, h); wet = Math.max(wet, land.shore(X, Z)); }
    if (wet > -3 && !this.quarter.streets.name.startsWith('water')) return false;
    if (wet > -3) { top = Math.max(top, 0); low = top; }
    if (top - low > 16) return false;
    const { alike = 0 } = this.place.grid, ink = (k: keyof Inks): number => { const all = c.inks[k], any = r.of(all); return inkOf(k === 'wall' && alike > 0 && r.next() < alike ? all[Math.floor(this.hue * all.length)]! : any); }, [young, old] = this.place.age;
    this.stands.push({ m, x, y: top, z, turn, sx, sz, inks: [ink('wall'), ink('roof'), ink('trim'), ink('accent')], seed: Math.floor(r.next() * 256), age: r.span(young, old), sink: top - low + (m.kind.size === 'tree' ? 0 : 0.3) });
    return true;
  }
  /** Houses along a side, wall to wall or with gaps, their fronts to the outside. Gives how deep they go. */
  line(a: P2, b: P2, o: { deep: number; back?: number; gap?: number | readonly [number, number]; odds?: number; from?: readonly Choice[]; loose?: number }): number {
    const { r } = this, long = far(a, b), [g0, g1] = typeof o.gap === 'object' ? o.gap : [o.gap ?? 0, o.gap ?? 0], row: [Choice | null, number, number][] = [];
    const list = o.from ?? this.choices, back = o.back ?? 0;
    let used = 0, deepest = 0;
    for (let n = 0; n < 200; n += 1) {
      const c = this.pick((long - used) * 1.14, o.deep * 1.12, list), gap = r.span(g0, g1);
      if (!c) break;
      if (r.next() > (o.odds ?? 1)) { row.push([null, c.model.w, gap]); used += c.model.w + gap; continue; }
      row.push([c, c.model.w, gap]); used += c.model.w + gap;
    }
    if (row.length === 0) return 0;
    used -= row.at(-1)![2];
    // A row is pulled a little so that it fills its side from end to end.
    const houses = row.reduce((s, x) => s + x[1], 0), pull = Math.min(1.25, Math.max(0.86, (long - (used - houses)) / houses)), rest = Math.max(0, long - (used - houses) - houses * pull);
    const dx = (b[0] - a[0]) / long, dz = (b[1] - a[1]) / long, turn = Math.atan2(-dz, -dx);
    let at = rest * 0.5;
    for (const [c, w, gap] of row) {
      const s = c?.model.kind.stiff ? 1 : pull;
      if (c) {
        const sz = c.model.kind.stiff ? 1 : Math.min(1, o.deep / c.model.d), d = c.model.d * sz, in_ = back + d / 2 + (o.loose ? r.next() * o.loose : 0), t = at + (w * pull) / 2;
        // Inside lies to the right of the side.
        this.put(c, a[0] + dx * t - dz * in_, a[1] + dz * t + dx * in_, turn, s, sz);
        deepest = Math.max(deepest, d + back);
      }
      at += w * pull + gap;
    }
    return deepest;
  }
  /** One house in the middle of a piece, its front to the side `k`. */
  one(q: Block, k: number, from: readonly Choice[] = this.choices): boolean {
    const s = q.side(k), wide = k & 1 ? q.deep : q.wide, deep = k & 1 ? q.wide : q.deep, c = this.pick(wide, deep, from);
    if (!c) return false;
    const dx = s[1][0] - s[0][0], dz = s[1][1] - s[0][1];
    return this.put(c, ...q.middle, Math.atan2(-dz, -dx));
  }
  ground(q: Block, colour: string, floor: Floor, level = 1): void {
    const n = Math.ceil(q.wide / 60), m = Math.ceil(q.deep / 60), seed = this.r.next();
    for (let i = 0; i < n; i += 1) for (let j = 0; j < m; j += 1) this.patch([q.at(i / n, j / m), q.at((i + 1) / n, j / m), q.at((i + 1) / n, (j + 1) / m), q.at(i / n, (j + 1) / m)], colour, floor, level, seed);
  }
  patch(at: readonly [P2, P2, P2, P2], colour: string, floor: Floor, level: number, seed = this.r.next(), wild = false): void {
    const x = (at[0][0] + at[2][0]) / 2, z = (at[0][1] + at[2][1]) / 2, big = Math.max(far(at[0], at[2]), far(at[1], at[3])), shore = this.land.shore(x, z);
    if (!wild && this.land.town(x, z) < 0.5) return;
    // Round a landmark lies its own ground, and no street or yard of the quarter.
    for (const m of this.marks) {
      const d = offMark(m.mark, m.at, x, z);
      if (d > big / 2 || wild) continue;
      if (big > 16 && d > -big / 2) { this.quarters(at, colour, floor, level, seed); return; }
      if (d < 0) { if (level > 0) return; if (m.ground) { colour = m.ground; floor = 'paving'; } }
    }
    // Along the water a patch is cut smaller and smaller, so that the quay follows the shore.
    if (shore > -2 - big / 2 && at.some((c) => this.land.shore(...c) > -2)) {
      if (shore > big) return;
      if (big > 18) { this.quarters(at, colour, floor, level, seed, wild); return; }
      const kept = this.trimmed(at, -2);
      if (!kept) return;
      at = kept;
    }
    this.patches.push({ at, ink: inkOf(colour), floor: FLOOR[floor], level, seed });
  }
  /** A small piece on the shore keeps to the land: each corner in the water is drawn back to the line of the shore. */
  private trimmed(at: readonly [P2, P2, P2, P2], keep: number): readonly [P2, P2, P2, P2] | null {
    const dry = at.filter(([x, z]) => this.land.shore(x, z) < keep);
    if (dry.length === 4) return at;
    if (dry.length === 0) return null;
    const mx = dry.reduce((s, p) => s + p[0], 0) / dry.length, mz = dry.reduce((s, p) => s + p[1], 0) / dry.length;
    return at.map(([x, z]) => { if (this.land.shore(x, z) < keep) return [x, z]; let a = 0, b = 1; for (let k = 0; k < 6; k += 1) { const t = (a + b) / 2; if (this.land.shore(mx + (x - mx) * t, mz + (z - mz) * t) < keep) a = t; else b = t; } return [mx + (x - mx) * a, mz + (z - mz) * a]; }) as unknown as readonly [P2, P2, P2, P2];
  }
  private quarters([a, b, c, d]: readonly [P2, P2, P2, P2], colour: string, floor: Floor, level: number, seed: number, wild = false): void {
    const mid = (p: P2, q: P2): P2 => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2], ab = mid(a, b), bc = mid(b, c), cd = mid(c, d), da = mid(d, a), o = mid(ab, cd);
    for (const q of [[a, ab, o, da], [ab, b, bc, o], [o, bc, c, cd], [da, o, cd, d]] as const) this.patch(q, colour, floor, level, seed, wild);
  }
  /** A street from point to point. */
  road(a: P2, b: P2, wide: number, colour = this.quarter.road ?? '#6e6a66', floor: Floor = this.quarter.roadFloor ?? 'asphalt', level = 2): void {
    if (wide > 2 && wide < 14 && far(a, b) > 20) this.walk(a, b, wide * 0.25, 34);
    const l = far(a, b), n = Math.max(1, Math.ceil(l / 45)), x = (-(b[1] - a[1]) / l) * (wide / 2), z = ((b[0] - a[0]) / l) * (wide / 2);
    for (let k = 0; k < n; k += 1) { const p = [a[0] + ((b[0] - a[0]) * k) / n, a[1] + ((b[1] - a[1]) * k) / n] as const, q = [a[0] + ((b[0] - a[0]) * (k + 1)) / n, a[1] + ((b[1] - a[1]) * (k + 1)) / n] as const; this.patch([[p[0] - x, p[1] - z], [q[0] - x, q[1] - z], [q[0] + x, q[1] + z], [p[0] + x, p[1] + z]], colour, floor, level); }
  }
  /** A tree of the quarter. */
  tree(x: number, z: number, size = 1): void { const c = this.quarter.plants && this.pick(1e3, 1e3, this.of(this.quarter.plants)); if (c) { const s = size * this.r.span(0.8, 1.2); this.put(c, x, z, this.r.next() * 6.28, s, s); } }
  /** Trees strewn over a piece, `many` on a hectare, or as many as the quarter says. */
  trees(q: Block, many = this.quarter.green ?? 0): void {
    const n = (q.wide * q.deep * many) / 10_000, k = Math.floor(n) + (this.r.next() < n % 1 ? 1 : 0);
    for (let i = 0; i < k; i += 1) this.tree(...q.at(0.06 + this.r.next() * 0.88, 0.06 + this.r.next() * 0.88));
  }
  /** People on their way along a side, or along the middle of a lane. */
  walk(a: P2, b: P2, in_: number, each: number): void {
    const who = this.quarter.things?.filter((p) => p.kind.name === 'people');
    if (!who || who.length === 0) return;
    const list = this.of(who), l = far(a, b), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l;
    for (let t = this.r.next() * each; t < l; t += each * this.r.span(0.4, 1.6)) { const c = this.pick(1e3, 1e3, list), o = in_ + this.r.span(-0.5, 0.5); if (c) this.put(c, a[0] + dx * t - dz * o, a[1] + dz * t + dx * o, Math.atan2(-dz, -dx) + (this.r.next() < 0.5 ? Math.PI : 0)); }
  }
  /** Trees or things in a row along a side. */
  along(a: P2, b: P2, each: number, in_: number, what: 'trees' | 'things' = 'trees'): void {
    const l = far(a, b), n = Math.floor(l / each), dx = (b[0] - a[0]) / l, dz = (b[1] - a[1]) / l, list = what === 'things' && this.quarter.things ? this.of(this.quarter.things) : null, turn = Math.atan2(-dz, -dx);
    if (what === 'things' && !list) return;
    for (let i = 0; i < n; i += 1) { const t = (i + 0.5) * (l / n) + this.r.span(-1, 1) * (list ? 0.5 : 1.5), x = a[0] + dx * t - dz * in_, z = a[1] + dz * t + dx * in_; if (list) { const c = this.pick(1e3, 1e3, list); if (c) this.put(c, x, z, turn, c.model.kind.span ? l / n / c.model.kind.span : 1); } else this.tree(x, z); }
  }
  /** A wall or fence round a piece, with a gate to the side `gate`. */
  fence(q: Block, how: Part, gate = -1): void {
    const list = this.of([how]);
    for (let k = 0; k < 4; k += 1) {
      const [a, b] = q.side(k), c = this.r.of(list), l = far(a, b), run = (p: P2, e: P2): void => { const n = far(p, e); if (n > 0.5) this.put(c, (p[0] + e[0]) / 2, (p[1] + e[1]) / 2, Math.atan2(-(e[1] - p[1]), -(e[0] - p[0])), n / c.model.w, 1); };
      if (k !== gate || l < 6) { run(a, b); continue; }
      const t = this.r.span(0.2, 0.7), u = t + 3.4 / l, on = (s: number): P2 => [a[0] + (b[0] - a[0]) * s, a[1] + (b[1] - a[1]) * s];
      run(a, on(t)); run(on(u), b);
    }
  }
}
export const wallOf = (how: Parameters<typeof of<typeof plotWall.base>>[2], inks?: Partial<Inks>): Part => of(plotWall, 1, how, inks);

/** Lays one piece of the town and of the country round it. */
export function layTile(stock: Stock, land: Land, i: number, j: number): Tile {
  const p = stock.place, c = [cornerOf(p, i, j, land), cornerOf(p, i + 1, j, land), cornerOf(p, i + 1, j + 1, land), cornerOf(p, i, j + 1, land)] as const, whole = new Block(...c), middle = whole.middle, r = chance((Math.imul(i, 73856093) ^ Math.imul(j, 19349663) ^ 0x51f1) >>> 0);
  const spots: P2[] = [middle, ...c, whole.at(0.5, 0), whole.at(0, 0.5), whole.at(1, 0.5), whole.at(0.5, 1)], town = Math.max(...spots.map((s) => land.town(...s)));
  if (spots.every((s) => land.shore(...s) > 60)) return { i, j, quarter: null, stands: [], patches: [], middle };
  const quarter = quarterOf(p, land, i, j, middle), t = new Tiler(stock, land, quarter, r, hash2(i, Math.floor(j / 3), 41)), [n, e, s, w] = [width(p, j) / 2, width(p, i + 1) / 2, width(p, j + 1) / 2, width(p, i) / 2];
  if (town > 0.5) {
    t.ground(whole, quarter.ground, quarter.floor ?? 'earth', 0);
    // Each piece draws the roads on two of its sides; its neighbours draw the others.
    for (const [a, b, half] of [[c[0], c[1], n], [c[0], c[3], w]] as const) {
      const main = half * 2 >= p.grid.main && p.grid.main > p.grid.minor, pave = half > 5 ? (main ? 4 : 2.2) : 0;
      if (pave > 0) t.road(a, b, half * 2, '#a79d8c', 'paving', 1);
      t.road(a, b, (half - pave) * 2);
    }
    const inner = whole.inset(n, e, s, w);
    if (inner) {
      if (n > 6) t.along(...inner.side(0), 15, -1.6);
      if (w > 6) t.along(...inner.side(3), 15, -1.6);
      for (const k of [0, 3]) t.along(...inner.side(k), quarter.each ?? 34, -0.7, 'things');
      for (const k of [0, 1, 2, 3]) t.walk(...inner.side(k), -1.3, 21);
      quarter.streets.lay(t, inner);
    }
  }
  if (town < 0.98) country(t, whole, land);
  for (const way of land.ways ?? []) for (let k = 0; k + 1 < way.line.length; k += 1) cross(t, i, j, way.line[k]!, way.line[k + 1]!, way.wide, way.rail);
  return { i, j, quarter: town > 0.5 ? quarter : null, stands: t.stands, patches: t.patches, middle };
}
/** The part of a big road or a railway that lies in this piece: a bed, its tracks or lanes, and a green strip in the middle of a road. */
function cross(t: Tiler, i: number, j: number, a: P2, b: P2, wide: number, rail: boolean): void {
  const l = far(a, b), n = Math.max(1, Math.round(l / 24)), nx = -(b[1] - a[1]) / l, nz = (b[0] - a[0]) / l, on = (k: number, s: number): P2 => [a[0] + ((b[0] - a[0]) * k) / n + nx * s, a[1] + ((b[1] - a[1]) * k) / n + nz * s];
  for (let k = 0; k < n; k += 1) {
    const [pi, pj] = pieceAt(t.place, ...on(k + 0.5, 0), t.land);
    if (pi !== i || pj !== j) continue;
    const strip = (from: number, to: number, colour: string, floor: Floor, level: number): void => { t.patch([on(k, from), on(k + 1, from), on(k + 1, to), on(k, to)], colour, floor, level, 0.5, true); };
    strip(-wide / 2, wide / 2, rail ? '#7f7668' : '#6b6966', rail ? 'earth' : 'asphalt', 3);
    if (rail) for (let s = -wide / 2 + 5; s < wide / 2 - 3; s += 5.2) strip(s - 0.8, s + 0.8, '#57504a', 'asphalt', 4); else if (wide > 40) strip(-3, 3, '#7f8c55', 'grass', 4);
    if (!rail && wide > 40 && k % 2 === 0) for (const s of [-wide / 2 - 3, wide / 2 + 3]) t.tree(...on(k + 0.5, s));
  }
}
/** What lies between the town and the hills: fields, and the wood of the place. */
function country(t: Tiler, q: Block, land: Land): void {
  const { wood } = t.place, { r } = t, open = (x: number, z: number): boolean => land.town(x, z) <= 0.5 && land.shore(x, z) < -12;
  const crops = wood.crops ?? [], farm = wood.fields ?? 0;
  if (crops.length > 0 && hash2(Math.floor((q.a[0] + 1e6) / 900), Math.floor((q.a[1] + 1e6) / 900), 3) < farm) {
    const cut = (b: Block): void => {
      if (Math.max(b.wide, b.deep) > 130 || (b.wide * b.deep > 4200 && r.next() < 0.72)) { const long = b.wide > b.deep ? b : b.turned; for (const x of long.cut(r.span(0.36, 0.64), 1.2, r.span(-0.05, 0.05))) cut(x); return; }
      if (b.corners.every(([x, z]) => open(x, z) && land.wood(x, z) < 0.5)) t.patch([...b.corners], r.of(crops), 'field', 1, r.next(), true);
    };
    cut(q);
  }
  const list = t.of(wood.trees), n = (q.wide * q.deep * wood.thick) / 10_000;
  for (let k = 0; k < n; k += 1) {
    const [x, z] = q.at(r.next(), r.next()), w = land.wood(x, z);
    if (!open(x, z) || r.next() > w * w + 0.035) continue;
    const c = t.pick(1e3, 1e3, list);
    if (c) { const s = r.span(0.7, 1.3); t.put(c, x, z, r.next() * 6.28, s, s * r.span(0.9, 1.1), true); }
  }
}
