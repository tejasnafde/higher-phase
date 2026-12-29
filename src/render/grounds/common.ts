// What more than one of the grounds is laid out with.
import type { GroundDef } from '../../shared/works';
import { chance } from '../chance';
import type { Kit, Layout } from '../lay';
import { sweep } from '../models/landmarks';
import type { TreeName } from '../models/trees';
import { blocksOf, type Rect } from '../place';
import { parcelsOf } from '../plain/parcels';
import type { ModelKey } from '../registry';
import { Solid } from '../solid';

/** What is planted between blocks: on lost corners, in the courts, along the rows. */
export interface Plants { corner: readonly TreeName[]; court: readonly TreeName[]; row: readonly TreeName[] }
const PLANTS: Plants = { corner: ['neem', 'pipal'], court: ['neem', 'shisham', 'neem', 'pipal', 'poplar', 'bush'], row: ['neem', 'shisham', 'poplar'] };
/**
 * Blocks of homes of one size. The land is cut into quarters of about a hundred metres by streets, and each quarter
 * is laid out in its own way: in rows, in rows the other way, round a court, or left green. In metres of the ground.
 */
export function blocks(kit: Kit, r: Rect, keys: readonly ModelKey[], w: number, d: number, street: number, court: number, paint: readonly string[], fill: number, seed: number, trees = 0.6, plants: Plants = PLANTS): void {
  const rnd = chance(seed);
  const side = Math.max(w * 2 + 14, 96);
  const nx = Math.max(1, Math.round((r.x1 - r.x0) / (side + street)));
  const nz = Math.max(1, Math.round((r.z1 - r.z0) / (side + street)));
  const [qw, qd] = [(r.x1 - r.x0) / nx - street, (r.z1 - r.z0) / nz - street];
  const stand = (x: number, z: number, turn: number, wash: string): void => {
    const [hw, hd] = turn % 180 === 0 ? [w / 2, d / 2] : [d / 2, w / 2];
    if (x - hw < r.x0 || x + hw > r.x1 || z - hd < r.z0 || z + hd > r.z1 || !kit.free(x - hw, z - hd, x + hw, z + hd) || !rnd.odds(fill)) { if (rnd.odds(0.5) && kit.free(x, z, x, z)) kit.tree(rnd.of(plants.corner), x, z, 0.8); return; }
    kit.put(rnd.of(keys), { x: x + rnd.span(-0.5, 0.5), z: z + rnd.span(-0.5, 0.5), turn: turn + rnd.span(-0.7, 0.7), size: [1, rnd.span(0.94, 1.07), 1], colour: rnd.odds(0.8) ? wash : rnd.of(paint), own: rnd.next() });
    kit.map.shade(x + kit.ox, z + kit.oz, hw * 2, hd * 2, 0.6);
  };
  for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) {
    const [x0, z0] = [r.x0 + street / 2 + i * (qw + street), r.z0 + street / 2 + k * (qd + street)];
    const [cx, cz] = [x0 + qw / 2, z0 + qd / 2];
    const wash = rnd.of(paint);
    const plan = rnd.next();
    const green = (n: number, a: number, b: number): void => {
      for (let t = 0; t < n; t += 1) kit.tree(rnd.of(plants.court), cx + rnd.span(-a, a), cz + rnd.span(-b, b), rnd.span(0.6, 1));
      for (let t = 0; t < n * 0.8; t += 1) { const [px, pz] = [cx + rnd.span(-a, a), cz + rnd.span(-b, b)]; if (rnd.odds(0.5)) kit.walker(rnd.of(['manWalks', 'womanWalks', 'womanWalks', 'womanBundle']), px, pz, cx + rnd.span(-a, a), cz + rnd.span(-b, b)); else kit.person(rnd.of(['sits', 'womanWorks', 'manWalks', 'sits']), px, pz, rnd.span(0, 360), { size: rnd.span(0.62, 1) }); }
      kit.map.rect(kit.area(cx - a, cz - b, cx + a, cz + b), 'green', 0.85, 6);
    };
    if (plan < 0.4) {
      const rows = Math.max(1, Math.floor((qd + court) / (d + court)));
      const cols = Math.max(1, Math.floor((qw + 4) / (w + 4)));
      for (let a = 0; a < rows; a += 1) for (let b = 0; b < cols; b += 1) stand(x0 + ((b + 0.5) * qw) / cols + (a % 2 === 0 ? 0 : rnd.span(-4, 4)), z0 + ((a + 0.5) * qd) / rows, a % 2 === 0 ? 180 : 0, wash);
      for (let t = 0; t < rows * cols * trees; t += 1) kit.tree(rnd.of(plants.row), x0 + rnd.next() * qw, z0 + (Math.floor(rnd.next() * rows) * qd) / rows, rnd.span(0.55, 0.85));
    } else if (plan < 0.66) {
      const rows = Math.max(1, Math.floor((qw + court) / (d + court)));
      const cols = Math.max(1, Math.floor((qd + 4) / (w + 4)));
      for (let a = 0; a < rows; a += 1) for (let b = 0; b < cols; b += 1) stand(x0 + ((a + 0.5) * qw) / rows, z0 + ((b + 0.5) * qd) / cols, a % 2 === 0 ? 90 : -90, wash);
      for (let t = 0; t < rows * cols * trees; t += 1) kit.tree(rnd.of(plants.row), x0 + (Math.floor(rnd.next() * rows) * qw) / rows, z0 + rnd.next() * qd, rnd.span(0.55, 0.85));
    } else if (plan < 0.93) {
      // Round a court: long sides first, then what fits between them.
      const cols = Math.max(1, Math.floor((qw + 4) / (w + 4)));
      for (let b = 0; b < cols; b += 1) for (const s of [0, 1]) stand(x0 + ((b + 0.5) * qw) / cols, s === 0 ? z0 + d / 2 : z0 + qd - d / 2, s === 0 ? 0 : 180, wash);
      const inner = qd - d * 2 - 8;
      const down = Math.floor((inner + 4) / (w + 4));
      for (let b = 0; b < down; b += 1) for (const s of [0, 1]) stand(s === 0 ? x0 + d / 2 : x0 + qw - d / 2, z0 + d + 4 + ((b + 0.5) * inner) / down, s === 0 ? -90 : 90, wash);
      green(9, qw / 2 - d - 6, qd / 2 - d - 6);
    } else green(20, qw / 2 - 4, qd / 2 - 4);
  }
  kit.map.rect(kit.area(r.x0, r.z0, r.x1, r.z1), 'trodden', 0.3, 10);
}

