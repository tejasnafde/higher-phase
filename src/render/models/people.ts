// People at work. Small figures, but figures: a loader with a sack on his back,
// a woman with a sickle, someone on a string bed. Clothes take the colour of
// each one. Headcloths and scarves are what people wear in the sun here, on
// every trade alike; nothing worn marks a class.
import type { BufferGeometry } from 'three';
import type { Model } from '../scatter';
import { Solid, type P3 } from '../solid';

type Pose = 'walk' | 'carry' | 'bend' | 'work' | 'sit';
interface Wear { long: boolean; head: 'turban' | 'scarf' | 'bare'; cloth: string; legs: string; load?: 'sack' | 'bundle' }

const SKIN = '#7d5238';

function figure(pose: Pose, wear: Wear, detail: boolean): Solid {
  const g = new Solid();
  const n = detail ? 7 : 4;
  const seated = pose === 'sit';
  const drop = seated ? -0.42 : 0;
  // Legs. Limbs 1 and 2 swing from the hip when a figure walks.
  for (const side of [1, -1]) {
    const x = side * 0.1;
    g.paint(wear.legs, 'plain', { limb: side === 1 ? 1 : 2, open: 0.8 });
    if (seated) {
      g.bar([x, 0.48, 0], [x, 0.46, 0.42], 0.085, n, 0.07);
      g.bar([x, 0.46, 0.42], [x, 0.04, 0.44], 0.07, n, 0.05);
    } else {
      g.bar([x, 0.06, 0], [x * 0.92, 0.92, 0], 0.062, n, 0.1);
      g.paint('#3a2a20', 'plain', { limb: side === 1 ? 1 : 2, open: 0.7 }).block(x, 0, 0.04, 0.09, 0.07, 0.25, '');
    }
  }
  const lean = pose === 'bend' ? 68 : pose === 'carry' ? 24 : pose === 'work' ? 14 : 0;
  g.within(0, 0.88 + drop, 0, 0, (s) => {
    const own = { tint: 1 } as const;
    s.paint(wear.cloth, 'plain', { ...own, open: 0.9 });
    s.lathe(0, 0, 0, [[0.14, 0], [0.15, 0.2], [0.185, 0.4], [0.182, 0.48], [0.13, 0.555], [0.055, 0.6]], n + 1);
    // A kurta or kameez falls to the knee; it stays with the hip when the body bends.
    s.within(0, 0, 0, 0, (k) => k.lathe(0, 0, 0, [[wear.long ? 0.26 : 0.19, wear.long && !seated ? -0.46 : -0.16], [0.15, 0.03]], n + 1), -lean * 0.85);
    s.paint(SKIN, 'plain', { open: 0.95 });
    s.lathe(0, 0.58, 0.01, [[0.05, 0], [0.055, 0.06], [0.09, 0.11], [0.098, 0.19], [0.07, 0.27], [0, 0.3]], n);
    if (detail && wear.head === 'turban') s.paint('#2a211c', 'plain').lathe(0, 0.6, 0.028, [[0.03, 0], [0.075, 0.035], [0.088, 0.1]], n);
    if (wear.head === 'turban') {
      s.paint(wear.cloth, 'plain', { tint: 0.85 });
      s.lathe(0, 0.72, -0.005, [[0.1, 0], [0.142, 0.045], [0.135, 0.11], [0.08, 0.165], [0, 0.175]], n + 1);
    } else if (wear.head === 'scarf') {
      s.paint(wear.cloth, 'plain', { tint: 0.75 });
      // One end hangs down the back.
      s.box(-0.12, 0.12, -0.235, 0.1, 0.62, -0.17, '');
      s.lathe(0, 0.6, -0.03, [[0.17, -0.1], [0.115, 0.06], [0.122, 0.19], [0.085, 0.29], [0, 0.32]], n + 1);
    } else {
      s.paint('#1c1613', 'plain');
      s.lathe(0, 0.74, -0.015, [[0.104, 0], [0.1, 0.09], [0.05, 0.15], [0, 0.155]], n);
    }
    for (const side of [1, -1]) {
      const x = side * 0.21;
      const limb = side === 1 ? 3 : 4;
      s.paint(wear.cloth, 'plain', { tint: 1, limb: pose === 'walk' || pose === 'work' || pose === 'bend' ? limb : 0 });
      s.lathe(x * 0.93, 0.43, 0, [[0, -0.04], [0.062, 0.0], [0.066, 0.045], [0.04, 0.085], [0, 0.095]], n);
      if (pose === 'carry') {
        // Hands up and back, holding the mouth of the sack.
        s.bar([x * 0.95, 0.47, 0], [x * 1.25, 0.42, 0.24], 0.058, n, 0.045);
        s.paint(SKIN, 'plain').bar([x * 1.25, 0.42, 0.24], [x * 0.75, 0.7, 0.1], 0.04, n, 0.032);
      } else if (pose === 'bend' || pose === 'work') {
        s.bar([x * 0.95, 0.47, 0], [x * 1.05, 0.3, 0.2], 0.058, n, 0.045);
        s.paint(SKIN, 'plain', { limb }).bar([x * 1.05, 0.3, 0.2], [x * 0.5, 0.24, 0.45], 0.04, n, 0.03);
      } else if (seated) {
        s.bar([x * 0.95, 0.47, 0], [x * 1.1, 0.22, 0.1], 0.058, n, 0.045);
        s.paint(SKIN, 'plain').bar([x * 1.1, 0.22, 0.1], [x * 0.6, 0.08, 0.32], 0.04, n, 0.03);
      } else {
        s.bar([x * 0.95, 0.47, 0], [x * 1.18, 0.22, 0], 0.058, n, 0.045);
        s.paint(SKIN, 'plain', { limb }).bar([x * 1.18, 0.22, 0], [x * 1.18, -0.05, 0.06], 0.04, n, 0.03);
      }
    }
    if (wear.load === 'sack') {
      s.paint('#b08a57', 'jute');
      s.within(0, 0.42, -0.27, 0, (k) => sack(k, 0, 0, 0, detail), 78);
    } else if (wear.load === 'bundle') {
      s.paint('#a8a24a', 'straw');
      s.within(0, 0.98, 0, 0, (k) => k.lathe(0, 0, 0, [[0.1, -0.1], [0.42, 0.02], [0.46, 0.16], [0.3, 0.32], [0, 0.36]], n + 2));
    }
  }, lean);
  return g;
}

