// Houses by kind of country, for the grounds that are made for any region of
// the world. Each is a plan that people there build, after what surveys of
// everyday building describe (Paul Oliver, Encyclopedia of Vernacular
// Architecture of the World, 1997), drawn small: hundreds stand in one picture.
// The front looks to the south, where the lane is.
import { chance, hash2 } from '../chance';
import type { Solid } from '../solid';
import type { Surface } from '../surfaces';
import { bulb, deck, face, flat, front, gable, hip, INK, lamp, round, type Piece } from './campaign';
import { door, pane } from './homes';

const near = 260;
type Lit = Solid;

/** A block with openings on its sides: which side, how far along, door or window. */
type Hole = readonly [side: 's' | 'n' | 'e' | 'w', at: number, wide: number, foot: number, high: number, door?: string];
interface Room { x: number; z: number; w: number; d: number; h: number; y?: number; wall: string; made?: Surface; tint?: number; frame?: string; holes?: readonly Hole[]; foot?: string }
function room(g: Solid, lit: Lit, fine: boolean, o: Room): void {
  const y = o.y ?? 0;
  g.within(o.x, y, o.z, 0, () => lit.within(o.x, y, o.z, 0, () => {
    g.paint(o.wall, o.made ?? 'plaster', { tint: o.tint ?? 0 }).grounded(y > 0 ? 0 : 1.6).box(-o.w / 2, 0, -o.d / 2, o.w / 2, o.h, o.d / 2, 'du').grounded(0);
    round(g, o.w, o.d, 'snew', (s, n) => lit.within(s.x, 0, s.z, s.turn, () => {
      if (o.foot && fine) face(g.paint(o.foot, 'plaster'), -s.span / 2, 0, s.span / 2, 0.7, 0.02);
      for (const [side, at, wide, foot, high, leaf] of o.holes ?? []) {
        if (side !== n) continue;
        if (leaf) g.within(at, 0, 0, 0, () => { door(g, 0, wide, high, leaf, 0.0); });
        else if (fine) lit.within(at, 0, 0, 0, () => g.within(at, 0, 0, 0, () => pane(g, lit, 0, foot, wide, high, o.frame ?? '#e8e0cc', true, 0, Math.round(o.x * 5 + o.z * 3) + 3)));
        else { face(g.paint('#3a4649', 'plain'), at - wide / 2, foot, at + wide / 2, foot + high, 0.05); if (hash2(Math.round((at + o.x) * 3), Math.round(foot * 5 + o.z), 12) < 0.45) face(lamp(lit, Math.round(at * 3 + o.x)), at - wide / 2, foot, at + wide / 2, foot + high, 0.1); }
      }
    }));
  }));
}
const posts = (g: Solid, xs: readonly number[], z: number, y0: number, y1: number, r: number, colour: string): void => { g.paint(colour, 'wood'); for (const x of xs) g.box(x - r, y0, z - r, x + r, y1, z + r, 'ud'); };
/** A roof of one slope, falling to the front. */
function lean(g: Solid, x0: number, z0: number, x1: number, z1: number, back: number, fore: number, roof: string, made: Surface): void {
  g.paint(roof, made).quad([x0, fore, z1], [x1, fore, z1], [x1, back, z0], [x0, back, z0]);
  g.paint('#4f4338', 'wood', { open: 0.6 }).quad([x1, fore - 0.1, z1], [x0, fore - 0.1, z1], [x0, back - 0.1, z0], [x1, back - 0.1, z0]).quad([x0, fore - 0.1, z1], [x1, fore - 0.1, z1], [x1, fore, z1], [x0, fore, z1]);
}
const TILE = '#8c543e';

/** The high Andes: rooms of adobe round a yard, a roof of two slopes in burnt tile, a gate with its own small roof. As in the valleys round Cusco. */
const adobe: Piece = {
  name: 'Adobe house, Andes', w: 15, d: 16, near,
  draw(g, fine, lit) {
    const MUD = '#a87a54';
    flat(g.paint('#94714f', 'soil'), -7.2, -7.6, 7.2, 7.6, 0.04);
    room(g, lit, fine, { x: 0, z: -5, w: 14, d: 5, h: 4.6, wall: MUD, foot: '#e4dac2', frame: '#4f6f78', holes: [['s', -2.4, 1.1, 0, 2, '#3f6a74'], ['s', 3.6, 1.1, 0, 2, '#3f6a74'], ['s', -4.9, 0.9, 1.1, 1, undefined], ['s', 0.8, 0.9, 2.9, 0.9], ['s', 5.6, 0.9, 2.9, 0.9], ['n', 0, 0.8, 3, 0.8]] });
    g.within(0, 0, -5, 0, () => gable(g, { w: 14, d: 5, y: 4.6, rise: 2, over: 0.5, roof: TILE, tint: 0.08, made: 'terrace', wall: MUD, edge: '#8a4a34' }));
    room(g, lit, fine, { x: -5.1, z: 1.4, w: 4, d: 7.6, h: 2.7, wall: MUD, holes: [['e', 0.6, 1, 0, 1.9, '#5b4030'], ['e', -2.2, 0.7, 1.1, 0.7]] });
    g.within(-5.1, 0, 1.4, 90, () => gable(g, { w: 7.6, d: 4, y: 2.7, rise: 1.5, over: 0.35, roof: '#8a6049', made: 'terrace', wall: MUD, edge: '#8a4a34' }));
    // The wall of the yard under its coping of tile, and the gate.
    g.paint(MUD, 'plaster').box(-7.2, 0, 7, 1.2, 2.1, 7.5).box(3.6, 0, 7, 7.2, 2.1, 7.5).box(6.8, 0, -2.5, 7.2, 2.1, 7, 'dns');
    if (fine) {
      g.paint(TILE, 'terrace').quad([-7.3, 2.1, 7.8], [1.3, 2.1, 7.8], [1.3, 2.4, 7.25], [-7.3, 2.4, 7.25]).quad([3.5, 2.1, 7.8], [7.3, 2.1, 7.8], [7.3, 2.4, 7.25], [3.5, 2.4, 7.25]);
      g.paint(MUD, 'plaster').box(1, 0, 6.9, 1.5, 2.9, 7.6).box(3.3, 0, 6.9, 3.8, 2.9, 7.6);
      g.within(2.4, 0, 7.2, 0, () => gable(g, { w: 3.2, d: 1, y: 2.9, rise: 0.5, over: 0.2, roof: TILE, tint: 0.08, made: 'terrace' }));
      g.paint('#c2a052', 'straw').lathe(4.6, 0, 1, [[1.1, 0], [1.2, 0.8], [0, 2]], 7);
      g.paint('#5b4030', 'wood').box(-1.6, 0.05, -1.4, 0.6, 0.5, -0.9);
    }
  },
};
/** A town house of the sierra: two floors of adobe, whitewashed, a balcony of turned wood in blue or green, a roof of tile. */
const balcony: Piece = {
  name: 'Town house with a balcony, Andes', w: 12, d: 14, near,
  draw(g, fine, lit) {
    const WOOD = '#2f6272';
    room(g, lit, fine, { x: 0, z: 0, w: 11.6, d: 11, h: 6.4, wall: '#ffffff', tint: 1, foot: '#7d6a58', frame: WOOD, holes: [['s', -3.8, 1.5, 0, 2.5, WOOD], ['s', 0, 1.5, 0, 2.5, WOOD], ['s', 3.8, 1.5, 0, 2.5, '#6b4630'], ['s', -3.8, 1.1, 3.5, 2.1], ['s', 0, 1.1, 3.5, 2.1], ['s', 3.8, 1.1, 3.5, 2.1], ['n', -2.6, 1, 4, 1.3], ['n', 2.6, 1, 4, 1.3]] });
    gable(g, { w: 11.6, d: 11, y: 6.4, rise: 2.6, over: 0.7, roof: TILE, tint: 0.08, made: 'terrace', wall: '#ffffff', wallTint: 1, edge: '#7a4a34' });
    g.paint(WOOD, 'wood').box(-5.2, 3.25, 5.5, 5.2, 3.4, 6.5, 'n');
    if (fine) { g.box(-5.2, 4.2, 6.4, 5.2, 4.32, 6.5, 'n'); for (let i = 0; i <= 14; i += 1) g.box(-5.2 + i * 0.735, 3.4, 6.42, -5.1 + i * 0.735, 4.2, 6.5, 'nud'); posts(g, [-5.1, -1.7, 1.7, 5.1], 6.4, 3.4, 5.9, 0.07, WOOD); } else face(g, -5.2, 3.4, 5.2, 4.2, 6.5);
    bulb(lit, 1.9, 2.8, 5.7, 0.14);
  },
};

