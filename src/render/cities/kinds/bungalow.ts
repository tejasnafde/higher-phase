import { kind } from '../kind';
import type { Front } from '../mason';

/** One or two floors under a broad roof, with a deep porch against sun and rain: the warm countries. */
export default kind({
  name: 'bungalow', says: 'Low under a broad roof, with a deep porch against sun and rain', size: 'house', over: 2,
  base: { w: 13, d: 11, storeys: 1, cover: 'tile' as 'tile' | 'sheet' | 'thatch', porch: 'posts' as 'posts' | 'arches' | 'monkey' | 'none', pitch: 0.34, stilts: 0 },
  make(m, p) {
    const f = 3.2, y0 = p.stilts > 0 ? p.stilts : 0.45, h = y0 + p.storeys * f, a = p.w / 2, b = p.d / 2, g = p.porch === 'none' ? b : b - 2.3, win: Front = { bay: 2.9, storey: f, w: 1.1, h: 1.45, sill: 0.95, pane: '#33393a', frame: '#e6ddc8', edge: 0.1, panes: [2, 2], shutters: 0.6, shut: 0.2, brow: 0.1 };
    if (p.stilts > 0) { m.paint('#6a5846', 'boards'); if (m.near) for (const x of [-a + 0.3, 0, a - 0.3]) for (const z of [-b + 0.3, 0, b - 0.3]) m.block(x, 0, z, 0.22, y0, 0.22); m.box(-a, y0 - 0.2, -b, a, y0, b, ''); } else m.paint('#8a7d6c', 'stone').box(-a, 0, -b, a, y0, b, 'd');
    m.paint('wall', 'plaster', win).box(-a, y0, -b, a, h, g, 'du');
    m.paint('roof', p.cover).hip(0, h, 0, p.w, p.d, p.d * p.pitch, 0.9);
    if (!m.near) { if (p.porch !== 'none') m.paint('#4b4037').quad([-a, h - 0.05, g], [a, h - 0.05, g], [a, h - 0.05, b + 0.9], [-a, h - 0.05, b + 0.9]); return; }
    m.paint('#4b4037').quad([-a - 0.9, h - 0.1, -b - 0.9], [a + 0.9, h - 0.1, -b - 0.9], [a + 0.9, h - 0.1, b + 0.9], [-a - 0.9, h - 0.1, b + 0.9]);
    if (p.porch === 'arches') m.paint('wall', 'plaster', { bay: 2.6, storey: f, w: 1.9, h: 2.5, sill: 0, pane: '#4a4038', frame: '#cfc2a6', edge: 0.02, panes: [1, 1], arch: 1 }, 1.05).box(-a, y0, g, a, h, b, 'dun');
    else if (p.porch !== 'none') { const n = Math.max(2, Math.round(p.w / 3.2)); m.paint('trim', 'plaster'); for (let i = 0; i <= n; i += 1) m.block(-a + 0.15 + ((p.w - 0.3) * i) / n, y0, b - 0.15, 0.26, h - y0, 0.26, 'du'); m.paint('trim', 'rail').quad([-a, y0, b - 0.1], [a, y0, b - 0.1], [a, y0 + 0.85, b - 0.1], [-a, y0 + 0.85, b - 0.1]); }
    // The pointed hood of boards over porch and window that old Bangalore calls a monkey top.
    if (p.porch === 'monkey') m.paint('trim', 'boards').box(-2.2, h - 0.9, b, 2.2, h + 0.2, b + 0.9, 'nd').tri([-2.5, h + 0.2, b + 1], [2.5, h + 0.2, b + 1], [0, h + 2.5, b + 1]).paint('roof', p.cover).quad([-2.7, h + 0.05, b + 1.1], [0, h + 2.6, b + 1.1], [0, h + 2.6, b - 2.4], [-2.7, h + 0.05, b - 2.4]).quad([0, h + 2.6, b + 1.1], [2.7, h + 0.05, b + 1.1], [2.7, h + 0.05, b - 2.4], [0, h + 2.6, b - 2.4]);
    m.paint('accent', 'boards').quad([-0.6, y0, g + 0.04], [0.6, y0, g + 0.04], [0.6, y0 + 2.3, g + 0.04], [-0.6, y0 + 2.3, g + 0.04]).paint('#9a9082', 'stone').box(-1.2, 0, b, 1.2, y0 * 0.5, b + 0.7, 'dn');
  },
});
