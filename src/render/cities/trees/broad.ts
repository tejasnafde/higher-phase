import type { P3 } from '../mason';
import { kind } from '../kind';

/** A tree with a full crown. Its height against its width, and the way its crown sits, make a rain tree, a neem, a birch or a cherry of it. */
export default kind({
  name: 'broad', says: 'A tree with a full crown: round, wide as an umbrella, or slim', size: 'tree', stiff: true, over: 3,
  base: { w: 9, d: 9, high: 11, stem: 0.3, form: 'round' as 'round' | 'umbrella' | 'slim' | 'layers', bark: '#5d4c3c' as `#${string}`, leaf: '#62783a' as `#${string}`, lumps: 3 },
  make(m, p) {
    const r = p.w / 2, y0 = p.high * p.stem, n = m.near ? 7 : 4;
    // A crown is a few lumps; the light takes each corner by where it lies, so that few faces look full.
    const lump = (x: number, y: number, z: number, a: number, h: number, shade: number, sides: number): void => {
      m.paint(p.leaf, 'leaf', null, shade);
      const t0 = m.r.next() * 6, ring = [[0.5, 0], [1, 0.4], [0.62, 0.84], [0, 1]] as const, k0 = m.near ? 0 : 1, at = (i: number, k: number): P3 => { const t = t0 - (i / sides) * Math.PI * 2, w = ring[k]![0] * a * (1 + 0.13 * Math.sin(i * 2.3 + k * 1.7)); return [x + Math.cos(t) * w, y + ring[k]![1] * h, z + Math.sin(t) * w]; }, nor = (q: P3): P3 => [(q[0] - x * 0.6) / r, ((q[1] - y0) / (p.high - y0)) * 1.5 - 0.35, (q[2] - z * 0.6) / r];
      for (let k = k0; k < 3; k += 1) { if (!m.near && k === 2) continue; for (let i = 0; i < sides; i += 1) { const q = [at(i, k), at(i + 1, k), at(i + 1, m.near ? k + 1 : 3), at(i, m.near ? k + 1 : 3)] as const; m.quad(...q, [nor(q[0]), nor(q[1]), nor(q[2]), nor(q[3])]); } }
    };
    const H = p.high - y0;
    if (!m.near) { lump(0, y0 * 0.9, 0, r * 0.94, H * 1.04, 1, 6); m.paint(p.bark, 'bark'); m.quad([-0.3, 0, 0], [0.3, 0, 0], [0.3, y0 * 1.2, 0], [-0.3, y0 * 1.2, 0]).quad([0, 0, 0.3], [0, 0, -0.3], [0, y0 * 1.2, -0.3], [0, y0 * 1.2, 0.3]); return; }
    m.paint(p.bark, 'bark').lathe(0, 0, 0, [[p.high * 0.032, 0], [p.high * 0.02, y0 * 1.25]], 4);
    if (p.form === 'slim') { lump(0, y0 * 0.8, 0, r, H * 0.7, 0.94, n); lump(0, y0 + H * 0.4, 0, r * 0.72, H * 0.6, 1.08, n); } else if (p.form === 'umbrella') {
      for (let i = 0; i < 3; i += 1) { const t = i * 2.1 + m.r.next(); m.paint(p.bark, 'bark').beam([0, y0 * 0.8, 0], [Math.cos(t) * r * 0.5, y0 + H * 0.35, Math.sin(t) * r * 0.5], 0.3); }
      lump(0, y0 + H * 0.3, 0, r * 0.72, H * 0.7, 1.06, 6); for (let i = 0; i < p.lumps - 1; i += 1) { const t = (i / (p.lumps - 1)) * 6.28 + m.r.next(); lump(Math.cos(t) * r * 0.55, y0 + H * m.r.span(0.1, 0.25), Math.sin(t) * r * 0.55, r * 0.52, H * 0.5, m.r.span(0.88, 1), 5); }
    } else if (p.form === 'layers') { for (let i = 0; i < 3; i += 1) lump(m.r.span(-0.1, 0.1) * r, y0 + H * i * 0.3, 0, r * (1 - i * 0.24), H * 0.34, 0.9 + i * 0.09, 6); } else { lump(0, y0, 0, r * 0.84, H, 1.03, n); for (let i = 0; i < p.lumps - 1; i += 1) { const t = (i / (p.lumps - 1)) * 6.28 + m.r.next() * 2; lump(Math.cos(t) * r * 0.48, y0 + H * m.r.span(0, 0.25), Math.sin(t) * r * 0.48, r * 0.55, H * 0.6, m.r.span(0.86, 1), 5); } }
  },
});
