// Power: where it is made, where it is kept, and the line that carries it to
// the last house. True to size, since on this map a cooling tower beside a
// village is the whole argument.
import { hash2 } from '../chance';
import type { Solid, P3 } from '../solid';
import { bulb, crew, drum, face, fence, flat, front, grove, INK, rails, round, shine, type Dress, type Piece } from './campaign';

/** A cooling tower's shell: its radius by height. Sized on those of Ferrybridge C in Yorkshire, 115 metres high. */
const shell = (s: number): (readonly [number, number])[] => [[44, 7], [38, 24], [32.5, 44], [28.4, 66], [27, 84], [27.6, 100], [29.4, 115]].map(([r, y]) => [(r as number) * s, (y as number) * s] as const);
function coolingTower(g: Solid, x: number, z: number, fine: boolean, dead: boolean): void {
  const n = fine ? 22 : 14;
  const p = shell(1);
  // Legs that let the air in, crossed like laths.
  g.paint('#a39a8a', 'concrete');
  const legs = fine ? 18 : 12;
  for (let i = 0; i < legs; i += 1) { const [a, b, c] = [i, i + 0.5, i + 1].map((k) => (k / legs) * Math.PI * 2) as [number, number, number]; const at = (q: number, r: number, y: number): P3 => [x + Math.cos(q) * r, y, z + Math.sin(q) * r]; g.bar(at(a, 47, 0.4), at(b, 44, 7.2), 0.55, 3); if (fine) g.bar(at(c, 47, 0.4), at(b, 44, 7.2), 0.55, 3); }
  g.paint(dead ? '#a89c88' : '#c9bfac', 'concrete').lathe(x, 0, z, p, n);
  // Rain has drawn dark tongues down from the rim.
  if (dead && fine) { g.paint('#7d7263', 'concrete'); for (let i = 0; i < 9; i += 1) { const a = i * 0.7 + hash2(i, 2, 4); const long = 20 + hash2(i, 1, 4) * 26; const at = (q: number, r: number, y: number): P3 => [x + Math.cos(q) * (r + 0.25), y, z - Math.sin(q) * (r + 0.25)]; g.quad(at(a, 27.5, 114 - long), at(a + 0.02, 27.5, 114 - long), at(a + 0.13, 29.4, 115), at(a - 0.09, 29.4, 115)); } }
  // The inside, seen over the rim.
  g.paint('#6f675c', 'concrete', { open: 0.5 }).lathe(x, 0, z, [[28.6, 115.2], [26.4, 92], [27, 70]], n).lathe(x, 0, z, [[29.6, 114.6], [29.6, 115.4], [28.6, 115.4]], n);
  g.paint('#2a2826', 'plain', { open: 0.25 }).lathe(x, 74, z, [[27.4, 0], [0, 0.05]], n);
  if (!dead) g.paint(INK.red, 'enamel').lathe(x, 0, z, [[27.95, 104], [28.75, 109]], n);
  // The pond under it.
  flat(g.paint(dead ? '#7d7460' : '#3f5552', dead ? 'soil' : 'enamel'), x - 33, z - 33, x + 33, z + 33, 0.25);
  g.paint(INK.concrete, 'concrete').lathe(x, 0, z, [[50, 0], [50, 1.1], [48.6, 1.1], [48.6, 0.2]], n);
}