/** A ring of a body: its height, half its width, half its depth, and how far its middle lies forward. */
type Ring = readonly [y: number, w: number, d: number, forward?: number];
/** A skin over rings, round without a break. `more` adds to the radius, by the way round (0 in front, to 1) and the way up. */
function skin(g: Solid, rings: readonly Ring[], sides: number, steps: number, more: (around: number, up: number) => number = () => 0): void {
  const at = (k: number, i: number): number => (rings[Math.min(rings.length - 1, Math.max(0, k))] as Ring)[i] ?? 0;
  const smooth = (v: number, i: number): number => {
    const f = Math.min(rings.length - 1.0001, Math.max(0, v * (rings.length - 1)));
    const k = Math.floor(f);
    const t = f - k;
    const [a, b, c, d] = [at(k - 1, i), at(k, i), at(k + 1, i), at(k + 2, i)];
    return b + 0.5 * t * (c - a + t * (2 * a - 5 * b + 4 * c - d + t * (3 * (b - c) + d - a)));
  };
  g.sheet(sides, steps, (u, v) => {
    const a = u * Math.PI * 2;
    const r = 1 + more(u, v);
    return [Math.sin(a) * smooth(v, 1) * r, smooth(v, 0), Math.cos(a) * smooth(v, 2) * r + smooth(v, 3)];
  }, 1, 1);
}
/** A limb that swells and thins between its joints. */
function limbOf(g: Solid, joints: readonly (readonly [x: number, y: number, z: number, r: number])[], sides = 7): void {
  for (let k = 1; k < joints.length; k += 1) {
    const [a, b] = [joints[k - 1], joints[k]] as readonly [readonly [number, number, number, number], readonly [number, number, number, number]];
    g.bar([a[0], a[1], a[2]], [b[0], b[1], b[2]], a[3], sides, b[3]);
    if (k < joints.length - 1) g.within(b[0], b[1], b[2], 0, (s) => skin(s, [[-b[3], 0.002, 0.002], [-b[3] * 0.7, b[3] * 0.71, b[3] * 0.71], [0, b[3], b[3]], [b[3] * 0.7, b[3] * 0.71, b[3] * 0.71], [b[3], 0.002, 0.002]], sides, 4));
  }
}

