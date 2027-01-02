import { landmark } from '../landmark';
import type { Mason } from '../mason';

/** The palace of the Ming and the Qing in Beijing, since 1925 a museum of the people: gates, courts and halls on one line from south to north, yellow roofs in red walls (1406 to 1420; the great hall 1695). The gate to the square stands before it. */
export default landmark({
  name: 'forbidden-city', says: 'The old palace of Beijing: halls with yellow roofs on one line, red walls, a moat', size: 'site', over: 4,
  base: { w: 812, d: 1128, h: 38 },
  stands: [{ at: [116.3972, 39.9163], turn: 0, square: [840, 1170], ground: '#a39c90' }],
  make(m) {
    const Y = '#c2913a', R = '#96392c', S = '#d6d0c2', near = m.near, a = 375, b = 480;
    /** A hall: red posts and doors under a hipped roof with lifted ends, one roof or two. */
    const hall = (q: Mason, x: number, y: number, z: number, w: number, d: number, h: number, two: boolean, turn = 0, tone: `#${string}` = Y): void => { q.within(x, y, z, turn, (s) => {
      const grand = near && h >= 6.5, n = grand ? 2 : 1, roof = (y0: number, W: number, D: number, tw: number, td: number, rise: number): void => { for (const [t, A, B, c, e] of [[0, W / 2, D / 2, tw / 2, td / 2], [90, D / 2, W / 2, td / 2, tw / 2], [180, W / 2, D / 2, tw / 2, td / 2], [270, D / 2, W / 2, td / 2, tw / 2]] as const) s.within(0, y0, 0, t, (r) => { const up = (u: number): number => Math.min(1.5, h * 0.12) * Math.abs(u) ** 4; const c2 = near ? n * 2 : 1; for (let i = 0; i < c2; i += 1) { const u = -1 + (2 * i) / c2, v = -1 + (2 * (i + 1)) / c2, k = 0.5; if (grand) r.paint(tone, 'tile').quad([u * A, up(u), B], [v * A, up(v), B], [v * (A + c) * k, rise * 0.36, (B + e) * k], [u * (A + c) * k, rise * 0.36, (B + e) * k]).quad([u * (A + c) * k, rise * 0.36, (B + e) * k], [v * (A + c) * k, rise * 0.36, (B + e) * k], [v * c, rise, e], [u * c, rise, e]).paint('#3f6f6a', 'boards').quad([v * A, up(v) - 0.1, B], [u * A, up(u) - 0.1, B], [u * c, -h * 0.14, e], [v * c, -h * 0.14, e]); else r.paint(tone, 'tile').quad([u * A, 0, B], [v * A, 0, B], [v * c, rise, e], [u * c, rise, e]); } }); };
      s.paint(R, 'boards', { bay: w / Math.max(3, Math.round(w / 6)), storey: h, w: 4, h: h * 0.7, sill: 0.2, pane: '#5a2a20', frame: '#7a2f24', edge: 0.3, panes: [4, 4], band: 0.4 }).block(0, 0, 0, w, h, d, 'du');
      if (grand && w > 40) { s.paint(R); const c = Math.round(w / 6); for (let i = 0; i <= c; i += 1) s.block(-w / 2 - 1 + ((w + 2) * i) / c, 0, d / 2 + 2.4, 0.9, h, 0.9, 'du'); }
      if (two) { roof(h, w + 11, d + 11, w - 1, d - 1, h * 0.34); s.paint(R, 'boards').block(0, h * 1.3, 0, w - 2, h * 0.24, d - 2, 'du'); roof(h * 1.54, w + 7, d + 7, w * 0.8, 0.8, h * 0.82); if (near) s.paint(tone, 'tile', null, 1.1).block(0, h * 2.34, 0, w * 0.8 + 1, 1, 1.2); } else { roof(h, w + 6, d + 6, w * 0.84, 0.6, d * 0.36 + 1); if (near) s.paint(tone, 'tile', null, 1.1).block(0, h + d * 0.36 + 0.9, 0, w * 0.84, 0.7, 0.9); }
    }); };
    // Moat and wall, with its four towers at the corners and a gate to each side.
    m.paint('#57706a', 'glass'); for (const [x0, z0, x1, z1] of [[-a - 30, b + 12, -60, b + 28], [60, b + 12, a + 30, b + 28], [-a - 30, -b - 28, a + 30, -b - 12], [-a - 30, -b - 12, -a - 12, b + 12], [a + 12, -b - 12, a + 30, b + 12]] as const) m.quad([x0, 0.25, z1], [x1, 0.25, z1], [x1, 0.25, z0], [x0, 0.25, z0]);
    for (const [x0, z0, x1, z1] of [[-a, b - 8, -64, b], [64, b - 8, a, b], [-a, -b, a, -b + 8], [-a, -b + 8, -a + 8, b - 8], [a - 8, -b + 8, a, b - 8]] as const) m.paint('#8f7f72', 'brick').box(x0, 0, z0, x1, 9.5, z1);
    for (const x of [-a + 5, a - 5]) for (const z of [-b + 5, b - 5]) hall(m, x, 9.5, z, 12, 12, 5, true);
    // The south gate with its two arms, and the stone floor of the courts.
    m.paint('#a19a8c', 'stone').quad([-60, 0.2, b + 60], [60, 0.2, b + 60], [60, 0.2, -b + 30], [-60, 0.2, -b + 30]).quad([-110, 0.15, b - 120], [110, 0.15, b - 120], [110, 0.15, -10], [-110, 0.15, -10]).paint(R, 'plaster').box(-64, 0, b - 30, 64, 12, b).box(-64, 0, b, -42, 12, b + 80).box(42, 0, b, 64, 12, b + 80); hall(m, 0, 12, b - 15, 60, 22, 9, true); for (const s of [-1, 1]) { hall(m, s * 53, 12, b + 70, 15, 15, 5, true); hall(m, s * 53, 12, b + 4, 15, 15, 5, true); hall(m, s * 53, 12, b + 37, 50, 9, 3.6, false, 90); }
    if (near) { m.paint('#3a211c'); for (const x of [-13, 0, 13]) m.quad([x - 2.7, 0, b + 0.06], [x + 2.7, 0, b + 0.06], [x + 2.7, 7, b + 0.06], [x - 2.7, 7, b + 0.06]); }
    // The gate of harmony, the three great halls on their white terrace, then the three of the inner court.
    hall(m, 0, 3.4, b - 165, 58, 25, 9, true); m.paint(S, 'stone').box(-34, 0, b - 180, 34, 3.4, b - 150);
    for (let i = 0; i < 3; i += 1) m.paint(S, 'stone', null, 1 - i * 0.03).box(-64 + i * 6, i * 2.7, 8 + i * 6, 64 - i * 6, (i + 1) * 2.7, 190 - i * 12).box(-36 + i * 4, i * 2.7, -60 + i * 5, 36 - i * 4, (i + 1) * 2.7, 8 + i * 6);
    if (near) for (let i = 0; i < 3; i += 1) m.paint('#e6e1d4', 'lattice').box(-64 + i * 6, (i + 1) * 2.7, 190 - i * 12 - 0.3, 64 - i * 6, (i + 1) * 2.7 + 1.1, 190 - i * 12);
    hall(m, 0, 8.1, 130, 62, 35, 12, true); hall(m, 0, 8.1, 50, 24, 24, 8, false); hall(m, 0, 8.1, -18, 48, 24, 9, true);
    hall(m, 0, 2, -110, 30, 16, 7, false); hall(m, 0, 2, -165, 46, 21, 9, true); hall(m, 0, 2, -205, 18, 18, 6, false); hall(m, 0, 2, -245, 46, 19, 8, true); hall(m, 0, 9.5, -b + 4, 56, 18, 8, true); m.paint(S, 'stone').box(-34, 0, -262, 34, 2, -98);
    // Side halls round each court, and the lesser courts to east and west under the same yellow.
    for (const s of [-1, 1]) { for (const [z, l] of [[250, 120], [110, 150], [-30, 90]] as const) hall(m, s * 112, 1.2, z, l, 11, 5, false, 90); hall(m, s * 102, 1.2, 165, 30, 15, 8, true, 90); hall(m, s * 200, 1, 210, 52, 22, 7, false); hall(m, s * 200, 1, 160, 44, 18, 6, false); hall(m, s * 48, 1, -170, 100, 8, 4, false, 90); for (let u = 0; u < 3; u += 1) for (let v = 0; v < 5; v += 1) { const x = s * (92 + u * 62), z = -60 - v * 62; if (Math.abs(z) > b - 30) continue; hall(m, x, 0.5, z - 12, 30, 10, 4.4, false); hall(m, x, 0.5, z + 14, 30, 9, 4, false); if (near) { hall(m, x - 17, 0.5, z + 1, 14, 6, 3.4, false, 90); hall(m, x + 17, 0.5, z + 1, 14, 6, 3.4, false, 90); } } for (let v = 0; v < 4; v += 1) hall(m, s * 300, 0.5, 300 - v * 62, 80, 11, 4.4, false, 0, v % 2 ? '#7a7f80' : Y); }
    for (const s of [-1, 1]) m.paint(R, 'plaster').box(s * 72 - 0.7, 0, -380, s * 72 + 0.7, 6, -70).box(s * 150 - 0.7, 0, -380, s * 150 + 0.7, 6, 300);
  },
});
