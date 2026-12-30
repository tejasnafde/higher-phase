// Lays any made ground out for the present renderer, from its letters and
// marks alone. Nothing here is known of one town: the four grounds drawn by
// hand have a layout each, and this has one for all.
import { chance, type Chance } from '../../chance';
import { blocks, pave, wall } from '../common';
import { kitFor, lotOf, type Plan, roadway, TRACK_Y, trackbed, type Kit, type Layout } from '../../lay';
import type { Strip } from '../../models/landmarks';
import { POLE_HANGS, strung, turnOfLine } from '../../models/power';
import { pieceOf, type PieceKey } from '../../models/pieces';
import type { Flat, Rect } from '../../place';
import { split, type Parcel } from '../../plain/parcels';
import { turnAlong } from '../../rails';
import { Solid, type P3 } from '../../solid';
import { DEEP, WIDE, type MadeGround } from '../../../ground';
import { CORAL, DWELL, GRASSLAND, LOOKS, REEF, TRAIN, type Blocks, type Dwell, type Look } from './looks';
import { carriedOn, trackOf } from './line';
import { DYKE, heighten, type High } from './high';
import { bend } from './bend';
import { bowOf, type Stand } from '../../scatter';
import { noise } from '../../relief';
import { lot, OUT, smooth, widen, type P2, type WideGround } from './wide';

