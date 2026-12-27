// The grain market: stacks under covers, wheat heaped on brick, sacks in rows,
// and the hall. Punjab built its capital in bare concrete in the 1950s; the
// market here is of that family: thin vaults on slender legs, sun breakers,
// brick between, and one wall of mosaic.
import { chance } from '../chance';
import type { Model } from '../scatter';
import { Solid, type P3 } from '../solid';
import { sack } from './people';

const CONCRETE = '#b3aa9a';
const JUTE = '#b89a6e';

/** Half the footprint and the height of a stack: near a hundred and fifty tonnes of wheat. */
const HX = 4.7;
const HZ = 3.2;
const HY = 3.9;

/** A cover drawn over a stack, from `from` to 1 of its length. */
function cover(g: Solid, colour: string, from: number, hem: number): void {
  const at = (u: number, v: number): P3 => {
    const a = u * Math.PI * 2;
    const c = Math.cos(a);
    const s = Math.sin(a);
    const k = (Math.abs(c) ** 7 + Math.abs(s) ** 7) ** (-1 / 7);
    const wall = Math.min(1, v / 0.55);
    const over = Math.max(0, (v - 0.55) / 0.45);
    const fold = Math.sin(a * 21) * 0.05 + Math.sin(a * 34 + 1) * 0.05;
    const out = (1.035 + fold * (1 - wall) * 1.1 - over ** 1.4) * (1 - 0.02 * wall);
    const x = c * k * out * HX;
    return [from <= 0 ? x : Math.max(x, -HX + from * HX * 2), hem + (HY - hem) * wall ** 0.92 + 0.75 * Math.sqrt(over) + fold * 0.3 * over, s * -k * out * HZ];
  };
  g.paint(colour, 'tarp').sheet(44, 7, at, 27, 9, (_, v) => 0.62 + 0.38 * Math.min(1, v * 2));
  // Ropes over the cover, weighted with stones.
  g.paint('#cdbb94', 'jute');
  for (const x of [-3.1, -1, 1.1, 3.2]) {
    if (from > 0 && x < -HX + from * HX * 2) continue;
    const p: P3[] = [[x, hem - 0.1, HZ + 0.22], [x, HY - 0.05, HZ + 0.08], [x, HY + 0.52, HZ * 0.5], [x, HY + 0.79, 0], [x, HY + 0.52, -HZ * 0.5], [x, HY - 0.05, -HZ - 0.08], [x, hem - 0.1, -HZ - 0.22]];
    for (let i = 1; i < p.length; i += 1) g.beam(p[i - 1] as P3, p[i] as P3, 0.06, 0.05);
  }
}

/** A stack of sacks, with real sacks along its top edge so that its outline is one of sacks. */
function stack(g: Solid, height: number, seed: number, loose: boolean): void {
  const rnd = chance(seed);
  g.paint(JUTE, 'sackwall').box(-HX + 0.1, 0, -HZ + 0.1, HX - 0.1, height, HZ - 0.1, 'd');
  if (!loose) return;
  g.paint(JUTE, 'jute');
  for (let x = -HX + 0.5; x < HX - 0.2; x += 0.95) for (const z of [-HZ + 0.32, HZ - 0.32]) g.within(x + rnd.span(-0.05, 0.05), height - 0.06, z, rnd.span(-8, 8), (s) => sack(s, 0, 0, 0, false));
  for (let z = -HZ + 0.9; z < HZ - 0.6; z += 0.6) for (const x of [-HX + 0.45, HX - 0.45]) g.within(x, height - 0.06, z, rnd.span(-8, 8), (s) => sack(s, 0, 0, 0, false));
  for (let i = 0; i < 12; i += 1) g.within(rnd.span(-3.6, 3.6), height + 0.02, rnd.span(-2.2, 2.2), rnd.span(0, 180), (s) => sack(s, 0, 0, 0, false));
}

const plainFar = (colour: string, surface: 'tarp' | 'sackwall', h: number) => {
  const g = new Solid();
  g.paint(colour, surface).box(-HX, 0, -HZ, HX, h - 0.35, HZ, 'du');
  g.sheet(4, 4, (u, v) => [(u - 0.5) * 2 * HX, h - 0.35 + 0.8 * (Math.sin(u * Math.PI) * Math.sin(v * Math.PI)) ** 0.4, (0.5 - v) * 2 * HZ], 9, 6);
  return g.build();
};
const stackModel = (near: Solid, colour: string, surface: 'tarp' | 'sackwall', h: number): Model => ({ finish: 'solid', shade: 1, lods: [{ geometry: near.build(), until: 330 }, { geometry: plainFar(colour, surface, h), until: 9000 }] });

