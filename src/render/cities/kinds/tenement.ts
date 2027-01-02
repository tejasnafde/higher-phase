import { fit, kind } from '../kind';
import type { Front } from '../mason';

/** The town house of many flats, wall to wall with the next: tall windows, a cornice, shops below. Its roof and plaster tell Helsinki from Cairo. */
export default kind({
  name: 'tenement', says: 'The town house of the last century but one: tall windows, a cornice, shops below', size: 'block',
  base: { w: 20, d: 13, storeys: 5, roof: 'mansard' as 'mansard' | 'gable' | 'hip' | 'flat', cover: 'sheet' as 'sheet' | 'tile' | 'slate', skin: 'plaster' as 'plaster' | 'stone' | 'brick', shutters: 0, balconies: 0.3, bayWindow: false, shops: true, arch: 0, dormers: true },
  make(m, p) {
    const f = 3.5, g = 4.2, h = g + (p.storeys - 1) * f, a = p.w / 2, b = p.d / 2, win: Front = { bay: 2.7, storey: f, w: 1.15, h: 2.05, sill: 0.75, pane: '#35424a', frame: '#e6e0d2', edge: 0.09, panes: [2, 3], brow: 0.16, band: 0.2, arch: p.arch, shutters: p.shutters, shut: 0.35 }, shop: Front = { bay: 3.6, storey: g, w: 2.6, h: 3, sill: 0.25, pane: '#2c3539', frame: '#57483a', edge: 0.1, panes: [3, 2], arch: p.arch * 0.8 };
    m.paint('wall', p.skin, p.shops ? shop : { ...win, storey: g }, 0.9).quad([-a, 0, b], [a, 0, b], [a, g, b], [-a, g, b]);
    m.paint('wall', p.skin, win).quad([-a, g, b], [a, g, b], [a, h, b], [-a, h, b]).quad([a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b]);
    m.paint('wall', p.skin, { ...win, odds: 0.18, brow: 0, band: 0 }, 0.93).quad([a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]).quad([-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b]);
    const n = fit(p.w, 2.7), w = p.w / n;
    if (m.near) {
      m.paint('trim', 'plaster').box(-a, h - 0.55, b, a, h + 0.05, b + 0.55, 'n').box(-a, g - 0.15, b, a, g + 0.2, b + 0.22, 'nd').paint('#5a5048').quad([-a, h - 0.55, b + 0.02], [a, h - 0.55, b + 0.02], [a, h - 0.56, b + 0.55], [-a, h - 0.56, b + 0.55]);
      for (let s = 1; s < p.storeys; s += 1) for (let i = 0; i < n; i += 1) if (m.r.odds(p.balconies * (s === 1 ? 1.6 : 0.8)) && i % 2 === 1) { const x = -a + w * (i + 0.5), y = g + (s - 1) * f + 0.5; m.paint('trim', 'plain', null, 0.9).box(x - 1, y - 0.16, b, x + 1, y, b + 0.85, 'n').paint('#33322f', 'rail').box(x - 0.98, y, b, x + 0.98, y + 0.95, b + 0.82, 'dun'); }
      if (p.bayWindow) { const x = n % 2 ? 0 : w / 2; m.paint('wall', p.skin, { ...win, bay: 2.4, w: 1.5, brow: 0 }, 1.03).box(x - 1.35, g + 0.2, b, x + 1.35, h - 0.5, b + 0.95, 'dn').paint('#5a5048').quad([x - 1.35, g + 0.2, b], [x + 1.35, g + 0.2, b], [x + 1.35, g + 0.2, b + 0.95], [x - 1.35, g + 0.2, b + 0.95]); }
      if (p.shops) for (let i = 0; i < fit(p.w, 3.6); i += 1) { const k = p.w / fit(p.w, 3.6), x = -a + k * i; if (m.r.odds(0.45)) m.paint('accent').quad([x + 0.4, 2.7, b + 1.3], [x + k - 0.4, 2.7, b + 1.3], [x + k - 0.4, 3.35, b + 0.05], [x + 0.4, 3.35, b + 0.05]); else if (m.r.odds(0.5)) m.paint('accent', 'sign').quad([x + 0.4, 3.35, b + 0.08], [x + k - 0.4, 3.35, b + 0.08], [x + k - 0.4, 3.95, b + 0.08], [x + 0.4, 3.95, b + 0.08]); }
    }
    if (p.roof === 'flat') { m.paint('wall', p.skin).parapet(0, h, 0, p.w, p.d, 0.9, '#a39a89'); if (m.near) m.paint('wall', 'plaster').block(a * 0.3, h, -b * 0.3, 3, 2.4, 3).paint('#8e9294').lathe(-a * 0.4, h, -b * 0.3, [[0.6, 0], [0.6, 1.2], [0, 1.4]], 6); return; }
    m.paint('roof', p.cover);
    if (p.roof === 'mansard') { const r = 3, k = 2; for (const t of [0, 180]) m.within(0, h, 0, t, (q) => q.quad([-a, 0, b + 0.1], [a, 0, b + 0.1], [a, r, b - k], [-a, r, b - k])); m.quad([-a, h + r, b - k], [a, h + r, b - k], [a, h + r + 1.1, 0], [-a, h + r + 1.1, 0]).quad([a, h + r, -b + k], [-a, h + r, -b + k], [-a, h + r + 1.1, 0], [a, h + r + 1.1, 0]); m.paint('wall', p.skin, null, 0.85); for (const t of [0, 180]) m.within(0, h, 0, t, (q) => q.quad([a, 0, b], [a, 0, -b], [a, r, -b + k], [a, r, b - k])); } else if (p.roof === 'hip') m.hip(0, h, 0, p.w, p.d, p.d * 0.27, 0.35); else m.gable(0, h, 0, p.w, p.d, p.d * 0.32, 0.35, () => m.paint('wall', p.skin, null, 0.92));
    if (!m.near) return;
    if (p.dormers) for (let i = 0; i < n; i += 2) { const x = -a + w * (i + 0.5); m.paint('trim', 'plaster').box(x - 0.7, h + 0.7, b - 2.2, x + 0.7, h + 2.2, b - 0.5, 'dn').paint('#35424a').quad([x - 0.5, h + 0.9, b - 0.47], [x + 0.5, h + 0.9, b - 0.47], [x + 0.5, h + 2, b - 0.47], [x - 0.5, h + 2, b - 0.47]).paint('roof', p.cover).quad([x - 0.9, h + 2.2, b - 0.3], [x + 0.9, h + 2.2, b - 0.3], [x + 0.9, h + 2.5, b - 2.4], [x - 0.9, h + 2.5, b - 2.4]); }
    for (const x of [-a * 0.55, a * 0.5]) m.paint('#8e5a48', 'brick').block(x, h + p.d * 0.15, -b * 0.15, 1.6, p.d * 0.15 + 1.6, 0.7);
  },
});