/** Someone met in the lane: a face, hands, sandals, and cloth that hangs in folds. Seven and a half heads high, weight on one leg. */
function near(pose: Pose, wear: Wear): Solid {
  const g = new Solid();
  const seated = pose === 'sit';
  const drop = seated ? -0.42 : 0;
  const still = pose === 'work' || pose === 'bend';
  for (const side of [1, -1]) {
    const x = side * 0.095;
    const limb = side === 1 ? 1 : 2;
    // The one leg carries, the other stands easy.
    const easy = still && side < 0 ? 0.09 : 0;
    g.paint(wear.legs, 'plain', { limb, open: 0.8 });
    if (seated) {
      limbOf(g, [[x, 0.5, 0, 0.09], [x * 1.25, 0.5, 0.4, 0.075], [x * 1.1, 0.12, 0.42, 0.055]]);
      g.paint(SKIN, 'plain', { limb }).bar([x * 1.1, 0.12, 0.42], [x * 1.1, 0.05, 0.43], 0.032, 6);
    } else {
      // Loose cotton, gathered a little above the ankle.
      limbOf(g, [[x * 0.85, 0.9, -0.005, 0.082], [x * 1.05, 0.5, easy + 0.015, 0.078], [x * 1.1, 0.13, easy * 0.8, 0.056]], 8);
      g.paint(SKIN, 'plain', { limb }).bar([x * 1.1, 0.14, easy * 0.8], [x * 1.1, 0.05, easy * 0.8], 0.033, 6);
    }
    g.within(x * 1.15, 0, (seated ? 0.43 : easy * 0.8) + 0.055, side * -8, (f) => {
      f.paint(SKIN, 'plain', { limb });
      skin(f, [[0.02, 0.036, 0.105], [0.05, 0.034, 0.1, -0.008], [0.078, 0.024, 0.05, -0.045], [0.085, 0.002, 0.002, -0.05]], 8, 4);
      f.paint('#33261d', 'plain', { limb }).box(-0.042, 0, -0.115, 0.042, 0.022, 0.12, '');
      f.box(-0.04, 0.02, 0.01, 0.04, 0.066, 0.035, 'd');
    });
  }
  const lean = pose === 'bend' ? 68 : pose === 'carry' ? 24 : pose === 'work' ? 14 : 0;
  g.within(0, 0.88 + drop, 0, 0, (s) => {
    s.paint(wear.cloth, 'plain', { tint: 1, open: 0.92 });
    const folds = (depth: number) => (u: number, v: number): number => depth * (1 - v) ** 1.5 * (Math.sin(u * 44 + v * 3) + 0.6 * Math.sin(u * 82 + 1.3)) * 0.6;
    const hem = wear.long && !seated ? -0.44 : -0.15;
    // The skirt of the shirt hangs from the hip and does not bend with the back.
    s.within(0, 0, 0, 0, (k) => skin(k, [[hem, wear.long ? 0.235 : 0.19, wear.long ? 0.185 : 0.145], [hem * 0.55, 0.222, 0.172], [0, 0.196, 0.15], [0.09, 0.168, 0.124], [0.13, 0.12, 0.09]], 20, 8, folds(0.1)), -lean * 0.85);
    // Back, chest and shoulders: wider than deep, and the shoulders slope.
    skin(s, [[0, 0.168, 0.12], [0.16, 0.155, 0.112, 0.005], [0.32, 0.178, 0.122, 0.008], [0.43, 0.192, 0.112], [0.5, 0.165, 0.09, -0.008], [0.545, 0.085, 0.07, -0.008], [0.575, 0.058, 0.056, 0]], 16, 12, (u, v) => 0.018 * Math.sin(u * 19 + v * 9) * (1 - v));
    if (!still && pose !== 'carry') s.paint('#6b5a45', 'plain', { tint: 0.7 }).box(-0.006, 0.3, 0.118, 0.006, 0.5, 0.127, 'n');
    const looks = pose === 'walk' || seated ? 12 : -7;
    s.within(0, 0.55, 0.004, looks, (h) => {
      h.paint(SKIN, 'plain', { open: 0.85 });
      h.bar([0, -0.02, -0.005], [0, 0.07, 0.008], 0.05, 8, 0.046);
      h.paint(SKIN, 'plain', { open: 0.97 });
      // Chin, jaw, cheeks, brow, crown.
      skin(h, [[0.035, 0.012, 0.012, 0.05], [0.05, 0.036, 0.045, 0.035], [0.09, 0.058, 0.074, 0.018], [0.14, 0.068, 0.084, 0.01], [0.19, 0.07, 0.09, 0.002], [0.235, 0.056, 0.07, -0.006], [0.26, 0.004, 0.004, -0.008]], 12, 9);
      // Nose, brow and ears; the eyes are the shade under the brow.
      h.tri([-0.013, 0.112, 0.093], [0.013, 0.112, 0.093], [0, 0.118, 0.118]).tri([0.013, 0.112, 0.093], [0, 0.163, 0.092], [0, 0.118, 0.118]).tri([0, 0.163, 0.092], [-0.013, 0.112, 0.093], [0, 0.118, 0.118]);
      h.paint('#2b1c15', 'plain');
      for (const side of [1, -1]) h.within(side * 0.03, 0.152, 0.083, side * 22, (e) => e.box(-0.015, -0.005, 0, 0.015, 0.006, 0.0055, 'n'));
      h.paint('#5d3527', 'plain').box(-0.021, 0.086, 0.085, 0.021, 0.093, 0.0935, 'n');
      h.paint(SKIN, 'plain', { open: 0.8 });
      for (const side of [1, -1]) h.box(side * 0.074 - 0.007, 0.115, -0.018, side * 0.074 + 0.007, 0.165, 0.014, '');
      if (wear.head === 'turban') {
        h.paint('#2a211c', 'plain');
        // A trimmed beard along the jaw.
        skin(h, [[0.022, 0.012, 0.016, 0.05], [0.045, 0.045, 0.053, 0.033], [0.082, 0.063, 0.078, 0.014], [0.1, 0.064, 0.074, 0.006]], 12, 4);
        h.box(-0.026, 0.096, 0.08, 0.026, 0.106, 0.099, 'n');
        h.paint(wear.cloth, 'plain', { tint: 0.85 });
        // Wound cloth: the turns lie aslant and cross over the brow.
        skin(h, [[0.168, 0.074, 0.092, -0.004], [0.185, 0.102, 0.118, -0.01], [0.225, 0.116, 0.13, -0.014], [0.27, 0.1, 0.115, -0.018], [0.3, 0.055, 0.065, -0.018], [0.308, 0.002, 0.002, -0.018]], 18, 12, (u, v) => 0.045 * Math.abs(Math.sin((v * 4.4 + 0.8 * Math.abs(u - 0.5)) * Math.PI)));
      } else if (wear.head === 'scarf') {
        h.paint('#1c1613', 'plain');
        skin(h, [[0.17, 0.072, 0.09, -0.002], [0.22, 0.068, 0.085, -0.006], [0.262, 0.03, 0.04, -0.008], [0.268, 0.002, 0.002, -0.008]], 12, 5);
        h.paint(wear.cloth, 'plain', { tint: 0.75 });
        // Over the head and open at the face, then down over the shoulders.
        h.sheet(14, 8, (u, v) => {
          const a = (0.12 + u * 0.76) * Math.PI * 2;
          const y = -0.16 + v * 0.44;
          const w = v < 0.38 ? 0.2 - v * 0.29 : 0.09 * Math.sqrt(Math.max(0, 1 - ((v - 0.62) / 0.385) ** 2 * (v > 0.62 ? 1 : 0.1)));
          const f = 1 + 0.05 * (1 - v) * Math.sin(u * 40);
          return [Math.sin(a) * w * f, y, Math.cos(a) * (w * 0.95 + 0.012) * f - 0.012];
        }, 1, 1);
        h.sheet(5, 6, (u, v) => [0.09 - u * 0.19 + 0.012 * Math.sin(v * 7), -0.52 + v * 0.42, -0.135 - 0.02 * Math.sin(u * 9) - (1 - v) * 0.03], 1, 1);
      } else {
        h.paint('#1c1613', 'plain');
        skin(h, [[0.13, 0.071, 0.05, -0.045], [0.185, 0.077, 0.084, -0.016], [0.235, 0.069, 0.084, -0.008], [0.272, 0.04, 0.05, -0.01], [0.28, 0.002, 0.002, -0.01]], 14, 8, (u, v) => 0.025 * Math.sin(u * 60 + v * 12));
      }
    });
    for (const side of [1, -1]) {
      const x = side * 0.18;
      const limb = still || pose === 'walk' ? (side === 1 ? 3 : 4) : 0;
      const [elbow, wrist]: readonly [P3, P3] = pose === 'carry' ? [[x * 1.45, 0.42, 0.24], [x * 0.95, 0.68, 0.1]]
        : still ? [[x * 1.35, 0.22, 0.13], [x * 0.75, 0.16, 0.38]]
        : seated ? [[x * 1.4, 0.2, 0.08], [x * 0.8, 0.09, 0.31]] : [[x * 1.32, 0.17, -0.02], [x * 1.34, -0.07, 0.07]];
      const part = (t: number): P3 => [elbow[0] + (wrist[0] - elbow[0]) * t, elbow[1] + (wrist[1] - elbow[1]) * t, elbow[2] + (wrist[2] - elbow[2]) * t];
      const cuff = part(0.35);
      const end = part(1.22);
      s.paint(wear.cloth, 'plain', { tint: 1, limb });
      limbOf(s, [[x * 0.72, 0.475, -0.004, 0.058], [x, 0.44, 0, 0.066], [...elbow, 0.05], [...cuff, 0.053]], 8);
      s.paint(SKIN, 'plain', { limb });
      limbOf(s, [[...elbow, 0.036], [...wrist, 0.025], [...part(1.1), 0.032], [...end, 0.024]], 7);
      // The thumb.
      s.bar(part(1.05), [part(1.18)[0] - side * 0.035, part(1.18)[1], part(1.18)[2] + 0.015], 0.011, 5, 0.008);
    }
    if (wear.load === 'sack') {
      s.paint('#b08a57', 'jute');
      s.within(0, 0.42, -0.25, 0, (k) => sack(k, 0, 0, 0, true), 78);
    } else if (wear.load === 'bundle') {
      s.paint('#a8a24a', 'straw');
      s.within(0, 0.95, 0, 0, (k) => skin(k, [[-0.1, 0.1, 0.1], [0.0, 0.36, 0.3], [0.14, 0.47, 0.36], [0.28, 0.34, 0.27], [0.35, 0.01, 0.01]], 18, 9, (u, v) => 0.05 * Math.sin(u * 70 + v * 20) + 0.04 * Math.sin(u * 31)));
      s.paint('#6f5a35', 'plain');
      s.within(0.1, 0.95, 0, 0, (k) => skin(k, [[-0.11, 0.02, 0.1], [0.13, 0.03, 0.375], [0.35, 0.02, 0.02]], 10, 8));
    }
  }, lean);
  return g;
}

