import { kind } from '../kind';
import type { Front } from '../mason';

/** The seventeen floors of Moscow (series P-44 and its kin, from 1979 on): sections set side by side and sometimes back from each other, stacks of three-cornered bays, a crown over the top, seams between the panels. */
export default kind({
  name: 'p44', says: 'Moscow, seventeen floors: sections in a row or in steps, three-cornered bays, a crown on top', size: 'great', over: 2.4,
  base: { w: 52, d: 15, storeys: 17, sections: 2, step: 0, bays: true, crown: true, colour: 'bays' as 'bays' | 'ends' | 'none' },
  make(m, p) {
    const f = 2.8, n = p.sections, l = p.w / n, h = 1.2 + p.storeys * f, deep = p.d - p.step, win: Front = { bay: 3.25, storey: f, w: 1.55, h: 1.45, sill: 0.8, pane: '#36424a', frame: '#e6e4dc', edge: 0.08, panes: [2, 1] }, blind: Front = { ...win, bay: 7, w: 1, odds: 0.5 };
    for (let i = 0; i < n; i += 1) {
      const x0 = -p.w / 2 + i * l, x1 = x0 + l, z1 = p.d / 2 - (i % 2 ? p.step : 0), z0 = z1 - deep, top = h;
      m.paint('wall', 'panel', win).quad([x0, 0, z1], [x1, 0, z1], [x1, top, z1], [x0, top, z1]).quad([x1, 0, z0], [x0, 0, z0], [x0, top, z0], [x1, top, z0]);
      if (i === n - 1 || p.step > 0) m.paint(p.colour === 'ends' ? 'accent' : 'wall', 'panel', blind, 0.96).quad([x1, 0, z1], [x1, 0, z0], [x1, top, z0], [x1, top, z1]);
      if (i === 0 || p.step > 0) m.paint(p.colour === 'ends' ? 'accent' : 'wall', 'panel', blind, 0.96).quad([x0, 0, z0], [x0, 0, z1], [x0, top, z1], [x0, top, z0]);
      m.paint('#8a857c', 'felt').quad([x0, top, z1], [x1, top, z1], [x1, top, z0], [x0, top, z0]);
      if (!m.near) { if (p.bays) m.paint(p.colour === 'bays' ? 'accent' : 'trim', 'panel', { ...win, bay: l / 2, w: 1.6 }).quad([x0 + l * 0.12, 1.2 + f, z1 + 0.9], [x0 + l * 0.36, 1.2 + f, z1 + 0.9], [x0 + l * 0.36, top, z1 + 0.9], [x0 + l * 0.12, top, z1 + 0.9]).quad([x0 + l * 0.64, 1.2 + f, z1 + 0.9], [x0 + l * 0.88, 1.2 + f, z1 + 0.9], [x0 + l * 0.88, top, z1 + 0.9], [x0 + l * 0.64, top, z1 + 0.9]); continue; }
      // Loggias in the middle, each closed by those who live behind it, and bays with three corners to both sides.
      for (const u of [0.14, 0.86]) { const x = x0 + l * u, r = 1.75, y = 1.2 + f; if (p.bays) for (const [a, b] of [[[x - r, z1], [x, z1 + 1.35]], [[x, z1 + 1.35], [x + r, z1]]] as const) m.paint(p.colour === 'bays' ? 'accent' : 'trim', 'panel', { bay: 2.2, storey: f, w: 1.3, h: 1.45, sill: 0.8, pane: '#36424a', frame: '#e6e4dc', edge: 0.1, panes: [1, 1] }).quad([a[0], y, a[1]], [b[0], y, b[1]], [b[0], top + 0.6, b[1]], [a[0], top + 0.6, a[1]]); if (p.bays) m.paint('#5a554d').tri([x - r, y, z1], [x + r, y, z1], [x, y, z1 + 1.35]); }
      for (const u of [0.36, 0.64]) for (let s = 1; s < p.storeys; s += 1) { const x = x0 + l * u, y = 1.2 + s * f, own = m.r.next(); m.paint(own < 0.5 ? 'trim' : own < 0.7 ? 'wall' : 'accent', 'panel', null, 0.94 + m.r.next() * 0.1).quad([x - 1.55, y, z1 + 0.95], [x + 1.55, y, z1 + 0.95], [x + 1.55, y + 1.05, z1 + 0.95], [x - 1.55, y + 1.05, z1 + 0.95]); if (own > 0.28) m.paint('#aab2b3', 'plain', { bay: 3.1, storey: f - 1.05, w: 3, h: 1.6, sill: 0.03, pane: '#4b5a62', frame: own < 0.6 ? '#e6e4dc' : '#9a8468', edge: 0.1, panes: [3, 1] }).quad([x - 1.55, y + 1.05, z1 + 0.93], [x + 1.55, y + 1.05, z1 + 0.93], [x + 1.55, y + f, z1 + 0.93], [x - 1.55, y + f, z1 + 0.93]); }
      for (const u of [0.36, 0.64]) for (const s of [-1, 1]) { const x = x0 + l * u + s * 1.56; m.paint('wall', 'panel', null, 0.8).leaf([x, 1.2 + f, z1], [x, 1.2 + f, z1 + 0.95], [x, top, z1 + 0.95], [x, top, z1]); }
      // The door to the yard side, and the house of the lift.
      m.paint('trim', 'concrete').block(x0 + l / 2, 2.9, z0 - 1, 5, 0.3, 2, '').paint('#5a4636').quad([x0 + l / 2 + 1, 0, z0 - 0.05], [x0 + l / 2 - 1, 0, z0 - 0.05], [x0 + l / 2 - 1, 2.5, z0 - 0.05], [x0 + l / 2 + 1, 2.5, z0 - 0.05]);
      if (p.crown) for (const z of [z1, z0 + 0.3]) m.paint('trim', 'panel').box(x0 + 1, top, z - 0.3, x1 - 1, top + 1.9, z, 'd'); m.paint('wall', 'panel', null, 0.92).block(x0 + l / 2, top, (z0 + z1) / 2, 6.5, 3.6, 5);
    }
  },
});