/** A delta: rooms of board on legs above the flood, a roof of palm or sheet, the boat under it. As on the Mekong, the Niger's mouths and the Amazon. */
const stilts: Piece = {
  name: 'House on stilts', w: 12, d: 15, near,
  draw(g, fine, lit) {
    const [WOOD, y] = ['#7d6248', 2.1];
    g.paint('#5d4a38', 'wood');
    for (const x of fine ? [-4.6, -1.5, 1.5, 4.6] : [-4.6, 4.6]) for (const z of fine ? [-5, -1.7, 1.6, 4.8] : [-5, 4.8]) g.box(x - 0.13, 0, z - 0.13, x + 0.13, y, z + 0.13, 'ud');
    g.paint('#8a6f50', 'wood').box(-5, y - 0.2, -5.4, 5, y, 5.2, '');
    room(g, lit, fine, { x: 0, z: -1.6, w: 9, d: 7, h: 2.7, y, wall: WOOD, made: 'wood', tint: 0.75, frame: '#d8cfb8', holes: [['s', -1.4, 1, 0, 2, '#4a3828'], ['s', 1.6, 1.2, 0.9, 1], ['e', 0, 1.2, 0.9, 1], ['w', 0, 1.2, 0.9, 1], ['n', 0, 1.1, 0.9, 1]] });
    g.within(0, 0, -1.4, 90, () => gable(g, { w: 8.6, d: 9.6, y: y + 2.7, rise: 2.5, over: 0.5, roof: '#94805a', made: 'straw', wall: WOOD, walled: 'wood', edge: '#5d4a38' }));
    lean(g, -4.9, 2.6, 4.9, 5.6, y + 2.75, y + 2.1, '#8f8c84', 'sheet');
    posts(g, [-4.6, 0, 4.6], 5, y, y + 2.2, 0.07, '#5d4a38');
    // Steps up, a rail, and what is kept dry below.
    g.paint('#6f573f', 'wood').beam([3.3, 0, 7.3], [3.3, y, 5.2], 1, 0.12);
    if (fine) { g.box(-4.9, y + 0.85, 5, 2.6, y + 0.95, 5.1, 'n'); g.paint('#4b4036', 'wood').lathe(-2.2, 0.1, 0.4, [[0.1, 0], [0.7, 0.3], [0.8, 0.6]], 6).box(-3, 0.15, -3.2, -1.4, 0.6, 2.4); g.paint('#33454f', 'enamel').post(3.6, 0, -2, 0.45, 1.1, 8); }
    bulb(lit, 0, y + 2.1, 5, 0.12);
  },
};
/** Bengal: huts of split bamboo and earth on a plinth, the ridge of the roof bent like a bow so that rain runs to the corners. */
const plinth: Piece = {
  name: 'Homestead on a plinth, Bengal', w: 15, d: 14, near,
  draw(g, fine, lit) {
    g.paint('#97764f', 'soil').box(-7, 0, -6.4, 7, 0.7, 6.2);
    const hut = (x: number, z: number, w: number, d: number, turn: number, roof: string, made: Surface): void => { g.within(x, 0.7, z, turn, () => lit.within(x, 0.7, z, turn, () => {
      room(g, lit, fine, { x: 0, z: 0, w: w - 1.4, d: d - 1.6, h: 2.2, wall: '#b58f60', made: 'jute', holes: [['s', 0, 0.9, 0, 1.8, '#5a4030'], ['s', w * 0.28, 0.7, 0.8, 0.8]] });
      const n = fine ? 7 : 3;
      for (const s of [1, -1]) g.within(0, 0, 0, s > 0 ? 0 : 180, () => g.paint(roof, made).sheet(n, fine ? 3 : 1, (u, v) => { const a = (u - 0.5) * w; const bow = (a / (w / 2)) ** 2; return [a * (1 - v * 0.06), 1.75 + v * 1.9 - bow * (0.35 + v * 0.35) - Math.sin(v * Math.PI) * 0.12 * -1, (d / 2) * (1 - v)]; }, w, d * 0.7));
      for (const s of [1, -1]) g.within((s * (w - 1.4)) / 2, 0, 0, s > 0 ? -90 : 90, () => g.paint('#a88354', 'jute').tri([-(d - 1.6) / 2, 2.2, 0], [(d - 1.6) / 2, 2.2, 0], [0, 3.1, 0]));
    })); };
    hut(-0.8, -3.3, 9.6, 5.6, 0, '#a08a56', 'straw');
    hut(4.4, 2.6, 6.4, 4.4, -90, '#8f8f8a', 'sheet');
    if (fine) { g.paint('#b89a5a', 'straw').lathe(-4.6, 0.7, 3.4, [[1.5, 0], [1.7, 1], [1.1, 2.1], [0, 3]], 8); g.paint('#5b4030', 'wood').box(-1.6, 0.7, 4.8, 0.4, 1.1, 5.4); }
  },
};