/** A filled sack lying flat: near a metre long, tied at the mouth. */
export function sack(g: Solid, x: number, y: number, z: number, detail: boolean): void {
  const [nu, nv] = detail ? [8, 6] : [4, 4];
  g.sheet(nu, nv, (u, v) => {
    // Round the belly by v, along the sack by u.
    const a = v * Math.PI * 2;
    const e = 1 - Math.abs(u * 2 - 1) ** 3.2;
    const w = 0.27 * (0.45 + 0.55 * e);
    const h = 0.145 * Math.sqrt(Math.max(0, e));
    return [x + (u - 0.5) * 0.92, y + 0.14 + Math.sin(a) * h, z + Math.cos(a) * w];
  }, 0.95, 1.2);
}

/** Someone a long way off: legs, a body and a head, still walking. */
function mark(pose: Pose, wear: Wear): Solid {
  const g = new Solid();
  const low = pose === 'sit' ? -0.42 : 0;
  for (const side of [1, -1]) g.paint(wear.legs, 'plain', { limb: pose === 'sit' ? 0 : side === 1 ? 1 : 2 }).bar([side * 0.1, 0, 0], [side * 0.1, 0.9 + low, 0], 0.08, 3);
  g.within(0, 0.82 + low, 0, 0, (s) => {
    s.paint(wear.cloth, 'plain', { tint: 1 }).lathe(0, 0, 0, [[wear.long ? 0.25 : 0.18, wear.long && pose !== 'sit' ? -0.3 : 0], [0.22, 0.5], [0.06, 0.64]], 4);
    if (wear.head === 'bare') s.paint('#1c1613', 'plain'); else s.paint(wear.cloth, 'plain', { tint: 1 });
    s.lathe(0, 0.66, 0, [[0.09, 0], [0.13, 0.12], [0, 0.27]], 4);
    if (wear.load === 'sack') s.paint('#b08a57', 'jute').block(0, 0.05, -0.38, 0.5, 0.85, 0.3, '');
    if (wear.load === 'bundle') s.paint('#a8a24a', 'straw').block(0, 0.92, 0, 0.8, 0.3, 0.7, '');
  }, pose === 'bend' ? 68 : pose === 'carry' ? 24 : pose === 'work' ? 14 : 0);
  return g;
}

