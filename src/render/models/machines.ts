// Tractors, trolleys and the combine. All of them face +z, the way they go.
import type { Model } from '../scatter';
import { Solid } from '../solid';

const TYRE = '#1d1b19';
const STEEL = '#8d8f8c';

function wheel(g: Solid, x: number, r: number, z: number, w: number, hub: string, sides: number): void {
  g.within(x, r, z, 0, (s) => {
    s.paint(TYRE, 'plain').lathe(0, -w / 2, 0, [[r * 0.55, 0], [r * 0.92, 0], [r, w * 0.14], [r, w * 0.86], [r * 0.92, w], [r * 0.55, w]], sides);
    s.paint(hub, 'enamel').lathe(0, -w / 2 + 0.02, 0, [[0, w * 0.2], [r * 0.56, w * 0.04]], sides).lathe(0, -w / 2, 0, [[r * 0.56, w * 0.94], [0, w * 0.8]], sides);
  }, 0, 90);
}

function driver(g: Solid, x: number, y: number, z: number): void {
  g.paint('#cfc6b0', 'plain').lathe(x, y, z, [[0.2, 0], [0.24, 0.35], [0.08, 0.58]], 7);
  g.paint('#7d5238', 'plain').lathe(x, y + 0.56, z, [[0.06, 0], [0.1, 0.12], [0.07, 0.24]], 6);
  g.paint('#a8432f', 'plain').lathe(x, y + 0.72, z, [[0.12, 0], [0.13, 0.1], [0, 0.17]], 7);
}

function tractor(g: Solid, z: number): void {
  g.within(0, 0, z, 0, (s) => {
    for (const k of [-1, 1]) { wheel(s, k * 0.82, 0.78, -0.75, 0.42, '#c9a23a', 14); wheel(s, k * 0.7, 0.42, 1.15, 0.24, '#c9a23a', 10); }
    s.paint('#ffffff', 'enamel', { tint: 1 });
    s.box(-0.33, 0.85, 0.2, 0.33, 1.42, 1.75, '').box(-0.36, 1.05, 1.75, 0.36, 1.36, 1.82, '');
    for (const k of [-1, 1]) s.sheet(6, 1, (u, v) => { const a = Math.PI * (0.05 + u * 0.75); return [k * 0.82 + (v - 0.5) * 0.46 * -1, 0.78 + Math.sin(a) * 0.93, -0.75 - Math.cos(a) * -0.93]; }, 2, 0.5);
    s.paint('#2c2d2c', 'enamel').box(-0.28, 0.55, -0.9, 0.28, 0.95, 1.5, '').box(-0.24, 0.95, -0.85, 0.24, 1.08, -0.4, '');
    s.paint(STEEL, 'enamel').bar([0.25, 1.4, 1.2], [0.25, 2.15, 1.2], 0.035, 6);
    s.bar([0, 1.35, 0.15], [0, 1.6, -0.1], 0.02, 5).paint('#22211f', 'plain').lathe(0, 1.6, -0.12, [[0.2, 0], [0.2, 0.03]], 10);
    driver(s, 0, 1.08, -0.62);
  });
}

function trolley(g: Solid, z: number, load: 'grain' | 'sacks'): void {
  g.within(0, 0, z, 0, (s) => {
    for (const k of [-1, 1]) for (const wz of [-1.1, 0.1]) wheel(s, k * 0.82, 0.45, wz, 0.26, '#6a6a66', 10);
    s.paint('#4a4a46', 'enamel').box(-0.12, 0.62, 1.9, 0.12, 0.75, 3.1, '').box(-1.0, 0.75, -2.1, 1.0, 0.92, 1.95, '');
    s.paint('#ffffff', 'enamel', { tint: 1 }).box(-1.12, 0.92, -2.1, -1.05, 1.62, 1.95, '').box(1.05, 0.92, -2.1, 1.12, 1.62, 1.95, '').box(-1.05, 0.92, -2.1, 1.05, 1.62, -2.04, '').box(-1.05, 0.92, 1.89, 1.05, 1.62, 1.95, '');
    s.paint('#e4ded0', 'enamel').box(-1.14, 1.2, -2.12, 1.14, 1.3, 1.97, 'ud');
    if (load === 'grain') {
      s.paint('#cda366', 'grain').sheet(6, 8, (u, v) => {
        const e = Math.sin(Math.PI * Math.min(1, Math.max(0, u))) ** 0.7 * Math.sin(Math.PI * v) ** 0.55;
        return [(u - 0.5) * 2.1, 1.5 + e * 0.62, 1.89 - v * 3.93];
      }, 2.1, 4);
    } else {
      s.paint('#b08a57', 'sackwall').box(-1.02, 0.95, -2.0, 1.02, 2.15, 1.85, 'd');
    }
  });
}