function stool(g: Solid, x: number, z: number): void {
  g.paint('#6b4a30', 'wood').block(x, 0.4, z, 0.5, 0.05, 0.4, '');
  for (const [a, b] of [[-0.2, -0.15], [0.2, -0.15], [-0.2, 0.15], [0.2, 0.15]] as const) g.block(x + a, 0, z + b, 0.05, 0.4, 0.05);
}

/** The parts of the market by name. */
export const MANDI = {
  stackBlack: (): Model => { const g = new Solid(); stack(g, HY - 0.1, 1, false); cover(g, '#3b4246', 0, 0.45); return stackModel(g, '#43494c', 'tarp', HY + 0.3); },
  stackBlue: (): Model => { const g = new Solid(); stack(g, HY - 0.1, 2, false); cover(g, '#3a6486', 0, 0.55); return stackModel(g, '#3f688a', 'tarp', HY + 0.3); },
  stackOpen: (): Model => { const g = new Solid(); stack(g, HY, 3, true); return stackModel(g, JUTE, 'sackwall', HY); },
  stackHalf: (): Model => { const g = new Solid(); stack(g, HY - 0.1, 4, true); cover(g, '#3a6486', 0.48, 0.6); return stackModel(g, '#5d6a74', 'tarp', HY + 0.2); },
  /** One being built, in steps the loaders climb. */
  stackBegun: (): Model => {
    const g = new Solid();
    const rnd = chance(9);
    g.paint(JUTE, 'sackwall').box(-HX, 0, -HZ, HX, 0.78, HZ, 'd').box(-HX, 0.78, -HZ, 1.9, 1.56, HZ, 'd').box(-HX, 1.56, -HZ, -0.9, 2.34, HZ, 'd').box(-HX, 2.34, -HZ, -3, 3.12, HZ, 'd');
    g.paint(JUTE, 'jute');
    for (const [x0, x1, y] of [[1.9, HX, 0.78], [-0.9, 1.9, 1.56], [-3, -0.9, 2.34], [-HX, -3, 3.12]] as const) {
      for (let i = 0; i < 9; i += 1) g.within(rnd.span(x0 + 0.4, x1 - 0.4), y - 0.03, rnd.span(-2.6, 2.6), rnd.span(-30, 30), (s) => sack(s, 0, 0, 0, false));
    }
    return { finish: 'solid', lods: [{ geometry: g.build(), until: 2200 }] };
  },
  /** Wheat as it was tipped, dressed by rakes to a long back. */
  heap: (): Model => {
    const shape = (nu: number, nv: number) => {
      const g = new Solid();
      g.paint('#cda366', 'grain').sheet(nu, nv, (u, v) => {
        const a = u * Math.PI * 2;
        const r = 1.14 * (1 - v);
        const wob = 1 + 0.06 * Math.sin(a * 3 + 1) + 0.035 * Math.sin(a * 7) + (r > 1 ? 0.05 * Math.sin(a * 11) : 0);
        // The last hand's breadth is grain that has run out over the bricks.
        const h = r > 0.96 ? 0.02 : 1.75 * (1 - (r / 0.96) ** 1.15) + 0.02 - 0.16 * Math.max(0, 1 - r * 6);
        return [Math.cos(a) * r * 5.4 * wob, h, -Math.sin(a) * r * 3.7 * wob];
      }, 26, 5);
      return g.build();
    };
    return { finish: 'solid', small: true, shade: 1, lods: [{ geometry: shape(26, 7), until: 260 }, { geometry: shape(10, 4), until: 6000 }] };
  },
  /** The sheet that is thrown over a heap when rain comes, held down with stones. */
  heapCover: (): Model => {
    const shape = (nu: number, nv: number) => {
      const g = new Solid();
      g.paint('#ffffff', 'tarp', { tint: 1 }).sheet(nu, nv, (u, v) => {
        const a = u * Math.PI * 2;
        const r = 1.16 * (1 - v);
        const fold = 0.035 * Math.sin(a * 9) + 0.03 * Math.sin(a * 17 + 2);
        const h = r > 1.05 ? 0.05 : 0.14 + 1.72 * (1 - (r / 1.05) ** 1.3);
        return [Math.cos(a) * r * 5.6 * (1 + fold), h + fold * r * 1.6, -Math.sin(a) * r * 3.9 * (1 + fold)];
      }, 26, 6);
      if (nu > 20) { g.paint('#8d8478', 'plain'); for (let i = 0; i < 9; i += 1) { const a = (i / 9) * Math.PI * 2 + 0.3; g.block(Math.cos(a) * 6.1, 0.04, Math.sin(a) * 4.25, 0.5, 0.26, 0.4, ''); } }
      return g.build();
    };
    return { finish: 'solid', small: true, shade: 1, lods: [{ geometry: shape(36, 7), until: 260 }, { geometry: shape(12, 4), until: 6000 }] };
  },
  /** Filled sacks standing open in a row, waiting for the needle. */
  sackRow: (): Model => {
    const near = new Solid();
    const far = new Solid();
    const rnd = chance(77);
    for (let i = 0; i < 14; i += 1) {
      const x = (i - 6.5) * 0.66;
      near.within(x, 0, rnd.span(-0.06, 0.06), rnd.span(-20, 20), (s) => {
        s.paint(JUTE, 'jute').lathe(0, 0, 0, [[0.2, 0], [0.3, 0.07], [0.33, 0.25], [0.32, 0.45], [0.26, 0.66], [0.275, 0.76]], 9);
        s.paint('#cda366', 'grain').lathe(0, 0.7, 0, [[0.27, 0], [0, 0.09]], 9);
      });
    }
    far.paint('#cfae7c', 'jute').box(-4.6, 0, -0.27, 4.6, 0.74, 0.27);
    // From some way off a sack is a round thing with a pale mouth, and no more.
    const middle = new Solid();
    for (let i = 0; i < 14; i += 1) {
      const x = (i - 6.5) * 0.66;
      middle.paint(JUTE, 'jute').lathe(x, 0, 0, [[0.27, 0], [0.33, 0.36], [0.27, 0.74]], 6).paint('#cda366', 'grain').lathe(x, 0.72, 0, [[0.27, 0], [0, 0.07]], 6);
    }
    return { finish: 'solid', small: true, shade: 2, lods: [{ geometry: near.build(), until: 115 }, { geometry: middle.build(), until: 420 }, { geometry: far.build(), until: 1800 }] };
  },
  /** Sewn sacks laid in a low wall, ready for the train. */
  sackPile: (): Model => {
    const near = new Solid();
    const rnd = chance(78);
    near.paint(JUTE, 'jute');
    for (let l = 0; l < 4; l += 1) for (let i = 0; i < 8 - l; i += 1) for (const z of [-0.42, 0.42]) near.within((i - (7 - l) / 2) * 0.62, l * 0.25, z, 90 + rnd.span(-7, 7), (s) => sack(s, 0, 0, 0, false));
    const far = new Solid();
    far.paint('#d2b384', 'jute').box(-2.5, 0, -0.85, 2.5, 0.5, 0.85).box(-1.9, 0.5, -0.8, 1.9, 1.0, 0.8);
    const middle = new Solid();
    middle.paint(JUTE, 'jute');
    for (let l = 0; l < 4; l += 1) for (let i = 0; i < 8 - l; i += 1) for (const z of [-0.42, 0.42]) middle.lathe((i - (7 - l) / 2) * 0.62, l * 0.25, z, [[0.36, 0.05], [0.33, 0.24], [0, 0.31]], 4);
    return { finish: 'solid', small: true, shade: 2, lods: [{ geometry: near.build(), until: 105 }, { geometry: middle.build(), until: 380 }, { geometry: far.build(), until: 2000 }] };
  },
  /** A cover spread on the bricks to dry, one corner turned back. */
  spreadCover: (): Model => {
    const g = new Solid();
    g.paint('#ffffff', 'tarp', { tint: 1 }).sheet(12, 8, (u, v) => {
      const fold = Math.max(0, u + v - 1.72) * 6;
      return [(u - 0.5) * 11 - fold, 0.03 + 0.05 * Math.abs(Math.sin(u * 19 + v * 5)) + (fold > 0 ? 0.16 : 0), (0.5 - v) * 7.5 + fold * 0.7];
    }, 11, 7.5);
    return { finish: 'solid', small: true, shade: null, lods: [{ geometry: g.build(), until: 2500 }] };
  },
  /** The beam scale on its three legs, with the clerk's table. */
  scale: (): Model => {
    const g = new Solid();
    g.paint('#6b4a30', 'wood');
    for (const a of [0, 2.1, 4.2]) g.bar([Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2], [0, 2.9, 0], 0.045, 5);
    g.paint('#4a4a46', 'enamel').beam([-0.9, 2.35, 0], [0.9, 2.35, 0], 0.06, 0.1).bar([-0.85, 2.3, 0], [-0.85, 0.5, 0], 0.012, 3).bar([0.85, 2.3, 0], [0.85, 0.5, 0], 0.012, 3);
    g.block(-0.85, 0.42, 0, 0.8, 0.06, 0.8, '').block(0.85, 0.42, 0, 0.8, 0.06, 0.8, '');
    g.paint(JUTE, 'jute').within(-0.85, 0.46, 0, 20, (s) => sack(s, 0, 0, 0, true));
    g.paint('#3b3b39', 'enamel').post(0.85, 0.48, 0, 0.17, 0.3, 8);
    stool(g, 2.4, 0.6);
    g.paint('#7d5f41', 'wood').block(2.4, 0.72, -0.3, 1.3, 0.05, 0.7, '').block(1.85, 0, -0.3, 0.06, 0.72, 0.6).block(2.95, 0, -0.3, 0.06, 0.72, 0.6);
    g.paint('#e4ded0', 'plain').block(2.3, 0.77, -0.3, 0.4, 0.03, 0.3, '');
    const far = new Solid();
    far.paint('#6b4a30', 'wood');
    for (const a of [0, 2.1, 4.2]) far.bar([Math.cos(a) * 1.2, 0, Math.sin(a) * 1.2], [0, 2.9, 0], 0.055, 3);
    far.paint('#7d5f41', 'wood').block(2.4, 0, -0.3, 1.3, 0.76, 0.7).paint(JUTE, 'jute').block(-0.85, 0.42, 0, 0.8, 0.3, 0.6);
    return { finish: 'solid', small: true, shade: 1, lods: [{ geometry: g.build(), until: 170 }, { geometry: far.build(), until: 700 }] };
  },
  /** One bay of the hall: a thin shell nine metres wide over twenty-eight, on four legs. */
  vault: (): Model => {
    const shell = (g: Solid, seg: number, legs: boolean): void => {
      const w = 9;
      const z = 14;
      const rise = (u: number): number => 7.2 + Math.sin(u * Math.PI) * 2.3;
      g.paint(CONCRETE, 'concrete').sheet(seg, 1, (u, v) => [(u - 0.5) * w, rise(u) + 0.14, z + 1.6 - v * (2 * z + 3.2)], 11, 31);
      g.paint('#c9c0ae', 'concrete', { open: 0.5 }).sheet(seg, 1, (u, v) => [(0.5 - u) * w, rise(1 - u), z + 1.6 - v * (2 * z + 3.2)], 11, 31);
      // The edge of the shell is limewashed; it draws a white wave along the yard.
      g.paint('#efe8d8', 'plaster');
      for (const s of [1, -1]) g.sheet(seg, 1, (u, v) => [(u - 0.5) * w * s, rise(u) - 0.12 + v * 0.42, s * (z + 1.62)], 11, 0.4);
      if (!legs) { for (const k of [1, -1]) g.paint(CONCRETE, 'concrete').block(w / 2, 0, k * 10.5, 0.7, 7.2, 1.4); return; }
      for (const k of [1, -1]) {
        // A leg splays as it comes down.
        for (const q of [1, -1]) g.paint(CONCRETE, 'concrete').beam([w / 2, 0, k * 10.5 + q * 1.5], [w / 2, 7.35, k * 10.5 + q * 0.2], 0.5, 0.42);
        g.block(w / 2, 0, k * 10.5, 0.9, 0.35, 4.2);
      }
      g.beam([w / 2, 7.2, -z], [w / 2, 7.2, z], 0.55, 0.5);
      g.paint('#3b3b39', 'enamel').bar([-w / 2, 7.3, 0], [w / 2, 7.3, 0], 0.035, 5);
      g.paint('#e9b765', 'enamel').lathe(0, 6.7, 6, [[0.05, 0.6], [0.32, 0.12], [0, 0.12]], 8).lathe(0, 6.7, -6, [[0.05, 0.6], [0.32, 0.12], [0, 0.12]], 8);
    };
    const a = new Solid().grounded(3);
    shell(a, 14, true);
    a.paint('#a8806a', 'paving').box(-4.5, 0, -14, 4.5, 0.45, 14, 'dew');
    const b = new Solid().grounded(3);
    shell(b, 6, false);
    b.paint('#a8806a', 'paving').box(-4.5, 0, -14, 4.5, 0.45, 14, 'dew');
    return { finish: 'solid', shade: 0, lods: [{ geometry: a.build(), until: 700 }, { geometry: b.build(), until: 9000 }] };
  },
  /** One bay of the offices: the weighing room below, the council's rooms above behind sun breakers. */
  office: (): Model => {
    const g = new Solid().grounded(3);
    const w = 5;
    const d = 11;
    g.paint('#9b6450', 'brick').box(-w / 2, 0, -d / 2, w / 2, 8.2, d / 2 - 2.4, 'sduew');
    g.paint('#2a2119', 'plain', { open: 0.4 }).quad([-w / 2, 0, d / 2 - 2.4], [w / 2, 0, d / 2 - 2.4], [w / 2, 3.7, d / 2 - 2.4], [-w / 2, 3.7, d / 2 - 2.4]);
    g.paint('#ffffff', 'enamel', { tint: 1 }).quad([-1.5, 0.2, d / 2 - 2.33], [0.3, 0.2, d / 2 - 2.33], [0.3, 2.9, d / 2 - 2.33], [-1.5, 2.9, d / 2 - 2.33]);
    g.paint('#d8cfbd', 'plaster').quad([0.7, 0.2, d / 2 - 2.33], [2.2, 0.2, d / 2 - 2.33], [2.2, 2.9, d / 2 - 2.33], [0.7, 2.9, d / 2 - 2.33]);
    g.paint(CONCRETE, 'concrete');
    g.box(-w / 2 - 0.25, 0, d / 2 - 0.75, -w / 2 + 0.25, 8.2, d / 2, 'du').box(-w / 2, 3.7, d / 2 - 2.4, w / 2, 4.05, d / 2 - 0.05, '');
    g.box(-w / 2, 7.9, -d / 2 - 0.3, w / 2, 8.35, d / 2 + 0.55, 'ew').box(-w / 2, 8.35, d / 2 + 0.3, w / 2, 9.1, d / 2 + 0.5, 'ewd').box(-w / 2, 0, d / 2 - 2.4, w / 2, 0.2, d / 2 + 0.6, 'dew');
    g.paint('#3a4a4a', 'enamel', { open: 0.5 }).quad([-w / 2, 4.9, d / 2 - 1.3], [w / 2, 4.9, d / 2 - 1.3], [w / 2, 7.9, d / 2 - 1.3], [-w / 2, 7.9, d / 2 - 1.3]);
    g.paint('#cfc5b2', 'concrete');
    for (let x = -w / 2 + 0.62; x < w / 2 - 0.1; x += 0.62) g.within(x, 4.05, d / 2 - 0.62, 28, (s) => s.box(-0.05, 0, -0.45, 0.05, 3.85, 0.45, 'du'));
    g.box(-w / 2, 5.85, d / 2 - 1.05, w / 2, 5.97, d / 2 - 0.1, 'ew');
    return { finish: 'solid', lods: [{ geometry: g.build(), until: 9000 }] };
  },
  /** A tall lamp over the yard. */
  mast: (): Model => {
    const g = new Solid();
    g.paint('#8d8f8c', 'enamel').bar([0, 0, 0], [0, 21, 0], 0.24, 8, 0.11).lathe(0, 20.4, 0, [[0.9, 0], [0.95, 0.12], [0.2, 0.3]], 10);
    g.paint('#f0c27a', 'enamel');
    for (let i = 0; i < 6; i += 1) { const a = (i / 6) * Math.PI * 2; g.within(Math.cos(a) * 1.0, 20.25, Math.sin(a) * 1.0, 0, (s) => s.block(0, 0, 0, 0.42, 0.24, 0.42, '')); }
    return { finish: 'solid', lods: [{ geometry: g.build(), until: 4000 }] };
  },
} as const;
export type MandiName = keyof typeof MANDI;