/** Marks the body of whoever is on their feet, so that the shader can give each a stance; one who sits stays as made. */
function stance(pose: Pose, g: BufferGeometry): BufferGeometry {
  const bend = g.attributes.bend;
  if (!bend) return g;
  const all = bend.array as Uint8Array;
  for (let i = 1; i < all.length; i += 4) all[i] = pose === 'sit' ? 0 : all[i] === 0 ? 5 : (all[i] as number);
  return g;
}
const person = (pose: Pose, wear: Wear): Model => ({
  finish: 'solid', small: true, shade: 3,
  lods: [{ geometry: stance(pose, near(pose, wear).build()), until: 62 }, { geometry: stance(pose, figure(pose, wear, true).build()), until: 130 }, { geometry: figure(pose, wear, false).build(), until: 330 }, { geometry: mark(pose, wear).build(), until: 950 }],
});

const white = '#d9d2c2';
/** Figures by name. */
export const PEOPLE = {
  manWalks: () => person('walk', { long: true, head: 'turban', cloth: '#ffffff', legs: white }),
  womanWalks: () => person('walk', { long: true, head: 'scarf', cloth: '#ffffff', legs: '#b5a58c' }),
  loader: () => person('carry', { long: false, head: 'turban', cloth: '#ffffff', legs: '#5a5348', load: 'sack' }),
  womanBundle: () => person('walk', { long: true, head: 'scarf', cloth: '#ffffff', legs: '#a08f7a', load: 'bundle' }),
  womanBends: () => person('bend', { long: true, head: 'scarf', cloth: '#ffffff', legs: '#a08f7a' }),
  manWorks: () => person('work', { long: false, head: 'turban', cloth: '#ffffff', legs: '#4c4a48' }),
  womanWorks: () => person('work', { long: true, head: 'scarf', cloth: '#ffffff', legs: '#8f7f6c' }),
  sits: () => person('sit', { long: true, head: 'turban', cloth: '#ffffff', legs: white }),
} as const;
export type PersonName = keyof typeof PEOPLE;

/** What people wear: washed cotton, and now and then a strong dye. */
export const CLOTH = [
  '#d8d0bd', '#cfc6b0', '#e0dccf', '#b9b7a8', '#7f8f9c', '#4f6a80', '#96aab0', '#a8432f', '#c4683a', '#d49a3a', '#6d7f56', '#8a3b4a', '#c9a9a0', '#39506a', '#b98f58', '#d8b8a2', '#5f7f7a',
] as const;
