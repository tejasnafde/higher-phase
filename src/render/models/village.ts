// Houses of the Malwa: brick, flat roofed, built round a yard. Eight plans, two
// for each way of living here, from a labourer's two rooms to the town's three
// floors over a shop. Each fills its own lot, front to the lane in the south.
import { chance, type Chance } from '../chance';
import type { Model } from '../scatter';
import { Solid } from '../solid';

const BRICK = '#b07c62';
const OLD_BRICK = '#a0745d';
const SLAB = '#a59d90';
const ROOF = '#bfa88c';
const EARTH = '#8d7354';

interface House {
  seed: number;
  /** The lot, across and deep. */
  w: number;
  d: number;
  /** Floors at the back of the yard. */
  floors: number;
  kind: 'labourer' | 'farm' | 'town';
}

/** A door or window set back in a wall that faces +z at z. */
function opening(g: Solid, x: number, y: number, z: number, w: number, h: number, door: boolean, colour: string): void {
  g.paint('#d2c8b4', 'plaster').box(x - w / 2 - 0.12, y - (door ? 0 : 0.12), z, x + w / 2 + 0.12, y + h + 0.12, z + 0.06, 'dn');
  g.paint(colour, 'wood', { open: 0.75 }).quad([x - w / 2, y, z + 0.07], [x + w / 2, y, z + 0.07], [x + w / 2, y + h, z + 0.07], [x - w / 2, y + h, z + 0.07]);
  if (!door) {
    g.paint('#20211f', 'enamel', { open: 0.6 });
    for (const s of [-1, 1]) g.quad([x + s * w * 0.25 - w * 0.19, y + 0.12, z + 0.08], [x + s * w * 0.25 + w * 0.19, y + 0.12, z + 0.08], [x + s * w * 0.25 + w * 0.19, y + h - 0.12, z + 0.08], [x + s * w * 0.25 - w * 0.19, y + h - 0.12, z + 0.08]);
  }
  // The slab over it that keeps off sun and rain.
  g.paint(SLAB, 'concrete').box(x - w / 2 - 0.3, y + h + 0.2, z, x + w / 2 + 0.3, y + h + 0.29, z + 0.6, 'n');
}

/** A low wall round a flat roof. */
function parapet(g: Solid, x0: number, z0: number, x1: number, z1: number, y: number, h: number): void {
  const t = 0.22;
  g.box(x0, y, z0, x1, y + h, z0 + t).box(x0, y, z1 - t, x1, y + h, z1).box(x0, y, z0 + t, x0 + t, y + h, z1 - t, 'dns').box(x1 - t, y, z0 + t, x1, y + h, z1 - t, 'dns');
}

function tank(g: Solid, x: number, y: number, z: number, colour: string): void {
  g.paint(SLAB, 'concrete').block(x, y, z, 1.5, 0.35, 1.5);
  g.paint(colour, 'enamel').lathe(x, y + 0.35, z, [[0.58, 0], [0.6, 0.3], [0.57, 0.34], [0.6, 0.38], [0.6, 0.75], [0.57, 0.79], [0.58, 1.0], [0.24, 1.22], [0.24, 1.32], [0, 1.34]], 12);
}

/** A string bed. */
export function bed(g: Solid, x: number, y: number, z: number, turn: number): void {
  g.within(x, y, z, turn, (s) => {
    s.paint('#6b4a30', 'wood');
    for (const [a, b] of [[-0.45, -0.95], [0.45, -0.95], [-0.45, 0.95], [0.45, 0.95]] as const) s.block(a, 0, b, 0.08, 0.5, 0.08);
    s.paint('#c8b99a', 'jute').box(-0.48, 0.4, -0.98, 0.48, 0.47, 0.98, '');
  });
}

