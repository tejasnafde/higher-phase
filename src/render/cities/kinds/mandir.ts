import { kind } from '../kind';

/** The temple of a quarter in the north: a porch, a hall, and over the shrine a tower that bends inward to its ribbed crown, painted in white, pink or saffron. */
export default kind({
  name: 'mandir', says: 'A temple of the north: a porch, a hall, a tower that bends in to a ribbed crown, a small flag', size: 'block', over: 1,
  base: { w: 9, d: 16, high: 15 },
  make(m, p) {
    const a = p.w / 2, b = p.d / 2, s = a * 0.92, z = -b + a, k = m.near ? [[1, 0], [0.97, 0.2], [0.84, 0.46], [0.6, 0.72], [0.34, 0.92]] as const : [[1, 0], [0.84, 0.46], [0.34, 0.92]] as const, H = p.high - 4;
    m.paint('wall', 'plaster').box(-s, 0, z - s, s, 4, z + s, m.near ? 'd' : 'dun').within(0, 4, z, 0, (q) => q.lathe(0, 0, 0, k.map(([r, y]) => [r * s * 1.3, y * H] as const), m.near ? 8 : 4, 0.125, 1.125, true));
    m.paint('trim', 'plaster', { bay: 2.4, storey: 3.6, w: 1.5, h: 2.7, sill: 0.3, arch: 1, pane: '#5a4a40', edge: 0.1, panes: [1, 1] }).box(-a, 0, z + s, a, 3.8, b, m.near ? 'dun' : 'dunw').paint('#c9bda6', 'stone').quad([-a, 3.8, b], [a, 3.8, b], [a, 3.8, z + s], [-a, 3.8, z + s]);
    if (!m.near) return;
    m.paint('accent', 'plaster').lathe(0, 4 + H * 0.92, z, [[s * 0.3, 0], [s * 0.55, 0.5], [s * 0.5, 1], [s * 0.15, 1.3]], 10).paint('#c9a24a').lathe(0, 5.3 + H * 0.92, z, [[0.2, 0], [0.35, 0.4], [0, 1.1]], 6).paint('#c8642c').leaf([0, p.high + 1, z], [0, p.high + 2.6, z], [1.5, p.high + 2, z], [1.5, p.high + 2, z]);
    for (const t of [0, 90, 180, 270]) m.within(0, 4, z, t, (q) => q.paint('trim', 'plaster').tri([-s * 0.5, 0.2, s * 1.02], [s * 0.5, 0.2, s * 1.02], [0, H * 0.6, s * 0.92]));
    m.paint('accent', 'plaster').parapet(0, 3.8, (b + z + s) / 2, p.w, b - z - s, 0.6, '#c9bda6', 0.2).paint('#c9bda6', 'stone').block(0, 0, b + 0.4, 4, 0.5, 0.9, '');
  },
});
