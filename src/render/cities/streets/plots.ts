// A house in its own plot, with a wall, a fence or a hedge round it, and room for a second one and for trees.
import { pieces } from '../block';
import type { Part } from '../kind';
import type { Streets } from '../place';

export interface Plots {
  wide: number; deep: number; lane: number; askew?: number; full?: number;
  fence?: Part;
  /** What stands behind or beside the house, and in how many plots. */
  second?: readonly Part[]; both?: number;
  yard?: string; yardFloor?: 'grass' | 'earth' | 'paving';
  /** Trees in a plot. */
  trees?: number;
}
export const plots = (o: Plots): Streets => ({
  name: 'plots',
  lay(t, q) {
    const second = o.second && t.of(o.second);
    for (const b of pieces(q, o.wide * 5, o.deep * 2, o.lane, o.lane, o.askew ?? 0, () => t.r.next())) {
      const out = b.inset(-o.lane / 2) ?? b;
      t.road(...out.side(0), o.lane); t.road(...out.side(3), o.lane);
      for (const [n, p] of pieces(b, o.wide, o.deep, 0.1, 0.1, (o.askew ?? 0) * 0.5, () => t.r.next()).entries()) {
        if (t.r.next() > (o.full ?? 0.95) || !t.reaches(...p.middle)) continue;
        const gate = n < 5 ? 0 : 2, yard = p.inset(0.4) ?? p;
        if (o.yard) t.ground(yard, o.yard, o.yardFloor ?? 'earth', 1);
        if (o.fence) t.fence(yard, o.fence, gate);
        // Told from its gate: the house in front or behind, what else there is on the other half.
        const g = gate === 0 ? yard : yard.turned.turned, room = g.inset(1.6), two = second && t.r.next() < (o.both ?? 0.5);
        if (!room) continue;
        if (two && room.deep > 13) { const [x, y] = room.turned.cut(t.r.span(0.44, 0.58), 1, 0), [front, back] = [x.turned.turned.turned, y.turned.turned.turned]; t.one(front, 0); t.one(back, 0, second); } else if (two && room.wide > 13) { const [x, y] = room.cut(t.r.span(0.42, 0.58), 1, 0); t.one(x, 0); t.one(y, 0, second); } else t.one(room, 0);
        const k = (o.trees ?? 0) + t.r.next();
        for (let i = 1; i <= k; i += 1) t.tree(...yard.at(t.r.of([0.08, 0.92]), t.r.span(0.06, 0.94)), 0.8);
      }
      t.along(...b.side(0), t.quarter.each ?? 34, -0.5, 'things');
    }
  },
});
