import { landmark } from '../landmark';

/** The glass house in the gardens of Lalbagh, Bengaluru (1889, after the Crystal Palace): a cross of glass and white iron with a raised middle. */
export default landmark({
  name: 'glasshouse', says: 'The glass house of Lalbagh, Bengaluru: a cross of white iron and glass',
  base: { w: 96, d: 52, h: 24 },
  stands: [{ at: [77.5848, 12.9497], turn: 0, free: 75, ground: '#8f9a5c' }],
  make(m, p) {
    const W = '#e6e6da', G = '#8fb0ac', near = m.near, arm = (x: number, z: number, l: number, turn: number, r: number, y: number): void => { m.within(x, 0, z, turn, (q) => {
      const k = near ? 7 : 3, at = (i: number): readonly [number, number] => { const t = (i / k) * Math.PI; return [Math.cos(t) * r, y + Math.sin(t) * r * 0.72]; };
      for (let i = 0; i < k; i += 1) { const [z0, y0] = at(i), [z1, y1] = at(i + 1); q.paint(G, 'glass').quad([-l / 2, y0, z0], [l / 2, y0, z0], [l / 2, y1, z1], [-l / 2, y1, z1]); for (const s of [0, 180]) q.within(0, 0, 0, s, (e) => e.paint(G, 'glass', null, 1.08).tri([l / 2, y, 0], [l / 2, y0, z0], [l / 2, y1, z1]).tri([l / 2, y, 0], [l / 2, y1, z1], [l / 2, y0, z0])); }
      // Side aisles with a lower roof, and open iron arches below.
      for (const s of [0, 180]) q.within(0, 0, 0, s, (e) => { e.paint(G, 'glass').quad([-l / 2, y - 3.2, r + 4.5], [l / 2, y - 3.2, r + 4.5], [l / 2, y - 0.8, r], [-l / 2, y - 0.8, r]).paint(W, 'glass').quad([-l / 2, y - 0.8, r], [l / 2, y - 0.8, r], [l / 2, y, r], [-l / 2, y, r]); if (near) { e.paint(W); for (let x = -l / 2 + 0.3; x <= l / 2; x += 4.4) { e.beam([x, 0, r + 4.3], [x, y - 3.2, r + 4.3], 0.28); e.beam([x, 0, r], [x, y - 0.5, r], 0.28); } e.paint(W, 'lattice').quad([-l / 2, y - 4.2, r + 4.35], [l / 2, y - 4.2, r + 4.35], [l / 2, y - 3.1, r + 4.35], [-l / 2, y - 3.1, r + 4.35]); } });
      if (near) { q.paint(W); for (let x = -l / 2; x <= l / 2 + 0.1; x += l / Math.round(l / 8.8)) for (let i = 0; i < k; i += 1) { const [z0, y0] = at(i), [z1, y1] = at(i + 1); q.beam([x, y0, z0], [x, y1, z1], 0.35); } }
    }); };
    arm(0, 0, p.w, 0, 8, 7.5); arm(0, 0, p.d, 90, 8, 7.5);
    m.paint(W, 'glass').block(0, 7, 0, 17, 7.4, 17, 'du').paint(G, 'glass').hip(0, 14.4, 0, 17, 17, 5, 0.6).paint(W).block(0, 18.6, 0, 3.4, 2, 3.4).paint(G, 'glass').hip(0, 20.6, 0, 3.4, 3.4, 2.4, 0.3);
    m.paint('#b3a68c', 'stone').box(-p.w / 2, -1, -13, p.w / 2, 0.15, 13).box(-13, -1, -p.d / 2, 13, 0.15, p.d / 2);
  },
});
