// The kit behind the pieces of the global campaign: power, homes, civic houses,
// works, and a plant on the move. A piece is drawn by one function, once in
// full and once cheaply for far off, and a third time for the windows that
// burn after dark. Those are a model of their own, so that by day nothing of
// them is there. One unit to a metre, front to the south.
import { BufferAttribute, BufferGeometry } from 'three';
import { chance, hash2 } from '../chance';
import type { Model } from '../scatter';
import { Solid, type P3 } from '../solid';
import type { Surface } from '../surfaces';

/** Paints of the campaign: few, strong, and the same on every continent. Regions differ in which they use. */
export const INK = {
  concrete: '#b3aa9a', pale: '#cdc4b2', cream: '#e6dcc2', lime: '#ded6c4', brick: '#a5674c', oldBrick: '#8f5a45', red: '#a3121a', teal: '#3b625d', ochre: '#c88a3a', yellow: '#cf9f30',
  iron: '#3a3633', steel: '#767b80', sheet: '#8f8c84', oxide: '#7c4236', rust: '#8a5236', pine: '#c09a62', timber: '#8a6a45', glass: '#7d9193', dark: '#22282a', laterite: '#935d43', earth: '#7d6148', blue: '#2f5f7f', slate: '#54585a',
} as const;

/** Something that belongs to a piece but is another model: somebody at work, a tree. */
export interface Dress {
  key: string;
  x: number;
  z: number;
  y?: number;
  turn?: number;
  size?: number;
  colour?: string;
  walk?: readonly [number, number, number, number];
}
/** How a part of a piece moves: what turns has its own place in the turn, and stands still when the piece is out of use. */
export function stirred(d: Dress, s: { own?: number; idle?: boolean }): { walk?: Dress['walk'] & {} } {
  if (!d.walk) return {};
  const wheel = d.key.startsWith('power.');
  return { walk: wheel ? [0, s.idle ? 0 : d.walk[1], ((s.own ?? 0) * 7.3 + d.walk[2]) % 1, 0] : d.walk };
}
/** Smoke, steam or dust that rises from a piece. */
export interface Plume { x: number; y: number; z: number; size: number; rise: number; thick: number; life: number; many: number; ink: readonly [number, number, number] }

export interface Piece {
  /** What it is, in plain words. */
  name: string;
  /** Its footprint, across and deep. */
  w: number;
  d: number;
  /** Up to how many metres it is drawn in full, and up to how many at all. */
  near: number;
  far?: number;
  /** It floats: its hull goes below nought. */
  afloat?: boolean;
  /** The most triangles it may have in full, where that is over 3,000. */
  most?: number;
  /** Draws it: in full or cheaply, with the panes that burn at night into `lit`. */
  draw(g: Solid, fine: boolean, lit: Solid): void;
  dress?: readonly Dress[];
  /** It turns where it stands. */
  turns?: boolean;
  plumes?: readonly Plume[];
}

const FAR = 14000;
/** Metres of a thing for a metre between it and the eye at which it covers two points of the screen. */
const SEEN = 0.0011;
/** Pieces with fewer triangles than this are drawn in full up to where their cheap form begins. */
const LIGHT = 900;
/** And pieces with more than this are heavy. */
const HEAVY = 3000;

/**
 * A form without the parts that are too small to be seen from so far. A part is all that hangs together. It shares
 * its corners with the whole form, so that it costs no more than a list of faces; null when little would be gained.
 */