/** Paving over a rectangle, in slabs, a little over the land. */
export function pave(kit: Kit, g: Solid, x0: number, z0: number, x1: number, z1: number, colour = '#a3917d', surface: 'paving' | 'concrete' | 'asphalt' = 'concrete', y = 0.05): void {
  g.paint(colour, surface);
  for (let x = x0; x < x1 - 0.1; x += 50) for (let z = z0; z < z1 - 0.1; z += 50) { const [a, b] = [Math.min(x1, x + 50), Math.min(z1, z + 50)]; g.quad([x + kit.ox, y, b + kit.oz], [a + kit.ox, y, b + kit.oz], [a + kit.ox, y, z + kit.oz], [x + kit.ox, y, z + kit.oz], x, -b); }
}

/** A wall round a yard, with gaps for gates given as metres along each side. */
export function wall(kit: Kit, g: Solid, x0: number, z0: number, x1: number, z1: number, gates: { n?: readonly number[]; s?: readonly number[]; e?: readonly number[]; w?: readonly number[] } = {}, colour = '#9b6450'): void {
  const run = (a: number, b: number, holes: readonly number[], put: (p: number, q: number) => void): void => { let p = a; for (const h of [...holes].sort((m, n) => m - n)) { put(p, h - 5); p = h + 5; } put(p, b); };
  g.paint(colour, 'brick');
  for (const [z, holes] of [[z0, gates.n ?? []], [z1, gates.s ?? []]] as const) run(x0, x1, holes, (p, q) => { if (q > p) for (let t = p; t < q; t += 60) g.box(t + kit.ox, 0, z + kit.oz - 0.17, Math.min(q, t + 60) + kit.ox, 2.3, z + kit.oz + 0.17); });
  for (const [x, holes] of [[x0, gates.w ?? []], [x1, gates.e ?? []]] as const) run(z0, z1, holes, (p, q) => { if (q > p) for (let t = p; t < q; t += 60) g.box(x + kit.ox - 0.17, 0, t + kit.oz, x + kit.ox + 0.17, 2.3, Math.min(q, t + 60) + kit.oz); });
}

