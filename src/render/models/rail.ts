// The railway: what runs on it and what stands beside it. Vehicles face +z,
// the way they go, with y = 0 on top of the rail. A wagon is open, so that
// what it carries can be seen from above, and that it carries nothing as well.
import { chance } from '../chance';
import type { Model } from '../scatter';
import { Solid } from '../solid';
import type { Surface } from '../surfaces';

const CONCRETE = '#b3aa9a';
const BRICK = '#a86a4e';
const IRON = '#3a3633';
const OXIDE = '#7a3a2a';
const RED = '#a3121a';
const CREAM = '#e6dcc2';

/** Metres from coupling to coupling. */
export const LENGTH = { loco: 20.6, wagon: 14.4, coach: 23.6, brake: 11 } as const;

const vehicle = (near: Solid, far: Solid): Model => ({ finish: 'solid', small: true, shade: 1, lods: [{ geometry: near.build(), until: 420 }, { geometry: far.build(), until: 14000 }] });

/** Two bogies with their wheels. */
function bogies(g: Solid, reach: number, axles: 2 | 3, sides = 10): void {
  for (const s of [-1, 1]) {
    const z = s * reach;
    const half = axles === 3 ? 1.9 : 1.0;
    g.paint(IRON, 'enamel');
    for (const x of [-1.02, 1.02]) g.box(x - 0.07, 0.35, z - half - 0.5, x + 0.07, 0.75, z + half + 0.5, '');
    g.box(-0.95, 0.4, z - 0.25, 0.95, 0.85, z + 0.25, '');
    for (let a = 0; a < axles; a += 1) {
      const az = z - half + (a * half * 2) / (axles - 1);
      g.paint('#4c4643', 'enamel').within(0, 0.46, az, 0, (w) => { for (const x of [-0.84, 0.84]) w.lathe(0, x - 0.06, 0, [[0, 0], [0.46, 0], [0.46, 0.12], [0, 0.12]], sides); }, 0, 90);
    }
  }
}
/** Buffers and hook at both ends. */
function couplings(g: Solid, half: number): void {
  g.paint(IRON, 'enamel');
  for (const s of [-1, 1]) g.block(0, 0.75, s * half, 0.34, 0.3, 0.7, '');
}