export function thinned(g: BufferGeometry, far: number): BufferGeometry | null {
  const pos = (g.getAttribute('position') as BufferAttribute).array;
  const index = g.index as BufferAttribute;
  const root = new Map<string, number>();
  const up: number[] = [];
  const top = (i: number): number => { let k = i; while (up[k] !== k) { up[k] = up[up[k] as number] as number; k = up[k] as number; } return k; };
  // Faces of one part meet in places and not in corners, which each of them has for itself.
  const spot = new Int32Array(pos.length / 3);
  for (let i = 0; i < spot.length; i += 1) {
    const key = `${Math.round((pos[i * 3] as number) * 50)},${Math.round((pos[i * 3 + 1] as number) * 50)},${Math.round((pos[i * 3 + 2] as number) * 50)}`;
    let at = root.get(key);
    if (at === undefined) { at = up.length; up.push(at); root.set(key, at); }
    spot[i] = at;
  }
  const at = (i: number): number => spot[index.getX(i)] as number;
  for (let i = 0; i < index.count; i += 3) { const a = top(at(i)); up[top(at(i + 1))] = a; up[top(at(i + 2))] = a; }
  const parts = new Map<number, number[]>();
  for (let i = 0; i < index.count; i += 1) {
    const k = top(at(i));
    const v = index.getX(i) * 3;
    const b = parts.get(k) ?? [Infinity, Infinity, Infinity, -Infinity, -Infinity, -Infinity];
    for (let c = 0; c < 3; c += 1) { b[c] = Math.min(b[c] as number, pos[v + c] as number); b[c + 3] = Math.max(b[c + 3] as number, pos[v + c] as number); }
    parts.set(k, b);
  }
  // How wide a part is follows from its faces and its length, whichever way it leans: a rail is long and still not seen.
  const faces = new Map<number, number>();
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [0, 1, 2].map((k) => { const v = index.getX(i + k) * 3; return [pos[v] as number, pos[v + 1] as number, pos[v + 2] as number]; }) as [number[], number[], number[]];
    const [ux, uy, uz, vx, vy, vz] = [b[0]! - a[0]!, b[1]! - a[1]!, b[2]! - a[2]!, c[0]! - a[0]!, c[1]! - a[1]!, c[2]! - a[2]!];
    const k = top(at(i));
    faces.set(k, (faces.get(k) ?? 0) + Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx) / 2);
  }
  const least = far * SEEN;
  const seen = new Map([...parts].map(([k, b]) => { const long = Math.hypot(b[3]! - b[0]!, b[4]! - b[1]!, b[5]! - b[2]!) || 1; return [k, long > least && (faces.get(k) as number) / long / 2 > least * 0.5] as const; }));
  const kept: number[] = [];
  for (let i = 0; i < index.count; i += 3) if (seen.get(top(at(i)))) kept.push(index.getX(i), index.getX(i + 1), index.getX(i + 2));
  // What is made of bars alone, a mast, would vanish: it stays as it is.
  if (kept.length > index.count * 0.8 || kept.length < index.count * 0.12) return null;
  const out = new BufferGeometry();
  for (const [name, attribute] of Object.entries(g.attributes)) out.setAttribute(name, attribute);
  out.setIndex(new BufferAttribute(spot.length > 65535 ? new Uint32Array(kept) : new Uint16Array(kept), 1));
  out.boundingSphere = g.boundingSphere;
  return out;
}
/** The piece as a model: in full near by, then without what is too small to be seen, then cheaply for far off and for its shadow. */
export function pieceModel(p: Piece): Model {
  const [near, far] = [new Solid(), new Solid()];
  p.draw(near, true, new Solid());
  p.draw(far, false, new Solid());
  const [whole, cheap] = [near.build(), far.build()];
  const end = p.far ?? FAR;
  const first = Math.min(p.near * 0.4, 420);
  const half = near.triangles > LIGHT ? thinned(whole, first * 1.7) : null;
  // A heavy piece goes over to its cheap form sooner.
  const till = near.triangles > HEAVY ? Math.min(p.near, 900) : p.near;
  // A rotor is all blades, thin for their length, and nothing without them.
  const last = !p.turns && p.near * 2.2 < end ? thinned(cheap, p.near * 2.2) : null;
  return {
    finish: 'solid', shade: half ? 2 : 1, ...(p.turns ? { turns: true } : {}),
    lods: [{ geometry: whole, until: half ? first : till }, ...(half ? [{ geometry: half, until: till }] : []), { geometry: cheap, until: last ? p.near * 2.2 : end }, ...(last ? [{ geometry: last, until: end }] : [])],
  };
}
/** What burns in it after dark. It throws no shadow. */
export function pieceLights(p: Piece): Model {
  const lit = new Solid();
  p.draw(new Solid(), false, lit);
  // Where nobody has a lamp on, one speck under the floor keeps the mesh whole.
  if (lit.triangles === 0) lit.paint('#000000', 'plain').tri([0, -0.5, 0], [0.01, -0.5, 0], [0, -0.5, -0.01]);
  return { finish: 'solid', shade: null, lods: [{ geometry: lit.build(), until: p.far ?? FAR }] };
}

/** Lamplight of homes: mostly warm, now and then a cool one. The lamp surface burns five times as bright as its paint. */
const GLOW = ['#9c6a30', '#a8763a', '#8c5a26', '#b08048', '#7c4e22', '#7f8878'] as const;
export const lamp = (lit: Solid, i: number, k = 0): Solid => lit.paint(GLOW[Math.floor(hash2(i, k, 5) * GLOW.length)] as string, 'lamp');
/** A lamp on a wall or a mast. */
export function bulb(lit: Solid, x: number, y: number, z: number, r = 0.35, colour = '#d9a050'): void {
  lit.paint(colour, 'lamp').box(x - r, y - r * 0.5, z - r, x + r, y + r * 0.5, z + r, '');
}

export interface Side { x: number; z: number; turn: number; span: number }
/** The four sides of a block, each as a frame that looks outward: south, north, east, west. */
export const sides = (w: number, d: number): readonly [Side, Side, Side, Side] => [
  { x: 0, z: d / 2, turn: 0, span: w }, { x: 0, z: -d / 2, turn: 180, span: w }, { x: w / 2, z: 0, turn: -90, span: d }, { x: -w / 2, z: 0, turn: 90, span: d },
];
/** Works on each named side of a block, in a frame that looks outward. */
export function round(g: Solid, w: number, d: number, which: string, work: (s: Side, name: string) => void): void {
  for (const [i, s] of sides(w, d).entries()) { const name = 'snew'[i] as string; if (which.includes(name)) g.within(s.x, 0, s.z, s.turn, () => work(s, name)); }
}

