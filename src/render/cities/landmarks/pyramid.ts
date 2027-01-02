import { landmark } from '../landmark';

/** A pyramid of Giza: courses of limestone, and on the second one the smooth casing that is left at its top. */
export default landmark({
  name: 'pyramid', says: 'A pyramid of Giza: courses of limestone; the second keeps its casing at the top',
  base: { w: 230, d: 230, h: 139, cap: false },
  // Khufu, Khafre, Menkaure; then the small ones of the queens, east of the first and south of the third.
  stands: [
    { at: [31.1342, 29.9792], turn: 0, free: 330, how: { h: 139, w: 230, d: 230 }, ground: '#d0b688' },
    { at: [31.1308, 29.9761], turn: 0, free: 300, how: { h: 136, w: 215, d: 215, cap: true }, ground: '#d0b688' },
    { at: [31.1282, 29.9725], turn: 0, free: 220, how: { h: 61, w: 104, d: 104 }, ground: '#d0b688' },
    ...[29.9801, 29.9792, 29.9783].map((lat) => ({ at: [31.1361, lat] as const, turn: 0, free: 60, how: { h: 28, w: 47, d: 47 }, ground: '#d0b688' })),
    ...[31.1277, 31.1282, 31.1287].map((lon) => ({ at: [lon, 29.9714] as const, turn: 0, free: 50, how: { h: 24, w: 40, d: 40 }, ground: '#d0b688' })),
  ],
  make(m, p) {
    const a = p.w / 2, n = m.near ? 56 : 1, tip = m.near ? 0.985 : 1, face = (y0: number, y1: number, r0: number, r1: number): void => { for (const t of [0, 90, 180, 270]) m.within(0, 0, 0, t, (q) => q.quad([-r0, y0, r0], [r0, y0, r0], [r1, y1, r1], [-r1, y1, r1])); };
    // Near by it is a stair of great steps, each a little uneven; far off it is four faces.
    for (let i = 0; i < n; i += 1) {
      const t0 = (i / n) * tip, t1 = ((i + 1) / n) * tip, y0 = p.h * t0, y1 = p.h * t1, r0 = a * (1 - t0), r1 = a * (1 - t1), smooth = p.cap && t0 > 0.74;
      m.paint(smooth ? '#d9c9a4' : '#c4a877', 'stone', null, 0.97 + m.r.next() * 0.05);
      if (!m.near || smooth) face(y0, y1, r0, r1); else { const out = (r0 - r1) * 0.55; face(y0, y1, r0, r0 - out * 0.8); face(y1, y1 + 0.02, r0 - out * 0.8, r1); }
    }
    if (m.near) m.paint('#8f7650', 'stone').quad([-3, p.h * 0.1, a * 0.91], [3, p.h * 0.1, a * 0.91], [3, p.h * 0.1 + 7, a * 0.88], [-3, p.h * 0.1 + 7, a * 0.88]);
  },
});
