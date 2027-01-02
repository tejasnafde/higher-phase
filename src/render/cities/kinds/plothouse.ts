import { kind } from '../kind';
import type { Front } from '../mason';

/** The family house of the cities of South India and far beyond: plastered frame, a balcony, a stair to the roof, a black tank. Each in the colour its people chose. */
export default kind({
  name: 'plothouse', says: 'Plastered, flat-roofed, in the colour its people chose; a stair head and a tank on top', size: 'house', over: 1.8,
  base: { w: 9, d: 12, storeys: 3, tank: true, car: true, grille: true, tiled: false },
  make(m, p) {
    const f = 3.1, h = p.storeys * f, a = p.w / 2, b = p.d / 2, win: Front = { bay: 3, storey: f, w: 1.35, h: 1.3, sill: 0.9, pane: '#343c40', frame: '#e8e2d2', edge: 0.09, panes: [3, 1], brow: 0.24, odds: 0.9 }, g = b - 1.5;
    m.paint('wall', 'plaster', win).box(-a, 0, -b, a, h, m.near ? g : b, 'du');
    if (!m.near) { m.paint('#a8947c', 'concrete').quad([-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]); m.paint('wall', 'plaster').box(-a * 0.4 - 1.5, h, -b * 0.5 - 1.8, -a * 0.4 + 1.5, h + 2.5, -b * 0.5 + 1.8, 'dnw'); return; }
    // The front half juts out from the first floor up; a car or a shop has the room below.
    const x0 = -a, x1 = a * (p.car ? 0.15 : 0.1);
    m.paint('wall', 'plaster', win, 1.04).box(x1, p.car ? 0 : f, g, a, h, b, 'dun');
    for (let s = 1; s < p.storeys; s += 1) { const y = s * f; m.paint('trim', 'plaster').box(x0, y - 0.18, g, x1, y, b + 0.5, 'n').paint('#4f463d').quad([x0, y - 0.19, g], [x1, y - 0.19, g], [x1, y - 0.19, b + 0.5], [x0, y - 0.19, b + 0.5]); if (p.grille) m.paint('accent', 'rail').box(x0 + 0.05, y, g, x1, y + 0.95, b + 0.42, 'dune'); else m.paint('accent', 'plaster').box(x0, y, g, x1, y + 0.9, b + 0.5, 'dune'); m.paint('#57402e', 'boards').quad([x0 + 1, y, g + 0.03], [x0 + 2, y, g + 0.03], [x0 + 2, y + 2.15, g + 0.03], [x0 + 1, y + 2.15, g + 0.03]); }
    m.paint('trim', 'plaster').box(x0 - 0.1, h - 0.15, g, a + 0.1, h, b + 0.6, 'n').paint('#4f463d').quad([x0, h - 0.16, g], [a, h - 0.16, g], [a, h - 0.16, b + 0.6], [x0, h - 0.16, b + 0.6]);
    m.paint('#4a423a').quad([x0 + 0.4, 0, g + 0.03], [x1 - 0.2, 0, g + 0.03], [x1 - 0.2, 2.5, g + 0.03], [x0 + 0.4, 2.5, g + 0.03]);
    m.paint('wall', 'plaster', null, 1.04).parapet(0, h, -0.4, p.w, p.d - 0.8, 0.95, p.tiled ? '#b06a4e' : '#a8947c', 0.15);
    m.paint('wall', 'plaster', { bay: 3, storey: 2.5, w: 0.9, h: 2, sill: 0, pane: '#57402e', frame: '#57402e', panes: [1, 1] }).block(-a * 0.4, h, -b * 0.5, 3, 2.5, 3.6);
    if (p.tank) { m.paint('#1f2224').lathe(-a * 0.4, h + 2.5, -b * 0.5, [[0.75, 0], [0.75, 1.2], [0.35, 1.6], [0, 1.6]], 8); if (m.r.odds(0.4)) m.paint('#3a5266').within(a * 0.4, h + 0.9, -b * 0.3, 0, (q) => q.leaf([-0.9, 0, 0.7], [0.9, 0, 0.7], [0.9, 0.7, -0.6], [-0.9, 0.7, -0.6])); }
  },
});
