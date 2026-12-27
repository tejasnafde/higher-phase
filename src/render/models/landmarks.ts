// Things there is one of, or few: water towers, the gate, the station, the
// gurdwara, pylons, the lock gates of the canal. And the lines that run through
// the land: rail, canal and road, drawn as long bodies with one cross-section.
import { BufferAttribute, BufferGeometry } from 'three';
import { chance } from '../chance';
import type { Model } from '../scatter';
import { Solid, type P3 } from '../solid';
import { SIGN, STATIONS, type StationName } from './signs';
import type { Surface } from '../surfaces';

const CONCRETE = '#b3aa9a';
const one = (g: Solid, until: number, more: Partial<Model> = {}): Model => ({ finish: 'solid', lods: [{ geometry: g.build(), until }], ...more });

function board(name: StationName | 'station'): Model {
  const g = new Solid();
  const [l, t, r, b] = SIGN[name];
  g.paint('#ffffff', 'plain').picture([-2.6, 1.3, 0.08], [2.6, 1.3, 0.08], [2.6, 3.0, 0.08], [-2.6, 3.0, 0.08], l, t, r, b);
  g.picture([2.6, 1.3, -0.08], [-2.6, 1.3, -0.08], [-2.6, 3.0, -0.08], [2.6, 3.0, -0.08], l, t, r, b);
  return one(g, 2200, { finish: 'sign' });
}

