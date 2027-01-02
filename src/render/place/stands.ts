// Where the works, services and homes of a place stand on the map. What a player or a council built has its cells from the
// engine. What stood at the opening has only a quarter and a number of lines: it gets a place here, always the same one,
// on ground that suits it, and as many buildings as tell much from little. Pure.
import type { PlotView, QuarterView, SiteView, WorksView } from '../../engine/index';
import { CELL_METRES } from '../../ground/real';
import { hash2 } from '../chance';
import { cornerOf, middleOf, type Flat } from './frame';
import { cellsOf, HOME_KIND } from './stock';

export interface Item {
  /** Says which it is from one look to the next. */
  key: string;
  kind: number;
  quarter: number;
  x: number;
  z: number;
  /** Degrees clockwise. */
  turn: number;
  /** Share of its full size. */
  size: number;
  /** Metres of its longer side as it stands. */
  long: number;
  /** From nought to one while it is being built; one when it stands. */
  stage: number;
  /** It stands and does not run. */
  idle: boolean;
  /** A site that waits for something. */
  held: boolean;
  /** Metres from the eye up to which it is drawn: beyond, one that matters more would lie on it. */
  until: number;
}
/** What the layout asks of the ground. */
export interface Land { wide: number; deep: number; rows: number; share(kind: number, x: number, z: number): number; shore(x: number, z: number): number; inside(x: number, z: number): boolean; steep(x: number, z: number): boolean }

const PORTS = 25, FARMING = 0, STORES = 1, SHEDS = new Set([0, 1, 6, 7, 8, 9, 15, 16, 17, 18, 19, 20, 24]);
/** What one looks for first. The rest follow by their number. */
const FIRST = [7, 25, 15, 19, 1, 4, 5, 2, 24, 6, 34, 23, 20, 3];
const rankOf = (kind: number): number => { const k = FIRST.indexOf(kind); return k < 0 ? FIRST.length + kind : k; };
/** A site on the map for so many metres of distance. It is the size below which a mark says nothing. */
export const MARK = 0.0125;
/** How often its size a thing may be drawn at most. */
export const LARGEST = 16;
/** How many buildings stand for so many lines: one for a few, never more than three. */
export const manyFor = (lines: number): number => (lines < 8 ? 1 : lines < 40 ? 2 : 3);

/** Does a works of this kind stand idle? None of it ran in the last round that closed, or it is stopped. */
export const isIdle = (w: WorksView | undefined): boolean => w !== undefined && (w.run === 1 || w.lines === 0 || (w.wanted > 0 && w.ran * 4 < w.wanted));

export class Layout {
  /** Spots already given, so that a works does not move when another is built. */
  private readonly spots = new Map<string, { kind: number; x: number; z: number; turn: number; size: number }>();
  constructor(private readonly land: Land, private readonly seed: number) {}

