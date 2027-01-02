import { fit, kind } from '../kind';

/** A house in the old lanes between Delhi and the Aravalli: small brick and lime, a stone gate with a pointed arch, a hanging bay on brackets, a court in the middle and a roof to sleep on. */
export default kind({
  name: 'haveli', says: 'The old lanes of Haryana: small brick and lime, a stone gate, a bay on brackets, a court within', size: 'block', over: 1.6,
  base: { w: 13, d: 17, storeys: 2, bay: true, court: true },
  make(m, p) {
    const f = 3.7, h = 0.6 + p.storeys * f, a = p.w / 2, b = p.d / 2, n = fit(p.w, 2.7), win = { bay: p.w / n, storey: f, w: 1.1, h: 2, sill: 0.7, arch: 0.5, pane: '#3a3a38', frame: '#5f7a72', edge: 0.16, panes: [2, 1], brow: 0.12 } as const;
    m.paint('wall', 'brick', win).box(-a, 0, -b, a, h, b, 'du');
    const c = p.w * 0.17, e = p.d * 0.17;
    if (p.court && m.near) { m.paint('#a3937c', 'stone').quad([-a, h, b], [a, h, b], [a, h, e], [-a, h, e]).quad([-a, h, -e], [a, h, -e], [a, h, -b], [-a, h, -b]).quad([-a, h, e], [-c, h, e], [-c, h, -e], [-a, h, -e]).quad([c, h, e], [a, h, e], [a, h, -e], [c, h, -e]).paint('trim', 'plaster', { ...win, w: 1.4, h: 2.5, arch: 1 }, 0.8).quad([-c, 0, -e], [c, 0, -e], [c, h, -e], [-c, h, -e]).quad([c, 0, e], [-c, 0, e], [-c, h, e], [c, h, e]).quad([-c, 0, e], [-c, 0, -e], [-c, h, -e], [-c, h, e]).quad([c, 0, -e], [c, 0, e], [c, h, e], [c, h, -e]); } else m.paint('#a3937c', 'stone').quad([-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]);
    if (!m.near) return;
    m.paint('wall', 'plaster').parapet(0, h, 0, p.w, p.d, 1.1, '#a3937c', 0.25);
    // The gate: a tall stone frame, a door of planks with a small one in it.
    m.paint('trim', 'stone').box(-1.9, 0, b, 1.9, 4, b + 0.3, 'dn').paint('#5a4030', 'planks').quad([-1.1, 0.3, b + 0.34], [1.1, 0.3, b + 0.34], [1.1, 2.9, b + 0.34], [-1.1, 2.9, b + 0.34]).paint('trim', 'stone').block(0, 0, b + 0.7, 3.4, 0.3, 1, '');
    if (p.bay && p.storeys > 1) { m.paint('trim', 'stone', { bay: 1.1, storey: 2.6, w: 0.8, h: 1.6, sill: 0.7, arch: 1, pane: '#3a3a38', edge: 0.06, panes: [1, 1] }).box(-2.2, f + 0.7, b, 2.2, f + 3.3, b + 1.1, 'nu').paint('trim', 'stone').box(-2.6, f + 3.3, b, 2.6, f + 3.5, b + 1.5, 'n'); for (const x of [-1.9, 0, 1.9]) m.beam([x, f - 0.3, b], [x, f + 0.7, b + 0.9], 0.25); }
    m.paint('trim', 'stone').box(-a - 0.3, h - 0.2, b, a + 0.3, h, b + 0.7, 'n').paint('#2b2b2a').lathe(a - 2, h, -b + 2, [[0.7, 0], [0.7, 1.4], [0, 1.6]], 7);
  },
});
