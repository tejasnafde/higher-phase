// The houses that give hours back: where one eats, is minded, healed, taught,
// and where things are decided. Each has one form that tells it apart from the
// air, and none has a monument before it.
import { hash2 } from '../chance';
import type { Solid } from '../solid';
import { bulb, crew, deck, face, flat, front, gable, grove, INK, round, shine, tables, tool, vault, washing, type Piece } from './campaign';

const near = 560;
/** Glass between posts, from end to end of a face. */
function glassWall(g: Solid, lit: Solid, w: number, y0: number, y1: number, n: number, fine: boolean, z = 0, post: string = INK.cream): void {
  face(g.paint('#5f7f84', 'panes'), -w / 2, y0, w / 2, y1, z);
  shine(lit, -w / 2, y0 + 0.1, w / 2, y1 - 0.1, z, n, '#a07036');
  if (fine) { g.paint(post, 'plaster'); for (let i = 0; i <= n; i += 1) g.box(-w / 2 + (i * w) / n - 0.12, y0, z, -w / 2 + (i * w) / n + 0.12, y1, z + 0.25, 'nud'); }
}

/** A kitchen for five thousand dinners: the eating hall in a half round of glass, the kitchen behind it under its row of hoods. After the factory kitchens of Leningrad, 1929 to 1931. 54 metres by 40. */
const kitchen: Piece = {
  name: 'Common kitchen', w: 62, d: 50, near, most: 3400,
  draw(g, fine, lit) {
    flat(g.paint('#b9a68a', 'paving'), -30, -24, 30, 25, 0.05);
    // The kitchen: a long white block with tall hoods in ochre, seen from every street.
    g.within(0, 0, -13, 0, () => lit.within(0, 0, -13, 0, () => {
      g.paint('#eadfc6', 'plaster').box(-25, 0, -8, 25, 8, 8, 'ud');
      round(g, 50, 16, 'nw', (s) => lit.within(s.x, 0, s.z, s.turn, () => { for (let i = 0; i < Math.floor(s.span / 5); i += 1) { const x = -s.span / 2 + 2.5 + i * 5; face(g.paint('#5f7f84', 'panes'), x - 1.8, 3.6, x + 1.8, 6.6, 0.05); shine(lit, x - 1.8, 3.6, x + 1.8, 6.6, 0.05, 2, '#a07036'); } }));
      deck(g, 50, 16, 8, 0.6, '#eadfc6', 'plaster');
      for (let i = 0; i < 5; i += 1) { const x = -18 + i * 9; g.paint('#c8843a', 'enamel').lathe(x, 8, -2, [[2.6, 0], [1.1, 2.4], [1.1, 6.6]], fine ? 12 : 6).paint(INK.iron, 'enamel').lathe(x, 14.6, -2, [[1.7, 0], [0, 0.9]], fine ? 12 : 6); }
      for (const x of [-16, 0, 16]) { g.paint(INK.teal, 'sheet'); g.within(x, 0, -8, 180, () => face(g, -2, 0.8, 2, 4, 0.08)); }
      g.paint(INK.concrete, 'concrete').box(-22, 0, -11, 22, 0.9, -8);
    }));
    // The eating hall: two floors, a half circle to the sun.
    const n = fine ? 22 : 10;
    const [cx, cz, r] = [-4, -5, 19];
    const arc = (rr: number, y0: number, y1: number): void => { g.sheet(n, 1, (u, v) => { const a = Math.PI * (1 - u); return [cx + Math.cos(a) * rr, y0 + (y1 - y0) * v, cz + Math.sin(a) * rr]; }, Math.PI * rr, y1 - y0); };
    arc(r, 0, 0.01);
    for (const [y0, y1] of [[0.8, 4.2], [5.6, 9]] as const) { g.paint('#5f7f84', 'panes'); arc(r - 0.25, y0, y1); }
    g.paint('#eadfc6', 'plaster'); arc(r, 0, 0.8); arc(r, 4.2, 5.6); arc(r + 0.35, 9, 10.4);
    g.paint(INK.red, 'enamel'); arc(r + 0.08, 4.6, 5.2);
    const cap = (rr: number, y: number): void => { for (let i = 0; i < n; i += 1) { const [a, b] = [Math.PI * (i / n), Math.PI * ((i + 1) / n)]; g.tri([cx, y, cz], [cx + Math.cos(b) * rr, y, cz + Math.sin(b) * rr], [cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr]); } };
    // Round roof lights over the long tables.
    g.paint('#a89a84', 'terrace'); cap(r + 0.35, 10.1);
    for (const [x, z] of [[-14, 1], [-4, 1], [6, 1], [-9, 7], [1, 7]] as const) { g.paint('#a9bfc0', 'panes').lathe(cx + 4 + x, 10.1, z, [[1.5, 0], [1.5, 0.6], [0, 1.1]], fine ? 12 : 6); lit.paint('#a07036', 'lamp').lathe(cx + 4 + x, 10.2, z, [[1.62, 0], [1.62, 0.66], [0, 1.24]], 12); }
    lit.paint('#a07036', 'lamp');
    for (const [y0, y1] of [[1, 4], [5.8, 8.8]] as const) for (let i = 0; i < 20; i += 1) { const [a, b] = [Math.PI * (1 - (i + 0.08) / 20), Math.PI * (1 - (i + 0.92) / 20)]; lit.quad([cx + Math.cos(a) * r, y0, cz + Math.sin(a) * r], [cx + Math.cos(b) * r, y0, cz + Math.sin(b) * r], [cx + Math.cos(b) * r, y1, cz + Math.sin(b) * r], [cx + Math.cos(a) * r, y1, cz + Math.sin(a) * r]); }
    if (fine) { g.paint('#eadfc6', 'plaster'); for (let i = 0; i <= 11; i += 1) { const a = (Math.PI * i) / 11; g.block(cx + Math.cos(a) * r, 0, cz + Math.sin(a) * r, 0.35, 9, 0.35, 'ud'); } }
    // The stair tower where the round meets the straight.
    g.paint('#b5482f', 'plaster').box(16, 0, -5, 22, 14, 2, 'd'); g.within(19, 0, 2, 0, () => lit.within(19, 0, 2, 0, () => { face(g.paint('#5f7f84', 'panes'), -1, 3.4, 1, 12.8, 0.06); shine(lit, -1, 3.4, 1, 12.8, 0.06, 1, '#8a5e2c'); face(g.paint(INK.teal, 'wood'), -1.2, 0, 1.2, 2.8, 0.08); }));
    // A window where one takes dinner home.
    g.paint('#cf9f30', 'tarp').quad([22, 2.6, 2.4], [29, 2.6, 2.4], [29, 3.4, -4], [22, 3.4, -4]).paint('#eadfc6', 'plaster').box(22, 0, -4.4, 29, 3.4, -4);
    if (fine) { g.paint(INK.timber, 'wood'); for (const x of [25.4, 28.8]) g.bar([x, 0, 2.2], [x, 2.6, 2.2], 0.07, 4); }
    tables(g, 18, 9, 3, 4, fine); bulb(lit, 25.5, 2.5, 0, 0.3);
    for (let i = 0; i < 3; i += 1) g.paint('#6b4c36', 'soil').box(-29, 0, 2 + i * 6, -25.4, 0.35, 6.6 + i * 6).paint(['#6f8a44', '#88964a', '#5f7f3f'][i] as string, 'fodder').box(-28.7, 0.35, 2.3 + i * 6, -25.7, 0.8, 6.3 + i * 6);
  },
  dress: [...crew([['walks', 12, 20, 0, 0, 5], ['walks', 27, 5, 180], ['walks', 26, 6.2, 180], ['walks', 27.2, 7.2, 190], ['walks', -10, 19, 90, 0, 16]]), ...grove('neem', [[14, 21, 0.7], [29, 23, 0.7]])],
  plumes: [-18, 0, 18].map((x) => ({ x, y: 16, z: -15, size: 8, rise: 1, thick: 0.16, life: 12, many: 8, ink: [0.9, 0.9, 0.88] as const })),
};

