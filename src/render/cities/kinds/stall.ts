import { kind } from '../kind';

/** A stall on the street: four posts, an awning, what is sold on a table. */
export default kind({
  name: 'stall', says: 'A stall: posts, an awning, goods on the table', size: 'hut', stiff: true,
  base: { w: 2.4, d: 1.8, cart: false },
  make(m, p) {
    const a = p.w / 2, b = p.d / 2, c = m.r.of(['#b8503a', '#3f7390', '#d1a04a', '#5b8470', '#d8cfba']);
    if (!m.near) { m.paint(c as `#${string}`).lean(0, 2.1, 0, p.w, p.d, 0.5, 0.2).paint('#7c6248').block(0, 0, 0, p.w * 0.9, 0.9, p.d * 0.7); return; }
    m.paint(c as `#${string}`).lean(0, 2.1, 0, p.w, p.d, 0.5, 0.25).paint('#5c5348').within(0, 0, 0, 180, (q) => q.lean(0, 2.08, 0, p.w, p.d, 0, 0.2));
    m.paint('#5e4c3a'); for (const x of [-a, a]) for (const z of [-b, b]) m.quad([x - 0.04, 0, z], [x + 0.04, 0, z], [x + 0.04, 2.3, z], [x - 0.04, 2.3, z]);
    m.paint('#7c6248', 'boards').block(0, p.cart ? 0.5 : 0, 0, p.w * 0.9, p.cart ? 0.4 : 0.85, p.d * 0.7, p.cart ? '' : 'd');
    for (let i = 0; i < 5; i += 1) m.paint(m.r.of(['#c8742f', '#7f9a3c', '#b3382c', '#e0c04f', '#6b3f63'])).block(-a * 0.75 + i * (p.w * 0.19), 0.88, 0, 0.38, 0.22, 0.8);
  },
});
