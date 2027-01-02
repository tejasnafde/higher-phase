import { fit, kind } from '../kind';
import type { Front } from '../mason';

/** The houses along the great avenues of 1935 to 1955: eight floors or so, a foot of cut stone with shops, tall windows, a deep cornice, now and then a turret at the corner. */
export default kind({
  name: 'stalinhouse', says: 'The avenue house of 1950: a foot of cut stone, tall floors, a deep cornice, a turret', size: 'great', over: 2.4,
  base: { w: 48, d: 16, storeys: 8, turret: false, roof: 'sheet' as 'sheet' | 'flat', order: true },
  make(m, p) {
    const f = 3.4, foot = 2 * f, h = p.storeys * f, a = p.w / 2, b = p.d / 2, n = fit(p.w, 3.6), win: Front = { bay: p.w / n, storey: f, w: 1.4, h: 2, sill: 0.85, pane: '#353f45', frame: '#ded6c4', edge: 0.13, panes: [2, 2], brow: 0.14 };
    m.paint('trim', 'stone', { ...win, storey: foot, w: 2.2, h: 4.6, sill: 0.6, arch: 1, panes: [2, 3], band: 0.3 }, 0.9).box(-a, 0, -b, a, foot, b, 'du').paint('wall', p.order ? 'plaster' : 'brick', win).box(-a, foot, -b, a, h, b, 'du');
    if (p.roof === 'sheet') m.paint('roof', 'sheet').hip(0, h + 0.6, 0, p.w, p.d, 3.4, 0.6); else m.paint('#857f76', 'felt').quad([-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]);
    if (p.turret) { const x = a - 5.5, z = b - 5.5; m.paint('wall', 'plaster', { ...win, bay: 3, w: 1.1 }).block(x, h, z, 10, f * 2.1, 10, 'du').paint('trim', 'stone').block(x, h + f * 2.1, z, 11, 0.7, 11).paint('roof', 'sheet').lathe(x, h + f * 2.1 + 0.7, z, [[5.6, 0], [0, 9]], 4, 0.125, 1.125, true); }
    if (!m.near) return;
    m.paint('trim', 'stone').box(-a - 0.9, h - 0.5, -b - 0.9, a + 0.9, h + 0.6, b + 0.9).box(-a - 0.35, foot - 0.2, b, a + 0.35, foot + 0.35, b + 0.35, 'n').box(-a - 0.25, h - f * 1.35, b, a + 0.25, h - f * 1.35 + 0.35, b + 0.3, 'n');
    for (let i = 0; i < n; i += 1) { const x = -a + (p.w * (i + 0.5)) / n; if (p.order && (i < 2 || i >= n - 2)) m.paint('trim', 'stone').box(x - p.w / n / 2 - 0.3, foot, b, x - p.w / n / 2 + 0.3, h - 0.5, b + 0.35, 'nu'); if (i % 4 === 2) for (let s = 2; s < p.storeys - 1; s += 1) if (m.r.odds(0.7)) m.paint('trim', 'stone').box(x - 1.3, s * f + 0.1, b, x + 1.3, s * f + 0.3, b + 1, 'n').paint('#48443e', 'rail').box(x - 1.25, s * f + 0.3, b, x + 1.25, s * f + 1.2, b + 0.95, 'dun'); }
  },
});