/** A face with rows of windows in it, looking to +z of the frame. */
export interface Front { w: number; y: number; floors: number; storey: number; bays: number; colour: string; tint?: number; seed?: number; share?: number; open?: number }
export function front(g: Solid, lit: Solid, x: number, z: number, o: Front): void {
  const [x0, x1, top] = [x - o.w / 2, x + o.w / 2, o.y + o.floors * o.storey];
  g.paint(o.colour, 'windows', { tint: o.tint ?? 0, open: o.open ?? 1 }).picture([x0, o.y, z], [x1, o.y, z], [x1, top, z], [x0, top, z], 0, o.floors, o.bays, 0);
  glow(lit, x, z, o);
}
/** The windows of a face that burn. */
export function glow(lit: Solid, x: number, z: number, o: Front): void {
  const bay = o.w / o.bays;
  for (let i = 0; i < o.bays; i += 1) for (let f = 0; f < o.floors; f += 1) {
    if (hash2(i * 7 + f, f * 13 + (o.seed ?? 1), 9) > (o.share ?? 0.42)) continue;
    const c = x - o.w / 2 + (i + 0.5) * bay;
    const y = o.y + f * o.storey;
    lamp(lit, i + f * 31, o.seed ?? 1);
    for (const s of [-1, 1]) { const a = c + s * bay * 0.092; lit.quad([a - bay * 0.082, y + o.storey * 0.31, z + 0.06], [a + bay * 0.082, y + o.storey * 0.31, z + 0.06], [a + bay * 0.082, y + o.storey * 0.735, z + 0.06], [a - bay * 0.082, y + o.storey * 0.735, z + 0.06]); }
  }
}
/** Glass that burns from edge to edge, in panes, for halls. */
export function shine(lit: Solid, x0: number, y0: number, x1: number, y1: number, z: number, n: number, colour = '#8a6a3a'): void {
  const w = (x1 - x0) / n;
  lit.paint(colour, 'lamp');
  for (let i = 0; i < n; i += 1) lit.quad([x0 + i * w + w * 0.07, y0, z + 0.06], [x0 + (i + 1) * w - w * 0.07, y0, z + 0.06], [x0 + (i + 1) * w - w * 0.07, y1, z + 0.06], [x0 + i * w + w * 0.07, y1, z + 0.06]);
}
/** One face in the frame, from corner to corner. */
export const face = (g: Solid, x0: number, y0: number, x1: number, y1: number, z = 0): Solid => g.quad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]);
/** Flat ground or a flat roof. */
export const flat = (g: Solid, x0: number, z0: number, x1: number, z1: number, y = 0.05): Solid => g.quad([x0, y, z1], [x1, y, z1], [x1, y, z0], [x0, y, z0]);

/** A flat roof with a low wall round it. */
export function deck(g: Solid, w: number, d: number, y: number, h: number, wall: string, made: Surface, floor = '#a89a86'): void {
  flat(g.paint(floor, 'terrace'), -w / 2, -d / 2, w / 2, d / 2, y);
  const t = 0.3;
  g.paint(wall, made).box(-w / 2, y - 0.02, d / 2 - t, w / 2, y + h, d / 2).box(-w / 2, y - 0.02, -d / 2, w / 2, y + h, -d / 2 + t).box(-w / 2, y - 0.02, -d / 2 + t, -w / 2 + t, y + h, d / 2 - t, 'dns').box(w / 2 - t, y - 0.02, -d / 2 + t, w / 2, y + h, d / 2 - t, 'dns');
}
/** A roof of two slopes with its ridge along x, its gables filled with the wall. */
export interface Pitch { w: number; d: number; y: number; rise: number; over?: number; roof: string; made: Surface; wall?: string; walled?: Surface; tint?: number; wallTint?: number; edge?: string }
export function gable(g: Solid, o: Pitch): void {
  const [x, e, z] = [o.w / 2 + (o.over ?? 0.4), o.over ?? 0.4, o.d / 2 + (o.over ?? 0.4)];
  const low = o.y - (o.rise * e) / (o.d / 2);
  const top = o.y + o.rise;
  g.paint(o.roof, o.made, { tint: o.tint ?? 0 }).quad([-x, low, z], [x, low, z], [x, top, 0], [-x, top, 0]).quad([x, low, -z], [-x, low, -z], [-x, top, 0], [x, top, 0]);
  // The underside and the edge, so that a roof has a thickness.
  g.paint(o.edge ?? '#5b4a3a', 'wood', { open: 0.55 }).quad([x, low - 0.16, z], [-x, low - 0.16, z], [-x, top - 0.16, 0], [x, top - 0.16, 0]).quad([-x, low - 0.16, -z], [x, low - 0.16, -z], [x, top - 0.16, 0], [-x, top - 0.16, 0]);
  g.paint(o.edge ?? '#5b4a3a', 'wood').quad([-x, low - 0.16, z], [x, low - 0.16, z], [x, low, z], [-x, low, z]).quad([x, low - 0.16, -z], [-x, low - 0.16, -z], [-x, low, -z], [x, low, -z]);
  for (const s of [1, -1]) g.within(s * x, 0, 0, s > 0 ? -90 : 90, () => { g.quad([-z, low - 0.16, 0], [0, top - 0.16, 0], [0, top, 0], [-z, low, 0]).quad([0, top - 0.16, 0], [z, low - 0.16, 0], [z, low, 0], [0, top, 0]); });
  if (o.wall) for (const s of [1, -1]) g.within((s * o.w) / 2, 0, 0, s > 0 ? -90 : 90, () => { g.paint(o.wall as string, o.walled ?? 'plaster', { tint: o.wallTint ?? o.tint ?? 0 }).tri([-o.d / 2, o.y, 0], [o.d / 2, o.y, 0], [0, o.y + o.rise, 0]); });
}
/** A roof of four slopes. */
export function hip(g: Solid, o: Pitch): void {
  const e = o.over ?? 0.5;
  const [x, z] = [o.w / 2 + e, o.d / 2 + e];
  const [r, top] = [Math.max(0.01, x - z), o.y + o.rise];
  g.paint(o.roof, o.made, { tint: o.tint ?? 0 }).quad([-x, o.y, z], [x, o.y, z], [r, top, 0], [-r, top, 0]).quad([x, o.y, -z], [-x, o.y, -z], [-r, top, 0], [r, top, 0]).tri([x, o.y, z], [x, o.y, -z], [r, top, 0]).tri([-x, o.y, -z], [-x, o.y, z], [-r, top, 0]);
  g.paint(o.edge ?? '#5b4a3a', 'wood').box(-x, o.y - 0.2, -z, x, o.y, z, 'u');
}
/** A roof bent like a barrel, its axis along x. */
export function vault(g: Solid, w: number, d: number, y: number, rise: number, n: number, colour: string, made: Surface = 'sheet'): void {
  g.paint(colour, made).sheet(1, n, (u, v) => [(u - 0.5) * w, y + Math.sin(Math.PI * v) * rise, d / 2 - v * d], w, d * 1.15);
}
/** The end wall under a barrel roof, in a frame that looks outward. */
export function vaultEnd(g: Solid, d: number, y: number, rise: number, n: number): void {
  g.sheet(n, 1, (u, v) => [(u - 0.5) * d, y + v * Math.sin(Math.PI * u) * rise, 0], d, rise);
}