const SET = (speed: number): Dress => ({ key: 'power.wheel', x: -46, y: 3.4, z: 21.2, walk: [0, speed, 0.03, 0] });
function coal(dead: boolean): Piece {
  return {
    name: dead ? 'Coal station, shut' : 'Coal station, working', w: 330, d: 250, near: 1800, most: 4700,
    // Two units of five hundred megawatts, on the pattern of the big stations of the 1960s and 70s: towers of 115 metres, a stack of 198.
    draw(g, fine, lit) {
      flat(g.paint(dead ? '#94876a' : '#847b6e', 'soil'), -165, -125, 165, 125, 0.03);
      coolingTower(g, -108, -66, fine, dead);
      coolingTower(g, -108, 44, fine, dead);
      // The boiler houses: a steel frame hung with sheet, tall as a cathedral, since the boilers hang from its roof and must be free to stretch.
      const wall = dead ? '#a59b88' : INK.cream;
      for (const x of [2, 52]) {
        g.within(x, 0, -34, 0, () => lit.within(x, 0, -34, 0, () => {
          g.paint(wall, 'sheet').box(-21, 0, -22, 21, 62, 22, 'ud');
          g.paint(dead ? '#7d5446' : INK.oxide, 'sheet').box(-21.2, 44, -22.2, 21.2, 50, 22.2, 'ud');
          flat(g.paint('#7c766b', 'terrace'), -21, -22, 21, 22, 62);
          g.paint(wall, 'sheet').box(-12, 62, -12, 12, 68, 12);
          round(g, 42, 44, 'snew', (s, name) => lit.within(s.x, 0, s.z, s.turn, () => {
            face(g.paint(dead ? '#3d4342' : '#5f787c', 'panes'), -3, 6, 3, 60, 0.1);
            if (!dead) shine(lit, -3, 6, 3, 60, 0.1, 1, '#6a4c26');
            if (fine) { g.paint(INK.teal, 'enamel'); for (const y of [14, 28, 42, 56]) g.box(-s.span / 2, y, 0, s.span / 2, y + 0.4, 0.5, 'n'); if (name !== 'n') for (const c of [-1, 1]) g.box(c * 9 - 0.3, 0, 0, c * 9 + 0.3, 62, 0.4, 'nd'); }
          }));
        }));
        // Filters behind, and the flues to the stack.
        g.paint(INK.sheet, 'sheet').box(x - 15, 8, -92, x + 15, 26, -64, '').paint(INK.steel, 'enamel');
        for (const a of fine ? [-14, 0, 14] : [-14, 14]) for (const b of [-91, -65]) g.block(x + a, 0, b, 0.9, 8, 0.9, 'ud');
        if (fine) for (const a of [-10, 0, 10]) for (const b of [-84, -72]) g.lathe(x + a, 0, b, [[0.6, 3], [4, 8]], 4);
      }
      g.paint(INK.steel, 'sheet').beam([2, 18, -92], [27, 18, -104], 5, 6).beam([52, 18, -92], [27, 18, -104], 5, 6);
      g.paint('#bdb3a2', 'concrete').lathe(27, 0, -106, [[9.5, 0], [6, 198], [5, 198], [4.8, 190]], fine ? 20 : 9);
      for (const y of [150, 172]) { const r = (h: number): number => 9.62 - (h / 198) * 3.5; g.paint(dead ? '#8a5a4c' : INK.red, 'enamel').lathe(27, 0, -106, [[r(y), y], [r(y + 11), y + 11]], fine ? 20 : 9); }
      // The turbine hall along the front, glass from end to end.
      g.within(27, 0, 8, 0, () => lit.within(27, 0, 8, 0, () => {
        g.paint(wall, 'plaster').box(-62, 0, -20, 62, 30, 20, 'ud');
        flat(g.paint('#8d8578', 'terrace'), -62, -20, 62, 20, 30);
        g.paint(dead ? '#7d5446' : INK.red, 'enamel').box(-62.2, 26.5, -20.2, 62.2, 29, 20.2, 'ud');
        for (let i = 0; i < 10; i += 1) { const a = -58 + i * 11.8; face(g.paint(dead && i % 3 === 1 ? '#8a7a5e' : dead ? '#4a5250' : '#7d9598', dead && i % 3 === 1 ? 'wood' : 'panes'), a, 5, a + 8.4, 25, 20.1); if (!dead) shine(lit, a, 5, a + 8.4, 25, 20.1, 2, '#8a6436'); if (fine) g.paint(INK.concrete, 'concrete').box(a + 9.4, 0, 20, a + 10.6, 30, 21.2, 'nd'); }
        if (fine) { g.paint(INK.concrete, 'concrete'); for (let i = 0; i < 6; i += 1) g.box(-50 + i * 20, 30, -8, -42 + i * 20, 32.4, 8); }
      }));
      // One set stands in the open at the end of the hall, as they do where frost is rare: boiler side, two low-pressure casings, alternator, and the fan.
      g.within(-46, 0, 4, 0, () => {
        g.paint(INK.concrete, 'concrete').box(-5, 0, -19, 5, 3.2, 17, 'd');
        const casing = (z: number, long: number, r: number, colour: string): void => { g.paint(colour, 'enamel').within(0, 3.2, z, 0, () => g.lathe(0, 0, 0, [[0, 0], [r, 0.3], [r, long - 0.3], [0, long]], fine ? 12 : 7), 90); };
        casing(-18, 6, 1.9, dead ? '#8a7f6c' : INK.steel); casing(-11, 8, 3.2, dead ? '#93866f' : INK.teal); casing(-2, 8, 3.2, dead ? '#93866f' : INK.teal); casing(7, 9, 2.5, dead ? '#7d5446' : INK.red);
      });
      // Coal: the yard, the bridge that lays it down, the belt up to the bunkers.
      flat(g.paint(dead ? '#6f6a58' : '#3b3733', 'soil'), 96, -110, 160, 60, 0.07);
      if (dead) {
        // Swept bare, and planted.
        for (let i = 0; i < 5; i += 1) flat(g.paint('#6c7a45', 'grass'), 100 + i * 12, -104, 108 + i * 12, 54, 0.12);
      } else for (const [z, r] of [[-78, 1], [-26, 1.1], [26, 0.9]] as const) g.within(128, 0, z, 0, () => g.paint('#26231f', 'soil').sheet(fine ? 12 : 6, fine ? 6 : 3, (u, v) => { const e = Math.min(1, Math.min(u, 1 - u) * 7); return [(u - 0.5) * 54, Math.sin(Math.PI * v) * 13 * r * e, 20 - v * 40]; }, 54, 44));
      g.paint(dead ? '#93815a' : INK.yellow, 'enamel').beam([98, 16, -20], [158, 16, -20], 2.4, 2.6);
      for (const x of [98, 158]) g.beam([x, 0, -25], [x, 15, -20], 1, 1).beam([x, 0, -15], [x, 15, -20], 1, 1);
      g.paint(INK.sheet, 'sheet').beam([98, 4, 40], [76, 30, -10], 3, 3.2);
      // Where the works is shut the upper half of the belt is gone.
      if (!dead) g.beam([76, 30, -10], [66, 58, -34], 3, 3.2); else if (fine) g.paint(INK.sheet, 'sheet').box(78, 0, 34, 81, 3, 48);
      if (fine) { g.paint(INK.teal, 'enamel').bar([76, 0, -8], [76, 28, -10], 0.6, 5).bar([88, 0, 14], [87, 16, 15], 0.5, 5); }
      rails(g, -165, 165, 92, fine);
      if (!dead) for (let i = 0; i < 7; i += 1) g.paint('#6a3a2c', 'enamel').box(20 + i * 14.4, 1, 90.6, 33.5 + i * 14.4, 3.2, 93.4, 'd').paint('#201d1a', 'soil').box(20.4 + i * 14.4, 3.2, 90.9, 33.1 + i * 14.4, 3.7, 93.1, 'd');
      // Offices and the gate.
      g.within(-20, 0, 62, 0, () => lit.within(-20, 0, 62, 0, () => { for (const s of [0, 180]) g.within(0, 0, 0, s, () => lit.within(0, 0, 0, s, () => front(g, lit, 0, 6, { w: 44, y: 0, floors: 3, storey: 3.4, bays: 13, colour: dead ? '#a89c86' : '#d5c39c', share: dead ? 0 : 0.5 }))); g.paint(dead ? '#a89c86' : '#d5c39c', 'plaster').box(-22, 0, -6, 22, 10.2, 6, 'nsud').box(-22.4, 10.2, -6.4, 22.4, 10.9, 6.4); }));
      fence(g, [-165, 122], [-8, 122], 2.4, INK.iron, fine); fence(g, [8, 122], [165, 122], 2.4, INK.iron, fine);
      if (dead) { for (let i = 0; i < 8; i += 1) g.paint(i % 2 ? INK.cream : INK.red, 'enamel').box(-8 + i * 2, 1, 121.9, -6 + i * 2, 1.6, 122.2, ''); }
      if (!dead) { for (const y of [100, 197]) for (const s of [-1, 1]) bulb(lit, 27 + s * 7, y, -106, 0.9, '#c02a14'); for (const [x, z] of [[-40, 76], [0, 76], [40, 76], [80, 76], [98, 50], [98, -50]] as const) bulb(lit, x, 11, z, 0.8, '#e0a85a'); if (fine) { g.paint(INK.iron, 'enamel'); for (const [x, z] of [[-40, 76], [0, 76], [40, 76], [80, 76], [98, 50], [98, -50]] as const) g.bar([x, 0, z], [x, 11, z], 0.2, 4); } }
    },
    dress: dead ? [SET(0), ...crew([['walks', 104, 40, 0], ['works', 116, 20, 0], ['works', 128, -10, 40], ['carries', 112, -40, 0]]), ...grove('bush', [[104, 30, 1.2], [116, 30, 1.2], [128, 30, 1.2], [140, 30, 1.2], [104, -20, 1.2], [116, -20, 1.2], [128, -20, 1.2], [140, -20, 1.2], [104, -70, 1.2], [116, -70, 1.2], [128, -70, 1.2], [140, -70, 1.2], [-50, 100, 1.5], [60, 108, 1.4]])] : [SET(7), ...crew([['walks', -20, 84, 90, 0, 26], ['walks', 30, 80, 270, 0, 26], ['walks', 4, 116, 0, 0, 12]]), ...grove('shisham', [[-60, 104], [-48, 106], [-36, 104], [-90, 108], [-76, 106]])],
    ...(dead ? {} : { plumes: [...[-66, 44].map((z) => ({ x: -108, y: 112, z, size: 78, rise: 2.6, thick: 0.34, life: 40, many: 34, ink: [0.95, 0.94, 0.92] as const })), { x: 27, y: 198, z: -106, size: 60, rise: 1.6, thick: 0.14, life: 44, many: 20, ink: [0.6, 0.57, 0.53] as const }] }),
  };
}

