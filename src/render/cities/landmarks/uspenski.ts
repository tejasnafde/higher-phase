import { landmark } from '../landmark';

/** The Uspenski cathedral on its rock in Helsinki (Aleksei Gornostaev, died 1862): red brick, a bell tower, and thirteen golden caps on green roofs. */
export default landmark({
  name: 'uspenski', says: 'Uspenski, Helsinki: red brick on a rock, green roofs, golden caps',
  base: { w: 76, d: 76, h: 52 },
  stands: [{ at: [24.9600, 60.1684], turn: 72, free: 46, ground: '#a29c90' }],
  make(m, p) {
    const B = '#96503c', G = '#6d8f7e', O = '#c9a04a', near = m.near, k = near ? 10 : 4, y0 = 6, win = { bay: 3.6, storey: 12, w: 1.1, h: 5.4, sill: 3, pane: '#33393d', frame: '#c9b49a', edge: 0.14, panes: [2, 4], arch: 1, brow: 0.2 } as const;
    m.paint('#8f8a86', 'stone').lathe(0, -3, 0, [[38, 0], [33, 5], [31, 8.9], [0, 9]], near ? 11 : 6, 0, 1, true);
    /** A drum with a tent of green and a golden cap. */
    const cap = (x: number, y: number, z: number, r: number, h: number): void => { m.paint(B, 'brick', { bay: 1.6, storey: h, w: 0.6, h: h * 0.6, arch: 1, pane: '#33393d', brow: 0.1 }).lathe(x, y, z, [[r, 0], [r, h]], k).paint(G, 'sheet').lathe(x, y + h, z, [[r * 1.15, 0], [r * 0.3, r * 1.7]], k).paint(O, 'plain').lathe(x, y + h + r * 1.6, z, [[r * 0.26, 0], [r * 0.5, r * 0.45], [r * 0.3, r * 0.9], [0, r * 1.5]], k).beam([x, y + h + r * 3, z], [x, y + h + r * 3.9, z], 0.14); };
    m.paint(B, 'brick', win).block(0, y0, -6, 24, 13, 30, 'du').block(0, y0, -6, 30, 13, 15, 'du').paint(G, 'sheet').gable(0, y0 + 13, -6, 30, 15, 5, 0.4, () => m.paint(B, 'brick')).within(0, y0 + 13, -6, 90, (q) => q.paint(G, 'sheet').gable(0, 0, 0, 30, 24, 6, 0.4, () => m.paint(B, 'brick')));
    m.paint(B, 'brick').block(0, y0 + 16, -6, 12, 4, 12); cap(0, y0 + 20, -6, 5, 8);
    for (const [x, z] of [[-8.6, -17.6], [8.6, -17.6], [-8.6, 5.6], [8.6, 5.6]] as const) cap(x, y0 + 13, z, 2.1, 6);
    if (near) for (const [x, z] of [[-13.6, -12], [13.6, -12], [-13.6, 0], [13.6, 0]] as const) cap(x, y0 + 12, z, 1.1, 3.4);
    // Steps, porch and bell tower to the west, which is the front here.
    m.paint(B, 'brick', win).block(0, y0, 15, 10, 15, 12, 'du').paint(B, 'brick', { ...win, bay: 3.2, storey: 9, h: 5, sill: 1.5, w: 1.5 }).block(0, y0 + 15, 15, 8.4, 9, 8.4, 'du').paint('#c9b49a', 'stone').block(0, y0 + 24, 15, 9.4, 0.8, 9.4, '').paint(G, 'sheet').lathe(0, y0 + 24.8, 15, [[5.8, 0], [1, 11]], near ? 8 : 4, 0.0625, 1.0625, true).paint(O).lathe(0, y0 + 35.5, 15, [[0.8, 0], [1.3, 1], [0.8, 2], [0, 3.6]], k).beam([0, y0 + 39, 15], [0, y0 + 42, 15], 0.18);
    m.paint('#a89d90', 'stone').box(-5, 0, 21, 5, y0, 25, 'dn').box(-7, 0, 25, 7, y0 * 0.5, 29, 'dn');
  },
});
