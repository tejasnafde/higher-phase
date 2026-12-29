// Where people live. No region is a repaint of another: the north has steep
// roofs, brick and coloured plaster; West Africa builds for shade and wind, in
// screens, verandahs and earth; South Asia lives half of its day on the roof.
// Beside what is good stand what was made in need, and what was kept empty.
import { chance, hash2 } from '../chance';
import type { Solid } from '../solid';
import { bulb, deck, face, flat, front, gable, INK, lamp, round, shine, tables, washing, type Piece } from './campaign';

const near = 480;
/** A real window in a wall that looks to +z of the frame: a frame round it, glass, a bar. */
export function pane(g: Solid, lit: Solid | null, x: number, y: number, w: number, h: number, frame: string, fine: boolean, z = 0, i = 1): void {
  if (fine) face(g.paint(frame, 'plaster'), x - w / 2 - 0.13, y - 0.13, x + w / 2 + 0.13, y + h + 0.13, z + 0.04);
  face(g.paint('#36454a', 'panes', { open: 0.75 }), x - w / 2, y, x + w / 2, y + h, z + 0.07);
  if (fine) face(g.paint(frame, 'plaster'), x - 0.05, y, x + 0.05, y + h, z + 0.09);
  if (lit && hash2(Math.round(x * 3) + i, Math.round(y * 5), 12) < 0.5) face(lamp(lit, Math.round(x * 3), Math.round(y)), x - w / 2 + 0.06, y + 0.06, x + w / 2 - 0.06, y + h - 0.06, z + 0.1);
}
export const door = (g: Solid, x: number, w: number, h: number, colour: string, z = 0): void => { face(g.paint(colour, 'wood'), x - w / 2, 0.1, x + w / 2, h, z + 0.08); };

