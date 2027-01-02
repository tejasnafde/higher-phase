import { landmark } from '../landmark';
import type { Mason } from '../mason';

/** The temple of Migjid Janraisig at Gandan, Ulaanbaatar (1913): white walls that lean in, and green tiled roofs one over the other with lifted corners. */
export default landmark({
  name: 'gandan', says: 'Gandan, Ulaanbaatar: white battered walls, tiled roofs with lifted corners', over: 3,
  base: { w: 32, d: 28, h: 40 },
  stands: [{ at: [106.8950, 47.9222], turn: 0, free: 90, ground: '#b5a78a', inks: { roof: ['#4f7a5c'] } }],
  make(m, p) {
    const n = m.near ? 4 : 1, roof = (q: Mason, y: number, w: number, d: number, top: number, rise: number, lift: number): void => {
      for (const [t, a, b, c] of [[0, w / 2, d / 2, top / 2], [90, d / 2, w / 2, (top * d) / w / 2], [180, w / 2, d / 2, top / 2], [270, d / 2, w / 2, (top * d) / w / 2]] as const) q.within(0, y, 0, t, (s) => {
        const bb = (b * top) / w, low = (u: number): number => lift * Math.abs(u) ** 3;
        for (let i = 0; i < n * 2; i += 1) { const u = -1 + i / n, v = -1 + (i + 1) / n; s.paint('roof', 'tile').quad([u * a, low(u), b], [v * a, low(v), b], [v * c, rise, bb], [u * c, rise, bb]); if (m.near) s.paint('#8f2f26').quad([u * a, low(u) - 0.7, b - 0.5], [v * a, low(v) - 0.7, b - 0.5], [v * a, low(v), b], [u * a, low(u), b]).paint('#3c3a36').quad([v * a, low(v) - 0.7, b - 0.5], [u * a, low(u) - 0.7, b - 0.5], [u * c, -1.2, bb], [v * c, -1.2, bb]); }
      });
    };
    const win = { bay: 4.4, storey: 6, w: 1.5, h: 2.6, sill: 1.8, pane: '#3a2f2a', frame: '#8f2f26', edge: 0.25, panes: [2, 3], brow: 0.3 } as const, a = p.w / 2 - 2.5, b = p.d / 2 - 2.5;
    m.paint('#b6ab98', 'stone').box(-p.w / 2, 0, -p.d / 2, p.w / 2, 1.2, p.d / 2);
    for (const t of [0, 90, 180, 270]) { const l = t % 180 ? b : a, o = t % 180 ? a : b; m.within(0, 1.2, 0, t, (q) => q.paint('#e9e3d5', 'plaster', win).quad([-l, 0, o], [l, 0, o], [l - 1, 12, o - 1], [-l + 1, 12, o - 1]).paint('#8f2f26', 'boards').quad([-l + 1, 12, o - 1], [l - 1, 12, o - 1], [l - 1, 14, o - 1], [-l + 1, 14, o - 1])); }
    roof(m, 15.2, p.w - 2, p.d - 2, 20, 3.4, 1.2);
    m.paint('#a5372b', 'boards', { bay: 2.6, storey: 5, w: 1.6, h: 3, sill: 1, pane: '#4d3a2c', frame: '#d1a04a', edge: 0.14, panes: [3, 4] }).block(0, 18, 0, 19, 6.4, 16, 'du'); roof(m, 24.6, 25, 22, 15, 3.2, 1.3);
    m.paint('#a5372b', 'boards', { bay: 2.6, storey: 4.5, w: 1.6, h: 2.6, sill: 1, pane: '#4d3a2c', frame: '#d1a04a', edge: 0.14, panes: [3, 4] }).block(0, 27.4, 0, 13.5, 5, 11.5, 'du'); roof(m, 32.6, 19, 16.5, 3, 5, 1.3);
    m.paint('#d1a04a').lathe(0, 37.4, 0, [[1, 0], [0.5, 1], [0.9, 1.6], [0, 3.4]], m.near ? 8 : 4);
    if (m.near) { m.paint('#8f2f26'); for (const x of [-4, -1.4, 1.4, 4]) m.block(x, 1.2, b + 1.2, 0.5, 5, 0.5); m.paint('roof', 'tile').hip(0, 6.2, b + 0.9, 10, 4, 1.8, 0.6); m.paint('#d1a04a').lathe(0, 15, b + 1, [[0.9, 0], [0.9, 1.6], [0, 1.8]], 8); }
  },
});