/** The Russian and Siberian village: a house of round logs, its gable to the street, white carving round three windows, the yard under a roof behind. */
const izba: Piece = {
  name: 'Log house, Russia and Siberia', w: 13, d: 17, near,
  draw(g, fine, lit) {
    const LOG = '#7a5a3f';
    room(g, lit, fine, { x: -1.6, z: 2.4, w: 7.6, d: 9, h: 3.5, wall: LOG, made: 'wood', tint: 0.35, frame: '#e6e4da', holes: [['s', -2.4, 0.95, 1.2, 1.35], ['s', 0, 0.95, 1.2, 1.35], ['s', 2.4, 0.95, 1.2, 1.35], ['w', -2.4, 0.95, 1.2, 1.35], ['w', 1.4, 0.95, 1.2, 1.35], ['e', -1.8, 0.95, 1.2, 1.35]] });
    g.within(-1.6, 0, 2.4, 90, () => gable(g, { w: 9, d: 7.6, y: 3.5, rise: 3.3, over: 0.55, roof: '#6a6f70', made: 'sheet', wall: '#4f7272', walled: 'wood', edge: '#dcdcd2' }));
    g.within(-1.6, 0, 6.9, 0, () => lit.within(-1.6, 0, 6.9, 0, () => { pane(g, lit, 0, 4.5, 0.8, 1, '#e6e4da', fine, 0.04, 71); if (fine) { g.paint('#3f6f86', 'wood'); for (const x of [-2.4, 0, 2.4]) for (const s of [-1, 1]) face(g, x + s * 0.86 - 0.2, 1.15, x + s * 0.86 + 0.2, 2.6, 0.08); g.paint('#e6e4da', 'wood'); for (const x of [-2.4, 0, 2.4]) g.tri([x - 0.75, 2.75, 0.09], [x + 0.75, 2.75, 0.09], [x, 3.15, 0.09]); } }));
    g.paint('#8f5a45', 'brick').block(-1.6, 6, 3.4, 0.8, 1.7, 0.8);
    // The yard, the porch at the side, firewood, a fence of pales.
    g.paint('#6d5340', 'wood').box(-5.2, 0, -7.6, 4, 2.7, -2.1, 'du');
    g.within(-0.6, 0, -4.9, 0, () => gable(g, { w: 9.2, d: 5.5, y: 2.7, rise: 1.7, over: 0.4, roof: '#7a746a', made: 'sheet', wall: '#6d5340', walled: 'wood', edge: '#5b4a3a' }));
    g.paint(LOG, 'wood').box(2.2, 0, 0.4, 4.2, 2.4, 3.2, 'd'); lean(g, 2.2, 0.2, 4.5, 3.4, 3, 2.5, '#6a6f70', 'sheet');
    if (fine) { g.paint('#7d6a55', 'wood'); for (let x = 2.6; x < 6.2; x += 0.42) g.box(x - 0.1, 0, 7.4, x + 0.1, 1.2, 7.46, 'd'); g.paint('#a5804f', 'wood').box(4.6, 0, -6, 5.8, 1.4, -1).box(6.1, 0, -3, 6.25, 1.2, 7.4, 'd'); }
  },
};
/** The far north on frozen ground: three floors that stand on piles so that their warmth does not thaw it, faces of coloured sheet, pipes above the earth. */
const onPiles: Piece = {
  name: 'Flats on piles, Arctic', w: 38, d: 16, near: 420,
  draw(g, fine, lit) {
    const [w, d, st, y] = [34, 11, 2.9, 1.8];
    g.paint('#7f7c76', 'concrete');
    for (let x = -16; x <= 16; x += fine ? 4 : 16) for (const z of fine ? [-5, 0, 5] : [-5, 5]) g.box(x - 0.25, 0, z - 0.25, x + 0.25, y, z + 0.25, 'ud');
    g.box(-w / 2, y - 0.35, -d / 2, w / 2, y, d / 2, 'u');
    round(g, w, d, 'snew', (s, n) => lit.within(s.x, 0, s.z, s.turn, () => front(g, lit, 0, 0, { w: s.span, y, floors: 3, storey: st, bays: 'sn'.includes(n) ? 11 : 3, colour: '#ffffff', tint: 1, seed: n.charCodeAt(0) + 3, share: 0.62 })));
    deck(g, w, d, y + st * 3, 0.5, '#d8d6cc', 'enamel', '#a8a49a');
    for (const x of [-9, 9]) { g.paint('#a3121a', 'enamel').box(x - 1.6, 0.2, d / 2, x + 1.6, y + 3, d / 2 + 2, 'n'); g.paint('#6f6a62', 'concrete').beam([x, 0.1, d / 2 + 2.7], [x, y, d / 2 + 1.6], 2, 0.3); bulb(lit, x, y + 2.6, d / 2 + 2.15, 0.18); }
    g.paint('#a7aaa8', 'enamel').bar([-18.6, 1.1, -7.2], [18.6, 1.1, -7.2], 0.4, fine ? 7 : 4);
  },
};

/** Brick, back to back with their yards: five houses in a row under one slate roof, as whole towns were built round the mills. */
const row: Piece = {
  name: 'Row of brick houses, northern Europe', w: 28, d: 18, near: 340,
  draw(g, fine, lit) {
    const [n, w, h] = [5, 5.4, 5.8];
    const W = n * w;
    g.paint('#ffffff', 'brick', { tint: 1 }).grounded(1.4).box(-W / 2, 0, -1.5, W / 2, h, 7, 'du').grounded(0);
    g.within(0, 0, 2.75, 0, () => gable(g, { w: W, d: 8.5, y: h, rise: 3, over: 0.25, roof: INK.slate, made: 'sheet', wall: '#80584a', walled: 'brick', edge: '#6a5a4c' }));
    for (let i = 0; i < n; i += 1) {
      const x = (i - 2) * w;
      const c = ['#7a2a22', '#2f4f4a', '#23394d', '#b38a3a', '#4a3a30'][i] as string;
      g.within(x, 0, 7, 0, () => lit.within(x, 0, 7, 0, () => { door(g, -1.5, 1, 2.2, c); pane(g, lit, 1, 0.9, 1.5, 1.5, '#e8e2d2', fine, 0, i * 3); pane(g, lit, 1, 3.7, 1.3, 1.4, '#e8e2d2', fine, 0, i * 3 + 1); if (fine) pane(g, lit, -1.5, 3.7, 0.9, 1.4, '#e8e2d2', true, 0, i * 3 + 2); }));
      g.within(x, 0, -1.5, 180, () => lit.within(x, 0, -1.5, 180, () => pane(g, lit, 1, 3.6, 1.1, 1.3, '#e8e2d2', false, 0, i * 5)));
      if (i % 2 === 0) g.paint('#7d4a3a', 'brick').block(x - w / 2 + (i === 0 ? 0.6 : 0), h + 1.6, 2.7, 1.1, 2.5, 0.7);
      // The scullery, the yard with its wall, the shed.
      g.paint('#80584a', 'brick').box(x - 2.5, 0, -4.6, x - 0.2, 2.6, -1.5, 'ds'); lean(g, x - 2.6, -1.5, x - 0.1, -4.7, 3.2, 2.6, '#5e6062', 'sheet'); g.paint('#5e6062', 'sheet').quad([x - 0.1, 2.6, -4.7], [x - 2.6, 2.6, -4.7], [x - 2.6, 3.2, -1.5], [x - 0.1, 3.2, -1.5]);
      if (fine) g.paint('#755246', 'brick').box(x + w / 2 - 0.1, 0, -8.4, x + w / 2 + 0.1, 1.7, -1.5, 'ds');
    }
    g.paint('#755246', 'brick').box(-W / 2, 0, -8.5, W / 2, 1.7, -8.3).box(-W / 2, 0, -8.4, -W / 2 + 0.2, 1.7, -1.5, 'ds');
    flat(g.paint('#7a7468', 'paving'), -W / 2, -8.4, W / 2, -1.5, 0.05);
  },
};
/** A house of the old town: three floors and a shop, its steep gable to the street, plaster in its own colour. From the Rhine to the Vistula. */
const gabled: Piece = {
  name: 'Gabled town house, Europe', w: 9, d: 15, near,
  draw(g, fine, lit) {
    const WALL = '#ffffff';
    room(g, lit, fine, { x: 0, z: 0, w: 8.6, d: 12, h: 9, wall: WALL, tint: 1, foot: '#7d7468', frame: '#ece6d6', holes: [['s', 2.8, 1.2, 0, 2.5, '#4a3526'], ['s', -1.2, 4.2, 0.8, 1.9], ...([3.8, 6.7] as const).flatMap((y): Hole[] => [['s', -2.7, 1.1, y, 1.5], ['s', 0, 1.1, y, 1.5], ['s', 2.7, 1.1, y, 1.5], ['n', -2, 1.1, y, 1.4], ['n', 2, 1.1, y, 1.4]])] });
    g.within(0, 0, 0, 90, () => gable(g, { w: 12, d: 8.6, y: 9, rise: 5.2, over: 0.3, roof: '#7f5344', tint: 0.08, made: 'terrace', wall: WALL, wallTint: 1, edge: '#6a4434' }));
    g.within(0, 0, 6, 0, () => lit.within(0, 0, 6, 0, () => { pane(g, lit, 0, 10.2, 1, 1.4, '#ece6d6', fine, 0.04, 33); if (fine) { g.paint('#ece6d6', 'plaster').box(-4.3, 3.2, 0, 4.3, 3.4, 0.16, 'n').box(-4.3, 8.9, 0, 4.3, 9.1, 0.2, 'n'); } }));
    g.paint('#80584a', 'brick').block(1.6, 11.5, -2.6, 1.3, 3, 0.8);
    bulb(lit, 3.8, 3, 6.4, 0.14);
  },
};
/** A farm of the north: the house and the barn under tall roofs, with a yard between them. */
const farmstead: Piece = {
  name: 'Farm, northern Europe', w: 24, d: 22, near: 320,
  draw(g, fine, lit) {
    flat(g.paint('#8f8371', 'paving'), -8, -2, 11, 10, 0.05);
    room(g, lit, fine, { x: -5, z: -6, w: 13, d: 7.6, h: 3.4, wall: '#ffffff', tint: 1, foot: '#6a5a4c', frame: '#ece6d6', holes: [['s', 0, 1.1, 0, 2.2, '#35583f'], ['s', -4.6, 1.1, 1, 1.4], ['s', -2.2, 1.1, 1, 1.4], ['s', 2.4, 1.1, 1, 1.4], ['s', 4.8, 1.1, 1, 1.4], ['n', -3, 1.1, 1, 1.4], ['n', 3, 1.1, 1, 1.4], ['w', 0, 1.1, 1, 1.4]] });
    g.within(-5, 0, -6, 0, () => gable(g, { w: 13, d: 7.6, y: 3.4, rise: 4.2, over: 0.5, roof: '#7f5344', tint: 0.08, made: 'terrace', wall: '#9a6450', walled: 'brick', edge: '#5b4a3a' }));
    g.paint('#80584a', 'brick').block(-3, 6.4, -6, 0.9, 2, 0.8);
    // The barn stands across, its doors to the yard.
    g.paint('#6b4736', 'wood').box(4, 0, -7, 11.4, 4.2, 9, 'du');
    g.within(7.7, 0, 1, 90, () => gable(g, { w: 16, d: 7.4, y: 4.2, rise: 4.6, over: 0.4, roof: '#7a5a48', made: 'terrace', wall: '#6b4736', walled: 'wood', edge: '#5b4a3a' }));
    g.within(4, 0, 1, 90, () => { face(g.paint('#35583f', 'wood'), -1.9, 0, 1.9, 3.4, 0.05); if (fine) for (const x of [-5, 5]) face(g.paint('#4a3a30', 'wood'), x - 0.6, 0, x + 0.6, 2, 0.05); });
    if (fine) { g.paint('#c2a563', 'straw').box(-2, 0, 6.4, 2, 2.2, 8.8).box(-1.2, 2.2, 6.8, 1.4, 3.3, 8.6); g.paint('#5f6f3c', 'fodder').box(-11.6, 0, 9.6, -0.5, 1.2, 10.2); g.paint('#6f8a44', 'fodder').box(-11, 0, 0, -8.6, 0.6, 7).box(-7.6, 0, 1.5, -5.4, 0.5, 7); }
    bulb(lit, 3.6, 3.7, 1, 0.16);
  },
};

