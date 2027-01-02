import { landmark } from '../landmark';

/** The mosque of Muhammad Ali on the Citadel of Cairo (Yusuf Boshnak, finished 1848): one great dome, half domes round it, two needles of minarets, and the wall of the fortress. */
export default landmark({
  name: 'citadel', says: 'The mosque on the Citadel of Cairo: a great dome, half domes, two needles, a fortress wall', over: 8,
  base: { w: 150, d: 130, h: 84 },
  stands: [{ at: [31.2599, 30.0287], turn: -60, free: 130, ground: '#c2ab80' }],
  make(m) {
    const S = '#d3c3a0', L = '#b9b3a6', near = m.near, n = near ? 18 : 7, win = { bay: 5, storey: 9, w: 2, h: 5, sill: 2, pane: '#3a3733', frame: '#c9b88f', edge: 0.16, panes: [2, 4], arch: 1, band: 0.5 } as const;
    // The fortress: a wall with round towers.
    const ring = [[-72, 58], [20, 62], [72, 40], [74, -30], [40, -60], [-50, -62], [-74, -20]] as const;
    ring.forEach(([x, z], i) => { const [u, v] = ring[(i + 1) % ring.length]!, l = Math.hypot(u - x, v - z), t = (Math.atan2(v - z, u - x) * 180) / Math.PI; m.paint('#bfa478', 'stone').within((x + u) / 2, 0, (z + v) / 2, t, (q) => q.block(0, -4, 0, l, 16, 3)); m.lathe(x, -4, z, [[7, 0], [6.4, 19], [7, 19], [7, 21], [0, 21]], near ? 10 : 5); });
    m.paint('#c9b48a', 'stone').box(-66, 0, -54, 66, 9, 52);
    m.within(0, 9, -8, 0, (q) => {
      q.paint(S, 'stone', win).block(0, 0, 0, 41, 20, 41, 'du').paint(S, 'stone').block(0, 20, 0, 42, 1.2, 42);
      q.paint(S, 'stone', { bay: 3.4, storey: 6, w: 1.5, h: 3.6, arch: 1, pane: '#3a3733' }).lathe(0, 21, 0, [[11.5, 0], [11.5, 6]], n).paint(L, 'sheet').dome(0, 27, 0, 11.4, 14, n, near ? 6 : 3, 0.04);
      for (const [x, z] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) q.paint(L, 'sheet').dome(x * 12.5, 20.6, z * 12.5, 9, 8.6, near ? 14 : 6, near ? 4 : 2);
      for (const x of [-16.5, 16.5]) for (const z of [-16.5, 16.5]) { q.paint(S, 'stone').lathe(x, 20, z, [[4.4, 0], [4.4, 3.4]], near ? 10 : 5).paint(L, 'sheet').dome(x, 23.4, z, 4.5, 5.4, near ? 10 : 5, near ? 3 : 2); }
      // The court before it, an arcade with small domes.
      q.paint(S, 'stone', { ...win, storey: 11, h: 6.5, w: 2.4 }).box(-26, 0, 21, 26, 11, 62 - 8 + 8, 'du').paint(S, 'stone', null, 0.95).quad([-26, 11, 62], [26, 11, 62], [26, 11, 54], [-26, 11, 54]).quad([-26, 11, 29], [26, 11, 29], [26, 11, 21], [-26, 11, 21]).quad([-26, 11, 54], [-18, 11, 54], [-18, 11, 29], [-26, 11, 29]).quad([18, 11, 54], [26, 11, 54], [26, 11, 29], [18, 11, 29]);
      if (near) for (let i = -22; i <= 22; i += 7.3) for (const z of [25, 58]) q.paint(L, 'sheet').dome(i, 11, z, 2.8, 2.6, 8, 2);
      for (const x of [-20.5, 20.5]) { const k = near ? 12 : 5; q.paint(S, 'stone').block(x, 0, 21, 6, 24, 6).lathe(x, 24, 21, [[2.2, 0], [2, 18], [3.3, 19.6], [3.3, 21.4], [1.9, 21.4], [1.8, 36], [3, 37.4], [3, 39], [1.6, 39], [1.5, 48]], k).paint('#8f8d88', 'sheet').lathe(x, 72, 21, [[1.8, 0], [0.2, 11], [0, 12]], k); if (near) q.paint('#8f7f60', 'lattice').lathe(x, 45.4, 21, [[3.35, 0], [3.35, 1.3]], 12).lathe(x, 63, 21, [[3.05, 0], [3.05, 1.2]], 12); }
    });
  },
});
