// A plant that moves. One region has more than it needs and another has none,
// so a hall is taken down, carried and put up again. Two works go through the
// whole of it: a machine hall and a cement works. What travels keeps its colour
// from the first stage to the last, so that the eye can follow it from above:
// the roof is oxide red, machine tools are green, cases are pale pine with their
// number on the lid, the kiln is rust with cream tyres. What cannot travel
// stays: floors, piers, silos, the gate.
import type { Model } from '../scatter';
import type { Solid } from '../solid';
import {
  bulb, bundle, crate, craneOnWheels, crew, drum, face, fence, figures, flat, gable, grove, hand, INK, meadow, onTop, rails, round, scaffold, shine, tables, tool, trace, truss, trussFlat, type Piece, type Plume, type Tool,
} from './campaign';

/** The order in which a plant goes through its stages. */
export const STAGES = ['stands', 'down', 'empty', 'rail', 'ship', 'up', 'anew'] as const;
export type Stage = (typeof STAGES)[number];

// ---- The machine hall -------------------------------------------------------
// Two naves of twenty-four metres and eight bays of twelve, thirteen metres to
// the eaves: the usual measures of a Soviet standard hall for heavy machines.
const [BAY, LONG, SPAN, EAVE, RISE] = [12, 96, 24, 13, 3.4];
const HALL_Z = -24;
const colX = (i: number): number => -LONG / 2 + i * BAY;

interface Shell {
  /** Bays under the roof, from and to. */
  roof: readonly [number, number];
  /** Bays walled on the long sides; `high` is how much of their height stands, 0 to 1. */
  walls: readonly [number, number];
  high?: number;
  ends: string;
  /** Rows of columns and roof frames that stand. */
  posts: readonly [number, number];
  frames: readonly [number, number];
  wall: string;
  made: 'brick' | 'plaster';
  floor?: string;
}

function hallShell(g: Solid, fine: boolean, lit: Solid, o: Shell): void {
  const whole = o.roof[1] - o.roof[0] === 8;
  flat(g.paint(o.floor ?? '#978e7e', 'concrete'), -LONG / 2 - 1, -SPAN - 1, LONG / 2 + 1, SPAN + 1, 0.12);
  if (!whole) {
    // The lanes between the machines, painted on the floor.
    g.paint(INK.yellow, 'plain');
    for (const z of [-SPAN + 4, -4, 4, SPAN - 4]) flat(g, -LONG / 2 + 2, z - 0.13, LONG / 2 - 2, z + 0.13, 0.15);
  }
  g.paint(INK.oxide, 'enamel');
  for (let i = o.posts[0]; i <= o.posts[1]; i += 1) for (const z of [-SPAN, 0, SPAN]) {
    if (whole && !fine) continue;
    g.block(colX(i), 0, z, 0.6, EAVE, 0.9, 'ud');
  }
  if (!whole && o.posts[1] > o.posts[0]) {
    // The runway of the travelling cranes.
    g.paint(INK.steel, 'enamel');
    for (const z of [-SPAN + 0.9, -0.9, 0.9, SPAN - 0.9]) g.box(colX(o.posts[0]), 9.6, z - 0.2, colX(o.posts[1]), 10.5, z + 0.2, 'ew');
  }
  for (let i = o.frames[0]; i <= o.frames[1]; i += 1) if (i <= o.roof[0] || i >= o.roof[1]) for (const z of [-SPAN / 2, SPAN / 2]) truss(g, colX(i), z, SPAN, EAVE, RISE - 0.7, fine);
  if (o.frames[1] > o.roof[1]) { g.paint(INK.oxide, 'enamel'); for (const c of [-SPAN / 2, SPAN / 2]) for (const k of fine ? [-0.66, -0.33, 0.33, 0.66] : [-0.5, 0.5]) { const y = EAVE + 0.5 + (RISE - 0.7) * (1 - Math.abs(k)); g.beam([colX(o.roof[1]), y, c + (k * SPAN) / 2], [colX(o.frames[1]), y, c + (k * SPAN) / 2], 0.16, 0.2); } }
  // The roof, red over all, with a lantern of glass along each ridge.
  if (o.roof[1] > o.roof[0]) {
    const [x0, x1] = [colX(o.roof[0]) - 0.6, colX(o.roof[1]) + 0.6];
    const w = x1 - x0;
    for (const c of [-SPAN / 2, SPAN / 2]) g.within((x0 + x1) / 2, 0, c, 0, () => {
      gable(g, { w, d: SPAN, y: EAVE, rise: RISE, over: 0.15, roof: INK.oxide, made: 'sheet', edge: INK.cream });
      const [r, y] = [w / 2 - 5, EAVE + RISE - 0.7];
      g.paint('#b9c7c4', 'panes').box(-r, y, -2.3, r, y + 2.1, 2.3, 'udew').paint(INK.cream, 'plaster').box(-r, y, -2.3, r, y + 2.1, 2.3, 'udns');
      g.paint('#a04c36', 'sheet').quad([-r - 0.3, y + 2, 2.8], [r + 0.3, y + 2, 2.8], [r + 0.3, y + 2.7, 0], [-r - 0.3, y + 2.7, 0]).quad([r + 0.3, y + 2, -2.8], [-r - 0.3, y + 2, -2.8], [-r - 0.3, y + 2.7, 0], [r + 0.3, y + 2.7, 0]);
      for (const s of [0, 180]) lit.within(0, 0, 0, s, () => shine(lit, -r, y + 0.3, r, y + 1.8, 2.3, Math.round(w / 6)));
      // Its number, on the slope to the sun: the same in the old place and the new.
      if (c > 0) g.within(-w / 2 + 12.6, EAVE + RISE * 0.42, SPAN * 0.29, 0, () => { g.paint('#e8dcc0', 'plain'); figures(g, 7, 0, 0, 6.4, 0.12); }, -90 + (Math.atan2(RISE, SPAN / 2) * 180) / Math.PI);
      if (fine) { g.paint(INK.sheet, 'enamel'); for (let x = -r + 6; x < r; x += 24) g.post(x, y + 2.4, 0, 0.6, 1.5, 8).lathe(x, y + 3.9, 0, [[1, 0], [0, 0.6]], 8); }
    });
  }
  // Walls: a foot, glass, and the red band that runs round the hall.
  const high = o.high ?? 1;
  const bayWall = (door: boolean): void => {
    const [a, b] = [-BAY / 2, BAY / 2];
    face(g.paint(o.wall, o.made), a, 0, b, high < 1 ? EAVE * high : 2.4);
    if (high < 1) return;
    face(g.paint('#7f9698', 'panes'), a, 2.4, b, 9.4, -0.12);
    shine(lit, a, 2.7, b, 9.1, -0.12, 3);
    face(g.paint(o.wall, o.made), a, 9.4, b, 10.6);
    face(g.paint(INK.red, 'enamel'), a, 10.6, b, 11.9, 0.06);
    face(g.paint(o.wall, o.made), a, 11.9, b, EAVE);
    if (fine) g.paint(INK.cream, 'plaster').box(b - 0.35, 0, 0, b + 0.35, EAVE, 0.4, 'dn');
    if (door) { face(g.paint(INK.teal, 'sheet'), -3.4, 0, 3.4, 6.2, 0.08); if (fine) g.paint(INK.concrete, 'concrete').box(-4, 6.2, 0, 4, 6.5, 2, 'n'); bulb(lit, 0, 7, 0.6); }
  };
  for (let i = o.walls[0]; i < o.walls[1]; i += 1) for (const s of [1, -1]) g.within(colX(i) + BAY / 2, 0, s * SPAN, s > 0 ? 0 : 180, () => lit.within(colX(i) + BAY / 2, 0, s * SPAN, s > 0 ? 0 : 180, () => bayWall(s > 0 && (i === 1 || i === 6))));
  for (const e of [1, -1]) if (o.ends.includes(e > 0 ? 'e' : 'w')) for (const c of [-SPAN / 2, SPAN / 2]) {
    const turn = e > 0 ? -90 : 90;
    g.within((e * LONG) / 2, 0, c, turn, () => lit.within((e * LONG) / 2, 0, c, turn, () => {
      face(g.paint(o.wall, o.made), -SPAN / 2, 0, SPAN / 2, EAVE).tri([-SPAN / 2, EAVE, 0], [SPAN / 2, EAVE, 0], [0, EAVE + RISE, 0]);
      face(g.paint('#7f9698', 'panes'), -9.5, 7.4, 9.5, 10.2, 0.05);
      shine(lit, -9.5, 7.6, 9.5, 10, 0.05, 6);
      face(g.paint(INK.red, 'enamel'), -SPAN / 2, 10.6, SPAN / 2, 11.9, 0.06);
      face(g.paint(INK.teal, 'sheet'), -3.6, 0, 3.6, 6.6, 0.07);
      // The number of the hall goes with it.
      if (c > 0) figures(g.paint(INK.cream, 'plain'), 7, 0, 13.6, 2.2, 0.08);
      if (fine) g.paint(INK.cream, 'plaster').box(-SPAN / 2, 0, 0, -SPAN / 2 + 0.6, EAVE, 0.35, 'dn').box(SPAN / 2 - 0.6, 0, 0, SPAN / 2, EAVE, 0.35, 'dn');
    }));
  }
}

