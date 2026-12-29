// The works that stand behind everything else: steel, chips, the quay where
// boxes change from sea to land, and the shop that keeps the trains whole.
// Each is known from the air by its one great form: the furnace and its red
// glow, the white hall between pipes of three colours, the crane over the
// water, the roof like a saw.
import { chance, hash2 } from '../chance';
import type { P3, Solid } from '../solid';
import { bulb, crew, drum, face, fence, figures, flat, front, grove, INK, rails, round, shine, type Piece } from './campaign';

const HOT = '#e0581c';
/** Draws in the same frame into the model and into what burns at night. */
const both = (g: Solid, lit: Solid, x: number, z: number, turn: number, work: () => void, y = 0): void => { g.within(x, y, z, turn, () => lit.within(x, y, z, turn, work)); };
/** A pipe on trestles from point to point along the ground. */
function pipe(g: Solid, path: readonly P3[], r: number, colour: string, fine: boolean): void {
  g.paint(colour, 'enamel');
  for (let i = 1; i < path.length; i += 1) g.bar(path[i - 1] as P3, path[i] as P3, r, fine ? 8 : 4);
}
/** A heap of ore or coal, long along x. */
function heap(g: Solid, x0: number, x1: number, z: number, r: number, h: number, colour: string, fine: boolean): void {
  const n = fine ? 12 : 4;
  g.paint(colour, 'soil');
  const top = (i: number): P3 => [x0 + r + ((x1 - x0 - 2 * r) * i) / n, h * (0.82 + 0.3 * hash2(i, Math.round(z), 3)), z + (hash2(i, 4, Math.round(z)) - 0.5) * r * 0.4];
  const foot = (i: number, s: number): P3 => [x0 + r + ((x1 - x0 - 2 * r) * i) / n, 0, z + s * r * (0.9 + 0.2 * hash2(i, s + 2, 7))];
  for (let i = 0; i < n; i += 1) g.quad(foot(i, 1), foot(i + 1, 1), top(i + 1), top(i)).quad(foot(i + 1, -1), foot(i, -1), top(i), top(i + 1));
  g.tri([x0, 0, z], foot(0, 1), top(0)).tri(foot(0, -1), [x0, 0, z], top(0)).tri(foot(n, 1), [x1, 0, z], top(n)).tri([x1, 0, z], foot(n, -1), top(n));
}
/** A long hall under one ridge, its sides of sheet with a band of glass. */
function shed(g: Solid, lit: Solid, w: number, d: number, h: number, rise: number, wall: string, roof: string, fine: boolean, share = 0.6): void {
  g.paint(wall, 'sheet').box(-w / 2, 0, -d / 2, w / 2, h, d / 2, 'ud');
  for (const s of [1, -1]) g.within((s * w) / 2, 0, 0, s > 0 ? -90 : 90, () => g.paint(wall, 'sheet').tri([-d / 2, h, 0], [d / 2, h, 0], [0, h + rise, 0]));
  const e = 0.8;
  g.paint(roof, 'sheet').quad([-w / 2 - e, h - 0.2, d / 2 + e], [w / 2 + e, h - 0.2, d / 2 + e], [w / 2 + e, h + rise, 0], [-w / 2 - e, h + rise, 0]).quad([w / 2 + e, h - 0.2, -d / 2 - e], [-w / 2 - e, h - 0.2, -d / 2 - e], [-w / 2 - e, h + rise, 0], [w / 2 + e, h + rise, 0]);
  // The lantern along the ridge lets the heat out.
  g.paint('#4a4641', 'sheet').box(-w / 2 + 6, h + rise - 1.6, -2.6, w / 2 - 6, h + rise + 2, 2.6, 'ud').paint(roof, 'sheet').box(-w / 2 + 5.4, h + rise + 2, -3.6, w / 2 - 5.4, h + rise + 2.6, 3.6, 'd');
  const n = Math.max(2, Math.round(w / 11));
  round(g, w, d, 'sn', (s) => lit.within(s.x, 0, s.z, s.turn, () => {
    face(g.paint('#5f787c', 'panes'), -w / 2 + 3, h * 0.55, w / 2 - 3, h * 0.82, 0.08);
    for (let i = 0; i < n; i += 1) if (hash2(i, n, Math.round(w)) < share) shine(lit, -w / 2 + 3 + (i * (w - 6)) / n, h * 0.55, -w / 2 + 3 + ((i + 1) * (w - 6)) / n, h * 0.82, 0.08, 1, '#a06a30');
    if (fine) { g.paint(wall, 'enamel', { open: 0.8 }); for (let i = 0; i <= n; i += 1) { const x = -w / 2 + (i * w) / n; g.box(x - 0.35, 0, 0, x + 0.35, h, 0.7, 'nud'); } }
  }));
}

