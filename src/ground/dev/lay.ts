// Lays any made ground out for the present renderer, from its letters and
// marks alone. Nothing here is known of one town: the four grounds drawn by
// hand have a layout each, and this has one for all.
import { chance, type Chance } from '../../render/chance';
import { blocks, pave, wall } from '../../render/grounds/common';
import { kitFor, roadway, TRACK_Y, trackbed, type Kit, type Layout } from '../../render/lay';
import type { Strip } from '../../render/models/landmarks';
import type { Rect } from '../../render/place';
import { split, type Parcel } from '../../render/plain/parcels';
import { turnAlong } from '../../render/rails';
import { Solid, type P3 } from '../../render/solid';
import { DEEP, WIDE, type MadeGround } from '..';
import { GRASSLAND, LOOKS, TRAIN, type Look } from './looks';
import { eased, lot, OUT, smooth, widen, type P2, type WideGround } from './wide';

const CELL = 100;
export interface Laid { layout: Layout; look: Look; wide: WideGround; /** Water as triangles: places and how near the bank. */ water: { pos: number[]; uv: number[] }; canal: { pos: number[]; uv: number[]; index: number[] } }
export const lookOf = (m: MadeGround): Look => ({ ...LOOKS[m.profile.climate], ...(m.profile.key === 'coalHighveld' ? GRASSLAND : {}) });

interface Box { x: number; y: number; w: number; d: number }
/** Rectangles of cells that cover all for which a test holds, the wide ones first. */
function rectsOf(x0: number, y0: number, x1: number, y1: number, test: (x: number, y: number) => boolean, most = 99): Box[] {
  const done = new Set<number>();
  const key = (x: number, y: number): number => (y + 500) * 2000 + x + 500;
  const free = (x: number, y: number): boolean => x < x1 && y < y1 && !done.has(key(x, y)) && test(x, y);
  const out: Box[] = [];
  for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) {
    if (!free(x, y)) continue;
    let w = 1;
    while (w < most && free(x + w, y)) w += 1;
    let d = 1;
    while (d < most && Array.from({ length: w }, (_, i) => free(x + i, y + d)).every(Boolean)) d += 1;
    for (let j = 0; j < d; j += 1) for (let i = 0; i < w; i += 1) done.add(key(x + i, y + j));
    out.push({ x, y, w, d });
  }
  return out;
}

/** The same, the largest first: for a hall that has lost a corner to a road. */
function largest(x0: number, y0: number, x1: number, y1: number, test: (x: number, y: number) => boolean): Box[] {
  const left = new Set<number>();
  for (let y = y0; y < y1; y += 1) for (let x = x0; x < x1; x += 1) if (test(x, y)) left.add(y * 1000 + x);
  const out: Box[] = [];
  while (left.size > 0) {
    let best: Box = { x: 0, y: 0, w: 0, d: 0 };
    for (const i of left) {
      const [x, y] = [i % 1000, Math.floor(i / 1000)];
      let wide = 99;
      for (let d = 1; left.has((y + d - 1) * 1000 + x); d += 1) { let w = 0; while (w < wide && left.has((y + d - 1) * 1000 + x + w)) w += 1; wide = w; if (w * d > best.w * best.d) best = { x, y, w, d }; }
    }
    for (let y = best.y; y < best.y + best.d; y += 1) for (let x = best.x; x < best.x + best.w; x += 1) left.delete(y * 1000 + x);
    out.push(best);
  }
  return out;
}

/** A long body along points that rise and fall, its strips to the right of the way. */
function ribbon(g: Solid, kit: Kit, pts: readonly P2[], y: readonly number[], strips: readonly Strip[], skirt: number, colour = '#8a7a58'): void {
  const side = pts.map((p, i) => { const [a, b] = [pts[Math.max(0, i - 1)]!, pts[Math.min(pts.length - 1, i + 1)]!]; const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return { x: p[0] + kit.ox, z: p[1] + kit.oz, nx: -(b[1] - a[1]) / l, nz: (b[0] - a[0]) / l }; });
  const at = (i: number, o: number, h: number): P3 => { const s = side[i]!; return [s.x + s.nx * o, h, s.z + s.nz * o]; };
  for (const s of strips) {
    g.paint(s.colour, s.surface, { open: s.open ?? 1 });
    let run = 0;
    for (let i = 1; i < pts.length; i += 1) {
      const [a, b] = [y[i - 1]!, y[i]!];
      g.quad(at(i - 1, s.from[0], s.from[1] + a), at(i, s.from[0], s.from[1] + b), at(i, s.to[0], s.to[1] + b), at(i - 1, s.to[0], s.to[1] + a), run, 0);
      run += Math.hypot(pts[i]![0] - pts[i - 1]![0], pts[i]![1] - pts[i - 1]![1]);
    }
  }
  // Where it is lifted, a bank on both sides.
  g.paint(colour, 'grass');
  for (let i = 1; i < pts.length; i += 1) {
    const [a, b] = [y[i - 1]!, y[i]!];
    if (Math.max(a, b) < 0.12) continue;
    g.quad(at(i - 1, skirt + a * 1.6, -0.1), at(i, skirt + b * 1.6, -0.1), at(i, skirt, b), at(i - 1, skirt, a));
    g.quad(at(i, -skirt - b * 1.6, -0.1), at(i - 1, -skirt - a * 1.6, -0.1), at(i - 1, -skirt, a), at(i, -skirt, b));
  }
}
/** Heights along a way that has to be up at some points and may only climb gently. */
function climbs(n: number, every: number, want: (i: number) => number, slope: number): number[] {
  const y = Array.from({ length: n }, (_, i) => want(i));
  for (let i = 1; i < n; i += 1) y[i] = Math.max(y[i]!, y[i - 1]! - slope * every);
  for (let i = n - 2; i >= 0; i -= 1) y[i] = Math.max(y[i]!, y[i + 1]! - slope * every);
  return y;
}

