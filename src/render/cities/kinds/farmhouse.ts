import { kind } from '../kind';

/** The house of a farming family on the plain of the Sutlej: brick, one floor or two round a wide yard, an arched verandah, a painted parapet, a shed for buffaloes and the tractor, and on the roof a water tank in the shape of a ball. */
export default kind({
  name: 'farmhouse', says: 'Punjab: brick round a wide yard, an arched verandah, a shed for buffaloes and tractor, a ball for a tank', size: 'house', over: 1.6,
  base: { w: 20, d: 24, storeys: 1, ball: true, shed: true, yard: '#b39a74' as `#${string}` },
  make(m, p) {
    const a = p.w / 2, b = p.d / 2, h = 0.5 + p.storeys * 3.4, z = -b + 8, win = { bay: 3.2, storey: 3.4, w: 1.2, h: 1.5, sill: 0.9, pane: '#3c474a', frame: '#4f6a5a', edge: 0.12, panes: [2, 2] } as const;
    m.paint('wall', 'plaster', win).box(-a, 0, -b, a, h, z, 'du').paint('#a89e8c', 'concrete').quad([-a, h, z], [a, h, z], [a, h, -b], [-a, h, -b]);
    if (p.shed && m.near) m.paint('#b0694c', 'brick').box(-a, 0, z, -a + 4.5, 2.6, b - 5, 'dnu'); if (p.shed) m.paint('roof', 'sheet').quad([-a, 2.9, b - 5], [-a + 5, 2.5, b - 5], [-a + 5, 2.5, z], [-a, 2.9, z]);
    if (!m.near) return;
    // The yard and its wall, with a wide gate to the lane.
    m.paint(p.yard, 'plaster').quad([-a, 0.12, b], [a, 0.12, b], [a, 0.12, z], [-a, 0.12, z]).paint('#b0694c', 'brick').box(-a, 0, b - 0.25, a - 6, 1.9, b, 'd').box(a - 1.2, 0, b - 0.25, a, 1.9, b, 'd').box(a - 0.25, 0, z, a, 1.9, b - 0.25, 'dn').paint('accent', 'sheet').quad([a - 6, 0.1, b - 0.1], [a - 1.2, 0.1, b - 0.1], [a - 1.2, 2.3, b - 0.1], [a - 6, 2.3, b - 0.1]);
    // The verandah: arches under a slab, and a parapet in bands of colour.
    m.paint('trim', 'plaster', { bay: 3, storey: 3.2, w: 2.1, h: 2.7, sill: 0.05, arch: 1, pane: '#5a4f44', edge: 0.1, panes: [1, 1] }).box(-a + 5, 0, z, a - 0.5, 3.2, z + 2.3, 'dun').paint('#a89e8c', 'concrete').box(-a + 4.6, 3.2, z, a, 3.45, z + 2.8, 'n').paint('wall', 'plaster').parapet(0, h, (z - b) / 2, p.w, z + b, 0.9, '#a89e8c', 0.2).paint('accent', 'plaster').box(-a - 0.05, h + 0.3, z, a + 0.05, h + 0.55, z + 0.06, 'dn');
    if (p.ball) m.paint('trim', 'plaster').block(a - 3, h, -b + 3, 1.6, 1.5, 1.6, 'du').paint('#e4e2da').lathe(a - 3, h + 1.5, -b + 3, [[0.5, 0], [1.25, 0.8], [1, 1.9], [0, 2.3]], 7); else m.paint('#2b2b2a').lathe(a - 3, h, -b + 3, [[0.7, 0], [0.7, 1.4], [0, 1.6]], 7);
    // The tractor in the yard, and a hand pump.
    m.paint(m.r.odds(0.5) ? '#3f5f9a' : '#a83c30', 'plain').block(2, 0.7, b - 7, 1, 0.8, 2.4).block(2, 1.5, b - 8, 1.1, 0.7, 0.9).paint('#2b2a29').block(1.1, 0, b - 8, 0.4, 1.5, 1.5).block(2.9, 0, b - 8, 0.4, 1.5, 1.5);
  },
});
