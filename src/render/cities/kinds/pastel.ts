import { kind } from '../kind';
import type { Front } from '../mason';

/** The flats of Pyongyang: all of one house in one fresh colour, white bands of balconies that run from end to end and are all closed alike, a cornice and a small house on the roof, the corners often round. */
export default kind({
  name: 'pastel', says: 'Pyongyang: one fresh colour, white balcony bands all alike, round corners, a crown', size: 'great', over: 1.6,
  base: { w: 54, d: 15, storeys: 14, plan: 'slab' as 'slab' | 'round' | 'point', wing: 0.3 },
  make(m, p) {
    const f = 3, h = 4.2 + p.storeys * f, a = p.w / 2, b = p.d / 2, win: Front = { bay: 3.4, storey: f, w: 1.9, h: 1.5, sill: 0.8, pane: '#46545a', frame: '#eeece4', edge: 0.1, panes: [3, 1] }, glass: Front = { bay: 3.4, storey: f, w: 3, h: 1.45, sill: 1.15, pane: '#5a6c72', frame: '#eeece4', edge: 0.08, panes: [3, 1], band: 0.2 };
    m.paint('trim', 'stone', { bay: 4.5, storey: 4.2, w: 3.4, h: 3, sill: 0.3, pane: '#3c474c', frame: '#cfcabb', panes: [2, 1] });
    if (p.plan === 'round') {
      // A drum of flats, belted in white.
      const k = m.near ? 20 : 8, r = Math.min(a, b); m.lathe(0, 0, 0, [[r, 0], [r, 4.2]], k).paint('wall', 'plaster', win).lathe(0, 4.2, 0, [[r, 0], [r, h - 4.2]], k); if (!m.near) { m.paint('trim', 'plaster').lathe(0, h, 0, [[r, 0], [0, 4]], k); return; }
      for (let i = 0; i < p.storeys; i += 3) m.paint('trim', 'plaster').lathe(0, 4.2 + i * f, 0, [[r + 0.5, 0], [r + 0.5, 0.7]], k); m.paint('#8f8a80', 'felt').lathe(0, h, 0, [[r, 0], [0, 0.3]], k).paint('trim', 'plaster').lathe(0, h, 0, [[r + 0.7, -0.6], [r + 0.7, 0.9]], k).lathe(0, h, 0, [[r * 0.55, 0], [r * 0.55, 4]], 12).paint('accent', 'sheet').lathe(0, h + 4, 0, [[r * 0.65, 0], [0, 3.4]], 12); return;
    }
    const wing = a * p.wing, z = b - 1.5;
    m.box(-a, 0, -b, a, 4.2, b, 'du').paint('wall', 'plaster', win).box(-a, 4.2, -b, a, h, z, 'dus').paint('wall', 'plaster', { ...win, w: 2.4 }).quad([-a, 4.2, z], [a, 4.2, z], [a, h, z], [-a, h, z]).paint('#8f8a80', 'felt').quad([-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]);
    // White bands over the two wings; the middle keeps the colour and stands back.
    const bands = m.near ? [[-a, -a + wing * 1.5], [a - wing * 1.5, a]] as const : [[-a, -a + wing * 1.5], [a - wing * 1.5, a]] as const;
    for (const [x0, x1] of bands) m.paint('trim', 'plaster', glass).quad([x0, 4.2, b], [x1, 4.2, b], [x1, h, b], [x0, h, b]);
    if (!m.near) { m.paint('accent', 'plaster').box(-a * 0.25, h, -b * 0.5, a * 0.25, h + 4, b * 0.5, 'dn'); return; }
    for (const [x0, x1] of bands) { m.paint('trim', 'plaster', null, 0.85).quad([x1, 4.2, b], [x1, 4.2, z], [x1, h, z], [x1, h, b]).quad([x0, 4.2, z], [x0, 4.2, b], [x0, h, b], [x0, h, z]); for (let s = 0; s < p.storeys; s += 1) { const y = 4.2 + s * f; m.paint('trim', 'plaster', null, 1.06).quad([x0, y + 0.1, b + 0.22], [x1, y + 0.1, b + 0.22], [x1, y + 1, b + 0.22], [x0, y + 1, b + 0.22]).quad([x0, y + 1, b + 0.22], [x1, y + 1, b + 0.22], [x1, y + 1, b], [x0, y + 1, b]); if (s % 2 === 1) m.paint(m.r.odds(0.5) ? '#a8485a' : '#5f7f4c', 'leaf').quad([x0 + 1, y + 1, b + 0.25], [x1 - 1, y + 1, b + 0.25], [x1 - 1, y + 1.18, b + 0.25], [x0 + 1, y + 1.18, b + 0.25]); } }
    m.paint('trim', 'plaster').box(-a - 0.6, h - 0.3, -b - 0.6, a + 0.6, h + 0.9, b + 0.6, 'd').paint('accent', 'plaster', { bay: 3, storey: 3.4, w: 1.6, h: 2, arch: 0.5, pane: '#46545a', frame: '#eeece4' }).box(-a * 0.25, h + 0.9, -b * 0.5, a * 0.25, h + 4.3, b * 0.5, 'd').paint('trim', 'plaster').block(0, h + 4.3, 0, a * 0.5 + 1.4, 0.6, b + 1.4);
    m.paint('trim', 'plaster').block(0, 3.4, b + 0.5, 8, 0.4, 2.2, '');
  },
});