/** A tube lying along x or z, its two mouths dark or shut. */
export function drum(g: Solid, x: number, y: number, z: number, way: 'x' | 'z', r: number, length: number, colour: string, n: number, mouth: string | null = '#1d1b1a', made: Surface = 'enamel'): void {
  g.within(x, y, z, way === 'x' ? 0 : -90, () => {
    g.paint(colour, made).lathe(0, -length / 2, 0, [[r, 0], [r, length]], n);
    g.paint(mouth ?? colour, mouth ? 'plain' : made, { open: mouth ? 0.4 : 1 }).lathe(0, -length / 2, 0, [[0, 0], [r, 0]], n).lathe(0, length / 2, 0, [[r, 0], [0, 0.001]], n);
  }, 0, 90);
}

/** Strokes of a stencilled figure: which of the seven are cut. */
const CUT: readonly string[] = ['abcdef', 'bc', 'abged', 'abgcd', 'fgbc', 'afgcd', 'afgedc', 'abc', 'abcdefg', 'abcdfg'];
/** A number in stencil, `h` metres high, on the face of the frame. */
export function figures(g: Solid, n: number, x: number, y: number, h: number, z = 0.03): void {
  const text = String(n).padStart(2, '0');
  const [w, t] = [h * 0.5, h * 0.15];
  let at = x - (text.length * (w + t * 1.4) - t * 1.4) / 2;
  for (const c of text) {
    for (const s of CUT[Number(c)] as string) {
      const box: readonly [number, number, number, number] = s === 'a' ? [t, h - t, w - t, h] : s === 'g' ? [t, (h - t) / 2, w - t, (h + t) / 2] : s === 'd' ? [t, 0, w - t, t]
        : s === 'b' ? [w - t, h / 2 + t / 2, w, h - t / 2] : s === 'c' ? [w - t, t / 2, w, h / 2 - t / 2] : s === 'e' ? [0, t / 2, t, h / 2 - t / 2] : [0, h / 2 + t / 2, t, h - t / 2];
      face(g, at + box[0], y - h / 2 + box[1], at + box[2], y - h / 2 + box[3], z);
    }
    at += w + t * 1.4;
  }
}
/** Works on a flat top as on a face: right is east and up is north. */
export const onTop = (g: Solid, x: number, y: number, z: number, work: () => void): Solid => g.within(x, y, z, 0, work, -90);

/** A packing case of boards with its battens, its number on the lid and on the front. */
export function crate(g: Solid, x: number, y: number, z: number, w: number, h: number, d: number, n: number, fine: boolean, colour: string = INK.pine): void {
  g.paint(n % 4 === 1 ? '#ad8750' : colour, 'wood').block(x, y, z, w, h, d);
  if (!fine) return;
  g.paint('#7d5c36', 'wood');
  const [a, b] = [w / 2 - 0.12, d / 2 - 0.12];
  for (const s of [-1, 1]) {
    flat(g, x + s * a - 0.12, z - d / 2, x + s * a + 0.12, z + d / 2, y + h + 0.03);
    flat(g, x - w / 2, z + s * b - 0.12, x + w / 2, z + s * b + 0.12, y + h + 0.03);
    face(g, x + s * a - 0.12, y, x + s * a + 0.12, y + h, z + d / 2 + 0.03);
  }
  g.paint('#2a1c18', 'plain');
  if (n > 0) onTop(g, x, y + h, z, () => figures(g, n, 0, 0, Math.min(1.6, d * 0.55, w * 0.62), 0.05));
}