function buffalo(g: Solid, x: number, z: number, turn: number, lying: boolean): void {
  g.within(x, lying ? -0.55 : 0, z, turn, (s) => {
    s.paint('#26211f', 'plain');
    s.sheet(8, 8, (u, v) => {
      const a = v * Math.PI * 2;
      const e = Math.sqrt(Math.max(0, 1 - Math.abs(u * 2 - 1) ** 3));
      return [Math.cos(a) * 0.42 * e, 1.05 + Math.sin(a) * 0.45 * e, (0.5 - u) * 2.2];
    }, 2, 2);
    s.bar([0, 1.25, 0.95], [0, 1.15, 1.6], 0.22, 6, 0.13);
    if (!lying) for (const [a, b] of [[-0.24, 0.7], [0.24, 0.7], [-0.24, -0.75], [0.24, -0.75]] as const) s.bar([a, 0, b], [a, 0.9, b], 0.075, 5, 0.12);
    s.paint('#4b443d', 'plain');
    for (const k of [-1, 1]) { s.bar([k * 0.14, 1.36, 1.2], [k * 0.42, 1.34, 1.0], 0.05, 4, 0.04); s.bar([k * 0.42, 1.34, 1.0], [k * 0.3, 1.5, 0.75], 0.04, 4, 0.01); }
  });
}

/** Beasts of other countries, on the same bones: how long, how high at the back, how long the neck, and the coat. */
interface Beast { long: number; high: number; thick: number; neck: number; reach: number; coat: string; legs: string; patch?: string; horns?: string; hump?: boolean }
function beast(b: Beast): Model {
  const make = (n: number): Solid => {
    const g = new Solid();
    const y = b.high - b.thick / 2;
    g.paint(b.coat, 'plain').sheet(n, n, (u, v) => { const a = v * Math.PI * 2; const e = Math.sqrt(Math.max(0, 1 - Math.abs(u * 2 - 1) ** 3)); const up = b.hump ? Math.max(0, 1 - Math.abs(u - 0.5) * 5) * b.thick * 0.45 * Math.max(0, Math.sin(a)) : 0; return [Math.cos(a) * b.thick * 0.42 * e, y + (Math.sin(a) * b.thick * e) / 2 + up, (0.5 - u) * b.long]; }, b.long, 2);
    const z = b.long * 0.42;
    g.bar([0, y + b.thick * 0.15, z], [0, y + b.neck, z + b.reach], b.thick * 0.3, n > 5 ? 6 : 4, b.thick * 0.19).bar([0, y + b.neck, z + b.reach - 0.05], [0, y + b.neck - 0.12, z + b.reach + b.long * 0.15], b.thick * 0.21, n > 5 ? 6 : 4, b.thick * 0.1);
    if (b.patch) g.paint(b.patch, 'plain').bar([0, y + b.thick * 0.06, -b.long * 0.22], [0, y + b.thick * 0.06, b.long * 0.08], b.thick * 0.5, n > 5 ? 8 : 4, b.thick * 0.47);
    g.paint(b.legs, 'plain'); for (const s of [-1, 1]) for (const e of [-0.36, 0.34]) g.bar([s * b.thick * 0.24, 0, e * b.long], [s * b.thick * 0.24, y, e * b.long], b.thick * 0.07, n > 5 ? 4 : 3, b.thick * 0.13);
    if (b.horns && n > 5) { g.paint(b.horns, 'plain'); for (const s of [-1, 1]) g.bar([s * 0.08, y + b.neck + 0.1, z + b.reach], [s * 0.34, y + b.neck + 0.36, z + b.reach - 0.05], 0.035, 4, 0.01); }
    return g;
  };
  return { finish: 'solid', small: true, shade: 1, lods: [{ geometry: make(8).build(), until: 170 }, { geometry: make(4).build(), until: 900 }] };
}

