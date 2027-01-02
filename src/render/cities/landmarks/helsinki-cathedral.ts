import { landmark } from '../landmark';
import type { Front } from '../mason';

/** The cathedral over the Senate Square of Helsinki (Carl Ludvig Engel, died 1840): a white cross with four porches, a green dome, four small ones, and the great stair. */
export default landmark({
  name: 'helsinki-cathedral', says: 'The cathedral of Helsinki: a white cross, a green dome among four, the great stair',
  base: { w: 76, d: 92, h: 66 },
  stands: [{ at: [24.9522, 60.1704], turn: -18, free: 68, ground: '#a7a196' }],
  make(m, p) {
    const W = '#ece9df', G = '#6f9484', near = m.near, n = near ? 20 : 8, y0 = 9, win: Front = { bay: 5, storey: 14, w: 1.9, h: 7.5, sill: 3, pane: '#3b454b', frame: '#dcd8cc', edge: 0.14, panes: [2, 5], brow: 0.3 };
    // The stair down to the square, and the terrace it leads to.
    const s = near ? 14 : 3; for (let i = 0; i < s; i += 1) m.paint('#b9aea0', 'stone', null, 0.92 + (i % 2) * 0.06).box(-32, (y0 * i) / s, 28, 32, (y0 * (i + 1)) / s, 46 - (i * 16) / s, near ? 'dn' : 'dn');
    m.paint('#a89d90', 'stone').box(-38, 0, -46, 38, y0, 30);
    for (const x of [-32, 32]) m.paint('#c9a47c', 'plaster', { bay: 3, storey: 5, w: 1, h: 1.9, pane: '#3b454b' }).block(x, y0, 24, 9, 6, 9, 'du').paint('#5f6a66', 'sheet').hip(x, y0 + 6, 24, 9, 9, 2, 0.3);
    m.paint(W, 'plaster', win).block(0, y0, -8, 25, 16, 52, 'du').block(0, y0, -8, 52, 16, 25, 'du').paint(W, 'plaster', win).block(0, y0, -8, 38, 14, 38, 'du').paint('#8f9a94', 'sheet').quad([-19, y0 + 14, 11], [19, y0 + 14, 11], [19, y0 + 14, -27], [-19, y0 + 14, -27]);
    for (const t of [0, 90, 180, 270]) m.within(0, y0, -8, t, (q) => {
      // Six columns under a gable on every side.
      q.paint(W, 'plaster').box(-11.5, 0, 26, 11.5, 1, 31, 'dn').box(-11.8, 13.4, 24, 11.8, 16, 31.2, '').tri([-12, 16, 31], [12, 16, 31], [0, 21, 31]).paint(G, 'sheet').quad([-12.6, 15.8, 31.6], [0, 21.2, 31.6], [0, 21.2, 5], [-12.6, 15.8, 5]).quad([0, 21.2, 31.6], [12.6, 15.8, 31.6], [12.6, 15.8, 5], [0, 21.2, 5]);
      for (let i = 0; i < 6; i += 1) { const x = -10 + i * 4; q.paint(W, 'plaster').lathe(x, 1, 29.2, near ? [[1.15, 0], [1.15, 0.5], [0.95, 0.7], [0.82, 10.9], [1.2, 11.9], [1.2, 12.4]] : [[1, 0], [0.9, 12.4]], near ? 10 : 4); }
    });
    for (const x of [-15, 15]) for (const z of [-23, 7]) { m.paint(W, 'plaster', { bay: 2.6, storey: 6, w: 1, h: 3.6, arch: 1, pane: '#3b454b' }).lathe(x, y0 + 14, z, [[3.9, 0], [3.9, 6.6], [4.5, 7]], near ? 10 : 5).paint(G, 'sheet').dome(x, y0 + 21, z, 4.1, 5.6, near ? 10 : 5, near ? 4 : 2).paint('#d1a04a').lathe(x, y0 + 26.3, z, [[0.5, 0], [0.5, 0.8], [0.1, 1], [0, 3.4]], 4); }
    m.paint(W, 'plaster').block(0, y0 + 16, -8, 22, 5, 22).paint(W, 'plaster', { bay: 3.6, storey: 12, w: 1.5, h: 7, sill: 2, arch: 1, pane: '#3b454b', frame: '#dcd8cc', panes: [2, 4] }).lathe(0, y0 + 21, -8, [[9.6, 0], [9.6, 12]], n).paint(W, 'plaster').lathe(0, y0 + 33, -8, [[10.8, 0], [10.8, 1.2], [9.6, 1.2]], n);
    if (near) for (let i = 0; i < 16; i += 1) { const t = (i / 16) * 6.283; m.lathe(Math.cos(t) * 10.2, y0 + 21, -8 + Math.sin(t) * 10.2, [[0.5, 0], [0.44, 12]], 6); }
    m.paint(G, 'sheet').dome(0, y0 + 34.2, -8, 9.7, 12.4, n, near ? 7 : 3, 0.02).paint(W, 'plaster').lathe(0, y0 + 46, -8, [[1.7, 0], [1.7, 3.6], [2, 3.8]], near ? 10 : 5).paint(G, 'sheet').dome(0, y0 + 49.8, -8, 1.8, 2.2, near ? 10 : 5, 2).paint('#d1a04a').lathe(0, y0 + 51.8, -8, [[0.6, 0], [0.6, 1], [0.15, 1.2], [0, 5]], 4);
  },
});