/** White water that dies away from where it falls: a tongue with a torn edge, and flecks past it. */
function foam(g: Solid, x: number, z: number, half: number, long: number, seed: number, fine: boolean): void {
  const n = fine ? 7 : 3;
  const at = (s: number, i: number, y: number): P3 => { const t = i / n; return [x + s * half * (1.05 - 0.75 * t * t) * (0.72 + 0.5 * hash2(i, s + 3, seed)), y, z + long * t * (0.86 + 0.22 * hash2(i, s + 5, seed))]; };
  for (let i = 0; i < n; i += 1) g.paint(['#d3dcd7', '#b4c3bd', '#93a8a2', '#7b948f'][Math.min(3, Math.floor((i / n) * 4))] as string, 'plain').quad(at(-1, i, 0.8), at(-1, i + 1, 0.8), at(1, i + 1, 0.8), at(1, i, 0.8));
}
/** A dam across a river, for a gorge 318 metres wide; the lake stands 47 metres above its foot. */
const dam: Piece = {
  name: 'Hydro dam with its powerhouse', w: 410, d: 120, near: 1800, most: 4200,
  // A third of the dam at Zaporizhzhia on the Dnipro (1932): bays of 13 metres between piers, 60 metres from bed to crown, bent against the water.
  draw(g, fine, lit) {
    const R = 460;
    const bays = 13;
    const pitch = 16.4;
    const first = -86;
    const at = (x: number): { x: number; z: number; turn: number } => { const a = (x - 20) / R; return { x: 20 + Math.sin(a) * R, z: -30 + (1 - Math.cos(a)) * R, turn: (-a * 180) / Math.PI }; };
    for (let i = 0; i < bays; i += 1) {
      const p = at(first + (i + 0.5) * pitch);
      const open = i % 4 === 1 || i === 6;
      g.within(p.x, 0, p.z, -p.turn, () => lit.within(p.x, 0, p.z, -p.turn, () => {
        const h = pitch / 2;
        // The back of the wall, bent like an S so that water leaves it without tearing.
        const line = (v: number): readonly [number, number] => { const t = v * v * (3 - 2 * v); return [2 + (1 - v) * 34 - (1 - v) * v * 10, 4 + t * 38]; };
        g.paint(open ? '#e9ece6' : '#b9af9c', open ? 'plaster' : 'concrete').sheet(1, fine ? 8 : 3, (u, v) => { const [z, y] = line(v); return [(u - 0.5) * (pitch - 3), y - (v < 0.01 ? 4 : 0), z]; }, pitch - 3, 60);
        // The pier between two bays, with a prow, and the gate.
        for (const s of i === 0 ? [-1, 1] : [1]) {
          g.paint('#cfc5b2', 'concrete').box(s * h - 1.6, 34, -8, s * h + 1.6, 60, 9, 'd').quad([s * h + 1.6, 0, 37], [s * h + 1.6, 34, -4], [s * h + 1.6, 44, -4], [s * h + 1.6, 44, 9]).quad([s * h - 1.6, 34, -4], [s * h - 1.6, 0, 37], [s * h - 1.6, 44, 9], [s * h - 1.6, 44, -4]).quad([s * h - 1.6, 0, 37], [s * h + 1.6, 0, 37], [s * h + 1.6, 44, 9], [s * h - 1.6, 44, 9]);
        }
        g.paint(INK.oxide, 'enamel').box(-h + 1.6, open ? 50 : 42, -2, h - 1.6, open ? 57 : 50, -0.8, '');
        // The way along the crown.
        g.paint('#cfc5b2', 'concrete').box(-h - 0.3, 58, -7, h + 0.3, 60, 7, '');
        flat(g.paint('#6d675e', 'asphalt'), -h - 0.3, -4.6, h + 0.3, 4.6, 60.05);
        if (fine) { g.paint(INK.cream, 'plaster').box(-h, 60, 6, h, 61.1, 6.4, 'd').box(-h, 60, -6.4, h, 61.1, -6, 'd'); if (i % 2 === 0) g.paint(INK.iron, 'enamel').bar([0, 60, 5.4], [0, 68, 5.4], 0.16, 4); }
        if (i % 2 === 0) bulb(lit, 0, 68, 5, 0.6);
        if (open) foam(g, 0, 36, h - 1, 30, i, fine);
      }));
    }
    // The travelling crane that lifts the gates.
    { const p = at(first + 8.4 * pitch); g.within(p.x, 60, p.z, -p.turn, () => { g.paint(INK.yellow, 'enamel'); for (const a of [-5, 5]) for (const b of [-5.6, 5.6]) g.beam([a, 0, b], [a * 0.8, 13, b], 0.8, 0.8); g.box(-5.4, 13, -7, 5.4, 15.6, 7, ''); }); }
    // The powerhouse at the western bank: nine tall windows for nine machines.
    g.within(-138, 0, 22, 0, () => lit.within(-138, 0, 22, 0, () => {
      g.paint('#8f8676', 'concrete').box(-52, 0, -22, 52, 9, 18);
      g.paint('#d8c6a2', 'plaster').box(-50, 9, -16, 50, 37, 12, 'ud').box(-50.8, 37, -16.8, 50.8, 39, 12.8, '');
      g.paint('#8f8676', 'terrace').box(-46, 39, -12, 46, 40.2, 8);
      for (let i = 0; i < 9; i += 1) {
        const x = -48 + i * 10.8;
        face(g.paint('#5f7f84', 'panes'), x, 12, x + 7.2, 34, 12.08); shine(lit, x, 12, x + 7.2, 34, 12.08, 2, '#a87a3a');
        if (fine) g.paint('#e6d8b8', 'plaster').box(x + 7.8, 9, 12, x + 10, 37, 13.4, 'nd');
        // Where the water comes out, white.
        g.paint('#3a3a36', 'plain', { open: 0.4 }).quad([x, 0.8, 18.06], [x + 7.6, 0.8, 18.06], [x + 7.6, 6.4, 18.06], [x, 6.4, 18.06]);
        foam(g, x + 3.8, 17.5, 4, 17, i + 20, fine);
      }
      g.paint(INK.red, 'enamel').box(-50.2, 34.8, -16.2, 50.2, 36.4, 12.2, 'ud');
      g.paint(INK.concrete, 'concrete').box(-50, 9, -40, 52, 47, -16);
      if (fine) { g.paint(INK.steel, 'enamel'); for (let i = 0; i < 9; i += 1) { g.box(-47 + i * 10.8, 47, -31, -42 + i * 10.8, 50.5, -25).paint('#6b3a2a', 'enamel').bar([-46 + i * 10.8, 50.5, -28], [-46 + i * 10.8, 53, -28], 0.25, 4).bar([-43 + i * 10.8, 50.5, -28], [-43 + i * 10.8, 53, -28], 0.25, 4).paint(INK.steel, 'enamel'); } }
    }));
    // Where the wall goes into the rock on both sides. The banks, the lake and the river are the valley's: see grounds/made/dam.ts.
    g.paint('#cfc5b2', 'concrete').box(126, 0, -40, 146, 60, -8).box(-204, 0, -40, -186, 50, 24);
    if (fine) g.paint('#bdb29d', 'concrete').box(126, 60, -40, 146, 61.1, -39.4, 'd').box(126, 60, -8.6, 146, 61.1, -8, 'd');
  },
  plumes: [-59, 6.6, 20, 72].map((x) => ({ x, y: 3, z: 20, size: 26, rise: 0.8, thick: 0.3, life: 9, many: 14, ink: [0.95, 0.97, 0.97] as const })),
};

