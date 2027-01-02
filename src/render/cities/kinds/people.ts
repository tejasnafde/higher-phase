import { kind } from '../kind';

/** People in the street: walking, standing and talking, on bicycles, with a cart. In the dress of the place, which is its inks. */
export default kind({
  name: 'people', says: 'People who walk, stand and talk; one on a bicycle; one with a cart', size: 'hut', stiff: true, over: 1,
  base: { w: 7, d: 2.6, what: 'walk' as 'walk' | 'talk' | 'bicycle' | 'cart', many: 4, skin: '#8f6546' as `#${string}` },
  make(m, p) {
    const coats = ['wall', 'trim', 'accent', '#3f4a58', '#8a4a3c', '#5f6f52', '#b9a888', '#4a4440'] as const;
    /** A figure of eight faces: legs apart when it walks, a coat, a head. */
    const one = (x: number, z: number, t: number, stride: number, up = 0): void => { m.within(x, up, z, t, (q) => { const h = m.r.span(0.92, 1.05), coat = m.r.of(coats); if (!m.near) { q.paint(coat).leaf([-0.24, 0, 0], [0.24, 0, 0], [0.2, 1.6 * h, 0], [-0.2, 1.6 * h, 0]); return; } q.paint('#3a3836').leaf([-0.17, 0, stride], [0, 0, stride], [0.02, 0.85 * h, 0], [-0.18, 0.85 * h, 0]).leaf([0, 0, -stride], [0.17, 0, -stride], [0.18, 0.85 * h, 0], [-0.02, 0.85 * h, 0]).paint(coat, 'plain').lathe(0, 0.68 * h, 0, [[0.27, 0], [0.2, 0.78 * h]], 4).paint(p.skin).lathe(0, 1.47 * h, 0, [[0.11, 0], [0.12, 0.2], [0, 0.27]], 3); }); };
    if (p.what === 'bicycle' || p.what === 'cart') {
      one(-0.15, 0, 90, 0.28, p.what === 'bicycle' ? 0.42 : 0);
      if (!m.near) return;
      const wheel = (x: number, r: number, z: number): void => { for (let i = 0; i < 6; i += 1) { const t0 = (i / 6) * 6.283, t1 = ((i + 1) / 6) * 6.283; m.paint('#2c2b2a').leaf([x + Math.cos(t0) * r, r + Math.sin(t0) * r, z], [x + Math.cos(t1) * r, r + Math.sin(t1) * r, z], [x + Math.cos(t1) * r * 0.84, r + Math.sin(t1) * r * 0.84, z], [x + Math.cos(t0) * r * 0.84, r + Math.sin(t0) * r * 0.84, z]); } };
      if (p.what === 'bicycle') { wheel(-0.62, 0.34, 0); wheel(0.5, 0.34, 0); m.paint('accent').beam([-0.62, 0.36, 0], [0.38, 0.8, 0], 0.06).beam([0.5, 0.36, 0], [0.36, 1.02, 0], 0.05); } else { wheel(1.4, 0.42, 0.55); m.paint('#8a6a48', 'boards').box(0.6, 0.6, -0.5, 2.3, 0.95, 0.5, 'd').paint('accent', 'felt').box(0.8, 0.95, -0.4, 2.1, 1.35, 0.4, 'd').paint('#8a6a48').beam([0.1, 0.95, 0.4], [0.7, 0.75, 0.4], 0.06); }
      return;
    }
    const n = Math.min(4, p.many);
    for (let i = 0; i < n; i += 1) { if (p.what === 'talk') { const t = (i / n) * 6.283; one(Math.sin(t) * 0.6, Math.cos(t) * 0.6, (t * 180) / Math.PI + 180, 0.04); } else one(-p.w / 2 + 0.5 + ((p.w - 1) * (i + m.r.next())) / n, m.r.span(-0.9, 0.9), m.r.odds(0.5) ? 90 : -90, 0.26); }
  },
});