function wagon(load: 'none' | 'grain' | 'goods' | 'steel' | 'masonry' | 'kit'): Model {
  const g = new Solid();
  const far = new Solid();
  const half = LENGTH.wagon / 2 - 0.45;
  bogies(g, half - 2.3, 2);
  couplings(g, half + 0.2);
  far.paint(IRON, 'enamel').box(-1.0, 0.1, -half + 1, 1.0, 0.95, half - 1, 'du');
  const flat = load === 'kit' || load === 'steel';
  g.paint(IRON, 'enamel').box(-1.5, 0.95, -half, 1.5, 1.15, half, '');
  if (flat) {
    g.paint('#6b5138', 'wood').box(-1.5, 1.15, -half, 1.5, 1.22, half, 'd');
    far.paint('#6b5138', 'wood').box(-1.5, 0.95, -half, 1.5, 1.22, half, 'd');
    g.paint(OXIDE, 'enamel');
    for (const x of [-1.46, 1.46]) for (let k = 0; k < 6; k += 1) g.block(x, 1.15, -half + 1 + k * 2.3, 0.1, 1.3, 0.12);
  } else {
    // Ribbed sides, one instance in its own coat of oxide.
    const top = 2.85;
    for (const s of [g, far]) {
      s.paint(OXIDE, 'enamel', { tint: 0.55 });
      s.box(-1.52, 1.15, -half, -1.46, top, half, 'd').box(1.46, 1.15, -half, 1.52, top, half, 'd').box(-1.46, 1.15, -half, 1.46, top, -half + 0.06, 'd').box(-1.46, 1.15, half - 0.06, 1.46, top, half, 'd');
      s.paint('#2f2622', 'soil', { open: 0.4 }).quad([-1.46, 1.2, half], [1.46, 1.2, half], [1.46, 1.2, -half], [-1.46, 1.2, -half]);
    }
    g.paint(OXIDE, 'enamel', { tint: 0.55 });
    for (const x of [-1.56, 1.56]) for (let k = 0; k <= 8; k += 1) g.block(x, 1.05, -half + 0.12 + (k * (half * 2 - 0.24)) / 8, 0.1, top - 1.05, 0.14);
    g.box(-1.6, top, -half, -1.44, top + 0.09, half, 'd').box(1.44, top, -half, 1.6, top + 0.09, half, 'd');
    // A white panel with the wagon's marks.
    g.paint(CREAM, 'enamel').quad([1.535, 1.6, 1.2], [1.535, 1.6, -1.2], [1.535, 2.3, -1.2], [1.535, 2.3, 1.2]).quad([-1.535, 1.6, -1.2], [-1.535, 1.6, 1.2], [-1.535, 2.3, 1.2], [-1.535, 2.3, -1.2]);
  }
  if (load === 'grain') {
    // Sacks above the edge, and a cover lashed over part of them.
    for (const [s, n] of [[g, 12], [far, 4]] as const) {
      s.paint('#bd9a62', 'sackwall').sheet(4, n, (u, v) => [(u - 0.5) * 2.86, 2.6 + 0.75 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.5 + (n > 4 ? 0.05 * Math.sin(v * 60) : 0), half - 0.15 - v * (half * 2 - 0.3)], 2.9, half * 2);
      s.paint('#ffffff', 'tarp', { tint: 1 }).sheet(4, n, (u, v) => [(u - 0.5) * 2.98, 2.66 + 0.78 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.5, half * 0.52 - v * half * 1.5], 3, half * 1.5);
    }
  } else if (load === 'goods') {
    for (const [s, n] of [[g, 10], [far, 3]] as const) s.paint('#ffffff', 'tarp', { tint: 1 }).sheet(4, n, (u, v) => [(u - 0.5) * 2.96, 2.8 + 0.55 * Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.6 * (n > 4 ? 0.8 + 0.2 * Math.sin(v * 21) : 0.9), half - v * half * 2], 3, half * 2);
  } else if (load === 'steel') {
    for (let r = 0; r < 3; r += 1) for (let k = 0; k < 4 - r; k += 1) {
      const x = -1.05 + r * 0.34 + k * 0.7;
      g.paint('#6f747a', 'enamel').box(x - 0.28, 1.3 + r * 0.42, -half + 0.9, x + 0.28, 1.34 + r * 0.42, half - 0.9, '').box(x - 0.03, 1.34 + r * 0.42, -half + 0.9, x + 0.03, 1.62 + r * 0.42, half - 0.9, 'ud').box(x - 0.28, 1.62 + r * 0.42, -half + 0.9, x + 0.28, 1.66 + r * 0.42, half - 0.9, '');
    }
    far.paint('#6f747a', 'enamel').box(-1.3, 1.22, -half + 0.9, 1.3, 1.7, half - 0.9).box(-0.9, 1.7, -half + 0.9, 0.9, 2.45, half - 0.9);
  } else if (load === 'masonry') {
    for (let k = 0; k < 6; k += 1) for (const s of [g, far]) s.paint(k % 3 === 1 ? '#8f8a80' : BRICK, k % 3 === 1 ? 'concrete' : 'brick').block(0, 1.2, -half + 1.3 + k * 2.22, 2.7, 1.9 + (k % 2) * 0.25, 1.95);
  } else if (load === 'kit') {
    // The machine rides under its own cover, with the drum and the frame left bare.
    for (const s of [g, far]) {
      s.paint(RED, 'enamel').box(-1.25, 1.22, -4.6, 1.25, 3.3, -0.4).paint('#6f747a', 'enamel').box(-1.05, 1.22, 0.4, 1.05, 2.5, 5.2);
      s.paint('#d8a92e', 'enamel').box(-1.3, 1.22, -0.4, 1.3, 1.55, 0.4);
    }
    g.paint('#8d9196', 'enamel').within(0, 2.5, 1.8, 0, (s) => s.lathe(0, -1.0, 0, [[0, 0], [0.95, 0], [0.95, 2.0], [0, 2.0]], 16), 0, 90);
    g.paint(CREAM, 'enamel').box(-1.27, 2.0, -4.4, 1.27, 2.5, -0.6, 'ud');
    g.paint(IRON, 'enamel').bar([0, 3.3, -3.4], [0, 4.1, -3.4], 0.16, 8);
  }
  return vehicle(g, far);
}

