import { fit, kind } from '../kind';
import type { Front } from '../mason';

/** Flats that a family raises floor by floor: a frame of concrete with red brick between, bare to the lane, with rods on the roof for the next floor. Half of Cairo lives so. */
export default kind({
  name: 'brickframe', says: 'A concrete frame filled with bare red brick, rods waiting for the next floor', size: 'block', over: 2,
  base: { w: 11, d: 12, storeys: 7, plastered: false, loft: false, dishes: 3 },
  make(m, p) {
    const f = 3, h = p.storeys * f, a = p.w / 2, b = p.d / 2, n = fit(p.w, 3.4), win: Front = { bay: p.w / n, storey: f, w: 1.05, h: 1.35, sill: 0.9, pane: '#2e2f2e', frame: '#8a7a5e', edge: 0.1, panes: [2, 1], shutters: 0.45, shut: 0.45, odds: 0.9 };
    const skin = p.plastered ? 'plaster' : 'brick', ink = p.plastered ? 'trim' : 'wall';
    m.paint(ink, skin, { ...win, odds: 0.16 }, 0.94).box(-a, 0, -b, a, h, b, 'dus'); m.paint(ink, skin, win).quad([-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]);
    if (!m.near) { m.paint('#a2968a', 'concrete').quad([-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]); m.paint(ink, skin).block(a * 0.4, h, -b * 0.3, 3.4, 2.6, 3.4); return; }
    m.paint('#a39a8c', 'concrete');
    // The frame: posts and the edge of each floor, a hand before the brick.
    for (let s = 1; s <= p.storeys; s += 1) { const y = s * f - 0.3; m.quad([-a, y, b + 0.05], [a, y, b + 0.05], [a, y + 0.3, b + 0.05], [-a, y + 0.3, b + 0.05]).quad([a + 0.05, y, b], [a + 0.05, y, -b], [a + 0.05, y + 0.3, -b], [a + 0.05, y + 0.3, b]).quad([-a - 0.05, y, -b], [-a - 0.05, y, b], [-a - 0.05, y + 0.3, b], [-a - 0.05, y + 0.3, -b]); }
    for (let i = 0; i <= n; i += 1) { const x = -a + (p.w * i) / n; m.quad([x - 0.15, 0, b + 0.06], [x + 0.15, 0, b + 0.06], [x + 0.15, h, b + 0.06], [x - 0.15, h, b + 0.06]); }
    for (const s of [-1, 1]) for (const z of [-b * 0.4, b * 0.35]) m.quad([s * (a + 0.06), 0, z + s * 0.15], [s * (a + 0.06), 0, z - s * 0.15], [s * (a + 0.06), h, z - s * 0.15], [s * (a + 0.06), h, z + s * 0.15]);
    for (let s = 1; s < p.storeys; s += 1) for (let i = 0; i < n; i += 1) if (m.r.odds(0.4)) { const x = -a + (p.w * (i + 0.5)) / n, y = s * f; m.paint(m.r.odds(0.6) ? 'trim' : 'wall', 'plaster').box(x - 1.35, y - 0.12, b, x + 1.35, y + 0.95, b + 1.15, 'ndu').paint('#4b443c').quad([x - 1.35, y - 0.12, b], [x + 1.35, y - 0.12, b], [x + 1.35, y - 0.12, b + 1.15], [x - 1.35, y - 0.12, b + 1.15]); if (m.r.odds(0.35)) m.paint(m.r.of(['#c8b27c', '#9f4a3a', '#56788a', '#d8d0bd'])).quad([x - 1, y + 0.1, b + 1.2], [x + 0.4, y + 0.1, b + 1.2], [x + 0.4, y + 0.95, b + 1.2], [x - 1, y + 0.95, b + 1.2]); }
    m.paint('#a2968a', 'concrete').quad([-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]);
    m.paint(ink, skin).block(a * 0.4, h, -b * 0.3, 3.4, 2.6, 3.4);
    // Posts for the floor to come, and dishes that all look one way.
    for (let i = 0; i <= n; i += 1) for (const z of [-b + 0.2, 0.1, b - 0.2]) { const x = -a + 0.2 + ((p.w - 0.4) * i) / n; if (Math.hypot(x - a * 0.4, z + b * 0.3) > 2.6) m.paint('#a39a8c', 'concrete').block(x, h, z, 0.3, 0.9, 0.3, 'du').paint('#7a4a34').beam([x, h + 0.9, z], [x, h + 1.7, z], 0.1); }
    for (let i = 0; i < p.dishes; i += 1) { const x = m.r.span(-a + 1, a * 0.1), z = m.r.span(-b + 1, b - 1); m.paint('#d6d2c6').within(x, h + 1, z, -50, (q) => q.leaf([-0.6, -0.35, 0], [0.6, -0.35, 0], [0.6, 0.75, -0.5], [-0.6, 0.75, -0.5])); }
    if (p.loft) { m.paint('#8a6a48', 'boards').lathe(-a * 0.4, h, -b * 0.4, [[1.5, 0], [0.9, 5.5]], 4, 0.125, 1.125, true).paint('accent', 'lattice').block(-a * 0.4, h + 5.5, -b * 0.4, 2.2, 2.2, 2.2, ''); }
    m.paint('#2f2c29').quad([-a * 0.7, 0, b + 0.07], [-a * 0.1, 0, b + 0.07], [-a * 0.1, 2.5, b + 0.07], [-a * 0.7, 2.5, b + 0.07]);
  },
});