/** Six rooms for twenty children each, one floor, every room with a door to its own garden, set like a hand round a court. After the open-air schools of the 1930s. 48 metres by 40. */
const creche: Piece = {
  name: 'Creche', w: 52, d: 44, near, most: 3400,
  draw(g, fine, lit) {
    flat(g.paint('#7a8a4c', 'grass'), -25, -21, 25, 21, 0.04); flat(g.paint('#c9b48e', 'paving'), -8, -10, 8, 21, 0.07);
    const washes = ['#c4683a', '#cf9f30', '#5f8a7c', '#4f7f9a', '#b5584a', '#8a9a56'];
    for (let i = 0; i < 6; i += 1) {
      const s = i < 3 ? -1 : 1;
      const z = -11.6 + (i % 3) * 11.6;
      const x = s * 15.4;
      const c = washes[i] as string;
      g.within(x, 0, z, 0, () => lit.within(x, 0, z, 0, () => {
        // Each room under a small vault of its own, open to the south.
        g.paint('#efe6d2', 'plaster').box(-5, 0, -4, 5, 3, -3.7).box(-5, 0, -3.7, -4.7, 3, 4, 'dn').box(4.7, 0, -3.7, 5, 3, 4, 'dn');
        g.within(0, 0, 3.6, 0, () => lit.within(0, 0, 3.6, 0, () => { glassWall(g, lit, 9.4, 0.1, 3, 4, fine); }));
        vault(g, 10.6, 9.4, 3, 1.5, fine ? 8 : 3, '#d8ccb2', 'concrete');
        for (const e of [1, -1]) g.within(e * 5.02, 0, 0, e > 0 ? -90 : 90, () => { g.paint(c, 'plaster').sheet(fine ? 8 : 4, 1, (u, v) => [(u - 0.5) * 9.4, 3 + v * Math.sin(Math.PI * u) * 1.5, 0], 9.4, 1.5); face(g, -4, 0, 4, 3, 0.01);
          // A window at the height of a child's eyes, round as a coin.
          if (fine) for (const [k, q] of [[-2.2, 0.9], [0, 1.2], [2, 0.8]] as const) g.within(k, q, 0.03, 0, () => g.paint('#efe6d2', 'plaster').lathe(0, 0, 0, [[0.55, 0], [0, 0.01]], 10).paint('#3d5358', 'panes').lathe(0, 0.015, 0, [[0.42, 0], [0, 0.01]], 10), 90); });
        // Sand, a hedge, a low table.
        g.paint('#d9bd84', 'soil').box(s * 7 - 1.6, 0, -1.6, s * 7 + 1.6, 0.25, 2);
        if (fine) g.paint('#6f7f42', 'fodder').box(s * 9.3 - 0.35, 0, -5, s * 9.3 + 0.35, 1, 5).paint(c, 'enamel').box(-1, 0.42, 5, 1, 0.48, 6, '');
      }));
    }
    // The room in the middle where all eat and sing, with the kitchen behind.
    g.within(0, 0, -14.5, 0, () => lit.within(0, 0, -14.5, 0, () => { g.paint('#efe6d2', 'plaster').box(-8.4, 0, -5.4, 8.4, 4.6, 5, 'ud'); g.within(0, 0, 5, 0, () => lit.within(0, 0, 5, 0, () => glassWall(g, lit, 15, 0.1, 4, 6, fine, 0.03))); gable(g, { w: 16.8, d: 10.4, y: 4.6, rise: 2.4, over: 1, roof: '#a04c36', made: 'sheet', wall: '#efe6d2', edge: '#efe6d2' }); }));
    // A slide, a frame to climb, and small linen in the wind.
    if (fine) { g.paint('#a3323a', 'enamel').beam([-3, 1.8, 6], [-3, 0.2, 9.2], 0.7, 0.08); g.paint(INK.timber, 'wood').box(-3.5, 0, 4.9, -2.5, 1.8, 6); g.paint('#2f5f7f', 'enamel'); for (const x of [2, 3.5, 5]) for (const z of [5, 6.5, 8]) g.bar([x, 0, z], [x, 1.9, z], 0.04, 3); for (const x of [2, 3.5, 5]) g.bar([x, 1.9, 5], [x, 1.9, 8], 0.04, 3).bar([2, 1, 5 + (x - 2)], [5, 1, 5 + (x - 2)], 0.04, 3); washing(g, -7.6, -0.4, 1.8, 14, 31); }
    g.paint('#efe6d2', 'plaster').box(-25, 0, 20.4, -4, 1, 20.8).box(4, 0, 20.4, 25, 1, 20.8);
  },
  dress: [...grove('neem', [[0, 1.5, 0.75], [-22, 18, 0.55], [22, 18, 0.55]]), ...[[-1.6, 9], [1, 11], [-5, 11.5], [4, 9.4], [-14, 0.6], [15, 12.4], [6, 13]].map(([x, z], i) => ({ key: i % 3 ? 'crew.walks' : 'person.womanWalks', x: x as number, z: z as number, turn: i * 70, size: i % 3 ? 0.58 : 1, colour: ['#cf9f30', '#a3323a', '#4f7f9a'][i % 3] as string }))],
};