/** Ore and coke to iron, iron to steel, steel to bars and sheet. */
const steel: Piece = {
  name: 'Steel works', w: 360, d: 230, near: 1800, most: 4600,
  // One furnace of two thousand cubic metres with its stoves, as at Bhilai (1959): 75 metres to the top of the frame, about a million tonnes a year. Beside it the converter shop and one rolling mill.
  draw(g, fine, lit) {
    flat(g.paint('#6f6459', 'soil'), -180, -115, 180, 115, 0.03);
    flat(g.paint('#7f776b', 'asphalt'), -180, 92, 180, 100, 0.06);
    // The furnace: a bottle of plate inside a frame, sloping bridge for the ore, the great pipe over its head.
    both(g, lit, -92, -22, 0, () => {
      const n = fine ? 18 : 9;
      g.paint(INK.oxide, 'enamel').lathe(0, 0, 0, [[9, 6], [9, 15], [7.6, 17], [8.8, 27], [5.4, 47], [5, 52], [2.6, 57], [2.6, 66]], n);
      g.paint(INK.concrete, 'concrete').lathe(0, 0, 0, [[13, 0], [13, 6], [0, 6]], n);
      // The hot wind goes in through a ring round the hearth.
      g.paint('#b0472f', 'enamel').lathe(0, 17.6, 0, [[8, -1.4], [11, -1.2], [11.6, 0], [11, 1.2], [8, 1.4]], n);
      g.paint(INK.steel, 'enamel');
      for (const a of [-12, 12]) for (const b of [-12, 12]) g.beam([a, 0, b], [a * 0.72, 60, b * 0.72], 1.3, 1.3);
      for (const y of fine ? [22, 32, 42, 52, 60] : [32, 60]) { const r = 12 - (y / 60) * 3.4 + 1.2; g.paint('#8f887a', 'enamel').box(-r, y, -r, r, y + 0.5, -r + 2.6, '').box(-r, y, r - 2.6, r, y + 0.5, r, '').box(-r, y, -r + 2.6, -r + 2.6, y + 0.5, r - 2.6, 'sn').box(r - 2.6, y, -r + 2.6, r, y + 0.5, r - 2.6, 'sn'); if (fine) { g.paint(INK.yellow, 'enamel'); for (const s of [-1, 1]) g.bar([-r, y + 1.5, s * r], [r, y + 1.5, s * r], 0.1, 3).bar([s * r, y + 1.5, -r], [s * r, y + 1.5, r], 0.1, 3); } bulb(lit, r, y + 2.4, r, 0.5); bulb(lit, -r, y + 2.4, r, 0.5); }
      if (fine) { g.paint(INK.steel, 'enamel'); for (let k = 0; k < 5; k += 1) { const [y, q] = [k * 12, k % 2 ? 1 : -1]; const [r0, r1] = [12 - (y / 60) * 3.4, 12 - ((y + 12) / 60) * 3.4]; g.bar([-q * r0, y, r0], [q * r1, y + 12, r1], 0.28, 3).bar([r0, y, q * r0], [r1, y + 12, -q * r1], 0.28, 3).bar([-r0, y, q * r0], [-r1, y + 12, -q * r1], 0.28, 3); } }
      // Bridge for the skips, from the pit to the mouth.
      g.paint('#8a4a38', 'enamel').beam([0, 2, -68], [0, 60, -6], 5, 3.4);
      g.paint(INK.steel, 'enamel').beam([-2.4, 0, -40], [-2.4, 26, -40], 0.9, 0.9).beam([2.4, 0, -40], [2.4, 26, -40], 0.9, 0.9);
      g.paint(INK.oxide, 'enamel').box(-4.6, 60, -5.6, 4.6, 66, 4.6);
      // Gas goes up, over and down to the dust catcher.
      pipe(g, [[0, 64, 0], [0, 74, 0], [26, 70, 6], [30, 36, 7]], 1.9, '#b0472f', fine);
      g.paint(INK.rust, 'enamel').lathe(30, 0, 7, [[1.6, 7], [6.6, 14], [6.6, 32], [1.8, 38]], n); g.paint(INK.steel, 'enamel'); for (const s of [-1, 1]) g.block(30 + s * 5, 0, 7, 0.9, 14, 0.9, 'ud');
      // The cast house: iron runs out through its open side.
      g.within(0, 0, 25, 0, () => lit.within(0, 0, 25, 0, () => {
        g.paint('#5f5348', 'concrete').box(-17, 0, -13, 17, 6, 13);
        for (const a of [-16, 0, 16]) g.paint(INK.oxide, 'enamel').block(a, 6, 12, 1, 9, 1, 'ud');
        g.paint(INK.oxide, 'sheet').quad([-19, 14.6, 14], [19, 14.6, 14], [19, 21, -2], [-19, 21, -2]).quad([19, 17, -13], [-19, 17, -13], [-19, 21, -2], [19, 21, -2]).paint('#3b3029', 'sheet', { open: 0.4 }).quad([19, 14.4, 14], [-19, 14.4, 14], [-19, 20.8, -2], [19, 20.8, -2]);
        flat(g.paint(HOT, 'lamp'), -1, -10, 1, 13, 6.12); face(g, -1, 1.6, 1, 6.1, 13.08);
        flat(lit.paint('#a03a10', 'lamp'), -2.6, -11, 2.6, 12.9, 6.2); face(lit, -2.6, 0.4, 2.6, 6.2, 13.14);
      }));
    });
    // Three stoves that heat the wind, and their stack.
    for (let i = 0; i < 3; i += 1) {
      const x = -140 + i * 14;
      g.paint('#8d5b45', 'enamel').lathe(x, 0, -30, [[5, 0], [5, 38], [5.6, 40], [5.4, 44], [3.6, 47.4], [0, 48.6]], fine ? 14 : 7);
      if (fine) { g.paint(INK.cream, 'enamel').lathe(x, 0, -30, [[5.06, 33], [5.06, 35]], 14).paint(INK.steel, 'enamel').bar([x, 6, -25], [x, 6, -21], 1, 6); figures(g.paint(INK.cream, 'plain'), i + 1, x, 24, 5, -24.85); }
    }
    pipe(g, [[-142, 6, -20.5], [-104, 6, -20.5], [-101, 17.6, -20.5]], 1.4, '#b0472f', fine);
    g.paint('#a88e76', 'brick').lathe(-158, 0, -46, [[4, 0], [2.6, 82], [2, 82], [1.9, 78]], fine ? 14 : 7).paint(INK.cream, 'enamel').lathe(-158, 0, -46, [[2.9, 70], [2.72, 76]], fine ? 14 : 7);
    // Coke ovens: a long low wall of doors, and the tower where the coke is drenched.
    both(g, lit, -110, 58, 0, () => {
      g.paint('#6b4436', 'brick').box(-52, 0, -8, 40, 14, 8);
      g.paint('#4a4038', 'concrete').box(-52, 14, -9, 40, 14.8, 9);
      const n = fine ? 26 : 9;
      for (let i = 0; i < n; i += 1) { const x = -50.5 + ((i + 0.5) * 89) / n; face(g.paint(i % 7 === 3 ? HOT : '#3a2a24', i % 7 === 3 ? 'lamp' : 'enamel'), x - 30 / n, 3, x + 30 / n, 12.6, 8.08); if (i % 7 === 3) face(lit.paint(HOT, 'lamp'), x - 30 / n, 3, x + 30 / n, 12.6, 8.14); }
      pipe(g, [[-52, 18, -6], [40, 18, -6]], 1.3, INK.rust, fine);
      g.paint(INK.yellow, 'enamel').box(-24, 14.8, -7, -17, 21, 7); g.paint(INK.teal, 'enamel').box(8, 1, 10, 16, 17, 15);
      g.paint('#8c7b68', 'wood').quad([47, 0, 7], [61, 0, 7], [58.5, 34, 4.5], [49.5, 34, 4.5]).quad([61, 0, -7], [47, 0, -7], [49.5, 34, -4.5], [58.5, 34, -4.5]).quad([61, 0, 7], [61, 0, -7], [58.5, 34, -4.5], [58.5, 34, 4.5]).quad([47, 0, -7], [47, 0, 7], [49.5, 34, 4.5], [49.5, 34, -4.5]);
    });
    rails(g, -178, 20, 74, fine);
    // The yard of ore, coal and limestone, and the bridge that walks over it.
    for (const [z, c, r, h] of [[-100, '#6e3527', 11, 10], [-76, '#2b2826', 10, 9]] as const) heap(g, -172, -14, z, r, h, c, fine);
    heap(g, -14, 36, -96, 9, 8, '#cfc4ad', fine);
    g.paint(INK.yellow, 'enamel').box(-66, 21, -114, -61, 24.5, -60, '');
    for (const z of [-113, -62]) for (const s of [-1, 1]) g.beam([-63.5 + s * 6, 0, z], [-63.5 + s * 1.6, 21, z], 0.9, 0.9);
    g.paint(INK.red, 'enamel').box(-68, 18, -92, -59, 22, -86, '');
    // The converter shop, tallest of the halls, with its hoods.
    both(g, lit, 38, -30, 0, () => {
      g.paint('#a5553f', 'sheet').box(-38, 0, -20, 38, 26, 20, 'ud').box(-22, 26, -14, 30, 54, 14, 'ud');
      flat(g.paint('#6d655b', 'terrace'), -38, -20, 38, 20, 26); flat(g, -22, -14, 30, 14, 54);
      g.paint(INK.cream, 'sheet').box(-22.2, 47, -14.2, 30.2, 50, 14.2, 'ud').box(-38.2, 21.5, -20.2, 38.2, 23, 20.2, 'ud');
      face(g.paint('#241c19', 'plain'), -30, 0, -14, 17, 20.1); face(g.paint(HOT, 'lamp'), -28, 0.2, -16, 9, 20.15); face(lit.paint('#c84a14', 'lamp'), -30, 0.2, -14, 16.8, 20.2);
      face(g.paint('#5f787c', 'panes'), -8, 5, 34, 18, 20.1); shine(lit, -8, 5, 34, 18, 20.1, 7, '#a5531e');
      face(g.paint('#5f787c', 'panes'), -18, 32, 26, 42, 14.1); shine(lit, -18, 32, 26, 42, 14.1, 6, '#a5531e');
      for (const x of [-12, 6, 22]) g.paint(INK.steel, 'enamel').lathe(x, 54, 0, [[2.2, 0], [2.2, 14], [1.8, 14], [1.7, 10]], fine ? 10 : 6);
      pipe(g, [[30, 40, 0], [56, 40, 0], [56, 14, 0]], 2.2, INK.sheet, fine);
      g.paint(INK.sheet, 'sheet').box(47, 0, -9, 65, 16, 9);
      if (fine) for (const x of [-38, -19, 0, 19, 38]) g.paint('#8a4534', 'enamel').box(x - 0.5, 0, 20, x + 0.5, 26, 20.8, 'nd');
    });
    // The rolling mill: two naves, two hundred metres.
    for (const z of [30, 62]) both(g, lit, 74, z, 0, () => shed(g, lit, 200, 31, 15, 5, z === 30 ? '#b8a88c' : '#c4b496', '#6b6660', fine, 0.55));
    for (let i = 0; i < 7; i += 1) drum(g, 36 + i * 5.2, 1.2, 85, 'z', 1.2, 2, i % 3 ? '#7d8286' : INK.rust, fine ? 12 : 6);
    if (fine) { g.paint(INK.rust, 'enamel'); for (let i = 0; i < 5; i += 1) g.box(88, 0.2 + i * 0.7, 81 + (i % 2) * 0.4, 112, 0.7 + i * 0.7, 88 - (i % 2) * 0.4, ''); }
    // Gas is kept under a lid that rises and falls.
    g.paint('#7d8f8a', 'enamel').lathe(150, 0, -34, [[19, 0], [19, 26], [0, 31]], fine ? 24 : 12).paint(INK.red, 'enamel').lathe(150, 0, -34, [[19.1, 19], [19.1, 22]], fine ? 24 : 12);
    g.paint(INK.steel, 'enamel'); for (let i = 0; i < (fine ? 10 : 5); i += 1) { const a = (i / (fine ? 10 : 5)) * Math.PI * 2; g.bar([150 + Math.cos(a) * 20, 0, -34 + Math.sin(a) * 20], [150 + Math.cos(a) * 20, 40, -34 + Math.sin(a) * 20], 0.35, 3); }
    g.lathe(150, 38.4, -34, [[20.2, 0], [20.2, 1.4]], fine ? 24 : 12).lathe(150, 39.8, -34, [[19.6, 0], [19.6, -1.4]], fine ? 24 : 12);
    // Three cars that carry the iron, still glowing at the neck.
    for (let i = 0; i < 3; i += 1) { const x = -36 + i * 17; g.paint('#3f3732', 'enamel').box(x - 7, 0.6, 72.6, x + 7, 1.6, 75.4); drum(g, x, 3.3, 74, 'x', 1.7, 8.6, '#5a4a40', fine ? 10 : 6, '#5a4a40'); flat(g.paint(HOT, 'lamp'), x - 0.7, 73.3, x + 0.7, 74.7, 5.08); }
    for (const x of [-160, -110, -60, -10, 40, 90, 140]) { if (fine) g.paint(INK.iron, 'enamel').bar([x, 0, 90.4], [x, 11, 90.4], 0.16, 4); bulb(lit, x, 11, 90.8, 0.7, '#e0a85a'); }
    // The gate and the baths, where a shift washes before it goes home.
    both(g, lit, -44, 107, 180, () => { front(g, lit, 0, 5, { w: 52, y: 0, floors: 2, storey: 3.6, bays: 14, colour: '#c89a66', share: 0.6 }); });
    both(g, lit, -44, 107, 0, () => { front(g, lit, 0, 5, { w: 52, y: 0, floors: 2, storey: 3.6, bays: 14, colour: '#c89a66', share: 0.6 }); g.paint('#c89a66', 'plaster').box(-26, 0, -5, 26, 7.2, 5, 'snud'); g.paint(INK.oxide, 'sheet').box(-26.6, 7.2, -5.6, 26.6, 7.8, 5.6, 'd'); });
  },
  dress: [...crew([['walks', -20, 96, 90, 0, 40], ['walks', 10, 95, 270, 0, 40], ['walks', 60, 97, 90, 0, 30], ['works', 34, 88, 180], ['signals', 84, 86, 90], ['walks', -76, 98, 90, 0, 20]]), ...grove('neem', [[0, 108], [16, 106], [30, 109], [46, 107], [62, 108], [-90, 108], [-106, 106]])],
  plumes: [{ x: -57, y: 34, z: 58, size: 26, rise: 2, thick: 0.2, life: 11, many: 14, ink: [0.95, 0.94, 0.92] }, { x: -158, y: 82, z: -46, size: 34, rise: 1.5, thick: 0.16, life: 26, many: 16, ink: [0.62, 0.56, 0.5] }, ...[26, 44, 60].map((x) => ({ x, y: 68, z: -30, size: 26, rise: 1.4, thick: 0.13, life: 18, many: 10, ink: [0.72, 0.5, 0.4] as const }))],
};

