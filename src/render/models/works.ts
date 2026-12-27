// Faridabad: halls under sawtooth roofs, the yard with its steel, chimneys, and
// the blocks where those who work there live. Fronts face south as everywhere;
// the glass of a sawtooth roof faces north, where the light is even.
import { chance } from '../chance';
import type { Model } from '../scatter';
import { Solid } from '../solid';

const CONCRETE = '#b3aa9a';
const BRICK = '#a5674c';
const SHEET = '#8f8c84';
const RED = '#a3121a';
const CREAM = '#e6dcc2';
const STEEL = '#767b80';

const once = (g: Solid, until: number, more: Partial<Model> = {}): Model => ({ finish: 'solid', lods: [{ geometry: g.build(), until }], ...more });
const twice = (near: Solid, far: Solid, a: number, b: number, more: Partial<Model> = {}): Model => ({ finish: 'solid', shade: 1, lods: [{ geometry: near.build(), until: a }, { geometry: far.build(), until: b }], ...more });

/** The end wall of teeth, a tooth to every ten metres along z, seen from +x. */
function teeth(g: Solid, x: number, n: number, deep: number, eave: number, peak: number): void {
  for (const s of [1, -1]) g.within(x * s, 0, 0, s === 1 ? -90 : 90, (k) => {
    for (let i = 0; i < n; i += 1) {
      // In this frame +x runs north for the east wall and south for the west one.
      const a = -deep / 2 + i * 10;
      if (s === 1) k.tri([a, eave, 0], [a + 10, eave, 0], [a + 10, peak, 0]);
      else k.tri([a, eave, 0], [a + 10, eave, 0], [a, peak, 0]);
    }
  });
}

