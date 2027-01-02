import { kind } from '../kind';

/** A boat at rest or under way: a dugout, a fishing boat, a felucca with its one tall sail. */
export default kind({
  name: 'boat', says: 'A boat: dugout, fishing boat, or one with a tall slanting sail', size: 'hut', stiff: true, over: 6,
  base: { w: 8, d: 2.2, sail: 0 },
  make(m, p) {
    const a = p.w / 2, b = p.d / 2;
    for (const s of [0, 180]) m.within(0, 0, 0, s, (q) => q.paint('accent', 'boards').quad([-a * 0.7, 0, b * 0.5], [a * 0.7, 0, b * 0.5], [a * 0.72, 0.75, b], [-a * 0.72, 0.75, b]).tri([a * 0.7, 0, b * 0.5], [a, 0.95, 0], [a * 0.72, 0.75, b]).tri([-a, 0.95, 0], [-a * 0.7, 0, b * 0.5], [-a * 0.72, 0.75, b]));
    m.paint('#6a5440', 'boards').quad([-a * 0.72, 0.5, b * 0.85], [a * 0.72, 0.5, b * 0.85], [a * 0.72, 0.5, -b * 0.85], [-a * 0.72, 0.5, -b * 0.85]);
    if (p.sail > 0) { m.paint('#5b4a3a').beam([a * 0.2, 0.5, 0], [a * 0.2, p.sail * 0.6, 0], 0.14); m.paint('#efe8d6').leaf([-a * 0.9, 1.3, 0.5], [a * 0.75, 1.6, 0], [a * 0.1, p.sail, 0], [a * 0.1, p.sail, 0]); }
  },
});