/** A wind turbine of about four megawatts: hub at 100 metres, blades of 65. The rotor is a piece of its own, since it turns. */
const turbine: Piece = {
  name: 'Wind turbine', w: 132, d: 24, near: 1500,
  draw(g, fine) {
    g.paint('#b0a68f', 'soil').lathe(0, 0, 0, [[11, 0], [9, 0.5], [0, 0.5]], fine ? 16 : 8);
    g.paint('#e9e6da', 'enamel').lathe(0, 0.4, 0, [[2.3, 0], [2, 40], [1.4, 97]], fine ? 16 : 7);
    if (fine) g.paint(INK.teal, 'enamel').lathe(0, 0.4, 0, [[2.34, 0], [2.27, 9]], 16).paint(INK.dark, 'enamel').box(-0.5, 1, 2.1, 0.5, 3.2, 2.5, 'n');
    g.paint('#e9e6da', 'enamel').box(-2.1, 97, -8.5, 2.1, 101.6, 3.4, '');
  },
  dress: [{ key: 'power.rotor', x: 0, y: 99.4, z: 3.4, walk: [0, 1.2, 0.04, 0] }],
};
/** What the wind turns, about its hub: a turn in five seconds. */
const TURNS = { limb: 6 } as const;
const rotor: Piece = {
  name: 'Rotor of a wind turbine', w: 132, d: 8, near: 1500, afloat: true, turns: true,
  draw(g, fine) {
    g.paint('#e9e6da', 'enamel', TURNS).within(0, 0, 0, 0, () => g.lathe(0, 0, 0, [[2, 0], [1.9, 1.6], [1.1, 3], [0, 3.4]], fine ? 12 : 6), 90);
    for (let k = 0; k < 3; k += 1) g.within(0, 0, 1.6, 0, () => {
      const n = fine ? 9 : 3;
      // A blade: broad near the root, thin at the tip, turned a little on itself.
      const chord = (v: number): number => (v < 0.06 ? 1.1 : 3.9 * (1 - v) ** 0.8 + 0.5) / 2;
      for (const s of [1, -1]) g.paint('#e9e6da', 'enamel', TURNS).sheet(1, n, (u, v) => { const c = chord(v); const q = (u - 0.5) * 2 * s; return [q * c + (v < 0.06 ? 0 : c * 0.45), 1.6 + v * 63.4, q * c * 0.35 * (1 - v) + s * 0.22 * (1 - v * 0.8)]; }, 3, 64);
      g.paint(INK.red, 'enamel', TURNS);
      for (const s of [1, -1]) g.quad([-0.5 * s, 52, 0.12 * s], [1.5 * s + (s < 0 ? 1 : 0), 52, 0.12 * s], [1.2 * s + (s < 0 ? 0.8 : 0), 57, 0.12 * s], [-0.4 * s, 57, 0.12 * s]);
    }, 0, k * 120);
  },
};
/** The fan at the end of a steam turbine's shaft, open to the air: by it one sees from outside whether the set runs. */
const wheel: Piece = {
  name: 'Fan wheel of a turbine set', w: 6, d: 2, near: 500, far: 3000, afloat: true, turns: true,
  draw(g, fine) {
    const n = fine ? 8 : 4;
    g.paint(INK.dark, 'enamel', TURNS).within(0, 0, -0.4, 0, () => g.lathe(0, 0, 0, [[0.6, 0], [0.6, 0.9], [0, 1.1]], fine ? 10 : 6), 90);
    for (let i = 0; i < n; i += 1) g.within(0, 0, 0, 0, () => { for (const s of [1, -1]) g.paint(i === 0 ? INK.red : INK.cream, 'enamel', TURNS).quad([-0.3 * s, 0.5, 0.2 * s], [0.3 * s, 0.5, -0.2 * s + 0.02], [0.75 * s, 2.5, -0.25 * s + 0.02], [-0.75 * s, 2.5, 0.25 * s]); }, 0, (i * 360) / n);
  },
};

