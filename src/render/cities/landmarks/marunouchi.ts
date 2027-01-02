import { landmark } from '../landmark';

/** The red brick station of Tokyo on the Marunouchi side (Tatsuno Kingo, died 1919; opened 1914): three storeys of brick with white bands, and two domes. */
export default landmark({
  name: 'marunouchi', says: 'The brick station of Tokyo: a third of a kilometre with white bands and two domes', over: 2,
  base: { w: 300, d: 70, h: 36 },
  stands: [{ at: [139.7661, 35.6812], turn: 72, free: 150, ground: '#b3ada0' }],
  make(m, p) {
    const B = '#9a4f3c', W = '#ddd6c6', S = '#4b5359', near = m.near, a = p.w / 2 - 5, z0 = 8, z1 = 27, win = { bay: 4.2, storey: 5.2, w: 1.6, h: 3, sill: 1.1, pane: '#39434a', frame: '#e6e0d2', edge: 0.14, panes: [2, 3], band: 0.55, brow: 0.2 } as const;
    m.paint(B, 'brick', win).box(-a, 0, z0, a, 15.6, z1, 'du').paint(W, 'stone').box(-a - 0.4, 15.6, z0 - 0.4, a + 0.4, 16.6, z1 + 0.4).paint(S, 'slate');
    for (const t of [0, 180]) m.within(0, 16.6, (z0 + z1) / 2, t, (q) => q.quad([-a, 0, 9.5], [a, 0, 9.5], [a, 5, 5.5], [-a, 5, 5.5])); m.quad([-a, 21.6, 23], [a, 21.6, 23], [a, 22.4, 17.5], [-a, 22.4, 17.5]).quad([a, 21.6, 12], [-a, 21.6, 12], [-a, 22.4, 17.5], [a, 22.4, 17.5]);
    if (near) { for (let x = -a + 6; x < a; x += 8.4) m.paint(W, 'plaster').box(x - 1.1, 17, z1 - 3.6, x + 1.1, 19.8, z1 - 0.9, 'dn').paint('#39434a').quad([x - 0.7, 17.4, z1 - 0.87], [x + 0.7, 17.4, z1 - 0.87], [x + 0.7, 19.3, z1 - 0.87], [x - 0.7, 19.3, z1 - 0.87]).paint(S, 'slate').gable(x, 19.8, z1 - 2.2, 2.5, 3, 1.1, 0.2); for (let x = -a + 21; x < a; x += 25.2) m.paint(B, 'brick').block(x, 21, 17.5, 1.6, 4, 2.6); }
    for (const s of [-1, 0, 1]) {
      const x = s * 96, w = s === 0 ? 30 : 34, h = s === 0 ? 19 : 18;
      m.paint(B, 'brick', win).box(x - w / 2, 0, z0 - 3, x + w / 2, h, z1 + 4, 'du').paint(W, 'stone').box(x - w / 2 - 0.5, h, z0 - 3.5, x + w / 2 + 0.5, h + 1.2, z1 + 4.5);
      if (s === 0) { m.paint(S, 'slate').hip(x, h + 1.2, 17.5, w - 1, 24, 8, 0); m.paint(B, 'brick').tri([x - 8, h + 1, z1 + 4.3], [x + 8, h + 1, z1 + 4.3], [x, h + 7.5, z1 + 4.3]); continue; }
      // Eight sides and a dome of slate over the hall.
      m.paint(B, 'brick', { ...win, bay: 5, storey: 6, w: 2.4, h: 3.8, arch: 1 }).lathe(x, h + 1.2, 17.5, [[13.5, 0], [13.5, 5.6]], 8, 0.0625, 1.0625, true).paint(W, 'stone').lathe(x, h + 6.8, 17.5, [[14.2, 0], [14.2, 0.9], [13, 0.9]], 8, 0.0625, 1.0625, true).paint(S, 'slate').lathe(x, h + 7.7, 17.5, [[13.4, 0], [12, 4.4], [8.4, 7.8], [4, 9.4]], near ? 16 : 8).paint('#7f9a8c', 'sheet').lathe(x, h + 17.1, 17.5, [[4, 0], [4, 1.6], [2.2, 3], [0, 3.6]], near ? 10 : 5);
      for (const [u, v] of [[-1, 1], [1, 1], [-1, -1], [1, -1]] as const) m.paint(B, 'brick').block(x + u * 14.5, h, 17.5 + v * 14, 5, 5, 5).paint(S, 'slate').lathe(x + u * 14.5, h + 5, 17.5 + v * 14, [[3.8, 0], [2.6, 2.6], [0, 5]], near ? 8 : 4, 0.125, 1.125, true);
    }
    // The platforms behind it.
    for (let i = 0; i < 3; i += 1) m.paint('#8f9496', 'sheet').box(-p.w / 2, 5, -p.d / 2 + i * 11, p.w / 2, 5.6, -p.d / 2 + i * 11 + 7.5, '').paint('#a39e92', 'concrete').box(-p.w / 2, 0, -p.d / 2 + i * 11 + 1, p.w / 2, 1.1, -p.d / 2 + i * 11 + 6.5);
  },
});