export const WORKS = {
  /** A hall of four teeth: twenty-four metres of front, forty deep. Halls stand side by side to make a works. */
  sawHall: (): Model => {
    const g = new Solid().grounded(3);
    const far = new Solid().grounded(3);
    for (const s of [g, far]) {
      s.paint(BRICK, 'brick').box(-12, 0, -20, 12, 7, 20, 'ud');
      teeth(s, 12, 4, 40, 7, 11.2);
      for (let i = 0; i < 4; i += 1) {
        const z = 20 - i * 10;
        s.paint(SHEET, 'sheet').quad([-12.3, 7, z + 0.2], [12.3, 7, z + 0.2], [12.3, 11.3, z - 9.9], [-12.3, 11.3, z - 9.9]);
        s.paint('#aebfc0', 'panes').quad([12, 7.5, z - 10], [-12, 7.5, z - 10], [-12, 11.2, z - 10], [12, 11.2, z - 10]);
        s.paint(CONCRETE, 'concrete').box(-12.2, 6.8, z - 10.4, 12.2, 7.5, z - 9.8, '');
      }
      s.paint('#7d9193', 'panes').quad([-9.5, 3, 20.03], [-3, 3, 20.03], [-3, 6, 20.03], [-9.5, 6, 20.03]).quad([3, 3, 20.03], [9.5, 3, 20.03], [9.5, 6, 20.03], [3, 6, 20.03]);
      s.paint('#3f6b66', 'sheet').quad([-2, 0, 20.04], [2, 0, 20.04], [2, 4.6, 20.04], [-2, 4.6, 20.04]);
      for (const x of [12.03, -12.03]) s.within(x, 0, 0, x > 0 ? -90 : 90, (k) => { k.paint('#7d9193', 'panes'); for (let i = 0; i < 6; i += 1) k.quad([-18 + i * 6.2, 2.6, 0], [-14 + i * 6.2, 2.6, 0], [-14 + i * 6.2, 5.6, 0], [-18 + i * 6.2, 5.6, 0]); });
    }
    g.paint(CONCRETE, 'concrete');
    for (const x of [-12, -4, 4, 12]) for (const z of [20, -20]) g.block(x, 0, z, 0.6, 7, 0.7, 'ud');
    for (const x of [-6.2, 6.2]) g.box(x - 3.5, 2.75, 20, x + 3.5, 2.95, 20.35, 'n');
    g.box(-2.6, 4.7, 20, 2.6, 4.9, 22, 'n');
    g.paint('#5a5a55', 'enamel');
    for (const x of [-7, 0, 7]) g.post(x, 9, 5, 0.45, 2.6, 8).lathe(x, 11.6, 5, [[0.75, 0], [0, 0.5]], 8);
    return twice(g, far, 900, 14000);
  },
  /** The high hall where kits are put together: glass from wall to wall, a red band along the top. */
  hall: (): Model => {
    const g = new Solid().grounded(3);
    const far = new Solid().grounded(3);
    for (const s of [g, far]) {
      s.paint(CREAM, 'plaster').box(-30, 0, -14, 30, 3, 14, 'ud');
      s.paint('#8fa3a4', 'panes').box(-29.8, 3, -13.8, 29.8, 10.6, 13.8, 'ud');
      s.paint(CREAM, 'plaster').box(-30, 10.6, -14, 30, 11.6, 14, '');
      s.paint(RED, 'enamel').box(-30.1, 11.6, -14.1, 30.1, 13.1, 14.1, 'ud');
      s.paint('#8b867c', 'terrace').quad([-30, 13.1, 14], [30, 13.1, 14], [30, 13.1, -14], [-30, 13.1, -14]);
      s.paint('#9fb1b2', 'panes').box(-26, 13.1, -4, 26, 15.6, 4, 'd');
      s.paint('#3f6b66', 'sheet').quad([-5, 0, 14.05], [5, 0, 14.05], [5, 7.4, 14.05], [-5, 7.4, 14.05]);
    }
    g.paint(CONCRETE, 'concrete');
    for (let x = -30; x <= 30; x += 6) for (const z of [14, -14]) g.block(x, 0, z, 0.7, 13, 0.9, 'ud');
    return twice(g, far, 900, 14000);
  },
  /** The office: a slab of four floors on posts, long windows, stairs in a tower of glass. */
  office: (): Model => {
    const g = new Solid().grounded(2);
    const far = new Solid().grounded(2);
    for (const s of [g, far]) {
      s.paint('#2b3233', 'panes', { open: 0.6 }).box(-19, 0, -5, 19, 3.4, 5, 'ud');
      for (let f = 0; f < 3; f += 1) {
        const y = 3.4 + f * 3.4;
        s.paint(CREAM, 'plaster').box(-20, y, -6.5, 20, y + 1.4, 6.5, f === 0 ? '' : 'd');
        s.paint('#45565a', 'panes').box(-19.8, y + 1.4, -6.3, 19.8, y + 3.4, 6.3, 'ud');
      }
      s.paint(CREAM, 'plaster').box(-20.4, 13.6, -6.9, 20.4, 14.2, 6.9, '');
      s.paint('#8fa3a4', 'panes').box(12, 0, 6.5, 16.5, 16, 9, 'd');
      s.paint(CONCRETE, 'concrete').box(11.7, 16, 6.2, 16.8, 16.4, 9.3, '');
    }
    g.paint(CONCRETE, 'concrete');
    for (let x = -18; x <= 18; x += 6) for (const z of [-6, 6]) g.post(x, 0, z, 0.3, 3.4, 8);
    g.paint(RED, 'enamel').box(-6, 14.2, 6, 6, 14.35, 6.1, '');
    return twice(g, far, 700, 14000);
  },
  /** A brick stack forty-six metres high, banded with iron. */
  chimney: (): Model => {
    const g = new Solid().grounded(5);
    g.paint(BRICK, 'brick').lathe(0, 0, 0, [[3.4, 0], [3.4, 5], [2.9, 5.4], [1.7, 42], [2.1, 43], [2.1, 45], [1.7, 46], [1.3, 46], [1.2, 44]], 18);
    g.paint('#3a3633', 'enamel');
    for (const y of [12, 20, 28, 36]) g.lathe(0, y, 0, [[2.95 - ((y - 5.4) / 36.6) * 1.2, 0], [2.95 - ((y - 5.4) / 36.6) * 1.2, 0.22]], 18);
    g.paint(CREAM, 'plaster').lathe(0, 38.4, 0, [[1.86, 0], [1.8, 1.9]], 18);
    return once(g, 14000);
  },
  /** The travelling crane over the steel yard: thirty metres of span along z. */
  gantry: (): Model => {
    const g = new Solid();
    g.paint('#d8a92e', 'enamel');
    for (const x of [-1.6, 1.6]) {
      g.beam([x, 10.6, -17], [x, 10.6, 17], 0.5, 1.2);
      for (const z of [-15, 15]) g.beam([x * 1.9, 0.8, z], [x, 10, z], 0.4, 0.5);
      for (let z = -16; z < 16; z += 2) g.beam([x, 11.2, z], [x, 12.2, z + 1], 0.1, 0.1).beam([x, 12.2, z + 1], [x, 11.2, z + 2], 0.1, 0.1);
      g.beam([x, 12.2, -16], [x, 12.2, 16], 0.14, 0.14);
    }
    for (const z of [-15, 15]) g.beam([-3.6, 0.8, z], [3.6, 0.8, z], 0.5, 0.6);
    g.paint('#3a3633', 'enamel').box(-1.8, 11.3, 2, 1.8, 12.6, 5, '').bar([0, 11.3, 3.5], [0, 4.6, 3.5], 0.05, 4).block(0, 4.0, 3.5, 0.5, 0.7, 0.5, '');
    g.paint(CREAM, 'enamel').box(-2.9, 7.6, 11.5, -0.7, 9.9, 14, '');
    g.paint('#27343a', 'enamel').box(-2.95, 8.4, 11.45, -0.65, 9.5, 14.05, 'ud');
    return once(g, 9000);
  },
  /** Rolled steel sorted by its shape: beams, plates, coils and bars. */
  beams: (): Model => steel('beams'),
  plates: (): Model => steel('plates'),
  coils: (): Model => steel('coils'),
  bars: (): Model => steel('bars'),
  /** A bay of the steel yard: thirty-six metres by twenty, four ranks of what has been rolled, with lanes between. */
  steelBayA: (): Model => bay(['beams', 'bars', 'beams', 'plates'], 5),
  steelBayB: (): Model => bay(['coils', 'coils', 'plates', 'bars'], 9),
  /** A roof on posts over work in the open: forty-eight metres by twenty-six. */
  openShed: (): Model => {
    const g = new Solid();
    const far = new Solid();
    for (const [s, n] of [[g, 6], [far, 2]] as const) {
      s.paint('#8b8f8c', 'sheet').quad([-24.6, 8.4, 13.8], [24.6, 8.4, 13.8], [24.6, 11.6, 0], [-24.6, 11.6, 0]).quad([24.6, 8.4, -13.8], [-24.6, 8.4, -13.8], [-24.6, 11.6, 0], [24.6, 11.6, 0]);
      s.paint('#5e5d59', 'sheet', { open: 0.45 }).quad([24.6, 8.3, 13.8], [-24.6, 8.3, 13.8], [-24.6, 11.5, 0], [24.6, 11.5, 0]).quad([-24.6, 8.3, -13.8], [24.6, 8.3, -13.8], [24.6, 11.5, 0], [-24.6, 11.5, 0]);
      s.paint('#aebfc0', 'panes').box(-20, 11.3, -1.4, 20, 12.8, 1.4, 'd');
      s.paint('#6a6f70', 'enamel');
      for (let i = 0; i <= n; i += 1) for (const z of [-13, 13]) s.block(-24 + (48 * i) / n, 0, z, 0.45, 8.4, 0.45, 'ud');
    }
    for (let i = 0; i <= 6; i += 1) { const x = -24 + i * 8; g.beam([x, 8.2, -13], [x, 8.2, 13], 0.14, 0.24).beam([x, 8.2, -7], [x, 10, -7], 0.1, 0.1).beam([x, 8.2, 7], [x, 10, 7], 0.1, 0.1).beam([x, 8.2, 0], [x, 11.4, 0], 0.1, 0.1); }
    g.paint('#d8a92e', 'enamel').box(-1, 7.4, -12.8, 1, 8.1, 12.8, '');
    return twice(g, far, 420, 9000);
  },
  /** A kit half put together, on its bed of steel, with scaffolding round it. */
  kitOnBed: (): Model => {
    const g = new Solid();
    g.paint('#5b6166', 'enamel').box(-5.5, 0, -1.8, 5.5, 0.5, 1.8);
    g.paint(RED, 'enamel').box(-4.8, 0.5, -1.25, -0.6, 2.6, 1.25).paint(STEEL, 'enamel').box(0.2, 0.5, -1, 4.9, 1.8, 1);
    g.paint('#8d9196', 'enamel').within(2.4, 1.9, 0, 90, (s) => s.lathe(0, -1, 0, [[0, 0], [0.95, 0], [0.95, 2], [0, 2]], 14), 0, 90);
    g.paint('#6b5138', 'wood');
    for (const x of [-5, -2.5, 0, 2.5, 5]) for (const z of [-2.3, 2.3]) g.bar([x, 0, z], [x, 3.8, z], 0.05, 4);
    for (const z of [-2.3, 2.3]) g.beam([-5.2, 2.5, z], [5.2, 2.5, z], 0.6, 0.06);
    return once(g, 1600);
  },
  /** A block of homes, four floors with a gallery on the sunny side: thirty-six metres by eleven. */
  flats: (): Model => {
    const g = new Solid().grounded(2);
    const far = new Solid().grounded(2);
    const rnd = chance(12);
    for (const s of [g, far]) {
      s.paint('#ffffff', 'windows', { tint: 1 }).box(-18, 0, -5.5, 18, 12.8, 4, 'uds');
      s.paint('#ffffff', 'windows', { tint: 1, open: 0.7 }).quad([-18, 0, 4], [18, 0, 4], [18, 12.8, 4], [-18, 12.8, 4], -18, 0);
      s.paint('#b9a68b', 'terrace').quad([-18, 12.8, 5.5], [18, 12.8, 5.5], [18, 12.8, -5.5], [-18, 12.8, -5.5]);
      s.paint(CONCRETE, 'concrete');
      for (let f = 0; f <= 4; f += 1) s.box(-18.1, f * 3.2 - 0.16, 4, 18.1, f * 3.2 + (f === 4 ? 0.6 : 0.95), 5.5, f === 0 ? 'nd' : 'n');
      s.paint('#ffffff', 'plaster', { tint: 0.8 }).box(-2, 0, 4, 2, 15.4, 6.2, 'nd');
    }
    g.paint(CONCRETE, 'concrete');
    for (let x = -18; x <= 18.1; x += 4) if (Math.abs(x) > 2.2) g.block(x, 0, 5.4, 0.3, 12.8, 0.3, 'ud');
    for (let f = 0; f < 4; f += 1) for (let x = -17; x < 17; x += 1.3) {
      if (Math.abs(x) < 2.6 || rnd.odds(0.62)) continue;
      g.paint(rnd.of(['#e4ded0', '#a3121a', '#c88a3a', '#5d7f95', '#d9c9b0', '#7d8f58']), 'plain', { sway: 0.08 }).quad([x, f * 3.2 + 0.25, 5.56], [x + 1, f * 3.2 + 0.25, 5.56], [x + 1, f * 3.2 + 1.35, 5.56], [x, f * 3.2 + 1.35, 5.56]);
    }
    g.paint('#1d1f20', 'enamel');
    for (const x of [-13, -8, 7, 13]) g.post(x, 12.8, -2, 0.7, 1.5, 9);
    return twice(g, far, 420, 14000);
  },
  /** A lorry with a load of sacks, and one with steel. */
  lorrySacks: (): Model => lorry('sacks'),
  lorrySteel: (): Model => lorry('steel'),
  /** The town's bus, red with a cream band. */
  bus: (): Model => {
    const g = new Solid();
    const far = new Solid();
    for (const s of [g, far]) {
      s.paint(RED, 'enamel').box(-1.25, 0.45, -5.4, 1.25, 1.55, 5.4, '').box(-1.25, 2.45, -5.4, 1.25, 3.05, 5.4, 'd');
      s.paint('#27343a', 'enamel').box(-1.22, 1.55, -5.37, 1.22, 2.45, 5.37, 'ud');
      s.paint(CREAM, 'enamel').box(-1.27, 1.35, -5.42, 1.27, 1.55, 5.42, 'ud');
    }
    g.paint(RED, 'enamel');
    for (const x of [-1.24, 1.24]) for (let z = -5.2; z < 5.4; z += 1.5) g.block(x, 1.55, z, 0.06, 0.9, 0.14, 'ud');
    tyres(g, [-3.4, 3.6]);
    return { finish: 'solid', small: true, shade: 1, lods: [{ geometry: g.build(), until: 260 }, { geometry: far.build(), until: 2200 }] };
  },
} as const;
export type WorksName = keyof typeof WORKS;