/** Dry country: rooms two floors high round a court that keeps the night's cool, blind to the street, a tower that catches the wind. From the Nile to the Indus. */
const court: Piece = {
  name: 'House round a court, desert', w: 17, d: 17, near,
  draw(g, fine, lit) {
    const MUD = '#ffffff';
    const wall = { made: 'plaster', tint: 0.92 } as const;
    flat(g.paint('#b8996c', 'paving'), -4, -3, 4, 4, 0.06);
    const block = (x: number, z: number, w: number, d: number, h: number, holes: readonly Hole[]): void => { room(g, lit, fine, { x, z, w, d, h, wall: MUD, ...wall, frame: '#6b4a30', holes }); g.within(x, 0, z, 0, () => { flat(g.paint('#bfa27a', 'terrace'), -w / 2, -d / 2, w / 2, d / 2, h - 0.5); if (fine) deck(g, w, d, h - 0.5, 0.9, '#cbb088', 'plaster', '#bfa27a'); }); };
    block(0, -5.5, 16, 5, 6.6, [['s', -2, 1, 0, 2.1, '#3f6b66'], ['s', 2, 1, 3.7, 1.7], ['s', -2, 1, 3.7, 1.7], ['n', 0, 0.7, 4.6, 0.8]]);
    block(-6, 2.5, 4, 11, 3.6, [['e', -2, 0.9, 0, 2, '#3f6b66'], ['w', 1, 0.6, 2.3, 0.6]]);
    block(6, 2.5, 4, 11, 3.6, [['w', 2, 0.9, 0, 2, '#3f6b66'], ['e', 2, 0.6, 2.3, 0.6]]);
    block(0, 6.4, 8, 3.2, 3.4, [['s', -1.6, 1.5, 0, 2.4, '#7a4a2a'], ['s', 2.2, 0.6, 2.2, 0.6]]);
    g.paint('#cbb088', 'plaster').box(-7.6, 6, -7.6, -5.2, 10.4, -5.4, 'd');
    if (fine) { g.paint('#3a2e24', 'plain', { open: 0.4 }); for (const z of [-5.38]) for (let i = 0; i < 4; i += 1) face(g, -7.4 + i * 0.56, 8.4, -7.1 + i * 0.56, 10, z); g.paint('#6b4a30', 'wood'); for (let i = 0; i < 6; i += 1) g.box(-4 + i * 1.6, 2.9, 8, -3.9 + i * 1.6, 3, 8.5, 'n'); }
  },
  dress: [],
};
/** The same country, those who had less: one floor of earth or block, a flat roof with rods and a bed on it, a wall round the yard. */
const cube: Piece = {
  name: 'Earth house, desert', w: 12, d: 14, near,
  draw(g, fine, lit) {
    flat(g.paint('#b0926a', 'soil'), -5.8, -6.8, 5.8, 6.8, 0.04);
    room(g, lit, fine, { x: -0.6, z: -4, w: 10.4, d: 5.2, h: 3.4, wall: '#ffffff', tint: 0.92, frame: '#6b4a30', holes: [['s', -2, 1, 0, 2, '#3b6a74'], ['s', 1.4, 0.8, 1.2, 0.9], ['w', 0, 0.6, 1.9, 0.6]] });
    g.within(-0.6, 0, -4, 0, () => { flat(g.paint('#bfa27a', 'terrace'), -5.2, -2.6, 5.2, 2.6, 3); if (fine) deck(g, 10.4, 5.2, 3, 0.5, '#c2a277', 'plaster', '#bfa27a'); });
    room(g, lit, fine, { x: 3.8, z: 1.4, w: 3.6, d: 4.4, h: 2.7, wall: '#c2a277', holes: [['w', 0, 0.9, 0, 1.9, '#6b4a30']] }); flat(g.paint('#b59a70', 'terrace'), 2, -0.8, 5.6, 3.6, 2.7);
    g.paint('#bd9d72', 'plaster').box(-5.8, 0, 6.4, -1, 1.9, 6.8).box(0.6, 0, 6.4, 5.8, 1.9, 6.8).box(-5.8, 0, -1.4, -5.4, 1.9, 6.4, 'dns').box(5.4, 0, 3.6, 5.8, 1.9, 6.4, 'dns');
    if (fine) { lean(g, -4.6, -1.4, 1, 1.4, 2.8, 2.3, '#8a7348', 'straw'); posts(g, [-4.4, -1.8, 0.8], 1.2, 0, 2.3, 0.07, '#6b4a30'); g.paint('#33454f', 'enamel').post(-3.6, 3, -5, 0.5, 1.1, 7); }
  },
};

