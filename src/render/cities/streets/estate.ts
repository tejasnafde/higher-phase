// Houses that stand free in the green, in rows or turned to each other: estates of every decade, and towers.
import { pieces } from '../block';
import type { Part } from '../kind';
import type { Streets } from '../place';

export interface Estate {
  /** Metres of ground for each house, along and deep, and of the ways between. */
  long: number; deep: number; way: number;
  /** Share that stands across the others, so that courts come about. */
  across?: number;
  /** One lot in so many holds a school, a shop or a boiler house. */
  common?: readonly Part[]; every?: number;
  lawn?: string; lawnFloor?: 'grass' | 'earth' | 'paving' | 'sand';
  askew?: number;
}
export const estate = (o: Estate): Streets => ({
  name: 'estate',
  lay(t, q) {
    const from = o.common && t.of(o.common);
    pieces(q, o.long, o.deep, o.way, o.way, o.askew ?? 0, () => t.r.next()).forEach((b, k) => {
      const out = b.inset(-o.way / 2) ?? b;
      t.ground(b, o.lawn ?? '#7f8b57', o.lawnFloor ?? 'grass', 1);
      t.road(...out.side(0), Math.min(6, o.way)); if (k % 2 === 0) t.road(...out.side(3), Math.min(4, o.way));
      if (from && (k + Math.floor(t.r.next() * 2)) % (o.every ?? 7) === 3) t.one(b, 2, from);
      else if (t.r.next() < (o.across ?? 0)) t.one(b, 1); else t.one(b, 2);
      // Trees keep to the edge, where no house throws them out.
      const n = Math.round(((t.quarter.green ?? 30) * b.wide * b.deep) / 10_000);
      for (let i = 0; i < n; i += 1) { const u = t.r.next(), v = t.r.next() < 0.5 ? t.r.span(0.03, 0.17) : t.r.span(0.83, 0.97); t.tree(...b.at(u, v)); }
      t.along(...b.side(2), t.quarter.each ?? 40, 1, 'things');
    });
  },
});
