import { fit, kind } from '../kind';

/** Rooms in a row behind a gallery on each floor: how the mill hands of Bombay lived, and many still do. */
export default kind({
  name: 'chawl', says: 'Rooms behind long timber galleries, under a tiled roof', size: 'block',
  base: { w: 26, d: 14, storeys: 4, roof: 'tile' as 'tile' | 'flat', shops: true, rail: 'rail' as 'rail' | 'boards' },
  make(m, p) {
    const f = 3.3, h = p.storeys * f, b = p.d / 2, a = p.w / 2, g = 1.5, front = b - g;
    const rooms = { bay: 2.9, storey: f, w: 1.05, h: 2.2, sill: 0.1, pane: '#33302c', frame: '#6b7f74', edge: 0.1, panes: [2, 3], odds: 1 } as const;
    const back = { bay: 2.9, storey: f, w: 1.0, h: 1.2, pane: '#3a3d3c', frame: '#7f8c80', panes: [2, 1], boxes: 0.12, shutters: 0.4, shut: 0.2 } as const;
    m.paint('wall', 'plaster', back).box(-a, 0, -b, a, h, front, 'sdu');
    m.paint('wall', 'plaster', rooms, 0.86).quad([-a, 0, front], [a, 0, front], [a, h, front], [-a, h, front]);
    if (!m.near) { for (let s = 1; s <= p.storeys; s += 1) if (s < 4) m.paint('trim', p.rail).quad([-a, s * f - 0.15, b], [a, s * f - 0.15, b], [a, s * f + 0.85, b], [-a, s * f + 0.85, b]); } else {
      const n = fit(p.w, 2.9);
      for (let s = 1; s <= p.storeys; s += 1) {
        const y = s * f - 0.22;
        // The floor of the gallery throws its shade on the rooms under it.
        m.paint('trim', 'plain', null, 0.8).quad([-a, y, b], [a, y, b], [a, y + 0.22, b], [-a, y + 0.22, b]).paint('#4a3f36').quad([-a, y, front], [a, y, front], [a, y, b], [-a, y, b]);
        if (s < p.storeys) m.paint('wall', 'plaster').quad([-a, y + 0.22, b], [a, y + 0.22, b], [a, y + 0.22, front], [-a, y + 0.22, front]).paint('trim', p.rail).quad([-a, y + 0.2, b - 0.05], [a, y + 0.2, b - 0.05], [a, y + 1.22, b - 0.05], [-a, y + 1.22, b - 0.05]).paint('trim').quad([-a, y + 1.2, b], [a, y + 1.2, b], [a, y + 1.32, b], [-a, y + 1.32, b]);
        else if (p.roof === 'flat') m.paint('wall', 'plaster').quad([-a, y + 0.22, b], [a, y + 0.22, b], [a, y + 0.22, front], [-a, y + 0.22, front]);
      }
      m.paint('trim', 'plain', null, 0.92);
      for (let i = 0; i <= n; i += 1) { const x = -a + 0.12 + ((p.w - 0.24) * i) / n; m.quad([x - 0.1, 0, b], [x + 0.1, 0, b], [x + 0.1, h, b], [x - 0.1, h, b]).quad([x + 0.1, 0, b], [x + 0.1, 0, b - 0.2], [x + 0.1, h, b - 0.2], [x + 0.1, h, b]); }
      // Washing on the rails, and the shops under them.
      for (let i = 0; i < n * (p.storeys - 1) * 0.55; i += 1) { const x = -a + m.r.next() * (p.w - 2), s = 1 + Math.floor(m.r.next() * (p.storeys - 1)), w = m.r.span(0.5, 1.5); m.paint(m.r.of(['#b9473a', '#e9e2d2', '#3f7288', '#d9a441', '#7a4a6a', '#dcd3bd'])).quad([x, s * f + m.r.span(0.1, 0.4), b + 0.06], [x + w, s * f + 0.25, b + 0.06], [x + w, s * f + 1.05, b + 0.06], [x, s * f + 1.05, b + 0.06]); }
      if (p.shops) for (let i = 0; i < n; i += 1) { const x = -a + (p.w * i) / n, w = p.w / n; if (m.r.odds(0.7)) m.paint(m.r.of(['#4f7390', '#a8452f', '#c9a25c', '#5f7f7a', '#d9cfb8'])).quad([x + 0.15, 2.5, b + 1.5], [x + w - 0.15, 2.5, b + 1.5], [x + w - 0.15, 3, b], [x + 0.15, 3, b]); if (m.r.odds(0.5)) m.paint('accent', 'sign').quad([x + 0.2, 3.1, b + 0.05], [x + w - 0.2, 3.1, b + 0.05], [x + w - 0.2, 3.8, b + 0.05], [x + 0.2, 3.8, b + 0.05]); }
    }
    if (p.roof === 'tile') m.paint('roof', 'tile').gable(0, h, 0, p.w, p.d, p.d * 0.27, 0.7, () => m.paint('wall', 'plaster'));
    else { m.paint('wall', 'plaster').parapet(0, h, 0, p.w, p.d, 1); if (m.near) m.paint('#2f3436').block(a * 0.5, h, -b * 0.4, 1.6, 1.7, 1.6); }
  },
});
