import { fit, kind } from '../kind';

/** A hall of a works or a store: saw teeth of glass to the north, or one wide roof. */
export default kind({
  name: 'hall', says: 'A hall of a works: saw roof or gable, a band of glass, big doors, a chimney', size: 'great',
  base: { w: 60, d: 36, high: 8, roof: 'saw' as 'saw' | 'gable' | 'vault', of: 'brick' as 'brick' | 'sheet' | 'concrete', stack: 0, teeth: 8 },
  make(m, p) {
    const a = p.w / 2, b = p.d / 2, h = p.high, win = { bay: 5, storey: h, w: 3.4, h: 2.4, sill: h - 3.4, pane: '#48565a', frame: '#6a6f6c', edge: 0.06, panes: [4, 3] } as const;
    m.paint(p.of === 'brick' ? '#a05a42' : 'wall', p.of, win).box(-a, 0, -b, a, h, b, 'du');
    const n = m.near ? p.teeth : Math.min(4, p.teeth), w = p.w / n;
    if (p.roof === 'saw') for (let i = 0; i < n; i += 1) { const x = -a + w * i, t = Math.min(3.6, w * 0.45); m.paint('roof', 'sheet').quad([x + w, h, b], [x + w, h, -b], [x, h + t, -b], [x, h + t, b]).paint('#4d5f66', 'glass').quad([x, h, -b], [x, h, b], [x, h + t, b], [x, h + t, -b]); if (m.near) m.paint(p.of === 'brick' ? '#a05a42' : 'wall', p.of).tri([x, h, b], [x + w, h, b], [x, h + t, b]).tri([x + w, h, -b], [x, h, -b], [x, h + t, -b]); }
    else if (p.roof === 'vault') { m.paint('roof', 'sheet').within(0, h, 0, 90, (q) => { const k = m.near ? 8 : 4; for (let i = 0; i < k; i += 1) { const s = (i / k) * Math.PI, t = ((i + 1) / k) * Math.PI; q.quad([-b, Math.sin(s) * 5, Math.cos(s) * a], [b, Math.sin(s) * 5, Math.cos(s) * a], [b, Math.sin(t) * 5, Math.cos(t) * a], [-b, Math.sin(t) * 5, Math.cos(t) * a]); } }); m.paint('wall', p.of); for (const s of [0, 180]) m.within(0, h, 0, s, (q) => q.tri([-a, 0, b], [a, 0, b], [0, 5, b])); } else m.paint('roof', 'sheet').gable(0, h, 0, p.w, p.d, p.d * 0.16, 0.6, () => m.paint('wall', p.of));
    if (m.near) { const k = fit(p.w, 20); for (let i = 0; i < k; i += 1) { const x = -a + (p.w * (i + 0.5)) / k; m.paint('accent', 'sheet').quad([x - 2.2, 0, b + 0.06], [x + 2.2, 0, b + 0.06], [x + 2.2, 4.4, b + 0.06], [x - 2.2, 4.4, b + 0.06]); } m.paint('#8a8478', 'concrete').box(-a, 0, b, a * 0.4, 1, b + 1.6, 'dn'); }
    if (p.stack > 0) m.paint('#96553f', 'brick').lathe(a - 3, 0, -b + 3, [[2, 0], [1.2, p.stack], [1.45, p.stack], [1.45, p.stack + 1.2], [0, p.stack + 1.2]], m.near ? 10 : 5);
  },
});