/** Every machine of the hall and its place, in the frame of the hall. */
const PLAN: readonly (readonly [Tool, number, number])[] = [
  ['press', -42, -13], ['press', -34, -13], ['press', -26, -13], ['borer', -14, -12], ['borer', -5, -12], ['mill', 8, -12], ['mill', 20, -12], ['mill', 32, -12], ['borer', 42, -12],
  ['lathe', -40, 8.5], ['lathe', -40, 15.5], ['lathe', -25, 8.5], ['lathe', -25, 15.5], ['lathe', -9, 8.5], ['lathe', -9, 15.5], ['mill', 6, 12], ['mill', 18, 12], ['press', 30, 12], ['press', 39, 12],
];
/** A crane that travels under the roof, across one nave. */
function bridge(g: Solid, x: number, c: number, fine: boolean): void {
  g.paint(INK.yellow, 'enamel');
  for (const s of [-1, 1]) g.box(x + s * 1.3 - 0.3, 10.5, c - SPAN / 2 + 1, x + s * 1.3 + 0.3, 11.7, c + SPAN / 2 - 1, '');
  g.box(x - 1.6, 11.7, c - 2, x + 1.6, 12.7, c + 1);
  if (fine) g.paint('#22211f', 'plain').bar([x, 11, c], [x, 6.4, c], 0.06, 3).paint(INK.red, 'enamel').block(x, 5.6, c, 0.6, 0.8, 0.6, '');
}
/** Cases in rows, numbered on from the first. */
function cases(g: Solid, x0: number, z0: number, nx: number, nz: number, first: number, fine: boolean, skip: (i: number) => boolean = () => false): void {
  for (let i = 0; i < nx * nz; i += 1) if (!skip(i)) {
    const k = first + i;
    crate(g, x0 + (i % nx) * 5, 0.05, z0 + Math.floor(i / nx) * 3.9, k % 3 === 0 ? 4.2 : 3.4, k % 5 === 0 ? 2.6 : 1.9, 2.6, k, fine);
  }
}
/** A case that has been opened: four walls, straw, the lid beside it. */
function openCase(g: Solid, x: number, z: number, fine: boolean): void {
  // The far walls are seen from within, so each wall is a board with two sides.
  g.paint(INK.pine, 'wood').box(x - 1.8, 0, z - 1.4, x + 1.8, 1.8, z - 1.28).box(x - 1.8, 0, z + 1.28, x + 1.8, 1.8, z + 1.4).box(x - 1.8, 0, z - 1.28, x - 1.68, 1.8, z + 1.28, 'dns').box(x + 1.68, 0, z - 1.28, x + 1.8, 1.8, z + 1.28, 'dns').paint('#8f7434', 'straw', { open: 0.55 });
  flat(g, x - 1.7, z - 1.3, x + 1.7, z + 1.3, 0.8);
  if (fine) g.paint('#ad8750', 'wood').within(x + 4, 0, z + 0.4, 14, () => g.box(-1.8, 0, -1.4, 1.8, 0.14, 1.4));
}
/** The gate of the works. It stays where it is. */
function gate(g: Solid, lit: Solid, x: number, z: number, fine: boolean): void {
  g.paint(INK.brick, 'brick').block(x - 8, 0, z, 1.6, 6, 1.6).block(x + 8, 0, z, 1.6, 6, 1.6).paint(INK.red, 'enamel').box(x - 9.4, 6, z - 0.7, x + 9.4, 7.8, z + 0.7, '');
  // A cog and an ear of grain cut out of the board, and no words.
  if (fine) g.paint(INK.cream, 'enamel').within(x, 6.9, z + 0.74, 0, () => { g.lathe(0, 0, 0, [[0.7, 0], [0.42, 0.02]], 12); for (const s of [-1, 1]) for (let k = 0; k < 4; k += 1) g.box(s * (1.3 + k * 0.9) - 0.3, -0.12, 0, s * (1.3 + k * 0.9) + 0.3, 0.12, 0.03, 'n'); }, 90);
  g.paint(INK.lime, 'plaster').block(x + 13, 0, z - 1.5, 6, 3, 4.4).paint(INK.oxide, 'sheet').block(x + 13, 3, z - 1.5, 7, 0.3, 5.4, '');
  face(g.paint('#2b3436', 'panes'), x + 11, 1.1, x + 15, 2.3, z + 0.75);
  shine(lit, x + 11, 1.1, x + 15, 2.3, z + 0.75, 3);
}

function hallYard(g: Solid, colour: string, made: 'asphalt' | 'soil' | 'paving' = 'soil'): void { flat(g.paint(colour, made), -66, -56, 66, 56, 0.03); }

const smoke = (x: number, y: number, z: number, size: number, thick = 0.2): Plume => ({ x, y, z, size, rise: 1.4, thick, life: 26, many: 14, ink: [0.62, 0.6, 0.57] });
const HALL: Pick<Piece, 'w' | 'd' | 'near'> = { w: 132, d: 112, near: 1100 };
const inHall = (g: Solid, lit: Solid, work: () => void): void => { g.within(0, 0, HALL_Z, 0, () => lit.within(0, 0, HALL_Z, 0, work)); };

const OLD = { wall: INK.brick, made: 'brick' } as const;
const NEW = { wall: '#e0cf9f', made: 'plaster' } as const;

// ---- The cement works -------------------------------------------------------
// A kiln of three metres twenty across and fifty-two long, which burns some five
// hundred tonnes a day. A wider drum does not pass under the bridges of a
// railway, so this is about the largest that can move whole.
const [PIECE, TUBE] = [13, 1.6];
const KILN_X = -30;
const KILN_Z = -20;
/** The kiln lies aslant, three and a half in a hundred, and burns at its lower end. */
const axisAt = (x: number): number => 13.4 - (x - KILN_X) * 0.035;

