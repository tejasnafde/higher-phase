// Mumbai: the quay with its cranes, ships, sheds, the mills with their stacks,
// and the lanes. The homes in the lanes are small and close and well kept: a
// painted door, a drum of water, plants in tins, a blue sheet over the roof
// against the rain that comes in June. Fronts face south.
import { chance, type Chance } from '../chance';
import type { Model } from '../scatter';
import { Solid } from '../solid';

const CONCRETE = '#b0a99b';
const STONE = '#8c8071';
const SHEET = '#8f8c84';
const RED = '#a3121a';
const CREAM = '#e6dcc2';
const BLUE = '#2f6fa8';

const twice = (near: Solid, far: Solid, a: number, b: number, more: Partial<Model> = {}): Model => ({ finish: 'solid', shade: 1, lods: [{ geometry: near.build(), until: a }, { geometry: far.build(), until: b }], ...more });
const once = (g: Solid, until: number, more: Partial<Model> = {}): Model => ({ finish: 'solid', lods: [{ geometry: g.build(), until }], ...more });

/** A quarter of a lane: homes on both sides of an alley, twenty-four metres by eighteen, no two alike. */
function lanes(seed: number): Model {
  const g = new Solid().grounded(2);
  const far = new Solid().grounded(2);
  const wide = new Solid();
  const rnd = chance(seed);
  const row = (z0: number, z1: number, front: 1 | -1): void => {
    let x = -12;
    while (x < 11.5) {
      const w = Math.min(rnd.span(3.2, 5.2), 12 - x);
      const two = rnd.odds(0.55);
      const h = two ? rnd.span(4.9, 5.7) : rnd.span(2.7, 3.2);
      home(x, z0 + rnd.span(0, 0.5), x + w, z1 - rnd.span(0, 0.5), h, two, front);
      x += w + (rnd.odds(0.15) ? 0.9 : 0);
    }
  };
  const home = (x0: number, z0: number, x1: number, z1: number, h: number, two: boolean, front: 1 | -1): void => {
    const wall = rnd.of(['#c9bba0', '#7fa8a8', '#c98f7a', '#b7c0ae', '#d3b36a', '#9c6b52', '#a7b3c4', '#d8cdb8', '#8fa06f', '#bf7f8a']);
    const bare = rnd.odds(0.3);
    const cover = rnd.next();
    const rise = rnd.span(0.25, 0.6);
    for (const s of [g, far, wide]) {
      if (s === wide) { if (rnd.odds(0.5)) continue; }
      s.paint(bare ? '#a5735a' : wall, bare ? 'brick' : 'plaster').box(x0, 0, z0, x1, h, z1, s === wide ? 'dns' : 'ud');
      const [y0, y1] = front === 1 ? [h + rise, h + 0.05] : [h + 0.05, h + rise];
      if (cover < 0.42) s.paint(rnd.of([BLUE, BLUE, '#3b7cb0', '#2a5f94']), 'tarp'); else if (cover < 0.8) s.paint(rnd.of([SHEET, '#7d6a5c', '#93897a']), 'sheet'); else s.paint('#a59b8b', 'terrace');
      const over = s === wide ? 0 : 0.35;
      s.quad([x0 - 0.1, y1, z1 + over], [x1 + 0.1, y1, z1 + over], [x1 + 0.1, y0, z0 - over], [x0 - 0.1, y0, z0 - over]);
    }
    const zf = front === 1 ? z1 : z0;
    const cx = (x0 + x1) / 2;
    const door = rnd.of(['#2f5f6b', '#7b2f27', '#3f6b66', '#35506b', '#c2873a']);
    g.within(cx, 0, zf, front === 1 ? 0 : 180, (k) => {
      const half = (x1 - x0) / 2;
      const dx = rnd.of([-1, 1]) * (half - 0.8);
      k.paint(door, 'wood').quad([dx - 0.42, 0.15, 0.03], [dx + 0.42, 0.15, 0.03], [dx + 0.42, 2.05, 0.03], [dx - 0.42, 2.05, 0.03]);
      k.paint(CONCRETE, 'concrete').box(dx - 0.6, 0, 0, dx + 0.6, 0.15, 0.55, 'nd');
      k.paint('#22282a', 'enamel').quad([-dx * 0.55 - 0.4, 1.1, 0.03], [-dx * 0.55 + 0.4, 1.1, 0.03], [-dx * 0.55 + 0.4, 1.95, 0.03], [-dx * 0.55 - 0.4, 1.95, 0.03]);
      // A drum of water, plants in tins, a step to sit on.
      if (rnd.odds(0.6)) k.paint(rnd.of([BLUE, '#d8d2c4', '#26506e']), 'enamel').post(-dx * 0.95, 0, 0.4, 0.29, 0.85, 8);
      if (rnd.odds(0.5)) { k.paint('#a85a3a', 'plaster').post(-dx * 0.2, 0, 0.3, 0.14, 0.26, 6).paint('#5f7a3c', 'fodder').lathe(-dx * 0.2, 0.26, 0.3, [[0.1, 0], [0.3, 0.3], [0, 0.65]], 6); }
      if (rnd.odds(0.45)) k.paint(rnd.of([BLUE, '#8a8a72', '#c2b28c']), 'tarp').quad([-half, 2.2, 1.15], [half, 2.2, 1.15], [half, 2.55, 0.02], [-half, 2.55, 0.02]).quad([half, 2.18, 1.15], [-half, 2.18, 1.15], [-half, 2.53, 0.02], [half, 2.53, 0.02]);
      if (two) {
        k.paint('#22282a', 'enamel').quad([-0.5, 3.5, 0.03], [0.5, 3.5, 0.03], [0.5, 4.5, 0.03], [-0.5, 4.5, 0.03]);
        k.paint('#5a5a55', 'enamel').beam([dx * -0.9, 0, 0.75], [dx * -0.3, 2.9, 0.2], 0.55, 0.06);
        for (let q = 0; q < 3; q += 1) if (rnd.odds(0.7)) { const px = -half + 0.5 + q * 1.1; k.paint(rnd.of(['#e4ded0', RED, '#c88a3a', '#5d7f95', '#d9c9b0', '#7d8f58']), 'plain', { sway: 0.08 }).quad([px, 2.7, 0.35], [px + 0.8, 2.7, 0.35], [px + 0.8, 3.4, 0.35], [px, 3.4, 0.35]); }
      }
    });
    if (rnd.odds(0.3)) g.paint('#1d1f20', 'enamel').post(x0 + 1, h + rise * 0.5, (z0 + z1) / 2, 0.5, 1.1, 8);
    // Stones and tyres hold a sheet down.
    if (cover < 0.8 && rnd.odds(0.5)) g.paint('#2a2725', 'plain').lathe(cx, h + rise * 0.6, (z0 + z1) / 2, [[0.4, 0], [0.45, 0.12], [0.4, 0.22], [0.2, 0.22]], 8);
  };
  for (const s of [g, far, wide]) s.paint('#8b8174', 'paving').quad([-12, 0.05, 9], [12, 0.05, 9], [12, 0.05, -9], [-12, 0.05, -9]);
  row(-9, -4.9, -1);
  row(-4.7, -1.1, 1);
  row(1.1, 4.7, -1);
  row(4.9, 9, 1);
  g.paint('#3f3a34', 'concrete').quad([-12, 0.065, 0.12], [12, 0.065, 0.12], [12, 0.065, -0.12], [-12, 0.065, -0.12]);
  const mass = new Solid();
  for (const s of [-1, 1]) mass.box(-12, 0, s * 5.4 - 3, 0, 4.9, s * 5.4 + 3).box(0, 0, s * 5.4 - 3, 12, 3.6, s * 5.4 + 3);
  return { finish: 'solid', shade: 1, hides: 1, mass: mass.build(), lods: [{ geometry: g.build(), until: 330 }, { geometry: far.build(), until: 1100 }, { geometry: wide.build(), until: 14000 }] };
}

