import { landmark } from '../landmark';

/** A temple of the South of India: a tower of painted storeys over the gate, a wall round the court, the shrine within. Old Bangalore has several; this is none in particular. */
export default landmark({
  name: 'gopuram', says: 'A temple of South India: a tower of painted storeys over the gate, a court, a shrine',
  base: { w: 34, d: 46, h: 27 },
  stands: [{ at: [77.5762, 12.9690], turn: -90, free: 42, ground: '#b0a088' }],
  make(m, p) {
    const b = p.d / 2, a = p.w / 2, near = m.near, S = '#c2b294';
    for (const [x0, z0, x1, z1] of [[-a, b - 1, -5, b], [5, b - 1, a, b], [-a, -b, a, -b + 1], [-a, -b, -a + 1, b], [a - 1, -b, a, b]] as const) { const n = Math.round(Math.max(x1 - x0, z1 - z0) / 2); m.paint('#b5503e', 'plaster').box(x0, 0, z0, x1, 3.6, z1); if (near) for (let i = 0; i < n; i += 2) { const t = (i + 0.5) / n, w = x1 - x0 > z1 - z0; m.paint('#ece2cc', 'plaster').box(w ? x0 + (x1 - x0) * t - 0.5 : x0 - 0.03, 0, w ? z0 - 0.03 : z0 + (z1 - z0) * t - 0.5, w ? x0 + (x1 - x0) * t + 0.5 : x1 + 0.03, 3.62, w ? z1 + 0.03 : z0 + (z1 - z0) * t + 0.5); } }
    m.paint(S, 'stone').box(-7, 0, b - 5.5, -1.7, 7, b + 1.5).box(1.7, 0, b - 5.5, 7, 7, b + 1.5).box(-1.7, 5, b - 5.5, 1.7, 7, b + 1.5, '').paint('#4a3423', 'boards').quad([-1.7, 0, b - 3], [1.7, 0, b - 3], [1.7, 5, b - 3], [-1.7, 5, b - 3]);
    // Each storey is a little smaller, with small pavilions and figures in a row.
    const n = 5, tones = ['#d6b596', '#c4c3aa', '#dcc49a', '#cfa797', '#bcbfb4'] as const;
    for (let i = 0; i < n; i += 1) {
      const t = i / n, w = 13 * (1 - t * 0.5), d = 6.6 * (1 - t * 0.5), y = 7 + i * 3;
      m.paint(tones[i]!, 'plaster', null, 0.9).block(0, y, b - 2, w, 3, d, 'd');
      if (!near) continue;
      m.paint('#ece2cc', 'plaster').block(0, y + 2.5, b - 2, w + 0.7, 0.4, d + 0.7, '');
      const k = Math.max(4, Math.round(w / 1.3));
      for (let j = 0; j < k; j += 1) for (const s of [0, 180]) m.within(0, y, b - 2, s, (q) => { const x = -w / 2 + (w * (j + 0.5)) / k; q.paint(m.r.of(['#d98f5c', '#5f8fa3', '#e0c070', '#b5606a', '#7fa070', '#e6dcc4']), 'plaster').block(x, 0.3, d / 2 + 0.15, 0.55, 1.5, 0.35).block(x, 1.8, d / 2 + 0.15, 0.35, 0.4, 0.3); if (Math.abs(x) < 0.8) q.paint('#3c2f28').quad([x - 0.5, 0.2, d / 2 + 0.36], [x + 0.5, 0.2, d / 2 + 0.36], [x + 0.5, 2.1, d / 2 + 0.36], [x - 0.5, 2.1, d / 2 + 0.36]); });
    }
    m.paint('#d9a98a', 'plaster').within(0, 22, b - 2, 90, (q) => { const k = near ? 8 : 4, r = 1.9; for (let i = 0; i < k; i += 1) { const s = (i / k) * Math.PI, t = ((i + 1) / k) * Math.PI; q.quad([-r, Math.sin(s) * r * 1.5, Math.cos(s) * 3.3], [r, Math.sin(s) * r * 1.5, Math.cos(s) * 3.3], [r, Math.sin(t) * r * 1.5, Math.cos(t) * 3.3], [-r, Math.sin(t) * r * 1.5, Math.cos(t) * 3.3]); } });
    m.paint('#d1a04a'); for (let i = -2; i <= 2; i += 1) m.lathe(i * 1.2, 24.6, b - 2, [[0.25, 0], [0.32, 0.5], [0, 1.4]], near ? 6 : 3);
    // The hall on its pillars, and the shrine with its own small tower.
    m.paint(S, 'stone').box(-8, 0, -6, 8, 0.8, 12).box(-8.5, 4.6, -6.5, 8.5, 5.4, 12.5, ''); if (near) for (let x = -7; x <= 7; x += 3.5) for (let z = -5; z <= 11; z += 4) m.block(x, 0.8, z, 0.6, 3.8, 0.6, 'du');
    m.paint(S, 'stone').block(0, 0, -13, 10, 6, 10); for (let i = 0; i < 4; i += 1) m.paint('#dccfae', 'plaster', null, 0.92 + i * 0.03).block(0, 6 + i * 1.5, -13, 7.6 - i * 1.5, 1.5, 7.6 - i * 1.5); m.dome(0, 12, -13, 1.8, 2.2, near ? 8 : 4, 2, 0.1).paint('#d1a04a').lathe(0, 14, -13, [[0.3, 0], [0.4, 0.6], [0, 1.6]], near ? 6 : 3);
  },
});