export function layAny(m: MadeGround): Laid {
  const { ground, profile, survey } = m;
  const look = lookOf(m);
  const wide = widen(m);
  const kit = kitFor(ground, m.seed + 11);
  const { rnd, ox, oz, W, D, map, put, puffs } = kit;
  const roads = new Solid(); const rail = new Solid(); const yards = new Solid(); const big = new Solid(); const land = new Solid();
  const L = (x: number, y: number): string => ground.rows[y]?.[x] ?? '';
  const M = (x: number, y: number): string => survey.marks[y]?.[x] ?? '';
  const tree = (x: number, z: number, size: number, y = 0, name = rnd.of(look.trees)): void => {
    if (wide.wet(x, z) > 0.42) return;
    const s = size * rnd.span(0.78, 1.2);
    // A spruce is a poplar here: narrow and dark.
    const form: [number, number, number] = look.snow ? [s * 1.15, s * rnd.span(0.62, 0.85), s * 1.15] : [s, s * rnd.span(0.9, 1.12), s];
    put(`tree.${name}`, { x, y, z, turn: rnd.span(0, 360), size: form, own: rnd.next(), ...(look.leaf ? { colour: look.leaf } : {}) });
    if (y === 0) map.shade(x + ox, z + oz, 4 * s, 4 * s, 0.36);
  };
  map.rect(kit.area(-400, -400, W + 400, D + 400), 'green', look.green, 1);

  // --- the hills ---------------------------------------------------------
  const reach = OUT * CELL;
  land.paint(look.hill, look.snow ? 'plaster' : look.lush > 0.5 ? 'grass' : 'soil');
  for (let z = -reach; z < D + reach; z += CELL) for (let x = -reach; x < W + reach; x += CELL) {
    if (!wide.hill(Math.floor(x / CELL), Math.floor(z / CELL))) continue;
    const cuts = x < -900 || z < -900 || x > W + 800 || z > D + 800 ? 3 : 5;
    land.sheet(cuts, cuts, (u, v) => [x + u * CELL + ox, wide.rise(x + u * CELL, z + CELL - v * CELL) - 0.1, z + CELL - v * CELL + oz], CELL, CELL);
  }

  // --- roads and the line ------------------------------------------------
  const ends = new Set<string>();
  const seen = new Map<string, number>();
  const ways = survey.courses.filter((c) => (c.kind === 'road' || c.kind === 'lane') && c.cells.length > 1);
  for (const c of ways) for (const q of c.cells) { const k = `${q.x},${q.y}`; seen.set(k, (seen.get(k) ?? 0) + 1); }
  for (const [k, n] of seen) if (n > 1) ends.add(k);
  const line = survey.courses.find((c) => c.kind === 'line');
  const track = line ? eased(smooth(line.cells, new Set(), 2, 12, 6000), 11) : [];
  const overTrack = new Set(track.map(([x, z]) => `${Math.round(x / 12)},${Math.round(z / 12)}`));
  const byTrack = (x: number, z: number, r: number): boolean => { const n = Math.ceil(r / 12); for (let i = -n; i <= n; i += 1) for (let k = -n; k <= n; k += 1) if (Math.hypot(i, k) * 12 <= r + 6 && overTrack.has(`${Math.round(x / 12) + i},${Math.round(z / 12) + k}`)) return true; return false; };
  const plank = (g: Solid, x: number, z: number, y: number, turn: number, half: number, height: number): void => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (const o of [-half, half]) g.beam([x - s * o - c * 6 + ox, y, z + c * o - s * 6 + oz], [x - s * o + c * 6 + ox, y, z + c * o + s * 6 + oz], 0.35, height);
  };
  const roadsNear: Rect[] = [];
  const cities = profile.settlement.density >= 20;
  for (const c of ways) {
    const main = c.kind === 'road';
    const half = main ? 5.2 : 3;
    const every = 10;
    const pts = smooth(c.cells, ends, 2, every, main ? 5000 : 0);
    const y = climbs(pts.length, every, (i) => { const [x, z] = pts[i]!; return wide.wet(x, z) > 0.44 ? 3.4 : byTrack(x, z, 3) ? 0.62 : 0; }, 0.07);
    const soil = !main && look.earth;
    const strips: readonly Strip[] = soil ? [{ from: [half, 0.09], to: [-half, 0.09], colour: look.year[3] ? '#ab8c63' : '#9a7450', surface: 'soil' }] : look.snow ? [{ from: [half + 1.5, 0.06], to: [-half - 1.5, 0.06], colour: '#a9a8a4', surface: 'soil' }] : roadway(half, main ? 0.12 : 0.1);
    ribbon(roads, kit, pts, y, strips, half + (soil ? 0 : look.snow ? 1.5 : 2.4), look.snow ? '#d9dee0' : look.lush > 0.5 ? '#5f6f42' : '#8f7f55');
    pts.forEach(([x, z], i) => {
      const inside = x > -300 && z > -300 && x < W + 300 && z < D + 300;
      if (!inside) return;
      const q = pts[Math.min(pts.length - 1, i + 1)]!;
      const p = pts[Math.max(0, i - 1)]!;
      const turn = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const over = wide.wet(x, z) > 0.44;
      if (over || (y[i]! > 2.8)) {
        big.paint('#9a948a', 'concrete');
        plank(big, x, z, y[i]! - 0.3, turn, half + 1.2, 1.1);
        plank(big, x, z, y[i]! + 0.75, turn, half + 1.2, 0.2);
        if (i % 2 === 0) for (const o of [-half + 1, half - 1]) big.block(x - Math.sin(turn) * o + ox, -0.2, z + Math.cos(turn) * o + oz, 1.5, y[i]!, 1.5);
        return;
      }
      if (i % 2 === 0) roadsNear.push({ x0: x - half - 4, z0: z - half - 4, x1: x + half + 4, z1: z + half + 4 });
      // Trees along the roads, where there is no yard and no track.
      const cell = L(Math.floor(x / CELL), Math.floor(z / CELL));
      if (cell === 'r' && i % 2 === 1 && !look.snow && !byTrack(x, z, 22)) for (const s of [-1, 1]) if (rnd.odds((main ? 0.5 : 0.28) * Math.min(1, look.open / 4))) { const o = s * (half + rnd.span(4.5, 6.5)); tree(x - Math.sin(turn) * o, z + Math.cos(turn) * o, rnd.span(0.55, 0.85)); }
    });
    if (soil) map.path(pts.filter((_, i) => i % 3 === 0).map(([x, z]): [number, number] => [x + ox, z + oz]), half * 2.6, 'trodden', 0.7);
    // Who goes along it: on each straight piece there and back.
    let from = 0;
    for (let i = 1; i <= pts.length; i += 1) {
      const [a, b, q] = [pts[from]!, pts[from + 1] ?? pts[from]!, pts[i]];
      const straight = q && Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) < 12 && !wide.hill(Math.floor(q[0] / CELL), Math.floor(q[1] / CELL)) && y[i]! < 0.7;
      if (straight) continue;
      const e = pts[i - 1]!;
      const long = Math.hypot(e[0] - a[0], e[1] - a[1]);
      if (long > 180) {
        const [nx, nz] = [-(e[1] - a[1]) / long, (e[0] - a[0]) / long];
        const cars = main ? Math.ceil(long / (cities ? 110 : 260)) : rnd.odds(0.35) ? 1 : 0;
        for (let k = 0; k < cars; k += 1) { const o = main ? -2.4 : -0.6; const [s, t] = k % 2 === 0 ? [a, e] : [e, a]; const f = k % 2 === 0 ? o : -o; kit.drive(rnd.of(main ? ['works.bus', 'works.lorrySacks', 'works.lorrySteel', 'works.lorrySacks'] : ['machine.grainTrolley', 'works.lorrySacks']), s[0] + nx * f, s[1] + nz * f, t[0] + nx * f, t[1] + nz * f, rnd.span(5, 9), (k + rnd.next()) / Math.max(1, cars)); }
        const inTown = 'hy'.includes(L(Math.floor(a[0] / CELL), Math.floor(a[1] / CELL) + 1) || '-');
        for (let k = 0; k < long / (inTown ? 26 : 90); k += 1) { const t = rnd.span(0, 0.8); const u = t + rnd.span(0.06, 0.2); const o = rnd.of([-1, 1]) * (half + rnd.span(1.5, 4)); const go = (v: number): [number, number] => [a[0] + (e[0] - a[0]) * v + nx * o, a[1] + (e[1] - a[1]) * v + nz * o]; const [p0, p1] = [go(t), go(u)]; kit.walker(rnd.of(['manWalks', 'womanWalks', 'womanWalks', 'womanBundle']), p0[0], p0[1], p1[0], p1[1]); }
      }
      from = i;
    }
  }
  const nearRoad = new Map<string, Rect[]>();
  for (const r of roadsNear) { const k = `${Math.floor((r.x0 + r.x1) / 200)},${Math.floor((r.z0 + r.z1) / 200)}`; const list = nearRoad.get(k); if (list) list.push(r); else nearRoad.set(k, [r]); }

  if (track.length > 0) {
    const y = track.map(() => 0);
    ribbon(rail, kit, track, y, trackbed(0, 0), 0);
    let last: P3 | null = null;
    track.forEach((q, i) => {
      const p = track[i - 1];
      if (!p) return;
      const [x, z] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const [a, b] = [{ x: p[0], z: p[1] }, { x: q[0], z: q[1] }];
      const turn = turnAlong(a, b);
      put('mark.track', { x, y: TRACK_Y, z, turn, size: [Math.hypot(b.x - a.x, b.z - a.z) / 12, 1, 1] });
      map.path([[p[0] + ox, p[1] + oz], [q[0] + ox, q[1] + oz]], 16, 'trodden', 0.5);
      const t = (turn * Math.PI) / 180;
      // A river is crossed between two trusses.
      if (wide.wet(x, z) > 0.4) {
        big.paint('#6f7a78', 'enamel');
        for (const o of [-3.6, 3.6]) {
          const at = (u: number, h: number): P3 => [x + Math.cos(t) * u - Math.sin(t) * o + ox, h, z + Math.sin(t) * u + Math.cos(t) * o + oz];
          big.beam(at(-6.1, 0.5), at(6.1, 0.5), 0.5, 1.1).beam(at(-6.1, 6.6), at(6.1, 6.6), 0.4, 0.5).beam(at(-6, 0.5), at(0, 6.6), 0.3, 0.3).beam(at(6, 0.5), at(0, 6.6), 0.3, 0.3);
        }
        last = null;
        return;
      }
      if (i % 4 === 0 && !['savannaRailTown', 'andeanMine'].includes(profile.key) && x > -2500 && x < W + 2500 && z > -2500 && z < D + 2500) {
        const [mx, mz] = [x - Math.sin(t) * -3.1, z + Math.cos(t) * -3.1];
        put('mark.railMast', { x: mx, y: 0.4, z: mz, turn });
        const top: P3 = [x + ox, 7.3, z + oz];
        if (last) kit.spans.push({ from: last, to: top, sag: 0.75, r: 0.011 }, { from: [last[0], 6.05, last[2]], to: [top[0], 6.05, top[2]], sag: 0.04, r: 0.011 });
        last = top;
      }
    });
    // A train that waits, and the station with its platform.
    const st = survey.station;
    if (st) {
      const mid = track.reduce((n, p, i) => (Math.hypot(p[0] - st.x * CELL - 50, p[1] - st.y * CELL - 50) < Math.hypot(track[n]![0] - st.x * CELL - 50, track[n]![1] - st.y * CELL - 50) ? i : n), 0);
      const [p, q] = [track[mid]!, track[mid + 1] ?? track[mid]!];
      const turn = turnAlong({ x: p[0], z: p[1] }, { x: q[0], z: q[1] });
      const t = (turn * Math.PI) / 180;
      // The town's side of the line.
      const c = { x: survey.centre.x * CELL + 50, z: survey.centre.y * CELL + 50 };
      const s = (c.x - p[0]) * -Math.sin(t) + (c.z - p[1]) * Math.cos(t) > 0 ? 1 : -1;
      const at = (u: number, o: number): [number, number] => [p[0] + Math.cos(t) * u - Math.sin(t) * o * s, p[1] + Math.sin(t) * u + Math.cos(t) * o * s];
      const face = turn + (s > 0 ? 180 : 0);
      for (const u of [-50, 50]) { const [x, z] = at(u, 5.4); put('rail.platform', { x, z, turn: face }); }
      for (const u of [-30, -10, 10, 30]) { const [x, z] = at(u, 5.4); put('rail.canopy', { x, z, turn: face }); }
      { const [x, z] = at(0, 25); put('mark.station', { x, z, y: 0.3, turn: face }); }
      for (let i = 0; i < 34; i += 1) { const [x, z] = at(rnd.span(-90, 90), rnd.span(7, 11)); kit.person(rnd.of(['sits', 'manWalks', 'womanWalks', 'womanWorks']), x, z, rnd.span(0, 360), { y: 1.72 }); }
      const wagon = TRAIN[profile.key] ?? 'rail.wagonGoods';
      const first = mid + (rnd.odds(0.5) ? 16 : -42);
      for (let i = 0; i < 22; i += 1) { const a = track[first + i]; const b = track[first + i + 1]; if (a && b) put(wagon, { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, y: TRACK_Y + 0.2, turn: turnAlong({ x: a[0], z: a[1] }, { x: b[0], z: b[1] }), size: [0.84, 1, 1] }); }
    }
  }

  // --- water -------------------------------------------------------------
  const water = { pos: [] as number[], uv: [] as number[] };
  const fine = 20;
  const bank = new Solid().paint(look.snow ? '#c9ced0' : profile.water === 'coast' ? '#c8b48c' : look.lush > 0.5 ? '#6b6a44' : '#96845c', look.snow ? 'plaster' : 'soil');
  const inner = (v: number): number => Math.min(1, Math.max(0, (1 - v) * 2));
  for (let z = -reach; z < D + reach; z += fine) for (let x = -reach; x < W + reach; x += fine) {
    const c = [[x, z + fine], [x + fine, z + fine], [x + fine, z], [x, z]] as const;
    const v = c.map(([a, b]) => wide.wet(a, b));
    if (v.every((n) => n < 0.5)) continue;
    const poly: [number, number, number][] = [];
    const edge: P2[] = [];
    for (let i = 0; i < 4; i += 1) {
      const [p, q, a, b] = [c[i]!, c[(i + 1) % 4]!, v[i]!, v[(i + 1) % 4]!];
      if (a >= 0.5) poly.push([p[0], p[1], inner(a)]);
      if (a >= 0.5 !== b >= 0.5) { const t = (0.5 - a) / (b - a); const e: P2 = [p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]; poly.push([e[0], e[1], 1]); edge.push(e); }
    }
    for (let i = 2; i < poly.length; i += 1) for (const [a, b, u] of [poly[0]!, poly[i - 1]!, poly[i]!]) { water.pos.push(a + ox, 0.06, b + oz); water.uv.push(0, u); }
    if (edge.length === 2) {
      // The bank goes up on the side where it is dry; both ends lean the same way as their neighbours, so that no gap opens.
      const out = ([a, b]: P2): P2 => { const [gx, gz] = [wide.wet(a + 12, b) - wide.wet(a - 12, b), wide.wet(a, b + 12) - wide.wet(a, b - 12)]; const l = Math.hypot(gx, gz) || 1; return [-gx / l, -gz / l]; };
      const [p, q] = edge as [P2, P2];
      const [n, k] = [out(p), out(q)];
      const at = (e: P2, o: P2, r: number, h: number): P3 => [e[0] + o[0] * r + ox, h, e[1] + o[1] * r + oz];
      const [w, h] = profile.water === 'coast' ? [16, 0.5] : [6, 0.8];
      const flip = (q[0] - p[0]) * n[1] - (q[1] - p[1]) * n[0] > 0;
      const [a, b, na, nb] = flip ? [q, p, k, n] : [p, q, n, k];
      bank.quad(at(a, na, -1, 0), at(b, nb, -1, 0), at(b, nb, w, h), at(a, na, w, h));
      bank.quad(at(a, na, w, h), at(b, nb, w, h), at(b, nb, w * 2.2, -0.1), at(a, na, w * 2.2, -0.1));
    }
  }
  const canal = { pos: [] as number[], uv: [] as number[], index: [] as number[] };
  for (const c of survey.courses) if (c.kind === 'canal') {
    const pts = smooth(c.cells, new Set(), 3, 14, reach);
    const mouth = 15;
    pts.forEach(([x, z], i) => {
      const [p, q] = [pts[Math.max(0, i - 1)]!, pts[Math.min(pts.length - 1, i + 1)]!];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const [nx, nz] = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
      canal.pos.push(x + nx * mouth + ox, 0.55, z + nz * mouth + oz, x - nx * mouth + ox, 0.55, z - nz * mouth + oz);
      canal.uv.push(i * 14, -1, i * 14, 1);
      if (i > 0) { const a = i * 2 - 2 + canal.pos.length / 3 - (i + 1) * 2; canal.index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      if (i % 2 === 0) for (const s of [-1, 1]) if (rnd.odds(0.6)) tree(x + nx * s * rnd.span(27, 33), z + nz * s * rnd.span(27, 33), 0.9, 0, 'eucalyptus');
    });
    ribbon(yards, kit, pts, pts.map(() => 0), [{ from: [32, 0], to: [22, 1.7], colour: '#8a7a55', surface: 'grass' }, { from: [22, 1.7], to: [17, 1.7], colour: '#b59a6c', surface: 'soil' }, { from: [17, 1.7], to: [13, 0.2], colour: '#a59a88', surface: 'concrete' }, { from: [-13, 0.2], to: [-17, 1.7], colour: '#a59a88', surface: 'concrete' }, { from: [-17, 1.7], to: [-22, 1.7], colour: '#b59a6c', surface: 'soil' }, { from: [-22, 1.7], to: [-32, 0], colour: '#8a7a55', surface: 'grass' }], 32);
  }

  // --- what stands on the cells --------------------------------------------
  /** Metres of a box of cells; where a road runs along a side the houses come up to it. */
  const metres = (b: Box, gap = 3): Rect => {
    const all = (n: number, at: (i: number) => string): boolean => Array.from({ length: n }, (_, i) => at(i)).every((c) => c === 'r');
    return {
      x0: b.x * CELL + (all(b.d, (i) => L(b.x - 1, b.y + i)) ? -32 : gap), x1: (b.x + b.w) * CELL - (all(b.d, (i) => L(b.x + b.w, b.y + i)) ? -32 : gap),
      z0: b.y * CELL + (all(b.w, (i) => L(b.x + i, b.y - 1)) ? -32 : gap), z1: (b.y + b.d) * CELL - (all(b.w, (i) => L(b.x + i, b.y + b.d)) ? -32 : gap),
    };
  };
  /** Keeps off roads and tracks only what lies near a place, since the kit asks each of its rectangles for every house. */
  const guard = (r: Rect): void => {
    kit.taken.length = 0;
    for (let x = Math.floor(r.x0 / CELL) - 1; x <= r.x1 / CELL + 1; x += 1) for (let z = Math.floor(r.z0 / CELL) - 1; z <= r.z1 / CELL + 1; z += 1) kit.taken.push(...(nearRoad.get(`${x},${z}`) ?? []));
    for (const [x, z] of track) if (x > r.x0 - 40 && x < r.x1 + 40 && z > r.z0 - 40 && z < r.z1 + 40) kit.taken.push({ x0: x - 13, z0: z - 13, x1: x + 13, z1: z + 13 });
    for (let x = Math.floor(r.x0 / 25) * 25; x < r.x1; x += 25) for (let z = Math.floor(r.z0 / 25) * 25; z < r.z1; z += 25) if (wide.wet(x + 12, z + 12) > 0.36) kit.taken.push({ x0: x, z0: z, x1: x + 25, z1: z + 25 });
  };
  const each = (mark: string, most: number, then: (b: Box, r: Rect, n: number) => void, on = 'h'): void => ('mtq'.includes(mark) ? largest : rectsOf)(0, 0, WIDE, DEEP, (x, y) => M(x, y) === mark && (on === '' || on.includes(L(x, y))), most).forEach((b, n) => { const r = metres(b); guard(r); then(b, r, n); });
  const tall = profile.settlement.density >= 34;
  const north = profile.climate === 'temperate' || profile.climate === 'cold';
  const lanes = ['port.lanesA', 'port.lanesB', 'port.lanesC'] as const;

  each('o', 3, (_, r) => kit.settle(r, look.town, north ? 7 : 4.6, 15, 0.98, rnd, 0.8));
  each('s', 3, (_, r, n) => { if (tall && n % 3 !== 1) blocks(kit, r, n % 3 === 0 ? ['port.tower'] : ['port.chawlA', 'port.chawlB'], n % 3 === 0 ? 20 : 30, n % 3 === 0 ? 14 : 12, 12, 12, look.walls, 0.94, m.seed * 31 + n); else kit.settle(r, look.town, 9, 15, 0.93, rnd, 0.4); });
  each('g', 3, (_, r, n) => {
    if (tall) blocks(kit, r, ['port.tower'], 20, 14, 18, 30, ['#e4e0d4', '#d6d9d4', '#cfd6d8'], 0.8, m.seed * 31 + n, 1.4);
    else {
      // Houses in their gardens, each on its own piece.
      for (let z = r.z0 + 17; z < r.z1 - 12; z += 37) for (let x = r.x0 + 15; x < r.x1 - 12; x += 31) {
        if (!kit.free(x - 11, z - 12, x + 11, z + 12)) continue;
        put(`house.${rnd.of(['farmB', 'farmC', 'townC'] as const)}`, { x: x + rnd.span(-2, 2), z: z + rnd.span(-3, 3), turn: rnd.of([0, 180]) + rnd.span(-3, 3), colour: rnd.of(['#e8e2d2', '#e4dcc8', '#dcd8cc', '#e0cfb4']), own: rnd.next() });
        map.rect(kit.area(x - 14, z - 16, x + 14, z + 16), 'green', 1, 3);
        for (let i = 0; i < (look.snow ? 1 : 3); i += 1) tree(x + rnd.of([-13, 13]), z + rnd.span(-16, 16), rnd.span(0.55, 0.9));
      }
    }
  });
  each('p', 3, (_, r) => {
    if (cities && !north) for (let z = r.z0 + 10; z < r.z1 - 6; z += 19.4) for (let x = r.x0 + 13; x < r.x1 - 9; x += 25) { if (kit.free(x - 11, z - 8, x + 11, z + 8)) put(rnd.of(lanes), { x: x + rnd.span(-1, 1), z: z + rnd.span(-1, 1), turn: rnd.of([0, 180]) + rnd.span(-3, 3), own: rnd.next(), colour: rnd.of(look.walls) }); }
    else if (north) kit.settle(r, look.poor, 5, 15, 0.97, rnd, 0.1);
    else kit.settle(r, look.poor, 2.6, 12, 0.93, rnd, 1);
    map.rect(kit.area(r.x0, r.z0, r.x1, r.z1), 'trodden', 0.6, 8);
  });
  each('e', 4, (_, r, n) => {
    if (north) blocks(kit, r, ['works.flats'], 36, 11, 16, 16, ['#cfc6b0', '#c2b49c', '#d8cdb4', '#b9b3a2'], 0.95, m.seed * 17 + n, look.snow ? 0.3 : 0.8);
    else for (let z = r.z0 + 11; z < r.z1 - 8; z += 25) for (let x = r.x0 + 10; x < r.x1 - 8; x += 16.6) if (kit.free(x - 8, z - 8, x + 8, z + 8)) put('rail.quarters', { x, z, turn: 0, own: rnd.next(), colour: look.walls[n % look.walls.length] });
  });
  each('v', 3, (_, r) => kit.settle(r, look.village, 6, 21, 0.8, rnd, 1));
  each('u', 3, (_, r, n) => {
    map.rect(kit.area(r.x0, r.z0, r.x1, r.z1), n % 3 === 0 ? 'trodden' : 'green', 0.9, 5);
    if (n === 0 || (n % 5 === 0 && r.x1 - r.x0 > 80)) put('works.office', { x: (r.x0 + r.x1) / 2, z: r.z0 + 22, turn: 0 });
    for (let t = 0; t < 9; t += 1) tree(rnd.span(r.x0, r.x1), rnd.of([r.z0 + 5, r.z1 - 5]), 0.8);
    for (let t = 0; t < 26; t += 1) { const [x, z] = [rnd.span(r.x0 + 6, r.x1 - 6), rnd.span(r.z0 + 30, r.z1 - 6)]; if (rnd.odds(0.5)) kit.walker(rnd.of(['manWalks', 'womanWalks', 'womanBundle']), x, z, rnd.span(r.x0, r.x1), rnd.span(r.z0 + 30, r.z1)); else kit.person(rnd.of(['sits', 'womanWorks', 'manWalks']), x, z, rnd.span(0, 360)); }
  }, '');
  works(m, kit, look, { yards, big, rnd, tree, each, metres, puffs });

  // Land nobody has built on: trees by the climate, paths, beasts.
  const wild = (x: number, y: number, many: number): void => {
    const [x0, z0] = [x * CELL, y * CELL];
    for (let i = 0; i < many; i += 1) {
      if (many < 1 && !rnd.odds(many)) continue;
      const [px, pz] = [x0 + rnd.span(2, 98), z0 + rnd.span(2, 98)];
      if (byTrack(px, pz, 20)) continue;
      const h = wide.hill(x, y) ? wide.rise(px, pz) : 0;
      if (h > 190) continue;
      tree(px, pz, rnd.span(0.75, 1.15), h - 0.3 * Math.min(1, h));
    }
  };
  /** The side of a stream's valley on rolling land: nobody sows it, so trees stand there. */
  const steepSide = (x: number, y: number): boolean => {
    if (profile.terrain !== 'rolling' || L(x, y) !== '.' || M(x, y) !== ' ') return false;
    const h = (a: number, b: number): number => survey.height[Math.min(DEEP - 1, Math.max(0, b)) * WIDE + Math.min(WIDE - 1, Math.max(0, a))] ?? 0;
    return [[1, 0], [0, 1], [-1, 0], [0, -1]].some(([a, b]) => Math.abs(h(x + a!, y + b!) - h(x, y)) >= 100);
  };
  const wall2 = profile.climate === 'highland' || profile.climate === 'savanna';
  for (let y = -OUT; y < DEEP + OUT; y += 1) for (let x = -OUT; x < WIDE + OUT; x += 1) {
    const inside = x >= 0 && y >= 0 && x < WIDE && y < DEEP;
    const away = Math.max(-x, x - WIDE + 1, -y, y - DEEP + 1, 0);
    if (away > 16 && rnd.odds(0.5)) continue;
    const [c, k] = [wide.letter(x, y), wide.mark(x, y)];
    const thin = away === 0 ? 1 : away < 8 ? 0.6 : 0.34;
    const patch = 0.45 + 1.1 * lot(Math.floor(x / 2), Math.floor(y / 2), m.seed);
    if (k === 'j') wild(x, y, look.wood * thin * patch);
    else if (wide.hill(x, y)) wild(x, y, (wall2 ? 2 : look.wood * 0.3) * thin * patch);
    else if (steepSide(x, y)) { map.rect(kit.area(x * CELL, y * CELL, x * CELL + CELL, y * CELL + CELL), 'green', 0.9, 40); wild(x, y, 22 * thin * patch); }
    else if (k === 'b') { map.rect(kit.area(x * CELL, y * CELL, x * CELL + CELL, y * CELL + CELL), 'green', 1, 30); if (lot(x, y, 21) < 0.13) ponds.push({ x: x * CELL + 100 * lot(x, y, 24) + ox, z: y * CELL + 100 * lot(x, y, 25) + oz, rx: 18 + 60 * lot(x, y, 22) ** 2, rz: 14 + 44 * lot(x, y, 23) ** 2, y: 0.06 }); for (let i = 0; i < 30; i += 1) tree(x * CELL + rnd.span(0, 100), y * CELL + rnd.span(0, 100), rnd.span(0.5, 1.3), 0, 'bush'); }
    else if (c === '.' && !'qtdnu'.includes(k || '-')) { wild(x, y, look.open * thin * patch); if (inside && rnd.odds(0.16)) { const [a, b] = [x * CELL + rnd.span(10, 90), y * CELL + rnd.span(10, 90)]; if (!look.snow) for (let i = 0; i < 4; i += 1) put(rnd.odds(0.6) ? 'yard.buffalo' : 'yard.buffaloRests', { x: a + rnd.span(-14, 14), z: b + rnd.span(-14, 14), turn: rnd.span(0, 360), size: rnd.span(0.75, 1) }); } }
    else if (c === 'c') { map.rect(kit.area(x * CELL, y * CELL, x * CELL + CELL, y * CELL + CELL), 'green', 0.9, 6); wild(x, y, look.open * 0.7); for (let i = 0; i < 3 && !look.snow; i += 1) put('yard.buffalo', { x: x * CELL + rnd.span(10, 90), z: y * CELL + rnd.span(10, 90), turn: rnd.span(0, 360), size: 0.85 }); }
    else if (c === 'f' && rnd.odds(0.35 * thin * Math.min(1, look.open / 3))) tree(x * CELL + rnd.of([1, 99]), y * CELL + rnd.span(0, 100), 0.85);
    // Snow lies on all of it, grey where people live and work.
    if (look.snow && c !== 'w' && !wide.hill(x, y)) { const used = 'hyr'.includes(c); land.paint(used ? '#c3c6c7' : lot(x, y, 3) > 0.5 ? '#e2e7ea' : '#dce2e6', 'plaster'); land.quad([x * CELL + ox, 0.02, y * CELL + CELL + oz], [x * CELL + CELL + ox, 0.02, y * CELL + CELL + oz], [x * CELL + CELL + ox, 0.02, y * CELL + oz], [x * CELL + ox, 0.02, y * CELL + oz], x * CELL, -y * CELL); }
  }

  // --- the fields ----------------------------------------------------------
  const most = { small: 58, cooperative: 190, estate: 320 }[profile.tenure];
  const r2 = chance(m.seed + 83);
  const total = look.sown.reduce((n, s) => n + s.share, 0);
  const sow = (r: Rect, size: number, out: Parcel[]): void => {
    const cut = split({ x0: r.x0 + ox + 2, z0: r.z0 + oz + 2, x1: r.x1 + ox - 2, z1: r.z1 + oz - 2 }, size, r2);
    for (const p of cut) {
      let k = r2.next() * total;
      const s = look.sown.find((q) => (k -= q.share) < 0) ?? look.sown[0]!;
      const mid: P2 = [(p.x0 + p.x1) / 2 - ox, (p.z0 + p.z1) / 2 - oz];
      if (wide.wet(mid[0], mid[1]) > 0.34 || [[p.x0, p.z0], [p.x1, p.z0], [p.x0, p.z1], [p.x1, p.z1]].some(([a, b]) => wide.wet(a! - ox, b! - oz) > 0.4) || byTrack(mid[0], mid[1], Math.min(60, 9 + Math.min(p.x1 - p.x0, p.z1 - p.z0) / 2))) continue;
      const base: Parcel = { ...p, crop: s.crop, height: s.height ?? ({ wheat: 0.6, cut: 0.1, stubble: 0.12, fodder: 0.55, cane: 2.3, ploughed: 0.12 })[s.crop], colour: s.colours ? r2.of(s.colours) : p.crop === s.crop ? p.colour : { wheat: '#cfa866', cut: '#ccb283', stubble: '#c2a878', fodder: '#6c7c4a', cane: '#7f8d55', ploughed: '#8f7257' }[s.crop] };
      // A crop with a colour of its own keeps it all the year.
      out.push(s.colours && s.crop !== 'cane' ? { ...base, crop: 'fodder' } : base);
    }
  };
  const near: Parcel[] = [];
  const far: Parcel[] = [];
  for (const b of rectsOf(0, 0, WIDE, DEEP, (x, y) => L(x, y) === 'f' && M(x, y) !== 'a', 7)) sow(metres(b, 0), most, near);
  for (const b of rectsOf(-OUT, -OUT, WIDE + OUT, DEEP + OUT, (x, y) => (x < 0 || y < 0 || x >= WIDE || y >= DEEP) && wide.letter(x, y) === 'f', 6)) sow({ x0: b.x * CELL, z0: b.y * CELL, x1: (b.x + b.w) * CELL, z1: (b.y + b.d) * CELL }, Math.max(most, 110) * 1.2, far);
  // Terraces: narrow benches behind walls of stone, each a little higher.
  for (let y = 0; y < DEEP; y += 1) for (let x = 0; x < WIDE; x += 1) if (M(x, y) === 'a' && L(x, y) === 'f') {
    const h = (a: number, b: number): number => survey.height[Math.min(DEEP - 1, Math.max(0, b)) * WIDE + Math.min(WIDE - 1, Math.max(0, a))] ?? 0;
    const [gx, gz] = [h(x + 1, y) - h(x - 1, y), h(x, y + 1) - h(x, y - 1)];
    const alongX = Math.abs(gz) >= Math.abs(gx);
    const upward = (alongX ? gz : gx) > 0;
    for (let i = 0; i < 5; i += 1) {
      const [a, b] = [i * 20, i * 20 + 19.2];
      const lift = 0.7 + (upward ? i : 4 - i) * 1.15;
      const [x0, z0, x1, z1] = alongX ? [x * CELL, y * CELL + a, x * CELL + CELL, y * CELL + b] : [x * CELL + a, y * CELL, x * CELL + b, y * CELL + CELL];
      const paint = r2.of(look.sown.flatMap((s) => s.colours ?? []));
      near.push({ x0: x0 + ox + 0.5, z0: z0 + oz + 0.5, x1: x1 + ox - 0.5, z1: z1 + oz - 0.5, crop: 'fodder', drilled: alongX ? 'x' : 'z', height: lift, colour: paint ?? '#7f8a48', own: r2.next() });
      yards.paint('#9a8c78', 'ballast');
      yards.box(x0 + ox, 0, z0 + oz, x1 + ox, lift + 0.12, z0 + oz + 0.5).box(x0 + ox, 0, z1 + oz - 0.5, x1 + ox, lift + 0.12, z1 + oz).box(x0 + ox, 0, z0 + oz, x0 + ox + 0.5, lift + 0.12, z1 + oz).box(x1 + ox - 0.5, 0, z0 + oz, x1 + ox, lift + 0.12, z1 + oz);
    }
  }
  // Villages out in the country, and the town going on where it is a great one.
  kit.taken.length = 0;
  const r3 = chance(m.seed + 91);
  for (let y = -16; y < DEEP + 16; y += 4) for (let x = -16; x < WIDE + 16; x += 4) {
    if (x > -4 && y > -4 && x < WIDE + 1 && y < DEEP + 1) continue;
    const clear = [0, 1, 2].every((i) => [0, 1].every((k) => 'f.'.includes(wide.letter(x + i, y + k)) && !wide.hill(x + i, y + k) && wide.mark(x + i, y + k) !== 'j'));
    const r = { x0: x * CELL + 20, z0: y * CELL + 15, x1: x * CELL + 280, z1: y * CELL + 185 };
    if (!clear || !r3.odds(cities ? 0.7 : 0.018 * profile.settlement.villages)) continue;
    kit.settle(r, cities ? look.town : look.village, cities ? 8 : 6, cities ? 15 : 21, 0.8, r3, 1);
    for (let i = far.length - 1; i >= 0; i -= 1) { const p = far[i]!; if (p.x0 - ox < r.x1 && p.x1 - ox > r.x0 && p.z0 - oz < r.z1 && p.z1 - oz > r.z0) far.splice(i, 1); }
  }
  const layout: Layout = { stands: kit.stands, bodies: [land, bank, yards, roads, rail, big], water: [], ponds: [], parcels: { near, far }, spans: kit.spans, puffs, map, towns: kit.towns };
  layout.ponds = ponds;
  ponds = [];
  // Nothing grows or stands in the roads.
  for (const [name, list] of layout.stands) {
    if (!name.startsWith('tree') && !name.startsWith('yard')) continue;
    layout.stands.set(name, list.filter((s) => !(nearRoad.get(`${Math.floor((s.x - ox) / CELL)},${Math.floor((s.z - oz) / CELL)}`) ?? []).some((r) => s.x - ox > r.x0 + 2 && s.x - ox < r.x1 - 2 && s.z - oz > r.z0 + 2 && s.z - oz < r.z1 - 2)));
  }
  return { layout, look, wide, water, canal };
}
let ponds: Layout['ponds'] = [];