/** A length of the kiln about its middle, along x or z: with its tyre, its number, and the cross that keeps it round while it hangs. */
function kilnPiece(g: Solid, n: number, x: number, y: number, z: number, way: 'x' | 'z', fine: boolean, loose: boolean): void {
  drum(g, x, y, z, way, TUBE, PIECE, '#a3603f', fine ? 16 : 8, loose ? '#241d1a' : INK.rust);
  if (n !== 2) drum(g, way === 'x' ? x + 1 : x, y, way === 'z' ? z - 1 : z, way, TUBE + 0.36, 0.95, INK.cream, fine ? 16 : 8, INK.cream);
  else drum(g, way === 'x' ? x - 2 : x, y, way === 'z' ? z + 2 : z, way, TUBE + 0.62, 0.7, INK.yellow, fine ? 20 : 8, INK.yellow);
  if (!fine || !loose) return;
  g.within(x, y, z, way === 'x' ? 0 : -90, () => {
    g.paint(INK.yellow, 'enamel');
    for (const e of [-1, 1]) { const at = e * (PIECE / 2 + 0.06); g.beam([at, -1.4, 0], [at, 1.4, 0], 0.16, 0.16).beam([at, 0, -1.4], [at, 0, 1.4], 0.16, 0.16); }
    g.paint(INK.cream, 'plain');
    onTop(g, 4, TUBE - 0.02, 0, () => figures(g, n, 0, 0, 1.3, 0.06));
  });
}
/** A cyclone of the heater: a drum on a cone. */
function cyclone(g: Solid, x: number, y: number, z: number, fine: boolean, lying = false): void {
  g.within(x, y, z, 0, () => {
    g.paint('#d8b46a', 'enamel').lathe(0, 0, 0, [[0.35, 0], [1.6, 3.6], [1.6, 7], [0.8, 7.5], [0, 7.5]], fine ? 12 : 6);
    if (fine) g.paint(INK.cream, 'enamel').lathe(0, 5, 0, [[1.64, 0], [1.64, 0.3]], 12);
  }, 0, lying ? 90 : 0);
}
interface Cement {
  ground: string;
  /** Floors of the heater's tower that stand, of five. */
  tower: number;
  /** Which of the four lengths of the kiln lie on their piers. */
  kiln: readonly boolean[];
  piers: boolean;
  hood: boolean;
  /** The mill house: whole, a bare frame, or only its floor. */
  mill: 'whole' | 'frame' | 'floor';
  /** How much of the silos stands, 0 to 1, and how many there are. */
  silos: number;
  casks: number;
  wash: string;
  works: boolean;
}
function cement(g: Solid, fine: boolean, lit: Solid, o: Cement): void {
  flat(g.paint(o.ground, 'soil'), -78, -50, 78, 50, 0.03);
  flat(g.paint('#a89f8e', 'concrete'), -64, -31, 40, -9, 0.08);
  // Piers for the kiln: they are cast on the spot and stay for good.
  if (o.piers) for (const x of [-22.5, -9.5, 15.5]) g.paint(INK.concrete, 'concrete').box(x - 1.8, 0, KILN_Z - 3, x + 1.8, axisAt(x) - TUBE - 0.5, KILN_Z + 3).paint(INK.steel, 'enamel').box(x - 1.2, axisAt(x) - TUBE - 0.5, KILN_Z - 1.6, x + 1.2, axisAt(x) - TUBE + 0.2, KILN_Z - 0.8).box(x - 1.2, axisAt(x) - TUBE - 0.5, KILN_Z + 0.8, x + 1.2, axisAt(x) - TUBE + 0.2, KILN_Z + 1.6);
  for (const [i, there] of o.kiln.entries()) if (there) { const x = KILN_X + PIECE * (i + 0.5); g.within(x, axisAt(x), KILN_Z, 0, () => kilnPiece(g, i + 1, 0, 0, 0, 'x', fine, o.kiln.some((k) => !k)), 0, -2); }
  // The tower where the kiln's own heat warms the meal: a steel frame, and cyclones one over the other.
  const [tx, tw, floor] = [-38, 7, 10.5];
  g.paint(INK.concrete, 'concrete').box(tx - tw, 0, KILN_Z - tw, tx + tw, 0.9, KILN_Z + tw);
  if (o.tower > 0) {
    const h = o.tower * floor;
    g.paint(INK.teal, 'enamel');
    for (const a of [-1, 1]) for (const b of [-1, 1]) g.block(tx + a * (tw - 0.5), 0.9, KILN_Z + b * (tw - 0.5), 0.8, h + (o.tower < 5 ? 2 : 0), 0.8, 'd');
    for (let f = 1; f <= o.tower; f += 1) {
      g.paint('#a8a08f', 'concrete').box(tx - tw, f * floor, KILN_Z - tw, tx + tw, f * floor + 0.4, KILN_Z + tw, '');
      if (fine) {
        g.paint(INK.yellow, 'enamel').box(tx - tw, f * floor + 1.3, KILN_Z - tw, tx + tw, f * floor + 1.42, KILN_Z + tw, 'ud');
        g.paint(INK.teal, 'enamel');
        for (const s of [-1, 1]) { const y0 = (f - 1) * floor + 0.9; const k = f % 2 ? 1 : -1; g.bar([tx - (tw - 0.5) * k, y0, KILN_Z + s * (tw - 0.4)], [tx + (tw - 0.5) * k, f * floor, KILN_Z + s * (tw - 0.4)], 0.16, 4).bar([tx + s * (tw - 0.4), y0, KILN_Z - (tw - 0.5) * k], [tx + s * (tw - 0.4), f * floor, KILN_Z + (tw - 0.5) * k], 0.16, 4); }
      }
      if (f < o.tower || o.tower === 5) for (const s of f === 5 ? [-1, 1] : [f % 2 ? 1 : -1]) cyclone(g, tx + s * 2.6, f * floor - (f === 5 ? -0.4 : 1.6), KILN_Z + s * 1.8, fine);
      bulb(lit, tx + tw, f * floor - 1, KILN_Z + tw, 0.4);
      if (o.works) for (const t of [0, -90]) lit.within(tx, 0, KILN_Z, t, () => { bulb(lit, -3, f * floor - 1, tw, 0.3); bulb(lit, 3, f * floor - 1, tw, 0.3); });
    }
    if (o.tower === 5) {
      // The duct that takes the spent gas down to the filter and the stack.
      g.paint('#d8b46a', 'enamel').bar([tx - 2, 5 * floor + 8, KILN_Z], [tx - 13, 5 * floor + 3, KILN_Z], 1.1, fine ? 10 : 5).bar([tx - 13, 5 * floor + 3.6, KILN_Z], [tx - 13, 12, KILN_Z], 1.1, fine ? 10 : 5);
      g.paint(o.wash, 'plaster').box(tx - 19, 2.5, KILN_Z - 6, tx - 9, 13, KILN_Z + 6).paint(INK.concrete, 'concrete').box(tx - 18, 0, KILN_Z - 5, tx - 10, 2.5, KILN_Z + 5, 'ud');
      g.paint(INK.cream, 'plaster').lathe(tx - 22, 0, KILN_Z - 12, [[2.3, 0], [1.5, 62], [1.2, 62]], fine ? 14 : 7);
      g.paint(INK.red, 'enamel').lathe(tx - 22, 50, KILN_Z - 12, [[1.72, 0], [1.66, 5]], fine ? 14 : 7).lathe(tx - 22, 40, KILN_Z - 12, [[1.86, 0], [1.8, 5]], fine ? 14 : 7);
      bulb(lit, tx - 22, 62.4, KILN_Z - 12, 0.6, '#c02a14');
    }
  } else if (fine) { g.paint(INK.oxide, 'enamel'); for (const a of [-1, 1]) for (const b of [-1, 1]) g.block(tx + a * (tw - 0.5), 0.9, KILN_Z + b * (tw - 0.5), 0.8, 1.1, 0.8, 'd'); }
  // The burner's hood and the cooler under it, then the gallery up to the silos.
  if (o.hood) {
    g.paint(o.wash, 'plaster').box(21.6, 0, KILN_Z - 5, 36, 15.6, KILN_Z + 5).paint(INK.oxide, 'sheet').box(21, 15.6, KILN_Z - 5.6, 36.6, 16.1, KILN_Z + 5.6, '');
    g.within(28.8, 0, KILN_Z + 5, 0, () => lit.within(28.8, 0, KILN_Z + 5, 0, () => { face(g.paint('#6f8587', 'panes'), -5.6, 6, 5.6, 13, 0.05); shine(lit, -5.6, 6, 5.6, 13, 0.05, 4, '#a85a22'); }));
    g.paint(INK.sheet, 'sheet').beam([34, 6, KILN_Z], [54, 33, KILN_Z + 8], 2.4, 2.6);
    if (fine) { g.paint(INK.teal, 'enamel'); for (const t of [0.35, 0.7]) for (const s of [-1, 1]) g.bar([34 + 20 * t + s, 0, KILN_Z + 8 * t], [34 + 20 * t, 6 + 27 * t - 1.4, KILN_Z + 8 * t], 0.22, 4); }
  }
  // Silos.
  for (let i = 0; i < o.casks; i += 1) {
    const [x, z] = [50 + (i % 2) * 15, -14 + Math.floor(i / 2) * 15];
    const h = 31 * o.silos;
    g.paint(o.silos < 1 ? '#c2b8a6' : o.wash, 'concrete').lathe(x, 0, z, o.silos < 1 ? [[6.8, 0], [6.8, h]] : [[6.8, 0], [6.8, h], [0, h + 1.6]], fine ? 22 : 10);
    if (o.silos < 1) g.paint('#6d6458', 'concrete', { open: 0.4 }).lathe(x, h - 1.2, z, [[6.8, 0], [0, 0.02]], fine ? 16 : 8).paint(INK.timber, 'wood').lathe(x, h - 1, z, [[6.9, 0], [8.3, 0.05], [8.3, 1.3]], fine ? 16 : 8);
    else g.paint(INK.red, 'enamel').lathe(x, h - 4, z, [[6.86, 0], [6.86, 1.8]], fine ? 22 : 10);
  }
  if (o.silos === 1 && o.casks > 1) { g.paint(INK.sheet, 'sheet').box(46, 32.4, -8, 69, 35.2, -5, ''); for (const x of [50, 57, 64]) bulb(lit, x, 31, -4.6, 0.35); }
  // The house where the clinker is ground.
  const [mx, mz, mw, md] = [-12, 12, 56, 18];
  flat(g.paint('#b8ae9c', 'concrete'), mx - mw / 2, mz - md / 2, mx + mw / 2, mz + md / 2, 0.1);
  if (o.mill === 'whole') {
    g.paint(o.wash, 'plaster').box(mx - mw / 2, 0, mz - md / 2, mx + mw / 2, 11, mz + md / 2, 'ud');
    g.within(mx, 0, mz, 0, () => lit.within(mx, 0, mz, 0, () => {
      gable(g, { w: mw, d: md, y: 11, rise: 3, roof: INK.oxide, made: 'sheet', wall: o.wash, edge: INK.cream });
      round(g, mw, md, 'sn', (s, n) => { lit.within(s.x, 0, s.z, s.turn, () => { for (let i = 0; i < 7; i += 1) { const a = -mw / 2 + 2 + i * 7.6; if (n === 's' && i === 3) { face(g.paint(INK.teal, 'sheet'), a, 0, a + 5.6, 6, 0.06); bulb(lit, a + 2.8, 6.8, 0.5); continue; } face(g.paint('#6f8587', 'panes'), a, 3, a + 5.6, 9, 0.05); shine(lit, a, 3, a + 5.6, 9, 0.05, 2); if (fine) g.paint(INK.concrete, 'concrete').box(a + 6.3, 0, 0, a + 6.9, 11, 0.35, 'dn'); } }); });
    }));
  } else if (o.mill === 'frame') {
    g.paint(INK.oxide, 'enamel');
    for (let i = 0; i <= 7; i += 1) { const x = mx - mw / 2 + i * 8; g.block(x, 0, mz - md / 2, 0.5, 11, 0.6, 'ud').block(x, 0, mz + md / 2, 0.5, 11, 0.6, 'ud'); if (i < 6) truss(g, x, mz, md, 11, 2.4, fine); g.paint(INK.oxide, 'enamel'); }
    for (const x of [-26, -6]) { drum(g, x, 3.4, mz, 'x', 1.7, 11, '#5f8478', fine ? 14 : 7, INK.steel); g.paint(INK.concrete, 'concrete').block(x - 5.8, 0, mz, 1, 2.6, 4).block(x + 5.8, 0, mz, 1, 2.6, 4); }
  } else for (const x of [-26, -6]) g.paint(INK.concrete, 'concrete').block(x - 5.8, 0, mz, 1, 2.6, 4).block(x + 5.8, 0, mz, 1, 2.6, 4);
}
const CEMENT: Pick<Piece, 'w' | 'd' | 'near'> = { w: 156, d: 100, near: 1100 };
const LYING = (g: Solid, n: number, x: number, z: number, fine: boolean): void => { g.paint(INK.timber, 'wood').box(x - 4.4, 0, z - 1.6, x - 3.6, 0.9, z + 1.6).box(x + 3.6, 0, z - 1.6, x + 4.4, 0.9, z + 1.6); kilnPiece(g, n, x, TUBE + 0.75, z, 'x', fine, true); };

