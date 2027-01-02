import { kind } from '../kind';

/** The court house of the lanes of Beijing: four low halls of grey brick round a square with a tree, the main one to the south sun, grey tiles, one red gate at the corner. */
export default kind({
  name: 'siheyuan', says: 'The court house of the hutong: four grey halls round one tree, a red gate at the corner', size: 'house', over: 1.2,
  base: { w: 20, d: 24, tree: true, filled: 0.5 },
  make(m, p) {
    const a = p.w / 2, b = p.d / 2, T = 'roof', win = { bay: 3.2, storey: 3, w: 2.3, h: 2, sill: 0.7, pane: '#4f4238', frame: '#8a3a2c', edge: 0.14, panes: [4, 3] } as const;
    if (!m.near) { m.paint('wall', 'brick').box(-a, 0, -b, a, 3, b, 'du').paint(T, 'tile').quad([-a, 3, b], [a, 3, b], [a * 0.5, 4.4, b * 0.5], [-a * 0.5, 4.4, b * 0.5]).quad([a, 3, -b], [-a, 3, -b], [-a * 0.5, 4.6, -b * 0.5], [a * 0.5, 4.6, -b * 0.5]).quad([a, 3, b], [a, 3, -b], [a * 0.5, 4.5, -b * 0.5], [a * 0.5, 4.5, b * 0.5]).quad([-a, 3, -b], [-a, 3, b], [-a * 0.5, 4.5, b * 0.5], [-a * 0.5, 4.5, -b * 0.5]); return; }
    const hall = (x: number, z: number, w: number, d: number, t: number, h: number): void => { m.within(x, 0, z, t, (q) => { q.paint('wall', 'brick').box(-w / 2, 0, -d / 2, w / 2, h, d / 2, 'dus').paint('#8a3a2c', 'boards', win).quad([-w / 2, 0, d / 2], [w / 2, 0, d / 2], [w / 2, h, d / 2], [-w / 2, h, d / 2]).paint(T, 'tile').gable(0, h, 0, w, d, d * 0.3, 0.5, () => q.paint('wall', 'brick')).paint(T, 'tile', null, 0.8).block(0, h + d * 0.3 - 0.1, 0, w + 0.4, 0.35, 0.4, 'd'); }); };
    m.paint('#8f8a82', 'stone').quad([-a, 0.1, b], [a, 0.1, b], [a, 0.1, -b], [-a, 0.1, -b]);
    hall(0, -b + 3.1, p.w - 0.4, 6, 0, 3.6); hall(0, b - 2.3, p.w - 0.4, 4.4, 180, 2.8); hall(-a + 2.3, 0.6, p.d - 11.5, 4.3, 90, 2.9); hall(a - 2.3, 0.6, p.d - 11.5, 4.3, -90, 2.9);
    m.paint('accent', 'boards').box(a - 4.2, 0, b - 0.3, a - 2, 2.7, b + 0.12, 'dn').paint(T, 'tile').gable(a - 3.1, 2.7, b - 0.2, 2.8, 1.4, 0.8, 0.15);
    // Rooms that families added in the court when more of them came to live here.
    if (m.r.odds(p.filled)) m.paint('wall', 'brick', { bay: 2, storey: 2.4, w: 1, h: 1, pane: '#4f4238' }).block(-1, 0, 2.5, 3.6, 2.4, 4, 'd').paint('#a8adab', 'sheet').lean(-1, 2.4, 2.5, 3.6, 4, 0.4);
    if (p.tree) m.paint('#5d4c3c', 'bark').beam([1.5, 0, 0], [1.5, 5, 0], 0.35).paint('#6f8a48', 'leaf').lathe(1.5, 4.2, 0, [[1.6, 0], [3.6, 1.8], [2.4, 4], [0, 5]], 6);
  },
});
