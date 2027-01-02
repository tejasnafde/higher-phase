import { fit, kind } from '../kind';

/** The long low house of many doors, one room and a kitchen behind each: white walls and a roof of tiles, in rows between kitchen gardens. Korea calls it a harmonica. */
export default kind({
  name: 'harmonica', says: 'A long low house of many doors under one tiled roof, white, with gardens before it', size: 'house', over: 1.6,
  base: { w: 30, d: 6.5, pitch: 0.34 },
  make(m, p) {
    const a = p.w / 2, b = p.d / 2, h = 2.7, n = fit(p.w, 5);
    m.paint('wall', 'plaster', { bay: p.w / n, storey: h, w: 1.5, h: 1.2, sill: 0.8, pane: '#3f4a50', frame: '#7f9a9a', edge: 0.12, panes: [2, 1] }).box(-a, 0, -b, a, h, b, 'du').paint('roof', 'tile').gable(0, h, 0, p.w, p.d, p.d * p.pitch, 0.6, () => m.paint('wall', 'plaster'));
    if (!m.near) return;
    m.paint('roof', 'tile', null, 0.8).block(0, h + p.d * p.pitch - 0.1, 0, p.w + 1, 0.3, 0.45, 'd');
    for (let i = 0; i < n; i += 1) { const x = -a + (p.w * i) / n + 0.7; m.paint('accent', 'boards').quad([x - 0.42, 0, b + 0.03], [x + 0.42, 0, b + 0.03], [x + 0.42, 2, b + 0.03], [x - 0.42, 2, b + 0.03]); m.paint('#a05a44', 'brick').block(x + 2.3, h + 0.5, -b * 0.4, 0.5, 2.1, 0.5); }
  },
});