/** The same from a few hundred metres: boxes in the right colours. */
function distant(load: 'grain' | 'sacks', pulled: boolean): Solid {
  const g = new Solid();
  const z = pulled ? -0.9 : 0;
  g.paint(TYRE, 'plain').box(-0.9, 0, z - 1.6, 0.9, 0.8, z + 0.6, 'ud');
  g.paint('#ffffff', 'enamel', { tint: 1 }).box(-1.12, 0.8, z - 2.1, 1.12, 1.6, z + 1.95, 'd');
  g.paint(load === 'grain' ? '#cda366' : '#b08a57', load === 'grain' ? 'grain' : 'sackwall').box(-0.8, 1.6, z - 1.6, 0.8, load === 'grain' ? 1.95 : 2.15, z + 1.4);
  if (!pulled) return g;
  g.paint(TYRE, 'plain').box(-1.03, 0, 2.05, -0.6, 1.5, 3.6).box(0.6, 0, 2.05, 1.03, 1.5, 3.6).box(-0.8, 0, 4.35, 0.8, 0.8, 5.1);
  g.paint('#ffffff', 'enamel', { tint: 1 }).box(-0.36, 0.8, 3.7, 0.36, 1.42, 5.4);
  g.paint('#cfc6b0', 'plain').block(0, 1.0, 2.95, 0.42, 0.9, 0.4);
  return g;
}
const trailed = (near: Solid, far: Solid): Model => ({ finish: 'solid', small: true, shade: 1, lods: [{ geometry: near.build(), until: 230 }, { geometry: far.build(), until: 1500 }] });

