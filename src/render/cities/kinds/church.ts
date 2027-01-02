import { kind } from '../kind';

/** A church of a quarter, by its tower: a needle in the north, two square towers in the south, a dome on a drum in the east. */
export default kind({
  name: 'church', says: 'A church of a quarter: one steep spire, two towers, or domes', size: 'block', stiff: true, over: 1.5,
  base: { w: 18, d: 36, top: 'spire' as 'spire' | 'towers' | 'domes' | 'gable', high: 44, of: 'brick' as 'brick' | 'plaster' | 'stone' },
  make(m, p) {
    const a = p.w / 2, b = p.d / 2, H = p.high, win = { bay: 4, storey: 10, w: 1.3, h: 5.4, sill: 2.2, pane: '#323a42', frame: '#cfc6b2', edge: 0.14, panes: [2, 4], arch: 1 } as const, z0 = b - 7;
    if (!m.near) {
      m.paint('wall', p.of, win).box(-a, 0, -b, a, 10, z0, 'dus').paint('roof', 'sheet').within(0, 10, (z0 - b) / 2, 90, (q) => q.gable(0, 0, 0, z0 + b, p.w, p.w * 0.5, 0.4, () => q.paint('wall', p.of)));
      const trunk = (x: number, z: number, w: number, h: number): void => { m.paint('wall', p.of, { ...win, bay: w, storey: h / 3, w: w * 0.28, h: h * 0.17, sill: h * 0.08 }).block(x, 0, z, w, h, w, 'du'); };
      if (p.top === 'spire') { trunk(0, b - 3.5, 7, H * 0.55); m.paint('roof', 'sheet').lathe(0, H * 0.55, b - 3.5, [[4.9, 0], [0, H * 0.45]], 4, 0.125, 1.125, true); } else if (p.top === 'towers') { for (const s of [-1, 1]) trunk(s * (a - 2.2), b - 2.5, 5, H * 0.84); m.tri([-a, 15, b - 1], [a, 15, b - 1], [0, 19, b - 1]); } else if (p.top === 'domes') { trunk(0, b - 3.5, 6.5, H * 0.6); m.paint('accent', 'sheet').lathe(0, H * 0.6, b - 3.5, [[3, 0], [0, 5]], 4); } else m.paint('wall', p.of, win).box(-a, 0, z0, a, 11, b, 'dun').tri([-a, 11, b], [a, 11, b], [0, 11 + p.w * 0.6, b]);
      return;
    }
    m.paint('wall', p.of, win).box(-a, 0, -b, a, 10, z0, 'du').paint('roof', 'sheet').within(0, 10, (z0 - b) / 2, 90, (q) => q.gable(0, 0, 0, z0 + b, p.w, p.w * 0.5, 0.4, () => q.paint('wall', p.of)));
    const tower = (x: number, z: number, w: number, h: number): void => { m.paint('wall', p.of, { ...win, bay: w, storey: h / 3, w: w * 0.28, h: h * 0.17, sill: h * 0.08 }).block(x, 0, z, w, h, w, 'd'); };
    if (p.top === 'spire') { tower(0, b - 3.5, 7, H * 0.55); m.paint('roof', 'sheet').lathe(0, H * 0.55, b - 3.5, [[4.9, 0], [3.2, H * 0.08], [0, H * 0.45]], m.near ? 8 : 4, 0.125, 1.125, true); } else if (p.top === 'towers') { m.paint('wall', p.of, win).box(-a, 0, z0, a, 15, b - 1, 'dn'); for (const s of [-1, 1]) { tower(s * (a - 2.2), b - 2.5, 5, H * 0.72); m.paint('trim', 'plaster').dome(s * (a - 2.2), H * 0.72, b - 2.5, 2.4, H * 0.13, m.near ? 8 : 5, 2).lathe(s * (a - 2.2), H * 0.84, b - 2.5, [[0.5, 0], [0.4, 1.4], [0, 3]], 4); } m.tri([-a + 4, 15, b - 1], [a - 4, 15, b - 1], [0, 19, b - 1]); } else if (p.top === 'domes') {
      tower(0, b - 3.5, 6.5, H * 0.5); const onion = (x: number, y: number, z: number, r: number): void => { m.paint('wall', 'plaster').lathe(x, y, z, [[r * 0.72, 0], [r * 0.72, r * 1.5]], m.near ? 8 : 4).paint('accent', 'sheet').lathe(x, y + r * 1.5, z, [[r * 0.72, 0], [r, r * 0.5], [r * 0.72, r * 1.15], [r * 0.2, r * 1.8], [0, r * 2.4]], m.near ? 9 : 4); }; onion(0, H * 0.5, b - 3.5, 2.4); onion(0, 14, -b * 0.4, 4); if (m.near) for (const [x, z] of [[-5, -1], [5, -1], [-5, 1], [5, 1]] as const) onion(x, 11, -b * 0.4 + z * 5, 1.8);
    } else { m.paint('wall', p.of, win).box(-a, 0, z0, a, 11, b, 'dun').tri([-a, 11, b], [a, 11, b], [0, 11 + p.w * 0.6, b]); m.paint('trim', 'plaster').block(0, 11 + p.w * 0.5, b - 0.5, 2.4, 4, 1); }
    if (m.near) m.paint('#4a3526', 'boards').quad([-1.3, 0, b - (p.top === 'towers' ? 0.95 : -0.05)], [1.3, 0, b - (p.top === 'towers' ? 0.95 : -0.05)], [1.3, 3.8, b - (p.top === 'towers' ? 0.95 : -0.05)], [-1.3, 3.8, b - (p.top === 'towers' ? 0.95 : -0.05)]);
  },
});