/** Two round rooms of earth under cones of grass, a fence of stalks, a store on its feet. From Senegal to Malawi. */
const rounds: Piece = {
  name: 'Round houses, savanna', w: 17, d: 16, near,
  draw(g, fine, lit) {
    const n = fine ? 13 : 7;
    flat(g.paint('#b5825a', 'soil'), -7.6, -7.2, 7.6, 7.2, 0.04);
    const hut = (x: number, z: number, r: number, turn: number): void => { g.within(x, 0, z, turn, () => lit.within(x, 0, z, turn, () => { g.paint('#ad7850', 'plaster').grounded(1).lathe(0, 0, 0, [[r, 0], [r * 0.97, 2.1]], n).grounded(0).paint('#9c8450', 'straw').lathe(0, 1.8, 0, [[r + 0.8, 0], [r * 0.5, r * 0.75], [0, r * 1.32]], n); if (fine) { door(g, 0, 0.9, 1.7, '#3a2a20', r - 0.03); g.paint('#7d6638', 'straw').lathe(0, 1.8 + r * 1.2, 0, [[0.35, 0], [0.12, 0.5], [0, 0.55]], 6); } if (hash2(Math.round(x), Math.round(z), 4) < 0.6) face(lamp(lit, Math.round(x * 3)), -0.35, 0.1, 0.35, 1.6, r + 0.08); })); };
    hut(-3.8, -3.2, 2.7, -20); hut(3.6, -3.6, 2.4, 25); hut(4.4, 3, 1.9, 80);
    g.paint('#b98a5e', 'plaster').lathe(-4.4, 0.5, 3, [[0.8, 0], [1.1, 0.7], [0.9, 1.7]], n).paint('#9c8450', 'straw').lathe(-4.4, 2, 3, [[1.4, 0], [0, 1.1]], n);
    if (fine) { g.paint('#a08a55', 'straw'); for (const [x0, z0, x1, z1] of [[-7.4, 6.8, -1.2, 7], [1.4, 6.8, 7.4, 7], [-7.5, -1, -7.3, 6.8], [7.3, 5, 7.5, 6.8]] as const) g.box(x0, 0, z0, x1, 1.5, z1); g.paint('#5b4030', 'wood'); for (const x of [-4.9, -3.9]) g.box(x - 0.1, 0, 2.6, x + 0.1, 0.6, 3.4, 'u'); g.paint('#2f2a26', 'plain').lathe(0, 0, 1.6, [[0.3, 0], [0.42, 0.3], [0.3, 0.5]], 7); }
  },
};
/** A town yard of West Africa: rooms in a row under one slope of sheet, doors to the shared yard, a wall with a gate, a kitchen of its own. */
const yard: Piece = {
  name: 'Yard house, West African town', w: 17, d: 18, near,
  draw(g, fine, lit) {
    flat(g.paint('#b07a52', 'soil'), -8.2, -8.6, 8.2, 8.6, 0.04);
    room(g, lit, fine, { x: 0, z: -6, w: 16, d: 4.6, h: 3, wall: '#ffffff', tint: 1, foot: '#8a5a40', frame: '#4f6f5a', holes: [['s', -5.6, 0.9, 0, 2.05, '#2f6f6a'], ['s', -1.8, 0.9, 0, 2.05, '#3b6a94'], ['s', 2, 0.9, 0, 2.05, '#2f6f6a'], ['s', 5.8, 0.9, 0, 2.05, '#8a4a2a'], ['s', -3.7, 0.9, 1.1, 0.9], ['s', 0.1, 0.9, 1.1, 0.9], ['s', 3.9, 0.9, 1.1, 0.9]] });
    lean(g, -8.3, -8.7, 8.3, -2.1, 3.9, 3, '#9a7a5e', 'sheet'); posts(g, fine ? [-7.8, -4, 0, 4, 7.8] : [-7.8, 7.8], -2.4, 0, 3.05, 0.08, '#e0d6c0');
    for (const s of [1, -1]) g.within(s * 8, 0, -6, s > 0 ? -90 : 90, () => g.paint('#b98a66', 'plaster').tri([s > 0 ? -2.3 : 2.3, 3, 0], [2.3 * s, 3, 0], [2.3 * s, 3.7, 0]));
    room(g, lit, fine, { x: -6, z: 1.6, w: 4, d: 6.6, h: 2.6, wall: '#c79468', holes: [['e', 0, 0.9, 0, 1.95, '#5a4030'], ['e', 2, 0.8, 1.1, 0.8]] }); g.within(-6, 0, 1.6, 90, () => lean(g, -3.5, -2.3, 3.5, 2.4, 3.1, 2.6, '#8a5a42', 'sheet'));
    g.paint('#bd8a60', 'plaster').box(-8.2, 0, 8.2, 0.4, 1.9, 8.5).box(3.2, 0, 8.2, 8.2, 1.9, 8.5).box(7.9, 0, -3.6, 8.2, 1.9, 8.2, 'dns').box(-8.2, 0, 5, -7.9, 1.9, 8.2, 'dns');
    if (fine) { g.paint('#3b6a74', 'sheet').box(0.5, 0.1, 8.3, 1.8, 2, 8.38, ''); g.paint('#6b4a30', 'wood').box(3, 0, 3, 5, 0.5, 3.6); g.paint('#33454f', 'enamel').post(6.8, 0, -1.2, 0.5, 1.2, 7); }
  },
};