function house(h: House): Model {
  const rnd: Chance = chance(h.seed);
  const g = new Solid().grounded(2.4);
  const far = new Solid().grounded(3);
  const [w, d] = [h.w, h.d];
  const [x0, x1, z0, z1] = [-w / 2, w / 2, -d / 2, d / 2];
  const wood = rnd.of(['#3f6b66', '#5b3a26', '#35506b', '#6a7f4d', '#7b2f27']);
  const low = h.kind === 'labourer';
  const town = h.kind === 'town';
  const storey = low ? 2.75 : 3.3;
  const back = town ? d * 0.8 : d * rnd.span(0.36, 0.44);
  const zb = z0 + back;
  const top = storey * h.floors;

  // The yard: beaten earth or brick, inside a wall as high as a man.
  if (!town) {
    g.paint(low ? EARTH : '#a8826c', low ? 'soil' : 'paving').quad([x0, 0.06, z1], [x1, 0.06, z1], [x1, 0.06, zb], [x0, 0.06, zb], 0, 0, [0.8, 0.8, 0.6, 0.6]);
    const wall = low ? 1.5 : 1.95;
    const gate = rnd.span(-0.2, 0.2) * w;
    const gw = low ? 1.3 : 2.9;
    g.paint(low ? OLD_BRICK : BRICK, 'brick');
    g.box(x0, 0, zb, x0 + 0.23, wall, z1, 'dn').box(x1 - 0.23, 0, zb, x1, wall, z1, 'dn');
    if (!low) g.paint('#ffffff', 'plaster', { tint: 1 });
    g.box(x0 + 0.23, 0, z1 - 0.23, gate - gw / 2, wall, z1).box(gate + gw / 2, 0, z1 - 0.23, x1 - 0.23, wall, z1);
    if (!low) {
      g.paint(SLAB, 'concrete').box(gate - gw / 2 - 0.4, 0, z1 - 0.42, gate - gw / 2, 2.75, z1 + 0.05).box(gate + gw / 2, 0, z1 - 0.42, gate + gw / 2 + 0.4, 2.75, z1 + 0.05);
      g.box(gate - gw / 2 - 0.55, 2.75, z1 - 0.55, gate + gw / 2 + 0.55, 2.95, z1 + 0.2, '');
      g.paint(wood, 'enamel').box(gate - gw / 2, 0.1, z1 - 0.2, gate, 2.3, z1 - 0.13, '');
      // One leaf of the gate stands open.
      g.within(gate + gw / 2, 0, z1 - 0.2, 65, (s) => s.box(-gw / 2, 0.1, 0, 0, 2.3, 0.06, ''));
    }
    far.paint(low ? OLD_BRICK : '#ae7d65', 'brick').box(x0, 0, zb, x1, wall, z1, 'dnu');
    far.paint(EARTH, 'soil').quad([x0, 0.4, z1], [x1, 0.4, z1], [x1, 0.4, zb], [x0, 0.4, zb], 0, 0, [0.6, 0.6, 0.5, 0.5]);
  }

  // The rooms. Sides and back are bare brick; the front is plastered and painted when there was money for it.
  // A family that had a good year plastered the flanks as well.
  const flank = !low && h.seed % 3 === 0 ? (['#c9bba0', 'plaster'] as const) : ([low ? OLD_BRICK : BRICK, 'brick'] as const);
  g.paint(flank[0], flank[1]).box(x0, 0, z0, x1, top, zb, 'sdu');
  g.paint(low ? '#b98a6a' : '#ffffff', 'plaster', { tint: low ? 0.55 : 1 }).quad([x0, 0, zb], [x1, 0, zb], [x1, top, zb], [x0, top, zb]);
  far.paint(flank[0], flank[1]).box(x0, 0, z0, x1, top + 0.8, zb, 'sdu');
  far.paint(low ? '#b98a6a' : '#ffffff', 'plaster', { tint: low ? 0.55 : 1 }).quad([x0, 0, zb], [x1, 0, zb], [x1, top + 0.8, zb], [x0, top + 0.8, zb]);
  g.paint(ROOF, 'terrace').quad([x0, top, zb], [x1, top, zb], [x1, top, z0], [x0, top, z0], 0, 0, [0.8, 0.8, 0.8, 0.8]);
  far.paint(ROOF, 'terrace').quad([x0, top + 0.5, zb], [x1, top + 0.5, zb], [x1, top + 0.5, z0], [x0, top + 0.5, z0], 0, 0, [0.8, 0.8, 0.8, 0.8]);
  g.paint(low ? OLD_BRICK : BRICK, 'brick');
  parapet(g, x0, z0, x1, zb, top, low ? 0.45 : 0.95);
  g.paint(SLAB, 'concrete');
  for (let f = 1; f <= h.floors; f += 1) g.box(x0 - 0.12, storey * f - 0.16, zb - 0.1, x1 + 0.12, storey * f, zb + (town || low ? 0.25 : 0.45), 'n');

  if (town) {
    // Shops below with their shutters, balconies above.
    const bays = Math.max(2, Math.round(w / 3.6));
    const bw = w / bays;
    for (let b = 0; b < bays; b += 1) {
      const cx = x0 + bw * (b + 0.5);
      const open = rnd.odds(0.65);
      g.paint(open ? '#2a2119' : wood, open ? 'plain' : 'sheet', { open: open ? 0.45 : 0.9 }).quad([cx - bw * 0.4, 0.25, zb + 0.03], [cx + bw * 0.4, 0.25, zb + 0.03], [cx + bw * 0.4, 2.5, zb + 0.03], [cx - bw * 0.4, 2.5, zb + 0.03]);
      if (rnd.odds(0.7)) {
        const cloth = rnd.of(['#a3121a', '#3f6b7a', '#c2b28c', '#6f7f4a', '#b8642c']);
        g.paint(cloth, 'tarp').quad([cx - bw * 0.45, 2.35, zb + 1.7], [cx + bw * 0.45, 2.35, zb + 1.7], [cx + bw * 0.45, 2.85, zb + 0.2], [cx - bw * 0.45, 2.85, zb + 0.2]);
        g.quad([cx + bw * 0.45, 2.33, zb + 1.7], [cx - bw * 0.45, 2.33, zb + 1.7], [cx - bw * 0.45, 2.83, zb + 0.2], [cx + bw * 0.45, 2.83, zb + 0.2]);
        far.paint(cloth, 'tarp').quad([cx - bw * 0.45, 2.35, zb + 1.7], [cx + bw * 0.45, 2.35, zb + 1.7], [cx + bw * 0.45, 2.85, zb + 0.2], [cx - bw * 0.45, 2.85, zb + 0.2]);
      }
      for (let f = 1; f < h.floors; f += 1) opening(g, cx, storey * f + 0.75, zb, 1.2, 1.4, false, wood);
      far.paint('#33291f', 'plain');
      for (let f = 0; f < h.floors; f += 1) far.quad([cx - 0.8, storey * f + 0.7, zb + 0.05], [cx + 0.8, storey * f + 0.7, zb + 0.05], [cx + 0.8, storey * f + 2.3, zb + 0.05], [cx - 0.8, storey * f + 2.3, zb + 0.05]);
    }
    if (h.floors > 1) {
      g.paint('#ffffff', 'plaster', { tint: 1 }).box(x0, storey, zb, x1, storey + 0.14, zb + 1.1, '');
      g.paint('#4a4a46', 'enamel').box(x0, storey + 0.95, zb + 1.03, x1, storey + 1.0, zb + 1.08, '');
      for (let x = x0 + 0.1; x < x1; x += 0.45) g.block(x, storey + 0.14, zb + 1.05, 0.03, 0.82, 0.03);
    }
  } else {
    // A verandah on posts, with doors in its shade.
    const deep = low ? 1.7 : 2.4;
    const posts = Math.max(2, Math.round(w / 3.2));
    g.paint(SLAB, 'concrete').box(x0 + 0.4, storey - 0.3, zb, x1 - 0.4, storey - 0.1, zb + deep, 'n');
    far.paint(SLAB, 'concrete').box(x0 + 0.4, storey - 0.3, zb, x1 - 0.4, storey - 0.05, zb + deep, 'n');
    g.box(x0 + 0.4, 0, zb, x1 - 0.4, 0.3, zb + deep, 'nd');
    for (let p = 0; p <= posts; p += 1) g.block(x0 + 0.6 + ((w - 1.2) * p) / posts, 0.3, zb + deep - 0.2, 0.28, storey - 0.6, 0.28, 'du');
    for (let p = 0; p < posts; p += 1) {
      const cx = x0 + 0.6 + ((w - 1.2) * (p + 0.5)) / posts;
      const door = p % 2 === 0;
      opening(g, cx, door ? 0.3 : 1.05, zb, door ? 1.05 : 1.2, door ? 1.95 : 1.15, door, wood);
      far.paint('#33291f', 'plain').quad([cx - 0.6, 0.4, zb + 0.05], [cx + 0.6, 0.4, zb + 0.05], [cx + 0.6, 2.2, zb + 0.05], [cx - 0.6, 2.2, zb + 0.05]);
      for (let f = 1; f < h.floors; f += 1) opening(g, cx, storey * f + 0.85, zb, 1.15, 1.3, false, wood);
    }
    // A shed for the animals along one side.
    const side = rnd.odds(0.5) ? 1 : -1;
    const sx0 = side > 0 ? x1 - 4.1 : x0 + 0.23;
    const sx1 = side > 0 ? x1 - 0.23 : x0 + 4.1;
    const sz0 = zb + deep + 0.8;
    const sz1 = Math.min(z1 - 1.2, sz0 + (low ? 3.4 : 5.5));
    if (sz1 - sz0 > 2.2) {
      g.paint('#6b4a30', 'wood');
      for (const px of [sx0 + 0.15, sx1 - 0.15]) for (const pz of [sz0 + 0.15, sz1 - 0.15]) g.bar([px, 0, pz], [px, 2.2, pz], 0.08, 5);
      const cover = low ? (['#a38a58', 'straw'] as const) : (['#8f8f8a', 'sheet'] as const);
      for (const s of [g, far]) {
        s.paint(cover[0], cover[1]);
        s.quad([sx0 - 0.3, 2.1, sz1 + 0.3], [sx1 + 0.3, 2.1, sz1 + 0.3], [sx1 + 0.3, 2.55, sz0 - 0.2], [sx0 - 0.3, 2.55, sz0 - 0.2]);
      }
      g.quad([sx1 + 0.3, 2.06, sz1 + 0.3], [sx0 - 0.3, 2.06, sz1 + 0.3], [sx0 - 0.3, 2.5, sz0 - 0.2], [sx1 + 0.3, 2.5, sz0 - 0.2]);
      buffalo(g, (sx0 + sx1) / 2 - 0.7, (sz0 + sz1) / 2, side * 80, false);
      if (!low) buffalo(g, (sx0 + sx1) / 2 + 0.5, (sz0 + sz1) / 2 + 1.5, side * 95, true);
      g.paint('#8c8275', 'concrete').block(side > 0 ? sx0 + 0.3 : sx1 - 0.3, 0, (sz0 + sz1) / 2, 0.6, 0.6, sz1 - sz0 - 0.8);
    }
    bed(g, -side * w * 0.24, 0.06, zb + deep + 2.1, 20 + rnd.next() * 50);
    if (!low) {
      // Straw heaped by the wall, and the hand pump on its slab.
      g.paint('#b89a5a', 'straw').lathe(-side * w * 0.3, 0, z1 - 2.4, [[1.35, 0], [1.4, 0.7], [0.9, 1.5], [0, 1.9]], 9);
      g.paint(SLAB, 'concrete').block(-side * 1.2, 0.06, zb + deep + 3.6, 1.5, 0.12, 1.5);
      g.paint('#3d5c50', 'enamel').post(-side * 1.2, 0.18, zb + deep + 3.6, 0.07, 1.0, 6).bar([-side * 1.2, 1.1, zb + deep + 3.6], [-side * 1.2 + 0.7, 0.85, zb + deep + 3.6], 0.025, 4);
    }
  }

  // The roof is a room as well: a stair head, a tank, washing on the line, someone's bed.
  const sx = rnd.odds(0.5) ? x0 + 1.7 : x1 - 1.7;
  if (!low) {
    g.paint(BRICK, 'brick').box(sx - 1.3, top, z0 + 0.3, sx + 1.3, top + 2.3, z0 + 3.4, 'du');
    g.paint(SLAB, 'concrete').box(sx - 1.6, top + 2.3, z0, sx + 1.6, top + 2.45, z0 + 3.9, '');
    far.paint(BRICK, 'brick').box(sx - 1.3, top, z0 + 0.3, sx + 1.3, top + 2.45, z0 + 3.4);
    tank(g, sx, top + 2.45, z0 + 1.6, rnd.odds(0.6) ? '#1d1f20' : '#d3d0c4');
    far.paint('#2a2b2b', 'enamel').post(sx, top + 2.45, z0 + 1.6, 0.62, 1.5, 6);
    const lz = z0 + back * 0.62;
    g.paint('#3a3a38', 'plain').bar([x0 + 1.2, top, lz], [x0 + 1.2, top + 1.9, lz], 0.03, 4).bar([x1 - 1.2, top, lz], [x1 - 1.2, top + 1.9, lz], 0.03, 4);
    for (let x = x0 + 1.6; x < x1 - 2.2; x += rnd.span(0.9, 1.5)) {
      if (rnd.odds(0.35)) continue;
      const cw = rnd.span(0.5, 0.95);
      const ch = rnd.span(0.7, 1.2);
      g.paint(rnd.of(['#e4ded0', '#a3121a', '#c88a3a', '#5d7f95', '#d9c9b0', '#7d8f58']), 'plain', { sway: 0.12 });
      g.quad([x, top + 1.82 - ch, lz], [x + cw, top + 1.82 - ch, lz], [x + cw, top + 1.82, lz], [x, top + 1.82, lz]);
      g.quad([x + cw, top + 1.82 - ch, lz - 0.02], [x, top + 1.82 - ch, lz - 0.02], [x, top + 1.82, lz - 0.02], [x + cw, top + 1.82, lz - 0.02]);
    }
    bed(g, sx > 0 ? x0 + 2.4 : x1 - 2.4, top, z0 + 1.9, 10);
  } else {
    g.paint('#7d5f41', 'wood').bar([x1 - 0.9, 0, zb + 1.9], [x1 - 0.9, storey + 0.7, zb + 0.1], 0.05, 4).bar([x1 - 1.4, 0, zb + 1.9], [x1 - 1.4, storey + 0.7, zb + 0.1], 0.05, 4);
    g.paint('#a48c58', 'straw').lathe(x0 + 1.8, top, z0 + 1.6, [[0.9, 0], [0.8, 0.5], [0, 0.95]], 7);
  }
  return { finish: 'solid', shade: 1, lods: [{ geometry: g.build(), until: 520 }, { geometry: far.build(), until: 9000 }] };
}

