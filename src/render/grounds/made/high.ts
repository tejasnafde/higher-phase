// How high a made ground lies, for the picture: the heights of its cells as one
// smooth land with crests and gullies, and cut into it the beds of its waters,
// level land for its works and plots, its roads, its track, its pits and tips.
// In metres from the ground's north-west corner; nought is the water.
import type { Rect } from '../../place';
import { ease, Field, graded, noise, Relief, ridges, type Cutting, type Dig, type Pad, type ReliefPlan, type Skin } from '../../relief';
import { pack } from '../../solid';
import { DEEP, WIDE, type MadeGround } from '../../../ground';
import { OUT, type P2, type WideGround } from './wide';

const CELL = 100;
const EVERY = { track: 12, road: 10 } as const;

export interface Way { pts: readonly P2[]; half: number }
export interface High {
  relief: Relief;
  /** Heights of the top of the sleepers' bed's foot, and of the middle of each road, point by point. */
  track: number[];
  roads: number[][];
  /** Heights for whoever moves: a road over a bridge, the land elsewhere. */
  way(x: number, z: number): number;
  /** Where the track lies, or null away from it. */
  rail(x: number, z: number): number | null;
}
/** Metres over the water that a bridge and a track have to lie. */
const OVER = { road: 3.6, track: 3.2, canal: 2.5 } as const;
/** Half of a canal with both its banks. */
export const DYKE = 33;

const clamp = (v: number, a: number, b: number): number => (v < a ? a : v > b ? b : v);

/** Asks which points of a set of lines lie near a place, and how far. */
class Close {
  private readonly at = new Map<number, { x: number; z: number; y: number }[]>();
  constructor(private readonly size: number) {}
  add(pts: readonly P2[], y?: readonly number[]): void { pts.forEach(([x, z], i) => { const k = this.key(x, z); const p = { x, z, y: y?.[i] ?? 0 }; const list = this.at.get(k); if (list) list.push(p); else this.at.set(k, [p]); }); }
  private key(x: number, z: number, a = 0, b = 0): number { return (Math.floor(x / this.size) + a + 4000) * 10000 + Math.floor(z / this.size) + b + 4000; }
  /** What its points say together, the near ones more: it goes evenly from one to the next. */
  mean(x: number, z: number, most: number): number | null {
    let [sum, weight] = [0, 0];
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const p of this.at.get(this.key(x, z, a, b)) ?? []) { const w = Math.max(0, 1 - Math.hypot(p.x - x, p.z - z) / most) ** 2; sum += p.y * w; weight += w; }
    return weight > 0 ? sum / weight : null;
  }
  /** The nearest within one square's width, or null. */
  near(x: number, z: number, most: number): { y: number; far: number } | null {
    let best: { y: number; far: number } | null = null;
    for (const a of [-1, 0, 1]) for (const b of [-1, 0, 1]) for (const p of this.at.get(this.key(x, z, a, b)) ?? []) { const far = Math.hypot(p.x - x, p.z - z); if (far <= most && (!best || far < best.far)) best = { y: p.y, far }; }
    return best;
  }
}

/** Heights of cells, softened, read with a curve that has no corners. */
function smoothLand(values: Float32Array, w: number, d: number, out: number): (x: number, z: number) => number {
  const curve = (t: number): readonly [number, number, number] => [0.5 * (0.5 - t) ** 2, 0.75 - t * t, 0.5 * (0.5 + t) ** 2];
  return (x, z) => {
    const [fx, fy] = [clamp(x / CELL - 0.5 + out, 1, w - 2.001), clamp(z / CELL - 0.5 + out, 1, d - 2.001)];
    const [ix, iy] = [Math.round(fx), Math.round(fy)];
    const [cu, cv] = [curve(fx - ix), curve(fy - iy)];
    let h = 0;
    for (let b = 0; b < 3; b += 1) for (let a = 0; a < 3; a += 1) h += (values[(iy + b - 1) * w + ix + a - 1] as number) * (cu[a] as number) * (cv[b] as number);
    return h;
  };
}