function loco(): Model {
  const g = new Solid();
  const far = new Solid();
  const half = LENGTH.loco / 2 - 0.5;
  bogies(g, 5.7, 3, 12);
  couplings(g, half + 0.2);
  for (const s of [g, far]) {
    s.paint(IRON, 'enamel').box(-1.35, 0.55, -half + 2, 1.35, 1.15, half - 2, '');
    s.paint(RED, 'enamel').box(-1.52, 1.1, -half + 1.3, 1.52, 2.25, half - 1.3, 'ud');
    s.paint(CREAM, 'enamel').box(-1.52, 2.25, -half + 1.3, 1.52, 2.6, half - 1.3, 'ud');
    s.paint(RED, 'enamel').box(-1.52, 2.6, -half + 1.3, 1.52, 3.72, half - 1.3, 'ud');
    for (const e of [1, -1]) s.within(0, 0, 0, e === 1 ? 0 : 180, (k) => {
      k.paint(RED, 'enamel').quad([-1.52, 1.1, half], [1.52, 1.1, half], [1.52, 2.3, half], [-1.52, 2.3, half]).box(-1.52, 1.1, half - 1.3, 1.52, 2.3, half, 'nsud');
      k.paint(CREAM, 'enamel').quad([-1.3, 1.75, half + 0.02], [1.3, 1.75, half + 0.02], [1.3, 2.05, half + 0.02], [-1.3, 2.05, half + 0.02]);
      k.paint('#1b2226', 'enamel').quad([-1.42, 2.3, half], [1.42, 2.3, half], [1.3, 3.35, half - 0.75], [-1.3, 3.35, half - 0.75]);
      k.paint(RED, 'enamel').quad([-1.3, 3.35, half - 0.75], [1.3, 3.35, half - 0.75], [1.3, 3.72, half - 1.3], [-1.3, 3.72, half - 1.3]);
      k.tri([1.52, 2.3, half], [1.52, 2.3, half - 1.3], [1.3, 3.72, half - 1.3]).tri([-1.52, 2.3, half - 1.3], [-1.52, 2.3, half], [-1.3, 3.72, half - 1.3]);
    });
    s.paint('#8b8d88', 'enamel').quad([-1.5, 3.72, half - 1.3], [1.5, 3.72, half - 1.3], [1.5, 3.72, -half + 1.3], [-1.5, 3.72, -half + 1.3]);
    s.paint('#6b6d69', 'enamel').box(-0.8, 3.72, -4.6, 0.8, 4.05, 4.6);
  }
  g.paint(IRON, 'sheet');
  for (const x of [-1.535, 1.535]) for (let k = 0; k < 5; k += 1) { const z = -5 + k * 2.2; if (x > 0) g.quad([x, 2.75, z + 1.6], [x, 2.75, z], [x, 3.5, z], [x, 3.5, z + 1.6]); else g.quad([x, 2.75, z], [x, 2.75, z + 1.6], [x, 3.5, z + 1.6], [x, 3.5, z]); }
  // One bow up to the wire, one down.
  g.paint('#565a5c', 'enamel');
  for (const x of [-0.5, 0.5]) g.bar([x, 4.05, -6.2], [x, 4.6, -7.4], 0.035, 5).bar([x, 4.6, -7.4], [x * 0.7, 5.05, -6.1], 0.03, 5).bar([x, 4.1, 6.4], [x, 4.16, 7.8], 0.035, 5);
  g.box(-0.85, 5.05, -6.3, 0.85, 5.1, -5.95, '');
  g.paint('#f3e6bd', 'plain').within(0, 3.0, half - 0.45, 0, (s) => s.lathe(0, 0, 0, [[0.2, 0], [0, 0.06]], 10), 90);
  return vehicle(g, far);
}

