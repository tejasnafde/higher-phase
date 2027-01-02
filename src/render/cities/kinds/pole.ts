import { kind } from '../kind';

/** A pole at the edge of the street, with a lamp or with the wires of the whole lane. */
export default kind({
  name: 'pole', says: 'A pole with a lamp, or with arms, a drum and its wires', size: 'hut', stiff: true, over: 18, span: 34,
  base: { w: 0.4, d: 0.4, high: 8, wires: 0, lamp: true },
  make(m, p) {
    m.paint('#6d675e', 'concrete').box(-0.13, 0, -0.13, 0.13, p.high, 0.13, 'd');
    if (!m.near) return;
    if (p.lamp) m.paint('#5b5a56').beam([0, p.high - 0.2, 0], [0, p.high + 0.3, 1.6], 0.09).block(0, p.high + 0.2, 1.7, 0.3, 0.14, 0.7, '');
    if (p.wires > 0) {
      m.paint('#57524a').block(0, p.high - 1, 0, 2, 0.14, 0.14, '').block(0, p.high - 1.8, 0, 1.6, 0.14, 0.14, '').paint('#7b7f80').lathe(0.45, p.high - 3.4, 0, [[0.32, 0], [0.32, 0.95], [0, 1.05]], 5);
      m.paint('#24221f'); for (let i = 0; i < p.wires; i += 1) { const y = p.high - 0.9 - (i % 3) * 0.55, z = (i % 2 ? 1 : -1) * 0.5; for (let k = 0; k < 3; k += 1) { const x0 = -17 + k * 11.3, x1 = x0 + 11.3, s = (x: number): number => y - 0.9 * (1 - (x / 17) ** 2); m.leaf([x0, s(x0) - 0.03, z], [x1, s(x1) - 0.03, z], [x1, s(x1) + 0.03, z], [x0, s(x0) + 0.03, z]); } }
    }
  },
});