interface Site { yards: Solid; big: Solid; rnd: Chance; tree: (x: number, z: number, size: number) => void; each: (mark: string, most: number, then: (b: Box, r: Rect, n: number) => void, on?: string) => void; metres: (b: Box, gap?: number) => Rect; puffs: Layout['puffs'] }

/** The works of each kind: what is made there says what stands there. */
function works(m: MadeGround, kit: Kit, look: Look, s: Site): void {
  const { ox, oz, map, put } = kit;
  const { yards, big, rnd, each, puffs } = s;
  const key = m.profile.key;
  const smoke = (x: number, y: number, z: number, thick = 0.2, size = 46, ink: readonly [number, number, number] = [0.5, 0.48, 0.46]): void => { puffs.push({ x: x + ox, y, z: z + oz, life: 40, size, rise: 1.5, thick, ink, many: 22 }); };
  const box = (x0: number, z0: number, x1: number, z1: number, h: number, colour: string, surface: 'sheet' | 'concrete' | 'plaster' | 'brick' = 'sheet', y = 0): void => { big.paint(colour, surface).box(x0 + ox, y, z0 + oz, x1 + ox, y + h, z1 + oz); };
  const chimney = (x: number, z: number, h: number, r: number, thick = 0.2): void => {
    big.paint('#b9aa9a', 'concrete').lathe(x + ox, 0, z + oz, [[r, 0], [r * 0.62, h * 0.88]], 16);
    big.paint('#a8432f', 'enamel').lathe(x + ox, h * 0.88, z + oz, [[r * 0.63, 0], [r * 0.58, h * 0.12], [0, h * 0.12]], 16);
    smoke(x, h + 2, z, thick, h * 0.8);
  };
  const fill = (r: Rect, name: Parameters<Kit['put']>[0], w: number, d: number, odds = 1): void => { for (let z = r.z0 + d / 2 + 3; z <= r.z1 - d / 2; z += d + 2) for (let x = r.x0 + w / 2 + 3; x <= r.x1 - w / 2; x += w + 0.4) if (kit.free(x - w / 2, z - d / 2, x + w / 2, z + d / 2) && rnd.odds(odds)) put(name, { x, z, y: 0.05 }); };

  each('m', 12, (_, r, n) => {
    const [w, d] = [r.x1 - r.x0, r.z1 - r.z0];
    pave(kit, yards, r.x0, r.z0, r.x1, r.z1, look.snow ? '#8f8f8c' : '#9a8b7b');
    const wideWay = w >= d;
    const at = (u: number, v: number): [number, number] => (wideWay ? [r.x0 + u * w, r.z0 + v * d] : [r.x0 + v * w, r.z0 + u * d]);
    if (w < 90 || d < 90 || n > 0) { fill(r, 'works.openShed', 46, 24, 0.7); return; }
    const hall = (u0: number, v0: number, u1: number, v1: number, h: number, colour: string, surface?: 'sheet' | 'concrete' | 'plaster' | 'brick'): void => { const [a, b] = [at(u0, v0), at(u1, v1)]; box(Math.min(a[0], b[0]), Math.min(a[1], b[1]), Math.max(a[0], b[0]), Math.max(a[1], b[1]), h, colour, surface); };
    if (key === 'islandChips') {
      // A clean works: white, without windows, with its own water beside it.
      hall(0.05, 0.14, 0.46, 0.62, 26, '#e3e6e4'); hall(0.54, 0.14, 0.95, 0.62, 26, '#dfe3e2'); hall(0.47, 0.3, 0.53, 0.46, 9, '#aeb8b9', 'plaster');
      hall(0.08, 0.7, 0.3, 0.86, 14, '#cfd4d2', 'concrete');
      for (let i = 0; i < 9; i += 1) for (const u of [0.09, 0.58]) { hall(u + i * 0.038, 0.2, u + 0.022 + i * 0.038, 0.56, 29, '#b9c2c3'); }
      for (let i = 0; i < 6; i += 1) { const [x, z] = at(0.4 + i * 0.045, 0.78); big.paint('#dfe3e0', 'enamel').lathe(x + ox, 0, z + oz, [[7, 0], [7, 13], [0, 15]], 18); }
      for (const u of [0.74, 0.88]) { const [x, z] = at(u, 0.79); ponds.push({ x: x + ox, z: z + oz, rx: w > d ? 30 : 22, rz: w > d ? 20 : 26, y: 0.12 }); }
      const [ax, az] = at(0.5, 0.94); put('works.office', { x: ax, z: az, y: 0.05 });
      for (let i = 0; i < 26; i += 1) { const [x, z] = at(rnd.next(), rnd.of([0.03, 0.97])); s.tree(x, z, 0.7); }
    } else if (key === 'coalHighveld') {
      hall(0.05, 0.12, 0.6, 0.3, 46, '#a9aaa4', 'concrete'); hall(0.05, 0.3, 0.6, 0.44, 27, '#8f9594'); hall(0.62, 0.16, 0.7, 0.4, 20, '#7d8280');
      for (const u of [0.18, 0.44]) { const [x, z] = at(u, 0.5); chimney(x, z, 135, 7, 0.26); }
      for (let i = 0; i < 4; i += 1) { const [x, z] = at(0.12 + i * 0.235, 0.8); big.paint('#b9b4aa', 'concrete').lathe(x + ox, 0, z + oz, [[30, 0], [26, 16], [21, 40], [19, 58], [20.5, 78], [19.5, 78], [18, 60], [0, 59]], 30); smoke(x, 82, z, 0.34, 70, [0.86, 0.86, 0.86]); }
    } else if (key === 'siberianCompany' || key === 'riverWorks') {
      for (let i = 0; i < 4; i += 1) hall(0.02 + i * 0.01, 0.06 + i * 0.13, 0.7 - i * 0.04, 0.16 + i * 0.13, 20 + (i % 2) * 7, ['#8a6f60', '#77807f', '#9a8d7c', '#6f7674'][i] as string, i % 2 ? 'sheet' : 'brick');
      for (let i = 0; i < (key === 'riverWorks' ? 3 : 1); i += 1) {
        // A furnace with its stoves and its bridge.
        const [x, z] = at(0.8, 0.2 + i * 0.27);
        big.paint('#6b4a3c', 'enamel').lathe(x + ox, 0, z + oz, [[9, 0], [9, 10], [12, 16], [8, 40], [4, 48], [4, 58], [0, 60]], 16);
        for (let k = 0; k < 3; k += 1) big.paint('#7f5b48', 'enamel').lathe(x + 18 + k * 9 + ox, 0, z + 6 + oz, [[4, 0], [4, 32], [0, 36]], 14);
        big.paint('#5c4a40', 'enamel').beam([x - 44 + ox, 2, z + oz], [x + ox, 54, z + oz], 3, 2);
        smoke(x, 60, z, 0.24, 40, [0.52, 0.42, 0.36]);
      }
      for (let i = 0; i < 5; i += 1) { const [x, z] = at(0.08 + i * 0.13, 0.64); chimney(x, z, key === 'siberianCompany' ? 110 : 72, 4.4, 0.24); }
      const q = at(0.05, 0.72); const e = at(0.7, 0.97); fill({ x0: Math.min(q[0], e[0]), z0: Math.min(q[1], e[1]), x1: Math.max(q[0], e[0]), z1: Math.max(q[1], e[1]) }, 'works.sawHall', 24, 40);
    } else if (key === 'andeanMine') {
      for (let i = 0; i < 5; i += 1) hall(0.06 + i * 0.09, 0.1, 0.145 + i * 0.09, 0.58, 38 - i * 7, i % 2 ? '#8f9a98' : '#a07a5c');
      for (let i = 0; i < 4; i += 1) { const [x, z] = at(0.64 + (i % 2) * 0.2, 0.26 + Math.floor(i / 2) * 0.4); big.paint('#9a958a', 'concrete').lathe(x + ox, 0, z + oz, [[24, 0], [24, 3], [23, 3], [23, 2], [0, 1.6]], 30); big.paint('#5e6a66', 'enamel').beam([x - 23 + ox, 3.6, z + oz], [x + 23 + ox, 3.6, z + oz], 1.6, 0.8); }
      const [x, z] = at(0.2, 0.75); chimney(x, z, 60, 4);
    } else if (key === 'megacityEdge') {
      fill(r, 'port.shed', 60, 26, 0.9);
      for (let i = 0; i < 6; i += 1) { const [x, z] = at(0.08 + i * 0.17, 0.97); put('port.crane', { x, z, turn: wideWay ? 0 : 90 }); }
    } else if (key === 'riceDelta') {
      const q = { ...r, z1: r.z1 - 60 }; fill(q, 'works.sawHall', 24, 40);
      for (const u of [0.2, 0.8]) { const [x, z] = at(u, 0.86); chimney(x, z, 44, 2.6); }
      put('works.office', { x: (r.x0 + r.x1) / 2, z: r.z1 - 26, y: 0.05 });
    } else {
      hall(0.06, 0.14, 0.5, 0.5, 15, '#a9a08c'); hall(0.55, 0.14, 0.7, 0.62, 30, '#c9bfa8', 'concrete');
      for (let i = 0; i < 6; i += 1) { const [x, z] = at(0.76 + (i % 3) * 0.085, 0.24 + Math.floor(i / 3) * 0.26); big.paint('#cfc7b4', 'concrete').lathe(x + ox, 0, z + oz, [[9, 0], [9, 32], [0, 35]], 20); }
      const q = at(0.06, 0.6); const e = at(0.5, 0.95); fill({ x0: Math.min(q[0], e[0]), z0: Math.min(q[1], e[1]), x1: Math.max(q[0], e[0]), z1: Math.max(q[1], e[1]) }, 'works.openShed', 46, 24, 0.9);
      const [x, z] = at(0.62, 0.8); chimney(x, z, 36, 2.2, 0.14);
    }
  });
  // The yards: what is made or fetched, in heaps and rows, with those who move it.
  const ours = new Set(m.places.find((k) => k.key === 'works')?.cells.map((c) => `${c.x},${c.y}`));
  each(' ', 12, (b, r) => {
    if (!ours.has(`${b.x},${b.y}`)) {
      // The threshing floor of a village.
      map.rect(kit.area(r.x0, r.z0, r.x1, r.z1), 'trodden', 0.85, 10);
      if (!look.snow) for (let i = 0; i < 9; i += 1) { const [x, z] = [rnd.span(r.x0 + 8, r.x1 - 8), rnd.span(r.z0 + 8, r.z1 - 8)]; if (kit.free(x - 3, z - 3, x + 3, z + 3)) put(rnd.of(['yard.strawRick', 'yard.fuelStack', 'yard.strawRick']), { x, z, turn: rnd.span(0, 360), size: rnd.span(0.8, 1.3) }); }
      return;
    }
    pave(kit, yards, r.x0, r.z0, r.x1, r.z1, look.snow ? '#94938f' : '#a3917d');
    const heap = key === 'coalHighveld' ? '#2b2927' : key === 'andeanMine' ? '#8d6f55' : key === 'siberianCompany' ? '#54463e' : null;
    for (let z = r.z0 + 20; z < r.z1 - 12; z += 30) for (let x = r.x0 + 22; x < r.x1 - 16; x += 38) {
      if (!kit.free(x - 18, z - 12, x + 18, z + 12) || rnd.odds(0.16)) continue;
      if (heap) { const h = rnd.span(5, 9); big.paint(heap, 'ballast').lathe(x + ox, 0, z + oz, [[h * 1.8, 0], [h * 0.9, h * 0.62], [0, h]], 12); continue; }
      put(key === 'riverWorks' ? rnd.of(['works.steelBayA', 'works.steelBayB']) : key === 'megacityEdge' || key === 'islandChips' ? 'port.shed' : rnd.of(['mandi.stackBlack', 'mandi.stackBlue', 'mandi.stackOpen', 'mandi.heap']), { x, z, y: 0.05, turn: rnd.of([0, 180]), ...(key === 'megacityEdge' || key === 'islandChips' ? { size: [0.6, 0.55, 0.8] as const } : {}) });
    }
    for (let i = 0; i < 24; i += 1) kit.person(rnd.of(['manWorks', 'womanWorks', 'loader', 'womanBends']), rnd.span(r.x0, r.x1), rnd.span(r.z0, r.z1), rnd.span(0, 360));
  }, 'y');
  // Works that were given up: roofless walls, rubble, and what has seeded itself.
  each('d', 9, (_, r) => {
    map.rect(kit.area(r.x0, r.z0, r.x1, r.z1), 'trodden', 0.8, 6);
    for (let z = r.z0 + 8; z < r.z1 - 50; z += 64) for (let x = r.x0 + 8; x < r.x1 - 60; x += 82) {
      if (!rnd.odds(0.62) || !kit.free(x, z, x + 56, z + 40)) continue;
      const h = rnd.span(3, 9);
      wall(kit, big, x, z, x + 56, z + 40, { n: [x + rnd.span(10, 46)], s: [x + rnd.span(10, 46)] }, '#8a6252');
      big.paint('#8a6252', 'brick'); for (let i = 0; i < 5; i += 1) if (rnd.odds(0.7)) big.block(x + 4 + i * 12 + ox, 0, z + oz, 5, h * rnd.span(0.6, 1.2), 0.7);
      for (let i = 0; i < 6; i += 1) big.paint('#7d6a5c', 'ballast').lathe(x + rnd.span(4, 52) + ox, 0, z + rnd.span(4, 36) + oz, [[rnd.span(2, 5), 0], [0, rnd.span(0.8, 1.8)]], 7);
    }
    for (let i = 0; i < ((r.x1 - r.x0) * (r.z1 - r.z0)) / 900; i += 1) s.tree(rnd.span(r.x0, r.x1), rnd.span(r.z0, r.z1), rnd.span(0.35, 0.7));
  }, '');
  each('n', 14, (_, r) => {
    map.rect(kit.area(r.x0, r.z0, r.x1, r.z1), 'trodden', 0.4, 45);
    for (let i = 0; i < 3; i += 1) { const [x, z] = [rnd.span(r.x0 + 30, r.x1 - 30), rnd.span(r.z0 + 20, r.z1 - 20)]; if (kit.free(x - 20, z - 10, x + 20, z + 10)) put('rail.railStack', { x, z, turn: rnd.of([0, 90]) }); }
    for (let i = 0; i < 10; i += 1) s.tree(rnd.span(r.x0, r.x1), rnd.span(r.z0, r.z1), 0.45);
  }, '');
  // A tip is a long flat hill of what was left over; a pit is a hole with its water, seen over the bank thrown up round it.
  each('t', 9, (_, r) => {
    const [w, d] = [r.x1 - r.x0 - 16, r.z1 - r.z0 - 16];
    const h = Math.min(w, d) * 0.17;
    const colour = key === 'coalHighveld' ? '#3b3733' : key === 'andeanMine' ? '#b7a184' : key === 'riverWorks' ? '#5d534c' : '#6a625c';
    big.paint(colour, 'soil').sheet(40, 28, (u, v) => {
      const [a, b] = [Math.min(u, 1 - u) * w, Math.min(v, 1 - v) * d];
      const e = Math.min(a, b);
      const bench = Math.min(h, e * 0.62) * (0.94 + 0.06 * Math.sin(u * 23 + v * 11));
      return [r.x0 + 8 + u * w + ox, bench - 0.1, r.z1 - 8 - v * d + oz];
    }, w, d);
  }, '');
  each('q', 12, (_, r) => {
    const [w, d] = [r.x1 - r.x0 - 10, r.z1 - r.z0 - 10];
    const [cx, cz] = [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2];
    const paint = key === 'coalHighveld' ? ['#8c6a4a', '#5b4c40', '#262422'] : ['#a98a68', '#8f755c', '#6f6258'];
    const ring = (k0: number, y0: number, k1: number, y1: number, colour: string): void => { big.paint(colour, 'soil').sheet(56, 1, (u, v) => { const a = u * Math.PI * 2; const k = k0 + (k1 - k0) * v; const c = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.6; const t = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.6; const wob = 1 + 0.03 * Math.sin(a * 5) + 0.02 * Math.sin(a * 11); return [cx + (c * w * k * wob) / 2 + ox, y0 + (y1 - y0) * v, cz - (t * d * k * wob) / 2 + oz]; }, w * 3, 20); };
    // Benches go down inside the bank as far as the flat land lets them.
    ring(1, -0.1, 0.9, 13, paint[0]!); ring(0.9, 13, 0.84, 13, paint[0]!);
    ring(0.84, 13, 0.8, 8.6, paint[1]!); ring(0.8, 8.6, 0.68, 8.4, paint[1]!); ring(0.68, 8.4, 0.64, 4.2, paint[1]!); ring(0.64, 4.2, 0.5, 4, paint[2]!); ring(0.5, 4, 0.46, 0.3, paint[2]!); ring(0.46, 0.3, 0.01, 0.2, paint[2]!);
    ponds.push({ x: cx + ox - w * 0.08, z: cz + oz, rx: w * 0.13, rz: d * 0.12, y: 0.5 });
    for (let i = 0; i < 6; i += 1) { const a = rnd.span(0, 6.28); put('works.lorrySteel', { x: cx + Math.cos(a) * w * 0.3, z: cz + Math.sin(a) * d * 0.3, y: 4.2, turn: rnd.span(0, 360), size: 1.3, colour: '#c8952a' }); }
  }, '');
}
