import { kind } from '../kind';
import type { Front } from '../mason';

/** The house that looks inward: thick walls to the lane, a court of light and shade within. From Fez to Baghdad and down to the Sahel. */
export default kind({
  name: 'courthouse', says: 'Blind walls to the lane, a court within, a lattice window that hangs out', size: 'house',
  base: { w: 14, d: 15, storeys: 2, lattice: true, of: 'plaster' as 'plaster' | 'brick' | 'stone', merlons: false },
  make(m, p) {
    const f = 3.4, h = p.storeys * f, a = p.w / 2, b = p.d / 2, c = Math.min(a, b) * 0.42, win: Front = { bay: 3.6, storey: f, w: 0.8, h: 1, sill: 1.5, pane: '#2c2826', frame: '#6a4f38', edge: 0.1, panes: [2, 2], odds: 0.4, arch: 0.6 };
    m.paint('wall', p.of, win).box(-a, 0, -b, a, h + 0.8, b, 'du');
    if (!m.near) { m.paint('wall', 'plaster', null, 0.92).quad([-a, h + 0.3, b], [a, h + 0.3, b], [a, h + 0.3, -b], [-a, h + 0.3, -b]).paint('#4a4038').quad([-c, h + 0.34, c], [c, h + 0.34, c], [c, h + 0.34, -c], [-c, h + 0.34, -c]); return; }
    // The roof goes round the court; the court is paved, with an arcade.
    m.paint('wall', 'plaster', null, 0.92).quad([-a, h, b], [a, h, b], [a, h, c], [-a, h, c]).quad([-a, h, -c], [a, h, -c], [a, h, -b], [-a, h, -b]).quad([-a, h, c], [-c, h, c], [-c, h, -c], [-a, h, -c]).quad([c, h, c], [a, h, c], [a, h, -c], [c, h, -c]);
    m.paint('wall', 'plaster', null, 1.05); for (const t of [0, 90, 180, 270]) { const l = t % 180 ? b : a, o = t % 180 ? a : b; m.within(0, h, 0, t, (q) => q.quad([l, 0, o - 0.3], [-l, 0, o - 0.3], [-l, 0.8, o - 0.3], [l, 0.8, o - 0.3]).quad([-l, 0.8, o], [l, 0.8, o], [l, 0.8, o - 0.3], [-l, 0.8, o - 0.3])); }
    for (const t of [0, 90, 180, 270]) m.within(0, 0, 0, t, (q) => q.paint('wall', 'plaster', { bay: c, storey: f, w: c * 0.68, h: 2.7, sill: 0, pane: '#3a322c', frame: '#8a6f50', edge: 0.1, panes: [1, 1], arch: 1 }).quad([-c, 0, -c], [c, 0, -c], [c, h, -c], [-c, h, -c]));
    m.paint('#b3a68c', 'stone').quad([-c, 0.06, c], [c, 0.06, c], [c, 0.06, -c], [-c, 0.06, -c]);
    m.paint('#4f3423', 'boards').quad([-0.8, 0, b + 0.04], [0.8, 0, b + 0.04], [0.8, 2.4, b + 0.04], [-0.8, 2.4, b + 0.04]);
    if (p.lattice && p.storeys > 1) for (const x of m.r.odds(0.5) ? [-a * 0.5, a * 0.45] : [a * 0.3]) m.paint('#5e402b', 'lattice').box(x - 1.3, f + 0.5, b, x + 1.3, f + 3.1, b + 0.95, 'ndu').paint('#5e402b', 'boards').quad([x - 1.5, f + 3.1, b + 1.15], [x + 1.5, f + 3.1, b + 1.15], [x + 1.5, f + 3.4, b], [x - 1.5, f + 3.4, b]).quad([x - 0.9, f - 0.1, b], [x + 0.9, f - 0.1, b], [x + 1.3, f + 0.5, b + 0.95], [x - 1.3, f + 0.5, b + 0.95]);
    if (p.merlons) { m.paint('wall', p.of); for (let x = -a + 0.5; x < a; x += 1.3) m.block(x, h + 0.8, b - 0.15, 0.6, 0.6, 0.3); }
  },
});
