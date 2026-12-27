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
} as const;
export type TreeName = keyof typeof TREES;