/** Panels in rows across a tile of fifty metres by fifty. Tiles laid side by side make one field. */
const solar: Piece = {
  name: 'Solar field, one tile', w: 50, d: 50, near: 700,
  // Two panels upright one over the other, 4.6 metres of glass, leaned by 25 degrees to the south; rows 6.25 metres apart so that none shades the next.
  draw(g, fine) {
    flat(g.paint('#8c8a58', 'soil'), -25, -25, 25, 25, 0.04);
    for (let r = 0; r < 8; r += 1) {
      const z = -21.9 + r * 6.25;
      const [a, b] = [2.08, 1.94 / 2 + 0.05];
      for (const [x0, x1] of fine ? [[-24.7, -8.6], [-8.2, 8.2], [8.6, 24.7]] as const : [[-24.7, 24.7]] as const) {
        const [lo, hi, y0, y1] = [z + a, z - a, 1.7 - b, 1.7 + b];
        g.paint('#33486e', 'panes').quad([x0, y0, lo], [x1, y0, lo], [x1, y1, hi], [x0, y1, hi]);
        if (!fine) continue;
        g.paint('#8f8f88', 'enamel', { open: 0.5 }).quad([x1, y0 - 0.06, lo], [x0, y0 - 0.06, lo], [x0, y1 - 0.06, hi], [x1, y1 - 0.06, hi]);
        g.paint('#d8d8cf', 'enamel').quad([x0, y0 - 0.07, lo + 0.01], [x1, y0 - 0.07, lo + 0.01], [x1, y0 + 0.03, lo + 0.01], [x0, y0 + 0.03, lo + 0.01]);
        const n = 4;
        for (let i = 0; i < n; i += 1) { const x = x0 + ((i + 0.5) * (x1 - x0)) / n; g.paint(INK.steel, 'enamel').block(x, 0, z, 0.14, 1.7, 0.14, 'ud'); }
      }
      if (fine && r < 7) for (let i = 0; i < 6; i += 1) flat(g.paint('#7a8248', 'grass'), -24 + i * 8.2, z + 2.4, -18 + i * 8.2, z + 3.8, 0.06);
    }
  },
};
/** Where the field's current is gathered and made fit for the line; stands in place of one tile. */
const solarHouse: Piece = {
  name: 'Solar field, the tile with the inverters', w: 50, d: 50, near: 700,
  draw(g, fine, lit) {
    flat(g.paint('#8c8a58', 'soil'), -25, -25, 25, 25, 0.04); flat(g.paint('#a49a86', 'ballast'), -20, -14, 20, 14, 0.07);
    for (const x of [-11, 5]) { g.paint(INK.cream, 'enamel').box(x - 6, 0.5, -4, x + 6, 3.4, -1).paint(INK.teal, 'enamel').box(x - 6.1, 2.8, -4.1, x + 6.1, 3.5, -0.9).paint(INK.concrete, 'concrete').box(x - 6.4, 0, -4.4, x + 6.4, 0.5, 3.6).paint(INK.steel, 'enamel').box(x - 2, 0.5, 0.4, x + 2, 2.8, 2.6); if (fine) { g.paint('#27343a', 'sheet'); for (let i = 0; i < 4; i += 1) face(g, x - 5.4 + i * 2.8, 0.9, x - 3.2 + i * 2.8, 2.6, -0.98); } }
    g.paint(INK.lime, 'plaster').box(14, 0, -5, 20, 3.2, 1).paint(INK.oxide, 'sheet').box(13.6, 3.2, -5.4, 20.4, 3.5, 1.4, ''); bulb(lit, 17, 2.8, 1.4, 0.3);
    fence(g, [-22, 16], [22, 16], 2, INK.steel, fine); fence(g, [-22, -16], [22, -16], 2, INK.steel, fine);
  },
};

