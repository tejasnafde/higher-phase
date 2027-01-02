import type { P3 } from '../mason';
import { kind } from '../kind';

/** What is no taller than a man or two: scrub, a hedge plant, mangrove on its roots, grass in tufts. */
export default kind({
  name: 'bush', says: 'Low growth: scrub, mangrove on its roots, tall grass', size: 'tree', stiff: true, over: 2,
  base: { w: 4, d: 4, high: 2.4, roots: false, leaf: '#6c7a42' as `#${string}` },
  make(m, p) {
    const r = p.w / 2, y0 = p.roots ? p.high * 0.3 : 0, n = m.near ? 7 : 4, rows: [number, number][] = m.near ? [[0.7, 0], [1, 0.45], [0.55, 0.9], [0, 1]] : [[0.95, 0.05], [0, 1]], t0 = m.r.next() * 6;
    if (p.roots && m.near) { m.paint('#5b4a3b', 'bark'); for (let i = 0; i < 4; i += 1) { const t = i * 1.57 + 0.4; m.beam([Math.cos(t) * r * 0.6, 0, Math.sin(t) * r * 0.6], [Math.cos(t) * r * 0.15, y0 * 1.3, Math.sin(t) * r * 0.15], 0.14); } }
    m.paint(p.leaf, 'leaf');
    for (let k = 0; k + 1 < rows.length; k += 1) for (let i = 0; i < n; i += 1) { const at = (j: number, q: number): P3 => { const t = t0 - (j / n) * Math.PI * 2, w = rows[q]![0] * r * (1 + 0.2 * Math.sin((j % n) * 2.1 + q)); return [Math.cos(t) * w, y0 + rows[q]![1] * (p.high - y0), Math.sin(t) * w]; }, c = [at(i, k), at(i + 1, k), at(i + 1, k + 1), at(i, k + 1)] as const, nor = (q: P3): P3 => [q[0] / r, 0.3 + q[1] / p.high, q[2] / r]; m.quad(...c, [nor(c[0]), nor(c[1]), nor(c[2]), nor(c[3])]); }
  },
});
