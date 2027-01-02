// Blocks built round their edge, wall to wall, with a court inside. In the court stand back houses, or trees.
import { pieces } from '../block';
import type { Part } from '../kind';
import type { Streets } from '../place';

export interface Ring {
  side: number; lane: number; askew?: number;
  /** How deep the houses go, at most; metres between them, and from the street. */
  deep: number; gap?: number | readonly [number, number]; back?: number; full?: number;
  /** What stands in the court, and how much of it is built. */
  inside?: readonly Part[]; filled?: number;
  court?: string; green?: boolean;
  /** One block in so many is a square with trees. */
  square?: number;
}
export const ring = (o: Ring): Streets => ({
  name: 'ring',
  lay(t, q) {
    for (const b of pieces(q, o.side, o.side, o.lane, o.lane, o.askew ?? 0, () => t.r.next())) {
      const out = b.inset(-o.lane / 2) ?? b;
      t.road(...out.side(0), o.lane); t.road(...out.side(3), o.lane);
      if (o.square && t.r.next() < 1 / o.square) { t.ground(b, '#7f8b57', 'grass', 1); for (let k = 0; k < 4; k += 1) t.along(...b.side(k), 9, 3); t.trees(b, 30); continue; }
      t.ground(b, o.court ?? t.quarter.ground, o.green ? 'grass' : 'earth', 1);
      const way = { deep: Math.min(o.deep, b.deep / 2 - 1), gap: o.gap ?? 0, back: o.back ?? 0, odds: o.full ?? 0.98 }, d = way.deep + way.back;
      t.line(...b.side(0), way); t.line(...b.side(2), way);
      const mid = b.inset(d, 0, d, 0);
      if (mid && mid.deep > 8) { const w = { ...way, deep: Math.min(way.deep, b.wide / 2 - 1) }; t.line(...mid.side(1), w); t.line(...mid.side(3), w); }
      const yard = b.inset(o.deep + way.back + 3);
      if (!yard || Math.min(yard.wide, yard.deep) < 7) continue;
      if (o.inside && t.r.next() < (o.filled ?? 0.5)) { const from = t.of(o.inside); for (const y of pieces(yard, 17, 15, 4, 4, 0.2, () => t.r.next())) if (t.r.next() < 0.7) t.one(y, t.r.next() < 0.5 ? 0 : 2, from); } else t.trees(yard, Math.max(t.quarter.green ?? 0, 45));
    }
  },
});
