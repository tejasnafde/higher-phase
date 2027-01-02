import { landmark } from '../landmark';
import type { Mason } from '../mason';

/** The west gate of the old walls of Pyongyang, Potongmun (founded in the sixth century, this house 1473, raised again after the war of 1950 to 1953): a base of granite with one arch, and a hall of two roofs. */
export default landmark({
  name: 'potong-gate', says: 'Potong Gate, Pyongyang: granite with one arch, a painted hall of two roofs', over: 2,
  base: { w: 34, d: 20, h: 20 },
  stands: [{ at: [125.7372, 39.0348], turn: 90, free: 46, ground: '#a8a292' }],
  make(m) {
    const S = '#bdb3a0', R = '#8a3f30', T = '#4a5054', n = m.near ? 5 : 1, k = m.near ? 10 : 3;
    for (const s of [0, 180]) m.within(0, 0, 0, s, (q) => { q.paint(S, 'stone').quad([-15, 0, 8], [-2.6, 0, 8], [-2.6, 3.4, 8], [-15, 3.4, 8]).quad([2.6, 0, 8], [15, 0, 8], [15, 3.4, 8], [2.6, 3.4, 8]); for (let i = 0; i < k; i += 1) { const at = (j: number): readonly [number, number] => { const t = Math.PI * (1 - j / k); return [Math.cos(t) * 2.6, 3.4 + Math.sin(t) * 2.4]; }, [x0, y0] = at(i), [x1, y1] = at(i + 1); q.quad([x0, y0, 8], [x1, y1, 8], [(x1 / 2.6) * 15, 7, 8], [(x0 / 2.6) * 15, 7, 8]).paint('#8f8676', 'stone', null, 0.7).quad([x1, y1, 8], [x0, y0, 8], [x0, y0, 0], [x1, y1, 0]).paint(S, 'stone'); } q.quad([15, 0, 8], [15, 0, -8], [15, 7, -8], [15, 7, 8]); });
    m.paint('#a59b88', 'stone').quad([-15, 7, 8], [15, 7, 8], [15, 7, -8], [-15, 7, -8]).paint(S, 'stone').parapet(0, 7, 0, 30, 16, 1.1, '#a59b88', 0.5);
    const roof = (y: number, w: number, d: number, tw: number, td: number, rise: number): void => { for (const [t, a, b, c, e] of [[0, w / 2, d / 2, tw / 2, td / 2], [90, d / 2, w / 2, td / 2, tw / 2], [180, w / 2, d / 2, tw / 2, td / 2], [270, d / 2, w / 2, td / 2, tw / 2]] as const) m.within(0, y, 0, t, (s) => { const up = (u: number): number => 1.1 * Math.abs(u) ** 3; for (let i = 0; i < n * 2; i += 1) { const u = -1 + i / n, v = -1 + (i + 1) / n; s.paint(T, 'tile').quad([u * a, up(u), b], [v * a, up(v), b], [v * c, rise, e], [u * c, rise, e]).paint('#3f7a68', 'boards').quad([v * a, up(v) - 0.1, b], [u * a, up(u) - 0.1, b], [u * c, -1.4, e], [v * c, -1.4, e]); } }); };
    const hall = (q: Mason, y: number, w: number, d: number, h: number): void => { q.paint(R, 'boards', { bay: 2.6, storey: h, w: 2, h: h * 0.66, sill: 0.5, pane: '#4a6f5f', frame: R as `#${string}`, edge: 0.16, panes: [4, 4] }).block(0, y, 0, w, h, d, 'du'); if (m.near) { q.paint(R); for (const z of [-d / 2 - 1, d / 2 + 1]) for (let i = 0; i <= 5; i += 1) q.block(-w / 2 - 0.6 + ((w + 1.2) * i) / 5, y, z, 0.45, h, 0.45, 'du'); } };
    hall(m, 7, 20, 9, 3.6); roof(10.8, 27, 16, 18, 8, 2.2); hall(m, 12.6, 17, 7.5, 2.4); roof(15.2, 24, 13.6, 16, 1, 4.2); m.paint('#d9d4c6', 'plaster').block(0, 19.2, 0, 16.4, 0.7, 0.8);
  },
});