/** The north: four floors along a stair, coloured plaster, a tiled roof. After the estates Bruno Taut built in Berlin from 1924 to 1932. 48 metres by 10. */
const walkupNorth: Piece = {
  name: 'Walk-up flats, north', w: 50, d: 15, near, most: 3400,
  draw(g, fine, lit) {
    const [w, d, st] = [48, 10, 2.9];
    g.grounded(2);
    round(g, w, d, 'snew', (s, n) => lit.within(s.x, 0, s.z, s.turn, () => {
      g.paint('#6a4a3c', 'brick'); face(g, -s.span / 2, 0, s.span / 2, 0.8, 0.05);
      front(g, lit, 0, 0, { w: s.span, y: 0.8, floors: 4, storey: st, bays: n === 's' || n === 'n' ? 16 : 3, colour: '#ffffff', tint: 1, seed: n.charCodeAt(0), share: 0.45 });
    }));
    g.grounded(0);
    // Stairs stand out of the front in glass, each with a door of its own colour.
    for (let i = 0; i < 3; i += 1) {
      const x = -16 + i * 16;
      g.paint('#e9e2d0', 'plaster').box(x - 1.7, 0, 5, x + 1.7, 12.9, 5.9, 'n');
      g.within(x, 0, 5.9, 0, () => lit.within(x, 0, 5.9, 0, () => { face(g.paint('#4d6266', 'panes'), -0.9, 3.4, 0.9, 11.9, 0.05); shine(lit, -0.9, 3.4, 0.9, 11.9, 0.05, 1, '#6e4c24'); door(g, 0, 1.5, 2.5, ['#b0392b', '#2f5f7f', '#d9a63a'][i] as string, 0.02); bulb(lit, 0, 2.75, 0.4, 0.16); }));
      if (fine) g.paint('#e9e2d0', 'plaster').box(x - 1.5, 2.65, 5.9, x + 1.5, 2.85, 7, 'n').paint(INK.concrete, 'concrete').box(x - 1.3, 0, 5.9, x + 1.3, 0.14, 7.2, 'n');
    }
    // Recessed balconies, white, with boxes of plants.
    for (const x of [-21.6, -10.4, -5.6, 5.6, 10.4, 21.6]) for (let f = 0; f < 4; f += 1) {
      const y = 0.8 + f * st;
      if (!fine) { g.paint('#e9e2d0', 'plaster').box(x - 1.7, y, 5, x + 1.7, y + 1, 6.1, 'n'); continue; }
      face(g.paint('#5b5348', 'plaster', { open: 0.5 }), x - 1.7, y + 0.1, x + 1.7, y + 2.6, 5.06);
      g.paint('#e9e2d0', 'plaster').box(x - 1.7, y - 0.1, 5, x + 1.7, y + 0.95, 6.1, 'n');
      if (hash2(Math.round(x), f, 3) > 0.45) g.paint('#6f8a44', 'fodder').box(x - 1.4, y + 0.95, 5.85, x + 1.4, y + 1.25, 6.15);
    }
    g.within(0, 0, 0, 0, () => gable(g, { w, d, y: 12.4, rise: 4.3, over: 0.6, roof: '#7f5344', made: 'sheet', wall: '#ffffff', tint: 0, edge: '#e9e2d0' }));
    for (const s of [1, -1]) g.within(s * 24.02, 0, 0, s > 0 ? -90 : 90, () => g.paint('#ffffff', 'plaster', { tint: 1 }).tri([-5, 12.4, 0], [5, 12.4, 0], [0, 16.7, 0]));
    g.paint('#7a4a3c', 'brick'); for (const x of [-16, 0, 16]) g.box(x - 0.9, 15, -1.7, x + 0.9, 18.2, -0.7);
    if (fine) for (let i = 0; i < 12; i += 1) { const x = -22 + i * 4; if (i % 4 === 1) continue; g.within(x, 14.4, 2.75, 0, () => { g.paint('#e9e2d0', 'plaster').box(-0.7, -0.6, -0.6, 0.7, 0.9, 0.8, 'dn'); face(g.paint('#36454a', 'panes'), -0.5, -0.3, 0.5, 0.7, 0.83); }); }
  },
};
/** The coast of West Africa: rooms in line behind a gallery, a screen before it, a roof that floats so that the wind goes under. After the housing of Tema in Ghana, from 1952 on. 45 metres by 11. */
const walkupWest: Piece = {
  name: 'Walk-up flats, West Africa', w: 50, d: 22, near, most: 3400,
  draw(g, fine, lit) {
    const [st, foot] = [3, 0.4];
    g.paint('#b8a688', 'concrete').box(-22.5, 0, -5, 22.5, foot, 6.6);
    // Behind: rooms with louvres.
    g.within(0, 0, -5, 180, () => lit.within(0, 0, -5, 180, () => { front(g, lit, 0, 0, { w: 45, y: foot, floors: 4, storey: st, bays: 14, colour: '#efe3c4', seed: 3 }); }));
    for (const s of [1, -1]) g.within(s * 22.5, 0, 0, s > 0 ? -90 : 90, () => { face(g.paint('#ffffff', 'plaster', { tint: 1 }), -5, foot, 6.6, 12.6); if (fine) { g.paint('#efe3c4', 'plaster'); for (let f = 0; f < 4; f += 1) g.box(1.2, foot + f * st + 1, 0, 2.6, foot + f * st + 2.3, 0.12, 'n'); } });
    face(g.paint('#cdb78c', 'plaster', { open: 0.55 }), -22.5, foot, 22.5, 12.6, 3.6);
    for (let f = 0; f < 4; f += 1) {
      const y = foot + f * st;
      g.paint('#efe3c4', 'plaster').box(-22.5, y + st - 0.25, 3.6, 22.5, y + st, 6.8, f === 3 ? 'n' : 'nd');
      if (f > 0 && !fine) g.box(-22.5, y, 6.4, 22.5, y + 0.9, 6.6, 'n');
      for (let i = 0; i < 9; i += 1) {
        const x = -20 + i * 5;
        if (fine) { door(g, x - 1.2, 0.95, 0, '#fff'); g.paint(['#2f6f6a', '#b5532c', '#355f86'][(i + f) % 3] as string, 'wood'); face(g, x - 1.7, y + 0.05, x - 0.75, y + 2.2, 3.66); face(g.paint('#3f4a46', 'panes'), x - 0.2, y + 0.95, x + 1.6, y + 2.2, 3.66); }
        if (hash2(i, f, 7) < 0.5) face(lamp(lit, i, f), x - 0.2, y + 0.95, x + 1.6, y + 2.2, 3.72);
        // The screen: upright blades in one bay, a wall pierced like lace in the next, and now and then none, for the view.
        const kind = (i + f * 2) % 3;
        if (fine) {
          if (kind === 0) { g.paint('#f2e8cc', 'plaster'); for (let k = 0; k < 5; k += 1) g.box(x - 2.2 + k, y, 6.1, x - 2.1 + k, y + st - 0.25, 6.75, 'ud'); }
          else if (kind === 1) { g.paint('#f2e8cc', 'plaster').box(x - 2.4, y, 6.45, x + 2.4, y + 1, 6.6, 'd'); }
          else { face(g.paint('#c98a4a', 'panes', { open: 0.8 }), x - 2.4, y, x + 2.4, y + st - 0.25, 6.6); }
        }
      }
      if (fine) { g.paint('#efe3c4', 'plaster'); for (let i = 0; i <= 9; i += 1) g.box(-22.6 + i * 5, y, 6.3, -22.4 + i * 5, y + st - 0.25, 6.8, 'udn'); }
    }
    // The stair stands apart, painted, open to the air.
    g.paint('#ffffff', 'plaster', { tint: 1 }).box(-3.2, 0, 6.8, -2.8, 14.8, 10.6).box(2.8, 0, 6.8, 3.2, 14.8, 10.6).box(-3.6, 14.8, 6.2, 3.6, 15.1, 11, '');
    g.paint('#b8a688', 'concrete'); for (let f = 0; f < 4; f += 1) for (const s of fine ? [0, 1] : [0]) { const y = foot + f * st; g.beam([s ? 1.4 : -1.4, y + (s ? st / 2 : 0), s ? 10 : 7.2], [s ? 1.4 : -1.4, y + (s ? st : st / 2), s ? 7.2 : 10], 2.4, 0.25); }
    bulb(lit, 0, 3.2, 8.6, 0.25);
    // The roof, lifted off the ceiling on short posts.
    g.paint('#6f6656', 'plaster', { open: 0.4 }).box(-21.8, 12.6, -4.4, 21.8, 13.5, 6, 'd').paint('#d9d2be', 'sheet').box(-24, 13.5, -6.6, 24, 13.8, 7.8, '');
    if (fine) washing(g, 6, 20, 14.9 - 9, 6.95, 41);
  },
};
/** The plains of South Asia: three floors that step back, so that each home has a roof to sleep on, with stairs outside. After the terraced housing of Chandigarh and Ahmedabad. 44 metres by 14. */
const walkupSouth: Piece = {
  name: 'Walk-up flats, South Asia', w: 46, d: 19, near, most: 3500,
  draw(g, fine, lit) {
    const rnd = chance(77);
    const [BRICK, BAND] = ['#a8644a', '#c9bfa9'];
    g.grounded(2);
    const n = 6;
    const u = 7.2;
    for (let i = 0; i < n; i += 1) {
      const x = -21.6 + (i + 0.5) * u;
      g.within(x, 0, 0, 0, () => lit.within(x, 0, 0, 0, () => {
        for (const [f, z1] of [[0, 7], [1, 3.6], [2, 0]] as const) {
          const y = f * 3.1;
          if (f === 2 && i % 3 === 1) continue;
          g.paint(BRICK, 'brick').box(-u / 2, y, -7, u / 2, y + 2.8, z1, 'ud').paint(BAND, 'concrete').box(-u / 2 - 0.05, y + 2.8, -7.1, u / 2 + 0.05, y + 3.1, z1 + 0.1, f === 2 ? 'd' : 'd');
          // A terrace with its parapet, and a lattice of brick in the middle of it.
          g.paint('#ffffff', 'plaster', { tint: 0.75 }).box(-u / 2, y + 3.1, z1 - 0.25, u / 2, y + 4, z1, 'd');
          flat(g.paint('#b98e6c', 'terrace'), -u / 2, f === 2 ? -7 : z1 - 3.6, u / 2, z1 - 0.2, y + 3.13);
          pane(g, lit, 1.5, y + 0.95, 1.5, 1.3, '#e3d7bd', fine, z1, i * 9 + f);
          if (fine) { door(g, -1, 0, 0, BAND); face(g.paint(rnd.of(['#2f6f6a', '#3b6a94', '#8c3f2c']), 'wood'), -1.6, y + 0.05, -0.6, y + 2.2, z1 + 0.06); g.paint(BAND, 'concrete').box(-2, y + 2.35, z1, 2.6, y + 2.45, z1 + 0.7, 'n'); face(g.paint('#5d3f30', 'panes'), -0.9, y + 3.25, 0.9, y + 3.85, z1 + 0.02); }
          g.within(0, 0, -7, 180, () => lit.within(0, 0, -7, 180, () => { for (const a of [-1.8, 1.6]) pane(g, lit, a, y + 1, 1.1, 1.2, '#e3d7bd', false, 0, i * 3 + f + 40); }));
        }
        if (fine && i % 2 === 0) { g.paint('#7d5f41', 'wood').box(-1.6, 3.5, 4.7, 0.3, 3.58, 5.6, '').paint(rnd.of(['#c9b48a', '#a8432f', '#5d7f95']), 'jute').box(-1.55, 3.58, 4.75, 0.25, 3.68, 5.55); }
        if (i % 3 !== 1) g.paint(i % 2 ? '#26282a' : '#3d6f94', 'enamel').post(-1.6, 9.3, -4.6, 0.75, 1.4, fine ? 9 : 5);
      }));
      // Every second wall carries a stair up the front.
      if (i % 2 === 0) { g.paint(BAND, 'concrete').beam([x + 3.6, 0.2, 9.3], [x + 3.6, 3.1, 6], 1.2, 0.35).beam([x + 3.6, 3.2, 6], [x + 3.6, 6.2, 2.6], 1.2, 0.35); if (fine) { g.paint('#ffffff', 'plaster', { tint: 0.75 }).beam([x + 4.25, 0.9, 9.3], [x + 4.25, 3.8, 6], 0.14, 1).beam([x + 4.25, 3.9, 6], [x + 4.25, 6.9, 2.6], 0.14, 1); } bulb(lit, x + 3.6, 5.4, 3.8, 0.18); }
    }
    if (fine) { washing(g, -20, -10, 5.6, 5.8, 3); washing(g, 8, 18, 8.6, 2, 5); }
  },
};
/** Slabs cast in a factory and set by crane: six floors, bays of six metres, after the WBS 70 of the GDR. Joints show, and are meant to. 54 metres by 12. */
const panel: Piece = {
  name: 'Panel block', w: 56, d: 16, near, most: 3600,
  draw(g, fine, lit) {
    const [w, d, st, floors] = [54, 11.4, 2.8, 6];
    const top = 1.1 + floors * st;
    g.grounded(2.4);
    round(g, w, d, 'snew', (s, n) => lit.within(s.x, 0, s.z, s.turn, () => {
      face(g.paint('#8d8577', 'concrete'), -s.span / 2, 0, s.span / 2, 1.1, -0.04);
      if (n === 's' || n === 'n') front(g, lit, 0, 0, { w: s.span, y: 1.1, floors, storey: st, bays: 18, colour: '#ffffff', tint: 1, seed: n.charCodeAt(0) + 4, share: 0.48 });
      else {
        face(g.paint('#ffffff', 'plaster', { tint: 1 }), -s.span / 2, 1.1, s.span / 2, top);
        // On the gable a picture in tiles of how it is built: slab over slab, and the hook that sets them.
        g.paint('#efe6cf', 'enamel'); face(g, -3.9, 3, 3.9, 15.6, 0.05);
        const c = ['#a3121a', '#cf9f30', '#3b625d', '#2f5f7f'];
        for (let f = 0; f < 4; f += 1) for (let k = 0; k < 3; k += 1) if (f < 3 || k < 1) face(g.paint(c[(f + k * 2) % 4] as string, 'enamel'), -3.5 + k * 2.4, 3.5 + f * 2.2, -1.4 + k * 2.4, 5.4 + f * 2.2, 0.09);
        if (fine) { face(g.paint(c[0] as string, 'enamel'), 0.9, 10.3, 3, 11.9, 0.09); g.paint('#2a2725', 'enamel').tri([1, 11.9, 0.09], [2.9, 11.9, 0.09], [1.95, 13.2, 0.09]); face(g, 1.88, 13.1, 2.02, 15.4, 0.09); }
      }
      if (!fine) return;
      g.paint('#6d665a', 'concrete');
      for (let i = 0; i * 6 <= s.span + 0.1; i += 1) if (n === 's' || n === 'n') face(g, -s.span / 2 + i * 6 - 0.05, 1.1, -s.span / 2 + i * 6 + 0.05, top, 0.03);
      for (let f = 1; f < floors; f += 1) if (n === 's' || n === 'n') face(g, -s.span / 2, 1.1 + f * st - 0.04, s.span / 2, 1.1 + f * st + 0.04, 0.03);
    }));
    g.grounded(0);
    // Balconies in ranks, a colour to each stair.
    const wash = ['#b5482f', '#cf9f30', '#3b7a72'];
    for (let i = 0; i < 9; i += 1) if (i % 3 !== 1) {
      const x = -24 + i * 6;
      for (let f = 0; f < floors; f += 1) {
        const y = 1.1 + f * st;
        g.paint(wash[Math.floor(i / 3)] as string, 'enamel').box(x - 2.5, y - 0.1, 5.7, x + 2.5, y + 0.95, 7.2, 'n');
        if (fine) { g.paint('#d8cfbb', 'concrete').box(x - 2.62, y - 0.1, 5.7, x - 2.5, y + 2.7, 7.2, 'nud').box(x + 2.5, y - 0.1, 5.7, x + 2.62, y + 2.7, 7.2, 'nud'); if (hash2(i, f, 8) > 0.72) washing(g, x - 2.2, x + 1.2, y + 2.1, 7, i * 7 + f); }
      }
    } else {
      g.paint('#d8cfbb', 'concrete').box(x3(i) - 1.8, 3, 5.7, x3(i) + 1.8, 3.25, 8, 'n');
      g.within(x3(i), 0, 5.7, 0, () => lit.within(x3(i), 0, 5.7, 0, () => { face(g.paint('#4d6266', 'panes'), -1.1, 3.6, 1.1, top - 0.8, 0.09); shine(lit, -1.1, 3.6, 1.1, top - 0.8, 0.09, 1, '#6e4c24'); door(g, 0, 1.8, 2.7, wash[Math.floor(i / 3)] as string, 0.05); bulb(lit, 0, 2.9, 1.6, 0.18); }));
      g.paint('#d8cfbb', 'concrete').box(x3(i) - 1.7, top, -2.5, x3(i) + 1.7, top + 2.6, 2.5);
    }
    deck(g, w, d, top, 0.6, '#cfc5b0', 'concrete', '#8b8374');
  },
};
function x3(i: number): number { return -24 + i * 6; }