function coach(): Model {
  const g = new Solid();
  const far = new Solid();
  const half = LENGTH.coach / 2 - 0.35;
  bogies(g, half - 2.6, 2);
  couplings(g, half + 0.1);
  const roof = (s: Solid, n: number): void => { s.paint('#8f918c', 'enamel').sheet(n, 1, (u, v) => { const a = Math.PI * u; return [-Math.cos(a) * 1.6, 3.05 + Math.sin(a) * 0.75, half - v * half * 2]; }, 4, half * 2); };
  roof(g, 8);
  roof(far, 3);
  for (const s of [g, far]) {
    s.paint(IRON, 'enamel').box(-1.3, 0.55, -half + 4, 1.3, 1.0, half - 4, 'd');
    s.paint('#2f5f6b', 'enamel').box(-1.6, 1.0, -half, 1.6, 1.75, half, '').box(-1.6, 1.75, -half, 1.6, 3.05, half, 'dew');
    s.paint(CREAM, 'enamel').box(-1.6, 1.75, -half, 1.6, 1.92, half, 'udns');
    s.paint('#2f5f6b', 'enamel').box(-1.6, 2.72, -half, 1.6, 3.05, half, 'udns');
  }
  far.paint('#28302f', 'enamel').box(-1.59, 1.92, -half, 1.59, 2.72, half, 'udns');
  // People at the windows, behind their bars.
  const rnd = chance(77);
  for (const x of [-1, 1]) for (let k = 0; k < 14; k += 1) {
    const z = -half + 1.9 + k * 1.5;
    g.within(0, 0, z, x > 0 ? -90 : 90, (s) => {
      s.paint('#1b2222', 'plain', { open: 0.5 }).quad([-0.52, 1.92, 1.58], [0.52, 1.92, 1.58], [0.52, 2.72, 1.58], [-0.52, 2.72, 1.58]);
      s.paint(CREAM, 'enamel').box(0.52, 1.92, 1.5, 0.98, 2.72, 1.6, 'nud');
      if (rnd.odds(0.7)) { const px = rnd.span(-0.25, 0.25); s.paint(rnd.of(['#c8b190', '#a3121a', '#c88a3a', '#dcd6c4', '#5d7f95', '#7d8f58']), 'plain').box(px - 0.2, 1.93, 1.55, px + 0.2, 2.2, 1.63, 'nd').paint('#6f4a35', 'plain').box(px - 0.09, 2.2, 1.55, px + 0.09, 2.45, 1.63, 'nd'); }
    });
  }
  return vehicle(g, far);
}

function brake(): Model {
  const g = new Solid();
  const far = new Solid();
  const half = LENGTH.brake / 2 - 0.45;
  bogies(g, half - 2, 2, 8);
  for (const s of [g, far]) {
    s.paint(IRON, 'enamel').box(-1.4, 0.9, -half, 1.4, 1.15, half, '');
    s.paint(RED, 'enamel').box(-1.35, 1.15, -half + 1.6, 1.35, 3.0, half - 1.6).paint('#8f918c', 'enamel').box(-1.5, 3.0, -half, 1.5, 3.14, half, '');
  }
  g.paint(CREAM, 'enamel');
  for (const s of [-1, 1]) for (const x of [-1.35, 1.35]) g.bar([x, 1.15, s * (half - 0.1)], [x, 3.0, s * (half - 0.1)], 0.04, 5);
  g.box(-1.4, 1.95, -half + 0.05, 1.4, 2.0, -half + 0.1, '').box(-1.4, 1.95, half - 0.1, 1.4, 2.0, half - 0.05, '');
  return vehicle(g, far);
}

