// Trees of the Malwa: eucalyptus along the canal, poplars in rows, neem and
// shisham in the yards, a pipal by the pond. A crown is cards of leaves whose
// normals point out from its middle, so that light rolls round it.
import { Color } from 'three';
import { chance, type Chance } from '../chance';
import type { Model } from '../scatter';
import { Solid, type P3 } from '../solid';
import type { Surface } from '../surfaces';

interface Shape {
  seed: number;
  /** Metres to the top. */
  height: number;
  /** Share of the height that is bare trunk. */
  bare: number;
  /** Half the width of the crown. */
  spread: number;
  trunk: number;
  bark: string;
  leaf: string;
  leafSurface: Surface;
  /** Cards near by, in the middle distance and far off. */
  cards: readonly [number, number, number];
  /** Half the side of a card near by. */
  card: number;
  /** How many boughs the crown is made of. */
  boughs: number;
  /** Crown profile: half width for the height within the crown, 0 to 1. */
  profile: (t: number) => number;
}

function tree(s: Shape): Model {
  const wood = (g: Solid, rnd: Chance, full: boolean): void => {
    g.paint(s.bark, 'bark', { sway: 0 });
    const bow = rnd.span(-0.3, 0.3);
    const top = s.height * (s.bare + (1 - s.bare) * 0.55);
    const mid: P3 = [bow, top * 0.5, -bow * 0.6];
    const end: P3 = [bow * 0.4, top, bow * 0.7];
    const sides = full ? 7 : 4;
    g.bar([0, -0.1, 0], mid, s.trunk, sides, s.trunk * 0.72);
    g.bar(mid, end, s.trunk * 0.72, sides, s.trunk * 0.3);
    if (!full) return;
    for (let i = 0; i < 6; i += 1) {
      const t = rnd.span(0.0, 0.5);
      const y = s.height * (s.bare * 0.85 + (1 - s.bare) * t);
      const a = i * 2.4 + rnd.span(-0.4, 0.4);
      const r = s.spread * s.profile(Math.min(0.9, t + 0.25)) * 0.75;
      const k = y / top;
      g.bar([bow * k, y, -bow * 0.3 * k], [Math.cos(a) * r, y + r * rnd.span(0.5, 0.9), Math.sin(a) * r], s.trunk * 0.34, 5, s.trunk * 0.1);
    }
  };
  const shades = [0.72, 0.86, 1, 1.12, 1.26].map((k) => `#${new Color(s.leaf).multiplyScalar(k * k).getHexString()}`);
  const y0 = s.height * s.bare;
  const h = s.height - y0;
  // A crown is boughs, each a cloud of leaves of its own with air between it and the next. They are the same at every
  // distance, so that a tree keeps its outline and its holes when its form gives way to a simpler one.
  const boughs = ((): { at: P3; r: number; low: number }[] => {
    const rnd = chance(s.seed + 5);
    return Array.from({ length: s.boughs }, (_, k) => {
      const t = Math.min(0.97, (k + 0.35 + rnd.next() * 0.5) / s.boughs);
      const a = k * 2.39996 + rnd.span(-0.35, 0.35);
      const wide = s.spread * s.profile(t);
      const r = Math.min(wide * 0.62, h * 0.24) * rnd.span(0.8, 1.15);
      const out = Math.max(0, wide - r) * (k === s.boughs - 1 ? 0.25 : rnd.span(0.85, 1.12));
      return { at: [Math.cos(a) * out, y0 + r * 0.55 + (h - r * 1.45) * t, Math.sin(a) * out] as P3, r, low: t };
    });
  })();
  const crown = (g: Solid, rnd: Chance, cards: number, size: number): void => {
    for (let i = 0; i < cards; i += 1) {
      const b = boughs[i % boughs.length] as (typeof boughs)[number];
      // Round the bough by turns, more of them on top than below: underneath one looks into the dark of the crown.
      const up01 = ((Math.floor(i / boughs.length) + rnd.next()) * boughs.length) / Math.max(cards, boughs.length);
      const lift = 1 - 1.55 * Math.min(1, up01);
      const a = i * 2.39996 + rnd.span(-0.6, 0.6);
      const flat = Math.sqrt(Math.max(0, 1 - lift * lift));
      const shell = 0.62 + 0.38 * rnd.next();
      const n: P3 = [Math.cos(a) * flat, lift, Math.sin(a) * flat];
      const c: P3 = [b.at[0] + n[0] * b.r * shell, b.at[1] + n[1] * b.r * shell * 0.8, b.at[2] + n[2] * b.r * shell];
      const t = Math.min(1, Math.max(0, (c[1] - y0) / h));
      const out: P3 = [n[0] * 0.8 + (c[0] / s.spread) * 0.45, n[1] * 0.8 + 0.22, n[2] * 0.8 + (c[2] / s.spread) * 0.45];
      // A card stands at a slant of its own, more or less facing outward.
      const yaw = a + rnd.span(-0.9, 0.9);
      const tip = s.leafSurface === 'droopleaf' ? rnd.span(-0.25, 0.25) : rnd.span(-0.7, 0.9);
      const w = size * rnd.span(0.7, 1.15);
      const right: P3 = [-Math.sin(yaw) * w, 0, Math.cos(yaw) * w];
      const up: P3 = [-Math.cos(yaw) * Math.sin(tip) * w, Math.cos(tip) * w, -Math.sin(yaw) * Math.sin(tip) * w];
      // Young leaves on top of each bough, old ones under it: no two sprays are of one green.
      g.paint(shades[Math.min(4, Math.max(0, Math.floor(rnd.next() * 1.8 + (lift + 0.55) * 1.6 + t * 0.8)))] as string, s.leafSurface, { sway: 0.2 + t * 0.55, open: Math.min(1, 0.4 + 0.36 * (lift + 0.55) / 1.55 + 0.3 * t) });
      g.card(c, right, up, out);
    }
  };
  // The trunk goes through the leaves' material too: its tile is solid, so nothing is cut from it.
  const make = (full: boolean, cards: number, size: number): Solid => {
    const g = new Solid();
    wood(g, chance(s.seed), full);
    crown(g, chance(s.seed + 1), cards, size);
    return g;
  };
  // Beyond that a crown is five cards; whole rows of them are drawn, and none is looked at.
  const remote = (t: Shape) => { const g = new Solid(); crown(g, chance(t.seed + 1), 5, t.card * 3.4); return g.build(); };
  return {
    finish: 'leaves',
    shade: 1,
    lods: [
      { geometry: make(true, s.cards[0], s.card).build(), until: 240 },
      { geometry: make(false, s.cards[1], s.card * 1.45).build(), until: 800 },
      { geometry: make(false, s.cards[2], s.card * 2.5).build(), until: 2600 },
      { geometry: remote(s), until: 9000 },
    ],
  };
}