function tyres(g: Solid, at: readonly number[]): void {
  for (const z of at) for (const x of [-1.0, 1.0]) g.within(x, 0.48, z, 0, (w) => w.paint('#1d1b19', 'plain').lathe(0, -0.15, 0, [[0, 0], [0.48, 0], [0.48, 0.3], [0, 0.3]], 10), 0, 90);
}
function lorry(load: 'sacks' | 'steel'): Model {
  const g = new Solid();
  const far = new Solid();
  tyres(g, [-3.0, -1.9, 2.5]);
  for (const s of [g, far]) {
    s.paint('#33302c', 'enamel').box(-0.6, 0.6, -4, 0.6, 0.95, 3.4, '');
    s.paint('#ffffff', 'enamel', { tint: 1 }).box(-1.2, 0.8, 2.1, 1.2, 2.7, 3.9, '');
    s.paint('#27343a', 'enamel').quad([-1.05, 1.7, 3.93], [1.05, 1.7, 3.93], [1.05, 2.5, 3.93], [-1.05, 2.5, 3.93]);
    s.paint('#6b4a30', 'wood').box(-1.22, 0.95, -4.2, 1.22, 1.75, 1.8, '');
    if (load === 'sacks') s.paint('#bd9a62', 'sackwall').box(-1.1, 1.75, -4, 1.1, 2.9, 1.6);
    else s.paint(STEEL, 'enamel').box(-0.95, 1.75, -4.8, 0.95, 2.2, 1.6);
  }
  return { finish: 'solid', small: true, shade: 1, lods: [{ geometry: g.build(), until: 230 }, { geometry: far.build(), until: 2000 }] };
}
function bay(rows: readonly ('beams' | 'plates' | 'coils' | 'bars')[], seed: number): Model {
  const g = new Solid();
  const far = new Solid();
  const rnd = chance(seed);
  rows.forEach((kind, r) => {
    const z = -7.5 + r * 5;
    for (let k = 0; k < 3; k += 1) {
      if (rnd.odds(0.08)) continue;
      const x = -12 + k * 12;
      const tall = 0.7 + rnd.next() * 1.5;
      const [w, d] = [kind === 'plates' ? 4 : 5.6, 1.7];
      const hue = rnd.of(['#7a4a3a', '#6f7479', '#83523f', '#5f666c']);
      far.paint(hue, 'enamel').box(x - w, 0, z - d, x + w, tall, z + d);
      if (kind === 'coils') for (let c = 0; c < 5; c += 1) g.within(x - 4.4 + c * 2.2, 0.95, z, 0, (q) => q.paint(c % 2 ? '#8a8f94' : '#6f7479', 'enamel').lathe(0, -1.1, 0, [[0.4, 0], [0.95, 0], [0.95, 2.2], [0.4, 2.2]], 12), 0, 90);
      else if (kind === 'plates') for (let q = 0; q < tall / 0.16; q += 1) g.paint(q % 4 === 0 ? '#7a4a3a' : hue, 'enamel').box(x - w + rnd.span(0, 0.2), 0.12 + q * 0.16, z - d, x + w - rnd.span(0, 0.2), 0.2 + q * 0.16, z + d, '');
      else for (let q = 0; q < tall / 0.36; q += 1) for (let c = 0; c < 6; c += 1) g.paint(c % 5 === 0 ? '#5f666c' : hue, 'enamel').box(x - w + rnd.span(0, 0.3), 0.12 + q * 0.36, z - d + c * 0.58, x + w - rnd.span(0, 0.3), 0.4 + q * 0.36, z - d + 0.44 + c * 0.58, 'd');
    }
  });
  return { finish: 'solid', shade: 1, lods: [{ geometry: g.build(), until: 260 }, { geometry: far.build(), until: 7000 }] };
}
function steel(kind: 'beams' | 'plates' | 'coils' | 'bars'): Model {
  const g = new Solid();
  const far = new Solid();
  g.paint('#6b5138', 'wood');
  for (const x of [-4, 0, 4]) g.box(x - 0.12, 0, -1.8, x + 0.12, 0.2, 1.8);
  if (kind === 'beams') {
    for (let r = 0; r < 4; r += 1) for (let k = 0; k < 5; k += 1) {
      const z = -1.5 + k * 0.75;
      const y = 0.2 + r * 0.42;
      g.paint(r % 2 === 0 ? '#7a4a3a' : STEEL, 'enamel').box(-6, y, z - 0.26, 6, y + 0.04, z + 0.26, 'd').box(-6, y + 0.04, z - 0.025, 6, y + 0.36, z + 0.025, 'ud').box(-6, y + 0.36, z - 0.26, 6, y + 0.4, z + 0.26, '');
    }
    far.paint('#775a50', 'enamel').box(-6, 0, -1.8, 6, 1.85, 1.8);
  } else if (kind === 'plates') {
    for (let r = 0; r < 9; r += 1) g.paint(r % 3 === 0 ? '#7a4a3a' : '#686d72', 'enamel').box(-4 + (r % 2) * 0.15, 0.2 + r * 0.09, -1.6, 4 - (r % 3) * 0.1, 0.27 + r * 0.09, 1.6, '');
    far.paint('#6d6a6a', 'enamel').box(-4, 0, -1.6, 4, 1.0, 1.6);
  } else if (kind === 'coils') {
    for (let k = 0; k < 5; k += 1) for (const s of [g, far]) s.within(-4 + k * 2, 0.95, 0, 0, (w) => { w.paint(k % 2 === 0 ? STEEL : '#8a8f94', 'enamel').lathe(0, -0.8, 0, [[0.4, 0], [0.92, 0], [0.92, 1.6], [0.4, 1.6]], s === g ? 18 : 8); }, 0, 90);
  } else {
    for (let r = 0; r < 3; r += 1) for (let k = 0; k < 6 - r; k += 1) g.paint('#7d4a36', 'enamel').bar([-6, 0.42 + r * 0.38, -1.2 + r * 0.22 + k * 0.45], [6, 0.42 + r * 0.38, -1.2 + r * 0.22 + k * 0.45], 0.2, 6);
    far.paint('#7d4a36', 'enamel').box(-6, 0, -1.3, 6, 1.3, 1.3);
  }
  return { finish: 'solid', small: true, shade: 1, lods: [{ geometry: g.build(), until: 380 }, { geometry: far.build(), until: 6000 }] };
}