export const LANDMARKS = {
  /** The village tank: a round drum on eight legs, with rings between them. */
  waterTank: (): Model => {
    const g = new Solid().grounded(3);
    g.paint(CONCRETE, 'concrete');
    for (let i = 0; i < 8; i += 1) { const a = (i / 8) * Math.PI * 2; g.bar([Math.cos(a) * 4.5, 0, Math.sin(a) * 4.5], [Math.cos(a) * 3.9, 17, Math.sin(a) * 3.9], 0.28, 8, 0.25); }
    for (const y of [4.4, 8.8, 13.2]) {
      const r = 4.5 - (y / 17) * 0.6;
      for (let i = 0; i < 8; i += 1) { const a = (i / 8) * Math.PI * 2; const b = ((i + 1) / 8) * Math.PI * 2; g.beam([Math.cos(a) * r, y, Math.sin(a) * r], [Math.cos(b) * r, y, Math.sin(b) * r], 0.28, 0.36); }
    }
    g.post(0, 0, 0, 0.45, 17.5, 8);
    g.paint('#d6ccb8', 'plaster').lathe(0, 16.6, 0, [[3.0, 0], [5.4, 1.7], [5.5, 1.9], [5.5, 5.4], [5.75, 5.45], [5.75, 5.7], [4.6, 6.7], [2.2, 7.5], [0.7, 7.7], [0.7, 8.2], [0, 8.4]], 24);
    g.paint('#a3121a', 'enamel').lathe(0, 19.4, 0, [[5.54, 0], [5.54, 0.75]], 24);
    g.paint('#5a5a55', 'enamel').lathe(0, 18.4, 0, [[6.3, 0], [6.3, 0.07], [5.4, 0.07]], 24);
    for (let i = 0; i < 24; i += 1) { const a = (i / 24) * Math.PI * 2; g.bar([Math.cos(a) * 6.25, 18.45, Math.sin(a) * 6.25], [Math.cos(a) * 6.25, 19.45, Math.sin(a) * 6.25], 0.025, 3); }
    g.lathe(0, 19.4, 0, [[6.27, 0], [6.27, 0.06]], 24);
    for (const x of [-0.25, 0.25]) g.bar([x, 0, 4.75], [x, 18.4, 5.9], 0.035, 4);
    return one(g, 9000);
  },
  /** The market's tower: a cup of ribbed concrete on one stem. */
  marketTower: (): Model => {
    const g = new Solid().grounded(3);
    g.paint(CONCRETE, 'concrete').lathe(0, 0, 0, [[3.1, 0], [2.2, 3], [1.75, 9], [1.7, 19], [2.1, 21.5], [6.9, 28.5], [7.25, 29.4], [7.25, 30.5], [6.9, 30.6], [0, 31.4]], 28);
    for (let i = 0; i < 28; i += 1) { const a = (i / 28) * Math.PI * 2; const [c, s] = [Math.cos(a), Math.sin(a)]; g.beam([c * 2.15, 21.6, s * 2.15], [c * 7.1, 28.6, s * 7.1], 0.22, 0.34); }
    g.paint('#a3121a', 'enamel').lathe(0, 29.5, 0, [[7.29, 0], [7.29, 0.9]], 28);
    g.paint('#5a5a55', 'enamel').bar([0, 31.3, 0], [0, 35, 0], 0.07, 5, 0.03);
    return one(g, 9000);
  },
  /** Two slabs and a leaning beam over the way into the market. */
  gate: (): Model => {
    const g = new Solid().grounded(3);
    g.paint(CONCRETE, 'concrete');
    g.quad([-9.6, 0, 1], [-7.6, 0, 1], [-8.1, 9.2, 1], [-9.1, 9.2, 1]).quad([-7.6, 0, -1], [-9.6, 0, -1], [-9.1, 9.2, -1], [-8.1, 9.2, -1]).quad([-7.6, 0, 1], [-7.6, 0, -1], [-8.1, 9.2, -1], [-8.1, 9.2, 1]).quad([-9.6, 0, -1], [-9.6, 0, 1], [-9.1, 9.2, 1], [-9.1, 9.2, -1]);
    g.box(7.4, 0, -1, 9.4, 12.5, 1, 'd');
    g.beam([-11.5, 8.0, 0], [12.5, 8.0, 0], 1.7, 2.7);
    g.paint('#9b6450', 'brick').box(-13.5, 0, -0.35, -9.4, 2.2, 0.35).box(9.4, 0, -0.35, 13.5, 2.2, 0.35);
    g.paint('#a3121a', 'enamel').box(-1.2, 0, -0.2, 1.2, 0.35, 0.2);
    return one(g, 9000);
  },
  gateSign: (): Model => {
    const g = new Solid();
    const [l, t, r, b] = SIGN.gate;
    g.paint('#ffffff', 'plain').picture([-7.5, 6.8, 0.87], [7.2, 6.8, 0.87], [7.2, 9.1, 0.87], [-7.5, 9.1, 0.87], l, t, r, b);
    g.picture([7.2, 6.8, -0.87], [-7.5, 6.8, -0.87], [-7.5, 9.1, -0.87], [7.2, 9.1, -0.87], l, t, r, b);
    return one(g, 4000, { finish: 'sign', shade: null });
  },
  /** The end wall of the hall with its mosaic, thirty-one metres by nine and a half. */
  mosaicWall: (): Model => {
    const g = new Solid().grounded(3);
    g.paint(CONCRETE, 'concrete').box(-15.8, 0, -0.45, 15.8, 10.2, 0, 'd');
    return one(g, 9000);
  },
  mosaic: (): Model => {
    const g = new Solid();
    const [l, t, r, b] = SIGN.mosaic;
    g.paint('#ffffff', 'plain').picture([-15.4, 1.1, 0.03], [15.4, 1.1, 0.03], [15.4, 9.9, 0.03], [-15.4, 9.9, 0.03], l, t + 0.07, r, b);
    return one(g, 9000, { finish: 'sign', shade: null });
  },
  /** The station: one flat roof turned up at its edges, on four walls of brick. */
  station: (): Model => {
    const g = new Solid().grounded(3);
    g.paint('#9b6450', 'brick').box(-13, 1.1, -3.6, -4, 4.7, 3.2).box(5, 1.1, -3.6, 13, 4.7, 3.2);
    g.paint('#3a4a4a', 'enamel').quad([-11.5, 2.2, 3.23], [-5.5, 2.2, 3.23], [-5.5, 3.8, 3.23], [-11.5, 3.8, 3.23]).quad([-5.5, 2.2, -3.63], [-11.5, 2.2, -3.63], [-11.5, 3.8, -3.63], [-5.5, 3.8, -3.63]).quad([11.5, 2.2, -3.63], [6.5, 2.2, -3.63], [6.5, 3.8, -3.63], [11.5, 3.8, -3.63]);
    g.paint('#d8cfbd', 'plaster');
    for (const x of [-10.0, -8.5, -7]) g.box(x - 0.06, 2.2, 3.2, x + 0.06, 3.8, 3.42, 'nd').box(x - 0.06, 2.2, -3.8, x + 0.06, 3.8, -3.6, 'sd');
    g.paint(CONCRETE, 'concrete');
    const roof = (v: number): number => 5.0 + 1.25 * Math.abs(v - 0.5) ** 1.5 * 2.8;
    g.sheet(1, 10, (u, v) => [(u - 0.5) * 32, roof(v) + 0.22, 6.5 - v * 13], 32, 13).sheet(1, 10, (u, v) => [(0.5 - u) * 32, roof(v), 6.5 - v * 13], 32, 13, () => 0.55);
    g.paint('#efe8d8', 'plaster').box(-16, roof(0) - 0.05, 6.44, 16, roof(0) + 0.3, 6.56, '').box(-16, roof(1) - 0.05, -6.56, 16, roof(1) + 0.3, -6.44, '');
    g.paint(CONCRETE, 'concrete');
    for (const s of [1, -1]) g.sheet(10, 1, (u, v) => [s * 16.02, roof(u) + v * 0.22, s * (6.5 - u * 13)], 13, 0.3);
    for (const x of [-2.4, 3.4]) g.post(x, 1.1, 0, 0.3, 4, 10);
    return one(g, 9000);
  },
  stationBoard: (): Model => board('station'),
  boardPosts: (): Model => {
    const g = new Solid();
    g.paint('#e4ded0', 'enamel').box(-2.75, 0, -0.07, -2.6, 3.1, 0.07, '').box(2.6, 0, -0.07, 2.75, 3.1, 0.07, '').box(-2.6, 1.3, -0.05, 2.6, 3.0, 0.05, 'ns');
    return one(g, 1500);
  },
  /** The gurdwara of the village: white, with its dome, its hall for the common kitchen, and the flag on its mast. */
  gurdwara: (): Model => {
    const g = new Solid().grounded(3);
    g.paint('#ece7da', 'plaster');
    g.box(-9, 0, -9, 9, 0.9, 9).box(-7, 0.9, -7, 7, 6.6, 7).box(-7.5, 6.6, -7.5, 7.5, 7.0, 7.5, '');
    g.box(9, 0, -6.5, 24, 4.4, 6.5).box(8.8, 4.4, -6.8, 24.3, 4.7, 6.8, '');
    for (const [a, b, c, d] of [[-7.5, -7.5, 7.5, -7.3], [-7.5, 7.3, 7.5, 7.5], [-7.5, -7.3, -7.3, 7.3], [7.3, -7.3, 7.5, 7.3]] as const) g.box(a, 7, b, c, 7.8, d, '');
    for (const x of [-4.4, 0, 4.4]) for (const s of [1, -1]) g.paint('#574a3a', 'wood', { open: 0.5 }).within(x, 0, 0, s === 1 ? 0 : 180, (k) => { k.quad([-0.85, 1.1, 7.03], [0.85, 1.1, 7.03], [0.85, 3.9, 7.03], [-0.85, 3.9, 7.03]).tri([-0.85, 3.9, 7.03], [0.85, 3.9, 7.03], [0, 4.9, 7.03]); });
    for (let x = 11; x < 23.5; x += 2.6) g.quad([x, 1.1, 6.53], [x + 1.4, 1.1, 6.53], [x + 1.4, 3.3, 6.53], [x, 3.3, 6.53]);
    g.paint('#ece7da', 'plaster').lathe(0, 7, 0, [[3.4, 0], [3.4, 1.7], [3.7, 1.75], [3.7, 2.0]], 20);
    const dome = (r: number): (readonly [number, number])[] => [[r * 0.94, 0], [r * 1.07, r * 0.3], [r * 1.02, r * 0.62], [r * 0.8, r * 0.98], [r * 0.45, r * 1.28], [r * 0.16, r * 1.45], [r * 0.12, r * 1.6]];
    g.lathe(0, 9, 0, dome(3.4), 24);
    for (const [x, z] of [[-6.3, -6.3], [6.3, -6.3], [-6.3, 6.3], [6.3, 6.3]] as const) {
      for (const [a, b] of [[-0.55, -0.55], [0.55, -0.55], [-0.55, 0.55], [0.55, 0.55]] as const) g.block(x + a, 7, z + b, 0.2, 2.2, 0.2);
      g.block(x, 9.2, z, 1.7, 0.18, 1.7, '').lathe(x, 9.38, z, dome(0.8), 12);
    }
    g.paint('#d6a53a', 'enamel').lathe(0, 14.4, 0, [[0.42, 0], [0.5, 0.3], [0.1, 0.6], [0.32, 0.85], [0.06, 1.2], [0, 1.9]], 8);
    g.paint('#d98a2a', 'plain').bar([-11.5, 0, 9.5], [-11.5, 21, 9.5], 0.2, 8, 0.13);
    g.paint('#d98a2a', 'plain', { sway: 0.6 });
    g.tri([-11.4, 20.6, 9.5], [-8.4, 19.6, 9.9], [-11.4, 18.8, 9.5]).tri([-8.4, 19.6, 9.9], [-11.4, 20.6, 9.5], [-11.4, 18.8, 9.5]);
    return one(g, 9000);
  },
  /** A lattice tower of the grid. */
  pylon: (): Model => {
    const g = new Solid();
    g.paint('#9a9d9a', 'enamel');
    const half = (y: number): number => (y < 20 ? 3.2 - (y / 20) * 2.3 : 0.9 - ((y - 20) / 14) * 0.5);
    const rings = [0, 5.5, 10.5, 15, 19, 22.5, 26, 29.5, 34];
    const corner = (y: number, k: number): P3 => { const h = half(y); return [k === 0 || k === 3 ? -h : h, y, k < 2 ? -h : h]; };
    for (let r = 1; r < rings.length; r += 1) {
      const [y0, y1] = [rings[r - 1] as number, rings[r] as number];
      for (let k = 0; k < 4; k += 1) {
        g.beam(corner(y0, k), corner(y1, k), 0.16, 0.16);
        g.beam(corner(y0, k), corner(y1, (k + 1) % 4), 0.09, 0.09).beam(corner(y0, (k + 1) % 4), corner(y1, k), 0.09, 0.09);
      }
    }
    for (const y of [22.5, 26.5, 30.5]) for (const s of [-1, 1]) { g.beam([s * 0.6, y, 0], [s * 4.6, y + 0.5, 0], 0.14, 0.14).beam([s * 0.5, y + 1.7, 0], [s * 4.6, y + 0.5, 0], 0.1, 0.1); g.paint('#5f3a2c', 'enamel').bar([s * 4.5, y + 0.45, 0], [s * 4.5, y - 1.1, 0], 0.1, 5).paint('#9a9d9a', 'enamel'); }
    return one(g, 9000);
  },
  /** A pole of the village line, square and cast in concrete. */
  pole: (): Model => {
    const g = new Solid();
    g.paint('#a8a092', 'concrete').bar([0, 0, 0], [0, 8.2, 0], 0.15, 4, 0.1);
    g.paint('#55564f', 'enamel').beam([-0.9, 7.8, 0], [0.9, 7.8, 0], 0.09, 0.09);
    g.paint('#d8d2c4', 'enamel');
    for (const x of [-0.8, 0, 0.8]) g.post(x, 7.85, 0, 0.05, 0.22, 5);
    return one(g, 1300, { small: true });
  },
  /** The mast that holds the wire over the railway. */
  railMast: (): Model => {
    const g = new Solid();
    g.paint('#8f918d', 'enamel');
    for (const x of [-0.16, 0.16]) g.beam([x, 0, 0], [x, 8.1, 0], 0.07, 0.16);
    for (let y = 0.6; y < 7.6; y += 0.7) g.beam([-0.16, y, 0], [0.16, y + 0.35, 0], 0.03, 0.05);
    g.bar([0, 7.4, 0], [0, 6.9, 3.0], 0.035, 5).bar([0, 5.7, 0], [0, 6.9, 2.9], 0.035, 5).bar([0, 5.8, 0.4], [0, 5.65, 3.2], 0.025, 5);
    g.paint('#5f3a2c', 'enamel').bar([0, 7.4, 0.1], [0, 7.32, 0.6], 0.08, 6).bar([0, 5.72, 0.1], [0, 5.95, 0.55], 0.08, 6);
    g.paint(CONCRETE, 'concrete').block(0, -0.3, 0, 0.9, 0.55, 0.9);
    return one(g, 1700, { small: true });
  },
  /** Twelve metres of track: rails on sleepers of concrete. */
  track: (): Model => {
    const rails = (g: Solid): void => {
      for (const z of [-0.84, 0.84]) {
        g.paint('#6a4a38', 'plain').box(-6, 0.1, z - 0.07, 6, 0.24, z + 0.07, 'dew');
        g.paint('#c4c6c6', 'enamel').box(-6, 0.24, z - 0.037, 6, 0.265, z + 0.037, 'dew');
      }
    };
    const near = new Solid();
    for (let x = -5.7; x < 6; x += 0.6) near.paint('#a79f92', 'concrete').box(x - 0.12, -0.06, -1.37, x + 0.12, 0.1, 1.37);
    rails(near);
    const far = new Solid();
    far.paint('#857b6f', 'ballast').quad([-6, 0.06, 1.37], [6, 0.06, 1.37], [6, 0.06, -1.37], [-6, 0.06, -1.37]);
    rails(far);
    return { finish: 'solid', small: true, shade: null, lods: [{ geometry: near.build(), until: 260 }, { geometry: far.build(), until: 6000 }] };
  },
  /** The way up on to a platform for those who carry: eight metres across, twenty long, the high end at z = 0. */
  ramp: (): Model => {
    const g = new Solid();
    g.paint('#a8806a', 'paving').quad([-4, 0.05, 20], [4, 0.05, 20], [4, 1.72, 0], [-4, 1.72, 0]);
    g.paint('#9b6450', 'brick').tri([-4, 0, 0], [-4, 0, 20], [-4, 1.72, 0]).tri([4, 0, 20], [4, 0, 0], [4, 1.72, 0]);
    return one(g, 3000, { small: true });
  },
  signal: (): Model => {
    const g = new Solid();
    g.paint('#d8d2c4', 'enamel').bar([0, 0, 0], [0, 5.4, 0], 0.08, 7).paint('#5a5a55', 'enamel').box(-0.4, 3.6, -0.5, 0.4, 3.66, 0.35, '');
    g.paint('#16181a', 'enamel').box(-0.28, 4.3, -0.1, 0.28, 6.1, 0.12, '');
    for (const [y, c] of [[5.75, '#4a1512'], [5.2, '#4a3a12'], [4.65, '#1d5a3a']] as const) g.paint(c, 'enamel').lathe(0, y, 0, [[0, 0]], 3).within(0, y, 0.13, 0, (s) => s.lathe(0, 0, 0, [[0.14, 0], [0, 0.02]], 10), 90);
    return one(g, 1500, { small: true });
  },
  /** Level crossing: a barred gate raised, its counterweight, the keeper's hut. */
  barrier: (): Model => {
    const g = new Solid();
    g.paint('#5a5a55', 'enamel').block(0, 0, 0, 0.5, 1.2, 0.5);
    for (let i = 0; i < 9; i += 1) g.paint(i % 2 === 0 ? '#a3121a' : '#e4ded0', 'enamel').beam([0.12 * i, 1.0 + i * 0.95, 0], [0.12 * (i + 1), 1.0 + (i + 1) * 0.95, 0], 0.12, 0.16);
    g.paint('#3b3b39', 'enamel').block(-0.25, 0.2, 0, 0.5, 0.8, 0.7, '');
    return one(g, 1200, { small: true });
  },
  keepersHut: (): Model => {
    const g = new Solid().grounded(2);
    g.paint('#c58f78', 'plaster').box(-2, 0, -2, 2, 3, 2);
    g.paint(CONCRETE, 'concrete').box(-2.6, 3, -2.6, 2.6, 3.2, 2.6, '');
    g.paint('#3f6b66', 'wood').quad([-0.5, 0, 2.03], [0.5, 0, 2.03], [0.5, 2.1, 2.03], [-0.5, 2.1, 2.03]).quad([2.03, 1, 0.7], [2.03, 1, -0.7], [2.03, 2.1, -0.7], [2.03, 2.1, 0.7]);
    return one(g, 2500);
  },
  /** The head of the branch canal: piers, red gates and the walk over them. */
  regulator: (): Model => {
    const g = new Solid().grounded(3);
    g.paint(CONCRETE, 'concrete');
    for (let i = 0; i < 5; i += 1) g.box(-9.4 + i * 4.5, 0, -2.6, -8.6 + i * 4.5, 5.2, 2.6);
    g.box(-11, 4.6, 0.4, 11, 5.1, 3.0, '').box(-11, 7.5, -1.2, 11, 7.9, 0.4, '');
    for (let i = 0; i < 5; i += 1) for (const z of [-1.0, 0.2]) g.box(-9.2 + i * 4.5, 5.2, z - 0.15, -8.8 + i * 4.5, 7.5, z + 0.15);
    for (let i = 0; i < 4; i += 1) {
      const x = -6.75 + i * 4.5;
      g.paint('#a3121a', 'enamel').box(x - 1.9, 1.6 + (i % 2) * 0.6, -0.55, x + 1.9, 4.5 + (i % 2) * 0.6, -0.4, '');
      g.paint('#6b1812', 'enamel');
      for (const y of [2.3, 3.2, 4.0]) g.box(x - 1.9, y + (i % 2) * 0.6, -0.4, x + 1.9, y + 0.14 + (i % 2) * 0.6, -0.25, '');
      g.paint('#4a4a46', 'enamel').bar([x, 4.5, -0.45], [x, 8.6, -0.45], 0.06, 6).lathe(x, 8.0, -0.45, [[0.5, 0], [0.5, 0.05]], 12);
    }
    g.paint('#5a5a55', 'enamel');
    for (const y of [5.6, 6.1]) g.bar([-11, y, 2.9], [11, y, 2.9], 0.035, 4);
    for (let x = -11; x <= 11; x += 2.2) g.bar([x, 5.1, 2.9], [x, 6.1, 2.9], 0.035, 4);
    return one(g, 9000);
  },
  /** A road bridge over the main canal, thirty metres with its walls. */
  bridge: (): Model => {
    const g = new Solid().grounded(3);
    g.paint(CONCRETE, 'concrete').box(-4.6, 2.6, -29, 4.6, 3.2, 29, '');
    for (const x of [-4.6, 4.3]) g.box(x, 3.2, -29, x + 0.3, 4.1, 29);
    for (const z of [-12, 0, 12]) g.box(-4.2, -0.5, z - 0.6, 4.2, 2.6, z + 0.6, 'du');
    g.paint('#5f5a54', 'asphalt').quad([-4.3, 3.22, 29], [4.3, 3.22, 29], [4.3, 3.22, -29], [-4.3, 3.22, -29]);
    // Ramps on either side.
    for (const s of [1, -1]) g.within(0, 0, 0, s === 1 ? 0 : 180, (k) => { k.paint('#5f5a54', 'asphalt').quad([-3.8, 0.1, 62], [3.8, 0.1, 62], [3.8, 3.2, 29], [-3.8, 3.2, 29]); k.paint('#8f7448', 'grass').quad([3.8, 0.1, 62], [9, 0, 60], [10, 0, 29], [3.8, 3.2, 29]).quad([-9, 0, 60], [-3.8, 0.1, 62], [-3.8, 3.2, 29], [-10, 0, 29]); });
    return one(g, 9000);
  },
  /** A brick kiln far off in the fields: the ring, and the chimney over it. */
  kiln: (): Model => {
    const g = new Solid().grounded(3);
    g.paint('#8c5e4b', 'brick').lathe(0, 0, 0, [[33, 0], [30, 3.2], [22, 3.4], [20, 0.5]], 30);
    g.lathe(0, 0, 0, [[2.6, 0], [2.3, 6], [1.3, 33], [1.5, 33.4], [1.5, 34.4], [1.0, 34.5]], 16);
    const rnd = chance(3);
    for (let i = 0; i < 16; i += 1) g.paint(rnd.odds(0.5) ? '#a4553a' : '#b98a6a', 'brick').within(rnd.span(-60, 60), 0, (rnd.odds(0.5) ? 1 : -1) * rnd.span(42, 70), rnd.span(0, 10), (s) => s.block(0, 0, 0, rnd.span(8, 18), 1.7, 2.2));
    return one(g, 9000);
  },
  /** The board of each station on the lines. */
  ...(Object.fromEntries((Object.keys(STATIONS) as StationName[]).map((n) => [`board${n}`, () => board(n)])) as Record<`board${StationName}`, () => Model>),
} as const;
export type LandmarkName = keyof typeof LANDMARKS;