/**
 * A tree that is one mast with whorls of boughs: narrow, dark, hanging a little. Each bough is a card of its own; far
 * off it is a cone, which is what the eye makes of it anyway.
 */
function conifer(s: { seed: number; height: number; bare: number; spread: number; trunk: number; bark: string; leaf: string; whorls: readonly [number, number, number]; droop: number }): Model {
  const y0 = s.height * s.bare;
  const shades = [0.7, 0.86, 1, 1.16].map((k) => `#${new Color(s.leaf).multiplyScalar(k * k).getHexString()}`);
  const make = (level: number): Solid => {
    const rnd = chance(s.seed + 1);
    const g = new Solid();
    g.paint(s.bark, 'bark').bar([0, -0.1, 0], [0, s.height * 0.92, 0], s.trunk, level === 0 ? 6 : 3, 0.03);
    const n = s.whorls[level] as number;
    for (let k = 0; k < n; k += 1) {
      const t = (k + 0.15) / n;
      const y = y0 + (s.height - y0) * t ** 0.92;
      const out = (s.spread * (1 - t) ** 0.86 + 0.24) * rnd.span(0.86, 1.1);
      const arms = Math.max(3, Math.round((level === 0 ? 7 : level === 1 ? 5 : 4) * (1 - t * 0.45)));
      const wide = Math.max(0.36, (out * 2.5) / arms) * (level === 0 ? 1 : 1.2);
      const turn = k * 1.1 + rnd.next();
      for (let i = 0; i < arms; i += 1) {
        const a = turn + (i / arms) * Math.PI * 2 + rnd.span(-0.12, 0.12);
        const [c, d] = [Math.cos(a), Math.sin(a)];
        const long = out * rnd.span(0.84, 1.1);
        const fall = Math.max(long * s.droop, ((s.height - y0) / n) * 1.75);
        // The tile's twigs hang, so its foot lies outward.
        g.paint(shades[Math.min(3, Math.floor(rnd.next() * 2 + t * 2.2))] as string, 'droopleaf', { sway: 0.1 + 0.4 * t, open: 0.5 + 0.45 * t + 0.05 * rnd.next() });
        g.card([c * long * 0.56, y - fall * 0.42, d * long * 0.56], [-d * wide, 0, c * wide], [-c * long * 0.5, fall / 2, -d * long * 0.5], [c * 0.8, 0.5, d * 0.8]);
      }
    }
    g.paint(shades[2] as string, 'droopleaf', { sway: 0.5 });
    for (const a of level < 2 ? [0, Math.PI / 2] : [0.4]) g.card([0, s.height * 0.95, 0], [Math.cos(a) * 0.4, 0, Math.sin(a) * 0.4], [0, s.height * 0.07, 0], [0, 1, 0.2]);
    return g;
  };
  const cone = new Solid();
  cone.paint(s.leaf, 'grass', { open: 0.82 }).lathe(0, y0 * 0.8, 0, [[s.spread * 0.8, 0], [s.spread * 0.42, (s.height - y0) * 0.5], [0, s.height - y0]], 5);
  return { finish: 'leaves', shade: 1, lods: [{ geometry: make(0).build(), until: 170 }, { geometry: make(1).build(), until: 520 }, { geometry: make(2).build(), until: 1500 }, { geometry: cone.build(), until: 9000 }] };
}

