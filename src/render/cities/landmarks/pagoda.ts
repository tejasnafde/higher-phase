import { landmark } from '../landmark';
import type { Mason } from '../mason';

/** A temple of the old low town of Tokyo in the manner of the seventeenth century: a red gate, a great tiled hall, a pagoda of five roofs. After the type, not after the rebuilding of one of them. */
export default landmark({
  name: 'pagoda', says: 'A temple of old Tokyo: a red gate, a great tiled hall, five roofs one over the other', over: 3,
  base: { w: 84, d: 96, h: 52 },
  stands: [{ at: [139.7957, 35.7146], turn: 0, free: 62, ground: '#b3ab9a' }],
  make(m, p) {
    const near = m.near, n = near ? 4 : 1, T = '#6a7177', R = '#a83a2c', W = '#e6dfcf';
    /** A roof with four sides that lift at the corners. */
    const roof = (q: Mason, x: number, y: number, z: number, w: number, d: number, tw: number, td: number, rise: number, lift: number): void => { for (const [t, a, b, c, e] of [[0, w / 2, d / 2, tw / 2, td / 2], [90, d / 2, w / 2, td / 2, tw / 2], [180, w / 2, d / 2, tw / 2, td / 2], [270, d / 2, w / 2, td / 2, tw / 2]] as const) q.within(x, y, z, t, (s) => { const up = (u: number): number => lift * Math.abs(u) ** 3; for (let i = 0; i < n * 2; i += 1) { const u = -1 + i / n, v = -1 + (i + 1) / n, k = 0.5, mid = rise * 0.36; if (near) s.paint(T, 'tile').quad([u * a, up(u), b], [v * a, up(v), b], [v * (a * (1 - k) + c * k), mid + up(v) * 0.3, b * (1 - k) + e * k], [u * (a * (1 - k) + c * k), mid + up(u) * 0.3, b * (1 - k) + e * k]).quad([u * (a * (1 - k) + c * k), mid + up(u) * 0.3, b * (1 - k) + e * k], [v * (a * (1 - k) + c * k), mid + up(v) * 0.3, b * (1 - k) + e * k], [v * c, rise, e], [u * c, rise, e]).paint(R, 'boards', null, 0.8).quad([v * a, up(v) - 0.05, b], [u * a, up(u) - 0.05, b], [u * c, -0.9, e], [v * c, -0.9, e]); else s.paint(T, 'tile').quad([u * a, up(u), b], [v * a, up(v), b], [v * c, rise, e], [u * c, rise, e]); } }); };
    const bays = { bay: 2.6, storey: 4, w: 1.7, h: 2.7, sill: 0.3, pane: '#57402e', frame: R as `#${string}`, edge: 0.14, panes: [2, 3] } as const;
    m.paint('#b3ab9a', 'stone').box(-20, 0, -38, 20, 2.2, -4).paint(R, 'boards', bays).block(0, 2.2, -21, 32, 8, 26, 'du'); roof(m, 0, 10, -21, 44, 38, 30, 12, 7, 1.6);
    m.paint(T, 'tile').within(0, 17, -21, 0, (q) => { q.quad([-16, 0, 6.5], [16, 0, 6.5], [16, 9, 0], [-16, 9, 0]).quad([16, 0, -6.5], [-16, 0, -6.5], [-16, 9, 0], [16, 9, 0]).paint(W, 'plaster').tri([14.5, 0, 6], [14.5, 0, -6], [14.5, 8.4, 0]).tri([-14.5, 0, -6], [-14.5, 0, 6], [-14.5, 8.4, 0]).paint('#565c61').block(0, 8.8, 0, 32.6, 1, 1); });
    // The gate: two storeys on red posts, with one paper lantern.
    m.paint(R, 'boards'); for (const x of [-9, -3.4, 3.4, 9]) for (const z of [34, 41]) m.block(x, 0, z, 0.9, 7, 0.9, 'du'); m.paint(R, 'boards', null, 0.85).box(-9.4, 0, 35, -3.4, 6.4, 40).box(3.4, 0, 35, 9.4, 6.4, 40).paint(W, 'plaster', { ...bays, storey: 5, h: 2.6, sill: 1.4 }).block(0, 8, 37.5, 19, 5, 8, 'du').paint(R, 'rail').block(0, 7, 37.5, 22, 1.3, 11, 'u'); roof(m, 0, 12.6, 37.5, 27, 16, 17, 1, 5.6, 1.2); m.paint('#c2452f').lathe(0, 2.6, 41, [[0.9, 0], [1.5, 0.5], [1.5, 3], [0.9, 3.5]], near ? 10 : 5);
    // The pagoda.
    for (let i = 0; i < 5; i += 1) { const w = 9 - i * 0.9, y = 3 + i * 6; if (i === 0) m.paint('#b3ab9a', 'stone').block(-30, 0, 6, 15, 3, 15); m.paint(i % 2 ? R : W, 'boards', bays).block(-30, y, 6, w, 4.2, w, 'du').paint(R, 'rail').block(-30, y, 6, w + 1.8, 0.9, w + 1.8, 'u'); roof(m, -30, y + 4.2, 6, w + 7, w + 7, w * 0.82, w * 0.82, 2.3, 0.8); }
    m.paint(T, 'tile').hip(-30, 35, 6, 5, 5, 2.4, 0).paint('#b59a5c').beam([-30, 36, 6], [-30, 50, 6], 0.35); if (near) for (let i = 0; i < 8; i += 1) m.lathe(-30, 40 + i * 1.05, 6, [[0.95 - i * 0.05, 0], [0.95 - i * 0.05, 0.25]], 8);
  },
});