export type Tool = 'press' | 'lathe' | 'mill' | 'borer';
/** How much floor each takes, across and deep. */
export const TOOL: Readonly<Record<Tool, readonly [number, number]>> = { press: [5, 4], lathe: [11, 3], mill: [8, 5], borer: [6.4, 6.4] };
/** A heavy machine tool, in the grey-green its makers have used for a century so that eyes rest on it. On skids it stands on two baulks, lashed. */
export function tool(g: Solid, kind: Tool, x: number, y: number, z: number, turn: number, fine: boolean, skids = false): void {
  const GREEN = '#47705f';
  const PALE = '#cfd2bd';
  const lift = skids ? 0.55 : 0;
  g.within(x, y, z, turn, () => {
    const [w, d] = TOOL[kind];
    if (!fine) {
      // From far off a bed and what stands on it are enough.
      g.paint(GREEN, 'enamel').box(-w / 2, 0, -d * 0.3, w / 2, lift + 1, d * 0.3);
      if (kind === 'press') g.box(-2.4, lift + 1, -1.4, 2.4, 7, 1.4).paint(INK.yellow, 'enamel').box(-1.3, 7, -1, 1.3, 7.7, 1);
      else if (kind === 'lathe') g.box(-5.3, lift + 1, -1.2, -3, lift + 2.9, 1.2);
      else g.box(-1.1, lift + 1, kind === 'borer' ? -3 : -2.5, 1.1, lift + 5.6, kind === 'borer' ? -1.4 : 2.5);
      return;
    }
    if (skids) {
      g.paint(INK.timber, 'wood');
      for (const s of [-1, 1]) g.box(-w / 2 - 1, 0, s * d * 0.33 - 0.25, w / 2 + 1, 0.35, s * d * 0.33 + 0.25);
      for (const s of fine ? [-0.8, 0, 0.8] : [0]) g.box(s * w * 0.5 - 0.2, 0.35, -d / 2, s * w * 0.5 + 0.2, 0.55, d / 2);
    }
    g.within(0, lift, 0, 0, () => {
      if (kind === 'press') {
        // Sized on a forging press of about a thousand tonnes: seven metres high.
        g.paint(GREEN, 'enamel').box(-2.4, 0, -1.7, 2.4, 1.3, 1.7).box(-2.4, 1.3, -1.2, -1.4, 5.2, 1.2, 'ud').box(1.4, 1.3, -1.2, 2.4, 5.2, 1.2, 'ud').box(-2.5, 5.2, -1.6, 2.5, 7, 1.6, '');
        g.paint(INK.steel, 'enamel').box(-1.3, 3.1, -1, 1.3, 4.2, 1, '').paint(INK.yellow, 'enamel').box(-1.3, 7, -1, 1.3, 7.7, 1);
        if (fine) g.paint('#aab0b0', 'enamel').post(-0.7, 4.2, 0, 0.28, 1, 6).post(0.7, 4.2, 0, 0.28, 1, 6).paint(PALE, 'enamel').box(2.5, 1.3, -0.5, 3, 3, 0.5);
      } else if (kind === 'lathe') {
        // A lathe for shafts, ten metres between its ends.
        g.paint(GREEN, 'enamel').box(-5.2, 0, -1, 5.2, 1, 1).box(-5.3, 1, -1.2, -3, 2.9, 1.2).box(3.6, 1, -0.7, 4.8, 2.1, 0.7);
        drum(g, 0.3, 1.8, 0, 'x', 0.42, 6.6, '#b9bdbb', fine ? 10 : 5, '#8b8f8f');
        g.paint(INK.yellow, 'enamel').box(-1.2, 1, 0.4, 0.2, 2.3, 1.5);
        if (fine) { drum(g, -2.85, 1.8, 0, 'x', 0.95, 0.3, INK.steel, 12, INK.steel); g.paint(PALE, 'enamel').box(-4.9, 2.9, -0.8, -3.6, 3.3, 0.8); }
      } else if (kind === 'mill') {
        // A planing mill: a table that runs under a portal.
        g.paint(GREEN, 'enamel').box(-4, 0, -1.2, 4, 0.9, 1.2).box(-0.9, 0, -2.4, 0.9, 4.8, -1.5, 'd').box(-0.9, 0, 1.5, 0.9, 4.8, 2.4, 'd').box(-1.1, 4.8, -2.5, 1.1, 6, 2.5, '');
        g.paint('#a9aeac', 'enamel').box(-2.8, 0.9, -1, 3.4, 1.25, 1).paint(INK.yellow, 'enamel').box(0.9, 3, -0.8, 1.7, 4.8, 0.8, '');
        if (fine) g.paint(INK.rust, 'enamel').box(-2.2, 1.25, -0.7, 0.4, 2, 0.7).paint(PALE, 'enamel').box(-2.4, 0, 1.8, -1.6, 2.2, 2.6);
      } else {
        // A boring mill: a round table five metres across.
        g.paint(GREEN, 'enamel').lathe(0, 0, 0, [[2.9, 0], [2.9, 0.8], [0, 0.8]], fine ? 16 : 8).box(-3.2, 0, -3, -2.2, 5.6, -1.4, 'd').box(2.2, 0, -3, 3.2, 5.6, -1.4, 'd').box(-3.3, 4, -2.9, 3.3, 5.4, -1.6, '');
        g.paint('#a9aeac', 'enamel').lathe(0, 0.8, 0, [[2.5, 0], [2.5, 0.35], [0, 0.35]], fine ? 16 : 8).paint(INK.yellow, 'enamel').box(-0.6, 2.4, -1.6, 0.6, 5.8, -0.7, '');
        if (fine) g.paint(INK.rust, 'enamel').lathe(0, 1.15, 0, [[1.7, 0], [1.7, 0.9], [1.2, 0.9], [1.2, 0.3], [0, 0.3]], 14);
      }
    });
    if (skids && fine) { g.paint('#e2d6b8', 'jute'); for (const s of [-0.28, 0.28]) g.box(s * w - 0.08, 0.5, -d / 2 - 0.04, s * w + 0.08, 1.7 + lift, d / 2 + 0.04, 'd'); }
  });
}
/** What a machine leaves in the floor: its bed of clean concrete, the bolts, and the drain for its oil. */
export function trace(g: Solid, kind: Tool, x: number, y: number, z: number, turn: number, fine: boolean): void {
  g.within(x, y, z, turn, () => {
    const [w, d] = TOOL[kind];
    flat(g.paint('#5b524a', 'concrete', { open: 0.75 }), -w / 2 - 0.3, -d / 2 - 0.3, w / 2 + 0.3, d / 2 + 0.3, 0.03);
    flat(g.paint('#dcd3c0', 'concrete'), -w / 2 + 0.4, -d / 2 + 0.4, w / 2 - 0.4, d / 2 - 0.4, 0.05);
    if (fine) { g.paint('#6a3b28', 'enamel'); for (const a of [-1, 1]) for (const b of [-1, 1]) g.block(a * (w / 2 - 0.1), 0, b * (d / 2 - 0.1), 0.18, 0.5, 0.18); }
  });
}