/** Plans by name; each says its lot. */
export const HOUSES = {
  labourerA: { seed: 101, w: 10, d: 12, floors: 1, kind: 'labourer' },
  labourerB: { seed: 102, w: 12, d: 11, floors: 1, kind: 'labourer' },
  farmA: { seed: 103, w: 16, d: 22, floors: 1, kind: 'farm' },
  farmB: { seed: 104, w: 18, d: 21, floors: 2, kind: 'farm' },
  farmC: { seed: 105, w: 14, d: 20, floors: 2, kind: 'farm' },
  farmD: { seed: 111, w: 20, d: 22, floors: 1, kind: 'farm' },
  townA: { seed: 106, w: 11, d: 15, floors: 2, kind: 'town' },
  townB: { seed: 107, w: 8, d: 15, floors: 3, kind: 'town' },
  townC: { seed: 108, w: 14, d: 15, floors: 2, kind: 'town' },
} as const satisfies Record<string, House>;
export type HouseName = keyof typeof HOUSES;
export const houseModel = (name: HouseName): Model => house(HOUSES[name]);

/** Colours people wash their fronts with. */
export const WASHES = ['#d9cdb4', '#c9b48c', '#cfa58a', '#9fb3a6', '#b7c0ae', '#d8c9a4', '#c58f78', '#a3b8bf', '#e0d8c6', '#c7a96f', '#b5796a', '#8fa79a'] as const;

