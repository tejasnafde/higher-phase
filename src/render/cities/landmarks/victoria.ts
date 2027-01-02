import { landmark } from '../landmark';
import type { Front, Mason } from '../mason';

/** Victoria Terminus, Bombay (Frederick William Stevens, died 1900), now Chhatrapati Shivaji Maharaj Terminus: pointed arches, turrets, a ribbed dome over the stairs, and the train sheds behind. */
export default landmark({
  name: 'victoria', says: 'The great terminus of Mumbai: a court, turrets, a ribbed dome, train sheds',
  base: { w: 100, d: 170, h: 58 },
  stands: [{ at: [72.8356, 18.9402], turn: 75, free: 105, ground: '#a79c88' }],
  make(m, p) {
    const S = '#b99a6c', L = '#d8c6a0', R = '#7f4a38', near = m.near, k = near ? 10 : 5, b = p.d / 2, win: Front = { bay: 4, storey: 6.6, w: 2.3, h: 4.6, sill: 0.8, pane: '#39393a', frame: '#d8c6a0', edge: 0.16, panes: [2, 3], arch: 0.95, band: 0.5, brow: 0.2 };
    const turret = (q: Mason, x: number, y: number, z: number, r: number, h: number): void => { q.paint(S, 'stone').lathe(x, y, z, [[r, 0], [r, h], [r * 1.25, h + 0.3], [r * 1.25, h + 0.9]], near ? 8 : 4).paint(L, 'stone').lathe(x, y + h + 0.9, z, [[r * 1.2, 0], [r * 0.5, r * 2.2], [0, r * 4]], near ? 8 : 4); };
    // The head building: two wings that hold a court, with the stairs and the dome between.
    const wing = (x0: number, x1: number, z0: number, z1: number, h: number): void => { m.paint(S, 'stone', win).box(x0, 0, z0, x1, h, z1, 'du').paint(L, 'stone').box(x0 - 0.4, h, z0 - 0.4, x1 + 0.4, h + 1.4, z1 + 0.4, 'd').paint(R, 'tile').hip((x0 + x1) / 2, h + 1.4, (z0 + z1) / 2, x1 - x0 - 2, z1 - z0 - 2, 5, 0); };
    wing(-50, -33, b - 42, b, 21); wing(33, 50, b - 42, b, 21); wing(-34, 34, b - 42, b - 22, 21);
    for (const s of [-1, 1]) {
      m.within(s * 41.5, 21, b - 0.2, 0, (q) => q.paint(S, 'stone').tri([-7, 1, 0.4], [7, 1, 0.4], [0, 11, 0.4]).tri([7, 1, 0.2], [-7, 1, 0.2], [0, 11, 0.2]).paint('#39393a').lathe(0, 4.4, 0.45, [[0, 0]], 3));
      for (const x of [34, 49]) { turret(m, s * x, 0, b - 0.6, 1.6, 27); turret(m, s * x, 0, b - 41, 1.4, 25); }
      turret(m, s * 12, 0, b - 21, 1.8, 30); turret(m, s * 22, 0, b - 21.4, 1.3, 25);
    }
    if (near) { // the arcade before the court, and the porch for carriages
      m.paint(L, 'stone', { bay: 4.4, storey: 7, w: 3.2, h: 5.6, sill: 0, pane: '#4a4038', frame: '#d8c6a0', edge: 0.2, panes: [1, 1], arch: 0.9 }).box(-33, 0, b - 22, 33, 7, b - 17, 'd').paint(S, 'stone', win).box(-6.5, 0, b - 17, 6.5, 9, b - 6, 'd').paint(L, 'stone').gable(0, 9, b - 11.5, 11, 13, 4, 0.4, () => m.paint(L, 'stone'));
      m.paint('#6f7f45', 'leaf').box(-26, 0, b - 15, -10, 0.5, b - 3).box(10, 0, b - 15, 26, 0.5, b - 3);
    }
    m.paint(S, 'stone', { ...win, bay: 5 }).block(0, 0, b - 30, 22, 29, 20, 'du').paint(L, 'stone').block(0, 29, b - 30, 23.5, 1.6, 21.5);
    for (const x of [-10.5, 10.5]) for (const z of [-39.5, -20.5]) turret(m, x, 29, b + z, 1.5, 7);
    m.paint(S, 'stone', { bay: 3.4, storey: 8, w: 1.8, h: 5.6, sill: 1, pane: '#39393a', frame: '#d8c6a0', arch: 1, panes: [2, 3] }).lathe(0, 30.6, b - 30, [[8.4, 0], [8.4, 7.5]], 8, 0.0625, 1.0625, true);
    m.paint(L, 'stone').lathe(0, 38.1, b - 30, [[9, 0], [9, 0.9], [8, 0.9]], k); m.paint('#8f8a78', 'stone').dome(0, 39, b - 30, 7.9, 11.5, k, near ? 5 : 2, 0.06);
    if (near) { m.paint(L, 'stone'); for (let i = 0; i < 8; i += 1) { const t = (i / 8) * 6.283; for (let j = 0; j < 4; j += 1) { const at = (u: number): readonly [number, number, number] => [Math.cos(t) * 8.1 * Math.cos(u), 39 + 11.7 * Math.sin(u), b - 30 + Math.sin(t) * 8.1 * Math.cos(u)]; m.beam(at(j * 0.38), at((j + 1) * 0.38), 0.5); } } }
    m.paint(L, 'stone').lathe(0, 50, b - 30, [[1.6, 0], [1.6, 2.4], [0, 4.6]], near ? 8 : 4).block(0, 54, b - 30, 0.9, 3.8, 0.7);
    // The long side along the street, and the sheds over the trains.
    m.paint(S, 'stone', win).box(-50, 0, -b, -38, 15, b - 42, 'du').paint(R, 'tile').gable(-44, 15, -b / 2 + (b - 42) / 2, 12, 2 * b - 42, 4, 0.5);
    for (let i = 0; i < 3; i += 1) { const x = -24 + i * 26, z0 = -b, z1 = b - 44; m.paint('#8f8b80', 'sheet').quad([x - 13, 9, z1], [x, 15, z1], [x, 15, z0], [x - 13, 9, z0]).quad([x, 15, z1], [x + 13, 9, z1], [x + 13, 9, z0], [x, 15, z0]); if (near) { m.paint('#4d5f66', 'glass').quad([x - 3, 13.8, z1], [x - 0.2, 15.1, z1], [x - 0.2, 15.1, z0], [x - 3, 13.8, z0]); m.paint('#5a5650'); for (let z = z0 + 4; z < z1; z += 12) m.block(x - 13, 0, z, 0.5, 9, 0.5); } m.paint('#6b5a48', 'boards').tri([x - 13, 9, z0], [x, 15, z0], [x + 13, 9, z0]); }
  },
});