/** Trees, bushes, beasts and paths over open ground that nobody has built on. */
export function rough(kit: Kit, r: Rect, seed: number, thick = 1): void {
  const rnd = chance(seed);
  const many = ((r.x1 - r.x0) * (r.z1 - r.z0)) / 10000;
  const spot = (): [number, number] => [rnd.span(r.x0 + 5, r.x1 - 5), rnd.span(r.z0 + 5, r.z1 - 5)];
  kit.map.rect(kit.area(r.x0, r.z0, r.x1, r.z1), 'green', 0.55, 6);
  for (let i = 0; i < many * 4 * thick; i += 1) { const [x, z] = spot(); if (kit.free(x, z, x, z)) kit.tree(rnd.of(['kikar', 'neem', 'shisham', 'bush', 'bush', 'bush', 'kikar']), x, z, rnd.span(0.7, 1.1), kit.cellOf(x, z)); }
  for (let i = 0; i < many * 0.5; i += 1) { const [x, z] = spot(); kit.put(rnd.odds(0.6) ? 'yard.buffalo' : 'yard.buffaloRests', { x, z, turn: rnd.span(0, 360), size: rnd.span(0.8, 1), cell: kit.cellOf(x, z) }); }
  // Whoever lives near sows a strip here, keeps a garden, or sets out fruit trees; it is given up when something is built.
  for (let i = 0; i < many * 1.1; i += 1) {
    const [x, z] = spot();
    const kind = rnd.of(['yard.fodderStrip', 'yard.fodderStrip', 'yard.wheatStrip'] as const);
    const run = 2 + Math.floor(rnd.next() * 4);
    for (let k = 0; k < run; k += 1) { const pz = z + k * 11.5; if (x < r.x1 - 24 && x > r.x0 + 24 && pz < r.z1 - 8 && kit.free(x - 20, pz - 5, x + 20, pz + 5)) kit.put(kind, { x, z: pz, turn: rnd.span(-1, 1), size: [rnd.span(0.85, 1.05), rnd.span(0.7, 1.2), 1], cell: kit.cellOf(x, pz) }); }
  }
  for (let i = 0; i < many * 0.3; i += 1) { const [x, z] = spot(); for (let k = 0; k < 3; k += 1) { const px = x + k * 24; if (px < r.x1 - 14 && z < r.z1 - 12 && z > r.z0 + 12 && kit.free(px - 11, z - 8, px + 11, z + 8)) kit.put('yard.garden', { x: px, z, turn: rnd.span(-3, 3), cell: kit.cellOf(px, z) }); } }
  for (let i = 0; i < many * 0.12; i += 1) { const [x, z] = spot(); for (let a = 0; a < 8; a += 1) for (let b = 0; b < 5; b += 1) { const [px, pz] = [x + a * 6.4, z + b * 6.4]; if (px < r.x1 - 4 && pz < r.z1 - 4) kit.tree('bush', px, pz, 2, kit.cellOf(px, pz)); } }
  for (let i = 0; i < Math.max(1, many / 4); i += 1) {
    const [ax, az] = spot();
    const [bx, bz] = spot();
    const way: [number, number][] = [];
    for (let k = 0; k <= 12; k += 1) { const t = k / 12; way.push([ax + (bx - ax) * t + rnd.span(-3, 3) + kit.ox, az + (bz - az) * t + rnd.span(-3, 3) + kit.oz]); }
    kit.map.path(way, 2.2, 'trodden', 0.9, 0.6);
    if (rnd.odds(0.7)) kit.walker(rnd.of(['womanBundle', 'manWalks', 'womanWalks']), ax, az, bx, bz);
  }
}

/** The fields of a ground and of the country about it, with their trees and wells. */
export function farmland(kit: Kit, ground: GroundDef, country: readonly Rect[], seed: number, extra: readonly Rect[] = []): Layout['parcels'] {
  const parcels = parcelsOf([...blocksOf(ground, 'field'), ...extra.map((r) => kit.area(r.x0, r.z0, r.x1, r.z1))], country, seed);
  const rnd = chance(seed + 1);
  for (const p of [...parcels.near, ...parcels.far]) {
    const [x0, z0] = [p.x0 - kit.ox, p.z0 - kit.oz];
    const [w, d] = [p.x1 - p.x0, p.z1 - p.z0];
    const away = Math.max(0, -x0, x0 - kit.W, -z0, z0 - kit.D);
    const r = rnd.next();
    if (r < 0.05 && away < 1500) { kit.put('yard.tubeWell', { x: x0 + 4, z: z0 + 3, turn: rnd.of([0, 90, 180, 270]) }); for (let i = 0; i < 3; i += 1) kit.tree(rnd.of(['neem', 'shisham', 'kikar']), x0 + 4 + rnd.span(-9, 9), z0 + 3 + rnd.of([-7, 7])); }
    else if (r < 0.12 && away < 2200) for (let t = 3; t < (w > d ? w : d) - 2; t += 7) kit.tree(rnd.odds(0.7) ? 'eucalyptus' : 'shisham', w > d ? x0 + t : x0 - 0.6, w > d ? z0 - 0.6 : z0 + t, 0.9);
    else if (r < 0.34 && away < 3400) kit.tree(rnd.of(['kikar', 'neem', 'shisham']), x0 + rnd.next() * w, z0 - 0.6);
  }
  return parcels;
}

