import { kind } from '../kind';
import type { Front } from '../mason';

/** A tower of flats or of offices: a shaft with wings, balconies at its corners, a foot for shops or cars, and its crown. */
export default kind({
  name: 'tower', says: 'A tower of flats on a foot of shops, with balconies at its corners', size: 'great', over: 2.5,
  base: { w: 24, d: 22, storeys: 28, foot: 3, skin: 'flats' as 'flats' | 'glass', crown: 'tank' as 'tank' | 'frame' | 'plain' | 'hip', wings: true },
  make(m, p) {
    const f = 3.1, y0 = p.foot * 3.6, h = y0 + p.storeys * f, a = p.w / 2, b = p.d / 2, win: Front = { bay: 3.1, storey: f, w: 1.9, h: 1.6, sill: 0.8, pane: '#3f5058', frame: '#d9d5ca', panes: [2, 1], band: 0.18, boxes: 0.1 }, car: Front = { bay: 5, storey: 3.6, w: 4.2, h: 1.7, sill: 1.1, pane: '#2d2f31', frame: '#9a9488', edge: 0.02, panes: [1, 1] };
    const skin = (shade = 1): void => { if (p.skin === 'glass') m.paint('wall', 'glass', { bay: 1.6, storey: 3.7, w: 1.4, h: 3 }, shade); else m.paint('wall', 'plaster', win, shade); };
    if (p.foot > 0) m.paint('trim', 'concrete', car).box(-a, 0, -b, a, y0, b, 'du').paint('#8f8778', 'concrete').quad([-a, y0, b], [a, y0, b], [a, y0, -b], [-a, y0, -b]);
    const s = p.foot > 0 ? 0.84 : 1, u = a * s, v = b * s;
    if (!p.wings || p.skin === 'glass') { skin(); m.box(-u, y0, -v, u, h, v, 'du'); } else { skin(); m.box(-u, y0, -v * 0.62, u, h - f, v * 0.62, 'du'); skin(0.96); m.box(-u * 0.6, y0, -v, u * 0.6, h, v, 'du').paint('#8a8377', 'concrete').quad([-u, h - f, v * 0.62], [u, h - f, v * 0.62], [u, h - f, -v * 0.62], [-u, h - f, -v * 0.62]); }
    m.paint('#8a8377', 'concrete').quad([-u, h, v], [u, h, v], [u, h, -v], [-u, h, -v]);
    if (!p.wings || p.skin === 'glass') void 0; else if (m.near) {
      // Balconies sit in the corners between shaft and wings, one over the other.
      const k = { bay: 2.4, storey: f, w: 0.1, h: 0.1, rail: 1.05, frame: '#8b8a84', odds: 0 } as const;
      for (const [x, z] of [[1, 1], [-1, 1], [1, -1], [-1, -1]] as const) for (let i = 1; i < p.storeys - 1; i += 2) { const y = y0 + i * f, x0 = u * 0.6 * x, x1 = (u * 0.6 + 2.4) * x, z0 = v * 0.62 * z, z1 = (v * 0.62 + 2) * z; m.paint('trim', 'plaster', k).box(Math.min(x0, x1), y, Math.min(z0, z1), Math.max(x0, x1), y + 1.05, Math.max(z0, z1), (x > 0 ? 'w' : 'e') + (z > 0 ? 'n' : 's') + 'u'); }
    }
    if (p.crown === 'hip') { m.paint('roof', 'sheet').hip(0, h, 0, u * 2, v * 2, 5, 0.6); return; }
    m.paint(p.skin === 'glass' ? 'trim' : 'wall', 'plaster').block(0, h, 0, u, 4.2, v);
    if (p.crown === 'tank') m.paint('trim', 'concrete').block(u * 0.1, h + 4.2, 0, u * 0.6, 2.6, v * 0.6);
    if (p.crown === 'frame' && m.near) { m.paint('trim'); for (const x of [-u + 0.4, u - 0.4]) for (const z of [-v + 0.4, v - 0.4]) m.block(x, h, z, 0.7, 7, 0.7); for (const z of [-v + 0.4, v - 0.4]) m.block(0, h + 6.3, z, u * 2, 0.7, 0.7, ''); for (const x of [-u + 0.4, u - 0.4]) m.block(x, h + 6.3, 0, 0.7, 0.7, v * 2, ''); }
  },
});
