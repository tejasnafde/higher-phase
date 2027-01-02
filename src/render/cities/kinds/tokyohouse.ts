import { kind } from '../kind';
import type { Front } from '../mason';

/** A narrow house of two or three floors on a plot that leaves it an arm's length on each side: Tokyo by the hundred thousand. */
export default kind({
  name: 'tokyohouse', says: 'Two or three narrow floors, grey tile or a cut roof, a balcony for the bedding', size: 'house', over: 1.4,
  base: { w: 6.5, d: 9, storeys: 2, roof: 'gable' as 'gable' | 'hip' | 'cut' | 'flat', cover: 'tile' as 'tile' | 'slate', of: 'plaster' as 'plaster' | 'boards' | 'sheet', car: true },
  make(m, p) {
    const f = 2.8, h = p.storeys * f + 0.2, a = p.w / 2, b = p.d / 2, win: Front = { bay: 2.6, storey: f, w: 1.5, h: 1.1, sill: 0.95, pane: '#4d5b60', frame: '#55534f', edge: 0.08, panes: [2, 1], odds: 0.72, boxes: 0.1 };
    m.paint('wall', p.of, win).box(-a, 0, -b, a, h, b, 'du');
    const roof = (): void => {
      m.paint('roof', p.cover);
      if (p.roof === 'hip') m.hip(0, h, 0, p.w, p.d, 1.7, 0.5);
      else if (p.roof === 'gable') m.within(0, h, 0, 90, (q) => q.gable(0, 0, 0, p.d, p.w, p.w * 0.27, 0.45, () => q.paint('wall', p.of)));
      else if (p.roof === 'cut') m.lean(0, h - 0.1, 0, p.w, p.d, 2.2, 0.2).paint('wall', p.of).tri([a, h, b], [a, h, -b], [a, h + 2.1, -b]).tri([-a, h, -b], [-a, h, b], [-a, h + 2.1, -b]).quad([a, h, -b], [-a, h, -b], [-a, h + 2.1, -b], [a, h + 2.1, -b]);
      else m.paint('wall', p.of).parapet(0, h, 0, p.w, p.d, 0.8, '#8f8d86', 0.15);
    };
    roof();
    if (!m.near) return;
    if (p.storeys > 1 && p.roof !== 'cut') { const y = f + 0.15, x0 = -a + 0.2, x1 = a * 0.55; m.paint('trim', 'boards').box(x0, y, b, x1, y + 1.05, b + 0.95, 'nu').paint('#3f4b50').quad([x0 + 0.3, y + 0.1, b + 0.03], [x1 - 0.3, y + 0.1, b + 0.03], [x1 - 0.3, y + 2, b + 0.03], [x0 + 0.3, y + 2, b + 0.03]); m.paint(m.r.of(['#e9e4d8', '#c9d3d6', '#d8a9a0'])).quad([x0 + 0.5, y + 0.35, b + 1], [x0 + 2, y + 0.35, b + 1], [x0 + 2, y + 1.15, b + 1], [x0 + 0.5, y + 1.15, b + 1]); }
    if (p.cover === 'tile' && p.roof !== 'flat') m.paint('roof', 'tile').lean(0, f - 0.1, b + 0.3, p.w, 0.3, 0.35, 0.3);
    if (p.car) m.paint('#2e2f30').quad([-a + 0.2, 0, b + 0.04], [a * 0.15, 0, b + 0.04], [a * 0.15, 2.2, b + 0.04], [-a + 0.2, 2.2, b + 0.04]);
    m.paint('#6a4f3a', 'boards').quad([a * 0.35, 0.1, b + 0.05], [a * 0.35 + 0.9, 0.1, b + 0.05], [a * 0.35 + 0.9, 2.2, b + 0.05], [a * 0.35, 2.2, b + 0.05]).paint('#d2d0c8').block(a * 0.82, 0.15, b + 0.3, 0.8, 0.6, 0.35).paint('#4f6334', 'leaf').block(a * 0.82, 0, b + 0.75, 0.6, 0.9, 0.4);
  },
});