/** An old tenement of stone, four tall floors, bays from the pavement to the eaves, shops below. After those of Glasgow, 1890s. 40 metres by 13. */
const tenement: Piece = {
  name: 'Old tenement', w: 42, d: 17, near, most: 3600,
  draw(g, fine, lit) {
    const st = 3.5;
    const top = 0.4 + st * 4;
    g.grounded(4);
    round(g, 40, 12, 'snew', (s, n) => lit.within(s.x, 0, s.z, s.turn, () => {
      if (n === 's' || n === 'n') front(g, lit, 0, 0, { w: 40, y: 0.4, floors: 4, storey: st, bays: n === 's' ? 12 : 14, colour: n === 's' ? '#ffffff' : '#8a6a58', tint: n === 's' ? 1 : 0.35, seed: 11 + n.charCodeAt(0) });
      else face(g.paint('#8a6a58', 'brick', { tint: 0.35 }), -6, 0, 6, top);
    }));
    for (let i = 0; i < 4; i += 1) {
      const x = -15 + i * 10;
      // The bay: three sides of glass and stone.
      const [a, b, z0, z1] = [2.3, 1.4, 6, 7.3];
      for (const [p, q] of [[[-a, z0], [-b, z1]], [[-b, z1], [b, z1]], [[b, z1], [a, z0]]] as const) {
        const l = Math.hypot(q[0] - p[0], q[1] - p[1]);
        const turn = (Math.atan2(q[1] - p[1], q[0] - p[0]) * 180) / Math.PI;
        g.within(x + (p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, turn, () => lit.within(x + (p[0] + q[0]) / 2, 0, (p[1] + q[1]) / 2, turn, () => front(g, lit, 0, 0, { w: l, y: 0.4 + st, floors: 3, storey: st, bays: l > 2 ? 2 : 1, colour: '#ffffff', tint: 1, seed: i * 5 + Math.round(turn), share: 0.5 })));
      }
      g.paint('#6f5a4c', 'plaster').quad([x - a, 0.4 + st, z0], [x + a, 0.4 + st, z0], [x + b, 0.4 + st, z1], [x - b, 0.4 + st, z1]);
      g.paint('#54585a', 'sheet').tri([x - b, top, z1], [x + b, top, z1], [x, top + 1.5, z0]).tri([x - a, top, z0], [x - b, top, z1], [x, top + 1.5, z0]).tri([x + b, top, z1], [x + a, top, z0], [x, top + 1.5, z0]);
    }
    // Shops, now the stores of the street.
    g.within(0, 0, 6, 0, () => lit.within(0, 0, 6, 0, () => {
      const c = ['#7a2a22', '#2f4f4a', '#23394d', '#7a5a2a', '#2f4f4a'];
      for (let i = 0; i < 5; i += 1) { const x = -16 + i * 8; g.paint(c[i] as string, 'enamel').box(x - 3.4, 0, 0, x + 3.4, 3.6, 0.35, 'nd'); face(g.paint('#4a5a5c', 'panes'), x - 3, 0.7, x + 0.9, 2.8, 0.38); shine(lit, x - 3, 0.7, x + 0.9, 2.8, 0.38, 2, '#a87a3a'); if (fine) { face(g.paint('#2a2422', 'wood'), x + 1.5, 0.05, x + 2.7, 2.6, 0.38); g.paint('#e3d3a8', 'enamel'); face(g, x - 2.8, 3.05, x + 2.8, 3.45, 0.38); if (i % 2) g.paint(['#b5482f', '#cf9f30'][i % 4 === 1 ? 0 : 1] as string, 'tarp').quad([x - 3.2, 2.5, 2], [x + 3.2, 2.5, 2], [x + 3.2, 3, 0.36], [x - 3.2, 3, 0.36]); } }
    }));
    g.grounded(0);
    if (fine) { g.paint('#ffffff', 'plaster', { tint: 0.9 }); for (const y of [0.4 + st, 0.4 + st * 2, top - 0.3]) g.box(-20.1, y - 0.12, -6.1, 20.1, y + 0.18, 6.18, 'd'); }
    gable(g, { w: 40, d: 12, y: top, rise: 4, over: 0.3, roof: INK.slate, made: 'sheet', wall: '#8a6a58', walled: 'brick', edge: '#a89a86' });
    for (const x of [-19.4, -10, 0, 10, 19.4]) { g.paint('#8a6a58', 'brick').box(x - 0.5, top + 1.5, -2, x + 0.5, top + 6.2, 2); if (fine) { g.paint('#b9764e', 'plaster'); for (let k = 0; k < 5; k += 1) g.lathe(x, top + 6.2, -1.6 + k * 0.8, [[0.2, 0], [0.16, 0.8]], 5); } }
  },
};

/** Rooms of iron sheet and earth, packed along alleys an arm's length wide, as in Mathare in Nairobi. 42 metres by 32: about ninety homes of ten square metres. No one here chose it; everyone here keeps it swept. */
const informal: Piece = {
  name: 'Informal settlement, a cluster', w: 44, d: 35, near: 420, most: 4800,
  draw(g, fine, lit) {
    flat(g.paint('#8d6f52', 'soil'), -22, -17, 22, 17, 0.04);
    const rows: readonly (readonly [z: number, front: 1 | -1])[] = [[-13.6, -1], [-9.2, 1], [-3.8, -1], [0.6, 1], [6, -1], [10.4, 1]];
    let i = 0;
    for (const [z, way] of rows) {
      const rnd = chance(500 + Math.round(z * 10));
      let x = -21;
      while (x < 20.4) {
        const w = Math.min(rnd.span(3, 5.4), 21 - x);
        i += 1;
        const tap = z === 0.6 && x > 2 && x < 9;
        if (!tap) {
          const two = rnd.odds(0.16);
          const h = two ? 4.9 : rnd.span(2.3, 2.8);
          const d = rnd.span(3.7, 4.1);
          const wall = rnd.of(['#9a8a76', '#7f6a56', '#a8684a', '#6f8a86', '#b89a6a', '#8f5a45', '#5f7a8c']);
          g.paint(wall, rnd.odds(0.75) ? 'sheet' : 'plaster').box(x + 0.05, 0, z - d / 2, x + w - 0.05, h, z + d / 2, 'ud');
          const [a, b] = way > 0 ? [h + 0.55, h + 0.1] : [h + 0.1, h + 0.55];
          const roof = rnd.of(['#8a5236', '#7a4630', '#9a6a4a', '#8f8c84', '#a39c8e', '#6f3f2c', '#94785c']);
          g.paint(roof, 'sheet').quad([x - 0.1, b, z + d / 2 + 0.35], [x + w + 0.1, b, z + d / 2 + 0.35], [x + w + 0.1, a, z - d / 2 - 0.35], [x - 0.1, a, z - d / 2 - 0.35]);
          if (fine) {
            if (rnd.odds(0.5)) { g.paint(rnd.of(['#b9b2a2', '#5f3524', '#a87a54']), 'sheet'); const o = rnd.span(0.3, w - 1.4); const y = (t: number): number => b + (a - b) * t + 0.05; g.quad([x + o, y(0.1), z + d * 0.4], [x + o + 1.1, y(0.1), z + d * 0.4], [x + o + 1.1, y(0.8), z - d * 0.3], [x + o, y(0.8), z - d * 0.3]); }
            if (rnd.odds(0.55)) g.paint('#6b6257', 'brick').block(x + rnd.span(0.6, w - 0.6), (a + b) / 2, z, 0.35, 0.25, 0.3);
            if (rnd.odds(0.14)) g.paint('#1d1f20', 'enamel').post(x + w / 2, (a + b) / 2, z, 0.5, 1, 7);
          }
          g.within(x + w / 2, 0, z + (way * d) / 2, way > 0 ? 0 : 180, () => lit.within(x + w / 2, 0, z + (way * d) / 2, way > 0 ? 0 : 180, () => {
            const o = rnd.of([-1, 1]) * (w / 2 - 0.75);
            if (fine) { face(g.paint(rnd.of(['#2f6f6a', '#3b6a94', '#a3423a', '#c2873a', '#5f7a4a']), 'wood'), o - 0.42, 0.05, o + 0.42, 1.95, 0.05); if (rnd.odds(0.55)) face(g.paint('#23282a', 'enamel'), -o * 0.5 - 0.35, 1.05, -o * 0.5 + 0.35, 1.7, 0.05); if (rnd.odds(0.3)) g.paint(rnd.of([INK.blue, '#cf9f30', '#d8d2c4']), 'enamel').post(-o, 0, 0.35, 0.22, 0.6, 6); }
            if (rnd.odds(0.42)) face(lamp(lit, i), -o * 0.5 - 0.35, 1.05, -o * 0.5 + 0.35, 1.7, 0.09);
            if (two && fine) { g.paint('#7d5f41', 'wood').beam([o + 0.2, 0, 1], [-o * 0.4, 2.6, 0.25], 0.5, 0.06); face(g.paint('#3b6a94', 'wood'), -0.4, 2.65, 0.4, 4.3, 0.05); }
          }));
        }
        x += w + (rnd.odds(0.2) ? 0.8 : 0);
      }
    }
    // The stand where water is drawn, with its tank, and cans in a line.
    g.paint(INK.concrete, 'concrete').box(3, 0, -1, 8.4, 0.25, 2.4).box(3.6, 0.25, -0.8, 5.6, 2.6, 1).paint('#26282a', 'enamel').post(4.6, 2.6, 0.1, 1.1, 2, fine ? 10 : 6);
    if (fine) for (let k = 0; k < 7; k += 1) g.paint(k % 3 ? '#cf9f30' : '#3b6a94', 'enamel').block(6 + (k % 4) * 0.55, 0.25, 1.2 + Math.floor(k / 4) * 0.6, 0.32, 0.45, 0.24);
    // The drain down the middle of the main alley, and lines across it.
    if (fine) { flat(g.paint('#3f3a34', 'concrete'), -21, 3.2, 21, 3.55, 0.07); for (const [x0, x1, s] of [[-18, -12, 3], [-6, 0, 8], [11, 17, 5]] as const) washing(g, x0, x1, 2.7, 3.4, s); washing(g, -14, -8, 2.7, -6.4, 9); }
    // A mast with a lamp that the lanes put up themselves.
    g.paint(INK.steel, 'enamel').bar([10, 0, 3.6], [10, 13, 3.6], 0.12, 4); bulb(lit, 10, 13, 3.6, 0.5, '#e0c890');
  },
};

/** A house its people build a floor at a time over twenty years: shop below, rooms above, and rods left standing for the floor to come. As round Lima, La Paz or Mexico City. 8 metres by 13. */
const selfBuilt: Piece = {
  name: 'Self-built house', w: 9, d: 17, near: 380,
  draw(g, fine, lit) {
    const [BRICK, FRAME] = ['#b5673f', '#a69d8c'];
    const st = 2.8;
    for (let f = 0; f < 3; f += 1) {
      const y = f * st;
      const z1 = f === 2 ? 2 : 6.5;
      g.paint(FRAME, 'concrete').box(-4, y + st - 0.3, -6.5, 4, y + st, z1 + (f < 2 ? 0.9 : 0), '');
      g.paint(BRICK, 'brick').box(-3.9, y, -6.4, 3.9, y + st - 0.3, z1 - 0.1, f < 2 ? 'uds' : 'ud');
      if (fine) { g.paint(FRAME, 'concrete'); for (const z of [-6.5, -2.2, 2]) for (const s of [-1, 1]) if (z <= z1) g.box(s * 4 - 0.16, y, z - 0.16, s * 4 + 0.16, y + st - 0.3, z + 0.16, 'ud'); }
      // Only the face to the street has had its plaster and its colour.
      if (f < 2) face(g.paint('#ffffff', 'plaster', { tint: 1 }), -4, y, 4, y + st - 0.3, 6.5);
    }
    g.within(0, 0, 6.5, 0, () => lit.within(0, 0, 6.5, 0, () => {
      face(g.paint('#4a5a5c', 'sheet'), -3.4, 0.1, 0.4, 2.3, 0.05); face(lamp(lit, 4), 0.95, 1.1, 1.5, 1.9, 0.1);
      door(g, 2.4, 1, 2.1, '#2f5f7f'); pane(g, lit, -1.9, st + 0.9, 1.9, 1.2, '#efe6d0', fine, 0, 2); pane(g, lit, 2, st + 0.9, 1.4, 1.2, '#efe6d0', fine, 0, 5);
      if (fine) { g.paint('#ffffff', 'plaster', { tint: 1 }).box(-4, st, 0.75, 4, st + 0.85, 0.9, ''); face(g.paint('#e6dcc2', 'enamel'), -3.4, 2.36, 0.4, 2.48 + 0.02, 0.06); }
    }));
    g.within(0, 0, 2, 0, () => lit.within(0, 0, 2, 0, () => { pane(g, lit, 1.6, st * 2 + 0.9, 1.6, 1.2, '#8f8a7c', fine, 0, 8); face(g.paint('#7d5f41', 'wood'), -2.6, st * 2, -1.6, st * 2 + 2, 0.05); }));
    // The next floor is there already as rods.
    if (fine) { g.paint('#7a4630', 'enamel'); for (const z of [-6.4, -2.2, 1.8]) for (const s of [-1, 1]) for (const [a, b] of [[-0.09, -0.09], [0.09, -0.09], [0, 0.09]] as const) g.bar([s * 3.95 + a, st * 3, z + b], [s * 3.95 + a * 2.4, st * 3 + 1.1 + hash2(Math.round(z), s, 3) * 0.5, z + b * 2], 0.02, 3); }
    g.paint(INK.concrete, 'concrete').beam([3.2, 0.2, 14.4 - 6.4], [3.2, 0.2, 7], 0.9, 0.3);
    g.paint('#26282a', 'enamel').post(-2.2, st * 3, -4.6, 0.65, 1.3, fine ? 10 : 6);
    if (fine) { washing(g, -3.6, 3.4, st * 2 + 1.9, 5.4, 12); g.paint(BRICK, 'brick').block(2.6, st * 2, 4.4, 1.6, 0.8, 0.7).paint('#6f8a44', 'fodder').block(-3, st * 2, 6, 1.4, 0.7, 0.5); }
  },
};

/** The Sahel: rooms of earth round a yard, with the store for millet on its feet, walls that are plastered anew each year by hand. As in the villages of the upper Niger and northern Ghana. 24 metres by 22. */
const compound: Piece = {
  name: 'Earthen compound, West Africa', w: 25, d: 23, near: 420,
  draw(g, fine, lit) {
    const [MUD, DARK] = ['#b57f56', '#6b4a36'];
    const n = fine ? 14 : 7;
    flat(g.paint('#b98c62', 'soil'), -12, -11, 12, 11, 0.05);
    const room = (x: number, z: number, w: number, d: number, h: number, faceTo: number): void => { g.within(x, 0, z, faceTo, () => lit.within(x, 0, z, faceTo, () => {
      // Walls lean in a little, thicker at the foot.
      g.paint(MUD, 'plaster').grounded(1.2);
      const [a, b, c, e] = [w / 2, d / 2, w / 2 - 0.25, d / 2 - 0.25];
      g.quad([-a, 0, b], [a, 0, b], [c, h, e], [-c, h, e]).quad([a, 0, -b], [-a, 0, -b], [-c, h, -e], [c, h, -e]).quad([a, 0, b], [a, 0, -b], [c, h, -e], [c, h, e]).quad([-a, 0, -b], [-a, 0, b], [-c, h, e], [-c, h, -e]);
      g.grounded(0);
      deck(g, w - 0.5, d - 0.5, h - 0.45, 0.45, MUD, 'plaster', '#a8764e');
      // Beams through the wall, which are also the ladder of whoever plasters it.
      if (fine) { g.paint('#5a4030', 'wood'); for (let i = 0; i < Math.floor(w / 1.1); i += 1) g.box(-w / 2 + 0.7 + i * 1.1 - 0.07, h - 0.85, e, -w / 2 + 0.7 + i * 1.1 + 0.07, h - 0.7, e + 0.6, 'n'); }
      face(g.paint('#2b201a', 'plain', { open: 0.4 }), -0.45, 0, 0.45, 1.8, b - 0.02); if (hash2(Math.round(x * 3), Math.round(z), 6) < 0.6) face(lamp(lit, Math.round(x)), -0.4, 0.1, 0.4, 1.75, b + 0.02);
      // Signs in white and black round the door, put on by the women of the house.
      if (fine) { for (const s of [-1, 1]) for (let k = 0; k < 4; k += 1) { g.paint(k % 2 ? '#efe4cc' : DARK, 'plain'); g.tri([s * 1.15 - 0.3, 0.75 + k * 0.42, b - 0.03 - k * 0.04], [s * 1.15 + 0.3, 0.75 + k * 0.42, b - 0.03 - k * 0.04], [s * 1.15, 1.13 + k * 0.42, b - 0.06 - k * 0.04]); } }
    })); };
    room(-6.8, -7, 8.4, 5.4, 3.2, 0); room(3.4, -7.4, 9.4, 5, 3.5, 0); room(8.6, 0.8, 7.4, 5, 3, 90); room(-9, 1.6, 6.6, 4.6, 2.9, -90);
    // A round room under thatch, and two stores.
    g.paint(MUD, 'plaster').lathe(6.4, 0, 7.2, [[2.5, 0], [2.35, 2.2]], n).paint('#a08248', 'straw').lathe(6.4, 1.9, 7.2, [[3.3, 0], [1.5, 2], [0, 3]], n);
    for (const [x, z] of [[-3.4, 5.6], [-7.2, 7.4]] as const) { g.paint('#6f5a48', 'soil'); for (const [a, b] of [[-0.8, -0.8], [0.8, -0.8], [0.8, 0.8], [-0.8, 0.8]] as const) if (fine) g.block(x + a, 0, z + b, 0.4, 0.5, 0.4); g.paint('#c08f62', 'plaster').lathe(x, 0.45, z, [[1.1, 0], [1.6, 0.9], [1.45, 2.2], [0.8, 2.8]], n).paint('#a08248', 'straw').lathe(x, 2.9, z, [[1.6, 0], [0, 1.4]], n); }
    // The wall between the rooms, with its gate.
    g.paint(MUD, 'plaster').box(-11.6, 0, 9.8, -1.4, 1.7, 10.2).box(1.4, 0, 9.8, 11.6, 1.7, 10.2).box(-11.6, 0, 4.4, -11.2, 1.7, 9.8).box(11.2, 0, 4.6, 11.6, 1.7, 9.8);
    if (fine) { g.paint('#3a322c', 'plain').lathe(0.6, 0, 0.4, [[0.3, 0], [0.42, 0.3], [0.3, 0.5]], 8).paint('#6b5138', 'wood').lathe(-2, 0, -1.2, [[0.18, 0], [0.3, 0.7], [0.22, 0.7]], 8); }
  },
  dress: [{ key: 'tree.neem', x: 0.5, z: 3.4, size: 0.62 }],
};
/** The far north: a house of logs and boards in the red of the Falun mine, white at the corners, steep against snow. 11 metres by 8. */
const timber: Piece = {
  name: 'Timber house, north', w: 13, d: 13, near: 380,
  draw(g, fine, lit) {
    const RED = '#8a3226';
    g.paint('#8d8577', 'concrete').box(-5.6, 0, -4.1, 5.6, 0.5, 4.1);
    round(g, 11, 8, 'snew', (s, n) => lit.within(s.x, 0, s.z, s.turn, () => {
      face(g.paint(RED, 'wood', { tint: 0.4 }), -s.span / 2, 0.5, s.span / 2, 4.2);
      for (const x of n === 's' ? [-3.7, 3.7] : n === 'n' ? [-3.4, 0, 3.4] : [-2, 2]) pane(g, lit, x, 1.5, 1.1, 1.5, '#ece7d8', fine, 0, n.charCodeAt(0));
      if (fine) for (const c of [-1, 1]) g.paint('#ece7d8', 'wood').box(c * (s.span / 2 - 0.1) - 0.1, 0.5, 0, c * (s.span / 2 - 0.1) + 0.1, 4.2, 0.05, 'nd');
    }));
    gable(g, { w: 11, d: 8, y: 4.2, rise: 4.4, over: 0.55, roof: '#5a4b45', made: 'sheet', wall: RED, walled: 'wood', edge: '#ece7d8' });
    for (const s of [1, -1]) g.within(s * 5.5, 0, 0, s > 0 ? -90 : 90, () => lit.within(s * 5.5, 0, 0, s > 0 ? -90 : 90, () => pane(g, lit, 0, 5.1, 1.2, 1.4, '#ece7d8', fine, 0.03, 60 + s)));
    g.paint('#8f5a45', 'brick').block(1.4, 7.6, 0, 0.9, 2.1, 0.9);
    // The porch, and the winter's wood stacked under its own small roof.
    g.paint('#ece7d8', 'wood').box(-1.3, 0, 4, 1.3, 0.45, 5.9); for (const x of [-1.2, 1.2]) g.box(x - 0.08, 0.45, 5.7, x + 0.08, 2.8, 5.86, 'ud');
    g.paint('#5a4b45', 'sheet').quad([-1.6, 2.8, 6.2], [0, 3.6, 6.2], [0, 3.6, 4], [-1.6, 2.8, 4]).quad([0, 3.6, 6.2], [1.6, 2.8, 6.2], [1.6, 2.8, 4], [0, 3.6, 4]); g.paint('#ece7d8', 'wood').tri([-1.5, 2.8, 5.9], [1.5, 2.8, 5.9], [0, 3.55, 5.9]);
    door(g, 0, 1, 2.6, '#3b625d', 4); bulb(lit, 0, 2.5, 5.4, 0.14);
    g.paint('#a5804f', 'wood').box(-6.2, 0, -5.9, -1, 1.5, -5).paint('#5a4b45', 'sheet').quad([-6.5, 1.6, -4.7], [-0.7, 1.6, -4.7], [-0.7, 2, -6.2], [-6.5, 2, -6.2]);
  },
};

/** Slabs, glass and a pool above the sea, used six weeks a year until 2030. The table on the terrace came after. 26 metres by 20. */
const villa: Piece = {
  name: 'Villa that was a second home', w: 34, d: 28, near: 420,
  draw(g, fine, lit) {
    flat(g.paint('#7a8248', 'grass'), -17, -14, 17, 14, 0.04);
    flat(g.paint('#cfc2a6', 'paving'), -13, -2, 13, 12, 0.08);
    g.paint('#efe9da', 'plaster').box(-12, 0, -11, -4, 3.2, -1, 'ud').box(6, 0, -11, 6.4, 3.2, -1, 'ud').box(-4, 0, -11, 12, 3.2, -10.6, 'ud');
    g.within(4, 0, -1.4, 0, () => lit.within(4, 0, -1.4, 0, () => { face(g.paint('#5f7f84', 'panes'), -8, 0.1, 8, 3.1); shine(lit, -8, 0.2, 8, 3, 0, 6, '#a87a3a'); }));
    face(g.paint('#efe9da', 'plaster'), -12, 0, -4, 3.2, -0.98);
    g.paint('#efe9da', 'plaster').box(-13, 3.2, -11.6, 13, 3.65, 1.6, '').box(-9, 3.65, -10.4, 7, 6.6, -3, 'ud').box(-10, 6.6, -11, 8.4, 7, -1.2, '');
    flat(g.paint('#b8a98c', 'terrace'), 7, -11, 12.8, 1.4, 3.67);
    g.within(-1, 0, -3, 0, () => lit.within(-1, 0, -3, 0, () => { face(g.paint('#5f7f84', 'panes'), -7, 3.8, 7, 6.4, 0.06); for (let i = 0; i < 5; i += 1) if (i !== 2) face(lamp(lit, i, 2), -6.8 + i * 2.8, 3.9, -4.3 + i * 2.8, 6.3, 0.1); }));
    g.paint('#a08466', 'brick').box(-13.2, 0, -8, -12, 7.6, -5);
    // The pool, and children's small beds of vegetables where the lawn was watered at night.
    g.paint('#e3d9c2', 'paving').box(-1, 0, 4, 12, 0.3, 10.4).paint('#4f9a9f', 'enamel'); flat(g, -0.4, 4.6, 11.4, 9.8, 0.33);
    for (let i = 0; i < 4; i += 1) g.paint('#6b4c36', 'soil').box(-16 + i * 0.02, 0, -10 + i * 4.6, -14, 0.25, -6.6 + i * 4.6).paint(['#6f8a44', '#88964a', '#5f7f3f', '#97a050'][i] as string, 'fodder').box(-15.8, 0.25, -9.8 + i * 4.6, -14.2, 0.65, -6.8 + i * 4.6);
    tables(g, -10, 4, 2, 2, fine, 0.08);
    if (fine) { g.paint(INK.timber, 'wood').bar([-12.4, 0, 9.8], [-12.4, 2.6, 9.8], 0.06, 4).bar([-3, 0, 9.8], [-3, 2.6, 9.8], 0.06, 4); washing(g, -12, -3.4, 2.5, 9.8, 21); g.paint('#b5482f', 'tarp').quad([-12.6, 2.7, 6.4], [-4.8, 2.7, 6.4], [-4.8, 3.3, 1.6], [-12.6, 3.3, 1.6]).paint('#7a3426', 'tarp', { open: 0.5 }).quad([-4.8, 2.66, 6.4], [-12.6, 2.66, 6.4], [-12.6, 3.26, 1.6], [-4.8, 3.26, 1.6]); }
    g.paint('#5f6f3c', 'fodder').box(-17, 0, -14, 17, 1.8, -13).box(16, 0, -13, 17, 1.8, 14);
  },
};

/** A hotel for the summer: nine floors that all look at the sea, two hundred rooms. After the slabs of the Black Sea and the Costa Blanca, 1960s. 70 metres by 17. */
const hotel: Piece = {
  name: 'Holiday hotel', w: 78, d: 44, near: 800, most: 4600,
  draw(g, fine, lit) {
    const [bays, bw, st, floors] = [17, 4.1, 3, 8];
    const w = bays * bw;
    const y0 = 5;
    flat(g.paint('#cfc0a0', 'paving'), -39, -9, 39, 22, 0.06);
    g.within(0, 0, -7, 180, () => lit.within(0, 0, -7, 180, () => front(g, lit, 0, 0, { w, y: y0, floors, storey: st, bays, colour: '#e3d8c0', seed: 31, share: 0.3 })));
    face(g.paint('#8f8472', 'plaster', { open: 0.6 }), -w / 2, y0, w / 2, y0 + floors * st, 5);
    for (const s of [1, -1]) g.within((s * w) / 2, 0, 0, s > 0 ? -90 : 90, () => { face(g.paint('#ede5d2', 'plaster'), -7, 0, 7, y0 + floors * st + 1); g.paint(['#2f6f8f', '#cf9f30'][s > 0 ? 0 : 1] as string, 'enamel'); face(g, -1.2, y0, 1.2, y0 + floors * st, 0.05); });
    const c = ['#2f7f8f', '#cf9f30', '#c4683a'];
    for (let f = 0; f <= floors; f += 1) g.paint('#efe8d8', 'plaster').box(-w / 2, y0 + f * st - 0.18, 5, w / 2, y0 + f * st + 0.06, 7, 'n');
    for (let f = 0; f < floors; f += 1) {
      const y = y0 + f * st;
      if (!fine) { g.paint(c[f % 3] as string, 'enamel').box(-w / 2, y, 6.85, w / 2, y + 0.95, 7, 'nd'); }
      for (let i = 0; i < bays; i += 1) {
        const x = -w / 2 + (i + 0.5) * bw;
        if (fine) { face(g.paint('#3d5358', 'panes', { open: 0.7 }), x - 1.6, y + 0.1, x + 1.3, y + 2.4, 5.05); face(g.paint(c[(i + f) % 3] as string, 'enamel'), x - bw / 2 + 0.1, y, x + bw / 2 - 0.1, y + 0.95, 6.95); }
        if (hash2(i, f, 21) < 0.4) face(lamp(lit, i, f), x - 1.5, y + 0.2, x + 1.2, y + 2.3, 5.1);
      }
    }
    // The walls between balconies, one long blade to each room.
    g.paint('#efe8d8', 'plaster'); for (let i = 0; i <= bays; i += fine ? 1 : 4) g.box(-w / 2 + i * bw - 0.09, y0, 5, -w / 2 + i * bw + 0.09, y0 + floors * st, 7.02, 'ud');
    flat(g.paint('#a89a86', 'terrace'), -w / 2, -7, w / 2, 7, y0 + floors * st + 0.1);
    g.paint('#ede5d2', 'plaster').box(-6, y0 + floors * st, -6, 6, y0 + floors * st + 4, 2);
    // The frame on the roof that once held a name.
    if (fine) { g.paint(INK.steel, 'enamel'); for (let i = 0; i <= 6; i += 1) g.bar([9 + i * 3, y0 + floors * st, 4], [9 + i * 3, y0 + floors * st + 3.4, 4], 0.08, 3); for (const y of [1.2, 3.2]) g.bar([9, y0 + floors * st + y, 4], [27, y0 + floors * st + y, 4], 0.07, 3); }
    // The hall below: glass all round, eating room of the house.
    g.paint('#5f7f84', 'panes').box(-w / 2 + 2, 0, -6, w / 2 - 2, 4.6, 6, 'ud'); lit.within(0, 0, 6, 0, () => shine(lit, -w / 2 + 2, 0.4, w / 2 - 2, 4.2, 0, 14, '#a87a3a'));
    if (fine) { g.paint('#efe8d8', 'plaster'); for (let i = 0; i <= bays; i += 2) g.box(-w / 2 + i * bw - 0.3, 0, 6, -w / 2 + i * bw + 0.3, 4.8, 6.8, 'ud'); }
    g.paint('#efe8d8', 'plaster').box(-9, 3.9, 6, 9, 4.3, 14, 'n'); for (const x of [-8.4, 8.4]) g.block(x, 0, 13.4, 0.4, 3.9, 0.4, 'ud');
    // The pool, long like a leaf, and shades of straw.
    g.paint('#e8ddc4', 'paving').box(12, 0, 11, 36, 0.3, 20.4).paint('#4f9a9f', 'enamel'); flat(g, 13, 12, 35, 19.4, 0.33);
    for (let i = 0; i < 9; i += 1) { const [x, z] = [-35 + i * 5.2, 16 + (i % 2) * 3]; g.paint('#b08a4a', 'straw').lathe(x, 2.1, z, [[1.7, 0], [0, 0.8]], fine ? 9 : 5); if (fine) g.paint(INK.timber, 'wood').bar([x, 0, z], [x, 2.6, z], 0.06, 3).paint(c[i % 3] as string, 'tarp').box(x + 0.4, 0.3, z - 0.9, x + 1.1, 0.42, z + 0.9, ''); }
  },
};

export const HOMES = { walkupNorth, walkupWest, walkupSouth, panel, tenement, informal, selfBuilt, compound, timber, villa, hotel } as const satisfies Record<string, Piece>;
export type HomeName = keyof typeof HOMES;
/** Washes that suit each sort, for the colour of the single house. */
export const WASHES: Readonly<Partial<Record<HomeName, readonly string[]>>> = {
  walkupNorth: ['#b5583c', '#d0a24a', '#5f7f8a', '#c9b48a', '#8a9a6a'], walkupWest: ['#c4683a', '#3b7a78', '#d9a63a', '#7a8a4a'], walkupSouth: ['#e3d3ac', '#c9a07a', '#a8bcae'],
  panel: ['#d9cdb4', '#c9c4b2', '#d8bf96', '#b9c2b8'], tenement: ['#b98a5c', '#a8604a', '#b59a78'], selfBuilt: ['#4f8fa3', '#d9a63a', '#7fa05f', '#c46a5a', '#b7a3c4'], timber: ['#8a3226', '#8a3226', '#c9a44a', '#ddd6c4'],
};