/** A palm: a trunk that leans and comes upright, a head of fronds, each a spine with leaflets on both sides. */
function palm(s: { seed: number; height: number; lean: number; trunk: number; bark: string; leaf: string; fronds: number; long: number; stiff: number; pairs: number; wide?: number; fruit?: string }): Model {
  const shades = [0.76, 0.9, 1.04, 1.16].map((k) => `#${new Color(s.leaf).multiplyScalar(k * k).getHexString()}`);
  const top: P3 = [s.lean, s.height, s.lean * 0.3];
  const make = (level: number): Solid => {
    const rnd = chance(s.seed + 2);
    const g = new Solid();
    const cuts = [5, 3, 1, 1][level] as number;
    const at = (t: number): P3 => [s.lean * t * (2 - t) * 0.5 + s.lean * 0.5 * t * t, s.height * t, s.lean * 0.3 * t * t];
    g.paint(s.bark, 'bark');
    for (let i = 0; i < cuts; i += 1) g.bar(i === 0 ? [0, -0.1, 0] : at(i / cuts), at((i + 1) / cuts), s.trunk * (1.25 - (0.5 * i) / cuts), [7, 4, 3, 3][level] as number, s.trunk * (1.25 - (0.5 * (i + 1)) / cuts));
    if (s.fruit && level === 0) { g.paint(s.fruit, 'plain'); for (let i = 0; i < 6; i += 1) g.lathe(top[0] + Math.cos(i * 1.05) * 0.32, top[1] - 0.5, top[2] + Math.sin(i * 1.05) * 0.32, [[0, 0], [0.16, 0.14], [0, 0.32]], 5); }
    const n = Math.round(s.fronds * ([1, 0.8, 0.55, 0.2][level] as number));
    const pairs = [s.pairs, Math.ceil(s.pairs / 2), 2, 2][level] as number;
    for (let f = 0; f < n; f += 1) {
      const a = f * 2.39996 + rnd.span(-0.2, 0.2);
      const rise = rnd.span(0.1, 1.05) * (1 - (f / n) * 0.9) + 0.02;
      const long = s.long * rnd.span(0.85, 1.1);
      const [c, d] = [Math.cos(a), Math.sin(a)];
      const spine = (t: number): P3 => { const r = long * t * (0.96 - 0.16 * t); return [top[0] + c * r, top[1] + long * (rise * t - (1.05 - s.stiff) * t * t * 1.05), top[2] + d * r]; };
      g.paint(shades[Math.min(3, Math.floor(rnd.next() * 2.4 + rise * 1.6))] as string, 'plain', { sway: 0.55, open: 0.62 + 0.38 * Math.min(1, rise) });
      // Beyond two kilometres a head is a few broad fronds.
      const half = (s.wide ?? 0.16) * long * (level === 3 ? 2.4 : 1);
      if (level >= 2) {
        for (const e of [-1, 1]) { const [p, m, q] = [spine(0.03), spine(0.55), spine(1)]; const o: P3 = [m[0] - d * half * e, m[1] - half * 0.45, m[2] + c * half * e]; if (e > 0) g.tri(p, o, m).tri(m, o, q); else g.tri(p, m, o).tri(m, q, o); }
        continue;
      }
      for (let k = 0; k < pairs; k += 1) {
        const [t0, t1] = [0.1 + (0.9 * k) / pairs, 0.1 + (0.9 * (k + (level === 0 ? 0.78 : 0.95))) / pairs];
        const [p, q, tip] = [spine(t0), spine(t1), spine(Math.min(1.04, t1 + 0.1))];
        const w = half * (0.45 + 0.75 * Math.sin(Math.PI * Math.min(1, 0.18 + t0 * 0.86)));
        for (const e of [-1, 1]) {
          const o: P3 = [tip[0] - d * w * e, tip[1] - w * rnd.span(0.25, 0.7), tip[2] + c * w * e];
          if (e > 0) g.tri(p, o, q); else g.tri(p, q, o);
        }
      }
    }
    return g;
  };
  return { finish: 'leaves', shade: 1, lods: [{ geometry: make(0).build(), until: 200 }, { geometry: make(1).build(), until: 600 }, { geometry: make(2).build(), until: 2200 }, { geometry: make(3).build(), until: 7000 }] };
}

