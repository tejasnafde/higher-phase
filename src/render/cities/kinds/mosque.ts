import { kind } from '../kind';

/** The mosque of a quarter: a hall, a dome, one minaret. Its minaret tells the country. */
export default kind({
  name: 'mosque', says: 'The mosque of a quarter: a hall, a dome and one minaret, slim, square or ringed', size: 'block', stiff: true, over: 2,
  base: { w: 20, d: 20, minaret: 'ringed' as 'ringed' | 'slim' | 'square' | 'mud', dome: 4, high: 30 },
  make(m, p) {
    const a = p.w / 2, b = p.d / 2, n = m.near ? 10 : 5, win = { bay: 3.6, storey: 7, w: 1.5, h: 4.2, sill: 1.2, pane: '#35302b', frame: '#8a6f50', edge: 0.12, panes: [2, 4], arch: 1, band: 0.4 } as const, x = -a + 2, z = b - 2, H = p.high;
    if (!m.near) {
      m.paint('wall', 'stone', win).box(-a, 0, -b, a, 7.5, b, 'du').paint('#a89a80', 'concrete').quad([-a, 7.5, b], [a, 7.5, b], [a, 7.5, -b], [-a, 7.5, -b]);
      if (p.dome > 0) m.paint('trim', 'stone').lathe(0, 7.5, -b * 0.15, [[p.dome, 0], [p.dome * 0.86, 2.4 + p.dome * 0.6], [0, 2.4 + p.dome * 1.15]], 4);
      m.paint('wall', p.minaret === 'mud' ? 'plaster' : 'stone').lathe(x, 0, z, p.minaret === 'mud' ? [[2.6, 0], [0, H * 0.7]] : p.minaret === 'square' ? [[2.6, 0], [2.3, H * 0.86]] : [[1.9, 0], [0.9, H * 0.98]], 3);
      return;
    }
    m.paint('wall', 'stone', win).box(-a, 0, -b, a, 7.5, b, 'du').paint('#a89a80', 'concrete').quad([-a, 7.4, b], [a, 7.4, b], [a, 7.4, -b], [-a, 7.4, -b]);
    if (p.dome > 0) m.paint('wall', 'stone', { bay: 1.8, storey: 2.4, w: 0.7, h: 1.4, arch: 1, pane: '#35302b' }).lathe(0, 7.4, -b * 0.15, [[p.dome, 0], [p.dome, 2.4]], n).paint('trim', 'stone').dome(0, 9.8, -b * 0.15, p.dome, p.dome * 1.15, n, m.near ? 4 : 2, 0.07);
    m.paint('wall', 'stone');
    if (p.minaret === 'slim') m.lathe(x, 0, z, [[1.5, 0], [1.5, 8], [1.1, 10], [1, H * 0.72], [1.7, H * 0.75], [1.7, H * 0.78], [0.8, H * 0.78], [0.8, H * 0.86]], n).paint('#5a6468').lathe(x, H * 0.86, z, [[0.95, 0], [0, H * 0.14]], n);
    else if (p.minaret === 'square') m.block(x, 0, z, 4, H * 0.74, 4).paint('wall', 'lattice', null, 0.9).block(x, H * 0.5, z, 4.1, H * 0.2, 4.1, 'du').paint('wall', 'stone').block(x, H * 0.74, z, 2, H * 0.14, 2).paint('trim', 'stone').dome(x, H * 0.88, z, 1.1, 1.7, 6, 2);
    else if (p.minaret === 'mud') { m.paint('wall', 'plaster').lathe(x, 0, z, [[2.6, 0], [1.3, H * 0.62], [0, H * 0.7]], 4, 0.125, 1.125, true).paint('#6a5038'); if (m.near) for (let y = 2; y < H * 0.55; y += 2.2) { const r = 2.6 - (1.3 * y) / (H * 0.62); m.block(x, y, z, r * 1.42 + 1.2, 0.14, 0.14, '').block(x, y, z, 0.14, 0.14, r * 1.42 + 1.2, ''); } } else { m.block(x, 0, z, 3.6, H * 0.4, 3.6).lathe(x, H * 0.4, z, [[1.6, 0], [1.5, H * 0.22], [2.3, H * 0.25], [2.3, H * 0.27], [1.2, H * 0.27], [1.1, H * 0.42], [1.7, H * 0.44], [1.7, H * 0.46], [0.7, H * 0.46], [0.7, H * 0.52]], m.near ? 8 : 5); m.paint('trim', 'stone').lathe(x, H * 0.92, z, [[0.7, 0], [1, H * 0.03], [0.4, H * 0.07], [0, H * 0.08]], 6); if (m.near) m.paint('#7a6248', 'lattice').lathe(x, H * 0.67, z, [[2.32, 0], [2.32, 1]], 8).lathe(x, H * 0.86, z, [[1.72, 0], [1.72, 0.9]], 8); }
    if (m.near) { m.paint('wall', 'stone'); for (let i = -a + 0.6; i < a; i += 1.4) m.block(i, 7.5, b - 0.2, 0.7, 0.9, 0.35).block(i, 7.5, -b + 0.2, 0.7, 0.9, 0.35); m.paint('trim', 'stone').box(-2, 0, b, 2, 8.8, b + 0.6, 'dn').paint('#3a2c22').quad([-1.1, 0, b + 0.62], [1.1, 0, b + 0.62], [1.1, 4.5, b + 0.62], [-1.1, 4.5, b + 0.62]); }
  },
});
