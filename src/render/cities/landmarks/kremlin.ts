import { landmark } from '../landmark';

/** The wall of the Moscow Kremlin along the square (Ruffo, Solari and others, 1485 to 1495), its towers with their tents of the seventeenth century, and the white cathedrals behind. */
export default landmark({
  name: 'kremlin', says: 'The Moscow Kremlin: red walls with swallow tails, towers with green tents, white churches behind', size: 'site', over: 4,
  base: { w: 640, d: 560, h: 81 },
  stands: [{ at: [37.6178, 55.7517], turn: 130, free: 330, ground: '#7f8a58' }],
  make(m) {
    const B = '#96432f', W = '#e6dcc6', G = '#4a6f58', near = m.near, ring = [[-300, 180], [-160, 262], [20, 268], [200, 262], [300, 170], [250, -40], [120, -262], [-120, -250], [-250, -90]] as const;
    ring.forEach(([x, z], i) => { const [u, v] = ring[(i + 1) % ring.length]!, l = Math.hypot(u - x, v - z), t = (Math.atan2(v - z, u - x) * 180) / Math.PI; m.within((x + u) / 2, 0, (z + v) / 2, t, (q) => { q.paint(B, 'brick').block(0, 0, 0, l, 13, 4.5); if (near) { const n = Math.min(44, Math.round(l / 5)); for (let k = 0; k < n; k += 1) q.paint(B, 'brick', null, 1.05).block(-l / 2 + (l * (k + 0.5)) / n, 13, 1.8, 2, 2.4, 0.7, 'd'); } }); });
    const tower = (x: number, z: number, w: number, h: number, star: boolean): void => {
      m.paint(B, 'brick', { bay: w / 2, storey: h * 0.3, w: 1.6, h: h * 0.12, arch: 1, pane: '#2f2a28', frame: W, edge: 0.2 }).block(x, 0, z, w, h * 0.42, w, 'd').paint(W, 'stone').block(x, h * 0.42, z, w + 1, 0.9, w + 1);
      if (near) for (let k = 0; k < 4; k += 1) m.within(x, h * 0.43, z, k * 90, (q) => { for (let i = -2; i <= 2; i += 1) q.paint(B, 'brick').block((i * w) / 5, 0, w / 2, w * 0.11, 2.2, 0.7); });
      m.paint(B, 'brick', { bay: w * 0.33, storey: h * 0.17, w: 1.5, h: h * 0.1, arch: 1, pane: '#2f2a28', frame: W, edge: 0.3 }).block(x, h * 0.43, z, w * 0.66, h * 0.17, w * 0.66, 'd').paint(G, 'tile').lathe(x, h * 0.6, z, [[w * 0.5, 0], [w * 0.2, h * 0.2]], near ? 8 : 4, 0.125, 1.125, true).paint(W, 'stone').lathe(x, h * 0.8, z, [[w * 0.17, 0], [w * 0.17, h * 0.05]], near ? 8 : 4).paint(G, 'tile').lathe(x, h * 0.85, z, [[w * 0.2, 0], [0, h * 0.11]], near ? 8 : 4);
      if (star) { m.paint('#b3261e'); for (let k = 0; k < 5; k += 1) { const t = (k / 5) * 6.283, p = (a: number, r: number): readonly [number, number, number] => [x + Math.sin(a) * r, h * 0.975 + Math.cos(a) * r, z]; m.leaf(p(t, 1.9), p(t + 0.628, 0.75), p(0, 0), p(t - 0.628, 0.75)); } }
    };
    tower(200, 264, 15, 71, true); tower(-60, 268, 12, 60, false); tower(-160, 262, 14, 70, true); tower(70, 268, 10, 42, false); tower(300, 170, 12, 47, false); tower(-300, 180, 12, 71, true); tower(250, -40, 11, 43, false); tower(120, -262, 13, 59, true); tower(-120, -250, 12, 46, false); tower(-250, -90, 13, 80, true);
    // The white churches of the square within and the bell tower of Ivan the Great (1508, raised 1600).
    const church = (x: number, z: number, w: number, d: number, h: number, heads: readonly (readonly [number, number, number])[]): void => { m.paint(W, 'plaster', { bay: w / 4, storey: h / 2, w: 0.9, h: h * 0.28, arch: 1, pane: '#3a3836', band: 0.3 }).block(x, 0, z, w, h, d, 'd'); for (const [u, v, r] of heads) m.paint(W, 'plaster', { bay: 2, storey: 7, w: 0.7, h: 4.6, arch: 1, pane: '#3a3836' }).lathe(x + u, h, z + v, [[r * 0.8, 0], [r * 0.8, 7]], near ? 10 : 5).paint('#d1a441', 'plain').lathe(x + u, h + 7, z + v, [[r * 0.8, 0], [r * 1.05, r * 0.55], [r * 0.8, r * 1.2], [r * 0.25, r * 1.9], [0, r * 2.5]], near ? 12 : 5).beam([x + u, h + 7 + r * 2.4, z + v], [x + u, h + 9.5 + r * 2.4, z + v], 0.3); };
    const five = [[0, 0, 4], [-7, -7, 2.9], [7, -7, 2.9], [-7, 7, 2.9], [7, 7, 2.9]] as const;
    church(20, 20, 28, 36, 24, five); church(70, -20, 26, 32, 21, five); church(-10, -40, 22, 24, 20, [[0, 0, 3.4], [-6, 5, 2.3], [6, 5, 2.3]]);
    m.paint(W, 'plaster', { bay: 5.6, storey: 14, w: 1.6, h: 8, arch: 1, pane: '#3a3836', band: 0.6 }).lathe(60, 0, 40, [[8, 0], [8, 28]], 8, 0, 1, true).lathe(60, 28, 40, [[6.6, 0], [6.6, 16]], 8, 0, 1, true).lathe(60, 44, 40, [[5.2, 0], [5.2, 15]], near ? 12 : 6).paint('#d1a441').lathe(60, 59, 40, [[5.2, 0], [6, 3], [4.4, 6.5], [1.2, 10.5], [0, 13]], near ? 14 : 6).beam([60, 71, 40], [60, 80, 40], 0.5);
    // Yellow and green houses of state, low and long, with courts.
    const wing = (x: number, z: number, w: number, d: number, t: number): void => { m.within(x, 0, z, t, (q) => q.paint('#d3b46a', 'plaster', { bay: 4, storey: 5.4, w: 1.4, h: 2.6, pane: '#394247', frame: W, brow: 0.3, panes: [2, 3] }).block(0, 0, 0, w, 16.5, d, 'd').paint(G, 'sheet').hip(0, 16.5, 0, w, d, 4, 0.5)); };
    wing(-130, 130, 190, 18, -28); wing(-185, 20, 150, 18, 62); wing(-70, 60, 170, 18, -28); wing(140, 130, 120, 18, 0); wing(-60, -150, 125, 40, 0); wing(160, 20, 100, 18, 70);
  },
});
