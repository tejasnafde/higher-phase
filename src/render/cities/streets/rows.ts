// Lanes with houses on both sides, back to back. It is a grid when `askew` is 0 and an old village or medina near 1.
import { pieces } from '../block';
import type { Streets } from '../place';

export interface Rows {
  /** Metres along a block and through it from lane to lane, and the lanes: those between rows, and those across. */
  long: number; deep: number; lane: number; across: number;
  askew?: number;
  /** Metres between two houses, and from the lane to the front. */
  gap?: number | readonly [number, number]; back?: number; loose?: number;
  /** Share of lots that are built. */
  full?: number;
  /** The lane is water. */
  canal?: boolean;
  /** One block in so many is a green. */
  park?: number;
}
export const rows = (o: Rows): Streets => ({
  name: o.canal ? 'water rows' : 'rows',
  lay(t, q) {
    const all = pieces(q, o.long, o.deep, o.lane, o.across, o.askew ?? 0, () => t.r.next());
    const least = Math.min(...t.choices.map((c) => c.model.d));
    for (const b of all) {
      const [n, s] = [b.side(0), b.side(2)], out = b.inset(-o.lane / 2) ?? b;
      if (o.canal) { const w = b.inset(-o.lane / 2, 0, 0, 0); if (w) t.road(...w.side(0), o.lane - 3, '#4b6f6c', 'water', 3); } else { t.road(...out.side(0), o.lane); t.road(...out.side(3), o.across); }
      if (o.park && t.r.next() < 1 / o.park) { t.ground(b, '#7d8a52', 'grass', 1); t.trees(b, 70); continue; }
      const half = b.deep / 2, back = o.back ?? 0, way = { back, gap: o.gap ?? 0, odds: o.full ?? 0.96, loose: o.loose ?? 0 };
      if (b.deep / 2 < least * 0.95) { t.line(...(t.r.next() < 0.5 ? n : s), { ...way, deep: b.deep - back - 0.4 }); } else { t.line(...n, { ...way, deep: half - back - 0.3 }); t.line(...s, { ...way, deep: half - back - 0.3 }); }
      t.trees(b);
      t.along(...n, t.quarter.each ?? 34, 0.3, 'things');
    }
  },
});
