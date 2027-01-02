import { kind } from '../kind';

/** The felt house of the steppe: a lattice wall, a ring at the top for light and smoke, a door to the south. */
export default kind({
  name: 'ger', says: 'The felt house: a low round wall, a ring for the smoke, a painted door', size: 'hut', stiff: true,
  base: { w: 6.2, d: 6.2, pipe: true },
  make(m, p) {
    const r = p.w / 2;
    if (!m.near) { m.paint('#e9e5da', 'felt').lathe(0, 0, 0, [[r, 0], [r, 1.5], [0.4, 2.7]], 4, 0.125, 1.125); return; }
    m.paint('#ece8de', 'felt').lathe(0, 0, 0, [[r, 0], [r, 1.5]], 14).lathe(0, 0, 0, [[r + 0.12, 1.45], [0.75, 2.55]], 14);
    m.paint('#c9b48c').lathe(0, 0.5, 0, [[r + 0.03, 0], [r + 0.03, 0.09]], 14);
    m.paint('#8a4a2c', 'boards').lathe(0, 0, 0, [[0.78, 2.52], [0.7, 2.72], [0, 2.78]], 8);
    m.paint('accent', 'boards').box(-0.55, 0, r - 0.3, 0.55, 1.55, r + 0.16, 'dn').paint('#d9a441').quad([-0.32, 0.25, r + 0.18], [0.32, 0.25, r + 0.18], [0.32, 1.3, r + 0.18], [-0.32, 1.3, r + 0.18]);
    if (p.pipe) m.paint('#3b3a39').beam([0.15, 2.5, 0.1], [0.15, 4.1, 0.1], 0.16);
  },
});