/** Cells that keep the noon for the evening. */
const battery: Piece = {
  name: 'Battery hall', w: 96, d: 64, near: 900, most: 3200,
  // A hall of eighty metres and rows of cabinets the size of a twenty-foot container: about two hundred megawatt-hours, or a town's evening.
  draw(g, fine, lit) {
    flat(g.paint('#a89f8e', 'concrete'), -48, -32, 48, 32, 0.05);
    g.within(0, 0, -17, 0, () => lit.within(0, 0, -17, 0, () => {
      g.paint('#dcd2ba', 'plaster').box(-40, 0, -11, 40, 9, 11, 'ud');
      flat(g.paint('#8d8578', 'terrace'), -40, -11, 40, 11, 9);
      g.paint(INK.teal, 'enamel').box(-40.3, 7.2, -11.3, 40.3, 9.6, 11.3, 'd');
      flat(g.paint('#8d8578', 'terrace'), -39.6, -10.6, 39.6, 10.6, 9.65);
      for (let i = 0; i < 10; i += 1) {
        const x = -36 + i * 8;
        // One tall slat of colour for each block of cells; the louvres breathe.
        g.paint(i % 2 ? INK.ochre : '#d9b04a', 'enamel').box(x - 2.6, 0.6, 11, x - 1.8, 7, 11.35, 'n');
        face(g.paint('#4c5654', 'sheet'), x - 1.6, 1, x + 2.8, 6.4, 11.08);
        if (fine) { g.paint('#9aa19c', 'enamel'); for (let k = 0; k < 5; k += 1) g.box(x - 1.6, 1.4 + k * 1.05, 11.08, x + 2.8, 1.55 + k * 1.05, 11.3, 'nd'); g.paint('#9aa19c', 'enamel').box(x - 2.6, 9.65, -5, x + 2, 11.2, 3).paint('#2c3233', 'plain').lathe(x - 0.3, 11.2, -1, [[1.5, 0.03], [0, 0.04]], 10); } else g.paint('#9aa19c', 'enamel').box(x - 2.6, 9.65, -5, x + 2, 11.2, 3);
        lit.paint('#3f8a6a', 'lamp').box(x - 2.4, 6.2, 11.3, x - 2, 6.6, 11.4, '');
      }
    }));
    for (let r = 0; r < 3; r += 1) for (let i = 0; i < 9; i += 1) {
      const [x, z] = [-37 + i * 8, 3 + r * 9.4];
      g.paint(INK.cream, 'enamel').box(x - 3, 0.3, z - 1.3, x + 3, 3, z + 1.3);
      g.paint(INK.teal, 'enamel').box(x - 3.02, 2.3, z - 1.32, x + 3.02, 2.75, z + 1.32, 'ud');
      if (fine) { for (let k = 0; k < 3; k += 1) face(g.paint('#4c5654', 'sheet'), x - 2.7 + k * 1.9, 0.5, x - 1.1 + k * 1.9, 2.2, z + 1.34); g.paint('#2c3233', 'plain').lathe(x + 1.8, 3, z, [[0.8, 0.02], [0, 0.03]], 7); }
    }
    for (const z of [7.7, 17.1]) g.paint(INK.steel, 'enamel').box(35, 0, z - 2, 40, 3.4, z + 2).paint('#5a3428', 'enamel').bar([36, 3.4, z], [36, 4.8, z], 0.16, 4).bar([37.5, 3.4, z], [37.5, 4.8, z], 0.16, 4).bar([39, 3.4, z], [39, 4.8, z], 0.16, 4);
    fence(g, [-47, 31], [-6, 31], 2.2, INK.iron, fine); fence(g, [6, 31], [47, 31], 2.2, INK.iron, fine); fence(g, [-47, -31], [-47, 31], 2.2, INK.iron, fine); fence(g, [47, -31], [47, 31], 2.2, INK.iron, fine);
  },
  dress: crew([['walks', 0, 28, 90, 0, 14], ['works', -9, 14, 180]]),
};