/** Machines by name. */
export const MACHINES = {
  grainTrolley: (): Model => {
    const g = new Solid();
    tractor(g, 3.6);
    trolley(g, -0.9, 'grain');
    return trailed(g, distant('grain', true));
  },
  sackTrolley: (): Model => {
    const g = new Solid();
    tractor(g, 3.6);
    trolley(g, -0.9, 'sacks');
    return trailed(g, distant('sacks', true));
  },
  parkedTrolley: (): Model => {
    const g = new Solid();
    trolley(g, 0, 'grain');
    return trailed(g, distant('grain', false));
  },
  /** A tractor with a seed drill: a hopper across the whole width, and the discs that open the furrows. */
  seedDrill: (): Model => {
    const g = new Solid();
    tractor(g, 1.2);
    g.paint('#2f6d4f', 'enamel').box(-1.15, 0.75, -2.3, 1.15, 1.25, -1.75);
    g.paint('#cfc6b0', 'plain').box(-1.2, 0.5, -2.5, 1.2, 0.6, -2.4).box(-0.06, 0.45, -1.8, 0.06, 0.58, -0.6);
    g.paint('#4a4540', 'plain');
    for (let i = 0; i < 9; i += 1) g.box(-1.1 + i * 0.27, 0.05, -2.52, -1.04 + i * 0.27, 0.75, -2.3);
    const far = new Solid();
    tractor(far, 1.2);
    far.paint('#2f6d4f', 'enamel').box(-1.15, 0.5, -2.4, 1.15, 1.25, -1.75);
    return trailed(g, far);
  },
  /** The combine that goes from farm to farm in April. */
  combine: (): Model => {
    const g = new Solid();
    for (const k of [-1, 1]) { wheel(g, k * 1.35, 0.85, 0.7, 0.6, '#c9a23a', 14); wheel(g, k * 1.1, 0.48, -2.6, 0.32, '#c9a23a', 10); }
    g.paint('#ffffff', 'enamel', { tint: 1 });
    g.box(-1.2, 0.95, -3.2, 1.2, 2.5, 1.2, '').box(-1.05, 2.5, -2.2, 1.05, 3.15, 0.1, '');
    g.quad([-1.1, 1.2, -3.2], [1.1, 1.2, -3.2], [1.1, 0.8, -4.3], [-1.1, 0.8, -4.3]).quad([1.1, 2.3, -3.2], [-1.1, 2.3, -3.2], [-1.1, 0.95, -4.3], [1.1, 0.95, -4.3]);
    g.paint('#dcd6c6', 'enamel').box(-1.22, 1.6, -3.0, 1.22, 1.85, 1.0, 'udns');
    // The cab is a platform with a shade over it.
    g.paint('#3a3b39', 'enamel').box(-0.9, 2.3, 1.2, 0.9, 2.4, 2.4, '');
    for (const x of [-0.85, 0.85]) for (const z of [1.3, 2.3]) g.bar([x, 2.4, z], [x, 4.1, z], 0.03, 4);
    g.paint('#c2b28c', 'tarp').box(-1, 4.1, 1.1, 1, 4.16, 2.5, '');
    driver(g, 0, 2.75, 1.6);
    // Feeder and header, four metres wide, with the reel.
    g.paint('#ffffff', 'enamel', { tint: 1 }).beam([0, 1.5, 1.3], [0, 0.6, 3.0], 1.1, 0.6);
    g.box(-2.15, 0.2, 2.9, 2.15, 0.9, 3.2, '').box(-2.2, 0.2, 2.9, -2.1, 1.0, 4.4, '').box(2.1, 0.2, 2.9, 2.2, 1.0, 4.4, '');
    g.paint('#55564f', 'enamel').quad([-2.1, 0.2, 4.3], [2.1, 0.2, 4.3], [2.1, 0.3, 3.2], [-2.1, 0.3, 3.2]);
    g.paint('#c23a2a', 'enamel');
    for (let i = 0; i < 6; i += 1) {
      const a = (i / 6) * Math.PI * 2;
      g.beam([-2.05, 1.05 + Math.sin(a) * 0.5, 4.0 + Math.cos(a) * 0.5], [2.05, 1.05 + Math.sin(a) * 0.5, 4.0 + Math.cos(a) * 0.5], 0.09, 0.05);
    }
    g.paint(STEEL, 'enamel').bar([1.15, 2.6, -1.4], [3.2, 3.5, -1.4], 0.14, 7).bar([-0.6, 3.1, -0.5], [-0.6, 3.8, -0.5], 0.07, 6);
    return { finish: 'solid', small: true, lods: [{ geometry: g.build(), until: 3500 }] };
  },
  bullockCart: (): Model => {
    const g = new Solid();
    for (const k of [-1, 1]) wheel(g, k * 0.85, 0.7, -0.6, 0.16, '#7d5f41', 12);
    g.paint('#7d5f41', 'wood').box(-0.8, 0.8, -1.9, 0.8, 0.92, 0.8, '').bar([-0.4, 0.86, 0.8], [0, 1.15, 3.0], 0.05, 5).bar([0.4, 0.86, 0.8], [0, 1.15, 3.0], 0.05, 5);
    g.paint('#c2a85a', 'straw').sheet(8, 6, (u, v) => [(u - 0.5) * 2.5 * (0.75 + 0.25 * Math.sin(v * Math.PI)), 0.92 + Math.sin(u * Math.PI) ** 0.5 * Math.sin(v * Math.PI) ** 0.5 * 1.7, 0.9 - v * 3], 3, 3);
    for (const k of [-1, 1]) {
      g.paint('#d8cfbd', 'plain').sheet(7, 7, (u, v) => {
        const a = v * Math.PI * 2;
        const e = Math.sqrt(Math.max(0, 1 - Math.abs(u * 2 - 1) ** 3));
        return [k * 0.55 + Math.cos(a) * 0.32 * e, 1.08 + Math.sin(a) * 0.36 * e + (u < 0.4 ? 0.1 : 0), 3.4 - u * 1.9];
      }, 2, 2);
      g.bar([k * 0.55, 1.25, 3.2], [k * 0.55, 1.35, 3.8], 0.18, 6, 0.1);
      for (const [a, b] of [[-0.16, 1.75], [0.16, 1.75], [-0.16, 3.1], [0.16, 3.1]] as const) g.bar([k * 0.55 + a, 0, b], [k * 0.55 + a, 0.9, b], 0.05, 5, 0.09);
      g.paint('#4b443d', 'plain').bar([k * 0.55 - 0.08, 1.5, 3.6], [k * 0.55 - 0.2, 1.95, 3.55], 0.03, 4, 0.01).bar([k * 0.55 + 0.08, 1.5, 3.6], [k * 0.55 + 0.2, 1.95, 3.55], 0.03, 4, 0.01);
    }
    driver(g, 0, 0.92, 0.7);
    return { finish: 'solid', small: true, lods: [{ geometry: g.build(), until: 1500 }] };
  },
} as const;
export type MachineName = keyof typeof MACHINES;
/** Paint of tractors and trolleys. */
export const LIVERY = ['#b3231d', '#2f5f8a', '#c25a1e', '#2f6d4f', '#a3121a'] as const;
