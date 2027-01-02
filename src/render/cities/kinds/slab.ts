import { fit, kind, type Kind } from '../kind';
import type { Front } from '../mason';

/** What lies on the front of a slab. */
export type SlabFront = 'plain' | 'loggias' | 'balconies' | 'gallery';
const base = { w: 60, d: 12.5, storeys: 9, front: 'loggias' as SlabFront, skin: 'panel' as 'panel' | 'plaster' | 'brick', cap: 'flat' as 'flat' | 'hip', stairs: 4, tanks: false, glazed: 0.5, painted: false, bay: 3.2 };
/** The long house of flats, set up from parts of a works. The same idea stands from Havana to Ulaanbaatar; its skin, its balconies and its height tell where. */
const slab: Kind<typeof base> = kind({
  name: 'slab', says: 'The long block of flats: panels, loggias, balconies or galleries', size: 'block', base, over: 2,
  make(m, p) {
    const f = 2.85, plinth = 0.9, h = plinth + p.storeys * f, a = p.w / 2, b = p.d / 2, skin = p.skin;
    const win: Front = { bay: p.bay, storey: f, w: 1.5, h: 1.4, sill: 0.85, pane: '#38434b', frame: '#dcd8cc', edge: 0.07, panes: [2, 1], boxes: p.tanks ? 0.25 : 0.04 };
    const end: Front = { bay: 6, storey: f, w: 0.9, h: 1.2, sill: 0.9, pane: '#38434b', frame: '#dcd8cc', panes: [1, 1], odds: skin === 'panel' ? 0.25 : 0.8 };
    m.paint('#857c70', 'concrete').box(-a, 0, -b, a, plinth, b, 'du');
    m.paint('wall', skin, win).quad([a, plinth, -b], [-a, plinth, -b], [-a, h, -b], [a, h, -b]).quad([-a, plinth, b], [a, plinth, b], [a, h, b], [-a, h, b]);
    m.paint(p.painted ? 'accent' : 'wall', skin, end, p.painted ? 1 : 0.95).quad([a, plinth, b], [a, plinth, -b], [a, h, -b], [a, h, b]).quad([-a, plinth, -b], [-a, plinth, b], [-a, h, b], [-a, h, -b]);
    const n = fit(p.w, p.bay), w = p.w / n;
    if (m.near) {
      // Stairs to the north with their own doors; flats to the south with what is hung before them.
      for (let i = 0; i < p.stairs; i += 1) {
        const x = -a + (p.w * (i + 0.5)) / p.stairs;
        m.paint('wall', skin, { bay: 1.6, storey: f, w: 1.1, h: 0.9, pane: '#4b5a60', panes: [1, 1] }, 0.88).box(x - 1.4, plinth, -b - 0.25, x + 1.4, h + 0.3, -b, 'dsu').paint('trim').block(x, 2.6, -b - 1, 3.4, 0.25, 1.8, '').paint('#4a4038').quad([x + 0.9, 0, -b - 0.3], [x - 0.9, 0, -b - 0.3], [x - 0.9, 2.3, -b - 0.3], [x + 0.9, 2.3, -b - 0.3]);
      }
      if (p.front === 'gallery') for (let s = 1; s < p.storeys; s += 1) { const y = plinth + s * f; m.paint('trim', 'concrete').box(-a, y - 0.2, b, a, y + 1, b + 1.3, 'ndu').paint('#3c3833').quad([-a, y - 0.2, b], [a, y - 0.2, b], [a, y - 0.2, b + 1.3], [-a, y - 0.2, b + 1.3]); }
      else if (p.front !== 'plain') {
        // A stack of them from the first floor to the top: a rail, a side, and for some a glazing their people put in.
        for (let i = 0; i < n; i += 1) {
          if (p.front === 'balconies' ? i % 3 === 1 : i % 4 === 0) continue;
          const x0 = -a + i * w + 0.25, x1 = x0 + w - 0.5, out = p.front === 'loggias' ? 1 : 1.15, rail: Front = { bay: w, storey: f, w: w - 0.9, h: f - 1.35, sill: 1.15, pane: '#4a5961', frame: '#cfc9bb', edge: 0.08, panes: [3, 1], odds: p.glazed }, y = plinth + f;
          m.paint(m.r.odds(0.5) ? 'trim' : 'wall', p.front === 'loggias' ? skin : 'plaster', rail, 0.96).quad([x0, y, b + out], [x1, y, b + out], [x1, h - 0.3, b + out], [x0, h - 0.3, b + out]).paint('wall', 'plaster', null, 0.8).quad([x1, y, b + out], [x1, y, b], [x1, h - 0.3, b], [x1, h - 0.3, b + out]).quad([x0, y, b], [x0, y, b + out], [x0, h - 0.3, b + out], [x0, h - 0.3, b]).paint('#433e39').quad([x0, y, b], [x1, y, b], [x1, y, b + out], [x0, y, b + out]).paint('trim', 'concrete').quad([x0, h - 0.3, b + out], [x1, h - 0.3, b + out], [x1, h - 0.3, b], [x0, h - 0.3, b]);
        }
      }
    } else if (p.front !== 'plain') m.paint('trim', 'plaster', { bay: p.front === 'gallery' ? p.w : w, storey: f, w: w * 0.6, h: 1.4, sill: 1.1, pane: '#4a5961', odds: p.front === 'gallery' ? 1 : p.glazed }, 0.97).quad([-a + w, plinth + f, b + 1], [a - w * 0.3, plinth + f, b + 1], [a - w * 0.3, h - 0.3, b + 1], [-a + w, h - 0.3, b + 1]);
    if (p.cap === 'hip') { m.paint('roof', 'sheet').hip(0, h, 0, p.w, p.d, 2.8, 0.5); return; }
    m.paint('wall', skin).parapet(0, h, 0, p.w, p.d, 0.8, '#77716a', 0.3);
    if (m.near) for (let i = 0; i < p.stairs; i += 1) { const x = -a + (p.w * (i + 0.5)) / p.stairs; m.paint('wall', 'plaster', null, 0.95).block(x, h, -b * 0.3, 3.4, 2.5, 3.2); if (p.tanks) m.paint('#23272a').lathe(Math.min(x + 4, a - 1), h + 0.5, 0, [[0.9, 0], [0.9, 1.5], [0.4, 1.9], [0, 1.9]], 7); }
  },
});
export default slab;
