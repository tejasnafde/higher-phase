import { fit, kind } from '../kind';
import type { Front } from '../mason';

/** The six floors without a lift of Beijing in the years after 1978: every room that can looks south, every balcony is a glazed room now, with a cage, a cooler and washing; some got a pitched cap of blue or red sheet before 2008. */
export default kind({
  name: 'sunslab', says: 'Beijing, six floors to the sun: glazed balconies with cages and coolers, some with a sheet cap', size: 'great', over: 2,
  base: { w: 62, d: 11.5, storeys: 6, stairs: 4, cap: 'flat' as 'flat' | 'sheet', skin: 'plaster' as 'plaster' | 'brick' | 'panel', cages: 0.55 },
  make(m, p) {
    const f = 2.75, h = 0.6 + p.storeys * f, a = p.w / 2, b = p.d / 2, n = fit(p.w, 3.9), w = p.w / n, south: Front = { bay: w, storey: f, w: 1.7, h: 1.5, sill: 0.8, pane: '#3a464c', frame: '#e2e2dc', edge: 0.09, panes: [2, 1], boxes: 0.55 }, north: Front = { ...south, w: 1.1, h: 1.2, boxes: 0.3 };
    m.paint('wall', p.skin, north).quad([a, 0, -b], [-a, 0, -b], [-a, h, -b], [a, h, -b]).paint('wall', p.skin, south).quad([-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]).paint('wall', p.skin, null, 0.95).quad([a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]).quad([-a, 0, -b], [-a, 0, b], [-a, h, b], [-a, h, -b]);
    if (p.cap === 'sheet') m.paint('accent', 'sheet').gable(0, h, 0, p.w, p.d, 2.3, 0.5, () => m.paint('wall', p.skin)); else m.paint('#8c867c', 'felt').quad([-a, h + 0.1, b], [a, h + 0.1, b], [a, h + 0.1, -b], [-a, h + 0.1, -b]);
    if (!m.near) { m.paint('trim', 'plaster', { bay: w * 2, storey: f, w: w * 1.2, h: 1.5, sill: 1, pane: '#4f6068', frame: '#e2e2dc', edge: 0.1, panes: [4, 1] }, 0.95).quad([-a + w * 0.5, 0.6, b + 1.1], [a - w * 0.5, 0.6, b + 1.1], [a - w * 0.5, h, b + 1.1], [-a + w * 0.5, h, b + 1.1]); return; }
    for (let i = 0; i < n; i += 2) for (let s = 0; s < p.storeys; s += 1) {
      const x0 = -a + i * w + 0.2, x1 = Math.min(a, x0 + w * 1.15), y = 0.6 + s * f, z = b + 1.15, white = m.r.odds(0.7);
      m.paint(m.r.odds(0.75) ? 'trim' : 'wall', 'plaster', null, 0.9 + m.r.next() * 0.12).quad([x0, y, z], [x1, y, z], [x1, y + 0.95, z], [x0, y + 0.95, z]).paint('#c9ccc8', 'plain', { bay: x1 - x0, storey: f - 0.95, w: x1 - x0 - 0.12, h: 1.68, sill: 0.04, pane: '#50626a', frame: white ? '#eceae2' : '#7f8a86', edge: 0.08, panes: [4, 1] }).quad([x0, y + 0.95, z], [x1, y + 0.95, z], [x1, y + f, z], [x0, y + f, z]).paint('trim', 'plaster', null, 0.78).quad([x1, y, z], [x1, y, b], [x1, y + f, b], [x1, y + f, z]);
      if (m.r.odds(p.cages)) m.paint('#8f9492', 'lattice').quad([x0 + 0.2, y + 0.9, z + 0.4], [x1 - 0.2, y + 0.9, z + 0.4], [x1 - 0.2, y + 2, z + 0.4], [x0 + 0.2, y + 2, z + 0.4]);
    }
    for (let i = 0; i < p.stairs; i += 1) { const x = -a + (p.w * (i + 0.5)) / p.stairs; m.paint('wall', p.skin, { bay: 2.6, storey: f, w: 1.3, h: 0.8, sill: 1, pane: '#4b5a60', panes: [1, 1] }, 0.9).box(x - 1.3, 0, -b - 0.3, x + 1.3, h + (p.cap === 'flat' ? 2 : 0), -b, 'dsu').paint('#5a4a3c').quad([x + 0.7, 0, -b - 0.34], [x - 0.7, 0, -b - 0.34], [x - 0.7, 2.2, -b - 0.34], [x + 0.7, 2.2, -b - 0.34]).paint('trim', 'concrete').block(x, 2.5, -b - 1, 2.6, 0.2, 1.4, ''); if (p.cap === 'flat') m.paint('#b9c0c0', 'glass').within(x + 3, h + 0.7, 0, 0, (q) => q.leaf([-1.6, 0, 1], [1.6, 0, 1], [1.6, 1.4, -0.5], [-1.6, 1.4, -0.5])); }
    if (p.cap === 'flat') m.paint('wall', p.skin).parapet(0, h, 0, p.w, p.d, 0.7, '#8c867c', 0.25);
  },
});