const still = (g: Solid, until: number, more: Partial<Model> = {}): Model => ({ finish: 'solid', lods: [{ geometry: g.build(), until }], ...more });
const twice = (near: Solid, far: Solid, a: number, b: number, more: Partial<Model> = {}): Model => ({ finish: 'solid', shade: 1, lods: [{ geometry: near.build(), until: a }, { geometry: far.build(), until: b }], ...more });

/** A row of arched openings in a wall that faces +z. */
function arches(g: Solid, x0: number, x1: number, y: number, z: number, w: number, h: number, pitch: number, colour = '#332a24', surface: Surface = 'plain'): void {
  g.paint(colour, surface, { open: 0.55 });
  const n = Math.max(1, Math.floor((x1 - x0) / pitch));
  for (let i = 0; i < n; i += 1) {
    const x = x0 + ((i + 0.5) * (x1 - x0)) / n;
    g.quad([x - w / 2, y, z], [x + w / 2, y, z], [x + w / 2, y + h, z], [x - w / 2, y + h, z]).tri([x - w / 2, y + h, z], [x + w / 2, y + h, z], [x, y + h + w * 0.42, z]);
  }
}

export const RAIL = {
  loco,
  coach,
  brake,
  wagon: (): Model => wagon('none'),
  wagonGrain: (): Model => wagon('grain'),
  wagonGoods: (): Model => wagon('goods'),
  wagonSteel: (): Model => wagon('steel'),
  wagonMasonry: (): Model => wagon('masonry'),
  wagonKit: (): Model => wagon('kit'),

  /** A hundred metres of platform, nine metres across, its front edge at z = 0 and the rest behind it at -z. */
  platform: (): Model => {
    const g = new Solid();
    g.paint(CONCRETE, 'concrete').box(-50, 0, -9, 50, 1.72, 0, 'd');
    g.paint('#efe8d8', 'plaster').quad([-50, 1.735, -0.4], [50, 1.735, -0.4], [50, 1.735, -0.7], [-50, 1.735, -0.7]);
    return still(g, 9000, { shade: null });
  },
  /** Twenty metres of platform roof: one wing turned up on each side of a row of posts, along x, its posts at z = -4.5. */
  canopy: (): Model => {
    const g = new Solid();
    const far = new Solid();
    for (const [s, n] of [[g, 5], [far, 1]] as const) {
      for (const k of [1, -1]) {
        const at = (u: number, up: number): [number, number] => [k * u * 4.4, 4.5 + 0.9 * u ** 1.6 + up];
        s.paint('#c9c0ae', 'concrete');
        if (k === 1) s.sheet(1, n, (u, v) => { const [z, y] = at(1 - v, 0.12); return [(u - 0.5) * 20, y, z - 4.5]; }, 20, 4.5).sheet(1, n, (u, v) => { const [z, y] = at(1 - v, 0); return [(0.5 - u) * 20, y, z - 4.5]; }, 20, 4.5, () => 0.55);
        else s.sheet(1, n, (u, v) => { const [z, y] = at(v, 0.12); return [(u - 0.5) * 20, y, z - 4.5]; }, 20, 4.5).sheet(1, n, (u, v) => { const [z, y] = at(v, 0); return [(0.5 - u) * 20, y, z - 4.5]; }, 20, 4.5, () => 0.55);
      }
      s.paint('#3f6b66', 'enamel').box(-10, 5.36, -0.16, 10, 5.56, -0.08, '').box(-10, 5.36, -8.92, 10, 5.56, -8.84, '');
    }
    g.paint(CONCRETE, 'concrete');
    for (const x of [-5, 5]) { g.post(x, 1.72, -4.5, 0.22, 2.85, 10, 0.3); g.paint('#6b4a30', 'wood').box(x - 1.4, 2.12, -5.2, x + 1.4, 2.2, -4.75, '').box(x - 1.4, 2.12, -4.25, x + 1.4, 2.2, -3.8, '').paint(CONCRETE, 'concrete'); }
    return twice(g, far, 700, 6000);
  },
  /** The bridge that people cross the line by: thirty metres over the tracks along z, stairs at both ends. */
  footbridge: (): Model => {
    const g = new Solid();
    g.paint('#5c6f73', 'enamel');
    for (const x of [-1.5, 1.5]) {
      g.beam([x, 6.6, -17], [x, 6.6, 17], 0.18, 0.4).beam([x, 8.0, -17], [x, 8.0, 17], 0.1, 0.12);
      for (let z = -17; z < 17; z += 2) g.beam([x, 6.6, z], [x, 8.0, z + 2], 0.07, 0.07).beam([x, 6.6, z], [x, 8.0, z], 0.07, 0.07);
      for (const z of [-16, 0.2, 16]) g.beam([x, 0, z], [x, 6.6, z], 0.32, 0.32);
    }
    g.paint(CONCRETE, 'concrete').box(-1.5, 6.7, -17, 1.5, 6.85, 17, '');
    for (const s of [1, -1]) {
      g.paint(CONCRETE, 'concrete');
      for (let i = 0; i < 20; i += 1) g.box(-1.4 - 0.55 * (i + 1), 6.5 - i * 0.24, s * 15.6 - 1.2, -1.4 - 0.55 * i, 6.72 - i * 0.24, s * 15.6 + 1.2, '');
      g.paint('#5c6f73', 'enamel');
      for (const z of [-1.2, 1.2]) g.beam([-1.4, 7.7, s * 15.6 + z], [-12.4, 2.9, s * 15.6 + z], 0.08, 0.1).beam([-1.4, 6.5, s * 15.6 + z], [-12.4, 1.72, s * 15.6 + z], 0.12, 0.34);
    }
    return still(g, 5000);
  },
  /** The signal box: a brick foot, and a glazed room over it with the levers. */
  cabin: (): Model => {
    const g = new Solid().grounded(2);
    g.paint(BRICK, 'brick').box(-4.5, 0, -2.4, 4.5, 3.4, 2.4);
    arches(g, -4, 4, 1.0, 2.43, 1.1, 1.3, 2.4);
    g.paint(CREAM, 'plaster').box(-4.7, 3.4, -2.6, 4.7, 4.3, 2.6, '');
    g.paint('#243235', 'enamel').box(-4.5, 4.3, -2.4, 4.5, 5.9, 2.4, 'ud');
    g.paint(CREAM, 'enamel');
    for (let x = -4.5; x <= 4.51; x += 1.5) for (const z of [-2.42, 2.42]) g.block(x, 4.3, z, 0.12, 1.6, 0.1, 'ud');
    g.paint(CONCRETE, 'concrete').box(-5.4, 5.9, -3.3, 5.4, 6.12, 3.3, '');
    g.paint('#5a5a55', 'enamel').beam([5.2, 3.5, 2.2], [9.0, 0, 2.2], 0.9, 0.12);
    return still(g, 4000);
  },
  /** A signal that says stop or go: the red lamp lit. And the same with the green one. */
  signalRed: (): Model => lamp('red'),
  signalGreen: (): Model => lamp('green'),
  /** Thirty metres of goods shed along x: a brick wall with great doors, a deep roof on both sides. */
  goodsShed: (): Model => {
    const g = new Solid().grounded(3);
    const far = new Solid().grounded(3);
    for (const s of [g, far]) {
      s.paint(BRICK, 'brick').box(-15, 0, -8, 15, 6.4, 8, 'ud');
      for (const x of [15, -15]) s.within(x, 0, 0, x > 0 ? -90 : 90, (k) => k.tri([-8, 6.4, 0], [8, 6.4, 0], [0, 9.8, 0]));
      s.paint('#8d8a82', 'sheet').quad([-15.4, 5.6, 11.2], [15.4, 5.6, 11.2], [15.4, 9.9, 0], [-15.4, 9.9, 0]).quad([15.4, 5.6, -11.2], [-15.4, 5.6, -11.2], [-15.4, 9.9, 0], [15.4, 9.9, 0]);
      s.quad([15.4, 5.5, 11.2], [-15.4, 5.5, 11.2], [-15.4, 6.5, 8], [15.4, 6.5, 8]).quad([-15.4, 5.5, -11.2], [15.4, 5.5, -11.2], [15.4, 6.5, -8], [-15.4, 6.5, -8]);
      s.paint(CONCRETE, 'concrete').box(-15, 0, 8, 15, 1.1, 11, 'dn').box(-15, 0, -11, 15, 1.1, -8, 'ds');
      s.paint('#4b5a55', 'sheet');
      for (const x of [-9.5, 0, 9.5]) s.quad([x - 2.2, 1.1, 8.04], [x + 2.2, 1.1, 8.04], [x + 2.2, 4.9, 8.04], [x - 2.2, 4.9, 8.04]).quad([x + 2.2, 1.1, -8.04], [x - 2.2, 1.1, -8.04], [x - 2.2, 4.9, -8.04], [x + 2.2, 4.9, -8.04]);
    }
    g.paint('#6d4a34', 'wood');
    for (let x = -15; x <= 15; x += 5) for (const s of [1, -1]) g.beam([x, 4.2, s * 8], [x, 5.7, s * 10.6], 0.16, 0.16);
    for (const x of [-5, 5]) arches(g, x - 1, x + 1, 2.2, 8.05, 1.1, 1.8, 2);
    return twice(g, far, 700, 9000);
  },
  /** The engine shed: thirty metres deep along z, three roads in, a roof of three vents. */
  engineShed: (): Model => {
    const g = new Solid().grounded(4);
    g.paint(BRICK, 'brick').box(-14, 0, -24, 14, 8, 24, 'uds');
    g.paint('#241f1c', 'plain', { open: 0.35 }).quad([-14, 0, 23.6], [14, 0, 23.6], [14, 8, 23.6], [-14, 8, 23.6]);
    g.paint(BRICK, 'brick');
    for (const x of [-14, -4.9, 4.4, 13.5]) g.box(x, 0, 23.2, x + 0.6, 6.6, 24);
    g.box(-14, 6.6, 23.2, 14, 8.6, 24, 'd');
    for (const x of [-9.3, 0, 9.3]) {
      g.paint('#87847c', 'sheet').quad([x - 4.7, 8, 24], [x, 10.4, 24], [x, 10.4, -24], [x - 4.7, 8, -24]).quad([x, 10.4, 24], [x + 4.7, 8, 24], [x + 4.7, 8, -24], [x, 10.4, -24]);
      g.paint(BRICK, 'brick').tri([x - 4.7, 8.6, 24.01], [x + 4.7, 8.6, 24.01], [x, 10.7, 24.01]).tri([x + 4.7, 8, -24.01], [x - 4.7, 8, -24.01], [x, 10.4, -24.01]);
      g.paint('#6d6a64', 'sheet').box(x - 0.9, 10.2, -20, x + 0.9, 11.4, 20, 'd');
    }
    for (const x of [-13, 13]) for (let z = -20; z < 22; z += 6) g.within(x > 0 ? 14.03 : -14.03, 0, z, x > 0 ? -90 : 90, (k) => arches(k, -1, 1, 2.5, 0, 1.6, 2.4, 2));
    return still(g, 9000);
  },
  /** Railway quarters: two homes under one roof, an arcade before each and a yard behind. Sixteen by eighteen metres. */
  quarters: (): Model => {
    const g = new Solid().grounded(2.4);
    const far = new Solid().grounded(2.4);
    for (const s of [g, far]) {
      s.paint('#ffffff', 'plaster', { tint: 0.75 }).box(-8, 0, -3, 8, 6.4, 5, 'ud');
      s.paint('#9b5b40', 'terrace').quad([-8.6, 6.2, 5.7], [8.6, 6.2, 5.7], [8.6, 8.3, 1], [-8.6, 8.3, 1]).quad([8.6, 6.2, -3.7], [-8.6, 6.2, -3.7], [-8.6, 8.3, 1], [8.6, 8.3, 1]);
      s.paint(BRICK, 'brick').tri([8, 6.4, 5], [8, 6.4, -3], [8, 8.2, 1]).tri([-8, 6.4, -3], [-8, 6.4, 5], [-8, 8.2, 1]);
      s.box(-8, 0, -9, -7.8, 1.9, -3, 'd').box(7.8, 0, -9, 8, 1.9, -3, 'd').box(-7.8, 0, -9, 7.8, 1.9, -8.8, 'd').box(-0.12, 0, -8.8, 0.12, 1.9, -3, 'd');
    }
    arches(far, -7.4, 7.4, 0.3, 5.04, 1.5, 1.9, 2.4);
    g.paint(CREAM, 'plaster').box(-8, 0, 5, 8, 0.4, 7.4, 'dn').box(-8, 3.0, 5, 8, 3.25, 7.5, 'n');
    for (let x = -7.8; x < 8; x += 2.6) g.block(x, 0.4, 7.2, 0.3, 2.6, 0.3, 'du');
    arches(g, -7.6, 7.6, 0.5, 5.04, 1.05, 1.9, 2.55, '#3f6b66', 'wood');
    arches(g, -7.6, 7.6, 3.9, 5.04, 1.05, 1.2, 2.55, '#3f6b66', 'wood');
    g.within(0, 0, -3.04, 180, (k) => arches(k, -7.6, 7.6, 1.0, 0, 1, 1.3, 3.8, '#3f6b66', 'wood'));
    g.paint(BRICK, 'brick').block(-3.5, 7.4, 1, 0.9, 1.7, 0.9).block(3.5, 7.4, 1, 0.9, 1.7, 0.9);
    g.paint('#b8946f', 'brick').box(-7.8, 0, -8.8, -5.6, 2.3, -6.6).box(5.6, 0, -8.8, 7.8, 2.3, -6.6);
    return twice(g, far, 420, 9000);
  },
  /** Rails, sleepers and points stacked by the gangs. */
  railStack: (): Model => {
    const g = new Solid();
    g.paint('#6a4a38', 'plain');
    for (let i = 0; i < 9; i += 1) g.box(-6, 0.25 + (i % 3) * 0.16, -1.4 + Math.floor(i / 3) * 0.55, 6, 0.38 + (i % 3) * 0.16, -1.28 + Math.floor(i / 3) * 0.55, '');
    g.paint('#a79f92', 'concrete');
    for (let i = 0; i < 4; i += 1) for (let k = 0; k < 5; k += 1) g.box(-5 + k * 0.32, i * 0.28, 0.9, -4.75 + k * 0.32, i * 0.28 + 0.22, 3.5, '');
    for (const x of [-4, 0, 4]) g.box(x - 0.1, 0, -1.6, x + 0.1, 0.25, 0.2);
    return still(g, 900, { small: true });
  },
} as const;
export type RailName = keyof typeof RAIL;

function lamp(which: 'red' | 'green'): Model {
  const g = new Solid();
  g.paint('#d8d2c4', 'enamel').bar([0, 0, 0], [0, 5.4, 0], 0.09, 7).paint('#5a5a55', 'enamel').box(-0.45, 3.6, -0.5, 0.45, 3.66, 0.35, '');
  g.paint('#16181a', 'enamel').box(-0.34, 4.3, -0.1, 0.34, 6.3, 0.12, '');
  for (const [y, c, lit] of [[5.85, which === 'red' ? '#ff2a18' : '#3a0f0c', which === 'red'], [5.25, '#3a2c0c', false], [4.65, which === 'green' ? '#2effa0' : '#0e3020', which === 'green']] as const) {
    // The lit lamp says so by its place and its hood as well as by its colour.
    g.paint(c, lit ? 'lamp' : 'enamel').within(0, y, 0.14, 0, (s) => s.lathe(0, 0, 0, [[lit ? 0.24 : 0.15, 0], [0, 0.03]], 12), 90);
  }
  return still(g, 3000, { small: true });
}
