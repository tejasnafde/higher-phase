import type { P3 } from '../mason';
import { kind } from '../kind';

/** A tree with needles: a spruce from the ground up, a pine with a bare red stem and a flat head, a slim larch. */
export default kind({
  name: 'fir', says: 'Needles: spruce to the ground, pine on a bare stem, larch', size: 'tree', stiff: true, over: 2,
  base: { w: 5, d: 5, high: 15, stem: 0.1, tiers: 4, leaf: '#3f5638' as `#${string}`, bark: '#6b4a36' as `#${string}`, head: 'point' as 'point' | 'cloud' },
  make(m, p) {
    const r = p.w / 2, y0 = p.high * p.stem, H = p.high - y0, sides = m.near ? 6 : 4, tiers = m.near ? p.tiers : 1;
    if (m.near) m.paint(p.bark, 'bark').lathe(0, 0, 0, [[p.high * 0.018, 0], [p.high * 0.01, y0 + H * 0.5]], 4); else m.paint(p.bark, 'bark').quad([-0.2, 0, 0], [0.2, 0, 0], [0.2, y0 * 1.1, 0], [-0.2, y0 * 1.1, 0]).quad([0.2, 0, 0], [-0.2, 0, 0], [-0.2, y0 * 1.1, 0], [0.2, y0 * 1.1, 0]);
    const ring = (x: number, z: number, lo: number, a: number, hi: number, b: number, shade: number): void => { m.paint(p.leaf, 'leaf', null, shade); for (let i = 0; i < sides; i += 1) { const at = (j: number, w: number, y: number): P3 => { const t = -(j / sides) * Math.PI * 2 + lo; return [x + Math.cos(t) * w * (1 + 0.12 * Math.sin(j * 2.9 + lo)), y, z + Math.sin(t) * w]; }, n = (q: P3): P3 => [q[0] / r, 0.45, q[2] / r], q = [at(i, a, lo), at(i + 1, a, lo), at(i + 1, b, hi), at(i, b, hi)] as const; m.quad(...q, [n(q[0]), n(q[1]), n(q[2]), n(q[3])]); } };
    if (p.head === 'cloud') {
      if (!m.near) { ring(0, 0, y0, r, p.high, r * 0.3, 1); return; }
      for (let i = 0; i < 4; i += 1) { const t = i * 2.4 + m.r.next(), d = i === 3 ? 0 : r * 0.5, y = y0 + (H * (i + m.r.next() * 0.5)) / 4.5; ring(Math.cos(t) * d, Math.sin(t) * d, y, r * 0.3, y + H * 0.14, r * 0.62, 0.84); ring(Math.cos(t) * d, Math.sin(t) * d, y + H * 0.14, r * 0.62, y + H * 0.34, 0.1, 1.1); }
      return;
    }
    for (let i = 0; i < tiers; i += 1) { const t = i / tiers; ring(0, 0, y0 + H * t * 0.86, r * (1 - t * 0.78), y0 + H * Math.min(1, t * 0.86 + (1 / tiers) * 1.45), i === tiers - 1 ? 0 : r * (1 - t) * 0.16, 0.86 + 0.07 * i); }
  },
});