export interface Shape { track: readonly P2[]; roads: readonly Way[]; canals: readonly (readonly P2[])[]; /** Where on the squares of the survey a place lies. */ from(x: number, z: number): P2; look: { hill: string; bank: string; snow?: boolean; lush: number } }

/** Which boxes of cells touch, as groups. */
function touching<T extends { x: number; y: number; w: number; d: number }>(boxes: readonly T[]): T[][] {
  const left = [...boxes];
  const out: T[][] = [];
  while (left.length > 0) {
    const group = [left.pop() as T];
    for (let i = 0; i < group.length; i += 1) { const a = group[i] as T; for (let k = left.length - 1; k >= 0; k -= 1) { const b = left[k] as T; if (a.x <= b.x + b.w && b.x <= a.x + a.w && a.y <= b.y + b.d && b.y <= a.y + a.d) { group.push(b); left.splice(k, 1); } } }
    out.push(group);
  }
  return out;
}

export function heighten(m: MadeGround, wide: WideGround, s: Shape): High {
  const { profile, survey, seed } = m;
  const hilly = profile.terrain === 'valley' || profile.terrain === 'hills';
  /** Cells round the ground for which the land has a height; mountains need more room to come down again. */
  const out = hilly ? 60 : OUT;
  const [gw, gd] = [WIDE + out * 2, DEEP + out * 2];
  const own = (x: number, y: number): number => (survey.height[clamp(y, 0, DEEP - 1) * WIDE + clamp(x, 0, WIDE - 1)] as number) / 10;
  // On the plain of a canal the fields were levelled for the water long ago.
  const mean = [...survey.height].sort((a, b) => a - b)[survey.height.length >> 1] as number / 10;
  const flat = profile.water === 'canal';

  const values = new Float32Array(gw * gd);
  for (let j = 0; j < gd; j += 1) for (let i = 0; i < gw; i += 1) {
    const [x, y] = [i - out, j - out];
    const past = Math.max(-x, x - WIDE + 1, -y, y - DEEP + 1, 0);
    let h = own(x, y);
    if (flat) h = (h - mean) * 0.3;
    // The survey's heights are gentle; in a mountain valley the sides go up as sides do.
    if (profile.terrain === 'valley') h += Math.max(0, h - 16) * 0.55;
    if (past > 0) {
      const wet = wide.letter(x, y) === 'w' || wide.letter(x, y) === 'k';
      if (hilly && !wet && (wide.hill(x, y) || profile.terrain === 'valley' && Math.abs(y - DEEP / 2) > 9)) h += past * (profile.terrain === 'valley' ? 27 : 11) * (0.6 + 0.8 * (0.5 + 0.5 * noise(x / 9, y / 9, seed + 3))) * (1 - ease(6, 26, past) * 0.55);
      else if (profile.terrain === 'rolling' && !wet) h += (1 - Math.exp(-past / 6)) * 9 * noise(x / 8, y / 8, seed + 4);
      h *= 1 - ease(hilly ? 26 : 9, out - 2, past);
    }
    values[j * gw + i] = h;
  }
  const soft = new Float32Array(gw * gd);
  for (let j = 0; j < gd; j += 1) for (let i = 0; i < gw; i += 1) {
    let [sum, weight] = [0, 0];
    for (let b = -1; b <= 1; b += 1) for (let a = -1; a <= 1; a += 1) { const k = (2 - Math.abs(a)) * (2 - Math.abs(b)); sum += (values[clamp(j + b, 0, gd - 1) * gw + clamp(i + a, 0, gw - 1)] as number) * k; weight += k; }
    soft[j * gw + i] = sum / weight;
  }
  const rough = new Float32Array(gw * gd);
  for (let j = 1; j < gd - 1; j += 1) for (let i = 1; i < gw - 1; i += 1) {
    const at = j * gw + i;
    const lean = Math.hypot((soft[at + 1] as number) - (soft[at - 1] as number), (soft[at + gw] as number) - (soft[at - gw] as number)) / 2;
    // Metres of gully for metres of rise in a cell: only where nobody sows or builds.
    rough[at] = hilly ? ease(6, 24, lean) * Math.min(110, lean * 1.7) : ease(4.5, 9, lean) * 3;
  }
  const calm = smoothLand(soft, gw, gd, out);
  const wild = smoothLand(rough, gw, gd, out);
  const small = profile.terrain === 'flat' ? 0.2 : 0.6;
  const base = (x: number, z: number): number => {
    let h = calm(x, z);
    const r = wild(x, z);
    if (r > 0.05) h += r * ((ridges(x / 640, z / 640, seed + 7) - 0.5) * 1.5 + (ridges(x / 170, z / 170, seed + 12) - 0.5) * 0.3);
    // No land is a plate: swells one feels more than sees.
    if (!flat) h += small * (noise(x / 140, z / 140, seed + 8) + 0.2 * noise(x / 61, z / 61, seed + 9)) * ease(0.2, 3, h);
    return h;
  };

  // The canal is a bed of its own between dykes; the land comes up to their foot.
  const canals = new Close(60);
  for (const c of s.canals) canals.add(c);
  const dyked = s.canals.length > 0;
  const wet = (x: number, z: number): number => {
    const v = wide.wet(x, z);
    if (!dyked) return v;
    const c = canals.near(x, z, 40);
    return c ? Math.max(v, 1 - ease(12, 19, c.far)) : v;
  };

  const digs: Dig[] = [];
  const pads: Pad[] = [];
  const boxes = (mark: string): { x: number; y: number; w: number; d: number }[] => m.places.filter((p) => p.mark === mark).flatMap((p) => {
    const cells = p.cells.filter((c) => survey.marks[c.y]?.[c.x] === mark);
    if (cells.length === 0) return [];
    const [xs, ys] = [cells.map((c) => c.x), cells.map((c) => c.y)];
    return [{ x: Math.min(...xs), y: Math.min(...ys), w: Math.max(...xs) - Math.min(...xs) + 1, d: Math.max(...ys) - Math.min(...ys) + 1 }];
  });
  const metres = (b: { x: number; y: number; w: number; d: number }, gap = 0): Rect => ({ x0: b.x * CELL + gap, z0: b.y * CELL + gap, x1: (b.x + b.w) * CELL - gap, z1: (b.y + b.d) * CELL - gap });
  for (const b of boxes('q')) digs.push({ rect: metres(b, 6), deep: Math.min(66, Math.min(b.w, b.d) * CELL * 0.17), heap: false });
  for (const b of boxes('t')) digs.push({ rect: metres(b, 8), deep: Math.min(52, Math.min(b.w, b.d) * CELL * 0.15), heap: true });

  /** Level land for some boxes that touch, at the height that moves the least earth. */
  const level = (group: readonly { x: number; y: number; w: number; d: number }[]): void => {
    const heights: number[] = [];
    let least = Infinity;
    let most = -Infinity;
    for (const b of group) for (let y = b.y; y <= b.y + b.d; y += 1) for (let x = b.x; x <= b.x + b.w; x += 1) { const h = calm(x * CELL, y * CELL); heights.push(h); least = Math.min(least, h); most = Math.max(most, h); }
    heights.sort((a, b) => a - b);
    const y = Math.max(1.3, heights[heights.length >> 1] as number);
    const run = clamp(16 + Math.max(most - y, y - least) * 3.4, 18, 95);
    for (const b of group) pads.push({ rect: metres(b), y, soft: run });
  };
  // Plots are cut into level land of their own; those that touch lie on one level.
  for (const g of touching(m.plots.map((p) => ({ x: p.x, y: p.y, w: p.w, d: p.d })))) level(g);
  const works = m.places.find((p) => p.key === 'works')?.cells ?? [];
  const yard: { x: number; y: number; w: number; d: number }[] = [];
  // Row by row is enough: only that the rows touch is asked for.
  for (let y = 0; y < DEEP; y += 1) for (let x = 0; x < WIDE; x += 1) {
    const is = (i: number): boolean => works.some((c) => c.x === i && c.y === y) && !'qt'.includes(survey.marks[y]?.[i] || '-') || survey.marks[y]?.[i] === 'm';
    if (!is(x)) continue;
    let w = 1;
    while (x + w < WIDE && is(x + w)) w += 1;
    yard.push({ x, y, w, d: 1 });
    x += w;
  }
  for (const g of touching(yard)) level(g);

  const bank = profile.water === 'coast' ? 1.1 : profile.water === 'delta' ? 1.2 : 1.7;
  const plan = { x0: -out, y0: -out, x1: WIDE + out, y1: DEEP + out, cell: CELL, base, wet, bank, pads, digs };

  // --- the ways: first the track, which climbs least; the roads go over it on its level -----
  const bare = new Field({ ...plan, ways: [] });
  const over = (pts: readonly P2[], y: number) => (i: number): number => { const [x, z] = pts[i] as P2; return wide.wet(x, z) > 0.3 ? y : dyked && canals.near(x, z, 24) ? OVER.canal : -Infinity; };
  const outside = ([x, z]: P2): number => Math.max(-x, x - WIDE * CELL, -z, z - DEEP * CELL, 0);
  const ends = (pts: readonly P2[]): Map<number, number> => { const h = new Map<number, number>(); pts.forEach((p, i) => { if (outside(p) > out * CELL) h.set(i, 0); }); return h; };
  let track: number[] = [];
  const rails = new Close(24);
  if (s.track.length > 0) {
    const land = s.track.map(([x, z]) => bare.at(x, z));
    track = graded(land, EVERY.track, 22, 0.016, ends(s.track), over(s.track, OVER.track));
    const st = survey.station;
    if (st) {
      // A platform is level, and so is the track beside it.
      const mid = s.track.reduce((n, p, i) => (Math.hypot(p[0] - st.x * CELL - 50, p[1] - st.y * CELL - 50) < Math.hypot((s.track[n] as P2)[0] - st.x * CELL - 50, (s.track[n] as P2)[1] - st.y * CELL - 50) ? i : n), 0);
      const y = track[mid] as number;
      track = track.map((v, i) => v + (y - v) * (1 - ease(11, 40, Math.abs(i - mid))));
    }
    rails.add(s.track, track);
  }
  const laid: Cutting[] = track.length > 0 ? [{ pts: s.track, y: track.map((y) => y - 0.16), half: 17 }] : [];
  for (const c of s.canals) laid.push({ pts: c, y: c.map(() => -0.1), half: DYKE });
  const done = new Close(24);
  const roads = s.roads.map((r) => {
    const held = ends(r.pts);
    r.pts.forEach(([x, z], i) => {
      const t = rails.near(x, z, 8);
      if (t) { held.set(i, t.y + 0.64); return; }
      const o = done.near(x, z, 6);
      if (o) held.set(i, o.y);
    });
    const y = graded(r.pts.map(([x, z]) => bare.at(x, z)), EVERY.road, 5, 0.07, held, over(r.pts, OVER.road));
    // Joints and crossings are where the others left them, whatever the slope makes of it.
    for (const [i, h] of held) { y[i] = Math.max(h, y[i] as number); }
    done.add(r.pts, y);
    laid.push({ pts: r.pts, y: y.map((v, i) => v - (outside(r.pts[i] as P2) > 400 ? 0.5 : 0.16)), half: r.half + 11 });
    return y;
  });

  // --- what it is made of ------------------------------------------------------
  const paint = (colour: string): readonly [number, number, number] => pack(colour);
  const shore = paint(s.look.bank);
  const forest = paint(s.look.snow ? '#4c5a50' : s.look.lush > 0.5 ? '#3f5a2c' : '#76704a');
  const pit = { coalHighveld: ['#8c6a4a', '#54473c', '#262422'] }[profile.key as string] ?? ['#b0906c', '#96785c', '#77675a'];
  const tip = paint({ coalHighveld: '#3b3733', andeanMine: '#b7a184', plateauMine: '#9c8a74', riverWorks: '#5d534c' }[profile.key as string] ?? '#6a625c');
  const pits = pit.map(paint);
  const range = paint('#6d6646');
  const none: Skin = { colour: [128, 128, 128], share: 0, benches: 0 };
  const terraced = (x: number, z: number): number => { let n = 0; for (const [a, b] of [[-22, -22], [22, -22], [-22, 22], [22, 22]] as const) if (survey.marks[Math.floor((z + b) / CELL)]?.[Math.floor((x + a) / CELL)] === 'a') n += 0.25; return n; };
  const hasTerraces = survey.marks.some((r) => r.includes('a'));
  const skin: ReliefPlan['skin'] = (x, z, y) => {
    for (const d of digs) {
      const r = d.rect;
      if (x < r.x0 || x > r.x1 || z < r.z0 || z > r.z1) continue;
      if (d.heap) return { colour: tip, share: 0.92, benches: 0 };
      const deep = clamp((calm(x, z) - y) / d.deep, 0, 1);
      return { colour: pits[deep < 0.3 ? 0 : deep < 0.72 ? 1 : 2] as Skin['colour'], share: 0.95 * ease(0.3, 2, calm(x, z) - y), benches: 0, dug: 1 };
    }
    const w = wide.wet(x, z);
    if (w > 0.1) return { colour: shore, share: 0.9 * ease(0.1, profile.water === 'coast' ? 0.24 : 0.4, w), benches: 0 };
    // Out where no trees are planted one by one the woods are a colour.
    const past = Math.max(-x, x - WIDE * CELL, -z, z - DEEP * CELL) / CELL;
    if (hilly && past > OUT - 6 && s.look.lush > 0.5) return { colour: forest, share: 0.75 * ease(OUT - 6, OUT, past), benches: 0 };
    const benches = hasTerraces ? terraced(...s.from(x, z)) : 0;
    // Above the last fields the land is coarse grass and stone, not the soil of the valley.
    if (hilly && s.look.lush <= 0.5) return { colour: range, share: 0.72 * ease(16, 46, y) * (1 - benches), benches };
    return benches > 0 ? { ...none, benches } : none;
  };
  /** Cells a way or a shore runs through, which have to be cut finely also far out. */
  const busy = new Set<number>();
  for (const c of [...s.roads.map((r) => r.pts), s.track, ...s.canals]) for (const [x, z] of c) for (const a of [-14, 14]) busy.add((Math.floor((z + a) / CELL) + 500) * 2000 + Math.floor((x + a) / CELL) + 500);
  const finest = (x: number, y: number): number => {
    const past = Math.max(-x, x - WIDE + 1, -y, y - DEEP + 1, 0);
    // Benches of a pit and the foot of a tip are narrow.
    if (past === 0 && 'qt'.includes(survey.marks[y]?.[x] || '-')) return 16;
    if (past < 3 || (past < OUT && busy.has((y + 500) * 2000 + x + 500))) return 8;
    return past < OUT ? 4 : 2;
  };
  const relief = new Relief({ ...plan, ways: laid, skin, finest });
  const decks = new Close(16);
  s.roads.forEach((r, i) => { decks.add(r.pts.filter((p) => outside(p) < 500), (roads[i] as number[]).filter((_, k) => outside(r.pts[k] as P2) < 500)); });
  return { relief, track, roads, way: (x, z) => { const d = decks.near(x, z, 9); return d && (d.far < 7 || wet(x, z) > 0.36) ? d.y : relief.at(x, z); }, rail: (x, z) => rails.mean(x, z, 24) };
}