/** Things that stand about a village. */
export const YARDS = {
  /** Dung cakes stacked to dry and roofed with straw, as every village here keeps them. */
  fuelStack: (): Model => {
    const g = new Solid().grounded(1.5);
    g.paint('#6e5a41', 'straw').lathe(0, 0, 0, [[1.25, 0], [1.45, 0.9], [1.3, 1.9], [0.7, 2.7], [0, 3.1]], 10);
    g.paint('#a38a58', 'straw').lathe(0, 1.9, 0, [[1.5, -0.1], [0.75, 0.95], [0, 1.45]], 10);
    return { finish: 'solid', lods: [{ geometry: g.build(), until: 2200 }] };
  },
  /** A rick of chopped straw under its coat of mud and thatch. */
  strawRick: (): Model => {
    const g = new Solid().grounded(1.2);
    g.paint('#c2a563', 'straw').lathe(0, 0, 0, [[2.5, 0], [2.9, 1.4], [2.7, 2.6], [1.5, 4.1], [0.3, 5.0], [0, 5.1]], 14);
    g.paint('#7a5c3a', 'jute');
    for (const y of [1.1, 2.1, 3.0]) g.lathe(0, y, 0, [[2.94 - (y > 2.5 ? 0.62 : 0), 0], [2.95 - (y > 2.5 ? 0.66 : 0), 0.08]], 14);
    return { finish: 'solid', lods: [{ geometry: g.build(), until: 3500 }] };
  },
  /** A strip of clover or maize, and one of wheat: forty metres by ten. */
  fodderStrip: (): Model => { const g = new Solid(); g.paint('#6f8049', 'fodder').grounded(0.5).box(-20, 0, -5, 20, 0.5, 5); return { finish: 'solid', small: true, lods: [{ geometry: g.build(), until: 5000 }] }; },
  wheatStrip: (): Model => { const g = new Solid(); g.paint('#cfa866', 'wheat').grounded(0.8).box(-20, 0, -5, 20, 0.8, 5); return { finish: 'solid', small: true, lods: [{ geometry: g.build(), until: 5000 }] }; },
  /** Kitchen garden: beds of vegetables behind a hedge of cut thorn. */
  garden: (): Model => {
    const beds = (nu: number, nv: number): Solid => {
      const g = new Solid();
      const rnd = chance(12);
      g.paint('#7c6145', 'furrow').box(-11, 0, -7, 11, 0.1, 7, 'd');
      for (let i = 0; i < 9; i += 1) {
        const z = -6 + i * 1.5;
        if (i === 4) continue;
        g.paint(rnd.of(['#5f7538', '#74824a', '#4f6a3a', '#8a8b4a']), 'fodder', { open: 0.85 });
        const h = rnd.span(0.25, 0.8);
        g.sheet(nu, nv, (u, v) => [-10.4 + u * 20.8, 0.08 + Math.sin(v * Math.PI) * h * (0.75 + 0.25 * Math.sin(u * 40 + i)), z + 0.5 - v], 21, 1.6);
      }
      g.paint('#7d6a4e', 'straw', { open: 0.8 });
      for (const s of [1, -1]) g.box(-11.4, 0, s * 7.3 - 0.25, 11.4, 0.85, s * 7.3 + 0.25).box(s * 11.4 - 0.25, 0, -7, s * 11.4 + 0.25, 0.85, s === 1 ? 4.5 : 7);
      return g;
    };
    return { finish: 'solid', shade: 1, lods: [{ geometry: beds(10, 3).build(), until: 350 }, { geometry: beds(1, 2).build(), until: 4000 }] };
  },
  /** Bricks fresh from the kiln, for somebody's next room. */
  brickStack: (): Model => {
    const g = new Solid().grounded(1);
    g.paint('#a86a50', 'brick').block(0, 0, 0, 4.2, 1.5, 1.4).block(3.6, 0, 0.4, 1.9, 0.8, 1.3).block(-0.4, 1.5, 0, 2.6, 0.35, 1.3);
    return { finish: 'solid', small: true, lods: [{ geometry: g.build(), until: 1500 }] };
  },
  bed: (): Model => { const g = new Solid(); bed(g, 0, 0, 0, 0); return { finish: 'solid', small: true, lods: [{ geometry: g.build(), until: 420 }] }; },
  buffalo: (): Model => { const g = new Solid(); buffalo(g, 0, 0, 0, false); return { finish: 'solid', small: true, lods: [{ geometry: g.build(), until: 900 }] }; },
  buffaloRests: (): Model => { const g = new Solid(); buffalo(g, 0, 0, 0, true); return { finish: 'solid', small: true, lods: [{ geometry: g.build(), until: 900 }] }; },
  cow: (): Model => beast({ long: 2.1, high: 1.4, thick: 0.75, neck: 0.24, reach: 0.3, coat: '#6b4030', legs: '#5a382b', horns: '#d8ccb0' }),
  cowPied: (): Model => beast({ long: 2.2, high: 1.45, thick: 0.8, neck: 0.22, reach: 0.3, coat: '#e4ddd0', legs: '#d8d0c2', patch: '#2b2725' }),
  zebu: (): Model => beast({ long: 2, high: 1.45, thick: 0.72, neck: 0.28, reach: 0.28, coat: '#d2c2a6', legs: '#b8a68a', horns: '#8c7f6a' }),
  sheep: (): Model => beast({ long: 1.15, high: 0.8, thick: 0.56, neck: 0.18, reach: 0.18, coat: '#d9d0ba', legs: '#4a4038' }),
  llama: (): Model => beast({ long: 1.35, high: 1.15, thick: 0.56, neck: 0.72, reach: 0.12, coat: '#b9936a', legs: '#a5835e' }),
  camel: (): Model => beast({ long: 2.3, high: 1.95, thick: 0.8, neck: 0.62, reach: 0.7, coat: '#b08a5a', legs: '#9c7a50', hump: true }),
  /** Split wood under a cover, as high as a man's chest: the winter behind every house of the north. */
  woodpile: (): Model => { const g = new Solid().grounded(0.8); g.paint('#a37d52', 'wood').box(-2.6, 0, -0.5, 2.6, 1.4, 0.5); g.paint('#5f5148', 'sheet').quad([-2.8, 1.45, 0.75], [2.8, 1.45, 0.75], [2.8, 1.75, -0.75], [-2.8, 1.75, -0.75]); return { finish: 'solid', small: true, lods: [{ geometry: g.build(), until: 1200 }] }; },
  /** A store on legs with a cone for a roof, for millet or maize. */
  granary: (): Model => { const g = new Solid(); g.paint('#5b4030', 'wood'); for (const s of [-0.6, 0.6]) for (const t of [-0.6, 0.6]) g.block(s, 0, t, 0.16, 0.7, 0.16, 'du'); g.paint('#b98a5e', 'plaster').lathe(0, 0.7, 0, [[0, 0], [0.9, 0.01], [1.15, 0.9], [0.95, 1.9]], 9).paint('#9c8450', 'straw').lathe(0, 2.4, 0, [[1.55, 0], [0, 1.3]], 9); return { finish: 'solid', small: true, lods: [{ geometry: g.build(), until: 1400 }] }; },
  /** The brick hut over a tube well, with its pipe and tank. */
  tubeWell: (): Model => {
    const g = new Solid().grounded(2);
    g.paint(BRICK, 'brick').box(-1.7, 0, -1.6, 1.7, 2.7, 1.6, 'du');
    g.paint(SLAB, 'concrete').box(-2, 2.7, -1.9, 2, 2.86, 1.9, '');
    g.paint('#3f6b66', 'wood').quad([-0.5, 0, 1.63], [0.5, 0, 1.63], [0.5, 1.95, 1.63], [-0.5, 1.95, 1.63]);
    g.paint('#8c8275', 'concrete').box(2.3, 0, -1.4, 5.1, 0.9, 1.2, 'du').box(2.55, 0.05, -1.15, 4.85, 0.9, 0.95, 'nsewd');
    g.paint('#3d5c66', 'enamel').box(2.5, 0.5, -1.2, 4.9, 0.72, 1.0, 'nsewd');
    g.paint('#5b6a6c', 'enamel').bar([1.7, 1.25, 0], [2.9, 1.25, 0], 0.11, 8).bar([2.9, 1.25, 0], [3.05, 0.95, 0], 0.11, 8);
    return { finish: 'solid', lods: [{ geometry: g.build(), until: 2600 }] };
  },
} as const;
export type YardName = keyof typeof YARDS;