  items(quarters: readonly QuarterView[], works: readonly WorksView[], plots: readonly PlotView[], sites: readonly SiteView[]): Item[] {
    const out: Item[] = [], by = new Map(works.map((w) => [w.kind, w])), { rows } = this.land;
    for (const p of plots) {
      if (p.kind > HOME_KIND) continue;
      const corner = cornerOf(rows, p.east, p.north, p.deep), [w, d] = cellsOf(p.kind), site = p.standing ? undefined : sites.find((s) => s.kind === p.kind && s.quarter === p.quarter);
      // Several lines stand side by side, each on cells of its own.
      for (let j = 0, n = 0; j + d <= p.deep; j += d) for (let i = 0; i + w <= p.wide; i += w, n += 1) {
        if (site && n >= site.lines) continue;
        out.push({ key: `plot ${p.kind} ${p.east + i} ${p.north + j}`, kind: p.kind, quarter: p.quarter, x: corner.x + (i + w / 2) * CELL_METRES, z: corner.z + (j + d / 2) * CELL_METRES, turn: 0, size: 1, long: Math.max(w, d) * CELL_METRES, stage: p.standing ? 1 : Math.min(0.96, (site?.stage ?? 0) / 100), idle: p.standing && isIdle(by.get(p.kind)), held: site?.missing != null, until: Infinity });
      }
    }
    const built = [...out];
    // What was built since has cells of its own; only the rest stood here before.
    for (const q of quarters) {
      const wants = q.works.map(({ kind, lines }) => ({ kind, lines: lines - plots.filter((p) => p.standing && p.kind === kind && p.quarter === q.q).length })).filter((w) => w.lines > 0).sort((a, b) => rankOf(a.kind) - rankOf(b.kind));
      for (const { kind, lines } of wants) for (let n = 0; n < manyFor(lines); n += 1) {
        const key = `old ${q.q} ${kind} ${n}`, was = this.spots.get(key), spot = was && !covered(was, kind, built) ? was : this.find(kind, n, middleOf(rows, q.east, q.north), [...out, ...[...this.spots].filter(([k]) => k !== key).map(([, s]) => ({ x: s.x, z: s.z, long: Math.max(...cellsOf(s.kind)) * CELL_METRES * s.size }))]);
        if (!spot) continue;
        this.spots.set(key, { ...spot, kind });
        out.push({ key, quarter: q.q, ...spot, kind, long: Math.max(...cellsOf(kind)) * CELL_METRES * spot.size, stage: 1, idle: isIdle(by.get(kind)), held: false, until: Infinity });
      }
    }
    return spaced(out);
  }
  /** A spot near the middle of a quarter: ground that suits it, clear of the shore, of steep land and of what stands. */
  private find(kind: number, n: number, mid: Flat, others: readonly Pick<Item, 'x' | 'z' | 'long'>[]): { x: number; z: number; turn: number; size: number } | null {
    const { land, seed } = this, [w, d] = cellsOf(kind), most = Math.max(w, d), size = most > 2 ? Math.max(0.42, 1.7 / most) : 0.92, half = (most * CELL_METRES * size) / 2;
    let best = Infinity, out: { x: number; z: number; turn: number; size: number } | null = null;
    for (let j = -22; j <= 22; j += 1) for (let i = -22; i <= 22; i += 1) {
      const x = mid.x + i * CELL_METRES + (hash2(i, j, seed) - 0.5) * 110, z = mid.z + j * CELL_METRES + (hash2(i, j, seed + 1) - 0.5) * 110, far = Math.hypot(i, j);
      if (far > 22 || !land.inside(x, z) || land.steep(x, z) || land.share(3, x, z) > 0.3 || land.share(1, x, z) > 0.5) continue;
      const shore = land.shore(x, z);
      let turn = 0;
      if (kind === PORTS) {
        if (shore > -40 || shore < -430) continue;
        // Its quay lies to the south of it: turned towards the water.
        const dx = land.shore(x + 200, z) - land.shore(x - 200, z), dz = land.shore(x, z + 200) - land.shore(x, z - 200);
        turn = (Math.atan2(-dx, dz) * 180) / Math.PI;
        if (Math.hypot(dx, dz) < 300) continue;
      } else if (shore > -half - 60) continue;
      if (others.some((o) => Math.hypot(o.x - x, o.z - z) < half + o.long / 2 + 30)) continue;
      const town = land.share(0, x, z), suits = kind === FARMING || kind === STORES ? town * 5 : SHEDS.has(kind) ? Math.abs(town - 0.5) * 3 : (1 - town) * 9;
      const score = Math.abs(far - (1.5 + n * 5 + hash2(kind, n, seed) * 4)) + suits + hash2(i * 31 + kind, j, seed + 2) * 3;
      if (score < best) { best = score; out = { x, z, turn, size }; }
    }
    return out;
  }
}
/** Whether something has since been built where this stood. The engine gives the cells and does not know of it, so this one makes room. */
const covered = (at: { x: number; z: number; size: number }, kind: number, built: readonly Item[]): boolean => {
  const half = (Math.max(...cellsOf(kind)) * CELL_METRES * at.size) / 2;
  return built.some((b) => { const [w, d] = cellsOf(b.kind); return Math.abs(b.x - at.x) < half + (w * CELL_METRES) / 2 && Math.abs(b.z - at.z) < half + (d * CELL_METRES) / 2; });
};
/** From how far off each is still drawn. The eye goes up, marks keep their size, and one after another gives way. */
export function spaced(items: Item[]): Item[] {
  const order = [...items].sort((a, b) => (a.stage < 1 ? 0 : 1) - (b.stage < 1 ? 0 : 1) || rankOf(a.kind) - rankOf(b.kind) || (a.key < b.key ? -1 : 1));
  order.forEach((a, i) => {
    let near = Infinity;
    for (let k = 0; k < i; k += 1) { const b = order[k]!; near = Math.min(near, Math.max(Math.hypot(a.x - b.x, a.z - b.z), 1)); }
    // While both have their own size on the ground nothing gives way.
    a.until = a.stage < 1 ? Infinity : Math.max((Math.max(a.long, 300) / MARK) * 0.8, near / MARK);
  });
  return items;
}
