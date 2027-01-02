import { kind } from '../kind';
import type { Front } from '../mason';

/** One room wide and nine floors high, each floor another trade, each with its sign: the streets by the stations of Tokyo. */
export default kind({
  name: 'pencil', says: 'One room wide, a trade on each floor, signs up the edge, stairs outside', size: 'block',
  base: { w: 7, d: 13, storeys: 8, signs: 0.8, skin: 'concrete' as 'concrete' | 'plaster' | 'glass' },
  make(m, p) {
    const f = 3.3, h = p.storeys * f, a = p.w / 2, b = p.d / 2, win: Front = { bay: 2.3, storey: f, w: 1.9, h: 1.7, sill: 0.8, pane: '#46545a', frame: '#8d8f8c', edge: 0.06, panes: [2, 1], band: 0.12 };
    m.paint('wall', 'concrete', { ...win, w: 1, h: 1, odds: 0.3, boxes: 0.5 }, 0.93).box(-a, 0, -b, a, h, b, 'dus');
    if (p.skin === 'glass') m.paint('#4f6870', 'glass', { bay: 1.3, storey: f, w: 1, h: 3 }); else m.paint('wall', p.skin, win);
    m.quad([-a, f, b], [a, f, b], [a, h, b], [-a, h, b]).paint('#34383a', 'glass').quad([-a, 0, b], [a, 0, b], [a, f, b], [-a, f, b]);
    const sign = m.r.odds(p.signs), x = m.r.odds(0.5) ? a - 0.1 : -a + 0.1;
    if (sign) m.paint(m.r.of(['accent', 'accent', '#e9e4d6', '#b8312a', '#2f5f86', '#e0b83c'] as const), 'sign').box(x - 0.12, f + 0.4, b, x + 0.12, h - 1, b + 1.1, 'nd');
    if (!m.near) { m.paint('#8f8d86', 'concrete').quad([-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]); return; }
    if (m.r.odds(p.signs)) for (let s = 1; s < p.storeys; s += 1) if (m.r.odds(0.45)) { const y = s * f + 0.15; m.paint(m.r.of(['#e9e4d6', '#b8312a', '#2f5f86', '#e0b83c', '#3f7a5c', '#22262a'] as const), 'sign').quad([-a + 0.5, y, b + 0.08], [a - 0.5, y, b + 0.08], [a - 0.5, y + 0.6, b + 0.08], [-a + 0.5, y + 0.6, b + 0.08]); }
    m.paint('accent', 'sign').box(-a + 0.2, f - 0.55, b, a - 0.2, f + 0.15, b + 0.45, 'n');
    // Iron stairs at the back, and what stands on the roof.
    m.paint('#7b7d7a', 'rail'); for (let s = 1; s < p.storeys; s += 1) m.box(-a, s * f, -b - 1.1, a * 0.2, s * f + 1, -b, 'dus');
    m.paint('wall', 'concrete').parapet(0, h, 0, p.w, p.d, 1, '#8f8d86', 0.15).paint('#a8a9a4').block(-a * 0.3, h, -b * 0.4, 2.6, 2.4, 3).paint('#c9c8c1').block(a * 0.45, h, 0, 1, 1.2, 1).block(a * 0.45, h, b * 0.35, 1, 1.2, 1);
  },
});
