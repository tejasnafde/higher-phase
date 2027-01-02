import { fit, kind } from '../kind';
import type { Front } from '../mason';

/** Flats of the thirties: round corners, long ledges over the windows, a stair tower with a fin. Bombay and Havana built whole streets of them. */
export default kind({
  name: 'deco', says: 'Flats of the thirties: round corners, long ledges, a stepped stair tower', size: 'block',
  base: { w: 20, d: 17, storeys: 5, round: true, fin: true },
  make(m, p) {
    const f = 3.4, h = p.storeys * f, a = p.w / 2, b = p.d / 2, r = p.round ? 3.2 : 0.01, win: Front = { bay: 3.4, storey: f, w: 2.3, h: 1.5, sill: 0.95, pane: '#3b484c', frame: '#e8e2d2', panes: [3, 2], band: 0.24, boxes: 0.06 }, n = m.near ? 4 : 1;
    m.paint('wall', 'plaster', { ...win, w: 1.3, odds: 0.8, band: 0 }).quad([a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b]).quad([-a, 0, -b], [-a, 0, b - r], [-a, h, b - r], [-a, h, -b]).quad([a, 0, b - r], [a, 0, -b], [a, h, -b], [a, h, b - r]);
    m.paint('wall', 'plaster', win).quad([-a + r, 0, b], [a - r, 0, b], [a - r, h, b], [-a + r, h, b]);
    for (const s of [-1, 1]) m.lathe(s * (a - r), 0, b - r, [[r, 0], [r, h]], n, s > 0 ? 0.75 : 0.5, s > 0 ? 1 : 0.75);
    m.paint('#a59c8c', 'concrete').quad([-a, h, b - r * 0.4], [a, h, b - r * 0.4], [a, h, -b], [-a, h, -b]);
    if (m.near) {
      // Ledges that run on round the corner: the mark of the style.
      for (let s = 1; s <= p.storeys; s += 1) { const y = s * f - 0.55, o = 0.6; m.paint('trim').quad([-a + r, y, b + o], [a - r, y, b + o], [a - r, y + 0.16, b + o], [-a + r, y + 0.16, b + o]).quad([-a + r, y + 0.16, b + o], [a - r, y + 0.16, b + o], [a - r, y + 0.16, b], [-a + r, y + 0.16, b]).paint('#5b5248').quad([-a + r, y, b], [a - r, y, b], [a - r, y, b + o], [-a + r, y, b + o]); m.paint('trim'); for (const k of [-1, 1]) m.lathe(k * (a - r), y, b - r, [[r + o, 0], [r + o, 0.16], [r, 0.16]], n, k > 0 ? 0.75 : 0.5, k > 0 ? 1 : 0.75); }
      m.paint('wall', 'plaster').block(0, h, 0, p.w - 1, 0.9, p.d - 1, 'd');
      const shops = fit(p.w - 2 * r, 4);
      for (let i = 0; i < shops; i += 1) { const w = (p.w - 2 * r) / shops, x = -a + r + w * i; m.paint('#3a3a38').quad([x + 0.3, 0.1, b + 0.03], [x + w - 0.3, 0.1, b + 0.03], [x + w - 0.3, 2.5, b + 0.03], [x + 0.3, 2.5, b + 0.03]); }
    }
    if (p.fin) {
      m.paint('accent', 'plaster', { bay: 1.5, storey: f, w: 0.7, h: 2.6, sill: 0.4, pane: '#3b484c', panes: [1, 4] }).box(-2, 0, b - 1, 2, h + 2.6, b + 0.7, 'dn').quad([2, h, b - 1], [-2, h, b - 1], [-2, h + 2.6, b - 1], [2, h + 2.6, b - 1]);
      m.paint('trim').box(-0.35, h * 0.4, b + 0.7, 0.35, h + 4.6, b + 1.15, 'dn'); if (m.near) m.box(-1.3, h + 2.6, b - 0.9, 1.3, h + 3.5, b + 0.5).paint('accent').box(-1.7, 0, b + 0.7, 1.7, 0.4, b + 1.5).paint('trim').box(-2.4, 2.9, b + 0.6, 2.4, 3.2, b + 1.6, '');
    }
  },
});
