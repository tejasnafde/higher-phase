import type { P3 } from '../mason';
import { kind } from '../kind';

/** A palm: a bare stem, straight or leaning, and a head of long leaves. */
export default kind({
  name: 'palm', says: 'A palm: coconut that leans, date with a rough stem, royal with a white one', size: 'tree', stiff: true, over: 4,
  base: { w: 7, d: 7, high: 14, lean: 0.14, leaves: 9, droop: 0.5, bark: '#8b7a64' as `#${string}`, leaf: '#66803f' as `#${string}`, thick: 0.22, fan: false },
  make(m, p) {
    const r = p.w / 2, top: P3 = [p.high * p.lean, p.high, p.high * p.lean * 0.4], mid: P3 = [top[0] * 0.35, p.high * 0.5, top[2] * 0.35], n = m.near ? p.leaves : 5, t0 = m.r.next();
    if (m.near) m.paint(p.bark, 'bark').beam([0, 0, 0], mid, p.thick * 1.7).beam(mid, top, p.thick * 1.3);
    else m.paint(p.bark, 'bark').quad([-0.2, 0, 0], [0.2, 0, 0], [top[0] + 0.2, top[1], top[2]], [top[0] - 0.2, top[1], top[2]]);
    for (let i = 0; i < n; i += 1) {
      const t = ((i + t0) / n) * Math.PI * 2, c = Math.cos(t), s = Math.sin(t), up = m.near ? (i % 3) * 0.3 : 0.3, w = p.fan ? r * 0.36 : r * 0.2, q = (u: number, h: number, v: number): P3 => [top[0] + c * u - s * v, top[1] + h, top[2] + s * u + c * v], lit: P3 = [c * 0.5, 0.9, s * 0.5];
      m.paint(p.leaf, 'frond', null, 0.86 + 0.13 * (i % 3));
      if (!m.near) { m.quad(q(r * 0.95, -r * p.droop * 0.7, w), q(r * 0.95, -r * p.droop * 0.7, -w), q(0, 0.4, -w), q(0, 0.4, w), [lit, lit, lit, lit]); continue; }
      const k = r * 0.55, y1 = r * (0.28 + up * 0.5), y2 = r * (0.1 + up * 0.5 - p.droop * 0.95);
      m.leaf(q(0, 0, -w * 0.3), q(0, 0, w * 0.3), q(k, y1, w), q(k, y1, -w), [lit, lit, lit, lit]).leaf(q(k, y1, -w), q(k, y1, w), q(r, y2, w * 0.25), q(r, y2, -w * 0.25), [lit, lit, lit, lit]);
    }
  },
});
