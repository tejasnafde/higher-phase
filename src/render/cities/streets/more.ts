// Three that are short: houses along one road, rows on a slope, and ground that is not for houses.
import { Block, pieces } from '../block';
import type { Streets } from '../place';

/** One road with a house here and there on both sides, and fields behind: the edge of a town. */
export const ribbon = (o: { lane: number; deep: number; gap: readonly [number, number]; back?: number; full?: number }): Streets => ({
  name: 'ribbon',
  lay(t, q) {
    const b = t.r.next() < 0.5 ? q : q.turned, [u, v] = b.turned.cut(t.r.span(0.35, 0.65), o.lane, t.r.span(-0.1, 0.1)), x = u.turned.turned.turned, y = v.turned.turned.turned;
    const line = new Block(x.d, x.c, y.b, y.a);
    t.road(line.at(0, 0.5), line.at(1, 0.5), o.lane);
    const way = { deep: o.deep, gap: o.gap, back: o.back ?? 2, odds: o.full ?? 0.8, loose: 4 };
    t.line(...x.side(2), way); t.line(...y.side(0), way);
    t.trees(x); t.trees(y);
  },
});
/** Rows that follow the hill, each a step above the other, with stairs between. */
export const slope = (o: { deep: number; lane: number; gap?: number | readonly [number, number]; full?: number; askew?: number }): Streets => ({
  name: 'slope',
  lay(t, q) {
    const m = q.middle, { high } = { high: (x: number, z: number) => t.land.high(x, z) }, gx = high(m[0] + 40, m[1]) - high(m[0] - 40, m[1]), gz = high(m[0], m[1] + 40) - high(m[0], m[1] - 40);
    const ax = q.b[0] - q.a[0], az = q.b[1] - q.a[1], l = Math.hypot(ax, az), up = Math.abs((gx * ax + gz * az) / l), b = up > Math.hypot(gx, gz) * 0.707 ? q.turned : q;
    for (const row of pieces(b, 70, o.deep, o.lane, 3, o.askew ?? 0.5, () => t.r.next())) {
      const out = row.inset(-o.lane / 2, 0, 0, -1.5) ?? row;
      t.road(...out.side(0), o.lane); t.road(...row.side(3), 2.4, '#9c9384', 'paving', 3);
      // The front looks down the hill.
      const [p, r] = [row.side(0), row.side(2)], low = high(...p[0]) + high(...p[1]) < high(...r[0]) + high(...r[1]) ? p : r;
      t.line(...low, { deep: o.deep - 1, gap: o.gap ?? 0, odds: o.full ?? 0.93 });
      t.trees(row);
    }
  },
});
/** A park, a square, a graveyard, a field for games. */
export const green = (o: { colour: string; trees: number; paths?: number; floor?: 'grass' | 'paving' | 'earth' | 'sand' }): Streets => ({
  name: 'green',
  lay(t, q) {
    t.ground(q, o.colour, o.floor ?? 'grass', 1);
    const n = o.paths ?? 2;
    for (let k = 0; k < n; k += 1) { const a = t.r.span(0.1, 0.9), b = t.r.span(0.1, 0.9); if (k % 2) t.road(q.at(a, 0), q.at(b, 1), 3.5, '#b9ab8c', 'earth', 2); else t.road(q.at(0, a), q.at(1, b), 3.5, '#b9ab8c', 'earth', 2); }
    for (let k = 0; k < 4; k += 1) t.along(...q.side(k), 11, 4);
    t.trees(q, o.trees);
  },
});
