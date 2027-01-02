import { landmark } from '../landmark';

/** Machu Picchu on the ridge between its two peaks (Inca, about 1450): terraces that hold the slope, roofless houses of fitted stone under steep gables, the long green square, the temple of the sun. It lies on the ground as the ground runs. */
export default landmark({
  name: 'machu-picchu', says: 'Machu Picchu: terraces on the ridge, houses of fitted stone with steep gables, a green square', over: 6, lies: true, size: 'site',
  base: { w: 300, d: 520, h: 16 },
  stands: [{ at: [-72.5452, -13.1634], turn: 145, free: 300 }],
  make(m) {
    const S = '#a39d90', L = '#b8b2a4', G = '#7f9450', near = m.near, r = m.r;
    /** A wall of the terraces, and the strip of grass it holds. They follow the slope, so each stands a step above the next. */
    const step = (x0: number, x1: number, z: number, deep: number, bend: number, high = 2.4): void => { const n = near ? Math.max(2, Math.round((x1 - x0) / 22)) : 2, at = (i: number): readonly [number, number] => { const t = i / n, x = x0 + (x1 - x0) * t; return [x, z + bend * Math.sin(t * Math.PI)]; }; for (let i = 0; i < n; i += 1) { const [a, u] = at(i), [b, v] = at(i + 1); m.paint(S, 'stone', null, 0.9 + ((i * 5) % 3) * 0.06).quad([a, -1.5, u], [b, -1.5, v], [b, high, v], [a, high, u]).paint(G, 'felt', null, 0.94 + ((i * 7) % 4) * 0.04).quad([a, high, u], [b, high, v], [b, high, v - deep], [a, high, u - deep]); } };
    // The fields: fifteen steps on the south-east side, more on the other, each strip some four metres deep.
    for (let i = 0; i < 16; i += 1) step(30, 138 - i * 2, 200 - i * 11, 5.5, 10); for (let i = 0; i < 12; i += 1) step(-138 + i * 4, -34, 190 - i * 10, 5, 8);
    for (let i = 0; i < 9; i += 1) step(70, 142 - i * 3, 10 - i * 12, 5, 7); for (let i = 0; i < 8; i += 1) step(-140 + i * 5, -84, 20 - i * 13, 5, 6);
    // The long square, cut in three.
    for (const [z0, z1] of [[-20, 36], [-84, -24], [-150, -88]] as const) m.paint('#86a04f', 'felt').quad([-17, 0.5, z1], [19, 0.5, z1], [19, 0.5, z0], [-17, 0.5, z0]).paint(S, 'stone').quad([-17, -1, z1], [19, -1, z1], [19, 0.5, z1], [-17, 0.5, z1]);
    /** A house without its roof: four walls of a metre, two gables, niches and a door that narrows to the top. */
    const house = (x: number, z: number, w: number, d: number, t: number, roofed = false): void => { m.within(x, -0.6, z, t, (q) => {
      const a = w / 2, b = d / 2, h = 3.4, g = d * 0.62, T = 0.9, tone = 0.9 + r.next() * 0.16;
      q.paint(L, 'stone', null, tone);
      for (const s of [0, 180]) q.within(0, 0, 0, s, (e) => { e.quad([-a, 0, b], [a, 0, b], [a, h, b], [-a, h, b]).quad([a, 0, b], [a, 0, -b], [a, h, -b], [a, h, b]).tri([a, h, b], [a, h, -b], [a, h + g, 0]); if (near) { e.paint(S, 'stone', null, tone * 0.82).quad([a - T, 0, b - T], [-a + T, 0, b - T], [-a + T, h, b - T], [a - T, h, b - T]).tri([a - T, h, -b], [a - T, h, b], [a - T, h + g, 0]).quad([a - T, 0.4, -b + T], [a - T, 0.4, b - T], [a - T, h, b - T], [a - T, h, -b + T]).paint(L, 'stone', null, tone * 1.08).quad([-a, h, b], [a, h, b], [a, h, b - T], [-a, h, b - T]).quad([a, h, b], [a, h + g, 0], [a - T, h + g, 0], [a - T, h, b]).quad([a, h + g, 0], [a, h, -b], [a - T, h, -b], [a - T, h + g, 0]); } });
      if (near) q.paint('#4a463f').quad([-0.65, 0, b + 0.04], [0.65, 0, b + 0.04], [0.45, 2.1, b + 0.04], [-0.45, 2.1, b + 0.04]).paint('#8fa062', 'felt').quad([-a + T, 0.5, b - T], [a - T, 0.5, b - T], [a - T, 0.5, -b + T], [-a + T, 0.5, -b + T]);
      if (roofed) q.paint('#a8925a', 'thatch').gable(0, h, 0, w, d, g, 0.8);
    }); };
    // The two towns on both sides of the square, in rows along the steps.
    for (let i = 0; i < 9; i += 1) for (let k = 0; k < 4; k += 1) { const z = 44 - i * 22, e = 29 + k * 12; if (r.next() < 0.86) house(e, z + r.span(-2, 2), r.span(7, 10.5), r.span(6, 8), 90 + r.span(-5, 5), i === 8 && k < 2); if (r.next() < 0.78) house(-27 - k * 13, z + 6 + r.span(-3, 3), r.span(7, 11), r.span(6, 8), 90 + r.span(-6, 6), false); }
    for (let i = 0; i < 9; i += 1) step(23, 76, 50 - i * 22, 1.2, 3, 1.3); for (let i = 0; i < 9; i += 1) step(-78, -21, 56 - i * 22, 1.2, 3, 1.5);
    // The temple of the sun: a wall that goes round like a horseshoe; the three windows; the hitching stone on its hill of steps.
    m.paint(L, 'stone').lathe(-40, -0.5, 66, [[5.4, 0], [5.1, 5]], near ? 16 : 7, 0.05, 0.78).lathe(-40, -0.5, 66, [[4.2, 5], [4.4, 0]], near ? 16 : 7, 0.05, 0.78).box(-57, -0.5, -66, -45, 4, -64.6, 'd');
    for (let i = 0; i < 6; i += 1) m.paint(S, 'stone', null, 0.95 + (i % 2) * 0.08).block(-58, i * 2, -112, 38 - i * 5.6, 2, 32 - i * 4.6); m.paint(L, 'stone').block(-58, 12, -112, 3.2, 0.8, 2.4).block(-58, 12.8, -112, 0.7, 1.5, 0.7);
    // Guard house with its thatch over the fields, and the long stair down the middle.
    house(-8, 214, 9, 6, 0, true); for (let i = 0; i < (near ? 60 : 6); i += 1) { const l = near ? 2.6 : 26; m.paint(L, 'stone', null, 0.9 + (i % 2) * 0.1).quad([-21, 0.5, 64 - i * l], [-18.6, 0.5, 64 - i * l], [-18.6, 0.5, 62 - i * l], [-21, 0.5, 62 - i * l]); }
    for (let i = 0; i < 4; i += 1) house(50 + i * 13, 74, 9, 6, 0, i === 0);
  },
});