/** Where patterns finer than dust are laid on silicon: air, water and gas in greater amounts than a town uses. */
const fab: Piece = {
  name: 'Chip fab with water plant and gas yard', w: 330, d: 230, near: 1600, most: 4600,
  // Sized on the works at Dresden: a clean hall of about 200 by 90 metres and 28 high, with no window, since one speck spoils a wafer. Water, power and gas houses take more ground than the hall.
  draw(g, fine, lit) {
    flat(g.paint('#8f9358', 'grass'), -165, -115, 165, 115, 0.03);
    flat(g.paint('#8a8275', 'asphalt'), -165, 84, 165, 92, 0.06); flat(g, -160, -108, 160, 50, 0.05);
    const [W, D, H] = [190, 84, 26];
    both(g, lit, -58, -14, 0, () => {
      g.paint('#e9e4d4', 'enamel').box(-95, 0, -D / 2, 95, H, D / 2, 'ud');
      flat(g.paint('#b9b2a2', 'terrace'), -95, -D / 2, 95, D / 2, H);
      // The three storeys show on the outside as bands: pipes below, people in the middle, air above.
      g.paint(INK.teal, 'enamel').box(-95.2, 0, -D / 2 - 0.2, 95.2, 5.4, D / 2 + 0.2, 'ud').box(-95.4, H - 1.4, -D / 2 - 0.4, 95.4, H + 0.6, D / 2 + 0.4, 'ud');
      round(g, W, D, 'snew', (s, name) => {
        const n = Math.round(s.span / (fine ? 7 : 22));
        g.paint('#cfc8b4', 'enamel'); for (let i = 1; i < n; i += 1) { const x = -s.span / 2 + (i * s.span) / n; if (fine) g.box(x - 0.45, 5.4, 0, x + 0.45, H - 1.4, 1.1, 'nud'); else face(g, x - 0.6, 5.4, x + 0.6, H - 1.4, 0.1); }
        if (name === 's' || name === 'n') { face(g.paint(INK.ochre, 'enamel'), -s.span / 2, 14.6, s.span / 2, 16.2, 0.3); lit.within(s.x, 0, s.z, s.turn, () => { face(lit.paint('#8a6420', 'lamp'), -s.span / 2, 14.8, s.span / 2, 16, 0.4); }); }
      });
      // Air handlers in ranks over the hall; without them the building would be a box and the hall useless.
      for (let r = 0; r < 3; r += 1) for (let i = 0; i < 11; i += 1) {
        const [x, z] = [-82 + i * 16.4, -26 + r * 25];
        g.paint('#d2ccba', 'enamel').box(x - 5.4, H, z - 5, x + 5.4, H + 4.6, z + 5, 'd');
        if (fine) { g.paint('#39444a', 'sheet').quad([x - 4.8, H + 0.8, z + 5.05], [x + 4.8, H + 0.8, z + 5.05], [x + 4.8, H + 3.8, z + 5.05], [x - 4.8, H + 3.8, z + 5.05]); g.paint('#39444a', 'plain').lathe(x - 2.5, H + 4.62, z, [[1.9, 0], [0, 0.02]], 8).lathe(x + 2.5, H + 4.62, z, [[1.9, 0], [0, 0.02]], 8); }
      }
      for (const z of [-13.5, 11.5]) { g.paint(INK.yellow, 'enamel').beam([-92, H + 1.4, z], [92, H + 1.4, z], 1.1, 1.1); if (fine) g.paint(INK.blue, 'enamel').beam([-92, H + 1.2, z + 2], [92, H + 1.2, z + 2], 0.8, 0.8); }
      // The stair towers in red: the way out, always to be seen.
      for (const x of [-60, 0, 60]) { g.paint(INK.red, 'enamel').box(x - 3.4, 0, D / 2, x + 3.4, H + 4, D / 2 + 6, 'nd'); lit.within(x, 0, D / 2 + 6, 0, () => shine(lit, -1.4, 2, 1.4, H + 2, 0, 1, '#a07036')); face(g.paint('#5f7f84', 'panes'), x - 1.4, 2, x + 1.4, H + 2, D / 2 + 6.06); }
    });
    // Offices and the hall where a shift puts on its white suits: glass, four floors, on the road.
    both(g, lit, -58, 58, 0, () => {
      for (const s of [0, 180]) both(g, lit, 0, 0, s, () => front(g, lit, 0, 9, { w: 96, y: 0.6, floors: 4, storey: 3.7, bays: 26, colour: '#dcc9a0', share: 0.62, seed: 5 + s }));
      g.paint('#dcc9a0', 'plaster').box(-48, 0, -9, 48, 15.4, 9, 'snud'); g.paint(INK.cream, 'plaster').box(-49, 15.4, -10, 49, 16.4, 10, 'd');
      flat(g.paint('#7b8a56', 'grass'), -44, -7, 20, 7, 16.45);
      g.paint(INK.cream, 'plaster').box(-9, 4.4, 9, 9, 5, 16, 'n'); for (const x of [-8, 8]) g.block(x, 0, 15, 0.5, 4.4, 0.5, 'ud');
      face(g.paint('#5f7f84', 'panes'), -7, 0.2, 7, 4.3, 9.1); shine(lit, -7, 0.3, 7, 4.2, 9.1, 5);
      // The bridge to the clean hall.
      g.paint('#5f7f84', 'panes').box(-6, 7, -23, 0, 11, -9, 'ns'); g.paint(INK.cream, 'plaster').box(-6.4, 11, -23, 0.4, 11.8, -9, 'ns').box(-6.4, 6.2, -23, 0.4, 7, -9, 'ns');
      lit.paint('#a07036', 'lamp').box(-6.05, 7.4, -22, 0.05, 10.6, -10, 'nsud');
    });
    // Water: round settling tanks, tall filters, a white house for the last purity. Blue pipes.
    both(g, lit, 104, -70, 0, () => {
      for (const [x, z] of [[-38, 0], [-8, 0]] as const) {
        g.paint(INK.pale, 'concrete').lathe(x, 0, z, [[13, 0], [13, 3.4], [12.2, 3.4], [12.2, 2.6]], fine ? 26 : 12); g.paint('#3f6f78', 'enamel').lathe(x, 0, z, [[12.3, 2.6], [0, 2.61]], fine ? 26 : 12);
        g.paint(INK.yellow, 'enamel').beam([x - 13, 3.8, z], [x + 13, 3.8, z], 1.3, 0.3); if (fine) g.paint('#3f6f78', 'enamel').lathe(x, 0, z, [[2, 2.7], [2, 4.6], [0, 5]], 10);
      }
      for (let i = 0; i < 6; i += 1) g.paint(i % 2 ? '#d5cfbd' : '#6f97a3', 'enamel').lathe(14 + (i % 3) * 7.4, 0, -10 + Math.floor(i / 3) * 8.6, [[3.1, 0], [3.1, 13], [1.9, 14.6], [0, 15]], fine ? 12 : 6);
      g.paint('#e6dfca', 'plaster').box(38, 0, -16, 56, 11, 18, 'd'); g.paint(INK.blue, 'enamel').box(37.8, 8, -16.2, 56.2, 9.6, 18.2, 'ud');
      g.within(47, 0, 18, 0, () => lit.within(47, 0, 18, 0, () => { face(g.paint('#5f7f84', 'panes'), -7, 2, 7, 7, 0.06); shine(lit, -7, 2, 7, 7, 0.06, 4); }));
    });
    // Gas: air taken apart by cold in a tower, and kept in white tanks. Yellow pipes.
    both(g, lit, 112, -8, 0, () => {
      flat(g.paint('#a89f8e', 'concrete'), -42, -22, 46, 20, 0.08);
      g.paint('#eee9da', 'enamel').box(-36, 0, -16, -26, 46, -6, 'd'); g.paint(INK.yellow, 'enamel').box(-36.1, 40, -16.1, -25.9, 43, -5.9, 'ud');
      figures(g.paint(INK.teal, 'plain'), 2, -31, 33, 6, -5.9);
      if (fine) { g.paint(INK.steel, 'enamel'); for (let k = 0; k < 5; k += 1) g.box(-36.8, 8 + k * 8, -6, -25.2, 8.3 + k * 8, -4.6, ''); g.bar([-37, 0, -5], [-37, 46, -5], 0.2, 4); }
      for (const y of [14, 30, 46]) bulb(lit, -31, y, -5, 0.5);
      for (const [x, h] of [[-14, 22], [-4, 22], [6, 17], [15, 17]] as const) { g.paint('#eee9da', 'enamel').lathe(x, 1.4, -10, [[3.8, 0], [3.8, h - 2], [2.4, h - 0.4], [0, h]], fine ? 14 : 7); if (fine) g.paint(INK.yellow, 'enamel').lathe(x, 1.4, -10, [[3.86, h * 0.62], [3.86, h * 0.62 + 1.4]], 14); g.paint(INK.concrete, 'concrete').block(x, 0, -10, 6.6, 1.4, 6.6, 'd'); }
      for (let i = 0; i < 4; i += 1) { drum(g, -20 + i * 11, 3.2, 9, 'z', 2, 13, i === 3 ? INK.ochre : '#eee9da', fine ? 12 : 6, i === 3 ? INK.ochre : '#eee9da'); if (fine) g.paint(INK.concrete, 'concrete').block(-20 + i * 11, 0, 5, 3, 1.4, 1).block(-20 + i * 11, 0, 13, 3, 1.4, 1); }
      g.paint(INK.ochre, 'sheet').box(26, 0, -16, 42, 8, 14); flat(g.paint('#8d8578', 'terrace'), 26.4, -15.6, 41.6, 13.6, 8.04);
      fence(g, [-42, 20], [46, 20], 2.4, INK.iron, fine);
    });
    // Cold: a row of towers that breathe steam, and the engine house for the hours without a grid.
    both(g, lit, 104, 38, 0, () => {
      g.paint('#b6ab96', 'concrete').box(-40, 0, -9, 44, 9, 7, 'd');
      for (let i = 0; i < 7; i += 1) { const x = -34 + i * 12; g.paint(INK.cream, 'enamel').lathe(x, 9, -1, [[4.6, 0], [4, 2], [4.4, 4], [4, 4], [3.8, 2]], fine ? 14 : 7).paint('#2c3233', 'plain').lathe(x, 10, -1, [[3.9, 0], [0, 0.02]], fine ? 14 : 7); if (fine) face(g.paint('#4c5654', 'sheet'), x - 4.8, 1, x + 4.8, 6.4, 7.06); }
    });
    // The bridge of pipes that ties them together: blue water, yellow gas, red for what must never leak.
    for (const [z, y] of [[-50, 9]] as const) { for (const [k, c] of [INK.blue, INK.yellow, INK.red].entries()) pipe(g, [[37, y, z + k * 2], [68 + k * 2, y, z + k * 2], [68 + k * 2, y, 30]], 0.75, c, fine); g.paint(INK.steel, 'enamel'); for (const x of [44, 56]) g.box(x - 0.4, 0, z - 1.6, x + 0.4, y - 0.8, z - 0.8, 'ud').box(x - 0.4, 0, z + 5, x + 0.4, y - 0.8, z + 5.8, 'ud').box(x - 0.5, y - 1.4, z - 1.6, x + 0.5, y - 0.8, z + 5.8, ''); for (const q of [-36, -20, -4, 12, 28]) g.box(66, 0, q - 0.4, 66.8, y - 0.8, q + 0.4, 'ud').box(73.4, 0, q - 0.4, 74.2, y - 0.8, q + 0.4, 'ud').box(66, y - 1.4, q - 0.5, 74.2, y - 0.8, q + 0.5, ''); }
    for (const x of [-140, -100, -16, 24, 64, 104, 144]) { if (fine) g.paint(INK.iron, 'enamel').bar([x, 0, 82], [x, 9, 82], 0.14, 4); bulb(lit, x, 9, 82.4, 0.55); }
  },
  dress: [...crew([['walks', -58, 78, 0, 0, 14], ['walks', -50, 88, 90, 0, 40], ['walks', -20, 87, 270, 0, 40], ['works', 96, 14, 90], ['walks', 60, 60, 0, 0, 20]]), ...grove('poplar', [[-150, 74], [-138, 76], [-126, 74], [10, 74], [22, 76], [34, 74], [46, 76]]), ...grove('neem', [[-90, 100], [-70, 104], [-30, 102], [0, 104], [60, 102], [80, 104]])],
  plumes: [-34, -10, 14, 38].map((x) => ({ x: 104 + x, y: 13, z: 37, size: 17, rise: 1.1, thick: 0.2, life: 11, many: 12, ink: [0.95, 0.95, 0.94] as const })),
};

