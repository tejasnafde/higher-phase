import { kind } from '../kind';

/** The gurdwara of a village or a quarter: a white hall on a plinth, a ribbed dome that is a little wider above its neck, a small domed pavilion at each corner, and the flag in saffron on its tall pole. Its kitchen feeds whoever comes. */
export default kind({
  name: 'gurdwara', says: 'A gurdwara: a white hall, a ribbed dome, a pavilion at each corner, the flag on its pole', size: 'block', over: 1.8,
  base: { w: 24, d: 26, high: 8 },
  make(m, p) {
    const a = p.w / 2 - 2, b = p.d / 2 - 3, h = 1 + p.high, white = '#e9e5da' as const, dome = (x: number, y: number, z: number, r: number, k: number): void => { m.paint(white, 'plaster').lathe(x, y, z, [[r * 0.9, 0], [r * 1.06, r * 0.45], [r * 0.9, r * 1], [r * 0.45, r * 1.4], [0, r * 1.75]], k); };
    m.paint(white, 'plaster', { bay: 3, storey: p.high / 2, w: 1.5, h: p.high / 2 - 1.3, sill: 0.5, arch: 1, pane: '#50606a', frame: '#c9b88c', edge: 0.12, panes: [2, 2] }).box(-a, 1, -b, a, h, b, 'du').paint('#d9d3c4', 'stone').quad([-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]);
    if (!m.near) { m.paint(white, 'plaster').lathe(0, h, 0, [[a * 0.5, 0], [0, a]], 6); return; }
    m.paint('#cfc8b8', 'stone').box(-a - 1.6, 0, -b - 1.6, a + 1.6, 1, b + 1.6).box(-3, 0, b + 1.6, 3, 0.5, b + 2.8, 'dn').paint(white, 'plaster').parapet(0, h, 0, a * 2, b * 2, 1, '#d9d3c4', 0.25).lathe(0, h, 0, [[a * 0.46, 0], [a * 0.46, 1.6]], 12); dome(0, h + 1.6, 0, a * 0.46, 12); m.paint('#c9a24a').lathe(0, h + 1.6 + a * 0.8, 0, [[0.3, 0], [0.1, 1.4], [0, 1.5]], 5);
    for (const x of [-a + 1, a - 1]) for (const z of [-b + 1, b - 1]) { m.paint(white, 'plaster', { bay: 1.5, storey: 2, w: 0.9, h: 1.6, sill: 0.1, arch: 1, pane: '#6a7478', edge: 0.05, panes: [1, 1] }).lathe(x, h + 0.9, z, [[1, 0], [1, 2]], 6); dome(x, h + 2.9, z, 1.1, 6); }
    m.paint('#d98a2c').lathe(a + 0.6, 1, b + 0.6, [[0.13, 0], [0.1, 15]], 4).leaf([a + 0.6, 13.2, b + 0.6], [a + 0.6, 15.6, b + 0.6], [a + 0.5, 15, b - 1.6], [a + 0.5, 14.2, b - 1.6]);
  },
});