const GREY = '#a3a7a2';
/** A lattice mast between two heights, square in plan: four legs, and laths that cross. */
function lattice(g: Solid, half: (y: number) => number, rings: readonly number[], leg: number, lath: number, fine: boolean, both = true): void {
  const corner = (y: number, k: number): P3 => { const h = half(y); return [k === 0 || k === 3 ? -h : h, y, k < 2 ? -h : h]; };
  const levels = fine ? rings : [rings[0] as number, rings[Math.floor(rings.length / 2)] as number, rings[rings.length - 1] as number];
  for (let r = 1; r < levels.length; r += 1) for (let k = 0; k < 4; k += 1) {
    const [a, b] = [levels[r - 1] as number, levels[r] as number];
    g.bar(corner(a, k), corner(b, k), leg, 4);
    if (fine) { g.bar(corner(a, k), corner(b, (k + 1) % 4), lath, 3); if (both) g.bar(corner(a, (k + 1) % 4), corner(b, k), lath, 3); }
  }
}
/** A tower of the 400 kilovolt grid, with the line running along z. 46 metres high, as a common suspension tower is. */
const PYLON_ARMS = [[8.6, 28], [11.2, 34.5], [7.4, 41]] as const;
/** Where wires hang on a pylon, from its foot: six conductors, and the earth wire on the peak. */
export const PYLON_HANGS: readonly P3[] = [...PYLON_ARMS.flatMap(([x, y]) => [[-x, y - 4.1, 0], [x, y - 4.1, 0]] as P3[]), [0, 46, 0]];
const pylon: Piece = {
  name: 'Lattice pylon', w: 23, d: 9, near: 1100,
  draw(g, fine) {
    g.paint(INK.concrete, 'concrete'); for (const a of [-1, 1]) for (const b of [-1, 1]) g.block(a * 4, 0, b * 4, 1, 0.5, 1);
    g.paint(GREY, 'enamel');
    lattice(g, (y) => (y < 26 ? 4 - (y / 26) * 2.9 : 1.1 - ((y - 26) / 20) * 0.95), [0, 6.5, 12.5, 18, 22.5, 26, 29.5, 33, 36.5, 40, 43, 46], 0.17, 0.08, fine);
    for (const [x, y] of PYLON_ARMS) for (const s of [-1, 1]) {
      for (const b of [-0.9, 0.9]) g.bar([s * 0.8, y, b], [s * x, y, 0], 0.11, 3);
      g.bar([s * 0.6, y + 2.4, 0], [s * x, y, 0], 0.1, 3);
      if (fine) { for (const t of [0.35, 0.65]) g.bar([s * (0.8 + (x - 0.8) * t), y, 0], [s * (0.8 + (x - 0.8) * t), y + 2.4 * (1 - t), 0], 0.06, 3); }
      g.paint('#6b3a2a', 'enamel').bar([s * x, y, 0], [s * x, y - 4, 0], 0.17, fine ? 6 : 3).paint(GREY, 'enamel');
    }
    if (fine) g.paint(INK.red, 'enamel').box(-0.9, 6, 3.4, 0.9, 7.2, 3.46, '');
  },
};
/** Where wires hang on a village pole: four, side by side on two arms. */
export const POLE_HANGS: readonly P3[] = [[-0.95, 8.55, 0], [-0.35, 8.55, 0], [0.35, 8.55, 0], [0.95, 8.55, 0]];
function pole(made: 'wood' | 'concrete', box: boolean): Piece {
  return {
    name: made === 'wood' ? 'Village pole, wood' : box ? 'Village pole, concrete, with its transformer' : 'Village pole, concrete', w: 2.6, d: 2, near: 420,
    draw(g, fine, lit) {
      if (made === 'wood') g.paint('#6b5138', 'bark').lathe(0, 0, 0, [[0.17, 0], [0.11, 9.2], [0, 9.25]], fine ? 8 : 4);
      else if (fine) { g.paint('#b9b0a0', 'concrete').box(-0.16, 0, -0.13, -0.06, 9.2, 0.13, 'd').box(0.06, 0, -0.13, 0.16, 9.2, 0.13, 'd'); for (let y = 1; y < 9; y += 1.15) g.box(-0.06, y, -0.1, 0.06, y + 0.5, 0.1, 'ew'); } else g.paint('#b9b0a0', 'concrete').box(-0.16, 0, -0.12, 0.16, 9.2, 0.12);
      g.paint(made === 'wood' ? '#6b5138' : INK.steel, made === 'wood' ? 'wood' : 'enamel').box(-1.15, 8.2, -0.07, 1.15, 8.34, 0.07, '');
      if (fine) { g.bar([-0.7, 8.2, 0.08], [0, 7.5, 0.1], 0.03, 3).bar([0.7, 8.2, 0.08], [0, 7.5, 0.1], 0.03, 3); g.paint('#d9d4c4', 'enamel'); for (const [x] of POLE_HANGS) g.lathe(x, 8.34, 0, [[0.06, 0], [0.07, 0.12], [0.03, 0.22], [0, 0.23]], 6); }
      // A lamp over the lane.
      g.paint(INK.steel, 'enamel').bar([0, 6.6, 0.1], [0, 7.1, 1.1], 0.035, fine ? 4 : 3).box(-0.12, 7.0, 0.95, 0.12, 7.12, 1.45, ''); bulb(lit, 0, 6.96, 1.2, 0.16, '#f0c070');
      if (box) { g.paint('#7d8a84', 'enamel').box(-0.55, 4.6, -0.95, 0.55, 5.9, -0.2, ''); if (fine) { g.paint('#6b3a2a', 'enamel'); for (const x of [-0.3, 0, 0.3]) g.bar([x, 5.9, -0.55], [x, 6.3, -0.55], 0.05, 5); g.paint(INK.red, 'enamel').box(-0.2, 3, 0.12, 0.2, 3.5, 0.15, 'n').paint('#8f8c84', 'enamel'); for (let k = 0; k < 6; k += 1) g.box(-0.5 + k * 0.18, 4.75, -1.08, -0.45 + k * 0.18, 5.75, -0.95, ''); } }
    },
  };
}