/** A roof frame of steel over a span along z, at a place on x: straight below, sloped above. */
export function truss(g: Solid, x: number, z: number, span: number, y: number, rise: number, fine: boolean, colour: string = INK.oxide): void {
  g.paint(colour, 'enamel');
  const h = span / 2;
  g.beam([x, y, z - h], [x, y, z + h], 0.22, 0.24);
  for (const s of [-1, 1]) g.beam([x, y + 0.5, z + s * h], [x, y + rise + 0.5, z], 0.22, 0.24);
  if (!fine) return;
  for (const s of [-1, 1]) g.bar([x, y, z + s * h * 0.33], [x, y + rise * 0.34 + 0.5, z + s * h * 0.66], 0.08, 3).bar([x, y, z + s * h * 0.33], [x, y + rise + 0.4, z], 0.08, 3);
}
/** The same frame laid flat on baulks, along x. */
export function trussFlat(g: Solid, x: number, y: number, z: number, span: number, rise: number, fine: boolean): void {
  g.paint(INK.oxide, 'enamel');
  const h = span / 2;
  g.beam([x - h, y, z + rise / 2], [x + h, y, z + rise / 2], 0.28, 0.22);
  for (const s of [-1, 1]) { g.beam([x + s * h, y, z + rise / 2 - 0.5], [x, y, z - rise / 2 - 0.5], 0.28, 0.22); if (fine) g.beam([x + s * h * 0.33, y, z + rise / 2], [x + s * h * 0.6, y, z + rise * 0.1 - 0.5], 0.16, 0.16).beam([x + s * h * 0.33, y, z + rise / 2], [x, y, z - rise / 2 - 0.4], 0.16, 0.16); }
}
/** Sheets of a roof in a bundle, the red of the roof they came from, with the strap round them. */
export function bundle(g: Solid, x: number, y: number, z: number, w: number, d: number, h: number, fine: boolean, colour: string = INK.oxide): void {
  if (fine) g.paint(INK.timber, 'wood').box(x - w * 0.35 - 0.15, y, z - d / 2, x - w * 0.35 + 0.15, y + 0.2, z + d / 2).box(x + w * 0.35 - 0.15, y, z - d / 2, x + w * 0.35 + 0.15, y + 0.2, z + d / 2);
  g.paint(colour, 'sheet').block(x, y + 0.2, z, w, h, d, '');
  if (fine) g.paint(INK.cream, 'enamel').box(x - w * 0.2 - 0.07, y + 0.2, z - d / 2 - 0.03, x - w * 0.2 + 0.07, y + h + 0.23, z + d / 2 + 0.03, 'dew').box(x + w * 0.2 - 0.07, y + 0.2, z - d / 2 - 0.03, x + w * 0.2 + 0.07, y + h + 0.23, z + d / 2 + 0.03, 'dew');
}

/** A crane on wheels with its feet out, its arm towards +x of its frame. Sized on a lorry crane of fifty tonnes. */
export function craneOnWheels(g: Solid, x: number, z: number, turn: number, reach: number, height: number, hook: number, fine: boolean): void {
  g.within(x, 0, z, turn, () => {
    g.paint(INK.yellow, 'enamel').box(-7, 1.1, -1.4, 5, 2.1, 1.4, '').box(-3.4, 2.1, -1.5, 1, 4, 1.2);
    g.paint(INK.cream, 'enamel').box(5, 0.8, -1.4, 7.2, 3.2, 1.4, '').paint(INK.dark, 'enamel').box(5.3, 2.1, -1.45, 7.25, 2.9, 1.45, 'udw').box(-3, 4, -1.5, -0.6, 5, 0, 'd');
    g.paint('#4a4743', 'concrete').box(-5.4, 2.1, -1.4, -3.4, 3.6, 1.4);
    g.paint(INK.yellow, 'enamel');
    const [from, to]: readonly [P3, P3] = [[-1.4, 3.6, 0.5], [reach, height, 0.5]];
    if (fine) {
      const at = (t: number, a: number, b: number): P3 => [from[0] + (to[0] - from[0]) * t, from[1] + (to[1] - from[1]) * t + a * (1 - t * 0.6), 0.5 + b * (1 - t * 0.6)];
      for (const [a, b] of [[0.5, -0.5], [0.5, 0.5], [-0.5, 0]] as const) g.beam(at(0, a, b), at(1, a, b), 0.18, 0.18);
      for (let i = 0; i < 12; i += 1) { const s = i % 2 === 0 ? 0.5 : -0.5; g.bar(at(i / 12, 0.5, s), at((i + 1) / 12, 0.5, -s), 0.06, 3).bar(at(i / 12, 0.5, s), at((i + 1) / 12, -0.5, 0), 0.06, 3); }
      for (const a of [-5.8, 3.8]) for (const s of [-1, 1]) g.box(a - 0.2, 0.9, s * 1.4 - (s < 0 ? 2 : 0), a + 0.2, 1.2, s * 1.4 + (s > 0 ? 2 : 0), '').post(a, 0, s * 3.3, 0.45, 1, 6);
      g.paint('#1d1b19', 'plain');
      for (const a of [-5, -3.5, 1.5, 3, 5.9]) for (const s of [-1.2, 1.2]) g.within(a, 0.55, s, -90, () => g.lathe(0, -0.2, 0, [[0, 0], [0.55, 0], [0.55, 0.4], [0, 0.4]], 8), 0, 90);
    } else g.beam(from, to, 0.7, 0.7).paint('#1d1b19', 'plain').box(-6, 0, -1.3, 6.4, 1.1, 1.3, 'd');
    g.paint('#22211f', 'plain').bar(to, [reach, hook, 0.5], 0.05, 3).paint(INK.red, 'enamel').block(reach, hook, 0.5, 0.7, 0.9, 0.7, '');
  });
}