/** What the apartheid state built by the hundred thousand from 1951 on, plan 51/6: four rooms, no bath, a low roof; and the rooms its people have added behind. */
const matchbox: Piece = {
  name: 'Four-room township house, southern Africa', w: 14, d: 20, near,
  draw(g, fine, lit) {
    room(g, lit, fine, { x: 0, z: 1.6, w: 8, d: 6.4, h: 2.7, wall: '#ffffff', made: 'brick', tint: 1, frame: '#d8d2c4', holes: [['s', -0.6, 0.9, 0, 2.05, '#4a6a5a'], ['s', -2.6, 1.3, 1, 1.1], ['s', 2, 1.3, 1, 1.1], ['e', 0, 1.1, 1, 1], ['w', 0, 1.1, 1, 1], ['n', -1.6, 0.9, 0, 2, '#6b4a34'], ['n', 1.8, 1.1, 1, 1]] });
    g.within(0, 0, 1.6, 0, () => gable(g, { w: 8, d: 6.4, y: 2.7, rise: 1.15, over: 0.35, roof: '#918e86', made: 'sheet', wall: '#a5705a', walled: 'brick', edge: '#7d7468' }));
    if (fine) g.paint('#80584a', 'brick').block(2.8, 3, 2.6, 0.6, 1.3, 0.6);
    // Behind: two rooms of sheet that are let or lived in, the closet in the corner.
    room(g, lit, fine, { x: -3.8, z: -6.6, w: 5.4, d: 3.4, h: 2.3, wall: '#7f8a86', made: 'sheet', holes: [['s', -0.8, 0.8, 0, 1.9, '#8a4a2a'], ['s', 1.2, 0.7, 1, 0.7]] }); lean(g, -6.7, -8.5, -0.9, -4.6, 2.75, 2.3, '#9a7a62', 'sheet');
    g.paint('#a5705a', 'brick').box(4.6, 0, -8.6, 6, 2.2, -7.2); 
    g.paint('#9a8f80', 'concrete').box(-6.6, 0, 9.4, -1.6, 0.9, 9.6).box(0.2, 0, 9.4, 6.6, 0.9, 9.6);
    if (fine) { for (const s of [-1, 1]) g.box(s * 6.6 - 0.08, 0, -8.8, s * 6.6 + 0.08, 0.9, 9.5, 'dns'); g.paint('#6f8a44', 'fodder').box(2, 0, 6, 5.8, 0.5, 8.6); washingLine(g); }
  },
};
const washingLine = (g: Solid): void => { const rnd = chance(77); g.paint('#5a5a56', 'enamel').box(0.4, 0, -5.4, 0.5, 2, -5.3).box(6, 0, -5.4, 6.1, 2, -5.3); for (let x = 0.8; x < 5.4; x += 1.1) { const h = rnd.span(0.7, 1.2); g.paint(rnd.of(['#e4ded0', INK.red, INK.ochre, '#5d7f95', '#d9c9b0']), 'plain', { sway: 0.08 }); face(g, x, 1.95 - h, x + 0.85, 1.95, -5.35); g.quad([x + 0.85, 1.95 - h, -5.37], [x, 1.95 - h, -5.37], [x, 1.95, -5.37], [x + 0.85, 1.95, -5.37]); } };
/** A bungalow of the settlers' side: a hipped roof of red sheet, a verandah on two sides, garden all round. */
const stoep: Piece = {
  name: 'Bungalow with a verandah', w: 20, d: 18, near,
  draw(g, fine, lit) {
    room(g, lit, fine, { x: 0, z: -1.5, w: 14, d: 10, h: 3.4, wall: '#ffffff', tint: 1, foot: '#7a4a3a', frame: '#ece6d6', holes: [['s', 0, 1.1, 0, 2.3, '#35583f'], ['s', -4.4, 1.8, 0.8, 1.6], ['s', 4.4, 1.8, 0.8, 1.6], ['e', 0, 1.4, 0.9, 1.5], ['w', 0, 1.4, 0.9, 1.5], ['n', -4, 1.3, 0.9, 1.4], ['n', 4, 1.3, 0.9, 1.4]] });
    g.within(0, 0, -1.5, 0, () => hip(g, { w: 14, d: 10, y: 3.5, rise: 2.9, over: 0.5, roof: '#85564a', tint: 0.08, made: 'sheet', edge: '#e0d8c6' }));
    g.paint('#9a5a48', 'paving').box(-7.4, 0, 3.5, 7.4, 0.3, 6.4); lean(g, -7.6, 3.4, 7.6, 6.7, 3.4, 2.7, '#a86048', 'sheet'); posts(g, fine ? [-7.2, -3.6, 0, 3.6, 7.2] : [-7.2, 7.2], 6.3, 0.3, 2.75, 0.09, '#ece6d6');
    g.paint('#80584a', 'brick').block(4, 4.4, -2, 0.9, 2.6, 0.9); bulb(lit, 1.4, 2.5, 3.8, 0.13);
    if (fine) g.paint('#5f7040', 'fodder').box(-9.6, 0, 8, -1.6, 1, 8.5).box(1.6, 0, 8, 9.6, 1, 8.5);
  },
};

/** The islands: boards on a raised floor, a verandah all along the front, a hipped roof of sheet, shutters propped open to the wind. */
const lanai: Piece = {
  name: 'Verandah house, islands', w: 14, d: 14, near,
  draw(g, fine, lit) {
    const y = 0.8;
    g.paint('#6b5a48', 'wood'); for (const x of [-5, 0, 5]) for (const z of [-4.6, 0, 4.8]) g.box(x - 0.15, 0, z - 0.15, x + 0.15, y, z + 0.15, 'ud');
    g.paint('#9a7f5e', 'wood').box(-5.6, y - 0.15, -5.2, 5.6, y, 5.4, '');
    room(g, lit, fine, { x: 0, z: -1.6, w: 10.8, d: 7, h: 2.7, y, wall: '#ffffff', made: 'wood', tint: 0.95, frame: '#ece6d6', holes: [['s', 0, 1, 0, 2.1, '#2f5f7f'], ['s', -3.4, 1.5, 0.8, 1.3], ['s', 3.4, 1.5, 0.8, 1.3], ['e', 0, 1.4, 0.8, 1.2], ['w', 0, 1.4, 0.8, 1.2], ['n', -2.6, 1.3, 0.8, 1.2], ['n', 2.6, 1.3, 0.8, 1.2]] });
    hip(g, { w: 11, d: 10.6, y: y + 2.75, rise: 2.8, over: 0.55, roof: '#9a5a48', made: 'sheet', edge: '#e0d8c6' });
    posts(g, fine ? [-5.3, -2, 2, 5.3] : [-5.3, 5.3], 5.1, y, y + 2.6, 0.08, '#ece6d6');
    g.paint('#8d7658', 'wood').box(-1, 0, 5.4, 1, 0.4, 6.4); if (fine) { g.paint('#ece6d6', 'wood').box(-5.3, y + 0.8, 5.05, -1.2, y + 0.9, 5.15).box(1.2, y + 0.8, 5.05, 5.3, y + 0.9, 5.15); g.paint('#33454f', 'enamel').post(5.9, 0, -4.6, 0.6, 1.7, 8); }
    bulb(lit, 1, y + 2.3, 5, 0.12);
  },
};
/** An atoll: a house that is a roof, open at its sides, mats that are let down when it blows, on a floor of white coral; the cook house apart. */
const fale: Piece = {
  name: 'Open house, atoll', w: 15, d: 13, near,
  draw(g, fine, lit) {
    flat(g.paint('#d8cdb2', 'ballast'), -6.8, -5.6, 6.8, 5.8, 0.05);
    g.paint('#cfc4a8', 'ballast').box(-5, 0, -3.6, 3, 0.45, 2.6);
    posts(g, fine ? [-4.6, -2.3, 0, 2.6] : [-4.6, 2.6], 2.3, 0.45, 2.3, 0.11, '#7d6248'); posts(g, fine ? [-4.6, -2.3, 0, 2.6] : [-4.6, 2.6], -3.3, 0.45, 2.3, 0.11, '#7d6248');
    g.within(-1, 0, -0.5, 0, () => hip(g, { w: 8.4, d: 6.6, y: 2.3, rise: 3.1, over: 0.5, roof: '#9a8658', made: 'straw', edge: '#6f5c3c' }));
    if (fine) { g.paint('#c2ab78', 'jute'); face(g, -4.6, 0.6, -2.3, 2.2, 2.25); g.box(-4.7, 0.5, -3.3, -4.6, 2.2, 2.2, 'ud'); g.paint('#a3423a', 'jute'); flat(g, -1.6, -2, 1.8, 1, 0.48); }
    room(g, lit, fine, { x: 5, z: -3.4, w: 2.8, d: 3, h: 2, wall: '#b59a6a', made: 'jute', holes: [['s', 0, 0.8, 0, 1.7, '#4a3828']] }); g.within(5, 0, -3.4, 0, () => gable(g, { w: 2.8, d: 3, y: 2, rise: 1.1, over: 0.3, roof: '#8f8c84', made: 'sheet', wall: '#b59a6a', walled: 'jute' }));
    lit.paint('#9c6a30', 'lamp').box(-0.3, 1.9, -0.6, 0.1, 2.1, -0.2, '');
  },
};

