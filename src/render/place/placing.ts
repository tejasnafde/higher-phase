// What a player holds in the hand: a building that looks for cells, or a line that looks for its two ends. This file knows
// where the thing is, whether the engine will take it and why not, and what it would take and give; it draws nothing. Pure.
import { WAYS as RULES } from '../../engine/data';
import type { CampaignState, QuarterView, WayView } from '../../engine/index';
import type { Part } from '../../engine/index';
import { metresOfLine } from '../../engine/journey';
import { sizeOf } from '../../engine/sites';
import { CELL_METRES } from '../../ground/real';
import { cellUnder, cornerOf, middleOf, type Flat } from './frame';

/** What the engine would say of each cell under a building. */
export const FREE = 1, FARM = 2, NOT = 3;
/** The kinds of line one can draw: their number in the engine, and how many quarters one stroke may join. The engine takes two; a line with more stops is one number here. */
export const LINE_KINDS = { road: { kind: 41, stops: 2 }, bus: { kind: 42, stops: 2 }, rail: { kind: 43, stops: 2 } } as const satisfies Record<string, { kind: number; stops: number }>;
export type LineKind = keyof typeof LINE_KINDS;
export interface Ghost {
  kind: number;
  lines: number;
  east: number;
  north: number;
  wide: number;
  deep: number;
  /** Null when it may stand. */
  why: string | null;
  /** FREE, FARM or NOT for each cell, row by row from the north-west. */
  cells: Uint8Array;
  /** Hectares of field it would take. */
  hectares: number;
  /** The quarter it would belong to; null where it would begin one of its own, or may not stand. */
  quarter: number | null;
  /** The way from each quarter. */
  ways: readonly WayView[];
}
export interface Drawn { way: LineKind; many: number; /** The quarters it has been led through so far. */ stops: readonly number[]; /** The one it would go to next, or begin at. */ to: number | null; /** Where the free end is, in cells. */ east: number; north: number; why: string | null; metres: number }

/** A building with its south-west corner on a cell, as the engine judges it. */
export function ghostAt(state: CampaignState, at: string, kind: number, lines: number, east: number, north: number): Ghost {
  const { why, quarter, wide, deep, cells } = state.trial(at, { kind, lines, cell: [east, north] }), out = new Uint8Array(wide * deep);
  // The engine counts its rows from the south and the picture from the north.
  cells.forEach((c, i) => { out[(deep - 1 - Math.floor(i / wide)) * wide + (i % wide)] = c.why !== null ? NOT : c.field ? FARM : FREE; });
  return { kind, lines, east, north, wide, deep, why, cells: out, hectares: (cells.filter((c) => c.field).length * RULES.hectares) / 100, quarter, ways: state.ways(at, east, north) };
}
export function lineTo(state: CampaignState, at: string, way: LineKind, many: number, stops: readonly number[], east: number, north: number): Drawn {
  const quarters = state.quarters(at), near = quarters.reduce((a, b) => (Math.hypot(b.east - east, b.north - north) < Math.hypot(a.east - east, a.north - north) ? b : a)), close = Math.hypot(near.east - east, near.north - north) <= 14, last = stops.at(-1);
  const of = (q: number): QuarterView => quarters.find((x) => x.q === q)!, kind = LINE_KINDS[way].kind;
  let metres = 0;
  for (let i = 1; i < stops.length; i += 1) metres += metresOfLine(kind, of(stops[i - 1]!).east, of(stops[i - 1]!).north, of(stops[i]!).east, of(stops[i]!).north);
  if (last === undefined) return { way, many, stops, to: close ? near.q : null, east, north, why: close ? null : 'begin at a quarter', metres };
  const to = close && near.q !== last ? near.q : null, end = to === null ? { east, north } : near;
  const why = to === null ? 'end at another quarter' : state.trial(at, { kind, lines: many, quarter: last, other: to }).why;
  return { way, many, stops, to, east, north, why, metres: metres + metresOfLine(kind, of(last).east, of(last).north, end.east, end.north) };
}

/** What is in the hand, and where it is. The pointer puts it somewhere; keys and sticks move it by cells. */
export class Hand {
  thing: { kind: number; lines: number } | { way: LineKind; many: number } | null = null;
  ghost: Ghost | null = null;
  drawn: Drawn | null = null;
  private cell: [east: number, north: number] = [0, 0];
  private stops: number[] = [];
  constructor(readonly state: () => CampaignState, readonly at: string, private readonly rows: number) {}
  hold(thing: Hand['thing']): void { this.thing = thing; this.stops = []; this.look(); }
  drop(): void { this.thing = null; this.ghost = null; this.drawn = null; this.stops = []; }
  /** Puts it under a point of the place, in metres from its north-west corner. Says whether it came to another cell. */
  point(p: Flat): boolean {
    if (!this.thing) return false;
    const [w, d] = 'kind' in this.thing ? sizeOf(this.thing.kind, this.thing.lines) : [1, 1], [east, north] = cellUnder(this.rows, p, w, d);
    if (east === this.cell[0] && north === this.cell[1] && (this.ghost || this.drawn)) return false;
    this.cell = [east, north];
    this.look();
    return true;
  }
  nudge(east: number, north: number): void { this.cell = [this.cell[0] + east, this.cell[1] + north]; this.look(); }
  /** Looks again: after another cell, and after every turn of the engine. */
  look(): void {
    const { thing, at, cell } = this, state = this.state();
    this.ghost = thing && 'kind' in thing ? ghostAt(state, at, thing.kind, thing.lines, cell[0], cell[1]) : null;
    this.drawn = thing && 'way' in thing ? lineTo(state, at, thing.way, thing.many, this.stops, cell[0], cell[1]) : null;
  }
  /** The middle of what is held, in metres of the place. */
  get middle(): Flat { const g = this.ghost; if (!g) return middleOf(this.rows, ...this.cell); const c = cornerOf(this.rows, g.east, g.north, g.deep); return { x: c.x + (g.wide * CELL_METRES) / 2, z: c.z + (g.deep * CELL_METRES) / 2 }; }
  /** Puts it down. The first press on a line only says where it begins. What comes back is for the engine; null says it stays in the hand. */
  put(): Part | null {
    const { ghost: g, drawn: d, at } = this;
    if (g) return g.why === null ? { type: 'build', at, kind: g.kind, lines: g.lines, cell: [g.east, g.north] } : null;
    if (!d || d.why !== null) return null;
    this.stops = [...this.stops, d.to!];
    if (this.stops.length < LINE_KINDS[d.way].stops) { this.look(); return null; }
    const part: Part = { type: 'way', at, way: d.way, from: this.stops[0]!, to: this.stops.at(-1)!, many: d.many };
    this.stops = [];
    this.look();
    return part;
  }
}