/** Old blocks of rooms along galleries: four floors, thirty metres by twelve. */
function chawl(seed: number): Model {
  const g = new Solid().grounded(2);
  const far = new Solid().grounded(2);
  const rnd: Chance = chance(seed);
  const [w, h] = [15, 13.6];
  for (const s of [g, far]) {
    s.paint('#ffffff', 'windows', { tint: 1 }).box(-w, 0, -6, w, h, 4.4, 'uds');
    s.paint('#6d6257', 'plaster', { open: 0.55 }).quad([-w, 0, 4.4], [w, 0, 4.4], [w, h, 4.4], [-w, h, 4.4]);
    s.paint('#9b5b40', 'terrace').quad([-w - 0.6, h - 0.2, 6.9], [w + 0.6, h - 0.2, 6.9], [w + 0.6, h + 2.6, 0], [-w - 0.6, h + 2.6, 0]).quad([w + 0.6, h - 0.2, -6.7], [-w - 0.6, h - 0.2, -6.7], [-w - 0.6, h + 2.6, 0], [w + 0.6, h + 2.6, 0]);
    s.paint('#ffffff', 'plaster', { tint: 1 });
    s.within(w, 0, 0, -90, (k) => k.tri([-6, h, 0], [6, h, 0], [0, h + 2.5, 0])).within(-w, 0, 0, 90, (k) => k.tri([-6, h, 0], [6, h, 0], [0, h + 2.5, 0]));
    s.paint('#7a5a44', 'wood');
    for (let f = 1; f < 4; f += 1) s.box(-w, f * 3.4 - 0.2, 4.4, w, f * 3.4 + 0.8, 6.2, 'n');
  }
  g.paint('#6b4a35', 'wood');
  for (let x = -w; x <= w + 0.1; x += 3) g.block(x, 0, 6.1, 0.2, h, 0.2, 'ud');
  for (let f = 0; f < 4; f += 1) for (let x = -w + 1.5; x < w; x += 3) {
    g.paint(rnd.of(['#3f6b66', '#2f5f6b', '#7b2f27']), 'wood').quad([x - 0.5, f * 3.4 + 0.1, 4.44], [x + 0.5, f * 3.4 + 0.1, 4.44], [x + 0.5, f * 3.4 + 2.2, 4.44], [x - 0.5, f * 3.4 + 2.2, 4.44]);
    if (f > 0 && rnd.odds(0.55)) g.paint(rnd.of(['#e4ded0', RED, '#c88a3a', '#5d7f95', '#d9c9b0', '#7d8f58']), 'plain', { sway: 0.08 }).quad([x - 0.6, f * 3.4 + 0.1, 6.26], [x + 0.7, f * 3.4 + 0.1, 6.26], [x + 0.7, f * 3.4 + 1.3, 6.26], [x - 0.6, f * 3.4 + 1.3, 6.26]);
  }
  // Shops open to the street.
  for (let x = -w + 1.5; x < w; x += 3) g.paint(rnd.of([RED, '#c2b28c', '#3f6b7a', '#8a8a72']), 'tarp').quad([x - 1.4, 2.4, 7.6], [x + 1.4, 2.4, 7.6], [x + 1.4, 2.9, 6.2], [x - 1.4, 2.9, 6.2]);
  return twice(g, far, 420, 14000, { hides: 1 });
}