/** A clinic for a district of thirty thousand: long wards under two roofs, one that keeps out the rain and one, high above, that keeps off the sun. For the hot belt of Africa. 58 metres by 40. */
const clinic: Piece = {
  name: 'Clinic, West Africa', w: 62, d: 44, near, most: 3300,
  draw(g, fine, lit) {
    flat(g.paint('#b58a62', 'soil'), -30, -21, 30, 21, 0.04);
    const ward = (z: number, w: number, x: number): void => { g.within(x, 0, z, 0, () => lit.within(x, 0, z, 0, () => {
      const EARTH = '#bd7a52';
      g.paint('#cfc0a2', 'concrete').box(-w / 2 - 2.6, 0, -6.4, w / 2 + 2.6, 0.35, 6.4);
      g.paint(EARTH, 'brick').box(-w / 2, 0.35, -4, w / 2, 3.6, 4, 'ud');
      const n = Math.round(w / 3.4);
      round(g, w, 8, 'sn', (s) => lit.within(s.x, 0, s.z, s.turn, () => { for (let i = 0; i < n; i += 1) { const a = -w / 2 + (i + 0.5) * 3.4; const c = ['#2f6f6a', '#d9a63a', '#2f5f7f'][i % 3] as string; if (i % 4 === 2) { face(g.paint(c, 'wood'), a - 0.6, 0.35, a + 0.6, 2.6, 0.04); continue; } face(g.paint('#4a5a56', 'panes'), a - 0.55, 1.1, a + 0.55, 2.9, 0.04); if (hash2(i, Math.round(z), 4) < 0.7) face(lit.paint('#8f8a6a', 'lamp'), a - 0.5, 1.15, a + 0.5, 2.85, 0.08); if (fine) for (const k of [-1, 1]) g.within(a + k * 0.62, 0, 0.05, k * -28, () => { face(g.paint(c, 'wood'), k > 0 ? 0 : -0.6, 1.1, k > 0 ? 0.6 : 0, 2.9); }); } }));
      // The ceiling of vaulted brick, and the great sheet that floats on its rods.
      vault(g, w, 8.2, 3.6, 0.9, fine ? 5 : 2, '#c98a62', 'brick');
      g.paint('#ddd6c2', 'sheet').sheet(1, fine ? 6 : 2, (u, v) => [(u - 0.5) * (w + 7), 6 + Math.sin(Math.PI * v) * 1.2, 7 - v * 14], w + 7, 15);
      g.paint('#8a8272', 'sheet', { open: 0.5 }).sheet(1, fine ? 6 : 2, (u, v) => [(u - 0.5) * (w + 7), 5.92 + Math.sin(Math.PI * v) * 1.2, -7 + v * 14], w + 7, 15);
      g.paint(INK.teal, 'enamel');
      for (let i = 0; i <= Math.round(w / 6); i += 1) for (const s of [-1, 1]) { const a = -w / 2 + (i * w) / Math.round(w / 6); if (fine) g.bar([a, 0.35, s * 5.6], [a, 6.3, s * 5.6], 0.09, 4).bar([a - 1.1, 6.3, s * 5.4], [a, 4.6, s * 5.6], 0.05, 3).bar([a + 1.1, 6.3, s * 5.4], [a, 4.6, s * 5.6], 0.05, 3); else if (i % 2 === 0) g.block(a, 0.35, s * 5.6, 0.2, 6, 0.2, 'ud'); }
    })); };
    ward(-13, 46, 0); ward(5, 26, -12);
    // The hall where one is seen first, open on all sides, with benches; the well with its panels; a room for births apart from the rest.
    g.paint('#cfc0a2', 'concrete').box(8, 0, -1, 24, 0.3, 11); g.paint(INK.teal, 'enamel'); for (const x of [9, 16, 23]) for (const z of [0, 10]) g.block(x, 0.3, z, 0.25, 3.6, 0.25, 'ud');
    g.within(16, 0, 5, 0, () => gable(g, { w: 16, d: 12, y: 3.9, rise: 1.8, over: 0.8, roof: '#c4683a', made: 'sheet', edge: '#ddd6c2' }));
    if (fine) { g.paint('#a97c4c', 'wood'); for (let k = 0; k < 4; k += 1) g.box(10, 0.7, 1 + k * 2.4, 21, 0.78, 1.5 + k * 2.4, ''); }
    for (const x of [12, 20]) bulb(lit, x, 3.5, 5, 0.3);
    g.paint(INK.concrete, 'concrete'); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) g.beam([26.6 + a * 1.7, 0, -4 + b * 1.7], [26.6 + a * 1.3, 8, -4 + b * 1.3], 0.3, 0.3); g.paint('#3b6a94', 'enamel').lathe(26.6, 8, -4, [[2.1, 0], [2.1, 2.6], [0, 3.3]], fine ? 12 : 6); g.paint('#33486e', 'panes').quad([22, 1, 19.6], [29, 1, 19.6], [29, 2.8, 16], [22, 2.8, 16]);
    // The car that fetches those who cannot walk.
    g.paint('#efe8d8', 'enamel').box(-3.4, 0.5, 14, 1.2, 2.5, 16, '').box(1.2, 0.5, 14, 2.8, 1.6, 16, '').paint(INK.teal, 'enamel').box(-3.42, 1.3, 13.98, 1.22, 1.6, 16.02, 'ud').paint('#1d1b19', 'plain'); for (const x of [-2.2, 1.6]) g.box(x - 0.4, 0, 13.96, x + 0.4, 0.75, 16.04, '');
  },
  dress: [...crew([['walks', 11, 13, 200], ['walks', 14, 14, 180], ['walks', -4, 13, 90, 0, 8], ['walks', 20, 14, 170]]), { key: 'person.sits', x: 13, z: 3.7, y: 0.3, colour: '#d49a3a' }, { key: 'person.sits', x: 16, z: 3.7, y: 0.3, colour: '#4f6a80' }, { key: 'person.sits', x: 18, z: 6.1, y: 0.3, colour: '#a8432f' }, ...grove('neem', [[-26, 14, 0.9], [4, 18, 0.75], [27, 6, 0.7]])],
};