/** One strip of a body that runs along a line: across from the middle and height at its two edges. */
export interface Strip { from: readonly [number, number]; to: readonly [number, number]; colour: string; surface: Surface; open?: number }

/** A long body along +x or +z with a cross-section, cut so that light and haze stay even along it. */
export function sweep(g: Solid, way: 'x' | 'z', a: number, b: number, middle: number, strips: readonly Strip[], step = 60, ragged = 0): void {
  const rnd = chance(Math.round(a * 7 + middle * 13));
  const n = Math.max(1, Math.round((b - a) / step));
  const edge = Array.from({ length: n + 1 }, () => [rnd.span(-ragged, ragged), rnd.span(-ragged, ragged)] as const);
  for (const s of strips) {
    g.paint(s.colour, s.surface, { open: s.open ?? 1 });
    for (let i = 0; i < n; i += 1) {
      const t0 = a + ((b - a) * i) / n;
      const t1 = a + ((b - a) * (i + 1)) / n;
      const p = (t: number, [q, y]: readonly [number, number], r: number): P3 => (way === 'x' ? [t, y, middle + q + r] : [middle - q - r, y, t]);
      const [e0, e1] = [edge[i] as readonly [number, number], edge[i + 1] as readonly [number, number]];
      // Seen from above with x to the right: 'to' is the far (north) edge, 'from' the near one.
      g.quad(p(t0, s.from, e0[0]), p(t1, s.from, e1[0]), p(t1, s.to, e1[1]), p(t0, s.to, e0[1]), t0, 0);
    }
  }
}

/** Wires between points, hanging as they do. */
export function wires(spans: readonly { from: P3; to: P3; sag: number; r: number }[]): BufferGeometry {
  const pos: number[] = [];
  const along: number[] = [];
  const index: number[] = [];
  const cuts = 8;
  for (const s of spans) {
    const d = [s.to[0] - s.from[0], s.to[1] - s.from[1], s.to[2] - s.from[2]] as const;
    const l = Math.hypot(...d);
    const base = pos.length / 3;
    for (let i = 0; i <= cuts; i += 1) {
      const t = i / cuts;
      const y = s.from[1] + d[1] * t - s.sag * 4 * t * (1 - t);
      const slope = (d[1] - s.sag * 4 * (1 - 2 * t)) / l;
      for (const k of [1, -1]) {
        pos.push(s.from[0] + d[0] * t, y, s.from[2] + d[2] * t);
        along.push(d[0] / l, slope, d[2] / l, k * s.r);
      }
      if (i < cuts) { const a = base + i * 2; index.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); }
    }
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('along', new BufferAttribute(new Float32Array(along), 4));
  g.setIndex(new BufferAttribute(new Uint32Array(index), 1));
  g.computeBoundingSphere();
  return g;
}
