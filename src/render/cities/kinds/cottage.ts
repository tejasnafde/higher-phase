import { kind } from '../kind';
import type { Front } from '../mason';

/** A small house with a pitched roof, of boards, brick or plaster: the north and the steppe, with a porch and a stove pipe. */
export default kind({
  name: 'cottage', says: 'A small house under a steep roof: boards, brick or plaster, a porch, a chimney', size: 'house',
  base: { w: 9, d: 7.5, storeys: 1, of: 'boards' as 'boards' | 'brick' | 'plaster', roof: 'gable' as 'gable' | 'hip' | 'mansard', cover: 'sheet' as 'sheet' | 'tile' | 'slate' | 'thatch', pitch: 0.38, porch: true, attic: true },
  make(m, p) {
    const f = 2.8, h = 0.5 + p.storeys * f, a = p.w / 2, b = p.d / 2, win: Front = { bay: 2.5, storey: f, w: 1, h: 1.25, pane: '#37434a', frame: '#ece7da', edge: 0.12, panes: [2, 2], brow: p.of === 'boards' ? 0.14 : 0, shutters: p.cover === 'sheet' ? 0.3 : 0 };
    if (m.near) m.paint('#7f776b', 'stone').box(-a - 0.05, 0, -b - 0.05, a + 0.05, 0.5, b + 0.05);
    m.paint('wall', p.of, win).box(-a, m.near ? 0.5 : 0, -b, a, h, b, 'du');
    const rise = p.d * p.pitch;
    m.paint('roof', p.cover);
    if (p.roof === 'hip') m.hip(0, h, 0, p.w, p.d, rise, 0.5);
    else if (p.roof === 'mansard' && m.near) { const k = 0.62; for (const s of [0, 180]) m.within(0, h, 0, s, (q) => q.quad([-a - 0.3, -0.1, b + 0.3], [a + 0.3, -0.1, b + 0.3], [a + 0.3, rise * 0.75, b * k], [-a - 0.3, rise * 0.75, b * k]).quad([-a - 0.3, rise * 0.75, b * k], [a + 0.3, rise * 0.75, b * k], [a + 0.3, rise * 1.05, 0], [-a - 0.3, rise * 1.05, 0])); m.paint('wall', p.of); for (const s of [0, 180]) m.within(0, h, 0, s, (q) => q.quad([a, 0, b], [a, 0, -b], [a, rise * 0.75, -b * k], [a, rise * 0.75, b * k]).tri([a, rise * 0.75, b * k], [a, rise * 0.75, -b * k], [a, rise * 1.05, 0])); } else m.gable(0, h, 0, p.w, p.d, rise, 0.5, () => m.paint('wall', p.of, null, 0.97));
    if (!m.near) return;
    if (p.roof === 'gable' && p.attic) for (const s of [-90, 90]) m.within(0, h, 0, s, (q) => q.paint('#ece7da').quad([-0.55, rise * 0.15, a + 0.03], [0.55, rise * 0.15, a + 0.03], [0.55, rise * 0.15 + 1, a + 0.03], [-0.55, rise * 0.15 + 1, a + 0.03]).paint('#37434a').quad([-0.42, rise * 0.15 + 0.12, a + 0.05], [0.42, rise * 0.15 + 0.12, a + 0.05], [0.42, rise * 0.15 + 0.88, a + 0.05], [-0.42, rise * 0.15 + 0.88, a + 0.05]));
    m.paint(p.of === 'brick' ? '#9a5a43' : '#8d8377', 'brick').block(a * 0.35, h + rise * 0.35, -b * 0.2, 0.6, rise * 0.65 + 1.1, 0.6);
    const x = -a * 0.45;
    m.paint('accent', 'boards').quad([x - 0.5, 0.45, b + 0.04], [x + 0.5, 0.45, b + 0.04], [x + 0.5, 2.5, b + 0.04], [x - 0.5, 2.5, b + 0.04]);
    if (p.porch) m.paint('trim', 'boards').box(x - 1, 0, b, x + 1, 0.45, b + 1.3, 'dn').box(x - 1, 0.5, b + 1.15, x - 0.88, 2.5, b + 1.28, 'du').box(x + 0.88, 0.5, b + 1.15, x + 1, 2.5, b + 1.28, 'du').paint('roof', p.cover).quad([x - 1.2, 2.5, b + 1.5], [x + 1.2, 2.5, b + 1.5], [x + 1.2, 3.1, b], [x - 1.2, 3.1, b]);
  },
});