/** A school for six hundred: two floors of rooms behind open galleries round a court with a tree, and a workshop. For the plains of South Asia. 56 metres by 44. */
const school: Piece = {
  name: 'School, South Asia', w: 60, d: 48, near, most: 4200,
  draw(g, fine, lit) {
    const [WALL, BAND] = ['#e3bf82', '#9a4a36'];
    flat(g.paint('#b99f7a', 'soil'), -29, -23, 29, 23, 0.04);
    const wing = (x: number, z: number, turn: number, w: number, floors: number): void => { g.within(x, 0, z, turn, () => lit.within(x, 0, z, turn, () => {
      const top = 0.4 + floors * 3.4;
      g.paint('#c4b698', 'concrete').box(-w / 2, 0, -4, w / 2, 0.4, 6.4);
      g.within(0, 0, -4, 180, () => lit.within(0, 0, -4, 180, () => { for (let f = 0; f < floors; f += 1) { const y = 0.4 + f * 3.4; face(g.paint(BAND, 'plaster'), -w / 2, y, w / 2, y + 1); face(g.paint(WALL, 'plaster'), -w / 2, y + 1, w / 2, y + 3.4); for (let i = 0; i < Math.floor(w / 3.6); i += 1) { const a = -w / 2 + 1.8 + i * 3.6; face(g.paint('#46585a', 'panes'), a - 1, y + 1.2, a + 1, y + 2.7, 0.05); if (hash2(i, f, 14) < 0.35) face(lit.paint('#a07a40', 'lamp'), a - 0.95, y + 1.25, a + 0.95, y + 2.65, 0.09); } } }));
      for (const e of [1, -1]) g.within((e * w) / 2, 0, 0, e > 0 ? -90 : 90, () => { face(g.paint(BAND, 'plaster'), -4, 0.4, 4, 1.4); face(g.paint(WALL, 'plaster'), -4, 1.4, 4, top); });
      for (let f = 0; f < floors; f += 1) {
        const y = 0.4 + f * 3.4;
        face(g.paint(BAND, 'plaster', { open: 0.75 }), -w / 2, y, w / 2, y + 1, 4); face(g.paint(WALL, 'plaster', { open: 0.7 }), -w / 2, y + 1, w / 2, y + 3.2, 4);
        g.paint('#c4b698', 'concrete').box(-w / 2 - 0.3, y + 3.1, -4.3, w / 2 + 0.3, y + 3.4, 6.8, f === floors - 1 ? 'd' : '');
        const n = Math.floor(w / 7.2);
        for (let i = 0; i < n; i += 1) { const a = -w / 2 + (i + 0.5) * (w / n); face(g.paint('#2f6f6a', 'wood'), a - 2.8, y + 0.05, a - 1.6, y + 2.2, 4.05); face(g.paint('#33413f', 'panes'), a - 0.7, y + 1.1, a + 2.6, y + 2.3, 4.05); if (hash2(i, f, 17) < 0.5) face(lit.paint('#a07a40', 'lamp'), a - 0.6, y + 1.15, a + 2.5, y + 2.25, 4.1); }
        // The gallery: posts, a wall of pierced brick to lean on.
        g.paint('#ead9b4', 'plaster'); const p = Math.floor(w / 3.6);
        for (let i = 0; i <= p; i += fine ? 1 : 3) g.box(-w / 2 + (i * w) / p - 0.17, y, 6, -w / 2 + (i * w) / p + 0.17, y + 3.1, 6.34, 'ud');
        if (f > 0) { face(g.paint('#b06a4a', 'panes'), -w / 2, y, w / 2, y + 0.95, 6.3); g.within(0, 0, 6.28, 180, () => face(g.paint('#8a5a44', 'panes', { open: 0.6 }), -w / 2, y, w / 2, y + 0.95)); }
      }
      flat(g.paint('#b98e6c', 'terrace'), -w / 2 - 0.3, -4.3, w / 2 + 0.3, 6.8, top + 0.02);
    })); };
    wing(0, -17, 0, 46, 2); wing(-22, 1, -90, 24, 2); wing(22, 1, 90, 24, 1);
    // The stair in the corner, with a tank over it and the hours painted on a round face.
    g.paint('#d8ccb0', 'plaster').box(-28, 0, -22, -22, 11.4, -15); g.paint('#26282a', 'enamel').post(-25, 11.4, -18.5, 1.4, 2, fine ? 10 : 6);
    g.within(-25, 9, -15, 0, () => { g.within(0, 0, 0, 0, () => { g.paint('#efe8d6', 'enamel').lathe(0, 0.05, 0, [[1.3, 0], [0, 0.01]], fine ? 16 : 8); }, 90); if (fine) { g.paint('#2a2422', 'enamel'); face(g, -0.05, 0, 0.05, 1, 0.1); face(g, 0, -0.05, 0.7, 0.05, 0.1); } });
    // The court: a platform round the tree, lines for games, a stage for whoever has something to say.
    g.paint('#c4b698', 'concrete').lathe(-3, 0, 1, [[3, 0], [3, 0.5], [0, 0.5]], fine ? 14 : 7);
    g.paint('#efe8d6', 'plain'); for (const [a, b, c, d] of [[4, -4, 13, -3.85], [4, 9, 13, 9.15], [4, -4, 4.15, 9], [12.85, -4, 13, 9], [4, 2.4, 13, 2.55]] as const) flat(g, a, b, c, d, 0.07);
    // The workshop, where hands learn too.
    g.within(8, 0, 17, 0, () => { g.paint(INK.teal, 'enamel'); for (const x of [-9, 0, 9]) for (const z of [-3.4, 3.4]) g.block(x, 0, z, 0.25, 3.8, 0.25, 'ud'); gable(g, { w: 19, d: 8, y: 3.8, rise: 1.5, over: 0.5, roof: '#a04c36', made: 'sheet', edge: '#ead9b4' }); tables(g, -6, 0.2, 2, 1, fine); tool(g, 'lathe', 6, 0, 0, 90, false); });
    g.paint(BAND, 'brick').box(-29, 0, 22, -14, 1.6, 22.4).box(-8, 0, 22, 29, 1.6, 22.4).paint('#ead9b4', 'plaster').box(-14.8, 0, 21.8, -14, 3, 22.6).box(-8, 0, 21.8, -7.2, 3, 22.6).box(-15.2, 3, 21.7, -6.8, 3.6, 22.7, '');
  },
  dress: [{ key: 'tree.pipal', x: -3, z: 1, y: 0.4, size: 0.62 }, ...[[6, 0], [8, 3], [10, -1], [11.6, 6], [7, 7], [-9, 8], [-10, 9.5], [-8, 10], [2, 6], [-6, -4], [-11, 18]].map(([x, z], i) => ({ key: i === 0 || i === 10 ? 'person.womanWalks' : 'crew.walks', x: x as number, z: z as number, turn: i * 57, size: i === 0 || i === 10 ? 1 : 0.74, colour: ['#4f6a80', '#d8d0bd', '#a8432f'][i % 3] as string, ...(i % 4 === 1 ? { walk: [5, 1.6, 0.3, 1.1] as const } : {}) }))],
};