/** A piece of track along x with its sleepers, lying on the ground. */
export function rails(g: Solid, x0: number, x1: number, z: number, fine: boolean): void {
  flat(g.paint('#8d8172', 'ballast'), x0, z - 1.9, x1, z + 1.9, 0.09);
  if (fine) { g.paint('#6f675c', 'concrete'); for (let x = x0 + 0.6; x < x1; x += 1.5) flat(g, x - 0.14, z - 1.35, x + 0.14, z + 1.35, 0.15); }
  g.paint('#6d625a', 'enamel');
  for (const s of [-0.86, 0.86]) g.box(x0, 0.09, z + s - 0.05, x1, 0.32, z + s + 0.05, 'dew');
}
/** Posts and rails, or mesh, round a yard: along a line of the ground. */
export function fence(g: Solid, a: readonly [number, number], b: readonly [number, number], h: number, colour: string, fine: boolean, made: Surface = 'enamel'): void {
  const l = Math.hypot(b[0] - a[0], b[1] - a[1]);
  // Along a big yard the posts stand further apart than they would: there are enough of them.
  const n = Math.max(1, Math.round(l / (l > 60 ? 13 : 6)));
  g.paint(colour, made);
  if (!fine) { g.beam([a[0], h * 0.8, a[1]], [b[0], h * 0.8, b[1]], 0.1, 0.25); return; }
  for (const y of [h * 0.35, h * 0.95]) g.bar([a[0], y, a[1]], [b[0], y, b[1]], 0.05, 3);
  for (let i = 0; i <= n; i += 1) g.block(a[0] + ((b[0] - a[0]) * i) / n, 0, a[1] + ((b[1] - a[1]) * i) / n, 0.14, h, 0.14, 'ud');
}
/** Poles and planks before a face. In a frame that looks outward, from x0 to x1 and up to y1. */
export function scaffold(g: Solid, x0: number, x1: number, y1: number, z: number, fine: boolean, colour: string = INK.timber): void {
  g.paint(colour, 'wood');
  const step = fine ? 3 : 6;
  for (let x = x0; x <= x1 + 0.01; x += step) for (const e of fine ? [0.2, 1.4] : [1.4]) g.bar([x, 0, z + e], [x, y1 + 1, z + e], 0.08, 3);
  for (let y = 2.2; y < y1; y += 2.2) g.box(x0, y, z + 0.15, x1, y + 0.08, z + 1.45, '');
  if (fine) for (let x = x0; x < x1 - 0.01; x += step * 2) g.bar([x, 0, z + 1.4], [Math.min(x1, x + step), y1, z + 1.4], 0.05, 3);
}
/** Cloths on a line between two points, in many colours. */
export function washing(g: Solid, x0: number, x1: number, y: number, z: number, seed: number): void {
  const rnd = chance(seed);
  for (let x = x0; x < x1 - 0.8; x += rnd.span(1, 1.7)) if (rnd.odds(0.75)) { g.paint(rnd.of(['#e4ded0', INK.red, INK.ochre, '#5d7f95', '#d9c9b0', '#7d8f58']), 'plain', { sway: 0.08 }); const h = rnd.span(0.7, 1.3); face(g, x, y - h, x + 0.85, y, z); g.quad([x + 0.85, y - h, z - 0.02], [x, y - h, z - 0.02], [x, y, z - 0.02], [x + 0.85, y, z - 0.02]); }
}
/** Tables with a bench on each side, in rows. */
export function tables(g: Solid, x0: number, z0: number, nx: number, nz: number, fine: boolean, y = 0): void {
  for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) {
    const [x, z] = [x0 + i * 5.2, z0 + k * 3.4];
    g.paint('#a97c4c', 'wood').box(x - 2, y + 0.7, z - 0.4, x + 2, y + 0.78, z + 0.4, fine ? '' : 'd');
    if (fine) g.box(x - 2, y + 0.4, z - 1, x + 2, y + 0.46, z - 0.7, 'd').box(x - 2, y + 0.4, z + 0.7, x + 2, y + 0.46, z + 1, 'd');
  }
}
/** A bent sheet of rock: a slope of broken stone with flat facets, over a rectangle, from a height at the back to one in front. */
export function rock(g: Solid, x0: number, z0: number, x1: number, z1: number, high: (u: number, v: number) => number, nu: number, nv: number, seed: number, colour = '#8d7f6c'): void {
  const at = (i: number, k: number): P3 => {
    const [u, v] = [i / nu, k / nv];
    const edge = i === 0 || k === 0 || i === nu || k === nv;
    const j = edge ? 0 : 0.7;
    return [x0 + (x1 - x0) * (u + ((hash2(i, k, seed) - 0.5) * j) / nu), Math.max(0, high(u, v) * (0.82 + 0.36 * hash2(i, k, seed + 1))), z1 + (z0 - z1) * (v + ((hash2(i, k, seed + 2) - 0.5) * j) / nv)];
  };
  g.paint(colour, 'soil');
  for (let i = 0; i < nu; i += 1) for (let k = 0; k < nv; k += 1) g.tri(at(i, k), at(i + 1, k), at(i + 1, k + 1)).tri(at(i, k), at(i + 1, k + 1), at(i, k + 1));
}

