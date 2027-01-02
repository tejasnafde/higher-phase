import { fit, kind } from '../kind';
import type { Front } from '../mason';

/** The flats of Vladivostok on their hills: one section a step below the next, a tall foot of stone on the low side, and balconies that each family closed in its own way and colour. */
export default kind({
  name: 'hillslab', says: 'A slab that climbs: sections in steps, a tall stone foot, balconies each closed in its own way', size: 'great', over: 2,
  base: { w: 64, d: 12, storeys: 9, sections: 4, rise: 1.4, own: 0.85, skin: 'panel' as 'panel' | 'brick' },
  make(m, p) {
    const f = 2.8, l = p.w / p.sections, b = p.d / 2, tones = ['#dedbd0', '#7f9cab', '#c9b088', '#8fa08a', '#a5604a', '#b9bdb8', '#5f7f93'] as const, win: Front = { bay: 3.2, storey: f, w: 1.45, h: 1.4, sill: 0.85, pane: '#36424a', frame: '#dedbd0', edge: 0.09, panes: [2, 1] };
    for (let i = 0; i < p.sections; i += 1) {
      const x0 = -p.w / 2 + i * l, x1 = x0 + l, y = 1 + i * p.rise, h = y + p.storeys * f, last = i === p.sections - 1;
      // The foot stays deep in the ground; the step shows at each joint.
      m.paint('#7a7268', 'stone').quad([x0, -4, b], [x1, -4, b], [x1, y, b], [x0, y, b]).paint('wall', p.skin, win, 1 - (i % 2) * 0.05).quad([x0, y, b], [x1, y, b], [x1, h, b], [x0, h, b]).quad([x1, -4, -b], [x0, -4, -b], [x0, h, -b], [x1, h, -b]).paint('#77716a', 'felt').quad([x0, h, b], [x1, h, b], [x1, h, -b], [x0, h, -b]);
      if (last) m.paint('wall', p.skin, { ...win, bay: 6, w: 1, odds: 0.3 }).quad([x1, 0, b], [x1, 0, -b], [x1, h, -b], [x1, h, b]); m.paint('wall', p.skin, i === 0 ? { ...win, bay: 6, w: 1, odds: 0.3 } : null, 0.92).quad([x0, i === 0 ? -4 : h - p.rise - 0.2, -b], [x0, i === 0 ? -4 : h - p.rise - 0.2, b], [x0, h, b], [x0, h, -b]);
      if (!m.near) { m.paint('trim', 'plaster', { bay: l / 3, storey: f, w: l / 3 - 1, h: 1.4, sill: 1.1, pane: '#4b5a62', odds: p.own }).quad([x0 + 1, y + f, b + 1], [x1 - 1, y + f, b + 1], [x1 - 1, h, b + 1], [x0 + 1, h, b + 1]); continue; }
      const n = fit(l, 5.2);
      for (let k = 0; k < n; k += 1) for (let s = 1; s < p.storeys; s += 1) {
        const x = x0 + (l * (k + 0.5)) / n, z = b + 1, v = y + s * f, tone = m.r.of(tones), shut = m.r.odds(p.own), r = 1.5;
        m.paint(shut ? tone : 'trim', m.r.odds(0.5) ? 'sheet' : 'boards').quad([x - r, v - 0.1, z], [x + r, v - 0.1, z], [x + r, v + 1, z], [x - r, v + 1, z]).paint('wall', 'plaster', null, 0.7).quad([x + r, v - 0.1, z], [x + r, v - 0.1, b], [x + r, v + (shut ? f - 0.2 : 1), b], [x + r, v + (shut ? f - 0.2 : 1), z]);
        if (shut) m.paint(tone, 'plain', { bay: 3, storey: f - 1.2, w: 2.85, h: 1.45, sill: 0.05, pane: '#4b5a62', frame: m.r.odds(0.6) ? '#e6e4dc' : '#8a6f50', edge: 0.1, panes: [m.r.odds(0.5) ? 3 : 4, 1] }).quad([x - r, v + 1, z], [x + r, v + 1, z], [x + r, v + f - 0.2, z], [x - r, v + f - 0.2, z]);
      }
      m.paint('wall', p.skin, null, 0.9).block(x0 + l / 2, h, 0, 3.6, 2.4, 3.6);
    }
  },
});
