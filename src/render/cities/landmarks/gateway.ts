import { landmark } from '../landmark';

/** The Gateway of India, Bombay (George Wittet, died 1926): an arch of yellow basalt on the harbour, with four turrets and a dome within. */
export default landmark({
  name: 'gateway', says: 'Gateway of India, Mumbai: a great arch, two halls, four turrets',
  base: { w: 47, d: 25, h: 26 },
  stands: [{ at: [72.8347, 18.9221], turn: -62, free: 60, ground: '#b3a78f' }],
  make(m, p) {
    const S = '#c29a63', D = '#a17c4d', H = 20, near = m.near, n = near ? 12 : 4;
    m.paint(D, 'stone').box(-p.w / 2, 0, -p.d / 2, p.w / 2, 1, p.d / 2);
    // Two blocks with a small arch each, and the great arch between, cut through from sea to city.
    const arch = (x: number, half: number, foot: number, top: number, x0: number, x1: number, y1: number, z: number): void => {
      for (const s of [1, -1]) m.within(0, 0, 0, s > 0 ? 0 : 180, (q) => {
        const c = x * s, l = s > 0 ? x0 : -x1, r = s > 0 ? x1 : -x0;
        q.paint(S, 'stone').quad([l, 1, z], [c - half, 1, z], [c - half, foot, z], [l, foot, z]).quad([c + half, 1, z], [r, 1, z], [r, foot, z], [c + half, foot, z]);
        for (let i = 0; i < n; i += 1) { const at = (k: number): readonly [number, number] => { const t = Math.PI * (1 - k / n); return [c + Math.cos(t) * half, foot + Math.sin(t) ** 0.85 * (top - foot)]; }, [ax, ay] = at(i), [bx, by] = at(i + 1), on = (v: number): number => l + ((v - (c - half)) / (2 * half)) * (r - l); q.paint(S, 'stone').quad([ax, ay, z], [bx, by, z], [on(bx), y1, z], [on(ax), y1, z]); if (i === 0) q.tri([l, foot, z], [ax, ay, z], [l, y1, z]); if (i === n - 1) q.tri([bx, by, z], [r, foot, z], [r, y1, z]); if (s > 0) q.paint(D, 'stone', null, 0.75).quad([bx, by, z], [ax, ay, z], [ax, ay, -z], [bx, by, -z]); }
        q.paint(D, 'stone', null, 0.8).quad([c - half, 1, z], [c - half, 1, -z], [c - half, foot, -z], [c - half, foot, z]);
      });
    };
    arch(0, 6.3, 9, 16.5, -9.5, 9.5, H + 2, 8); arch(-15.5, 2.8, 5.5, 9.5, -21.5, -9.5, 14, 7); arch(15.5, 2.8, 5.5, 9.5, 9.5, 21.5, 14, 7);
    m.paint(D, 'stone').box(-9.5, H + 2, -8, 9.5, H + 3, 8).box(-21.5, 14, -7, -9.5, 14.8, 7).box(9.5, 14, -7, 21.5, 14.8, 7).paint(S, 'stone').quad([-21.5, 1, -7], [-21.5, 1, 7], [-21.5, 14, 7], [-21.5, 14, -7]).quad([21.5, 1, 7], [21.5, 1, -7], [21.5, 14, -7], [21.5, 14, 7]).quad([-9.5, 14, -8], [-9.5, 14, 8], [-9.5, H + 2, 8], [-9.5, H + 2, -8]).quad([9.5, 14, 8], [9.5, 14, -8], [9.5, H + 2, -8], [9.5, H + 2, 8]);
    for (const x of [-9.2, 9.2]) for (const z of [-7.6, 7.6]) { m.paint(S, 'stone').lathe(x, 1, z, [[1.6, 0], [1.6, H + 2], [1.9, H + 2.2], [1.9, H + 2.8], [1.3, H + 2.8], [1.3, H + 5]], near ? 8 : 4); m.paint(D, 'stone').lathe(x, 1, z, [[1.7, H + 5], [1.3, H + 6.4], [0.3, H + 7.3], [0, H + 8.4]], near ? 8 : 4); if (near) m.paint('#6b5136').lathe(x, H + 4, z, [[1.34, 0], [1.34, 1.4]], 8); }
    if (near) { m.paint(D, 'lattice').box(-9.5, 17.6, 8, 9.5, 19.2, 8.12, 'dun').box(-9.5, 17.6, -8.12, 9.5, 19.2, -8, 'dus'); for (const x of [-21, -10, 10, 21]) m.paint(D, 'stone').box(x - 0.5, 1, 7, x + 0.5, 15.6, 7.5, 'dn').box(x - 0.5, 1, -7.5, x + 0.5, 15.6, -7, 'ds'); for (let i = -9; i <= 9; i += 1) m.paint(S, 'stone').block(i, H + 3, 7.8, 0.5, 0.7, 0.3).block(i, H + 3, -7.8, 0.5, 0.7, 0.3); }
  },
});
