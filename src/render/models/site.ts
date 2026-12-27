// What stands about where something is being built.
import type { Model } from '../scatter';
import { Solid } from '../solid';

const RED = '#a3121a';
const CREAM = '#e6dcc2';
const IRON = '#3a3633';
const once = (g: Solid, until: number, more: Partial<Model> = {}): Model => ({ finish: 'solid', lods: [{ geometry: g.build(), until }], ...more });

export const SITES = {
  /** A tower crane of forty-two metres, its arm along +x. */
  crane: (): Model => {
    const make = (light: boolean): Solid => {
      const g = new Solid();
      g.paint('#b3aa9a', 'concrete').block(0, 0, 0, 6, 1.2, 6).paint('#d8a92e', 'enamel');
      for (const [x, z] of [[-0.9, -0.9], [0.9, -0.9], [0.9, 0.9], [-0.9, 0.9]] as const) g.beam([x, 1.2, z], [x, 38, z], 0.24, 0.24);
      if (light) g.box(-0.5, 1.2, -0.5, 0.5, 38, 0.5, 'ud');
      else for (let y = 1.2; y < 37; y += 2.3) for (const s of [1, -1]) { const k = Math.round(y / 2.3) % 2 === 0 ? 1 : -1; g.beam([-0.9 * k, y, 0.9 * s], [0.9 * k, y + 2.3, 0.9 * s], 0.1, 0.1).beam([0.9 * s, y, -0.9 * k], [0.9 * s, y + 2.3, 0.9 * k], 0.1, 0.1); }
      for (const z of [-0.8, 0.8]) g.beam([-13, 38.3, z], [44, 38.3, z], 0.26, 0.26);
      g.beam([-13, 39.9, 0], [44, 39.6, 0], 0.22, 0.22).beam([0, 38, 0], [0, 45, 0], 0.5, 0.5);
      if (!light) for (let x = -12; x < 43; x += 2.4) for (const z of [-0.8, 0.8]) g.beam([x, 38.3, z], [x + 1.2, 39.8, 0], 0.09, 0.09).beam([x + 1.2, 39.8, 0], [x + 2.4, 38.3, z], 0.09, 0.09);
      g.paint(IRON, 'enamel').bar([0, 45, 0], [30, 39.8, 0], 0.07, 4).bar([0, 45, 0], [-12, 39.9, 0], 0.07, 4).bar([24, 38, 0], [24, 14, 0], 0.05, 4).block(24, 13, 0, 0.6, 1, 0.6, '');
      g.paint('#8f8a80', 'concrete').box(-13, 35.6, -1.2, -9.5, 38.2, 1.2, '').paint(CREAM, 'enamel').box(0.9, 35.4, -1, 3.2, 37.9, 1, '').paint('#243235', 'enamel').box(3.2, 36.1, -0.9, 3.25, 37.6, 0.9, 'wudns');
      return g;
    };
    return { finish: 'solid', shade: 1, lods: [{ geometry: make(false).build(), until: 600 }, { geometry: make(true).build(), until: 9000 }] };
  },
  /** One cell staked out: pegs with white heads, a line between them. */
  pegs: (): Model => {
    const g = new Solid();
    for (let k = -48; k <= 48; k += 12) for (const [x, z] of [[k, -48], [k, 48], [-48, k], [48, k]] as const) g.paint('#8a6a45', 'wood').block(x, 0, z, 0.22, 1.5, 0.22).paint('#efe8d8', 'plaster').block(x, 1.5, z, 0.3, 0.5, 0.3);
    g.paint('#efe8d8', 'plaster');
    for (const s of [-48, 48]) g.box(-48, 1.2, s - 0.06, 48, 1.32, s + 0.06, '').box(s - 0.06, 1.2, -48, s + 0.06, 1.32, 48, '');
    for (const s of [-48, 48]) g.box(-48, 0.07, s - 0.5, 48, 0.09, s + 0.5, 'd').box(s - 0.5, 0.07, -48, s + 0.5, 0.09, 48, 'd');
    return once(g, 4000, { shade: null });
  },
  /** A trestle in red and white across the way in: nobody works here now. */
  barrier: (): Model => {
    const g = new Solid();
    for (let i = 0; i < 8; i += 1) g.paint(i % 2 ? CREAM : RED, 'enamel').box(-4 + i, 1.0, -0.06, -3 + i, 1.5, 0.06, '');
    g.paint('#8a6a45', 'wood');
    for (const x of [-3.4, 3.4]) g.bar([x, 0, -0.6], [x, 1.5, 0], 0.06, 4).bar([x, 0, 0.6], [x, 1.5, 0], 0.06, 4);
    return once(g, 1400, { small: true });
  },
  /** Boards nailed crosswise over a door, seven metres wide: the house is shut. */
  shut: (): Model => {
    const g = new Solid();
    g.paint('#8a6a45', 'wood').beam([-3.4, 0.4, 0], [3.4, 4.8, 0], 0.12, 0.7).beam([-3.4, 4.8, 0.1], [3.4, 0.4, 0.1], 0.12, 0.7).paint(RED, 'enamel').box(-1.7, 2.0, 0.12, 1.7, 3.2, 0.2, '').paint(CREAM, 'enamel').box(-1.3, 2.5, 0.2, 1.3, 2.7, 0.23, '');
    return once(g, 1800, { small: true });
  },
  /** Brick, block and bags of cement, as a lorry sets them down. */
  masonry: (): Model => {
    const g = new Solid();
    g.paint('#a5674c', 'brick').block(-2.6, 0, 0, 3, 1.7, 2.4).block(-2.4, 1.7, 0.1, 2.2, 0.6, 1.8).paint('#a59c8c', 'concrete').block(1, 0, -0.3, 2.6, 1.4, 2).block(1.2, 1.4, -0.3, 1.6, 0.5, 1.4);
    g.paint('#b9a98a', 'jute').block(3.8, 0, 0.2, 1.9, 1.1, 2.4).block(3.8, 1.1, 0.2, 1.4, 0.4, 1.8).paint('#b79a72', 'soil').lathe(0.6, 0, 3.4, [[2, 0], [0.9, 0.8], [0, 1.1]], 9);
    return once(g, 2400, { small: true });
  },
} as const;
export type SiteName = keyof typeof SITES;
