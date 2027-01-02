import { landmark } from '../landmark';

/** The Great Sphinx of Giza (about 2500 BCE), cut from the rock in its own hollow: a lion that lies, with the head of a king, looking east. */
export default landmark({
  name: 'sphinx', says: 'The Great Sphinx: a lion cut from the living rock, with the head of a king', over: 4,
  base: { w: 20, d: 74, h: 20 },
  stands: [{ at: [31.1376, 29.9753], turn: -90, free: 70, ground: '#cdb283' }],
  make(m) {
    const S = '#c2a470', D = '#b39463', n = m.near ? 14 : 6, rows = m.near ? 16 : 6;
    // The body: a round back that grows from the hips to the breast, in the layers of its rock.
    const back = (z: number): readonly [number, number] => { const t = (z + 36) / 52; return [5.6 + 1.2 * Math.sin(t * 5), 7.2 + 4.6 * t + 1.8 * Math.max(0, 1 - Math.abs(t - 0.1) * 6)]; };
    for (let i = 0; i < rows; i += 1) { const z0 = -36 + (52 * i) / rows, z1 = -36 + (52 * (i + 1)) / rows, [a0, h0] = back(z0), [a1, h1] = back(z1); for (let k = 0; k < n; k += 1) { const p = (j: number, a: number, h: number, z: number): readonly [number, number, number] => { const t = Math.PI * (j / n); return [-Math.cos(t) * a, Math.sin(t) ** 0.6 * h, z]; }; m.paint(k % 3 === 0 ? D : S, 'stone', null, 0.95 + ((i * 7 + k * 3) % 5) * 0.02).quad(p(k, a1, h1, z1), p(k + 1, a1, h1, z1), p(k + 1, a0, h0, z0), p(k, a0, h0, z0)); } if (i === 0 || i === rows - 1) for (let k = 0; k < n; k += 1) { const [a, h, z] = i ? [a1, h1, z1] : [a0, h0, z0], p = (j: number): readonly [number, number, number] => { const t = Math.PI * (j / n); return [-Math.cos(t) * a, Math.sin(t) ** 0.6 * h, z]; }; if (i) m.tri([0, 0, z], p(k + 1), p(k)); else m.tri([0, 0, z], p(k), p(k + 1)); } }
    // Haunches, and the long paws with their new stone.
    for (const s of [-1, 1]) { m.paint(D, 'stone').dome(s * 6, 0, -27, 4.6, 8.4, m.near ? 10 : 5, m.near ? 4 : 2).paint('#cbb183', 'stone').box(s * 5.2 - 1.9, 0, 12, s * 5.2 + 1.9, 3.6, 36); if (m.near) m.dome(s * 5.2, 0, 36, 1.9, 3.5, 8, 3); }
    // The head in its striped cloth; face and cloth are worn.
    const y = 12, z = 13;
    m.paint(S, 'stone').lathe(0, y - 1.2, z, [[3.4, 0], [3, 2.4]], n, 0, 1).lathe(0, y + 0.6, z + 0.6, [[1.9, 0], [2.7, 1.4], [2.9, 4], [2.5, 6], [1.2, 7.2], [0, 7.4]], n);
    for (const s of [-1, 1]) for (let i = 0; i < (m.near ? 7 : 1); i += 1) { const k = m.near ? 7 : 1, t0 = i / k, t1 = (i + 1) / k, at = (t: number): readonly [number, number] => [s * (2.5 + 2.6 * Math.sin(Math.min(1, t * 1.1) * 1.57)), y + 7.2 - 8.6 * t], [x0, y0] = at(t0), [x1, y1] = at(t1); m.paint(i % 2 ? D : S, 'stone').leaf([x0, y0, z - 0.6], [x1, y1, z - 0.2], [s * 2.1, y1, z + 2.6], [s * 1.9, y0, z + 2.2]).leaf([x0, y0, z - 0.6], [x1, y1, z - 0.2], [s * 1.5, y1, z - 2.8], [s * 1.2, y0, z - 2.8]); }
    if (m.near) { m.paint('#6a5636'); for (const s of [-1, 1]) m.quad([s * 1.15 - 0.55, y + 4.3, z + 3.42], [s * 1.15 + 0.55, y + 4.3, z + 3.42], [s * 1.15 + 0.55, y + 4.75, z + 3.42], [s * 1.15 - 0.55, y + 4.75, z + 3.42]); m.quad([-0.8, y + 1.9, z + 3.2], [0.8, y + 1.9, z + 3.2], [0.8, y + 2.15, z + 3.3], [-0.8, y + 2.15, z + 3.3]).paint(S, 'stone').box(-0.5, y + 2.7, z + 3, 0.5, y + 4.2, z + 3.6).box(-0.9, 0, 17, 0.9, 3.6, 17.5); }
  },
});
