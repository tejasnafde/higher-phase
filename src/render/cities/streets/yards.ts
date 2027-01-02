// The estate as it was planned: houses round a yard, with the school, the trees and the washing inside. No two yards are laid alike:
// one is closed on three sides, one is a comb, one has its rows set back from each other, one is a cluster of points in the green.
import { Block } from '../block';
import type { Part } from '../kind';
import type { Streets } from '../place';
import type { Tiler } from '../town';

type Plan = 'round' | 'comb' | 'rows' | 'free';
export interface Yards {
  /** How often each plan comes, as shares. */
  plans: Partial<Record<Plan, number>>;
  /** Metres from house to house in a row, and between two rows; each row takes its own. */
  gap: readonly [number, number]; apart: readonly [number, number];
  /** How deep a house and its strip go. */
  deep: number;
  /** One yard takes the whole piece, or the piece is cut in so many, unevenly. */
  cut?: readonly [number, number];
  /** What stands in the yard: a school, a boiler house, sheds; and how often. */
  common?: readonly Part[]; full?: number;
  /** Small things of the yard: garages, washing, a summer house. */
  small?: readonly Part[];
  /** Tall houses that face the big roads only, as a screen before the rest. */
  screen?: readonly Part[];
  lawn?: string; way?: number; wayColour?: string;
  /** A wall with a gate round each yard. */
  wall?: Part;
}
export const yards = (o: Yards): Streets => ({
  name: 'yards',
  lay(t, q) {
    const { r } = t, way = o.way ?? 5, parts: Block[] = [], n = Math.round(r.span(...(o.cut ?? [1, 2]))), all = Object.entries(o.plans) as [Plan, number][];
    const split = (b: Block, k: number): void => { if (k <= 1) { parts.push(b); return; } const long = b.wide > b.deep ? b : b.turned; for (const x of long.cut(r.span(0.38, 0.62), way + 4, r.span(-0.04, 0.04))) split(x, k - 1); };
    split(q, n);
    for (const b of parts) {
      t.ground(b, o.lawn ?? '#7f8b57', 'grass', 1);
      let plan: Plan = 'round', u = r.next() * all.reduce((s, x) => s + x[1], 0);
      for (const [name, share] of all) { u -= share; if (u <= 0) { plan = name; break; } }
      if (o.wall) { const inner = b.inset(1); if (inner) t.fence(inner, o.wall, Math.floor(r.next() * 4)); }
      const in_ = b.inset(r.span(5, 12), r.span(5, 12), r.span(5, 12), r.span(5, 12));
      if (!in_) continue;
      layYard(t, in_, plan, o, way);
    }
  },
});
function layYard(t: Tiler, b: Block, plan: Plan, o: Yards, way: number): void {
  const { r } = t, screen = o.screen && t.of(o.screen), colour = o.wayColour ?? '#8b867c', row = { deep: o.deep, gap: o.gap, odds: o.full ?? 0.96, loose: 3 };
  let middle: Block | null = b;
  if (screen) { t.line(...b.side(0), { ...row, from: screen, deep: 24 }); if (r.next() < 0.7) t.line(...b.side(3), { ...row, from: screen, deep: 24 }); middle = b.inset(32, 4, 4, 32); if (!middle) return; }
  if (plan === 'round') {
    const open = Math.floor(r.next() * 4);
    // Long sides first; the short ones stand between them with a gap to drive through.
    if (open !== 0 || screen) t.line(...middle.side(0), row); if (open !== 2) t.line(...middle.side(2), row);
    const mid = middle.inset(o.deep + 12, 0, o.deep + 12, 0);
    if (mid && mid.deep > 26) { if (open !== 1) t.line(...mid.side(1), row); if (open !== 3) t.line(...mid.side(3), row); }
    const yard = middle.inset(o.deep + 5), core = middle.inset(o.deep + 16);
    if (yard) for (let k = 0; k < 4; k += 1) t.road(...yard.side(k), way, colour, 'asphalt', 2);
    if (core) heart(t, core, o);
  } else if (plan === 'comb' || plan === 'rows') {
    const along = plan === 'rows' ? middle : middle.turned;
    let v = o.deep / 2 + 2;
    for (let k = 0; v < along.deep - o.deep / 2 && k < 20; k += 1) {
      const a = along.at(0, v / along.deep), c = along.at(1, v / along.deep), back = plan === 'comb' ? r.span(0, 0.22) : r.next() < 0.3 ? r.span(0, 0.3) : 0, flip = r.next() < 0.5, p = flip ? along.at(back, v / along.deep) : a, e = flip ? c : along.at(1 - back, v / along.deep);
      t.line(p, e, { ...row, back: -o.deep / 2 });
      const w = (v + o.deep * 0.5 + 4) / along.deep; if (w < 1) t.road(along.at(0, w), along.at(1, w), way, colour, 'asphalt', 2);
      const next = o.deep + r.span(...o.apart), strip = new Block(along.at(0, Math.min(1, (v + o.deep * 0.5 + 8) / along.deep)), along.at(1, Math.min(1, (v + o.deep * 0.5 + 8) / along.deep)), along.at(1, Math.min(1, (v + next - o.deep * 0.5 - 2) / along.deep)), along.at(0, Math.min(1, (v + next - o.deep * 0.5 - 2) / along.deep)));
      if (strip.deep > 5) heart(t, strip, o);
      v += next;
    }
  } else {
    // Points and slabs as the ground lets them, never nearer to each other than the sun wants.
    const set: [number, number][] = [], want = (middle.wide * middle.deep) / ((o.apart[0] + o.apart[1]) / 2 + o.deep) ** 2;
    for (let k = 0; k < 60 && set.length < want; k += 1) { const s = r.next(), v = r.next(), [x, z] = middle.at(s, v); if (set.some(([X, Z]) => Math.hypot(X - x, Z - z) < o.apart[0] + o.deep)) continue; set.push([x, z]); const c = t.pick(1e3, 1e3); if (c) { const [p, e] = middle.side(r.next() < 0.7 ? 2 : 1); t.put(c, x, z, Math.atan2(-(e[1] - p[1]), -(e[0] - p[0]))); } }
    for (let k = 0; k < 2; k += 1) t.road(middle.at(r.next(), 0), middle.at(r.next(), 1), way, colour, 'asphalt', 2);
    t.trees(middle);
  }
}
/** What is in the middle of a yard: a school or a boiler house, small things, and trees in clumps rather than in ranks. */
function heart(t: Tiler, b: Block, o: Yards): void {
  const { r } = t;
  if (o.common && Math.min(b.wide, b.deep) > 24 && r.next() < 0.45) t.one(b, 2, t.of(o.common));
  if (o.small) { const from = t.of(o.small), n = Math.round((b.wide * b.deep) / 900); for (let k = 0; k < n; k += 1) { const c = t.pick(1e3, 1e3, from), [x, z] = b.at(r.span(0.05, 0.95), r.span(0.05, 0.95)); if (c) t.put(c, x, z, r.next() < 0.5 ? 0 : Math.PI / 2); } }
  const many = ((t.quarter.green ?? 30) * b.wide * b.deep) / 10_000;
  for (let k = 0; k < many / 3; k += 1) { const u = r.next(), v = r.next(); for (let i = 0; i < 3; i += 1) t.tree(...b.at(Math.min(1, Math.max(0, u + r.span(-6, 6) / b.wide)), Math.min(1, Math.max(0, v + r.span(-6, 6) / b.deep)))); }
}