// ---- The quay ---------------------------------------------------------------
/** What a box is painted: few colours, no names on them. */
const BOXES = ['#8a4a38', INK.oxide, INK.teal, INK.ochre, '#cbbfa4', INK.blue, '#a3402f'] as const;
/** Boxes of forty feet in a block, long along x: across, deep, high. `full` is how much of it is taken. Sides that touch a neighbour are left out. */
function stack(g: Solid, x: number, z: number, nx: number, nz: number, high: number, seed: number, full: number, fine: boolean): void {
  const rnd = chance(seed);
  const [L, W, H] = [12.2, 2.44, 2.6];
  const tall = Array.from({ length: nx * nz }, () => Math.max(0, Math.min(high, Math.round(high * full + rnd.span(-1.3, 1.1)))));
  const at = (i: number, k: number): number => (i < 0 || k < 0 || i >= nx || k >= nz ? 0 : tall[i * nz + k] as number);
  for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) {
    const h = at(i, k);
    const [cx, cz] = [x + (i - (nx - 1) / 2) * (L + 0.5), z + (k - (nz - 1) / 2) * (W + 0.06)];
    const inks = Array.from({ length: h }, () => rnd.of(BOXES));
    if (!fine && h > 0) { g.paint(inks[h - 1] as string, 'sheet').box(cx - L / 2, 0, cz - W / 2, cx + L / 2, h * H, cz + W / 2, `d${at(i, k - 1) >= h ? 'n' : ''}${at(i, k + 1) >= h ? 's' : ''}${at(i - 1, k) >= h ? 'w' : ''}${at(i + 1, k) >= h ? 'e' : ''}`); continue; }
    for (let q = 0; q < h; q += 1) g.paint(inks[q] as string, 'sheet').box(cx - L / 2, q * H, cz - W / 2, cx + L / 2, (q + 1) * H - 0.05, cz + W / 2, `d${q < h - 1 ? 'u' : ''}${at(i, k - 1) > q ? 'n' : ''}${at(i, k + 1) > q ? 's' : ''}${at(i - 1, k) > q ? 'w' : ''}${at(i + 1, k) > q ? 'e' : ''}`);
  }
}
/** Two hundred metres of quay. Its edge is at the front and the water before it. */
const quay: Piece = {
  name: 'Container quay, one length', w: 200, d: 172, near: 1200, most: 4700,
  // A berth for one feeder ship, as at a middling port: crane rails thirty metres apart, stacks six rows wide under a crane that walks on tyres, a siding behind.
  draw(g, fine, lit) {
    flat(g.paint('#a79d8c', 'concrete'), -100, -85, 100, 85, 0.05);
    g.paint('#8d8372', 'concrete').box(-100, -9, 83, 100, 0.05, 85, 'dun');
    g.paint(INK.yellow, 'enamel'); flat(g, -100, 81.6, 100, 82.4, 0.09);
    g.paint('#1f1e1d', 'plain'); for (let x = -96; x < 100; x += fine ? 12 : 48) g.box(x - 0.8, -2.4, 85, x + 0.8, -0.2, 85.9, 'n');
    if (fine) { g.paint(INK.iron, 'enamel'); for (let x = -90; x < 100; x += 24) g.lathe(x, 0.05, 83, [[0.35, 0], [0.3, 0.5], [0.55, 0.6], [0.5, 0.8], [0, 0.85]], 7); }
    // Two rails for the great cranes, and lanes for the lorries between.
    g.paint('#6d625a', 'enamel'); for (const z of [79, 49]) g.box(-100, 0.05, z - 0.12, 100, 0.16, z + 0.12, 'dew');
    g.paint(INK.cream, 'plain'); for (const z of [54, 58.5, 63, 67.5]) for (let x = -98; x < 98; x += fine ? 14 : 200) flat(g, x, z - 0.09, x + (fine ? 8 : 196), z + 0.09, 0.08);
    // Three blocks of boxes, each under its own crane.
    for (const [r, z] of [26, -4, -34].entries()) {
      stack(g, -50, z, 6, 6, 4, 11 + r, 0.72, fine); stack(g, 46, z, 7, 6, 4, 31 + r, [0.5, 0.8, 0.62][r] as number, fine);
      const x = [-66, 40, -20][r] as number;
      both(g, lit, x, z, 0, () => {
        g.paint(INK.teal, 'enamel');
        for (const a of [-4.6, 4.6]) { for (const b of [-11.4, 11.4]) g.beam([a, 1.2, b], [a, 17, b], 0.8, 0.8); g.box(a - 0.7, 17, -13, a + 0.7, 18.8, 13, ''); }
        for (const b of [-11.4, 11.4]) g.beam([-6, 1.3, b], [6, 1.3, b], 1, 1);
        g.paint(INK.yellow, 'enamel').box(-5, 18.8, 1, 5, 20.6, 6, 'd').paint('#cbbfa4', 'enamel').box(-1.6, 14.6, -4, 1.6, 17, -1.6, '');
        if (fine) { g.paint('#1f1e1d', 'plain'); for (const a of [-5, -2.6, 2.6, 5]) for (const b of [-11.4, 11.4]) g.within(a, 0.75, b, 0, () => g.lathe(0, -0.3, 0, [[0, 0], [0.75, 0], [0.75, 0.6], [0, 0.6]], 8), 90); g.paint('#2a2725', 'plain').bar([-3, 18, 3], [-3, 12.6, 3], 0.05, 3).bar([3, 18, 3], [3, 12.6, 3], 0.05, 3); }
        g.paint(BOXES[r + 1] as string, 'sheet').box(-6.1, 9.6, 1.8, 6.1, 12.2, 4.2, '');
        for (const a of [-4.6, 4.6]) bulb(lit, a, 16.6, 0, 0.5);
      });
    }
    // The siding: boxes go inland by train.
    rails(g, -100, 100, -62, fine); rails(g, -100, 100, -68, fine);
    for (let i = 0; i < 9; i += 1) { const x = -78 + i * 14.4; g.paint('#5a3428', 'enamel').box(x - 6.8, 0.9, -63.4, x + 6.8, 1.4, -60.6); if (i !== 4 && i !== 7) g.paint(BOXES[(i * 3) % 7] as string, 'sheet').box(x - 6.1, 1.4, -63.2, x + 6.1, 4, -60.8, 'd'); }
    // The house of the dockers: canteen, showers, the board where work is shared out.
    both(g, lit, 66, -78, 0, () => { front(g, lit, 0, 5, { w: 50, y: 0, floors: 2, storey: 3.5, bays: 14, colour: '#c98a5a', share: 0.7, seed: 4 }); g.paint('#c98a5a', 'plaster').box(-25, 0, -5, 25, 7, 5, 'sud'); g.paint(INK.cream, 'plaster').box(-25.6, 7, -5.6, 25.6, 7.7, 5.6, ''); });
    for (const x of [-90, -8, 92]) for (const z of [44, -52]) { g.paint(INK.steel, 'enamel').bar([x, 0, z], [x, 26, z], 0.35, fine ? 6 : 3); g.box(x - 1.8, 26, z - 0.5, x + 1.8, 26.8, z + 0.5, ''); bulb(lit, x, 25.7, z, 1.1, '#f0d090'); }
  },
  dress: crew([['signals', -10, 74, 0], ['works', 14, 76, 40], ['walks', 60, 72, 90, 0, 24], ['walks', -60, 46, 90, 0, 30], ['works', -30, -56, 180], ['walks', 66, -70, 90, 0, 20]]),
};
/** The crane between ship and quay. It stands on two rails thirty metres apart; the front one is at z = 0, and its arm reaches out over the water to the south. */
const quayCrane: Piece = {
  name: 'Quay crane', w: 28, d: 104, near: 1500,
  // Sized on a crane for ships fifteen boxes wide: 45 metres of reach over the water, 34 under the hook.
  draw(g, fine, lit) {
    const Y = 38;
    g.paint(INK.red, 'enamel');
    for (const x of [-9, 9]) {
      for (const z of [0, -30]) g.beam([x, 1.6, z], [x, Y, z], 1.6, 1.6);
      g.beam([x, 1.4, 2], [x, 1.4, -32], 0.4, 0.4);
      g.beam([x, 14, 0], [x, 14, -30], 1.4, 1.6).beam([x, 14, -30], [x, Y, 0], 0.9, 0.9);
      // The top of the frame, from which the arm hangs.
      g.beam([x, Y, 0], [x * 0.3, 60, -2], 1.3, 1.3);
      g.beam([x, Y, -30], [x * 0.3, 60, -2], 0.8, 0.8);
      g.beam([x * 0.36, Y + 1, 48], [x * 0.36, Y + 1, -46], 1.5, 2.4);
    }
    for (const z of [0, -30]) g.beam([-9, 14, z], [9, 14, z], 1.4, 1.6).beam([-9, Y, z], [9, Y, z], 1.4, 1.8);
    g.beam([-3, 60, -2], [3, 60, -2], 1.2, 1.4);
    for (const z of fine ? [47, 36, 24, 12, -14, -24, -36, -45] : [47, -45]) g.beam([-3.2, Y + 1, z], [3.2, Y + 1, z], 0.7, 1.4);
    g.paint(INK.cream, 'enamel'); for (const s of [-1, 1]) g.bar([s * 2.8, 60, -2], [s * 3.2, Y + 2, 44], 0.28, 4).bar([s * 2.8, 60, -2], [s * 3.2, Y + 2, 22], 0.28, 4).bar([s * 2.8, 60, -2], [s * 3.2, Y + 2, -40], 0.28, 4);
    // Bands on the arm, so that ships and birds see it.
    for (const z of [45, 39]) g.paint(INK.cream, 'enamel').box(-4.1, Y - 0.3, z - 1.4, 4.1, Y + 2.3, z + 1.4, 'ud');
    g.paint(INK.cream, 'enamel').box(-5.4, Y + 2.2, -36, 5.4, Y + 8.4, -22, ''); flat(g.paint(INK.oxide, 'sheet'), -5.8, -36.4, 5.8, -21.6, Y + 8.45);
    // The trolley, the driver's cabin under it, and a box on its way.
    g.paint(INK.yellow, 'enamel').box(-4.4, Y - 1.4, 14, 4.4, Y - 0.2, 21, ''); g.paint('#27343a', 'enamel').box(4.6, Y - 5, 15, 7, Y - 1.6, 18.4, '');
    g.paint('#2a2725', 'plain'); for (const a of [-4, 4]) for (const b of [16.4, 18.6]) g.bar([a, Y - 1.4, b], [a, 22.6, b], 0.06, 3);
    g.paint(INK.yellow, 'enamel').box(-6, 21.8, 16.3, 6, 22.6, 18.7, ''); g.paint(INK.teal, 'sheet').box(-6.1, 19.1, 16.3, 6.1, 21.7, 18.7, '');
    if (fine) {
      g.paint('#1f1e1d', 'plain'); for (const x of [-9, 9]) for (const z of [0, -30]) for (const a of [-3, -1, 1, 3]) g.within(x + a, 0.65, z, 0, () => g.lathe(0, -0.25, 0, [[0, 0], [0.6, 0], [0.6, 0.5], [0, 0.5]], 8), 90);
      g.paint(INK.steel, 'enamel'); for (let k = 0; k < 6; k += 1) { const [a, b] = k % 2 ? [-28, -22] : [-22, -28]; g.beam([10.4, 2 + k * 6, a], [10.4, 8 + k * 6, b], 0.9, 0.16); }
    }
    g.paint(INK.oxide, 'enamel'); for (const x of [-9, 9]) for (const z of [0, -30]) g.box(x - 4, fine ? 0.9 : 0, z - 0.7, x + 4, 2, z + 0.7, '');
    for (const z of [46, 26, 6, -20]) for (const s of [-1, 1]) bulb(lit, s * 4.4, Y - 0.8, z, 0.5, '#f0d090');
    bulb(lit, 0, 61.4, -2, 0.6, '#c02a14'); bulb(lit, 0, 14, 1, 0.7, '#f0d090');
  },
};
/** A ship for boxes, her bow to +z and her water line at nought. */
const boxShip: Piece = {
  name: 'Container ship, a feeder', w: 28, d: 171, near: 1500, afloat: true, most: 4400,
  // Sized on the feeders of about 1,700 boxes: 170 metres by 27, five high on deck.
  draw(g, fine, lit) {
    const [half, n] = [85, fine ? 24 : 9];
    const beam = (v: number): number => 13.6 * Math.min(1, ((1 - v) * 5) ** 0.62) * Math.min(1, 0.84 + v * 3);
    const sheer = (q: number): number => Math.max(0, q - 0.88) * 26;
    for (const [y0, y1, c, k0, k1] of [[-1, 2.2, '#7a2a22', 0.9, 0.95], [2.2, 9.6, '#26415a', 0.95, 1]] as const) {
      g.paint(c, 'enamel');
      for (const d of [1, -1]) g.sheet(n, 1, (u, v) => { const q = d === 1 ? 1 - u : u; return [d * beam(q) * (k0 + (k1 - k0) * v), y0 + (y1 - y0) * v + (v > 0.5 && y1 > 5 ? sheer(q) : 0), -half + q * half * 2 * (v > 0.5 ? 1 : 0.985)]; }, half * 2, y1 - y0);
      g.quad([beam(0) * k0, y0, -half], [-beam(0) * k0, y0, -half], [-beam(0) * k1, y1, -half], [beam(0) * k1, y1, -half]);
    }
    g.paint('#8d4a38', 'enamel').sheet(n, 1, (u, v) => [(v - 0.5) * 2 * beam(u), 9.5 + sheer(u), -half + u * half * 2], half * 2, 27);
    g.paint(INK.cream, 'enamel').box(-12.6, 9.5, -74, 12.6, 13, -60, 'd').box(-9.6, 13, -73, 9.6, 29, -62, 'd').box(-13.6, 29, -70, 13.6, 32, -62.4, '');
    g.paint('#27343a', 'enamel').box(-13.65, 30, -70.05, 13.65, 31.4, -62.35, 'ud').paint(INK.red, 'enamel').box(-3, 29, -74, 3, 36, -70.6, 'd').paint(INK.cream, 'enamel').box(-3.05, 32.4, -74.05, 3.05, 34, -70.55, 'ud');
    if (fine) { g.paint('#27343a', 'enamel'); for (const y of [14.2, 17, 19.8, 22.6, 25.4]) g.box(-9.65, y, -73.05, 9.65, y + 1, -61.95, 'ud'); g.paint(INK.cream, 'enamel').bar([0, 32, -66], [0, 41, -66], 0.22, 5, 0.1).bar([0, 9.5 + sheer(0.96), 78], [0, 24, 78], 0.2, 5); }
    lit.within(0, 0, -62, 0, () => { for (const y of [14.2, 17, 19.8, 22.6, 25.4]) shine(lit, -8.4, y, 8.4, y + 1, 0.02, 8); });
    for (const s of [-1, 1]) lit.within(s * 9.6, 0, -67.5, s > 0 ? -90 : 90, () => { for (const y of [14.2, 17, 19.8, 22.6, 25.4]) shine(lit, -4.8, y, 4.8, y + 1, 0.02, 5); });
    // Nine bays of boxes, ten abreast, fewer at the bow and one half cleared.
    const rnd = chance(77);
    for (let b = 0; b < 9; b += 1) {
      const z = -51 + b * 13.4;
      const wide = Math.floor((beam((z + 6 + half) / (half * 2)) * 2 - 1) / 2.6);
      for (let i = 0; i < wide; i += 1) {
        const x = (i - (wide - 1) / 2) * 2.6;
        const h = Math.max(1, (b === 4 ? (i < wide / 2 ? 1 : 3) : b > 7 ? 3 : 4) + (rnd.odds(0.5) ? -1 : 0));
        const y = 10.4 + (b > 7 ? sheer(0.95) * 0.5 : 0);
        if (fine) for (let q = 0; q < h; q += 1) g.paint(rnd.of(BOXES), 'sheet').box(x - 1.22, y + q * 2.6, z - 6.1, x + 1.22, y + (q + 1) * 2.6 - 0.05, z + 6.1, q < h - 1 ? 'ud' : 'd'); else g.paint(rnd.of(BOXES), 'sheet').box(x - 1.22, y, z - 6.1, x + 1.22, y + h * 2.6, z + 6.1, 'd');
      }
    }
    for (const z of [-44.3, -4.1, 36.1]) bulb(lit, 0, 22, z, 0.4, '#d8c08a');
    bulb(lit, 0, 41, -66, 0.4, '#d8c08a'); bulb(lit, 0, 24, 78, 0.4, '#d8c08a');
  },
  plumes: [{ x: 0, y: 36, z: -72, size: 22, rise: 1.1, thick: 0.12, life: 15, many: 12, ink: [0.42, 0.4, 0.38] }],
};