// ---- On the way -------------------------------------------------------------
/** A flat wagon, fourteen metres and forty between its couplings as the others are, y = 0 on the rail. */
function flatcar(g: Solid, fine: boolean): void {
  const half = 6.75;
  g.paint('#5a3428', 'enamel').box(-1.5, 0.95, -half, 1.5, 1.2, half, fine ? '' : 'd').paint('#8a6a45', 'wood');
  flat(g, -1.45, -half + 0.05, 1.45, half - 0.05, 1.215);
  if (!fine) { g.paint(INK.iron, 'enamel').box(-1, 0.05, -half + 1, 1, 0.95, half - 1, 'du'); return; }
  g.paint('#5a3428', 'enamel').box(-0.5, 0.55, -4, 0.5, 0.95, 4, 'u').paint(INK.iron, 'enamel');
  for (const s of [-1, 1]) {
    g.block(0, 0.75, s * half, 0.34, 0.3, 0.7, '');
    for (const x of [-1.02, 1.02]) g.box(x - 0.07, 0.35, s * 4.6 - 1.4, x + 0.07, 0.75, s * 4.6 + 1.4, '');
    for (const a of [-0.95, 0.95]) g.within(0, 0.46, s * 4.6 + a, 0, () => { for (const x of [-0.84, 0.84]) g.lathe(0, x - 0.06, 0, [[0, 0], [0.46, 0], [0.46, 0.12], [0, 0.12]], 9); }, 0, 90);
  }
}
const wagon = (name: string, load: (g: Solid, fine: boolean) => void): Piece => ({ name, w: 3.8, d: 14.4, near: 420, draw: (g, fine) => { flatcar(g, fine); g.within(0, 1.2, 0, 0, () => load(g, fine)); } });
/** Chains over a load, from edge to edge of the wagon. */
const lashed = (g: Solid, z: number, w: number, h: number): Solid => g.paint('#2a2725', 'plain').bar([-1.45, 0, z], [-w / 2, h, z], 0.05, 3).bar([-w / 2, h, z], [w / 2, h, z], 0.05, 3).bar([w / 2, h, z], [1.45, 0, z], 0.05, 3);

/** The hull of a ship, her bow to +z and her water line at nought. Sized on the general cargo ships of the SD14 sort: 140 metres by 20.4, with a deck one can load. */
function hull(g: Solid, fine: boolean, lit: Solid): void {
  const [half, n] = [70, fine ? 22 : 9];
  const beam = (v: number): number => 10.2 * Math.min(1, ((1 - v) * 6) ** 0.58) * Math.min(1, 0.76 + v * 4);
  const side = (y0: number, y1: number, colour: string, k0: number, k1: number): void => {
    g.paint(colour, 'enamel');
    for (const d of [1, -1]) g.sheet(n, 1, (u, v) => { const q = d === 1 ? 1 - u : u; return [d * beam(q) * (k0 + (k1 - k0) * v), y0 + (y1 - y0) * v + (v > 0.5 ? Math.max(0, q - 0.86) * 15 : 0), -half + q * half * 2 * (v > 0.5 ? 1 : 0.985)]; }, half * 2, y1 - y0);
    g.quad([beam(0) * k0, y0, -half], [-beam(0) * k0, y0, -half], [-beam(0) * k1, y1, -half], [beam(0) * k1, y1, -half]);
  };
  side(-1, 1.4, '#7a2a22', 0.93, 0.97);
  side(1.4, 7.4, '#2c4a50', 0.97, 1);
  g.paint(INK.cream, 'enamel');
  g.paint('#8d4a38', 'enamel').sheet(n, 1, (u, v) => [(v - 0.5) * 2 * beam(u), 7.3 + Math.max(0, u - 0.86) * 15, -half + u * half * 2], half * 2, 20);
  // The house aft: cabins, bridge, funnel in red and cream.
  g.paint(INK.cream, 'enamel').box(-9, 7.3, -66, 9, 10.4, -50, 'd').box(-7.6, 10.4, -65, 7.6, 18.6, -52, 'd').box(-10.2, 18.6, -59, 10.2, 21.2, -52.4, '');
  g.paint('#27343a', 'enamel').box(-10.25, 19.4, -59.05, 10.25, 20.7, -52.35, 'ud').paint(INK.red, 'enamel').box(-2.2, 18.6, -65, 2.2, 25.4, -60.6, 'd').paint(INK.cream, 'enamel').box(-2.25, 21.8, -65.05, 2.25, 23.2, -60.55, 'ud');
  lit.within(0, 0, -52, 0, () => { for (const y of [11.3, 14, 16.7]) shine(lit, -6.6, y, 6.6, y + 0.9, 0, 7); });
  for (const s of [-1, 1]) lit.within(s * 7.6, 0, -58.5, s > 0 ? -90 : 90, () => { for (const y of [11.3, 14, 16.7]) shine(lit, -5.6, y, 5.6, y + 0.9, 0, 6); });
  if (fine) { g.paint('#27343a', 'enamel'); for (const y of [11.3, 14, 16.7]) g.box(-7.65, y, -65.05, 7.65, y + 0.9, -51.95, 'ud'); g.paint(INK.cream, 'enamel').bar([0, 21.2, -56], [0, 30, -56], 0.2, 5, 0.1).box(-2.6, 26, -56.1, 2.6, 26.2, -55.9, ''); }
  // Two cranes on the port side, folded over the load.
  for (const z of [-20, 24]) {
    g.paint(INK.yellow, 'enamel').post(-8.6, 7.3, z, 1.1, 11, fine ? 10 : 5, 0.9).box(-10, 18.3, z - 1.6, -7.2, 21.4, z + 1.6, '').beam([-8.4, 19.6, z + 1.4], [-7.6, 23.4, z + 25], 0.8, 1.1);
    bulb(lit, -8.6, 22, z, 0.5, '#d8c08a');
  }
  for (const [x, z] of [[8.4, -44], [8.4, 0], [7.2, 44]] as const) { if (fine) g.paint(INK.cream, 'enamel').bar([x + 0.8, 7.3, z], [x + 0.8, 13, z], 0.12, 4); bulb(lit, x + 0.8, 13, z, 0.4, '#d8c08a'); }
  bulb(lit, 0, 30.2, -56, 0.35, '#d8c08a');
}
const DECK = 7.35;
const ship = (name: string, load: (g: Solid, fine: boolean) => void): Piece => ({
  name, w: 21, d: 141, near: 1100, afloat: true, most: 4600, draw: (g, fine, lit) => { hull(g, fine, lit); g.within(0, DECK, 0, 0, () => load(g, fine)); }, plumes: [smoke(0, DECK + 19, -63, 18, 0.14)],
});

const tyreStack = (g: Solid, x: number, z: number, fine: boolean): void => { for (let k = 0; k < 3; k += 1) g.paint(INK.cream, 'enamel').lathe(x, k * 1.05, z, [[2, 0], [2, 0.95], [1.65, 0.95], [1.65, 0.3]], fine ? 14 : 7); };

