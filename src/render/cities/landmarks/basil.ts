import { landmark } from '../landmark';

/** What the Moscow church on the moat looks like: a tent of brick in the middle and eight chapels round it, no two heads alike (Barma and Postnik, 1555 to 1561). */
type Head = { x: number; z: number; r: number; y: number; form: 'twist' | 'cone' | 'check' | 'rib' | 'wave' | 'scale'; a: `#${string}`; b: `#${string}` };
const HEADS: readonly Head[] = [
  { x: 0, z: 15.5, r: 3.5, y: 25, form: 'twist', a: '#3f7f5c', b: '#d9b04a' }, { x: 0, z: -15.5, r: 3.5, y: 25, form: 'cone', a: '#a8402f', b: '#e0d6bd' },
  { x: 15.5, z: 0, r: 3.5, y: 25, form: 'twist', a: '#3a5f9a', b: '#e6dfcc' }, { x: -15.5, z: 0, r: 3.5, y: 25, form: 'check', a: '#a8402f', b: '#3f7f5c' },
  { x: 11, z: 11, r: 2.5, y: 17, form: 'cone', a: '#3f7f5c', b: '#c9533a' }, { x: -11, z: 11, r: 2.5, y: 17, form: 'wave', a: '#3a5f9a', b: '#e6dfcc' },
  { x: 11, z: -11, r: 2.5, y: 17, form: 'scale', a: '#4f8f74', b: '#3f7360' }, { x: -11, z: -11, r: 2.5, y: 17, form: 'rib', a: '#d9a441', b: '#3f7f5c' },
];
export default landmark({
  name: 'basil', says: 'Saint Basil, Moscow: a tent of brick and eight heads round it, no two alike', over: 3,
  base: { w: 62, d: 62, h: 65 },
  stands: [{ at: [37.6231, 55.7525], turn: 130, free: 62, ground: '#8f8880' }],
  make(m) {
    const B = '#a2452f', W = '#e8dfcb', near = m.near, k = near ? 12 : 6, win = { bay: 3, storey: 6, w: 1, h: 3, sill: 1.6, arch: 1, pane: '#332e2c', frame: W as `#${string}`, edge: 0.2, panes: [1, 3] } as const;
    // The high foot with its galleries: arches below, a painted walk above under a green roof.
    m.paint(B, 'brick', { bay: 4.6, storey: 5.4, w: 3, h: 4.4, sill: 0, arch: 1, pane: '#3a2a24', frame: W, edge: 0.14, panes: [1, 1] }).lathe(0, 0, 0, [[25, 0], [25, 5.4]], 8, 0.0625, 1.0625, true).paint(W, 'plaster').lathe(0, 5.4, 0, [[25.4, 0], [25.4, 0.5]], 8, 0.0625, 1.0625, true).paint('#c9b48c', 'plaster', { bay: 2.4, storey: 3.4, w: 1.5, h: 2.3, sill: 0.8, arch: 1, pane: '#54463c', frame: B, edge: 0.14, panes: [1, 1] }).lathe(0, 5.9, 0, [[24.6, 0], [24.6, 3.4]], 8, 0.0625, 1.0625, true).paint('#4f7a5f', 'sheet').lathe(0, 9.3, 0, [[25.8, 0], [18, 3.6]], 8, 0.0625, 1.0625, true).paint('#8f8578', 'stone').lathe(0, 12.9, 0, [[18, 0], [0, 0.2]], 8, 0.0625, 1.0625, true);
    for (const s of [-1, 1]) { m.paint(W, 'plaster').within(s * 17, 0, 21, 0, (q) => { q.box(-2.4, 0, -2, 2.4, 6, 7).paint(B, 'brick', win).box(-2.6, 6, 2, 2.6, 10, 7, 'd').paint('#4f7a5f', 'sheet').lathe(0, 10, 4.5, [[4, 0], [0, 6.5]], near ? 8 : 4, 0.125, 1.125, true); }); }
    const sides8 = near ? 8 : 4, from = near ? 0.0625 : 0.125;
    /** A tower of eight sides with rows of pointed gables that go over into a drum. */
    const tower = (x: number, z: number, r: number, y0: number, top: number): void => {
      m.paint(B, 'brick', { ...win, bay: r * 0.77, storey: top - y0, h: (top - y0) * 0.42, sill: (top - y0) * 0.24, w: r * 0.22 }).lathe(x, y0, z, [[r, 0], [r, top - y0]], sides8, from, from + 1, true).paint(W, 'plaster').lathe(x, top, z, [[r * 1.09, 0], [r * 1.09, 0.5], [r * 0.9, 0.5]], sides8, from, from + 1, true);
      if (near) for (let row = 0; row < 3; row += 1) for (let i = 0; i < 8; i += 1) { const t = ((i + (row % 2) * 0.5) / 8) * 360, rr = r * (0.98 - row * 0.16), h = top + 0.5 + row * 1.15, w = rr * 0.38; m.within(x, h, z, t, (q) => { q.paint(row % 2 ? W : B, 'brick').tri([-w, 0, rr * 0.93], [w, 0, rr * 0.93], [0, 1.9, rr * 0.86]).paint(row % 2 ? '#4f7a5f' : W, 'plaster').tri([-w * 0.6, 0.1, rr * 0.95], [w * 0.6, 0.1, rr * 0.95], [0, 1.25, rr * 0.9]); }); }
      else m.paint(W, 'plaster', null, 0.85).lathe(x, top + 0.5, z, [[r * 0.95, 0], [r * 0.6, 3.6]], 6);
    };
    /** An onion whose skin is laid by its form: stripes that turn, rings, lozenges, ribs. */
    const onion = (x: number, y: number, z: number, r: number, h: Head): void => {
      const sides = near ? 20 : 6, rings = near ? 12 : 3, rim = (t: number): number => r * (0.74 + 0.95 * Math.sin(Math.min(1, t * 1.55) * Math.PI) * 0.42 * (1 - t) - 0.74 * t ** 1.6 + (near && h.form === 'rib' ? 0 : 0)), tall = r * 2.9;
      for (let j = 0; j < rings; j += 1) for (let i = 0; i < sides; i += 1) {
        const t0 = j / rings, t1 = (j + 1) / rings, twist = h.form === 'twist' ? 0.09 : h.form === 'wave' ? 0.05 * Math.sin(t0 * 9) : 0, a0 = ((i + twist * j * sides * 0.16) / sides) * 6.2832, a1 = a0 + 6.2832 / sides, b0 = ((i + twist * (j + 1) * sides * 0.16) / sides) * 6.2832, b1 = b0 + 6.2832 / sides;
        const rib = near ? (q: number): number => 1 + (h.form === 'cone' || h.form === 'scale' ? 0.05 * ((j + q) % 2) : 0) : () => 1, pick = h.form === 'cone' ? j % 2 : h.form === 'check' || h.form === 'scale' ? (i + j) % 2 : h.form === 'wave' ? Math.floor((i + (j % 4 < 2 ? 0 : 1)) / 2) % 2 : Math.floor(i / 2) % 2;
        const at = (a: number, t: number, e: number): readonly [number, number, number] => { const q = Math.max(0, rim(t)) * e; return [x + Math.sin(a) * q, y + t * tall, z + Math.cos(a) * q]; };
        m.paint(pick ? h.a : h.b, 'plain').quad(at(a0, t0, rib(0)), at(a1, t0, rib(0)), at(b1, t1, rib(0)), at(b0, t1, rib(0)));
      }
      if (!near) return; m.paint('#d9b04a').lathe(x, y + tall * 0.97, z, [[0.22, 0], [0.34, 0.5], [0.08, 0.9]], 4).beam([x, y + tall + 0.5, z], [x, y + tall + 3.2, z], 0.16); if (near) m.beam([x - 0.8, y + tall + 2.3, z], [x + 0.8, y + tall + 2.3, z], 0.14).beam([x - 0.45, y + tall + 2.8, z], [x + 0.45, y + tall + 2.8, z], 0.12);
    };
    for (const h of HEADS) { const r = h.r * 1.28, drum = h.y + 3.8; tower(h.x, h.z, r, 9, h.y); m.paint(W, 'plaster', { bay: 1.5, storey: 3, w: 0.5, h: 2, arch: 1, pane: '#332e2c', frame: B, edge: 0.1 }).lathe(h.x, h.y + 3.4, h.z, [[h.r * 0.74, 0], [h.r * 0.74, 3]], k); if (near) m.paint(B, 'brick').lathe(h.x, drum + 2.2, h.z, [[h.r * 0.84, 0], [h.r * 0.84, 0.4]], k); onion(h.x, drum + 2.5, h.z, h.r, h); }
    // The tent in the middle, its eight edges in white, stars of glazed tile on its sides.
    tower(0, 0, 6.6, 9, 28); m.paint(B, 'brick', { ...win, bay: 4, storey: 8, h: 4.4 }).lathe(0, 31, 0, [[5.4, 0], [5.4, 7]], 8, 0.0625, 1.0625, true).paint(W, 'plaster').lathe(0, 38, 0, [[6, 0], [6, 0.6], [5.1, 0.6]], 8, 0.0625, 1.0625, true).paint(B, 'brick').lathe(0, 38.6, 0, [[5.1, 0], [1.5, 14]], 8, 0.0625, 1.0625, true);
    if (near) for (let i = 0; i < 8; i += 1) { const t = ((i + 0.5) / 8) * 6.2832, s = Math.sin(t), c = Math.cos(t); m.paint(W).beam([s * 5.15, 38.6, c * 5.15], [s * 1.5, 52.6, c * 1.5], 0.4); m.within(0, 0, 0, (i / 8) * 360, (q) => { for (let j = 0; j < 4; j += 1) { const y = 40.5 + j * 2.6, r = 4.75 - (y - 38.6) * 0.243 + 0.12; q.paint(j % 2 ? '#4f8f74' : '#d9b04a').quad([-0.5, y, r], [0, y - 0.6, r + 0.14], [0.5, y, r], [0, y + 0.7, r - 0.16]); } }); }
    m.paint(W, 'plaster', { bay: 1, storey: 3, w: 0.4, h: 2, arch: 1, pane: '#332e2c' }).lathe(0, 52.6, 0, [[1.5, 0], [1.5, 3]], k); onion(0, 55.6, 0, 1.9, { x: 0, z: 0, r: 2, y: 0, form: 'cone', a: '#d9b04a', b: '#c9973a' });
  },
});