const round = (t: number): number => Math.sqrt(Math.max(0.02, 1 - (t * 2 - 0.86) ** 2 / 1.32));

/** Sorts of tree by name. */
export const TREES = {
  eucalyptus: () => tree({
    seed: 3, boughs: 9, height: 19, bare: 0.36, spread: 3.3, trunk: 0.24, bark: '#b9a88f', leaf: '#5b6748', leafSurface: 'droopleaf', cards: [160, 48, 15], card: 1.35,
    profile: (t) => 0.45 + 0.55 * Math.sin(Math.min(1, t * 1.15) * Math.PI) * (0.8 + 0.3 * Math.sin(t * 17)),
  }),
  poplar: () => tree({
    seed: 7, boughs: 8, height: 16, bare: 0.2, spread: 1.7, trunk: 0.16, bark: '#a89c84', leaf: '#6d7a42', leafSurface: 'broadleaf', cards: [110, 36, 11], card: 0.95,
    profile: (t) => 0.35 + 0.65 * Math.sin(Math.min(1, 0.12 + t * 0.9) * Math.PI),
  }),
  neem: () => tree({
    seed: 11, boughs: 11, height: 9.5, bare: 0.27, spread: 4.6, trunk: 0.34, bark: '#5d4c3b', leaf: '#525f35', leafSurface: 'broadleaf', cards: [190, 58, 17], card: 1.3, profile: round,
  }),
  shisham: () => tree({
    seed: 17, boughs: 10, height: 13, bare: 0.3, spread: 4.2, trunk: 0.32, bark: '#6a5a48', leaf: '#5f6e3c', leafSurface: 'broadleaf', cards: [180, 54, 16], card: 1.32,
    profile: (t) => round(t) * (0.82 + 0.25 * Math.sin(t * 11)),
  }),
  kikar: () => tree({
    seed: 23, boughs: 8, height: 6.8, bare: 0.3, spread: 3.7, trunk: 0.2, bark: '#4f4032', leaf: '#74784f', leafSurface: 'droopleaf', cards: [110, 36, 12], card: 1.15,
    profile: (t) => 0.55 + 0.45 * Math.sin(Math.min(1, 0.3 + t * 0.75) * Math.PI),
  }),
  pipal: () => tree({
    seed: 29, boughs: 17, height: 16, bare: 0.2, spread: 8.6, trunk: 0.85, bark: '#75685a', leaf: '#5c6e38', leafSurface: 'broadleaf', cards: [360, 110, 26], card: 1.9, profile: round,
  }),
  bush: () => tree({
    seed: 31, boughs: 4, height: 1.7, bare: 0.02, spread: 1.25, trunk: 0.05, bark: '#5d4c3b', leaf: '#737444', leafSurface: 'broadleaf', cards: [18, 8, 3], card: 0.55, profile: round,
  }),
  // The north and the mountains.
  spruce: () => conifer({ seed: 41, height: 17, bare: 0.07, spread: 2.9, trunk: 0.2, bark: '#5e4a3a', leaf: '#3c4f3a', whorls: [15, 9, 5], droop: 0.75 }),
  larch: () => conifer({ seed: 43, height: 15, bare: 0.16, spread: 2.3, trunk: 0.17, bark: '#6b5241', leaf: '#6f695c', whorls: [11, 7, 4], droop: 0.4 }),
  pine: () => tree({
    seed: 47, boughs: 9, height: 17, bare: 0.52, spread: 3.4, trunk: 0.23, bark: '#a06a48', leaf: '#46573c', leafSurface: 'broadleaf', cards: [150, 46, 14], card: 1.15,
    profile: (t) => 0.55 + 0.45 * Math.sin(Math.min(1, 0.2 + t * 0.8) * Math.PI),
  }),
  birch: () => tree({
    seed: 53, boughs: 9, height: 14, bare: 0.24, spread: 2.5, trunk: 0.13, bark: '#e2ddd0', leaf: '#75873f', leafSurface: 'droopleaf', cards: [130, 42, 13], card: 1.05,
    profile: (t) => 0.4 + 0.6 * Math.sin(Math.min(1, 0.16 + t * 0.88) * Math.PI),
  }),
  /** The same in winter: white stems in a haze of twigs. */
  birchBare: () => tree({
    seed: 59, boughs: 9, height: 14, bare: 0.24, spread: 2.2, trunk: 0.13, bark: '#e6e1d6', leaf: '#7b7672', leafSurface: 'droopleaf', cards: [46, 18, 8], card: 0.95,
    profile: (t) => 0.4 + 0.6 * Math.sin(Math.min(1, 0.16 + t * 0.88) * Math.PI),
  }),
  oak: () => tree({ seed: 61, boughs: 15, height: 15, bare: 0.2, spread: 6.4, trunk: 0.48, bark: '#655848', leaf: '#4f6433', leafSurface: 'broadleaf', cards: [290, 88, 22], card: 1.6, profile: round }),
  lime: () => tree({ seed: 67, boughs: 11, height: 14, bare: 0.22, spread: 4, trunk: 0.3, bark: '#6a5f50', leaf: '#637a38', leafSurface: 'broadleaf', cards: [190, 58, 17], card: 1.35, profile: (t) => 0.45 + 0.55 * Math.sin(Math.min(1, 0.22 + t * 0.78) * Math.PI) }),
  cypress: () => tree({ seed: 71, boughs: 9, height: 13, bare: 0.04, spread: 0.95, trunk: 0.16, bark: '#6a5746', leaf: '#3d4d34', leafSurface: 'broadleaf', cards: [90, 30, 10], card: 0.72, profile: (t) => 0.5 + 0.5 * Math.sin(Math.min(1, 0.3 + t * 0.7) * Math.PI) }),
  // The tropics, the savanna, the oasis.
  coconut: () => palm({ seed: 73, height: 13, lean: 2.6, trunk: 0.13, bark: '#9a8b76', leaf: '#6d8a3e', fronds: 19, long: 5.4, stiff: 0.34, pairs: 9, fruit: '#7a6a35' }),
  datePalm: () => palm({ seed: 79, height: 9.5, lean: 0.5, trunk: 0.21, bark: '#7d6a50', leaf: '#74825a', fronds: 26, long: 4.1, stiff: 0.62, pairs: 7, wide: 0.12, fruit: '#a8652c' }),
  banana: () => palm({ seed: 83, height: 2.6, lean: 0.15, trunk: 0.15, bark: '#7f8550', leaf: '#7b9a3f', fronds: 11, long: 2.9, stiff: 0.62, pairs: 3, wide: 0.26 }),
  acacia: () => tree({ seed: 89, boughs: 9, height: 8, bare: 0.66, spread: 5.6, trunk: 0.26, bark: '#5a4a3c', leaf: '#6f7d42', leafSurface: 'broadleaf', cards: [150, 46, 14], card: 1.35, profile: (t) => 0.8 + 0.2 * (1 - t) }),
  baobab: () => tree({ seed: 97, boughs: 8, height: 13, bare: 0.56, spread: 5.6, trunk: 1.5, bark: '#9c8876', leaf: '#75803f', leafSurface: 'broadleaf', cards: [90, 34, 12], card: 1.15, profile: (t) => 0.75 + 0.25 * (1 - t) }),
} as const;
export type TreeName = keyof typeof TREES;