/** Where the lines come in and leave at another voltage: portals, switches, three transformers, a house for whoever is on duty. */
const substation: Piece = {
  name: 'Substation', w: 110, d: 84, near: 900, most: 4800,
  draw(g, fine, lit) {
    flat(g.paint('#a39a8a', 'ballast'), -55, -42, 55, 42, 0.05);
    flat(g.paint('#8d8578', 'asphalt'), -55, 4, 55, 9, 0.08);
    // Portals of lattice, eighteen metres, at the back and in the middle.
    const portal = (z: number, h: number): void => {
      for (let i = 0; i < 4; i += 1) { const x = -45 + i * 30; g.within(x, 0, z, 0, () => { g.paint(GREY, 'enamel'); lattice(g, (y) => 1.2 - (y / h) * 0.75, fine ? [0, h * 0.28, h * 0.52, h * 0.76, h] : [0, h * 0.5, h], 0.12, 0.06, fine, false); }); }
      g.paint(GREY, 'enamel'); for (const y of [h - 1.6, h]) for (const s of [-0.5, 0.5]) g.beam([-45, y, z + s], [45, y, z + s], 0.16, 0.16);
      if (fine) for (let k = 0; k < 18; k += 1) g.bar([-45 + k * 5, h - 1.6, z + 0.5], [-42.5 + k * 5, h, z + 0.5], 0.06, 3).bar([-42.5 + k * 5, h, z + 0.5], [-40 + k * 5, h - 1.6, z + 0.5], 0.06, 3);
      g.paint('#6b3a2a', 'enamel'); for (let i = 0; i < 3; i += 1) for (const o of [-8, 0, 8]) g.bar([-30 + i * 30 + o, h - 1.7, z], [-30 + i * 30 + o, h - 4.2, z], 0.16, fine ? 5 : 3);
    };
    portal(-36, 18); portal(-6, 13);
    // Breakers and switches in ranks: brown porcelain on steel.
    for (let i = 0; i < 3; i += 1) for (const o of [-8, 0, 8]) for (const [z, h] of fine ? [[-28, 5], [-22, 6], [-15, 5]] as const : [[-22, 6]] as const) {
      const x = -30 + i * 30 + o;
      g.paint(INK.steel, 'enamel').block(x, 0, z, 0.5, 2.4, 0.5, 'd').paint('#6b3a2a', 'enamel').lathe(x, 2.4, z, [[0.36, 0], [0.26, h - 2.4], [0, h - 2.2]], fine ? 6 : 4);
      if (fine && z === -22) g.paint('#6b3a2a', 'enamel').bar([x, h - 0.6, z - 1], [x, h - 0.6, z + 1], 0.24, 5);
    }
    // Transformers between walls that would hold a fire.
    for (let i = 0; i < 3; i += 1) {
      const x = -30 + i * 30;
      g.within(x, 0, 18, 0, () => {
        g.paint('#c4b69a', 'concrete').box(-11.5, 0, -7, -10.7, 8.4, 7).paint(INK.concrete, 'concrete').box(-7, 0, -5, 7, 0.6, 5);
        if (i === 2) g.paint('#c4b69a', 'concrete').box(10.7, 0, -7, 11.5, 8.4, 7);
        g.paint('#5f7f74', 'enamel').box(-4, 0.6, -2.2, 4, 5.2, 2.2);
        g.paint('#6f8f84', 'enamel');
        for (const s of [-1, 1]) if (fine) for (let k = 0; k < 7; k += 1) g.box(-3.6 + k * 1.08, 1.2, s * 2.4 - (s < 0 ? 1.2 : 0), -3.2 + k * 1.08, 4.6, s * 2.4 + (s > 0 ? 1.2 : 0), ''); else g.box(-3.6, 1.2, s * 2.4 - (s < 0 ? 1.2 : 0), 3.3, 4.6, s * 2.4 + (s > 0 ? 1.2 : 0), '');
        drum(g, 0, 6.6, -0.6, 'x', 0.7, 5, '#5f7f74', fine ? 10 : 5, '#5f7f74');
        g.paint('#6b3a2a', 'enamel'); for (const a of [-2.6, 0, 2.6]) g.lathe(a, 5.2, 1, [[0.34, 0], [0.2, 2.8], [0, 2.9]], fine ? 7 : 4);
      });
    }
    g.within(-32, 0, 34, 0, () => lit.within(-32, 0, 34, 0, () => {
      g.paint(INK.brick, 'brick').box(-14, 0, -4.5, 14, 4.6, 4.5, 'ud').paint(INK.cream, 'plaster').box(-14.5, 4.6, -5, 14.5, 5.3, 5, '');
      for (let i = 0; i < 5; i += 1) { face(g.paint('#5f7f84', 'panes'), -12.4 + i * 5.2, 1.2, -8.8 + i * 5.2, 3.6, 4.55); shine(lit, -12.4 + i * 5.2, 1.2, -8.8 + i * 5.2, 3.6, 4.55, 2); }
      g.paint(INK.teal, 'wood').box(12.2, 0, 4.4, 13.4, 2.4, 4.6, 'n');
    }));
    for (const [a, b] of [[[-54, 41], [2, 41]], [[12, 41], [54, 41]], [[-54, -41], [54, -41]], [[-54, -41], [-54, 41]], [[54, -41], [54, 41]]] as const) fence(g, a, b, 2.4, INK.iron, fine);
    for (const x of [-20, 20]) { if (fine) g.paint(INK.iron, 'enamel').bar([x, 0, 9.6], [x, 10, 9.6], 0.13, 4); bulb(lit, x, 10, 9.6, 0.6); }
  },
  dress: crew([['works', -26, 12, 0], ['walks', 0, 6.5, 90, 0, 30], ['walks', 8, 36, 180, 0, 20]]),
};

export const POWER = {
  coal: coal(false), coalShut: coal(true), dam, turbine, rotor, wheel, solar, solarHouse, battery, substation, pylon,
  poleWood: pole('wood', false), poleConcrete: pole('concrete', false), poleTransformer: pole('concrete', true),
} as const satisfies Record<string, Piece>;
export type PowerName = keyof typeof POWER;

interface Foot { x: number; z: number; y?: number; turn?: number }
interface Hung { from: P3; to: P3; sag: number; r: number }
/** The wires between two masts of a sort, wherever they stand and however they are turned, for `wires` to draw: a mast's own z is the way of the line. A wire hangs lower the longer it is. */
export function strung(hangs: readonly P3[], a: Foot, b: Foot, thick = 0.03): Hung[] {
  const at = (f: Foot, p: P3): P3 => { const t = ((f.turn ?? 0) * Math.PI) / 180; return [f.x + p[0] * Math.cos(t) - p[2] * Math.sin(t), (f.y ?? 0) + p[1], f.z + p[0] * Math.sin(t) + p[2] * Math.cos(t)]; };
  const long = Math.hypot(b.x - a.x, b.z - a.z);
  // Two masts may face opposite ways; the wires must not cross for that.
  const facing = Math.cos((((b.turn ?? 0) - (a.turn ?? 0)) * Math.PI) / 180) >= 0;
  return hangs.map((p) => ({ from: at(a, p), to: at(b, facing ? p : [-p[0], p[1], p[2]]), sag: 0.028 * long * Math.min(1, long / 300) + 0.012 * long, r: thick }));
}
/** The degrees a mast is turned by so that its line runs from one point to the next. */
export const turnOfLine = (a: Foot, b: Foot): number => (-Math.atan2(b.x - a.x, b.z - a.z) * 180) / Math.PI;
