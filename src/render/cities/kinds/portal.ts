import { fit, kind } from '../kind';
import type { Front } from '../mason';

/** A house over an arcade, so that one walks the whole street in the shade: Havana, and the old ports of the warm seas. */
export default kind({
  name: 'portal', says: 'A house over an arcade: tall doors with shutters, iron balconies, a flat roof', size: 'block',
  base: { w: 14, d: 16, storeys: 3, arches: true, columns: true, attic: 0.5, cover: 'flat' as 'flat' | 'tile' | 'sheet' },
  make(m, p) {
    const g = 5, f = 4.3, h = g + (p.storeys - 1) * f, a = p.w / 2, b = p.d / 2, in_ = b - 3, n = fit(p.w, 3.7), w = p.w / n;
    const door: Front = { bay: w, storey: f, w: 1.3, h: 3, sill: 0.15, pane: '#33332f', frame: '#e6dfcb', edge: 0.1, panes: [2, 4], shutters: 0.9, shut: 0.45, brow: 0.22, band: 0.22, arch: p.arches ? 0.35 : 0 }, arch: Front = { bay: w, storey: g, w: w - 0.9, h: 4.2, sill: 0, pane: '#453d35', frame: '#453d35', edge: 0.01, panes: [1, 1], arch: p.arches ? 1 : 0.1 };
    m.paint('wall', 'plaster', { ...door, odds: 0.5, brow: 0, band: 0 }, 0.94).box(-a, 0, -b, a, h, m.near ? in_ : b, 'dus');
    m.paint('wall', 'plaster', door).quad([-a, g, b], [a, g, b], [a, h, b], [-a, h, b]);
    if (!m.near) { m.paint('wall', 'plaster', arch).quad([-a, 0, b], [a, 0, b], [a, g, b], [-a, g, b]); m.paint(p.cover === 'flat' ? '#a89a84' : 'roof', p.cover === 'flat' ? 'concrete' : p.cover); if (p.cover === 'flat') m.quad([-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]); else m.gable(0, h, 0, p.w, p.d, p.d * 0.2, 0.3, () => m.paint('wall', 'plaster')); return; }
    // The arcade is real: posts, arches, and the shade behind them.
    m.paint('wall', 'plaster', { ...door, storey: g, h: 3.4, brow: 0, band: 0 }, 0.8).quad([-a, 0, in_], [a, 0, in_], [a, g, in_], [-a, g, in_]).paint('#5a4f44').quad([-a, g - 0.02, in_], [a, g - 0.02, in_], [a, g - 0.02, b], [-a, g - 0.02, b]).paint('#a59a86', 'stone').box(-a, 0, in_, a, 0.25, b, 'dn');
    m.paint('wall', 'plaster').quad([a, g, b], [a, g, in_], [a, h, in_], [a, h, b]).quad([-a, g, in_], [-a, g, b], [-a, h, b], [-a, h, in_]);
    const s = 6, spring = p.arches ? g - w / 2 - 0.1 : g - 0.8;
    for (let i = 0; i < n; i += 1) {
      const x = -a + w * (i + 0.5), r = w / 2 - 0.42;
      if (p.arches) for (let k = 0; k < s; k += 1) { const at = (j: number): readonly [number, number] => { const t = Math.PI * (1 - j / s); return [x + Math.cos(t) * r, spring + Math.sin(t) * r]; }, [x0, y0] = at(k), [x1, y1] = at(k + 1); m.paint('wall', 'plaster').quad([x0, y0, b], [x1, y1, b], [x1, g, b], [x0, g, b]).paint('wall', 'plaster', null, 0.7).quad([x1, y1, b], [x0, y0, b], [x0, y0, b - 0.5], [x1, y1, b - 0.5]); } else m.paint('wall', 'plaster').quad([x - r, spring, b], [x + r, spring, b], [x + r, g, b], [x - r, g, b]);
    }
    for (let i = 0; i <= n; i += 1) { const x = Math.min(a - 0.42, Math.max(-a + 0.42, -a + w * i)); m.paint(p.columns ? 'trim' : 'wall', 'plaster'); if (p.columns && n <= 8) m.lathe(x, 0.25, b - 0.38, [[0.46, 0], [0.46, 0.4], [0.33, 0.5], [0.3, spring - 0.8], [0.44, spring - 0.45]], 6); else m.block(x, 0.25, b - 0.36, 0.84, spring - 0.25, 0.7); m.paint('wall', 'plaster').box(x - 0.42, spring - 0.25, b - 0.7, x + 0.42, g, b, ''); }
    for (let q = 1; q < p.storeys; q += 1) { const y = g + (q - 1) * f; if (m.r.odds(0.55)) m.paint('trim', 'plaster').box(-a + 0.3, y - 0.14, b, a - 0.3, y + 0.05, b + 1, 'n').paint('#35332f', 'rail').box(-a + 0.35, y + 0.05, b, a - 0.35, y + 1, b + 0.94, 'dun').paint('#55493d').quad([-a + 0.3, y - 0.15, b], [a - 0.3, y - 0.15, b], [a - 0.3, y - 0.15, b + 1], [-a + 0.3, y - 0.15, b + 1]); else for (let i = 0; i < n; i += 1) { const x = -a + w * (i + 0.5); m.paint('trim', 'plaster').box(x - 1, y, b, x + 1, y + 0.1, b + 0.6, 'n').paint('#35332f', 'rail').box(x - 0.95, y + 0.1, b, x + 0.95, y + 1, b + 0.56, 'dun'); } }
    m.paint('trim', 'plaster').box(-a - 0.1, h - 0.5, b, a + 0.1, h, b + 0.5, 'n');
    if (p.cover !== 'flat') { m.paint('roof', p.cover).gable(0, h, 0, p.w, p.d, p.d * 0.2, 0.4, () => m.paint('wall', 'plaster')); return; }
    m.paint('wall', 'plaster').parapet(0, h, 0, p.w, p.d, 1.1, '#a89a84', 0.25);
    if (m.r.odds(p.attic)) m.paint('trim', 'plaster').box(-a * 0.35, h + 1.1, b - 0.3, a * 0.35, h + 2, b, 'd').tri([-a * 0.35, h + 2, b], [a * 0.35, h + 2, b], [0, h + 2.8, b]);
    m.paint('wall', 'plaster').block(a * 0.4, h, -b * 0.4, 3, 2.6, 3.4).paint('#5a7d92').lathe(-a * 0.4, h, -b * 0.3, [[0.7, 0], [0.7, 1.3], [0, 1.5]], 7);
  },
});