export const MOVING = {
  /** The hall as it stood: brick, red roof, work inside. */
  hallStands: {
    name: 'Machine hall, standing', ...HALL,
    draw(g, fine, lit) {
      hallYard(g, '#8a8175', 'asphalt');
      inHall(g, lit, () => hallShell(g, fine, lit, { ...OLD, roof: [0, 8], walls: [0, 8], ends: 'ew', posts: [0, 8], frames: [0, -1] }));
      rails(g, -66, 66, 46, fine);
      gate(g, lit, 0, 30, fine);
      fence(g, [-64, 30], [-9, 30], 2, INK.iron, fine);
      fence(g, [19, 30], [64, 30], 2, INK.iron, fine);
      // What goes out: gear wheels and shafts, in rank by the rails.
      for (let i = 0; i < 5; i += 1) drum(g, -52 + i * 6, 1.6, 40, 'z', 1.6, 1, i % 2 ? '#a9aeac' : INK.steel, fine ? 16 : 8, '#8b8f8f');
      for (let i = 0; i < 4; i += 1) drum(g, 34, 0.55 + (i > 2 ? 0.9 : 0), 38 + (i % 3) * 1.4 + (i > 2 ? 0.7 : 0), 'x', 0.5, 14, '#a9aeac', fine ? 8 : 5, INK.steel);
      if (fine) for (const x of [-40, -20, 22, 44]) { g.paint(INK.iron, 'enamel').bar([x, 0, 26], [x, 8, 26], 0.12, 5).box(x - 0.2, 8, 25.2, x + 0.2, 8.2, 26.6, ''); }
      for (const x of [-40, -20, 22, 44]) bulb(lit, x, 7.9, 25.4, 0.35);
    },
    dress: [...crew([['walks', -6, 14, 0, 0, 14], ['walks', 5, 10, 180, 0, 16], ['walks', 2, 32, 20, 0, 9], ['works', -46, 38, 60], ['works', 30, 36, -30], ['walks', -30, 6, 90, 0, 40], ['carries', 40, 12, -90, 0, 30]]), ...grove('neem', [[-58, 22, 0.8], [-48, 24, 0.7], [54, 22, 0.8]])],
    plumes: [smoke(-24, 20, -36, 9, 0.12), smoke(24, 20, -12, 9, 0.1)],
  },
  /** It comes down from the east: the roof in bundles, machines on skids, cases numbered, a crane at the frames. */
  hallDown: {
    name: 'Machine hall, being taken down', ...HALL, most: 5800,
    draw(g, fine, lit) {
      hallYard(g, '#8a8175', 'asphalt');
      inHall(g, lit, () => {
        hallShell(g, fine, lit, { ...OLD, roof: [0, 3], walls: [0, 4], ends: 'w', posts: [0, 8], frames: [3, 6] });
        // Behind the part that is still roofed one looks into the dark.
        g.within(colX(3), 0, 0, -90, () => face(g.paint('#2b2622', 'plain', { open: 0.35 }), -SPAN, 0, SPAN, EAVE));
        for (const [i, [kind, x, z]] of PLAN.entries()) if (x > -11) { if (i === 5 || i === 15 || i === 4) tool(g, kind, x, 0.12, z, 0, fine); else trace(g, kind, x, 0.13, z, 0, fine); }
        bridge(g, -2, -SPAN / 2, fine);
      });
      rails(g, -66, 66, 48, fine);
      for (const x of [-52, -37.2]) g.within(x, 0.32, 48, 90, () => { flatcar(g, false); });
      g.within(-52, 1.52, 48, 0, () => { crate(g, -3.6, 0, 0, 4.2, 2, 2.6, 1, fine); crate(g, 1.6, 0, 0, 4.2, 2, 2.6, 2, fine); });
      bundle(g, -37.2, 1.5, 48, 11, 2.7, 1.2, fine);
      cases(g, -58, 14, 5, 4, 3, fine, (i) => i === 13 || i === 19);
      bundle(g, 12, 0, 12, 13, 5, 1.6, fine);
      bundle(g, 12, 0, 19.5, 13, 5, 1.1, fine);
      bundle(g, 12, 0, 27, 13, 5, 2, fine);
      for (let k = 0; k < 3; k += 1) trussFlat(g, 40, 0.35 + k * 0.4, 39, 22, 3.4, fine);
      tool(g, 'press', -26, 0.05, 15, 0, fine, true);
      tool(g, 'borer', -14, 0.05, 17, 0, fine, true);
      tool(g, 'lathe', -20, 0.05, 28, 0, fine, true);
      tool(g, 'lathe', -20, 0.05, 34, 0, fine, true);
      craneOnWheels(g, 57, 9, -146, 22, 30, 22.6, fine);
      // The frame that hangs from it.
      g.within(39, 0, -3.7, 78, () => truss(g, 0, 0, SPAN - 1, 18.6, RISE - 0.7, fine));
      for (const [x, z] of [[-30, 22], [6, 34], [50, 8]] as const) { g.paint(INK.iron, 'enamel').bar([x, 0, z], [x, 11, z], 0.14, 4); bulb(lit, x, 11, z, 0.7, '#e0c890'); }
      g.within(0, 0, HALL_Z - SPAN, 180, () => scaffold(g, -12, 12, 12, 0.2, fine));
    },
    dress: crew([['signals', 34, 8, 160], ['works', 14, 9, 20], ['works', 9, 23, 200], ['works', -23, 19, 180], ['works', -9, 21, 90], ['carries', -36, 10, 90, 0, 26], ['walks', 0, 8, 0, 0, 22], ['works', -43, 19, 0], ['works', -40, 28, 270], ['signals', -44, 44, 180], ['works', -55, 45, 0], ['works', 33, 33, 10], ['works', 45, 43, 200], ['works', 24, -24, 40, 0.15], ['works', 38, -34, 120, 0.15], ['walks', 10, -26, 90, 0.15, 24], ['signals', 2, -8, 0, 0.15], ['works', -14, 25, 180], ['works', 5, 15, 100]]),
    plumes: [{ x: 20, y: 1, z: -16, size: 12, rise: 0.4, thick: 0.16, life: 12, many: 8, ink: [0.62, 0.5, 0.36] }],
  },
  /** What is left: the floor with the beds of the machines, stumps, the gate. */
  hallEmpty: {
    name: 'Machine hall, the emptied site', ...HALL,
    draw(g, fine, lit) {
      hallYard(g, '#8b8068');
      inHall(g, lit, () => {
        hallShell(g, fine, lit, { ...OLD, roof: [0, 0], walls: [0, 0], ends: '', posts: [0, -1], frames: [0, -1] });
        for (const [kind, x, z] of PLAN) trace(g, kind, x, 0.13, z, 0, fine);
        for (let i = 0; i <= 8; i += 1) for (const z of [-SPAN, 0, SPAN]) { g.paint(INK.concrete, 'concrete').block(colX(i), 0, z, 1.7, 0.45, 1.9); if (fine) g.paint(INK.rust, 'enamel').block(colX(i), 0.45, z, 0.5, 0.5, 0.8); }
        // The foot of the brick wall, broken off uneven.
        g.paint(INK.brick, 'brick');
        for (let i = 0; i < 8; i += 1) for (const s of [-1, 1]) if ((i * 3 + s) % 4 !== 0) g.box(colX(i) + 0.9, 0, s * SPAN - 0.2, colX(i) + 5 + ((i * 5) % 6), 0.7 + ((i * 7) % 4) * 0.25, s * SPAN + 0.2);
        // Rain stands in the lowest corner.
        flat(g.paint('#5e6a6c', 'enamel'), 14, -4, 27, 3, 0.16);
      });
      // Grass is coming up along the edges and between the slabs.
      for (const [x, z, w, d] of [[-52, 16, 18, 12], [30, 14, 30, 9], [56, -20, 14, 40], [-58, -20, 12, 50], [-10, 14, 14, 6]] as const) meadow(g, x, z, w, d, fine);
      rails(g, -66, 66, 48, fine);
      gate(g, lit, 0, 30, fine);
      fence(g, [-64, 30], [-9, 30], 2, INK.iron, fine);
      // Sorted for whoever needs it: brick, and a few baulks the machines left on.
      g.paint(INK.brick, 'brick').block(30, 0, 24, 9, 1.8, 3).block(41, 0, 24, 9, 1.3, 3).paint(INK.timber, 'wood').block(52, 0, 24, 6, 0.8, 2.4);
      // A table in the yard, where it is talked over what the place will live from.
      tables(g, -30, 20, 3, 1, fine);
    },
    dress: [...crew([['walks', -28, 23, 30], ['walks', -23, 17, 190], ['walks', -21, 23, 10], ['walks', -18, 17, 170], ['walks', 2, 33, 0, 0, 6]]), ...grove('bush', [[-46, -6, 1], [54, -30, 1.3], [50, 6, 0.9], [-57, 6, 1.4], [58, -44, 1.2]])],
  },
  /** A new place under another sun: the frame goes up, the roof follows it, the walls are of what is made here. */
  hallUp: {
    name: 'Machine hall, being put up again', ...HALL, most: 6000,
    draw(g, fine, lit) {
      hallYard(g, INK.laterite);
      inHall(g, lit, () => {
        hallShell(g, fine, lit, { ...NEW, roof: [0, 2], walls: [0, 3], high: 0.42, ends: '', posts: [0, 6], frames: [0, 5], floor: '#b0a58f' });
        // Footings that wait for their columns.
        for (const i of [7, 8]) for (const z of [-SPAN, 0, SPAN]) { g.paint(INK.concrete, 'concrete').block(colX(i), 0, z, 1.9, 0.6, 2.1); if (fine) { g.paint(INK.rust, 'enamel'); for (const a of [-0.4, 0.4]) for (const b of [-0.5, 0.5]) g.bar([colX(i) + a, 0.6, z + b], [colX(i) + a, 1.9, z + b], 0.05, 3); } }
        for (const [i, [kind, x, z]] of PLAN.entries()) if (x > -24) { if ([3, 4, 5, 13, 14].includes(i)) tool(g, kind, x, 0.12, z, 0, fine); else if (x < 32) trace(g, kind, x, 0.13, z, 0, false); }
        bridge(g, 14, -SPAN / 2, fine);
        for (const s of [1, -1]) g.within(0, 0, s * SPAN, s > 0 ? 0 : 180, () => scaffold(g, s > 0 ? -48 : 12, s > 0 ? -12 : 48, 7, 0.3, fine));
      });
      // Blocks of the red earth of the place, pressed and set out to dry.
      for (let i = 0; i < 6; i += 1) g.paint('#e0cf9f', 'brick').block(-58 + i * 3.6, 0, 10, 2.6, 1.6, 2);
      g.paint('#b79a72', 'soil').lathe(-30, 0, 11, [[4, 0], [1.6, 1.8], [0, 2.3]], fine ? 10 : 6);
      bundle(g, -8, 0, 10, 13, 5, 1.8, fine);
      trussFlat(g, 26, 0.4, 9, 22, 3.4, fine);
      cases(g, 30, 20, 6, 3, 15, fine, (i) => i % 7 === 3);
      for (const [x, z] of [[0, 22], [6, 27], [12, 21], [18, 26]] as const) openCase(g, x, z, fine);
      tool(g, 'press', -48, 0.05, 22, 0, fine, true);
      tool(g, 'press', -40, 0.05, 22, 0, fine, true);
      tool(g, 'mill', -29, 0.05, 22, 0, fine, true);
      tool(g, 'borer', -17, 0.05, 23, 0, fine, true);
      tool(g, 'lathe', -46, 0.05, 32, 0, fine, true);
      tool(g, 'lathe', -31, 0.05, 32, 0, fine, true);
      craneOnWheels(g, 44, 6, -122, 21, 28, 13, fine);
      g.within(32.6, 0, -11.6, 0, () => g.paint(INK.oxide, 'enamel').block(0, 2, 0, 0.6, 11, 0.9, ''));
      rails(g, -66, 66, 48, fine);
      // Where newcomers are shown the work: a roof of mats, a bench, one small lathe.
      g.paint(INK.timber, 'wood'); for (const x of [-6, 0, 6]) for (const z of [35, 42]) g.bar([x, 0, z], [x, 3.4, z], 0.1, 4);
      flat(g.paint('#c9a867', 'straw'), -7.5, 33.8, 7.5, 43.2, 3.5);
      g.paint('#8a6f42', 'straw', { open: 0.5 }).quad([7.5, 3.4, 43.2], [-7.5, 3.4, 43.2], [-7.5, 3.4, 33.8], [7.5, 3.4, 33.8]);
      tables(g, -3, 38, 2, 1, fine);
      for (const [x, z] of [[-24, 28], [24, 32], [54, 14]] as const) { g.paint(INK.iron, 'enamel').bar([x, 0, z], [x, 11, z], 0.14, 4); bulb(lit, x, 11, z, 0.7, '#e0c890'); }
    },
    dress: crew([['signals', 27, 0, 170], ['works', 34, -8, 200], ['works', 30, -14, 90, 0.15], ['works', -10, -12, 90, 0.15], ['works', 4, -38, 0, 0.15], ['works', -40, 3, 180, 2.4], ['works', -30, 3, 180, 4.6], ['works', -18, 3, 180, 2.4], ['carries', -52, 14, 90, 0, 34], ['carries', -20, 15, 90, 0, 26], ['walks', 4, 14, 180, 0, 10], ['works', 2, 25, 200], ['works', 9, 23, 30], ['works', 15, 24, 100], ['works', -44, 26, 0], ['works', -34, 26, 20], ['works', -21, 28, 340], ['walks', -4, 35.4, 0], ['walks', -1, 35.4, 10], ['walks', 2, 35.6, 350], ['signals', 0, 40.8, 180], ['walks', 4, 35.4, 5], ['works', -4, 10, 270]]),
    plumes: [{ x: 38, y: 1, z: -4, size: 14, rise: 0.4, thick: 0.2, life: 12, many: 10, ink: [0.66, 0.4, 0.26] }],
  },
  /** The same frame, the same red roof, the same number: walls of here, a deep shade along the sunny side, a school beside it. */
  hallAnew: {
    name: 'Machine hall, in its new place', ...HALL, most: 3600,
    draw(g, fine, lit) {
      hallYard(g, INK.laterite);
      flat(g.paint('#c4b28e', 'paving'), -64, 2, 64, 30, 0.05);
      inHall(g, lit, () => {
        hallShell(g, fine, lit, { ...NEW, roof: [0, 8], walls: [0, 8], ends: 'ew', posts: [0, -1], frames: [0, -1] });
        // The shade: a slab on slender posts, all along the south.
        g.paint(INK.lime, 'plaster').box(-LONG / 2, 9.4, SPAN, LONG / 2, 9.8, SPAN + 6, 'n').paint('#8a7a5e', 'plaster', { open: 0.5 }).quad([LONG / 2, 9.38, SPAN + 6], [-LONG / 2, 9.38, SPAN + 6], [-LONG / 2, 9.38, SPAN], [LONG / 2, 9.38, SPAN]);
        g.paint(INK.teal, 'enamel');
        for (let i = 0; i <= 8; i += 1) g.beam([colX(i), 0, SPAN + 5.4], [colX(i), 9.4, SPAN + 5.4], 0.35, 0.35);
      });
      // The school of the works: benches under a folded roof, open to the yard.
      g.within(-42, 0, 26, 0, () => {
        g.paint(NEW.wall, 'plaster').box(-14, 0, -5, 14, 5, -4.6).box(-14, 0, -4.6, -13.6, 5, 5).box(13.6, 0, -4.6, 14, 5, 5);
        flat(g.paint('#cbbfa4', 'concrete'), -14, -5, 14, 5, 0.1);
        for (let i = 0; i < 4; i += 1) { const x = -14 + i * 7; g.paint('#a04c36', 'sheet').quad([x, 5, 6], [x + 3.5, 6.6, 6], [x + 3.5, 6.6, -5.6], [x, 5, -5.6]).quad([x + 3.5, 6.6, 6], [x + 7, 5, 6], [x + 7, 5, -5.6], [x + 3.5, 6.6, -5.6]).paint(INK.cream, 'plaster').tri([x, 5, 5], [x + 7, 5, 5], [x + 3.5, 6.6, 5]); }
        g.paint(INK.teal, 'enamel'); for (let i = 1; i < 4; i += 1) g.block(-14 + i * 7, 0, 5, 0.3, 5, 0.3, 'ud');
        tables(g, -9, 1.6, 3, 1, fine, 0.1);
        tool(g, 'lathe', 5, 0.1, -2.6, 0, fine);
        for (const x of [-9, 0, 9]) lit.within(-42, 0, 26, 0, () => bulb(lit, x, 4.4, 0, 0.5));
      });
      // The tank for rain and river water.
      g.paint(INK.concrete, 'concrete'); for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]] as const) g.beam([54 + a * 2.4, 0, 22 + b * 2.4], [54 + a * 1.9, 12, 22 + b * 1.9], 0.5, 0.5);
      g.paint(INK.cream, 'plaster').lathe(54, 12, 22, [[1.5, 0], [3.8, 1.4], [3.8, 5], [0, 6.2]], fine ? 16 : 8);
      rails(g, -66, 66, 48, fine);
      for (let i = 0; i < 4; i += 1) drum(g, 4 + i * 5, 1.6, 42, 'z', 1.6, 1, i % 2 ? '#a9aeac' : INK.steel, fine ? 16 : 8, '#8b8f8f');
      // The cases have become fences for young trees.
      g.paint(INK.pine, 'wood'); for (const x of [-18, -4, 10, 24, 38]) if (fine) g.box(x - 1, 0, 32, x + 1, 1, 34, 'u');
      for (const x of [-10, 14, 38]) bulb(lit, x, 9, 5, 0.4);
    },
    dress: [...crew([['walks', -50, 29, 170], ['walks', -45, 29, 190], ['signals', -36, 24, 0], ['walks', -40, 29, 175], ['walks', 0, 12, 0, 0, 14], ['walks', 20, 10, 90, 0, 24], ['carries', -10, 40, 90, 0, 12], ['works', 9, 39, 0], ['walks', -20, 8, 270, 0, 20]]), ...grove('bush', [[-18, 33, 1.5], [-4, 33, 1.4], [10, 33, 1.6], [24, 33, 1.3], [38, 33, 1.5]]), ...grove('neem', [[-60, 36, 0.9], [60, 36, 0.9]])],
    plumes: [smoke(24, 20, -36, 9, 0.1)],
  },

  cementStands: {
    name: 'Cement works, standing', ...CEMENT, most: 3600,
    draw(g, fine, lit) {
      cement(g, fine, lit, { ground: '#a39a88', tower: 5, kiln: [true, true, true, true], piers: true, hood: true, mill: 'whole', silos: 1, casks: 4, wash: INK.lime, works: true });
      rails(g, -78, 78, 40, fine);
      // Limestone and clay as they come in.
      g.paint('#cfc7b2', 'soil').lathe(-58, 0, 14, [[11, 0], [4, 5], [0, 7]], fine ? 14 : 7).paint('#9c6a48', 'soil').lathe(-56, 0, 32, [[6, 0], [0, 4]], fine ? 12 : 6);
    },
    dress: [...crew([['walks', 10, 26, 90, 0, 26], ['walks', -20, 26, 270, 0, 18], ['works', 48, 26, 0], ['carries', 30, 0, 0, 0, 20]]), ...grove('neem', [[70, 30, 0.8], [30, 30, 0.7]])],
    plumes: [{ x: -60, y: 63, z: -32, size: 34, rise: 2, thick: 0.24, life: 38, many: 22, ink: [0.85, 0.83, 0.78] }],
  },
  cementDown: {
    name: 'Cement works, being taken down', ...CEMENT, most: 4800,
    draw(g, fine, lit) {
      cement(g, fine, lit, { ground: '#a39a88', tower: 2, kiln: [true, true, false, false], piers: true, hood: false, mill: 'frame', silos: 1, casks: 4, wash: INK.lime, works: false });
      craneOnWheels(g, 26, -2, -128, 24, 30, 20.6, fine);
      g.within(9, 0, KILN_Z, 0, () => { kilnPiece(g, 3, 0, 18.2, 0, 'x', fine, true); g.paint('#22211f', 'plain').bar([2.3, 20.8, 0], [-3.6, 19.8, 0], 0.05, 3).bar([2.3, 20.8, 0], [5, 19.8, 0], 0.05, 3); });
      LYING(g, 4, 34, 24, fine);
      for (const [i, x] of [-62, -57.5, -53].entries()) g.within(x, 0, 14 + i * 1.2, 0, () => { g.paint(INK.timber, 'wood').box(-1.7, 0, -1.7, 1.7, 0.5, 1.7); cyclone(g, 0, 0.5, 0, fine); });
      g.within(-48, 1.7, 30, 90, () => cyclone(g, 0, 0, 0, fine, true));
      tyreStack(g, 24, 31, fine);
      bundle(g, 6, 0, 31, 13, 5, 1.7, fine);
      cases(g, -38, 27, 7, 2, 1, fine, (i) => i === 4);
      rails(g, -78, 78, 42, fine);
      for (const x of [44, 58.8]) g.within(x, 0.32, 42, 90, () => flatcar(g, false));
      kilnPiece(g, 5, 44, 3.2, 42, 'x', fine, true);
      for (const [x, z] of [[0, 24], [40, 6]] as const) { g.paint(INK.iron, 'enamel').bar([x, 0, z], [x, 11, z], 0.14, 4); bulb(lit, x, 11, z, 0.7, '#e0c890'); }
    },
    dress: crew([['signals', 12, -11, 180], ['works', 2, -13, 160], ['works', -4, -14, 200], ['works', 31, 21, 0], ['works', 38, 27, 200], ['works', -58, 18, 10], ['works', -52, 20, 300], ['signals', 48, 38, 0], ['works', 41, 39, 340], ['carries', -30, 24, 90, 0, 26], ['walks', 8, 26, 90, 0, 14], ['works', -44, -20, 90, 10.9], ['works', -36, -16, 0, 21.4], ['works', 22, 28, 30], ['works', -34, 34, 0], ['works', -16, 33, 180]]),
    plumes: [{ x: -40, y: 2, z: -8, size: 14, rise: 0.4, thick: 0.2, life: 13, many: 10, ink: [0.78, 0.74, 0.66] }],
  },
  cementEmpty: {
    name: 'Cement works, the emptied site', ...CEMENT,
    draw(g, fine, lit) {
      cement(g, fine, lit, { ground: '#968c74', tower: 0, kiln: [], piers: true, hood: false, mill: 'floor', silos: 1, casks: 4, wash: INK.lime, works: false });
      for (const [x, z, w, d] of [[-50, 14, 34, 24], [20, 20, 24, 16], [-4, -38, 60, 10], [64, 22, 20, 24]] as const) meadow(g, x, z, w, d, fine);
      rails(g, -78, 78, 42, fine);
      flat(g.paint('#5e6a6c', 'enamel'), 0, -28, 12, -23, 0.1);
      // The shed of the footings' boards, kept for the next job here.
      g.paint(INK.timber, 'wood').block(24, 0, 28, 7, 1.2, 3).paint(INK.brick, 'brick').block(34, 0, 28, 8, 1.6, 3);
    },
    dress: [...crew([['walks', 28, 33, 0], ['walks', 31, 33, 190], ['walks', 10, 10, 90, 0, 26]]), ...grove('bush', [[-56, 10, 1.6], [-44, 20, 1.2], [18, 14, 1.4], [-30, -38, 1.5], [22, -40, 1.1], [66, 28, 1.3]])],
  },
  cementUp: {
    name: 'Cement works, being put up again', ...CEMENT, most: 5000,
    draw(g, fine, lit) {
      cement(g, fine, lit, { ground: INK.laterite, tower: 3, kiln: [false, false, true, true], piers: true, hood: false, mill: 'frame', silos: 0.55, casks: 3, wash: '#e3c98c', works: false });
      craneOnWheels(g, -14, 0, -118, 17, 30, 20.6, fine);
      g.within(-19.4, 0, KILN_Z + 4, 0, () => kilnPiece(g, 2, 0, 18.2, 0, 'x', fine, true));
      LYING(g, 1, -58, 6, fine);
      for (const [i, x] of [-66, -61, -56].entries()) g.within(x, 0, 17 + i, 0, () => { g.paint(INK.timber, 'wood').box(-1.7, 0, -1.7, 1.7, 0.5, 1.7); cyclone(g, 0, 0.5, 0, fine); });
      bundle(g, 8, 0, 31, 13, 5, 1.7, fine);
      cases(g, -40, 28, 7, 2, 8, fine, (i) => i % 5 === 1);
      openCase(g, 22, 28, fine); openCase(g, 22, 33, fine);
      // Sand, stone and the mixer for the silos.
      g.paint('#d9bd84', 'soil').lathe(38, 0, 24, [[5, 0], [0, 3.4]], fine ? 12 : 6).paint('#9a948a', 'ballast').lathe(48, 0, 26, [[5, 0], [0, 3]], fine ? 12 : 6);
      g.paint(INK.yellow, 'enamel').within(43, 1.6, 18, 30, () => g.lathe(0, -1, 0, [[0.5, 0], [1.3, 0.9], [0.8, 2.4]], 10), 0, 40);
      rails(g, -78, 78, 42, fine);
      g.within(-38, 0, KILN_Z + 7, 0, () => scaffold(g, -7, 7, 20, 0.2, fine));
      for (const [x, z] of [[-30, 22], [34, 8]] as const) { g.paint(INK.iron, 'enamel').bar([x, 0, z], [x, 11, z], 0.14, 4); bulb(lit, x, 11, z, 0.7, '#e0c890'); }
    },
    dress: crew([['signals', -14, -11, 180], ['works', -24, -13, 160], ['works', -8, -14, 200], ['works', -55, 9, 0], ['works', -62, 9, 200], ['works', -58, 22, 10], ['works', 42, 21, 200], ['carries', 36, 18, 45, 0, 14], ['carries', 40, 12, 60, 0, 12], ['works', 50, -7, 0, 16], ['works', 66, -7, 0, 16], ['works', -36, -12, 0, 21.4], ['works', -34, -12.6, 0, 10.9], ['works', 19, 30, 90], ['walks', 0, 26, 270, 0, 24], ['works', -30, 24, 0], ['signals', -48, 13, 90]]),
    plumes: [{ x: 40, y: 1, z: 20, size: 12, rise: 0.4, thick: 0.2, life: 12, many: 10, ink: [0.7, 0.46, 0.3] }],
  },
  cementAnew: {
    name: 'Cement works, in its new place', ...CEMENT, most: 3600,
    draw(g, fine, lit) {
      cement(g, fine, lit, { ground: INK.laterite, tower: 5, kiln: [true, true, true, true], piers: true, hood: true, mill: 'whole', silos: 1, casks: 3, wash: '#e3c98c', works: true });
      rails(g, -78, 78, 42, fine);
      g.paint('#d9cdb0', 'soil').lathe(-60, 0, 14, [[9, 0], [3, 4.4], [0, 6]], fine ? 14 : 7);
      // Cement in sacks under a roof, ready to go where homes are built.
      g.within(34, 0, 28, 0, () => { g.paint(INK.teal, 'enamel'); for (const x of [-9, 0, 9]) for (const z of [-4, 4]) g.block(x, 0, z, 0.3, 5, 0.3, 'ud'); gable(g, { w: 19, d: 9, y: 5, rise: 1.6, roof: '#a04c36', made: 'sheet', edge: INK.cream }); g.paint('#cfc6b2', 'sackwall').block(-5, 0, 0, 7, 2, 5).block(4, 0, 0, 7, 1.5, 5); });
    },
    dress: [...crew([['carries', 28, 34, 0], ['carries', 36, 33, 0, 0, 6], ['works', 40, 34, 180], ['walks', -10, 26, 90, 0, 26], ['walks', 6, 28, 270, 0, 18]]), ...grove('neem', [[-70, 32, 0.9], [-40, 32, 0.8], [66, 30, 0.9], [4, 34, 0.7]])],
    plumes: [{ x: -60, y: 63, z: -32, size: 34, rise: 2, thick: 0.24, life: 38, many: 22, ink: [0.85, 0.83, 0.78] }],
  },

  wagonCases: wagon('Flat wagon with numbered cases', (g, fine) => { for (const [i, z] of [-4.7, -1.6, 1.5, 4.7].entries()) crate(g, 0, 0.02, z, 2.8, i % 2 ? 2.5 : 1.9, 2.7, 11 + i, fine); }),
  wagonPress: wagon('Flat wagon with a press, in its parts', (g, fine) => {
    // Seven metres high and six wide when it stands, so it travels in parts that pass under a bridge: the bed with the two uprights on it, and the head on its side.
    const GREEN = '#47705f';
    g.paint(INK.timber, 'wood'); for (const z of [-5.6, -2.6, 0.4, 3]) g.box(-1.45, 0, z - 0.15, 1.45, 0.25, z + 0.15, 'd');
    g.paint(GREEN, 'enamel').box(-1.6, 0.25, -6.3, 1.6, 1.5, -1.5, '');
    for (const x of [-0.85, 0.85]) g.box(x - 0.55, 1.6, -6, x + 0.55, 2.5, -2, '');
    g.box(-1.6, 0.25, -0.8, 1.6, 2.15, 4, '').paint(INK.yellow, 'enamel').box(-1, 2.15, 0.4, 1, 2.85, 2.8, 'd');
    if (fine) { g.paint('#aab0b0', 'enamel').bar([-0.2, 1.8, -6.2], [-0.2, 1.8, -1.6], 0.2, 6).bar([0.2, 2.2, -6.2], [0.2, 2.2, -1.6], 0.2, 6); for (const z of [-5, -3, 0]) lashed(g, z, 3.2, z < -1 ? 2.55 : 2.2); }
    crate(g, 0, 0.02, 5.5, 2.6, 1.7, 1.9, 6, fine);
  }),
  wagonLathe: wagon('Flat wagon with a lathe on skids', (g, fine) => { g.within(0, 0, 0, 90, () => tool(g, 'lathe', 0, 0, 0, 0, fine, true)); if (fine) for (const z of [-2.2, 2.6]) lashed(g, z, 2.2, 2); }),
  wagonRoof: wagon('Flat wagon with the roof in bundles', (g, fine) => { bundle(g, 0, 0, -3.3, 2.9, 6.2, 1.5, fine); bundle(g, 0, 0, 3.3, 2.9, 6.2, 2, fine); }),
  wagonFrames: wagon('Flat wagon with roof frames on edge', (g, fine) => {
    g.paint(INK.timber, 'wood'); for (const s of [-1, 1]) for (const z of [-5.5, 5.5]) g.block(s * 1.35, 0, z, 0.15, 3, 0.15);
    for (const x of fine ? [-0.9, -0.45, 0, 0.45, 0.9] : [-0.7, 0.7]) { g.paint(INK.oxide, 'enamel').beam([x, 0.3, -6.4], [x, 0.3, 6.4], 0.2, 0.24).beam([x, 0.7, -6.4], [x, 3, 0], 0.2, 0.22).beam([x, 3, 0], [x, 0.7, 6.4], 0.2, 0.22); if (fine) g.bar([x, 0.3, -2.2], [x, 1.8, -3.4], 0.07, 3).bar([x, 0.3, 2.2], [x, 1.8, 3.4], 0.07, 3).bar([x, 0.3, 0], [x, 3, 0], 0.07, 3); }
  }),
  wagonKiln: wagon('Flat wagon with a length of kiln', (g, fine) => { g.paint(INK.timber, 'wood').box(-1.4, 0, -4.4, 1.4, 0.4, -3.6).box(-1.4, 0, 3.6, 1.4, 0.4, 4.4); kilnPiece(g, 3, 0, TUBE + 0.42, 0, 'z', fine, true); }),
  wagonCyclones: wagon('Flat wagon with two cyclones', (g, fine) => { for (const s of [-1, 1]) { g.within(0, 1.62, s * 0.2, 0, () => cyclone(g, 0, 0, 0, fine), s * 90); } }),

  shipHall: ship('Ship with the hall on her deck', (g, fine) => {
    for (const [i, z] of [-44, -40.6, -37.2, -33.8].entries()) for (const x of [-1.6, 2.2, 6]) crate(g, x, 0, z, 3.4, 2 + (i % 2) * 0.5, 2.8, 1 + i * 3 + Math.round((x + 1.6) / 3.8), fine);
    for (const x of [-1, 5]) for (const z of [-26, -18.4]) bundle(g, x, 0, z, 5, 7, 2.2 + (z < -20 ? 1.2 : 0), fine);
    tool(g, 'press', -3.4, 0, -8, 0, fine, true); tool(g, 'press', 4.4, 0, -8, 0, fine, true);
    tool(g, 'borer', -3.4, 0, 1, 0, fine, true); tool(g, 'borer', 4.6, 0, 1, 0, fine, true);
    for (const x of [-4.6, 0, 4.6]) tool(g, 'lathe', x, 0, 12, 90, fine, true);
    for (let k = 0; k < 4; k += 1) g.within(1 + k * 0.1, 0.4 + k * 0.42, 31, 90, () => trussFlat(g, 0, 0, 0, 22, 3.4, fine && k === 3));
    for (const [i, x] of [-4.2, 0, 4.2].entries()) crate(g, x, 0, 47, 3.6, 2.2, 2.8, 13 + i, fine);
    for (const [i, x] of [-2, 2].entries()) crate(g, x, 0, 51, 3.2, 1.8, 2.6, 16 + i, fine);
  }),
  shipCement: ship('Ship with the cement works on her deck', (g, fine) => {
    for (const [i, [x, z]] of ([[-2.6, -14], [2.2, -14], [-2.6, 2], [2.2, 2]] as const).entries()) { g.paint(INK.timber, 'wood').box(x - 1.8, 0, z - 4.4, x + 1.8, 0.5, z - 3.6).box(x - 1.8, 0, z + 3.6, x + 1.8, 0.5, z + 4.4); kilnPiece(g, i + 1, x, TUBE + 0.6, z, 'z', fine, true); }
    for (const [i, z] of [-44, -40.6, -37.2, -33.8, -30.4].entries()) for (const x of [-1.6, 2.2, 6]) crate(g, x, 0, z, 3.4, 2 + (i % 2) * 0.5, 2.8, 1 + i * 3 + Math.round((x + 1.6) / 3.8), fine);
    for (const x of [-4.4, 0, 4.4]) for (const z of [15, 19.6]) { g.paint(INK.timber, 'wood').box(x - 1.7, 0, z - 1.7, x + 1.7, 0.5, z + 1.7); cyclone(g, x, 0.5, z, fine); }
    for (const x of [-2.8, 3]) bundle(g, x, 0, 30, 5, 9, 2.6, fine);
    tyreStack(g, 0, 40, fine); tyreStack(g, -4, 45, fine); tyreStack(g, 3.4, 46, fine);
  }),
} as const satisfies Record<string, Piece>;
export type MovingName = keyof typeof MOVING;

/** Which piece shows a plant at a stage. On rail it is a train of these wagons. */
export const JOURNEYS: Readonly<Record<'hall' | 'cement', Readonly<Record<Stage, readonly MovingName[]>>>> = {
  hall: { stands: ['hallStands'], down: ['hallDown'], empty: ['hallEmpty'], rail: ['wagonRoof', 'wagonFrames', 'wagonCases', 'wagonPress', 'wagonLathe', 'wagonCases', 'wagonLathe', 'wagonRoof', 'wagonPress', 'wagonCases'], ship: ['shipHall'], up: ['hallUp'], anew: ['hallAnew'] },
  cement: { stands: ['cementStands'], down: ['cementDown'], empty: ['cementEmpty'], rail: ['wagonKiln', 'wagonKiln', 'wagonCyclones', 'wagonCases', 'wagonKiln', 'wagonKiln', 'wagonCyclones', 'wagonRoof', 'wagonCases'], ship: ['shipCement'], up: ['cementUp'], anew: ['cementAnew'] },
};

/** The crews. */
export const CREW = { signals: (): Model => hand('signals'), works: (): Model => hand('works'), carries: (): Model => hand('carries'), walks: (): Model => hand('walks') } as const;
export type CrewName = keyof typeof CREW;