/** Villages out in the country: houses close together under their trees, a tank over every second one. */
export function villages(kit: Kit, spots: readonly (readonly [number, number])[], seed: number): void {
  const rnd = chance(seed);
  spots.forEach(([cx, cz], i) => {
    const [a, b] = [rnd.span(90, 170), rnd.span(60, 110)];
    kit.towns.push({ x: cx + kit.ox, z: cz + kit.oz, r: a * 0.8 });
    for (let k = 0; k < 44; k += 1) { const t = rnd.next() * 6.283; const r = Math.sqrt(rnd.next()); kit.put(rnd.of(['house.farmA', 'house.farmB', 'house.farmC', 'house.farmD', 'house.townA']), { x: cx + Math.cos(t) * r * a, z: cz + Math.sin(t) * r * b, turn: rnd.of([0, 90, 180, 270]) + rnd.span(-14, 14), colour: rnd.of(['#d9cdb4', '#c9b48c', '#cfa58a', '#9fb3a6', '#d8c9a4', '#c58f78']) }); }
    for (let k = 0; k < 40; k += 1) { const t = rnd.next() * 6.283; const r = 0.4 + rnd.next() * 0.9; kit.tree(rnd.of(['neem', 'shisham', 'kikar', 'neem']), cx + Math.cos(t) * r * a, cz + Math.sin(t) * r * b, 1.1); }
    if (i % 2 === 0) kit.put('mark.waterTank', { x: cx, z: cz });
  });
}

/** Trees on both sides of a road that runs along x or z. */
export function avenue(kit: Kit, way: 'x' | 'z', a: number, b: number, at: number, off: number, seed: number, step = 14, skip?: (t: number, side: number) => boolean): void {
  const rnd = chance(seed);
  for (let t = a; t < b; t += step) for (const s of [-1, 1]) {
    if (skip?.(t, s) || !rnd.odds(0.7)) continue;
    const [x, z] = way === 'x' ? [t + rnd.span(-3, 3), at + s * off] : [at + s * off, t + rnd.span(-3, 3)];
    kit.tree(rnd.of(['neem', 'shisham', 'neem', 'pipal', 'eucalyptus']), x, z, rnd.span(0.65, 0.95));
  }
}
/** Lorries, buses and people on a road that keeps to the left. */
export function traffic(kit: Kit, way: 'x' | 'z', a: number, b: number, at: number, keys: readonly ModelKey[], many: number, seed: number, half = 2.2): void {
  const rnd = chance(seed);
  for (let i = 0; i < many; i += 1) {
    const s = i % 2 === 0 ? 1 : -1;
    // Going out to the east on the north side, it comes back turned about on the same side; so each keeps to one side.
    const o = at - s * half;
    const [p, q] = s === 1 ? [a, b] : [b, a];
    if (way === 'x') kit.drive(rnd.of(keys), p, o, q, o, rnd.span(6, 9), (i + rnd.next() * 0.6) / many); else kit.drive(rnd.of(keys), at + s * half, p, at + s * half, q, rnd.span(6, 9), (i + rnd.next() * 0.6) / many);
  }
  for (let i = 0; i < Math.abs(b - a) / 45; i += 1) { const t = rnd.span(a, b - 60); const o = at + rnd.of([-1, 1]) * (half + rnd.span(4, 5.5)); const who = rnd.of(['manWalks', 'womanWalks', 'womanWalks', 'womanBundle'] as const); if (way === 'x') kit.walker(who, t, o, t + rnd.span(30, 60), o); else kit.walker(who, o, t, o, t + rnd.span(30, 60)); }
}
export { sweep };