export const PORT = {
  lanesA: (): Model => lanes(301),
  lanesB: (): Model => lanes(302),
  lanesC: (): Model => lanes(303),
  chawlA: (): Model => chawl(311),
  chawlB: (): Model => chawl(312),
  /** Seven floors of flats with their tanks: twenty metres by fourteen. */
  tower: (): Model => {
    const g = new Solid().grounded(2);
    const far = new Solid().grounded(2);
    for (const s of [g, far]) {
      s.paint('#ffffff', 'windows', { tint: 1 }).box(-10, 0, -5, 10, 22.4, 7, 'ud').box(-4, 0, -8, 4, 22.4, -5, 'uds');
      s.paint('#a59b8b', 'terrace').quad([-10, 22.4, 7], [10, 22.4, 7], [10, 22.4, -5], [-10, 22.4, -5]);
      s.paint('#ffffff', 'plaster', { tint: 0.7 }).box(-4, 22.4, -8, 4, 25.6, -2);
    }
    g.paint(CONCRETE, 'concrete');
    for (let f = 1; f < 7; f += 1) for (const x of [-6.4, 6.4]) g.box(x - 2.2, f * 3.2 - 0.1, 7, x + 2.2, f * 3.2 + 0.9, 8.1, 'n');
    g.paint('#1d1f20', 'enamel');
    for (const x of [-7, -5, 6, 8]) g.post(x, 22.4, 2, 0.7, 1.5, 9);
    return twice(g, far, 420, 14000, { hides: 1 });
  },
  /** A mill: four floors of windows, a stair tower with a tank on it. Sixty metres by twenty-four. */
  mill: (): Model => {
    const g = new Solid().grounded(3);
    const far = new Solid().grounded(3);
    for (const s of [g, far]) {
      s.paint('#b08c6a', 'windows').box(-30, 0, -12, 30, 19.2, 12, 'ud');
      s.paint('#8d8478', 'sheet');
      for (const z of [-6, 6]) s.quad([-30, 19.2, z + 6], [30, 19.2, z + 6], [30, 22.2, z], [-30, 22.2, z]).quad([30, 19.2, z - 6], [-30, 19.2, z - 6], [-30, 22.2, z], [30, 22.2, z]);
      s.paint('#b08c6a', 'plaster');
      for (const x of [30, -30]) s.within(x, 0, 0, x > 0 ? -90 : 90, (k) => { for (const z of [-6, 6]) k.tri([z - 6, 19.2, 0], [z + 6, 19.2, 0], [z, 22.2, 0]); });
      s.paint(STONE, 'brick').box(-34, 0, -5, -28, 25, 5, 'd').box(-34.4, 25, -5.4, -27.6, 26, 5.4, '');
      s.paint(CREAM, 'plaster').box(-30.1, 18.4, -12.12, 30.1, 19.3, 12.12, 'ud');
    }
    g.paint(CREAM, 'plaster');
    for (const y of [4.7, 9.5, 14.3]) g.box(-30.1, y, -12.15, 30.1, y + 0.3, 12.15, 'ud');
    for (let x = -30; x <= 30; x += 6.4) g.block(x, 0, 12.1, 0.8, 18.4, 0.4, 'nud');
    for (let i = 0; i < 6; i += 1) g.paint('#22282a', 'panes').within(-34.03, 0, 0, 90, (k) => k.quad([-1.2, 2 + i * 3.8, 0], [1.2, 2 + i * 3.8, 0], [1.2, 4.6 + i * 3.8, 0], [-1.2, 4.6 + i * 3.8, 0]));
    return twice(g, far, 800, 14000, { hides: 1 });
  },
  /** The stack of a mill, sixty metres, eight-sided at its foot. */
  stack: (): Model => {
    const g = new Solid().grounded(5);
    g.paint('#96604a', 'brick').lathe(0, 0, 0, [[4.2, 0], [4.2, 8], [3.4, 8.6]], 8).lathe(0, 8.6, 0, [[3.2, 0], [1.9, 46], [2.5, 47], [2.6, 49], [2.0, 50.4], [1.6, 50.4], [1.5, 48]], 18);
    g.paint(CREAM, 'plaster').lathe(0, 44, 0, [[2.22, 0], [2.1, 4.2]], 18);
    return once(g, 14000);
  },
  /** A crane on the quay: a portal that trains pass under, its jib out over the water to the east (+x). */
  crane: (): Model => {
    const g = new Solid();
    const far = new Solid();
    for (const s of [g, far]) {
      s.paint('#c2a23a', 'enamel');
      for (const x of [-4.6, 4.6]) for (const z of [-4.2, 4.2]) s.beam([x, 1, z], [x * 0.5, 13, z * 0.55], 0.75, 0.75);
      for (const z of [-4.2, 4.2]) s.beam([-4.8, 1.2, z], [4.8, 1.2, z], 0.7, 0.9);
      s.box(-3.4, 13, -3.2, 3.4, 14, 3.2, '');
      s.paint(CREAM, 'enamel').box(-5.6, 14, -2.6, 2.6, 18.2, 2.6, '');
      s.paint('#27343a', 'enamel').box(1.6, 15.4, -1.4, 3.6, 17.4, 1.4, '');
      s.paint('#c2a23a', 'enamel');
      for (const z of [-1.5, 1.5]) s.beam([2.2, 14.6, z], [24, 33, z * 0.3], 0.35, 0.5);
      s.beam([-3, 18, 0], [-1.4, 27, 0], 0.7, 0.7).beam([-1.4, 27, 0], [11, 23.4, 0], 0.28, 0.28).beam([-1.4, 27, 0], [-7.6, 21, 0], 0.35, 0.35);
      s.paint('#4a4743', 'concrete').box(-9, 18.6, -1.6, -6, 21.2, 1.6, '');
    }
    g.paint('#c2a23a', 'enamel');
    for (let i = 0; i < 9; i += 1) { const t = i / 9; const u = (i + 1) / 9; g.beam([2.2 + 21.8 * t, 14.6 + 18.4 * t, -1.5 + 1.05 * t], [2.2 + 21.8 * u, 14.6 + 18.4 * u, 1.5 - 1.05 * u], 0.12, 0.12); }
    g.paint('#22211f', 'plain').bar([24, 33, 0], [24, 12, 0], 0.05, 4).bar([-1.4, 27, 0], [24, 33, 0], 0.045, 4);
    g.paint('#3a3633', 'enamel').block(24, 10.2, 0, 1.8, 1.8, 1.4, '');
    return twice(g, far, 900, 14000);
  },
  /** A ship of the grain and steel trade, a hundred and fifty metres, her bow to +z. The water line is y = 0. */
  ship: (): Model => {
    const g = new Solid();
    const far = new Solid();
    const half = 75;
    const beam = (v: number): number => 11.4 * Math.min(1, ((1 - v) * 6.5) ** 0.55) * Math.min(1, 0.72 + v * 4);
    for (const [s, n] of [[g, 26], [far, 12]] as const) {
      const side = (y0: number, y1: number, colour: string, k0: number, k1: number): void => {
        s.paint(colour, 'enamel');
        for (const d of [1, -1]) s.sheet(n, 1, (u, v) => { const q = d === 1 ? 1 - u : u; const b = beam(q) * (k0 + (k1 - k0) * v); return [d * b, y0 + (y1 - y0) * v + (v > 0.5 ? Math.max(0, q - 0.86) * 14 : 0), -half + q * half * 2 + (v > 0.5 ? Math.max(0, q - 0.93) * 50 : 0)]; }, half * 2, y1 - y0);
      };
      side(-1, 1.6, '#6e2620', 0.92, 0.97);
      side(1.6, 8.4, '#23292d', 0.97, 1);
      s.paint('#7d4a3c', 'enamel').sheet(n, 1, (u, v) => { const b = beam(u); return [(v - 0.5) * 2 * b, 8.3 + Math.max(0, u - 0.86) * 14, -half + u * half * 2]; }, half * 2, 22);
      s.paint(CREAM, 'enamel').box(-10, 8.2, -68, 10, 11.4, -52, 'd').box(-8.6, 11.4, -66, 8.6, 20, -54, 'd').box(-11.2, 20, -60, 11.2, 22.6, -54.5, '');
      s.paint('#27343a', 'enamel').box(-11.25, 20.9, -60.05, 11.25, 22.1, -54.45, 'ud');
      s.paint(RED, 'enamel').box(-2.4, 20, -66, 2.4, 27, -61.5, 'd').paint(CREAM, 'enamel').box(-2.45, 23.4, -66.05, 2.45, 24.9, -61.45, 'ud');
      for (let i = 0; i < 5; i += 1) {
        const z = -40 + i * 21;
        s.paint('#565d60', 'enamel').box(-7, 8.3, z - 7, 7, 10.2, z + 7, 'd');
        if (i === 2 || i === 3) s.paint('#2a2320', 'grain', { open: 0.4 }).quad([-6.3, 10.25, z + 6.3], [6.3, 10.25, z + 6.3], [6.3, 10.25, z - 6.3], [-6.3, 10.25, z - 6.3]);
      }
    }
    g.paint('#c2a23a', 'enamel');
    for (let i = 0; i < 4; i += 1) { const z = -29.5 + i * 21; g.post(0, 8.3, z, 0.7, 12, 8, 0.5).bar([0, 18.5, z], [6.5, 21.5, z + 14], 0.3, 6, 0.18); }
    g.paint('#5a5a55', 'enamel').bar([0, 22.6, -57], [0, 33, -57], 0.22, 6, 0.1).bar([-3, 28, -57], [3, 28, -57], 0.09, 5);
    return twice(g, far, 900, 16000);
  },
  /** A transit shed on the quay: thirty metres along z by twenty-two, doors on both long sides. */
  shed: (): Model => {
    const g = new Solid().grounded(3);
    const far = new Solid().grounded(3);
    for (const s of [g, far]) {
      s.paint('#a9977c', 'plaster').box(-11, 0, -15, 11, 7.4, 15, 'ud');
      s.paint('#7f8a86', 'sheet').sheet(8, 1, (u, v) => { const a = Math.PI * (0.18 + u * 0.64); return [-Math.cos(a) * 13.4, 2.6 + Math.sin(a) * 9.2, 15.2 - v * 30.4]; }, 27, 30);
      s.paint('#a9977c', 'plaster');
      for (const z of [15, -15]) s.within(0, 0, z, z > 0 ? 0 : 180, (k) => { for (let i = 0; i < 6; i += 1) { const a0 = Math.PI * (0.18 + (i / 6) * 0.64); const a1 = Math.PI * (0.18 + ((i + 1) / 6) * 0.64); k.quad([-Math.cos(a0) * 13.2, 7.3, 0], [-Math.cos(a1) * 13.2, 7.3, 0], [-Math.cos(a1) * 13.2, 2.5 + Math.sin(a1) * 9.2, 0], [-Math.cos(a0) * 13.2, 2.5 + Math.sin(a0) * 9.2, 0]); } });
      for (const x of [11.04, -11.04]) s.within(x, 0, 0, x > 0 ? -90 : 90, (k) => { k.paint('#3f6b66', 'sheet'); for (const c of [-9.5, 0, 9.5]) k.quad([c - 2.6, 0.1, 0], [c + 2.6, 0.1, 0], [c + 2.6, 5, 0], [c - 2.6, 5, 0]); });
    }
    return twice(g, far, 700, 14000);
  },
  /** An open boat of the fishing people, painted, with its mast. */
  boat: (): Model => {
    const g = new Solid();
    const hull = (u: number): number => 1.5 * Math.min(1, ((1 - u) * 3.2) ** 0.7) * Math.min(1, 0.55 + u * 3);
    g.paint('#ffffff', 'enamel', { tint: 1 });
    for (const d of [1, -1]) g.sheet(10, 2, (u, v) => { const q = d === 1 ? 1 - u : u; return [d * hull(q) * (0.5 + v * 0.5), -0.3 + v * 1.4 + q ** 4 * 0.9 * v, -5 + q * 10]; }, 10, 1.6);
    g.paint('#6b4a30', 'wood').sheet(10, 1, (u, v) => [(v - 0.5) * 1.9 * hull(u), 0.55, -5 + u * 10], 10, 3, () => 0.6);
    g.paint('#7d5f41', 'wood').bar([0, 0.5, 0.8], [0, 6.4, 0.5], 0.09, 6).bar([-0.2, 5.8, -3], [0.1, 5.0, 3.4], 0.06, 5);
    g.paint('#cfc2a4', 'jute').bar([-0.2, 5.6, -2.8], [0.1, 4.8, 3.2], 0.2, 6);
    return once(g, 2600, { small: true });
  },
} as const;
export type PortName = keyof typeof PORT;