const CELL = 100;
export interface Laid { layout: Layout; look: Look; wide: WideGround; high: High; /** Metres of country drawn beyond the ground's edge. */ reach: number; /** Water as triangles: places and how near the bank. */ water: { pos: number[]; uv: number[] }; canal: { pos: number[]; uv: number[]; index: number[] } }
export const lookOf = (m: MadeGround): Look => ({ ...LOOKS[m.profile.climate], ...(onGrass(m) ? GRASSLAND : m.profile.key === 'atoll' ? CORAL : {}) });
/** The high grassland of southern Africa, where somebody else's trees were planted in rows. */
function onGrass(m: MadeGround): boolean { return m.profile.key === 'coalHighveld' && m.profile.climate === 'highland' && m.profile.homes === 'southernAfrica'; }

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
  // Its edge goes down into the land on both sides.
  g.paint(colour, 'grass');
  for (let i = 1; i < pts.length; i += 1) {
    const [a, b] = [y[i - 1]!, y[i]!];
    if (skirt === 0) continue;
    g.quad(at(i - 1, skirt + 1.4, a - 0.8), at(i, skirt + 1.4, b - 0.8), at(i, skirt, b), at(i - 1, skirt, a));
    g.quad(at(i, -skirt - 1.4, b - 0.8), at(i - 1, -skirt - 1.4, a - 0.8), at(i - 1, -skirt, a), at(i, -skirt, b));
  }
}
/** `lines` are the stretches of the map it lies in: then the line outside of the ground is theirs to draw. */
export function layAny(m: MadeGround, lines?: readonly (readonly Flat[])[]): Laid {
  const { ground, profile, survey } = m;
  const dwell: Dwell = profile.key === 'atoll' ? { ...DWELL[profile.homes], ...REEF } : DWELL[profile.homes];
  const look: Look = { ...lookOf(m), ...(dwell.trees && !['cold', 'polar', 'desert', 'rainforest'].includes(profile.climate) && !onGrass(m) && profile.key !== 'atoll' ? { trees: dwell.trees } : {}) };
  const wide = widen(m);
  const kit = kitFor(ground, m.seed + 11);
  const { rnd, ox, oz, W, D, map, put, puffs } = kit;
  const roads = new Solid(); const rail = new Solid(); const yards = new Solid(); const big = new Solid();
  // What hangs over the land and what holds the canal have heights of their own; the rest is lifted by the land at the end.
  const bridges = new Solid(); const dykes = new Solid();
  const L = (x: number, y: number): string => ground.rows[y]?.[x] ?? '';
  const M = (x: number, y: number): string => survey.marks[y]?.[x] ?? '';
  const tree = (x: number, z: number, size: number, y = 0, name = rnd.of(look.trees)): void => {
    if (wide.wet(x, z) > 0.42) return;
    const s = size * rnd.span(0.78, 1.2);
    put(`tree.${name}`, { x, y, z, turn: rnd.span(0, 360), size: [s, s * rnd.span(0.84, 1.14), s], own: rnd.next() });
    if (y === 0) map.shade(x + ox, z + oz, 4 * s, 4 * s, 0.36);
  };
  map.rect(kit.area(-400, -400, W + 400, D + 400), 'green', look.green, 1);

  // --- roads and the line ------------------------------------------------
  const ends = new Set<string>();
  const seen = new Map<string, number>();
  const ways = survey.courses.filter((c) => (c.kind === 'road' || c.kind === 'lane') && c.cells.length > 1);
  for (const c of ways) for (const q of c.cells) { const k = `${q.x},${q.y}`; seen.set(k, (seen.get(k) ?? 0) + 1); }
  for (const [k, n] of seen) if (n > 1) ends.add(k);
  const track = carriedOn(trackOf(m), lines ?? [], ox, oz, 6000);
  /** Whether a piece of the line is drawn here. */
  const here = (p: P2): boolean => !lines || (p[0] > -8 && p[0] < W + 8 && p[1] > -8 && p[1] < D + 8);
  const overTrack = new Set(track.map(([x, z]) => `${Math.round(x / 12)},${Math.round(z / 12)}`));
  const byTrack = (x: number, z: number, r: number): boolean => { const n = Math.ceil(r / 12); for (let i = -n; i <= n; i += 1) for (let k = -n; k <= n; k += 1) if (Math.hypot(i, k) * 12 <= r + 6 && overTrack.has(`${Math.round(x / 12) + i},${Math.round(z / 12) + k}`)) return true; return false; };
  const canals = survey.courses.filter((c) => c.kind === 'canal').map((c) => smooth(c.cells, new Set(), 3, 14, OUT * CELL));
  // All that follows is laid out on the squares of the survey. Only at the end is it put where the squares are bent to.
  const bent = bend(m, [track, ...canals]);
  const routes = ways.map((c) => { const pts = smooth(c.cells, ends, 2, 10, c.kind === 'road' ? 5000 : 0); return { c, main: c.kind === 'road', half: c.kind === 'road' ? 5.2 : 3, pts, drawn: pts.map(([x, z]) => bent.to(x, z)) }; });
  const drawn: WideGround = { ...wide, wet: (x, z) => wide.wet(...bent.from(x, z)) };
  const bankColour = look.snow ? '#c9ced0' : profile.water === 'coast' ? '#c8b48c' : look.lush > 0.5 ? '#6b6a44' : '#96845c';
  const high = heighten(m, drawn, { track, roads: routes.map((r) => ({ pts: r.drawn, half: r.half })), canals, from: bent.from, look: { hill: look.hill, bank: bankColour, lush: look.lush, ...(look.snow ? { snow: true } : {}) } });
  const { relief } = high;
  const reach = -relief.plan.x0 * CELL;
  const plank = (g: Solid, x: number, z: number, y: number, turn: number, half: number, height: number): void => {
    const [c, s] = [Math.cos(turn), Math.sin(turn)];
    for (const o of [-half, half]) g.beam([x - s * o - c * 6 + ox, y, z + c * o - s * 6 + oz], [x - s * o + c * 6 + ox, y, z + c * o + s * 6 + oz], 0.35, height);
  };
  const roadsNear: Rect[] = [];
  const cities = profile.settlement.density >= 20;
  for (const [n, { main, half, pts, drawn: road }] of routes.entries()) {
    const y = high.roads[n]!;
    const soil = !main && look.earth;
    const strips: readonly Strip[] = soil ? [{ from: [half, 0.09], to: [-half, 0.09], colour: look.year[3] ? '#ab8c63' : '#9a7450', surface: 'soil' }] : look.snow ? [{ from: [half + 1.5, 0.06], to: [-half - 1.5, 0.06], colour: '#a9a8a4', surface: 'soil' }] : roadway(half, main ? 0.12 : 0.1);
    ribbon(roads, kit, road, y, strips, half + (soil ? 0 : look.snow ? 1.5 : 2.4), look.snow ? '#d9dee0' : look.lush > 0.5 ? '#5f6f42' : '#8f7f55');
    pts.forEach(([x, z], i) => {
      const inside = x > -300 && z > -300 && x < W + 300 && z < D + 300;
      if (!inside) return;
      const q = pts[Math.min(pts.length - 1, i + 1)]!;
      const p = pts[Math.max(0, i - 1)]!;
      const turn = Math.atan2(q[1] - p[1], q[0] - p[0]);
      const [rx, rz] = road[i]!;
      const bed = relief.at(rx, rz);
      if (y[i]! - bed > 1.1) {
        const [a, b] = [road[Math.max(0, i - 1)]!, road[Math.min(road.length - 1, i + 1)]!];
        const turn = Math.atan2(b[1] - a[1], b[0] - a[0]);
        bridges.paint('#9a948a', 'concrete');
        plank(bridges, rx, rz, y[i]! - 0.3, turn, half + 1.2, 1.1);
        plank(bridges, rx, rz, y[i]! + 0.75, turn, half + 1.2, 0.2);
        if (i % 2 === 0) for (const o of [-half + 1, half - 1]) bridges.block(rx - Math.sin(turn) * o + ox, bed - 1, rz + Math.cos(turn) * o + oz, 1.5, y[i]! - bed + 0.8, 1.5);
        return;
      }
      if (i % 2 === 0) roadsNear.push({ x0: x - half - 4, z0: z - half - 4, x1: x + half + 4, z1: z + half + 4 });
      // Trees along the roads, where there is no yard and no track.
      const cell = L(Math.floor(x / CELL), Math.floor(z / CELL));
      if (cell === 'r' && i % 2 === 1 && !byTrack(x, z, 22)) for (const s of [-1, 1]) if (rnd.odds((main ? 0.5 : 0.28) * Math.min(1, look.open / 4))) { const o = s * (half + rnd.span(4.5, 6.5)); tree(x - Math.sin(turn) * o, z + Math.cos(turn) * o, rnd.span(0.55, 0.85), 0, rnd.of(dwell.avenue)); }
    });
    if (soil) map.path(pts.filter((_, i) => i % 3 === 0).map(([x, z]): [number, number] => [x + ox, z + oz]), half * 2.6, 'trodden', 0.7);
    // Who goes along it: on each straight piece there and back.
    let from = 0;
    for (let i = 1; i <= pts.length; i += 1) {
      const [a, b, q] = [pts[from]!, pts[from + 1] ?? pts[from]!, pts[i]];
      const straight = q && Math.abs((q[0] - a[0]) * (b[1] - a[1]) - (q[1] - a[1]) * (b[0] - a[0])) < 12 ;
      if (straight) continue;
      const e = pts[i - 1]!;
      const long = Math.hypot(e[0] - a[0], e[1] - a[1]);
      if (long > 180) {
        const [nx, nz] = [-(e[1] - a[1]) / long, (e[0] - a[0]) / long];
        const cars = main ? Math.ceil(long / (cities ? 110 : 260)) : rnd.odds(0.35) ? 1 : 0;
        // No one goes further than a bow can follow the road.
        const legs = Math.ceil(long / 420);
        for (let k = 0; k < cars; k += 1) { const o = main ? -2.4 : -0.6; const leg = k % legs; const on = (v: number): P2 => [a[0] + (e[0] - a[0]) * v, a[1] + (e[1] - a[1]) * v]; const [first, then] = [on(leg / legs), on((leg + 1) / legs)]; const [s, t] = k % 2 === 0 ? [first, then] : [then, first]; const f = k % 2 === 0 ? o : -o; kit.drive(rnd.of(main ? ['works.bus', 'works.lorrySacks', 'works.lorrySteel', 'works.lorrySacks'] : ['machine.grainTrolley', 'works.lorrySacks']), s[0] + nx * f, s[1] + nz * f, t[0] + nx * f, t[1] + nz * f, rnd.span(5, 9), (k + rnd.next()) / Math.max(1, cars)); }
        const inTown = 'hy'.includes(L(Math.floor(a[0] / CELL), Math.floor(a[1] / CELL) + 1) || '-');
        for (let k = 0; k < long / (inTown ? 26 : 90); k += 1) { const t = rnd.span(0, 0.8); const u = t + rnd.span(0.06, 0.2); const o = rnd.of([-1, 1]) * (half + rnd.span(1.5, 4)); const go = (v: number): [number, number] => [a[0] + (e[0] - a[0]) * v + nx * o, a[1] + (e[1] - a[1]) * v + nz * o]; const [p0, p1] = [go(t), go(u)]; kit.walker(rnd.of(['manWalks', 'womanWalks', 'womanWalks', 'womanBundle']), p0[0], p0[1], p1[0], p1[1]); }
      }
      from = i;
    }
  }
  // Lamps stand on one side of the streets where people live, and none where only the poor do: nobody ever paid for one there.
  const poles: Stand[][] = [];
  for (const { pts, half, main } of routes) {
    let row: Stand[] = [];
    const end = (): void => { if (row.length > 1) poles.push(row); row = []; };
    pts.forEach(([x, z], i) => {
      if (i % 4 !== 2) return;
      const [a, b] = [pts[Math.max(0, i - 1)]!, pts[Math.min(pts.length - 1, i + 1)]!];
      const [cx, cy] = [Math.floor(x / CELL), Math.floor(z / CELL)];
      const beside = [[1, 0], [-1, 0], [0, 1], [0, -1]].map(([p, q]) => [L(cx + p!, cy + q!), M(cx + p!, cy + q!)] as const);
      const served = beside.some(([c, k]) => c === 'y' || k === 'u' || (c === 'h' && k !== 'p' && (main || k !== 'v')));
      if (!served || byTrack(x, z, 24) || wide.wet(x, z) > 0.3) { end(); return; }
      const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const off = half + 2.3;
      const at = { x: x - ((b[1] - a[1]) / l) * off, z: z + ((b[0] - a[0]) / l) * off };
      const s: Stand = { ...at, y: 0, turn: turnOfLine({ x: a[0], z: a[1] }, { x: b[0], z: b[1] }) };
      row.push(s);
    });
    end();
  }
  const pole = look.snow || ['savanna', 'steppe', 'rainforest'].includes(profile.climate) || profile.key === 'atoll' ? 'power.poleWood' : 'power.poleConcrete';
  for (const row of poles) for (const [i, s] of row.entries()) { put(pole, s); const list = kit.stands.get(pole)!; row[i] = list[list.length - 1]!; }
  const nearRoad = new Map<string, Rect[]>();
  for (const r of roadsNear) { const k = `${Math.floor((r.x0 + r.x1) / 200)},${Math.floor((r.z0 + r.z1) / 200)}`; const list = nearRoad.get(k); if (list) list.push(r); else nearRoad.set(k, [r]); }

  if (track.length > 0) {
    const y = high.track;
    const own = track.flatMap((p, i) => (here(p) ? [i] : []));
    ribbon(rail, kit, own.map((i) => track[i]!), own.map((i) => y[i]!), trackbed(0, 0), 9);
    let last: P3 | null = null;
    track.forEach((q, i) => {
      const p = track[i - 1];
      if (!p || !here(p) || !here(q)) return;
      const [x, z] = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
      const [a, b] = [{ x: p[0], z: p[1] }, { x: q[0], z: q[1] }];
      const turn = turnAlong(a, b);
      const [deck, pitch] = [(y[i - 1]! + y[i]!) / 2, (y[i]! - y[i - 1]!) / (Math.hypot(b.x - a.x, b.z - a.z) || 1)];
      put('mark.track', { x, y: deck + TRACK_Y, z, turn, pitch, held: true, size: [Math.hypot(b.x - a.x, b.z - a.z) / 12, 1, 1] });
      map.path([[p[0] + ox, p[1] + oz], [q[0] + ox, q[1] + oz]], 16, 'trodden', 0.5);
      const t = (turn * Math.PI) / 180;
      // A river is crossed between two trusses.
      if (deck - relief.at(x, z) > 1.6) {
        bridges.paint('#6f7a78', 'enamel');
        for (const o of [-3.6, 3.6]) {
          const at = (u: number, h: number): P3 => [x + Math.cos(t) * u - Math.sin(t) * o + ox, h + deck + pitch * u, z + Math.sin(t) * u + Math.cos(t) * o + oz];
          bridges.beam(at(-6.1, 0.5), at(6.1, 0.5), 0.5, 1.1).beam(at(-6.1, 6.6), at(6.1, 6.6), 0.4, 0.5).beam(at(-6, 0.5), at(0, 6.6), 0.3, 0.3).beam(at(6, 0.5), at(0, 6.6), 0.3, 0.3);
        }
        // Piers in the water, one for every fourth piece.
        if (i % 4 === 0) bridges.paint('#9a948a', 'concrete').block(x + ox, relief.at(x, z) - 1, z + oz, 3, deck - relief.at(x, z) + 1, 7);
        last = null;
        return;
      }
      if (i % 4 === 0 && !['savannaRailTown', 'andeanMine'].includes(profile.key) && x > -2500 && x < W + 2500 && z > -2500 && z < D + 2500) {
        const [mx, mz] = [x - Math.sin(t) * -3.1, z + Math.cos(t) * -3.1];
        put('mark.railMast', { x: mx, y: deck + 0.4, z: mz, turn, held: true });
        const top: P3 = [x + ox, deck + 7.3, z + oz];
        if (last) kit.spans.push({ from: last, to: top, sag: 0.75, r: 0.011 }, { from: [last[0], last[1] - 1.25, last[2]], to: [top[0], top[1] - 1.25, top[2]], sag: 0.04, r: 0.011 });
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
      const level = y[mid]!;
      for (const u of [-50, 50]) { const [x, z] = at(u, 5.4); put('rail.platform', { x, z, y: level, held: true, turn: face }); }
      for (const u of [-30, -10, 10, 30]) { const [x, z] = at(u, 5.4); put('rail.canopy', { x, z, y: level, held: true, turn: face }); }
      { const [x, z] = at(0, 25); put('mark.station', { x, z, y: level + 0.3, held: true, turn: face }); }
      for (let i = 0; i < 34; i += 1) { const [x, z] = at(rnd.span(-90, 90), rnd.span(7, 11)); kit.person(rnd.of(['sits', 'manWalks', 'womanWalks', 'womanWorks']), x, z, rnd.span(0, 360), { y: level + 1.72, held: true }); }
      const wagon = TRAIN[profile.key] ?? 'rail.wagonGoods';
      const first = mid + (rnd.odds(0.5) ? 16 : -42);
      for (let i = 0; i < 22; i += 1) { const a = track[first + i]; const b = track[first + i + 1]; if (a && b) put(wagon, { x: (a[0] + b[0]) / 2, z: (a[1] + b[1]) / 2, y: (y[first + i]! + y[first + i + 1]!) / 2 + TRACK_Y + 0.2, held: true, nod: (y[first + i + 1]! - y[first + i]!) / 12, turn: turnAlong({ x: a[0], z: a[1] }, { x: b[0], z: b[1] }) - 90, size: [1, 1, 0.83] }); }
    }
  }

  // --- water -------------------------------------------------------------
  // Its sheet goes on a little under the land, which comes up out of it and draws the shore.
  const water = { pos: [] as number[], uv: [] as number[] };
  const EDGE = 0.44;
  const inner = (v: number): number => Math.min(1, Math.max(0, (1 - v) * 2));
  const drown = (x: number, z: number, fine: number): void => {
    const c = [[x, z + fine], [x + fine, z + fine], [x + fine, z], [x, z]] as const;
    const v = c.map(([a, b]) => drawn.wet(a, b));
    if (v.every((n) => n < EDGE)) return;
    const poly: [number, number, number][] = [];
    for (let i = 0; i < 4; i += 1) {
      const [p, q, a, b] = [c[i]!, c[(i + 1) % 4]!, v[i]!, v[(i + 1) % 4]!];
      if (a >= EDGE) poly.push([p[0], p[1], inner(a)]);
      if (a >= EDGE !== b >= EDGE) { const t = (EDGE - a) / (b - a); poly.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t, 1]); }
    }
    for (let i = 2; i < poly.length; i += 1) for (const [a, b, u] of [poly[0]!, poly[i - 1]!, poly[i]!]) { water.pos.push(a + ox, 0.06, b + oz); water.uv.push(0, u); }
  };
  const by = OUT * CELL;
  for (let z = -reach; z < D + reach; z += CELL) for (let x = -reach; x < W + reach; x += CELL) {
    if (x < -by || z < -by || x >= W + by || z >= D + by) { drown(x, z, CELL); continue; }
    // Open water is one square, and only a shore is cut small.
    const v = [drawn.wet(x, z), drawn.wet(x + 50, z + 50), drawn.wet(x + 99, z), drawn.wet(x, z + 99), drawn.wet(x + 99, z + 99)];
    if (v.every((n) => n > 0.97)) { drown(x, z, CELL); continue; }
    for (let b = 0; b < CELL; b += 20) for (let a = 0; a < CELL; a += 20) drown(x + a, z + b, 20);
  }
  const canal = { pos: [] as number[], uv: [] as number[], index: [] as number[] };
  for (const pts of canals) {
    const mouth = 15;
    pts.forEach(([x, z], i) => {
      const [p, q] = [pts[Math.max(0, i - 1)]!, pts[Math.min(pts.length - 1, i + 1)]!];
      const l = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1;
      const [nx, nz] = [-(q[1] - p[1]) / l, (q[0] - p[0]) / l];
      canal.pos.push(x + nx * mouth + ox, 0.55, z + nz * mouth + oz, x - nx * mouth + ox, 0.55, z - nz * mouth + oz);
      canal.uv.push(i * 14, -1, i * 14, 1);
      if (i > 0) { const a = i * 2 - 2 + canal.pos.length / 3 - (i + 1) * 2; canal.index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
      if (i % 2 === 0) for (const s of [-1, 1]) if (rnd.odds(0.6)) tree(x + nx * s * rnd.span(27, 33), z + nz * s * rnd.span(27, 33), 0.9, 0, profile.homes === 'arab' ? 'datePalm' : 'eucalyptus');
    });
    ribbon(dykes, kit, pts, pts.map(() => 0), [{ from: [DYKE, -0.2], to: [22, 1.7], colour: '#8a7a55', surface: 'grass' }, { from: [22, 1.7], to: [17, 1.7], colour: '#b59a6c', surface: 'soil' }, { from: [17, 1.7], to: [13, 0.2], colour: '#a59a88', surface: 'concrete' }, { from: [-13, 0.2], to: [-17, 1.7], colour: '#a59a88', surface: 'concrete' }, { from: [-17, 1.7], to: [-22, 1.7], colour: '#b59a6c', surface: 'soil' }, { from: [-22, 1.7], to: [-DYKE, -0.2], colour: '#8a7a55', surface: 'grass' }], DYKE);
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
  const cold = ['temperate', 'cold', 'polar'].includes(profile.climate);
  const lanes = ['port.lanesA', 'port.lanesB', 'port.lanesC'] as const;
  /** How deep a row has to be for the deepest of its houses. */
  const deep = (plans: readonly Plan[]): number => Math.max(...plans.map((p) => lotOf(p).d)) + 0.2;
  const along = (r: Rect, plans: readonly Plan[], lane: number, fill: number, wild: number, r2 = rnd): void => kit.settle(r, plans, lane, deep(plans), fill, r2, wild, dwell.growth);
  const plants = { corner: dwell.growth.square, court: [...dwell.growth.yard, ...dwell.growth.square], row: dwell.avenue };
  const estate = (r: Rect, b: Blocks, fill: number, seed: number, trees = 0.6): void => blocks(kit, r, b.keys, b.w, b.d, b.street, b.court, b.paint, fill, seed, trees, plants);
  /** Houses in their gardens, each on its own piece. */
  const gardens = (r: Rect): void => {
    for (let z = r.z0 + 17; z < r.z1 - 12; z += 37) for (let x = r.x0 + 15; x < r.x1 - 12; x += 31) {
      if (!kit.free(x - 11, z - 12, x + 11, z + 12)) continue;
      const lot = lotOf(rnd.of(dwell.garden));
      put(lot.key, { x: x + rnd.span(-2, 2), z: z + rnd.span(-3, 3), turn: rnd.of([0, 180]) + rnd.span(-3, 3), colour: rnd.of(lot.washes), own: rnd.next() });
      map.rect(kit.area(x - 14, z - 16, x + 14, z + 16), 'green', 1, 3);
      for (let i = 0; i < 3; i += 1) tree(x + rnd.of([-13, 13]), z + rnd.span(-16, 16), rnd.span(0.55, 0.9), 0, rnd.of(dwell.growth.yard));
    }
  };

  each('o', 3, (_, r) => along(r, dwell.town, cold ? 7 : 4.6, 0.97, 0.8));
  each('s', 3, (_, r, n) => {
    if (dwell.flats && (cities ? n % 3 !== 1 : n % 3 === 0)) estate(r, dwell.flats, 0.94, m.seed * 31 + n);
    else if (cities && !dwell.flats) blocks(kit, r, ['port.chawlA', 'port.chawlB'], 30, 12, 12, 12, dwell.walls, 0.94, m.seed * 31 + n, 0.6, plants);
    else along(r, dwell.town, 8, 0.93, 0.4);
  });
  each('g', 3, (_, r, n) => { if (cities && profile.settlement.density >= 34) blocks(kit, r, ['port.tower'], 20, 14, 18, 30, ['#e4e0d4', '#d6d9d4', '#cfd6d8'], 0.8, m.seed * 31 + n, 1.4, plants); else gardens(r); });
  each('p', 3, (_, r) => {
    const indian = profile.homes === 'southAsia' || profile.homes === 'bengal';
    if (cities && !cold && (indian || profile.homes === 'southEastAsia')) for (let z = r.z0 + 10; z < r.z1 - 6; z += 19.4) for (let x = r.x0 + 13; x < r.x1 - 9; x += 25) { if (kit.free(x - 11, z - 8, x + 11, z + 8)) put(rnd.of(lanes), { x: x + rnd.span(-1, 1), z: z + rnd.span(-1, 1), turn: rnd.of([0, 180]) + rnd.span(-3, 3), own: rnd.next(), colour: rnd.of(dwell.walls) }); }
    else if (cities && !cold) for (let z = r.z0 + 19; z < r.z1 - 14; z += 37) for (let x = r.x0 + 23; x < r.x1 - 18; x += 45) { if (kit.free(x - 20, z - 15, x + 20, z + 15)) kit.piece('home.informal', { x: x + rnd.span(-1, 1), z: z + rnd.span(-1, 1), turn: rnd.of([0, 180]) + rnd.span(-3, 3), own: rnd.next() }); }
    else along(r, dwell.poor, cold ? 6 : 2.8, 0.95, cold ? 0.15 : 1);
    map.rect(kit.area(r.x0, r.z0, r.x1, r.z1), 'trodden', 0.6, 8);
  });
  each('e', 4, (_, r, n) => estate(r, dwell.company, 0.96, m.seed * 17 + n, look.snow ? 0.3 : 0.7));
  each('v', 3, (_, r) => along(r, dwell.village, 6, 0.8, 1));
  each('u', 3, (_, r, n) => {
    map.rect(kit.area(r.x0 + 16, r.z0 + 16, r.x1 - 16, r.z1 - 16), n % 3 === 0 ? 'trodden' : 'green', 0.9, 26);
    if (n === 0 || (n % 5 === 0 && r.x1 - r.x0 > 80)) kit.piece(dwell.hall, { x: (r.x0 + r.x1) / 2, z: r.z0 + 28, turn: 0, own: 0.6 });
    for (let t = 0; t < 9; t += 1) tree(rnd.span(r.x0, r.x1), rnd.of([r.z0 + 5, r.z1 - 5]), 0.8, 0, rnd.of(dwell.growth.square));
    for (let t = 0; t < 26; t += 1) { const [x, z] = [rnd.span(r.x0 + 6, r.x1 - 6), rnd.span(r.z0 + 30, r.z1 - 6)]; if (rnd.odds(0.5)) kit.walker(rnd.of(['manWalks', 'womanWalks', 'womanBundle']), x, z, rnd.span(r.x0, r.x1), rnd.span(r.z0 + 30, r.z1)); else kit.person(rnd.of(['sits', 'womanWorks', 'manWalks']), x, z, rnd.span(0, 360)); }
  }, '');
  works(m, kit, look, dwell, { yards, big, rnd, tree, each, metres, puffs });

  // --- edges ---------------------------------------------------------------
  /** How much of what lies round a place is of a kind, from 0 to 1. It is a half on the edge, less off a corner. */
  const share = (is: (x: number, y: number) => boolean) => (x: number, z: number): number => {
    const [fx, fz] = [x / CELL - 0.5, z / CELL - 0.5];
    const [i, k] = [Math.floor(fx), Math.floor(fz)];
    const [u, v] = [fx - i, fz - k];
    const at = (a: number, b: number): number => (is(i + a, k + b) ? 1 : 0);
    return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
  };
  const ragged = (x: number, z: number, salt: number): number => 0.62 * noise(x / 83, z / 83, m.seed + salt) + 0.3 * noise(x / 29, z / 29, m.seed + salt + 1);
  const isWood = (x: number, y: number): boolean => wide.mark(x, y) === 'j';
  const lived = (x: number, y: number): boolean => 'hyr'.includes(wide.letter(x, y)) || wide.mark(x, y) === 'u';
  const [woods, people] = [share(isWood), share(lived)];
  const inWood = (x: number, z: number): boolean => woods(x, z) + 0.95 * ragged(x, z, 51) > 0.5;
  const inTown = (x: number, z: number): boolean => people(x, z) + 0.6 * ragged(x, z, 53) > 0.5;
  const plotted = new Set(m.plots.flatMap((p) => Array.from({ length: p.w * p.d }, (_, i) => (p.y + Math.floor(i / p.w)) * WIDE + p.x + (i % p.w))));
  const beside = (x: number, y: number, is: (x: number, y: number) => boolean): boolean => [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => is(x + a, y + b)));
  // No town ends in a line: here a house is missing, there one stands by itself among its trees.
  for (const [name, list] of kit.stands) {
    if (!name.startsWith('house') && !name.startsWith('home') && !name.startsWith('port.lanes')) continue;
    kit.stands.set(name, list.filter((s) => {
      const [x, z] = [s.x - ox, s.z - oz];
      if (s.held || s.about || inTown(x, z)) return true;
      if (rnd.odds(0.6)) tree(x, z, rnd.span(0.6, 1), 0, rnd.of(dwell.growth.yard));
      return false;
    }));
  }
  for (let y = 0; y < DEEP; y += 1) for (let x = 0; x < WIDE; x += 1) {
    if (!'.c'.includes(L(x, y) || '-') || plotted.has(y * WIDE + x) || wide.hill(x, y) || 'qtdn'.includes(M(x, y) || '-') || !beside(x, y, (a, b) => L(a, b) === 'h' && 'opvs'.includes(M(a, b) || '-'))) continue;
    const own: P2[] = [];
    for (let i = 0; i < 22 && own.length < 5; i += 1) {
      const [a, b] = [x * CELL + rnd.span(8, 92), y * CELL + rnd.span(8, 92)];
      if (!inTown(a, b) || byTrack(a, b, 30) || wide.wet(a, b) > 0.2 || own.some((q) => Math.hypot(q[0] - a, q[1] - b) < 27)) continue;
      const house = lotOf(rnd.of(dwell.village));
      own.push([a, b]);
      put(house.key, { x: a, z: b, turn: rnd.of([0, 90, 180, 270]) + rnd.span(-9, 9), colour: rnd.of(house.washes), own: rnd.next() });
      map.disc(a + ox, b + oz, 9, 'trodden', 0.7, 9);
      for (let n = 0; n < 2; n += 1) tree(a + rnd.of([-12, 12]), b + rnd.span(-12, 12), rnd.span(0.55, 0.9), 0, rnd.of(dwell.growth.yard));
    }
  }

  // Land nobody has built on: trees by the climate, paths, beasts.
  const tall = look.trees.filter((t) => t !== 'bush' && t !== 'banana');
  const wild = (x: number, y: number, many: number, only?: (x: number, z: number) => boolean, big = 1): void => {
    const [x0, z0] = [x * CELL, y * CELL];
    for (let i = 0; i < many; i += 1) {
      if (many < 1 && !rnd.odds(many)) continue;
      const [px, pz] = [x0 + rnd.span(2, 98), z0 + rnd.span(2, 98)];
      if ((only && !only(px, pz)) || byTrack(px, pz, 20)) continue;
      // No tree stands above the line, nor on a face of rock.
      if (wide.hill(x, y)) { const on = bent.to(px, pz); const [a, b] = relief.lean(on[0], on[1], 10); if (relief.at(on[0], on[1]) > 330 || Math.hypot(a, b) > (look.lush > 0.5 ? 1.15 : 0.7)) continue; }
      tree(px, pz, rnd.span(0.75, 1.15) * big, 0, rnd.of(big > 1 ? tall : look.trees));
    }
  };
  /** The side of a stream's valley on rolling land: nobody sows it, so trees stand there. */
  const steepSide = (x: number, y: number): boolean => {
    if (profile.terrain !== 'rolling' || L(x, y) !== '.' || M(x, y) !== ' ') return false;
    const h = (a: number, b: number): number => survey.height[Math.min(DEEP - 1, Math.max(0, b)) * WIDE + Math.min(WIDE - 1, Math.max(0, a))] ?? 0;
    return [[1, 0], [0, 1], [-1, 0], [0, -1]].some(([a, b]) => Math.abs(h(x + a!, y + b!) - h(x, y)) >= 100);
  };
  const wall2 = ['highland', 'savanna', 'dry', 'steppe'].includes(profile.climate);
  for (let y = -OUT; y < DEEP + OUT; y += 1) for (let x = -OUT; x < WIDE + OUT; x += 1) {
    const inside = x >= 0 && y >= 0 && x < WIDE && y < DEEP;
    const away = Math.max(-x, x - WIDE + 1, -y, y - DEEP + 1, 0);
    if (away > 16 && rnd.odds(0.5)) continue;
    const [c, k] = [wide.letter(x, y), wide.mark(x, y)];
    const thin = away === 0 ? 1 : away < 8 ? 0.6 : 0.34;
    const patch = 0.45 + 1.1 * lot(Math.floor(x / 2), Math.floor(y / 2), m.seed);
    if (k !== 'j' && '.c'.includes(c) && !wide.hill(x, y) && !plotted.has(inside ? y * WIDE + x : -1) && beside(x, y, isWood)) wild(x, y, look.wood * thin * patch, inWood);
    // Deep in a wood only the crowns are seen: fewer trees with wider ones close it just as well, at half the cost.
    if (k === 'j' && look.wood >= 40 && [-1, 0, 1].every((a) => [-1, 0, 1].every((b) => isWood(x + a, y + b)))) { const big = (away > 0 ? 1.75 : 1.5) * (profile.climate === 'rainforest' ? 1.3 : 1); wild(x, y, (look.wood * thin * patch * 1.1) / big ** 2, undefined, big); }
    else if (k === 'j') wild(x, y, look.wood * thin * patch, inWood);
    else if (wide.hill(x, y)) wild(x, y, (wall2 ? 2 : look.wood * 0.3) * thin * patch);
    else if (steepSide(x, y)) { map.rect(kit.area(x * CELL, y * CELL, x * CELL + CELL, y * CELL + CELL), 'green', 0.9, 40); wild(x, y, 22 * thin * patch); }
    else if (k === 'b') { map.rect(kit.area(x * CELL, y * CELL, x * CELL + CELL, y * CELL + CELL), 'green', 1, 30); if (lot(x, y, 21) < 0.13) ponds.push({ x: x * CELL + 100 * lot(x, y, 24) + ox, z: y * CELL + 100 * lot(x, y, 25) + oz, rx: 18 + 60 * lot(x, y, 22) ** 2, rz: 14 + 44 * lot(x, y, 23) ** 2, y: 0.06 }); for (let i = 0; i < 30; i += 1) tree(x * CELL + rnd.span(0, 100), y * CELL + rnd.span(0, 100), rnd.span(0.5, 1.3), 0, 'bush'); }
    else if (c === '.' && !'qtdnu'.includes(k || '-')) { wild(x, y, look.open * thin * patch); if (inside && rnd.odds(0.16)) { const [a, b] = [x * CELL + rnd.span(10, 90), y * CELL + rnd.span(10, 90)]; if (!look.snow && dwell.beasts.length > 0) for (let i = 0; i < 4; i += 1) put(rnd.of(dwell.beasts), { x: a + rnd.span(-14, 14), z: b + rnd.span(-14, 14), turn: rnd.span(0, 360), size: rnd.span(0.75, 1) }); } }
    else if (c === 'c') { map.rect(kit.area(x * CELL, y * CELL, x * CELL + CELL, y * CELL + CELL), 'green', 0.9, 6); wild(x, y, look.open * 0.7); for (let i = 0; i < 3 && !look.snow && dwell.beasts.length > 0; i += 1) put(rnd.of(dwell.beasts), { x: x * CELL + rnd.span(10, 90), z: y * CELL + rnd.span(10, 90), turn: rnd.span(0, 360), size: 0.85 }); }
    // The upper storey of an oasis: date palms along the ditches, fodder and fruit under them.
    else if (c === 'f' && profile.climate === 'desert') { if (lot(x >> 1, y, m.seed + 8) < 0.45) for (let i = 0; i < 26 * thin; i += 1) tree(x * CELL + rnd.span(0, 100), y * CELL + 25 * rnd.of([0, 1, 2, 3]) + rnd.span(-2, 2), rnd.span(0.7, 1.05)); }
    else if (c === 'f' && rnd.odds(0.35 * thin * Math.min(1, look.open / 3))) tree(x * CELL + rnd.of([1, 99]), y * CELL + rnd.span(0, 100), 0.85);
    if (look.snow && 'hyr'.includes(c) && inside) map.rect(kit.area(x * CELL, y * CELL, x * CELL + CELL, y * CELL + CELL), 'trodden', 0.7, 25);
  }

  // Land kept for building is not idle: it is grazed and mown, scrub comes up on it, and paths go over it.
  const r4 = chance(m.seed + 101);
  for (const p of m.plots) {
    // Yards are paved, and stay so.
    if (L(p.x, p.y) === 'y') continue;
    const [x0, z0, w, d] = [p.x * CELL, p.y * CELL, p.w * CELL, p.d * CELL];
    const spot = (gap: number): P2 => [x0 + r4.span(gap, w - gap), z0 + r4.span(gap, d - gap)];
    for (let i = 0; i < (w * d) / 5200; i += 1) { const [x, z] = spot(4); map.disc(x + ox, z + oz, r4.span(9, 34), r4.odds(0.72) ? 'green' : 'trodden', r4.span(0.25, 1), r4.span(12, 40)); }
    // The ways of those who take the short cut.
    for (let i = 0; i < Math.max(1, (w * d) / 90000); i += 1) {
      const across = r4.odds(w / (w + d));
      const [a, b] = [r4.span(0.1, 0.9), r4.span(0.1, 0.9)];
      const bow = r4.span(-0.16, 0.16);
      const pts = Array.from({ length: 15 }, (_, n): [number, number] => { const t = n / 14; const v = a + (b - a) * t + bow * Math.sin(t * Math.PI) + 0.02 * Math.sin(t * 17 + a * 9); const c = Math.min(0.98, Math.max(0.02, v)); return across ? [x0 + w * t + ox, z0 + d * c + oz] : [x0 + w * c + ox, z0 + d * t + oz]; });
      map.path(pts, 5.5, 'trodden', 0.95);
      for (let n = 0; n < 2; n += 1) { const [q, r] = [pts[n * 5 + 2]!, pts[n * 5 + 4]!]; kit.walker(r4.of(['manWalks', 'womanWalks', 'womanBundle']), q[0] - ox, q[1] - oz, r[0] - ox, r[1] - oz); }
    }
    // Scrub in drifts, thick in one place and none in another.
    for (let i = 0; i < (w * d) / 210; i += 1) { const [x, z] = spot(3); if (noise(x / 74, z / 74, m.seed + 57) + 0.4 * noise(x / 27, z / 27, m.seed + 58) < 0.34 || byTrack(x, z, 20)) continue; if (r4.odds(0.16)) tree(x, z, r4.span(0.5, 0.95), 0, r4.of(look.trees)); else tree(x, z, r4.span(0.5, 1.25), 0, 'bush'); }
    if (look.snow) continue;
    // A shed with what is kept in it and beside it, and the beasts that graze round it.
    for (let i = 0; i < Math.max(1, (w * d) / 110000); i += 1) {
      const [x, z] = spot(30);
      if (byTrack(x, z, 40)) continue;
      const turn = r4.span(0, 360);
      put('works.openShed', { x, z, turn, size: [0.4, 0.42, 0.42] });
      map.disc(x + ox, z + oz, 15, 'trodden', 0.9, 14);
      for (let n = 0; n < 4; n += 1) { const a = r4.span(0, 6.28); put(r4.of(dwell.growth.heaps), { x: x + Math.cos(a) * 17, z: z + Math.sin(a) * 17, turn: r4.span(0, 360) }); }
      if (dwell.beasts.length > 0) for (let n = 0; n < 9; n += 1) put(r4.of(dwell.beasts), { x: x + r4.span(-48, 48), z: z + r4.span(-48, 48), turn: r4.span(0, 360), size: r4.span(0.75, 1) });
    }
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
  // Villages out in the country, and the town going on where it is a great one.
  kit.taken.length = 0;
  const r3 = chance(m.seed + 91);
  for (let y = -16; y < DEEP + 16; y += 4) for (let x = -16; x < WIDE + 16; x += 4) {
    if (x > -4 && y > -4 && x < WIDE + 1 && y < DEEP + 1) continue;
    const clear = [0, 1, 2].every((i) => [0, 1].every((k) => 'f.'.includes(wide.letter(x + i, y + k)) && !wide.hill(x + i, y + k) && wide.mark(x + i, y + k) !== 'j'));
    const [sx, sz, sw, sd] = [r3.span(-70, 70), r3.span(-60, 90), r3.span(170, 290), r3.span(120, 230)];
    const r = { x0: x * CELL + 150 + sx - sw / 2, z0: y * CELL + 100 + sz - sd / 2, x1: x * CELL + 150 + sx + sw / 2, z1: y * CELL + 100 + sz + sd / 2 };
    if (!clear || !r3.odds(cities ? 0.7 : 0.018 * profile.settlement.villages)) continue;
    const before = new Map([...kit.stands].map(([name, list]) => [name, list.length]));
    along(r, cities ? dwell.town : dwell.village, cities ? 8 : 6, 0.8, 1, r3);
    // It has the outline of a village and not of a field.
    for (const [name, list] of kit.stands) {
      const n = before.get(name) ?? 0;
      if (list.length === n) continue;
      const left = list.slice(n).filter((q) => { const [a, b] = [q.x - ox, q.z - oz]; return Math.hypot((a - (r.x0 + r.x1) / 2) / sw, (b - (r.z0 + r.z1) / 2) / sd) * 2 + 0.5 * ragged(a, b, 59) < 1.02; });
      list.length = n;
      list.push(...left);
    }
    for (let i = far.length - 1; i >= 0; i -= 1) { const p = far[i]!; if (p.x0 - ox < r.x1 && p.x1 - ox > r.x0 && p.z0 - oz < r.z1 && p.z1 - oz > r.z0) far.splice(i, 1); }
  }
  // Where the wind comes over open land, some wind turbines: near the edge of the ground and 450 metres from any home.
  const windy = { riverWorks: 4, islandChips: 5, coalHighveld: 3, grainSteppe: 5, hillHarbour: 3 }[profile.key as string] ?? 0;
  const homes = windy === 0 ? [] : [...kit.stands].filter(([name]) => name.startsWith('ho')).flatMap(([, list]) => list.map((q): P2 => [(q.x - ox) / CELL, (q.z - oz) / CELL]));
  const spots: { x: number; y: number; from: number }[] = [];
  for (let y = -9; y < DEEP + 9 && windy > 0; y += 1) for (let x = -9; x < WIDE + 9; x += 1) {
    if (wide.hill(x, y) || 'jqtmu'.includes(wide.mark(x, y) || '-') || m.plots.some((p) => x > p.x - 3 && y > p.y - 3 && x < p.x + p.w + 2 && y < p.y + p.d + 2)) continue;
    if (![-1, 0, 1].every((b) => [-1, 0, 1].every((a) => 'f.'.includes(wide.letter(x + a, y + b))))) continue;
    if (homes.some(([a, b]) => Math.hypot(a - x - 0.5, b - y - 0.5) < 4.5)) continue;
    spots.push({ x, y, from: Math.hypot(x - WIDE / 2, y - DEEP / 2) + lot(x, y, m.seed + 71) });
  }
  spots.sort((a, b) => a.from - b.from || a.y - b.y || a.x - b.x);
  const wind: { x: number; y: number }[] = [];
  // They stand together in the wind and not one in every corner.
  for (const s of spots) if (wind.length < windy && wind.every((w) => Math.hypot(w.x - s.x, w.y - s.y) > 3.4) && (wind.length === 0 || Math.hypot(wind[0]!.x - s.x, wind[0]!.y - s.y) < 14)) wind.push(s);
  wind.forEach((w, i) => {
    const [x, z] = [w.x * CELL + 50, w.y * CELL + 50];
    kit.piece('power.turbine', { x, z, turn: 34, own: lot(w.x, w.y, m.seed + 72), idle: i === 2 });
    map.disc(x + ox, z + oz, 16, 'trodden', 0.85, 10);
  });
  const layout: Layout = { stands: kit.stands, bodies: [yards, big, dykes, roads, rail, bridges], water: [], ponds: [], parcels: { near, far }, spans: kit.spans, puffs, map, towns: kit.towns };
  layout.ponds = ponds;
  ponds = [];
  if (wind.length > 0) for (const [name, list] of layout.stands) if (name.startsWith('tree')) layout.stands.set(name, list.filter((q) => wind.every((w) => Math.hypot(q.x - ox - w.x * CELL - 50, q.z - oz - w.y * CELL - 50) > 24)));
  // Nothing grows or stands in the roads.
  for (const [name, list] of layout.stands) {
    if (!name.startsWith('tree') && !name.startsWith('yard')) continue;
    layout.stands.set(name, list.filter((s) => !(nearRoad.get(`${Math.floor((s.x - ox) / CELL)},${Math.floor((s.z - oz) / CELL)}`) ?? []).some((r) => s.x - ox > r.x0 + 2 && s.x - ox < r.x1 - 2 && s.z - oz > r.z0 + 2 && s.z - oz < r.z1 - 2)));
  }
  // --- all of it is put where the squares are bent to, and set on the land ---
  const land = (x: number, z: number): number => relief.at(x - ox, z - oz);
  const move = (x: number, z: number): P2 => { const [a, b] = bent.to(x - ox, z - oz); return [a + ox, b + oz]; };
  /** A thing with parts goes as one: they are turned round the place where it stands. */
  const place = (x: number, z: number, about?: P2): readonly [x: number, z: number, turn: number] => {
    const [cx, cz] = about ?? [x, z];
    const t = bent.turn(cx - ox, cz - oz);
    const [px, pz] = move(cx, cz);
    if (!about) return [px, pz, t];
    const [c, s] = [Math.cos((t * Math.PI) / 180), Math.sin((t * Math.PI) / 180)];
    return [px + (x - cx) * c - (z - cz) * s, pz + (x - cx) * s + (z - cz) * c, t];
  };
  map.bend((x, z) => { const [a, b] = bent.from(x - ox, z - oz); return [a + ox, b + oz]; });
  for (const list of layout.stands.values()) for (const s of list) {
    if (s.held) continue;
    const { x, z, turn = 0, walk } = s;
    const [px, pz, t] = place(x, z, s.about);
    [s.x, s.z, s.turn] = [px, pz, turn + t];
    // It makes way for what is built where it now stands.
    if (s.cell !== undefined) { const [a, b] = s.about ? move(...s.about) : [px, pz]; s.cell = kit.cellOf(Math.min(W - 1, Math.max(0, a - ox)), Math.min(D - 1, Math.max(0, b - oz))); }
    if (!walk || walk[0] <= 0 || s.about) continue;
    // Its way is bent with the road it goes on.
    const a = (turn * Math.PI) / 180;
    const on = (v: number): P2 => move(x - Math.sin(a) * walk[0] * v, z + Math.cos(a) * walk[0] * v);
    const [e, p, q] = [on(1), on(0.25), on(0.75)];
    const way = Math.hypot(e[0] - px, e[1] - pz) || 1;
    const [ux, uz] = [(e[0] - px) / way, (e[1] - pz) / way];
    s.turn = (Math.atan2(-ux, uz) * 180) / Math.PI;
    // To the left hand of the way is x of the model.
    const aside = (o: P2): number => (o[0] - px) * uz - (o[1] - pz) * ux;
    const [m1, m2] = [aside(p), aside(q)];
    s.walk = [way, walk[1], walk[2], walk[3] === 0 ? bowOf((m1 + m2) / 1.5, (m1 - m2) / 1.95) : walk[3]];
  }
  for (const p of puffs) {
    const { x, z, way } = p;
    [p.x, p.z] = place(x, z, p.about);
    if (!way) continue;
    const e = move(x + Math.sin(way[0]) * way[1], z + Math.cos(way[0]) * way[1]);
    p.way = [Math.atan2(e[0] - p.x, e[1] - p.z), Math.hypot(e[0] - p.x, e[1] - p.z), way[2], way[3]];
  }
  // Dust would go straight where the road does not.
  layout.puffs = puffs.filter((p) => { if (!p.way) return true; const [t, l] = p.way; const [a, b] = bent.from(p.x - ox + Math.sin(t) * l * 0.5, p.z - oz + Math.cos(t) * l * 0.5); const [c, d] = bent.from(p.x - ox, p.z - oz); const [e, f] = bent.from(p.x - ox + Math.sin(t) * l, p.z - oz + Math.cos(t) * l); return Math.hypot(a - (c + e) / 2, b - (d + f) / 2) < 3; });
  for (const q of layout.ponds) [q.x, q.z] = move(q.x, q.z);
  if (layout.towns) layout.towns = layout.towns.map((t) => { const [x, z] = move(t.x, t.z); return { ...t, x, z }; });
  yards.lift(land);
  big.lift(land);
  for (const [name, list] of layout.stands) {
    const house = name.startsWith('house') || name.startsWith('home');
    for (const s of list) {
      if (s.held) continue;
      // A house on a slope is dug in on its upper side; whoever goes along a road goes on the road.
      const y = (s.walk?.[0] ?? 0) > 0 ? high.way(s.x - ox, s.z - oz) : house ? Math.min(land(s.x, s.z), land(s.x - 6, s.z - 6), land(s.x + 6, s.z - 6), land(s.x - 6, s.z + 6), land(s.x + 6, s.z + 6)) : land(s.x, s.z) - (name.startsWith('tree') ? 0.12 : 0);
      s.y = (s.y ?? 0) + y;
    }
  }
  // The wire between the poles, now that they stand where they stand.
  for (const row of poles) for (let i = 1; i < row.length; i += 1) { const [a, b] = [row[i - 1]!, row[i]!]; if (Math.hypot(b.x - a.x, b.z - a.z) < 90) kit.spans.push(...strung(POLE_HANGS, a, b, 0.02)); }
  for (const p of layout.puffs) p.y += p.way ? high.way(p.x - ox, p.z - oz) : land(p.x, p.z);
  for (const q of layout.ponds) q.y += Math.min(...[0, 1, 2, 3, 4, 5, 6, 7].map((k) => land(q.x + Math.cos((k * Math.PI) / 4) * q.rx * 0.9, q.z + Math.sin((k * Math.PI) / 4) * q.rz * 0.9)), land(q.x, q.z) + 1);
  layout.hills = { relief, ox, oz, bent, way: high.way, rail: high.rail, over: { x0: -300, z0: -300, x1: W + 300, z1: D + 300 }, rock: look.snow ? '#7d7a76' : profile.climate === 'desert' ? '#a98660' : profile.climate === 'highland' ? '#94705a' : look.lush > 0.5 ? '#6f6a58' : '#97805f', bare: look.lush > 0.5 && !look.snow ? 0.3 : 0.9, ...(look.snow ? { snow: { from: -20, to: -10, roofs: 0.85 } } : profile.key === 'andeanMine' && profile.climate !== 'monsoon' ? { snow: { from: 400, to: 520, roofs: 0 } } : {}) };
  return { layout, look, wide, high, reach, water, canal };
}
let ponds: Layout['ponds'] = [];

interface Site { yards: Solid; big: Solid; rnd: Chance; tree: (x: number, z: number, size: number) => void; each: (mark: string, most: number, then: (b: Box, r: Rect, n: number) => void, on?: string) => void; metres: (b: Box, gap?: number) => Rect; puffs: Layout['puffs'] }

/** The works of each kind: what is made there says what stands there. */
function works(m: MadeGround, kit: Kit, look: Look, dwell: Dwell, s: Site): void {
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
    /** Whole works of the campaign side by side along the yard, drawn in a little where the yard is short; how far along they reach. */
    const great = (name: PieceKey, most: number): number => {
      const p = pieceOf(name);
      const [long, short] = [Math.max(w, d), Math.min(w, d)];
      const k = Math.min(1, (short - 6) / p.d, (long - 6) / p.w);
      const many = Math.max(1, Math.min(most, Math.floor(long / (p.w * k + 6))));
      const step = (p.w * k + 6) / long;
      for (let i = 0; i < many; i += 1) { const [x, z] = at((i + 0.5) * step, 0.5); kit.piece(name, { x, z, y: 0.05, turn: wideWay ? 0 : 90, size: k, own: 0.5 }); }
      return many * step;
    };
    if (key === 'islandChips') {
      const end = great('heavy.fab', 1);
      // Beside it the ponds in which its water settles, its panels, and rows of trees against the wind.
      for (const [u, v] of [[0.28, 0.24], [0.28, 0.72], [0.72, 0.24]] as const) { const [x, z] = at(end + (1 - end) * u, v); ponds.push({ x: x + ox, z: z + oz, rx: 32, rz: 26, y: 0.12 }); }
      for (let i = 0; i < 26; i += 1) { const [x, z] = at(rnd.next(), rnd.of([0.02, 0.98])); s.tree(x, z, 0.7); }
      const [ax, az] = at(end + (1 - end) * 0.72, 0.72); put('works.office', { x: ax, z: az, y: 0.05 });
    } else if (key === 'coalHighveld') {
      great('power.coal', 2);
    } else if (key === 'siberianCompany' || key === 'riverWorks') {
      const end = great('heavy.steel', 2);
      for (let i = 0; i < 4; i += 1) { const u = end + ((1 - end) * (i + 0.5)) / 4; const [x, z] = at(u, 0.2); chimney(x, z, key === 'siberianCompany' ? 110 : 72, 4.4, 0.24); }
      const q = at(end + 0.01, 0.34); const e = at(1, 0.98); fill({ x0: Math.min(q[0], e[0]), z0: Math.min(q[1], e[1]), x1: Math.max(q[0], e[0]), z1: Math.max(q[1], e[1]) }, 'works.sawHall', 24, 40);
    } else if (key === 'andeanMine' || key === 'plateauMine') {
      for (let i = 0; i < 5; i += 1) hall(0.06 + i * 0.09, 0.1, 0.145 + i * 0.09, 0.58, 38 - i * 7, i % 2 ? '#8f9a98' : '#a07a5c');
      for (let i = 0; i < 4; i += 1) { const [x, z] = at(0.64 + (i % 2) * 0.2, 0.26 + Math.floor(i / 2) * 0.4); big.paint('#9a958a', 'concrete').lathe(x + ox, 0, z + oz, [[24, 0], [24, 3], [23, 3], [23, 2], [0, 1.6]], 30); big.paint('#5e6a66', 'enamel').beam([x - 23 + ox, 3.6, z + oz], [x + 23 + ox, 3.6, z + oz], 1.6, 0.8); }
      const [x, z] = at(0.2, 0.75); chimney(x, z, 60, 4);
    } else if (key === 'hillHarbour') {
      // Slipways under a crane and the long roof where fish is packed.
      hall(0.04, 0.08, 0.5, 0.46, 17, '#8d9896'); hall(0.54, 0.08, 0.96, 0.36, 9, '#c9bfa8', 'plaster');
      for (let i = 0; i < 3; i += 1) { const [x, z] = at(0.16 + i * 0.28, 0.8); put('port.crane', { x, z, turn: wideWay ? 0 : 90 }); }
      const [x, z] = at(0.74, 0.56); chimney(x, z, 26, 1.8, 0.12);
    } else if (key === 'atoll' || key === 'polar') {
      fill({ ...r, z1: r.z1 - 34 }, 'port.shed', 60, 26, 0.8);
      const roof = key === 'polar' ? '#8f9a98' : '#cfc7b4';
      for (let i = 0; i < 4; i += 1) { const [x, z] = at(0.14 + i * 0.13, 0.9); big.paint(roof, 'enamel').lathe(x + ox, 0, z + oz, [[7, 0], [7, 8], [0, 9.2]], 18); }
      const [x, z] = at(0.84, 0.88); put('works.office', { x, z, y: 0.05 });
    } else if (key === 'megacityEdge') {
      fill(r, 'port.shed', 60, 26, 0.9);
      for (let i = 0; i < 6; i += 1) { const [x, z] = at(0.08 + i * 0.17, 0.97); put('port.crane', { x, z, turn: wideWay ? 0 : 90 }); }
    } else if (key === 'riceDelta' || key === 'forestRiver') {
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
      if (!look.snow) for (let i = 0; i < 9; i += 1) { const [x, z] = [rnd.span(r.x0 + 8, r.x1 - 8), rnd.span(r.z0 + 8, r.z1 - 8)]; if (kit.free(x - 3, z - 3, x + 3, z + 3)) put(rnd.of(dwell.growth.heaps), { x, z, turn: rnd.span(0, 360), size: rnd.span(0.8, 1.3) }); }
      return;
    }
    pave(kit, yards, r.x0, r.z0, r.x1, r.z1, look.snow ? '#94938f' : '#a3917d');
    const heap = key === 'coalHighveld' ? '#2b2927' : key === 'andeanMine' || key === 'plateauMine' ? '#8d6f55' : key === 'siberianCompany' ? '#54463e' : null;
    for (let z = r.z0 + 20; z < r.z1 - 12; z += 30) for (let x = r.x0 + 22; x < r.x1 - 16; x += 38) {
      if (!kit.free(x - 18, z - 12, x + 18, z + 12) || rnd.odds(0.16)) continue;
      if (heap) { const h = rnd.span(5, 9); big.paint(heap, 'ballast').lathe(x + ox, 0, z + oz, [[h * 1.8, 0], [h * 0.9, h * 0.62], [0, h]], 12); continue; }
      put(key === 'forestRiver' ? 'yard.woodpile' : key === 'riverWorks' ? rnd.of(['works.steelBayA', 'works.steelBayB']) : key === 'megacityEdge' || key === 'islandChips' ? 'port.shed' : rnd.of(['mandi.stackBlack', 'mandi.stackBlue', 'mandi.stackOpen', 'mandi.heap']), { x, z, y: 0.05, turn: rnd.of([0, 180]), ...(key === 'megacityEdge' || key === 'islandChips' ? { size: [0.6, 0.55, 0.8] as const } : {}) });
    }
    // The yard is worked at night too, under masts.
    for (let z = r.z0 + 45; z < r.z1 - 20; z += 95) for (let x = r.x0 + 41; x < r.x1 - 20; x += 95) if (kit.free(x - 3, z - 3, x + 3, z + 3)) put('mandi.mast', { x, z, y: 0.05 });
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
  // The pit and the tip are the land itself; see high.ts. Here is only what works in them.
  each('q', 12, (_, r) => {
    const [w, d] = [r.x1 - r.x0 - 10, r.z1 - r.z0 - 10];
    const [cx, cz] = [(r.x0 + r.x1) / 2, (r.z0 + r.z1) / 2];
    ponds.push({ x: cx + ox - w * 0.06, z: cz + oz, rx: w * 0.11, rz: d * 0.09, y: 1.2 });
    for (let i = 0; i < 9; i += 1) { const a = rnd.span(0, 6.28); const k = rnd.span(0.2, 0.36); put('works.lorrySteel', { x: cx + Math.cos(a) * w * k, z: cz + Math.sin(a) * d * k, turn: (a * 180) / Math.PI + 90, size: 1.3, colour: '#c8952a' }); }
  }, '');
}