/** Where the councils of a district meet: a round chamber of glass under a folded roof, so that whoever passes sees who is speaking, and a plain slab of rooms beside it. Seats for four hundred. 62 metres by 46. */
const council: Piece = {
  name: 'Council hall', w: 66, d: 50, near: 700, most: 3400,
  draw(g, fine, lit) {
    flat(g.paint('#b7a68a', 'paving'), -32, -24, 32, 25, 0.05);
    const [cx, cz, r] = [10, 1, 15];
    const n = fine ? 32 : 16;
    // Steps all round: no front row and no back door.
    for (let k = 0; k < 4; k += 1) g.paint(k % 2 ? '#cfc2a8' : '#c2b498', 'concrete').lathe(cx, k * 0.4, cz, [[r + 5.4 - k * 1.1, 0], [r + 5.4 - k * 1.1, 0.4], [r - 1, 0.4]], n);
    g.paint('#5f7f84', 'panes').lathe(cx, 1.6, cz, [[r - 1, 0], [r - 1, 8]], n);
    // Seen through the glass at night: the ring of seats, lit.
    lit.paint('#a8763a', 'lamp'); for (let i = 0; i < 24; i += 1) { const [a, b] = [((i + 0.06) / 24) * Math.PI * 2, ((i + 0.94) / 24) * Math.PI * 2]; for (const [y0, y1] of [[2, 5.1], [5.5, 9.2]] as const) lit.quad([cx + Math.cos(b) * (r - 0.9), y0, cz + Math.sin(b) * (r - 0.9)], [cx + Math.cos(a) * (r - 0.9), y0, cz + Math.sin(a) * (r - 0.9)], [cx + Math.cos(a) * (r - 0.9), y1, cz + Math.sin(a) * (r - 0.9)], [cx + Math.cos(b) * (r - 0.9), y1, cz + Math.sin(b) * (r - 0.9)]); }
    // Sixteen posts that lean outward, and the roof folded from one to the next like a fan.
    const m = 16;
    for (let i = 0; i < m; i += 1) {
      const at = (q: number, rr: number, y: number): readonly [number, number, number] => { const a = (q / m) * Math.PI * 2; return [cx + Math.cos(a) * rr, y, cz + Math.sin(a) * rr]; };
      g.paint('#eadfc8', 'plaster').beam(at(i, r - 0.2, 1.6), at(i, r + 2, 10), 0.45, 0.7);
      g.paint(i % 2 ? '#d6c8aa' : '#e2d5b8', 'concrete').quad(at(i + 0.5, r + 3.4, 12), at(i, r + 3.4, 9.6), at(i, 4.6, 14), at(i + 0.5, 4.6, 16)).quad(at(i + 1, r + 3.4, 9.6), at(i + 0.5, r + 3.4, 12), at(i + 0.5, 4.6, 16), at(i + 1, 4.6, 14));
      g.paint('#8a7f6a', 'concrete', { open: 0.5 }).quad(at(i, r + 3.4, 9.4), at(i + 0.5, r + 3.4, 11.8), at(i + 0.5, 4.6, 15.8), at(i, 4.6, 13.8)).quad(at(i + 0.5, r + 3.4, 11.8), at(i + 1, r + 3.4, 9.4), at(i + 1, 4.6, 13.8), at(i + 0.5, 4.6, 15.8));
      if (fine) g.paint(INK.red, 'enamel').quad(at(i + 0.5, r + 3.42, 11.7), at(i, r + 3.42, 9.3), at(i, r + 3.42, 9.7), at(i + 0.5, r + 3.42, 12.1)).quad(at(i + 1, r + 3.42, 9.3), at(i + 0.5, r + 3.42, 11.7), at(i + 0.5, r + 3.42, 12.1), at(i + 1, r + 3.42, 9.7));
    }
    g.paint('#a9bfc0', 'panes').lathe(cx, 13.6, cz, [[4.7, 0], [4.7, 2.6], [0, 4.6]], fine ? 16 : 8); lit.paint('#a8763a', 'lamp').lathe(cx, 13.7, cz, [[4.8, 0.6], [4.8, 2.7], [0, 4.8]], 16);
    // The rooms: complaints below, books and accounts above, open to anyone.
    g.within(-20, 0, -3, 0, () => lit.within(-20, 0, -3, 0, () => {
      round(g, 17, 36, 'snew', (s, k) => lit.within(s.x, 0, s.z, s.turn, () => { if (k === 'e' || k === 'w') front(g, lit, 0, 0, { w: s.span, y: 3.8, floors: 3, storey: 3.3, bays: 12, colour: '#e6d3a8', seed: k.charCodeAt(0), share: 0.5 }); else { face(g.paint('#a3432f', 'plaster'), -s.span / 2, 3.8, s.span / 2, 13.7); if (k === 's' && fine) { g.paint('#e9dcbc', 'enamel'); for (let q = 0; q < 5; q += 1) for (let p = 0; p <= q; p += 1) face(g, -5.6 + p * 2.3 , 11.9 - q * 1.7, -3.8 + p * 2.3, 13.1 - q * 1.7, 0.06); } } }));
      g.paint('#5f7f84', 'panes').box(-7, 0, -16.6, 7, 3.8, 16.6, 'ud'); lit.within(7, 0, 0, -90, () => shine(lit, -16, 0.4, 16, 3.4, 0, 10, '#a07036')); lit.within(0, 0, 16.6, 0, () => shine(lit, -6.4, 0.4, 6.4, 3.4, 0, 4, '#a07036'));
      g.paint('#cfc2a8', 'concrete').box(-8.6, 3.5, -18.1, 8.6, 3.85, 18.1, ''); for (let i = 0; i < 6; i += 1) for (const s of [-1, 1]) g.block(s * 7.9, 0, -15 + i * 6, 0.5, 3.5, 0.5, 'ud');
      deck(g, 17, 36, 13.7, 0.7, '#e6d3a8', 'plaster');
    }));
    g.paint('#cfc2a8', 'concrete').box(-11.6, 3.4, -3, -4, 3.8, 3, '');
    // A long wall for notices, read standing.
    g.paint('#cfc2a8', 'concrete').box(-8, 0, 21.4, 6, 2.6, 21.8); if (fine) for (let i = 0; i < 9; i += 1) { g.paint(['#efe8d6', '#cf9f30', '#efe8d6', '#a3432f'][i % 4] as string, 'plain'); face(g, -7.4 + i * 1.5, 0.9 + (i % 2) * 0.2, -6.4 + i * 1.5, 2.2, 21.84); }
    for (const x of [-10, 28]) { if (fine) g.paint(INK.iron, 'enamel').bar([x, 0, 20], [x, 6, 20], 0.09, 4); bulb(lit, x, 6, 20, 0.4); }
  },
  dress: [...crew([['walks', -4, 23, 180], ['walks', -1, 23.4, 175], ['walks', 3, 23, 190], ['walks', 20, 22, 270, 0, 14], ['walks', -9, 6, 0, 0, 12], ['walks', 26, -8, 0, 0, 14]]), ...grove('shisham', [[-29, 20, 0.7], [29, 21, 0.65], [30, -18, 0.8]])],
};

export const CIVIC = { kitchen, creche, clinic, school, council } as const satisfies Record<string, Piece>;
export type CivicName = keyof typeof CIVIC;