/** East Asia: halls under grey tile round a court, white walls, the ridge drawn up at its ends. */
const tiled: Piece = {
  name: 'Court house under grey tile, East Asia', w: 17, d: 18, near,
  draw(g, fine, lit) {
    flat(g.paint('#9a9184', 'paving'), -7.8, -8.4, 7.8, 8.4, 0.05);
    const GREY = '#5a5e60';
    const hall = (x: number, z: number, w: number, d: number, h: number, rise: number, turn: number, holes: readonly Hole[]): void => { g.within(x, 0, z, turn, () => lit.within(x, 0, z, turn, () => {
      room(g, lit, fine, { x: 0, z: 0, w, d, h, wall: '#ffffff', tint: 0.9, foot: '#6d6a64', frame: '#6b3a2a', holes });
      gable(g, { w, d, y: h, rise, over: 0.45, roof: GREY, made: 'terrace', wall: '#e6e0d2', edge: '#54443a' });
      if (fine) { g.paint('#484c4e', 'enamel').box(-w / 2 - 0.4, h + rise - 0.05, -0.16, w / 2 + 0.4, h + rise + 0.28, 0.16, 'd'); for (const s of [-1, 1]) g.tri([s * (w / 2 - 0.2), h + rise + 0.25, 0.1 * s], [s * (w / 2 + 0.45), h + rise + 0.25, 0.1 * s], [s * (w / 2 + 0.6), h + rise + 0.8, 0]); }
    })); };
    hall(0, -5.6, 14, 5, 3.6, 2.1, 0, [['s', 0, 1.6, 0, 2.6, '#7a3426'], ['s', -4, 1.6, 0.9, 1.5], ['s', 4, 1.6, 0.9, 1.5], ['n', 0, 0.9, 1.8, 0.8]]);
    hall(-5.6, 1.4, 7.4, 3.8, 2.8, 1.5, -90, [['s', -1.6, 1, 0, 2.1, '#7a3426'], ['s', 1.4, 1.2, 0.9, 1.2]]);
    hall(5.6, 1.4, 7.4, 3.8, 2.8, 1.5, 90, [['s', 1.6, 1, 0, 2.1, '#7a3426'], ['s', -1.4, 1.2, 0.9, 1.2]]);
    g.paint('#e2dccd', 'plaster').box(-7.6, 0, 7.6, 0.8, 2.3, 7.9).box(3, 0, 7.6, 7.6, 2.3, 7.9);
    if (fine) g.within(1.9, 0, 7.7, 0, () => { g.paint('#7a3426', 'wood').box(-1.1, 0, -0.1, 1.1, 2.4, 0.05, 'd'); gable(g, { w: 2.8, d: 1.2, y: 2.6, rise: 0.6, over: 0.25, roof: GREY, made: 'terrace' }); });
  },
};
/** A shop with two floors of rooms over it, narrow and deep, its arcade joined to the next one's: the street of every port from Canton to Penang. */
const shophouse: Piece = {
  name: 'Shop house with an arcade, South-East Asia', w: 6, d: 18, near,
  draw(g, fine, lit) {
    const c = '#ffffff';
    g.paint(c, 'plaster', { tint: 1 }).box(-2.95, 0, -8, 2.95, 9.4, 5, 'du').box(-2.95, 3.4, 5, 2.95, 10.2, 7.6, 'nu');
    g.paint('#e6dfce', 'plaster').box(-2.95, 0, 7, -2.45, 3.4, 7.6, 'ud').box(2.45, 0, 7, 2.95, 3.4, 7.6, 'ud');
    g.within(0, 0, 5, 0, () => lit.within(0, 0, 5, 0, () => { face(g.paint('#3a342e', 'sheet'), -2.4, 0, 2.4, 2.9, 0.03); face(lamp(lit, 3), -2.2, 0.2, 0.6, 2.7, 0.06); }));
    g.within(0, 0, 7.6, 0, () => lit.within(0, 0, 7.6, 0, () => { for (const y of [4.2, 7.2]) for (const x of fine ? [-1.7, 0, 1.7] : [0]) pane(g, lit, x, y, fine ? 1 : 4.2, 1.8, '#3f7068', fine, 0, y * 3); if (fine) { g.paint('#efe8d8', 'plaster').box(-2.95, 3.3, 0, 2.95, 3.6, 0.2, 'n').box(-2.95, 6.4, 0, 2.95, 6.6, 0.15, 'n').box(-2.95, 9.6, 0, 2.95, 9.8, 0.2, 'n'); g.paint('#a3121a', 'enamel').box(-2.3, 2.9, -0.4, 2.3, 3.3, -0.3, ''); } }));
    lean(g, -2.95, -1.5, 2.95, 7.4, 11, 9.6, '#a5604a', 'terrace'); g.paint('#a5604a', 'terrace').quad([2.95, 9.2, -8.3], [-2.95, 9.2, -8.3], [-2.95, 11, -1.5], [2.95, 11, -1.5]);
    for (const s of [-1, 1]) g.within(s * 2.95, 0, 0, s > 0 ? -90 : 90, () => { const z = (v: number): number => (s > 0 ? -v : v); if (s > 0) g.paint(c, 'plaster', { tint: 1 }).tri([z(7.4), 9.4, 0], [z(-8), 9.4, 0], [z(-1.5), 11, 0]); else g.paint(c, 'plaster', { tint: 1 }).tri([z(-8), 9.4, 0], [z(7.4), 9.4, 0], [z(-1.5), 11, 0]); });
    bulb(lit, 0, 3, 6.3, 0.14);
  },
};
/** Java and the Malay lands: a low house under a tall tiled roof whose slopes break half way, a deep porch. */
const joglo: Piece = {
  name: 'Tiled house, Java', w: 14, d: 15, near,
  draw(g, fine, lit) {
    room(g, lit, fine, { x: 0, z: -1, w: 10.6, d: 8, h: 2.9, wall: '#ffffff', tint: 0.95, foot: '#7a6a58', frame: '#35583f', holes: [['s', 0, 1.4, 0, 2.2, '#35583f'], ['s', -3.4, 1.3, 0.8, 1.3], ['s', 3.4, 1.3, 0.8, 1.3], ['e', 0, 1.2, 0.8, 1.3], ['w', 0, 1.2, 0.8, 1.3], ['n', 0, 1.2, 0.8, 1.3]] });
    g.paint('#a08c74', 'paving').box(-5.4, 0, 3, 5.4, 0.25, 6.2);
    const [T, z] = ['#a05a40', 0.6];
    const ring = (w0: number, d0: number, y0: number, w1: number, d1: number, y1: number): void => { g.within(0, 0, z, 0, () => { g.paint(T, 'terrace'); g.quad([-w0, y0, d0], [w0, y0, d0], [w1, y1, d1], [-w1, y1, d1]).quad([w0, y0, -d0], [-w0, y0, -d0], [-w1, y1, -d1], [w1, y1, -d1]).quad([w0, y0, d0], [w0, y0, -d0], [w1, y1, -d1], [w1, y1, d1]).quad([-w0, y0, -d0], [-w0, y0, d0], [-w1, y1, d1], [-w1, y1, -d1]); }); };
    ring(6.4, 6.3, 2.5, 3.6, 3.1, 4.1); ring(3.6, 3.1, 4.1, 2.2, 0.05, 6.8);
    g.within(0, 0, z, 0, () => g.paint('#54443a', 'wood', { open: 0.5 }).quad([-6.4, 2.45, -6.3], [6.4, 2.45, -6.3], [6.4, 2.45, 6.3], [-6.4, 2.45, 6.3]));
    posts(g, fine ? [-5, -1.7, 1.7, 5] : [-5, 5], 5.9, 0.25, 2.6, 0.1, '#6b4a34'); bulb(lit, 0, 2.2, 5, 0.13);
  },
};
/** A low house of the plains and coasts of Latin America: one floor along the street, tall windows with grilles, tile in a long slope, the patio behind. */
const patio: Piece = {
  name: 'Patio house, Latin America', w: 15, d: 18, near,
  draw(g, fine, lit) {
    flat(g.paint('#a98a68', 'paving'), -7, -8.4, 7, 8, 0.05);
    room(g, lit, fine, { x: 0, z: 4.6, w: 14.4, d: 6, h: 4.2, wall: '#ffffff', tint: 1, foot: '#6b4a3a', frame: '#ece6d6', holes: [['s', 0, 1.4, 0, 2.7, '#3f5f4a'], ['s', -4.8, 1.2, 0.7, 2.1], ['s', -2.4, 1.2, 0.7, 2.1], ['s', 2.4, 1.2, 0.7, 2.1], ['s', 4.8, 1.2, 0.7, 2.1], ['n', -3, 1, 0, 2.2, '#6b4a34'], ['n', 3, 1.2, 0.9, 1.3]] });
    g.within(0, 0, 4.6, 0, () => gable(g, { w: 14.4, d: 6, y: 4.2, rise: 1.6, over: 0.5, roof: '#8d5843', tint: 0.08, made: 'terrace', wall: '#ffffff', wallTint: 1, edge: '#7a4a34' }));
    room(g, lit, fine, { x: -5, z: -3, w: 4.4, d: 9.4, h: 3, wall: '#e0d4ba', holes: [['e', -2, 0.9, 0, 2, '#6b4a34'], ['e', 2, 0.9, 0, 2, '#6b4a34']] }); g.within(-5, 0, -3, 90, () => gable(g, { w: 9.4, d: 4.4, y: 3, rise: 1.2, over: 0.4, roof: '#87523f', tint: 0.08, made: 'terrace', wall: '#e0d4ba' }));
    g.paint('#cdbd9e', 'plaster').box(-7.2, 0, -8.5, 7.2, 2.2, -8.2).box(6.9, 0, -8.2, 7.2, 2.2, 1.6, 'dns');
    if (fine) { g.paint('#6f8a44', 'fodder').box(1, 0, -7.6, 6.2, 0.6, -5.2); g.paint('#8c8275', 'concrete').lathe(1.4, 0, -1.6, [[0.8, 0], [0.8, 0.8], [0.6, 0.8]], 9); }
  },
};