/** Grass that has come up by itself: a patch with a ragged edge, no two alike. */
export function meadow(g: Solid, x: number, z: number, w: number, d: number, fine: boolean, y = 0.07): void {
  const n = fine ? 22 : 9;
  const at = (i: number): P3 => { const a = ((i % n) / n) * Math.PI * 2; const r = 0.78 + 0.3 * hash2(i % n, Math.round(x * 3 + z), 6); return [x + (Math.cos(a) * w * r) / 2, y, z + (Math.sin(a) * d * r) / 2]; };
  g.paint('#77804a', 'grass');
  for (let i = 0; i < n; i += 1) g.tri([x, y, z], at(i + 1), at(i));
}

type Pose = 'signals' | 'works' | 'carries' | 'walks';
/** Somebody of a crew, in a helmet: guiding a load, at a bolt, with a board on the shoulder, on the way. The jacket takes the colour of each one. */
export function hand(pose: Pose): Model {
  const make = (n: number): Solid => {
    const g = new Solid();
    for (const [i, s] of [1, -1].entries()) {
      g.paint('#3d4650', 'plain', { limb: i + 1, open: 0.8 }).bar([s * 0.1, 0.05, 0], [s * 0.09, 0.9, 0], 0.07, n, 0.1);
      if (n > 3) g.paint('#2a211b', 'plain', { limb: i + 1 }).block(s * 0.1, 0, 0.05, 0.12, 0.1, 0.28);
    }
    const body = { limb: 5, tint: 1 } as const;
    g.paint('#ffffff', 'plain', body).lathe(0, 0.82, 0, [[0.19, 0], [0.17, 0.12], [0.2, 0.42], [0.19, 0.52], [0.06, 0.62]], n + 2);
    if (n > 3) g.paint(INK.cream, 'plain', { limb: 5 }).lathe(0, 1.02, 0, [[0.192, 0], [0.2, 0.07]], n + 2);
    g.paint('#7d5238', 'plain', { limb: 5 }).lathe(0, 1.42, 0, [[0.055, 0], [0.09, 0.08], [0.09, 0.18]], n);
    g.paint(pose === 'signals' ? INK.red : '#e8e2d0', 'enamel', { limb: 5 }).lathe(0, 1.58, 0, [[0.155, 0], [0.125, 0.05], [0.115, 0.11], [0, 0.18]], n + 1);
    for (const [i, s] of [1, -1].entries()) {
      const up = pose === 'signals' && s > 0;
      const over = pose === 'carries';
      const elbow: P3 = up ? [s * 0.42, 1.56, 0.05] : over ? [s * 0.32, 1.22, 0.16] : pose === 'works' ? [s * 0.27, 1.12, 0.2] : [s * 0.27, 1.12, 0];
      const wrist: P3 = up ? [s * 0.46, 1.95, 0.08] : over ? [s * 0.24, 1.46, 0.1] : pose === 'works' ? [s * 0.1, 1.08, 0.46] : [s * 0.28, 0.88, 0.05];
      const limb = pose === 'works' || pose === 'walks' ? 3 + i : 0;
      g.paint('#ffffff', 'plain', { tint: 1, limb }).bar([s * 0.18, 1.32, 0], elbow, 0.065, n, 0.05).bar(elbow, wrist, 0.05, n, 0.035);
    }
    if (pose === 'carries') g.paint(INK.pine, 'wood').box(0.12, 1.5, -1.5, 0.36, 1.58, 1.5, '');
    if (pose === 'signals' && n > 3) g.paint(INK.red, 'plain').box(0.38, 1.95, 0.06, 0.68, 2.2, 0.08, '');
    return g;
  };
  return { finish: 'solid', small: true, shade: 1, lods: [{ geometry: make(7).build(), until: 160 }, { geometry: make(3).build(), until: 1300 }] };
}
/** Jackets of a crew: what each brought from home, with a good deal of red and ochre in it. */
export const JACKETS = ['#b5482f', '#c88a3a', '#d9b04a', '#39506a', '#5f7f7a', '#cfc6b0', '#a3121a', '#6d7f56'] as const;
/** People at places, each with a jacket of their own. */
export const crew = (list: readonly (readonly [pose: Pose, x: number, z: number, turn: number, y?: number, way?: number])[]): Dress[] =>
  list.map(([pose, x, z, turn, y = 0, way = 0], i) => ({ key: `crew.${pose}`, x, z, y, turn, colour: JACKETS[(i * 5 + 2) % JACKETS.length] as string, walk: way > 0 ? [way, 1.2, hash2(i, 3, 1), 1.4] : pose === 'works' ? [0, 2.4 + hash2(i, 1, 2), hash2(i, 2, 2), 0] : [0, 0, 0, 0] }));
/** Trees at places. */
export const grove = (sort: string, list: readonly (readonly [x: number, z: number, size?: number])[]): Dress[] => list.map(([x, z, size = 1], i) => ({ key: `tree.${sort}`, x, z, size, turn: (i * 137) % 360 }));
