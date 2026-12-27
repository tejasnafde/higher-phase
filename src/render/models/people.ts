// People at work. Small figures, but figures: a loader with a sack on his back,
// a woman with a sickle, someone on a string bed. Clothes take the colour of
// each one. Headcloths and scarves are what people wear in the sun here, on
// every trade alike; nothing worn marks a class.
import type { Model } from '../scatter';
import { Solid } from '../solid';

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

const person = (pose: Pose, wear: Wear): Model => ({
  finish: 'solid', small: true, shade: 2,
  lods: [{ geometry: figure(pose, wear, true).build(), until: 130 }, { geometry: figure(pose, wear, false).build(), until: 330 }, { geometry: mark(pose, wear).build(), until: 950 }],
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
