import { kind } from '../kind';

/** A house in a lane that its people built themselves and raise by a floor when they can: brick and plaster, sheet on top. */
export default kind({
  name: 'lanehouse', says: 'Built by those who live in it: brick below, sheet above, a ladder to the upper room', size: 'hut',
  base: { w: 5, d: 6.5, storeys: 2, roof: 'sheet' as 'sheet' | 'patched' | 'flat', upper: 'same' as 'same' | 'sheet' },
  make(m, p) {
    const f = 2.7, a = p.w / 2, b = p.d / 2, h = p.storeys * f - 0.3, door = { bay: p.w, storey: f, w: 1.1, h: 2, sill: 0, pane: '#2e2c2b', frame: '#3f6f86', edge: 0.09, panes: [1, 1] } as const, win = { bay: 2.3, storey: f, w: 0.95, h: 0.95, pane: '#343638', frame: '#5d7f86', panes: [2, 1], odds: 0.75, boxes: 0.1 } as const;
    if (!m.near) { m.paint('wall', 'plaster', win).box(-a, 0, -b, a, h, b, 'du'); if (p.roof === 'flat') m.paint('#a2937c', 'concrete').quad([-a, h, b], [a, h, b], [a, h, -b], [-a, h, -b]); else m.paint('roof', p.roof).lean(0, h, 0, p.w, p.d, 0.7, 0.35); return; }
    m.paint('wall', 'plaster', door).quad([-a, 0, b], [a, 0, b], [a, f, b], [-a, f, b]).paint('wall', 'plaster', win).box(-a, 0, -b, a, f, b, 'sdu');
    if (p.storeys > 1) {
      // The upper rooms lean out a little over the lane.
      const out = m.r.span(0.1, 0.5), sheet = p.upper === 'sheet';
      m.paint(sheet ? 'accent' : 'wall', sheet ? 'sheet' : 'plaster', win, sheet ? 1 : 1.05).box(-a, f, -b, a, h, b + out, 'du').paint('#6a5c4c').quad([-a, f, b], [a, f, b], [a, f, b + out], [-a, f, b + out]);
      if (m.r.odds(0.5)) { const x = m.r.span(-a + 0.6, a - 0.6); m.paint('#51483e').beam([x - 0.25, 0, b + 1.1], [x - 0.25, f + 0.3, b + out], 0.08).beam([x + 0.25, 0, b + 1.1], [x + 0.25, f + 0.3, b + out], 0.08); for (let i = 1; i < 7; i += 1) { const t = i / 7, z = b + 1.1 + (out - 1.1) * t; m.quad([x - 0.25, f * t, z], [x + 0.25, f * t, z], [x + 0.25, f * t + 0.07, z], [x - 0.25, f * t + 0.07, z]); } }
    }
    const top = p.storeys > 1 ? h : f;
    if (p.roof === 'flat') { m.paint('wall', 'plaster').parapet(0, top, 0, p.w, p.d, 0.7, '#a2937c', 0.15); m.paint('#26292b').lathe(-a * 0.4, top, -b * 0.4, [[0.55, 0], [0.55, 1.1], [0.25, 1.4]], 6); } else {
      m.paint('roof', p.roof).lean(0, top, 0.1, p.w, p.d, 0.7, 0.4).paint('roof', 'sheet', null, 0.6).quad([-a - 0.4, top - 0.1, b + 0.5], [a + 0.4, top - 0.1, b + 0.5], [a + 0.4, top, b + 0.5], [-a - 0.4, top, b + 0.5]);
      m.paint('wall', 'plaster').tri([a, top, b], [a, top, -b], [a, top + 0.6, -b]).tri([-a, top, -b], [-a, top, b], [-a, top + 0.6, -b]);
      if (m.r.odds(0.4)) m.paint('#3a6fa0').quad([-a * 0.8, top + 0.28, b * 0.5], [a * 0.5, top + 0.28, b * 0.5], [a * 0.5, top + 0.8, -b * 0.6], [-a * 0.8, top + 0.8, -b * 0.6]);
      if (m.r.odds(0.35)) m.paint('#26292b').lathe(a * 0.4, top + 0.4, 0, [[0.5, 0], [0.5, 0.9], [0, 1.1]], 6);
    }
    if (m.r.odds(0.55)) m.paint(m.r.of(['#4f7390', '#b8a88a', '#7c6a58', '#4f8a7c'])).leaf([-a, 2.1, b + 1], [a * 0.6, 2.1, b + 1], [a * 0.6, 2.45, b], [-a, 2.45, b]);
  },
});