/** Felt over a lattice, bound with rope, its door to the south; round it the fence of boards of a town yard. */
const ger: Piece = {
  name: 'Felt tent in its yard, Mongolia', w: 17, d: 18, near,
  draw(g, fine, lit) {
    const n = fine ? 16 : 9;
    g.paint('#ffffff', 'plaster', { tint: 1 }).lathe(-1, 0, -1, [[3.1, 0], [3.15, 1.65], [0.62, 2.75]], n);
    g.paint('#7f7768', 'plaster').lathe(-1, 0, -1, [[0.64, 2.75], [0, 2.95]], n);
    if (fine) g.paint('#8c7a5e', 'plaster').lathe(-1, 0, -1, [[3.19, 0.5], [3.19, 0.62]], n).lathe(-1, 0, -1, [[3.2, 1.2], [3.2, 1.32]], n);
    g.paint('#b0562c', 'wood').box(-1.6, 0, 1.9, -0.4, 1.6, 2.25, 'n'); face(lamp(lit, 3), -1.3, 0.9, -0.7, 1.4, 2.3);
    g.paint(INK.iron, 'enamel').bar([-0.6, 2.6, -1], [-0.6, 4.1, -1], 0.09, fine ? 5 : 3);
    g.paint('#8a7356', 'wood').box(-8.2, 0, 8.3, 0.6, 1.8, 8.4, 'd').box(4, 0, 8.3, 8.2, 1.8, 8.4, 'd').box(-8.2, 0, -8.4, 8.2, 1.8, -8.3, 'd').box(-8.3, 0, -8.4, -8.2, 1.8, 8.4, 'd').box(8.2, 0, -8.4, 8.3, 1.8, 8.4, 'd');
    g.paint('#6d5340', 'wood').box(4, 0, -7.4, 7.6, 2.2, -4.4, 'du'); lean(g, 3.8, -7.6, 7.8, -4.2, 2.5, 2.1, '#7a746a', 'sheet');
  },
};
export const COUNTRY = { ger, adobe, balcony, stilts, plinth, izba, onPiles, row, gabled, farmstead, court, cube, rounds, yard, matchbox, stoep, lanai, fale, tiled, shophouse, joglo, patio } as const satisfies Record<string, Piece>;
export type CountryName = keyof typeof COUNTRY;
/** What each is washed or painted with, for the colour of the single house. */
export const COATS: Readonly<Partial<Record<CountryName, readonly string[]>>> = {
  ger: ['#eae6da', '#e2ddcf', '#d8d2c2'], balcony: ['#ded3bb', '#d6c4a0', '#c99a6c', '#e2dac8', '#b9785a'], onPiles: ['#c8783f', '#4f7f94', '#c9a849', '#a4503f', '#6f9180'], row: ['#8a5d4e', '#93654f', '#7f5548', '#96705c'], izba: ['#6f5238', '#8a7a5a', '#5f4a36', '#7a6a50'],
  gabled: ['#d3b27a', '#b9705a', '#8fa39a', '#d9cdb0', '#c28f5e', '#a9b3b0', '#c9a08a'], farmstead: ['#ded6c4', '#d6cdb8', '#a86a54', '#e0d2ae'], court: ['#cdb185', '#c4a678', '#d3bb92', '#d8c6a4'], cube: ['#bf9e70', '#c8aa7c', '#b59266', '#cfb58c'],
  yard: ['#c99a70', '#d6b78c', '#9fb0a0', '#bf8a62', '#d9c8a4'], matchbox: ['#a8604a', '#b06a50', '#cbb894', '#9f5a48', '#b9a68a'], stoep: ['#e2dac8', '#d9cdb0', '#cdbb9a'], lanai: ['#dfe0d2', '#9dbab0', '#d9c58f', '#c7d0cc', '#c98f76'],
  tiled: ['#ded8ca', '#d3ccbc', '#cfc3ac'], shophouse: ['#cfa468', '#8fae9f', '#d8cfb8', '#c58670', '#a9bcc2', '#d6b98a'], joglo: ['#ded6c2', '#cfd6c4', '#d9c79e', '#c9d3d0'], patio: ['#d9a860', '#c9785a', '#e0d6c0', '#8fa9a0', '#cf9a7a'], stilts: ['#8a6e50', '#6f8a86', '#9a7f5c', '#7a6a58'],
};
