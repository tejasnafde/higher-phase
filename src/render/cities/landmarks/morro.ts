import { landmark } from '../landmark';

/** The castle of the Three Kings at the mouth of the harbour of Havana (1589 to 1630), with its lighthouse of 1845. */
export default landmark({
  name: 'morro', says: 'El Morro, Havana: bastions that grow out of the rock, and the light',
  base: { w: 204, d: 110, h: 45 },
  stands: [{ at: [-82.3566, 23.1506], turn: 150, free: 120, ground: '#b3a684' }],
  make(m, p) {
    const S = '#b8a47c', R = '#8a7a60', n = m.near ? 12 : 6;
    // The plan goes round with the sun; each wall leans in, with a round moulding and a parapet.
    const ring: readonly (readonly [number, number])[] = [[-90, -8], [-62, -26], [-20, -24], [10, -50], [36, -44], [34, -14], [78, -20], [92, 6], [74, 34], [30, 30], [22, 48], [-8, 50], [-16, 26], [-58, 24]];
    const wall = (y0: number, y1: number, k0: number, k1: number, colour: `#${string}`): void => { ring.forEach(([x, z], i) => { const [u, v] = ring[(i + 1) % ring.length]!; m.paint(colour, 'stone').quad([u * k0, y0, v * k0], [x * k0, y0, z * k0], [x * k1, y1, z * k1], [u * k1, y1, v * k1]); }); };
    const lid = (y: number, k: number, colour: `#${string}`): void => { m.paint(colour, 'stone'); ring.forEach(([x, z], i) => { const [u, v] = ring[(i + 1) % ring.length]!; m.tri([0, y, 0], [u * k, y, v * k], [x * k, y, z * k]).tri([0, y, 0], [x * k, y, z * k], [u * k, y, v * k]); }); };
    wall(-4, 5, 1.1, 1.02, R); wall(5, 17, 1, 0.94, S); wall(17, 17.8, 0.965, 0.965, '#c9b890'); wall(17.8, 19.4, 0.94, 0.94, S); lid(17.9, 0.94, '#a8966f');
    m.paint(S, 'stone', { bay: 7, storey: 7, w: 1.4, h: 1.8, sill: 3, pane: '#3a342c', frame: '#8f7f60', panes: [1, 1] }).box(-44, 17, -12, 6, 25, 10, 'd').box(10, 17, -20, 34, 23, 8, 'd').box(44, 17, -8, 66, 22, 14, 'd');
    if (m.near) for (const [x, z] of ring) m.paint('#c9b890', 'stone').lathe(x * 0.945, 17, z * 0.945, [[1.1, 0], [1.1, 4.4], [0, 6]], 6);
    m.paint('#ddd3b8', 'stone').lathe(-66, 17, -4, [[4.2, 0], [3, 22], [3.8, 22.6], [3.8, 23.6]], n).paint('#4f5a5c', 'glass').lathe(-66, 40.6, -4, [[1.8, 0], [1.8, 3]], n).paint('#5f6a62', 'sheet').dome(-66, 43.6, -4, 2.1, 2, n, 2);
    if (m.near) { m.paint('#3a3733', 'rail').lathe(-66, 40.6, -4, [[3.7, 0], [3.7, 1]], 12); for (let i = 0; i < 6; i += 1) m.paint('#3d3a36').within(40 + i * 7, 18, 26 - i * 0.8, 0, (q) => q.beam([0, 1, 0], [0, 1.5, 4], 0.6)); }
  },
});