/** Where engines and wagons are made whole again. */
const repair: Piece = {
  name: 'Railway repair shop', w: 170, d: 130, near: 1200, most: 4400,
  // Sized on the older railway shops of India such as Jhansi: brick naves of about 100 metres under a saw roof whose glass looks north, and a table on rails that moves an engine sideways from track to track.
  draw(g, fine, lit) {
    flat(g.paint('#8d8172', 'ballast'), -85, -65, 85, 65, 0.03);
    const [W, D, H, n] = [112, 56, 9.5, 7];
    const bay = W / n;
    both(g, lit, -22, -30, 0, () => {
      g.paint('#9a5a43', 'brick').box(-W / 2, 0, -D / 2, W / 2, H, D / 2, 'ud');
      for (let i = 0; i < 7; i += 1) {
        // Each tooth: a red slope to the south and glass to the north, so that the light in the hall never blinds.
        const [z1, z0] = [D / 2 - i * 8, D / 2 - (i + 1) * 8];
        g.paint(INK.oxide, 'sheet').quad([-W / 2, H, z1], [W / 2, H, z1], [W / 2, H + 4.4, z0 + 1.2], [-W / 2, H + 4.4, z0 + 1.2]);
        g.paint('#6f8c90', 'panes').quad([W / 2, H, z0], [-W / 2, H, z0], [-W / 2, H + 4.4, z0 + 1.2], [W / 2, H + 4.4, z0 + 1.2]);
        for (let k = 0; k < 14; k += 1) if (hash2(k, i, 8) < 0.8) { const x = -W / 2 + k * 8; lit.paint('#a87a3a', 'lamp').quad([x + 7.7, H + 0.3, z0 + 0.02], [x + 0.3, H + 0.3, z0 + 0.02], [x + 0.3, H + 4.1, z0 + 1.06], [x + 7.7, H + 4.1, z0 + 1.06]); }
        for (const s of [1, -1]) g.within((s * W) / 2, 0, 0, s > 0 ? -90 : 90, () => { const [a, b, p] = s > 0 ? [-z1, -z0, -z0 - 1.2] : [z0, z1, z0 + 1.2]; g.paint('#9a5a43', 'brick').tri([a, H, 0], [b, H, 0], [p, H + 4.4, 0]); });
        if (fine) g.paint(INK.cream, 'enamel').box(-W / 2, H + 4.3, z0 + 1, W / 2, H + 4.6, z0 + 1.5, 'd');
      }
      // Seven doors, an engine wide, with round heads.
      for (let i = 0; i < n; i += 1) {
        const x = -W / 2 + (i + 0.5) * bay;
        const open = i === 1 || i === 4;
        const z = D / 2 + 0.06;
        const m = fine ? 8 : 4;
        const arch = (r: number, y: number, q: number, to: Solid): void => { for (let k = 0; k < m; k += 1) { const [a, b] = [(Math.PI * k) / m, (Math.PI * (k + 1)) / m]; to.tri([x, y, q], [x + Math.cos(a) * r, y + Math.sin(a) * r * 0.62, q], [x + Math.cos(b) * r, y + Math.sin(b) * r * 0.62, q]); } };
        g.paint(INK.cream, 'plaster'); arch(3.7, 5, z, g); face(g, x - 3.7, 0, x + 3.7, 5, z);
        g.paint(open ? '#231d1a' : INK.teal, open ? 'plain' : 'wood', { open: open ? 0.35 : 1 }); arch(3, 5, z + 0.05, g); face(g, x - 3, 0, x + 3, 5, z + 0.05);
        if (open) { lit.paint('#9a6428', 'lamp'); arch(2.9, 5, z + 0.08, lit); face(lit, x - 2.9, 0.3, x + 2.9, 5, z + 0.08); }
        else if (fine) { g.paint('#5f7f84', 'panes'); face(g, x - 2.2, 3, x - 0.3, 4.6, z + 0.09); face(g, x + 0.3, 3, x + 2.2, 4.6, z + 0.09); }
        figures(g.paint(INK.cream, 'plain'), i + 1, x, 8.3, 1.1, D / 2 + 0.05);
        if (fine) g.paint('#874c38', 'brick').box(x - bay / 2 - 0.5, 0, D / 2, x - bay / 2 + 0.5, H + 0.6, D / 2 + 0.6, 'nd');
      }
      round(g, W, D, 'new', (s) => lit.within(s.x, 0, s.z, s.turn, () => { const m = Math.round(s.span / 8); for (let i = 0; i < m; i += 1) { const x = -s.span / 2 + (i + 0.5) * (s.span / m); face(g.paint('#5f7f84', 'panes'), x - 1.7, 2.4, x + 1.7, 7.4, 0.06); if (hash2(i, 3, 4) < 0.6) shine(lit, x - 1.7, 2.4, x + 1.7, 7.4, 0.06, 1); } }));
    });
    // The pit with the table that moves sideways, an engine on it.
    flat(g.paint('#5f564b', 'concrete'), -80, 4, 38, 26, 0.06); g.paint('#6d625a', 'enamel'); for (const z of [7, 15, 23]) g.box(-80, 0.06, z - 0.1, 38, 0.2, z + 0.1, 'dew');
    both(g, lit, -46, 15, 0, () => {
      g.paint(INK.yellow, 'enamel').box(-3, 0.2, -11, 3, 0.8, 11, '').box(3, 0.2, 5, 6.4, 1, 10, 'd').paint(INK.cream, 'enamel').box(3.4, 1, 6, 6, 3.6, 9, 'd');
      g.paint(INK.red, 'enamel').box(-1.5, 1.8, -9, 1.5, 4.8, 9, '').paint(INK.cream, 'enamel').box(-1.54, 2.9, -9.04, 1.54, 3.4, 9.04, 'ud').paint('#27343a', 'enamel').box(-1.52, 3.7, 6.4, 1.52, 4.5, 9.05, 'udn').paint('#4a4743', 'enamel').box(-1.2, 0.9, -8, 1.2, 1.8, -3, 'd').box(-1.2, 0.9, 3, 1.2, 1.8, 8, 'd').box(-1, 4.8, -5, 1, 5.3, 2, 'd');
    });
    // Tracks run on to the front, as many as there are doors.
    for (let i = 0; i < n; i += 1) { const x = -22 - W / 2 + (i + 0.5) * bay; if (x < 38) { g.within(x, 0, 45, 90, () => rails(g, -19, 19, 0, fine && i % 2 === 0)); } }
    // An open yard with a gantry: a body hangs while its wheels are seen to.
    both(g, lit, 60, -22, 0, () => {
      flat(g.paint('#a39a8a', 'concrete'), -20, -38, 20, 38, 0.06);
      g.within(-6, 0, 0, 90, () => rails(g, -38, 38, 0, fine));
      g.paint(INK.yellow, 'enamel'); for (const z of [-7, 9]) { for (const x of [-15, 15]) g.beam([x, 0.4, z - 2.4], [x, 12, z], 0.6, 0.6).beam([x, 0.4, z + 2.4], [x, 12, z], 0.6, 0.6); g.box(-16, 12, z - 0.8, 16, 13.8, z + 0.8, ''); }
      g.paint('#2a2725', 'plain'); for (const z of [-7, 9]) g.bar([-6, 12, z], [-6, 8.6, z], 0.12, 3);
      g.paint(INK.teal, 'enamel').box(-7.5, 5, -10, -4.5, 8.4, 12, '').paint(INK.cream, 'enamel').box(-7.54, 6.1, -10.04, -4.46, 6.6, 12.04, 'ud');
      for (const z of [-7, 9]) { g.paint('#4a4743', 'enamel').box(-7.2, 0.6, z - 2.2, -4.8, 1.5, z + 2.2, ''); }
      // Wheels in rank, bright at the rim where they have been turned.
      for (let k = 0; k < (fine ? 12 : 6); k += 1) { const [x, z] = [6 + (k % 2) * 6, -30 + Math.floor(k / 2) * 3]; g.paint('#4a4743', 'enamel').bar([x - 1.2, 0.6, z], [x + 1.2, 0.6, z], 0.1, 4); for (const s of [-0.85, 0.85]) drum(g, x + s, 0.6, z, 'x', 0.55, 0.16, k < 6 ? '#b9bdbb' : INK.rust, fine ? 10 : 5, k < 6 ? '#8b8f8f' : INK.rust); }
      for (const [k, z] of [20, 27].entries()) g.paint(k ? INK.rust : '#4a4743', 'enamel').box(5, 0.2, z - 2, 14, 1.4, z + 2, '');
      for (const x of [-17, 17]) bulb(lit, x, 12.6, 1, 0.5);
    });
    // The water tower and the house where the apprentices learn.
    g.paint('#9a5a43', 'brick').lathe(70, 0, 48, [[4.4, 0], [3.6, 15]], fine ? 12 : 6).paint(INK.teal, 'enamel').lathe(70, 15, 48, [[5.2, 0], [5.2, 6], [0, 8]], fine ? 14 : 7);
    both(g, lit, 40 + 6, 48, 0, () => { front(g, lit, 0, 6, { w: 28, y: 0, floors: 2, storey: 3.8, bays: 7, colour: '#c9925e', share: 0.6 }); g.paint('#c9925e', 'plaster').box(-14, 0, -6, 14, 7.6, 6, 'sud'); g.paint(INK.oxide, 'sheet').quad([-14.6, 7.5, 6.8], [14.6, 7.5, 6.8], [14.6, 10.4, 0], [-14.6, 10.4, 0]).quad([14.6, 7.5, -6.8], [-14.6, 7.5, -6.8], [-14.6, 10.4, 0], [14.6, 10.4, 0]); for (const s of [1, -1]) g.within(s * 14, 0, 0, s > 0 ? -90 : 90, () => g.paint('#c9925e', 'plaster').tri([-6, 7.6, 0], [6, 7.6, 0], [0, 10.3, 0])); });
    for (const x of [-78, -40, 0, 34]) { if (fine) g.paint(INK.iron, 'enamel').bar([x, 0, 28.6], [x, 9, 28.6], 0.13, 4); bulb(lit, x, 9, 28.6, 0.5); }
  },
  dress: [...crew([['signals', -40, 22, 90], ['works', 57, -20, 90], ['works', 64, -28, 0], ['carries', 20, 30, 90, 0, 26], ['walks', -20, 34, 270, 0, 30], ['walks', 46, 58, 90, 0, 18]]), ...grove('neem', [[24, 56], [80, 36, 0.8], [58, 60, 0.8]])],
};

export const HEAVY = { steel, fab, quay, quayCrane, boxShip, repair } as const satisfies Record<string, Piece>;
export type HeavyName = keyof typeof HEAVY;
