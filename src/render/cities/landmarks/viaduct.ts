import { landmark } from '../landmark';

/** The long low bridge over the lagoon of Lagos: spans of beams on pairs of piers, hour after hour of it. Only what any such bridge has is drawn. */
export default landmark({
  name: 'viaduct', says: 'The long bridge over the lagoon of Lagos: low spans on pairs of piers',
  base: { w: 2400, d: 26, h: 14 },
  stands: [{ at: [3.4020, 6.4868], turn: 99, free: 30, how: { w: 5300, d: 26, h: 14 } }],
  make(m, p) {
    const a = p.w / 2, b = p.d / 2, n = Math.round(p.w / (m.near ? 48 : 240)), y = p.h;
    m.paint('#a59d8f', 'concrete').box(-a, y - 2.2, -b, a, y, b, '').paint('#6b6966').quad([-a, y + 0.05, b - 1.5], [a, y + 0.05, b - 1.5], [a, y + 0.05, -b + 1.5], [-a, y + 0.05, -b + 1.5]).paint('#c2baaa', 'concrete').box(-a, y, -0.4, a, y + 0.9, 0.4).box(-a, y, b - 0.5, a, y + 1, b).box(-a, y, -b, a, y + 1, -b + 0.5);
    for (let i = 0; i < n; i += 1) { const x = -a + (p.w * (i + 0.5)) / n; m.paint('#948c7f', 'concrete').block(x, y - 3.8, 0, 3, 1.6, p.d - 2, ''); for (const z of [-b * 0.55, b * 0.55]) m.block(x, -6, z, 2.4, y + 2.2, 2.4, 'du'); }
  },
});
