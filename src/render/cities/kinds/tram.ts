import { kind } from '../kind';

/** What runs in the street: a tram, a bus, a small bus. It takes the accent of the place. */
export default kind({
  name: 'tram', says: 'What runs in the street: a tram in two parts, a bus, a small yellow bus', size: 'hut', stiff: true,
  base: { w: 11, d: 2.5, cars: 1, high: 3, pole: false },
  make(m, p) {
    const n = m.near ? p.cars : 1, l = p.w / n, b = p.d / 2, win = { bay: 1.5, storey: p.high - 0.4, w: 1.3, h: 1, sill: 1.1, pane: '#2c363b', frame: '#e6e0d0', edge: 0.05, panes: [1, 1] } as const;
    for (let i = 0; i < n; i += 1) { const x0 = -p.w / 2 + i * l + 0.15, x1 = x0 + l - 0.3; m.paint('accent', 'plain', win).box(x0, 0.4, -b, x1, p.high, b, 'du').paint('#d9d3c4').quad([x0, p.high, b], [x1, p.high, b], [x1, p.high, -b], [x0, p.high, -b]); if (m.near) { m.paint('#26272a').box(x0 + 0.8, 0, -b + 0.1, x1 - 0.8, 0.4, b - 0.1, 'du').paint('#ece6d6').quad([x0, 2.35, b + 0.02], [x1, 2.35, b + 0.02], [x1, 2.6, b + 0.02], [x0, 2.6, b + 0.02]).quad([x1, 2.35, -b - 0.02], [x0, 2.35, -b - 0.02], [x0, 2.6, -b - 0.02], [x1, 2.6, -b - 0.02]); } }
    if (p.pole && m.near) m.paint('#33322f').beam([0, p.high, 0], [1.4, p.high + 1.6, 0], 0.08).beam([1.4, p.high + 1.6, -0.7], [1.4, p.high + 1.6, 0.7], 0.08);
  },
});
