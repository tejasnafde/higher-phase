// What a player holds in the hand: a building that looks for cells, or a line that looks for its two ends. This file knows
// where the thing is, whether the engine will take it and why not, and what it would take and give; it draws nothing. Pure.
import { WAYS as RULES } from '../../engine/data';
import type { CampaignState, PlotView, QuarterView } from '../../engine/index';
import { cannotStand, FIELD } from '../../engine/ground';
import type { Part } from '../../engine/index';
import { metresBetween } from '../../engine/journey';
import { sizeOf } from '../../engine/sites';
import { CELL_METRES } from '../../ground/real';
import { cellUnder, cornerOf, middleOf, type Flat } from './frame';

/** What the engine would say of each cell under a building. */
export const FREE = 1, FARM = 2, NOT = 3;
export type LineKind = 'road' | 'bus' | 'rail';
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
  /** The quarter it would belong to; null where it would begin one of its own. */
  quarter: number | null;
  /** Minutes one way from each quarter. */
  rings: readonly { quarter: number; minutes: number }[];
}
export interface Drawn { way: LineKind; many: number; from: number | null; to: number | null; /** Where the free end is, in cells. */ east: number; north: number; why: string | null; metres: number }

/** The same quarter the engine will choose: the nearest by the longer of the two ways. Null when all are too far off. */
export function quarterFor(quarters: readonly QuarterView[], east: number, north: number): number | null {
  const far = (q: QuarterView): number => Math.max(Math.abs(q.east - east), Math.abs(q.north - north));
  const best = quarters.reduce((a, b) => (far(b) < far(a) ? b : a));
  return far(best) > RULES.apart ? null : best.q;
}
const takenBy = (plots: readonly PlotView[]) => (x: number, y: number): boolean => plots.some((p) => x >= p.east && x < p.east + p.wide && y >= p.north && y < p.north + p.deep);
/** Quarters and local lines a place can have: Q and L of the engine's layout. */
const QUARTERS = 16, LINES = 24;

/** A building with its south-west corner on a cell, as the engine would judge it. Nothing in `src/engine/read.ts` says this yet. */
export function ghostAt(state: CampaignState, at: string, kind: number, lines: number, east: number, north: number): Ghost {
  const ground = state.ground(at), plots = state.plots(at), quarters = state.quarters(at), [wide, deep] = sizeOf(kind, lines), taken = takenBy(plots), cells = new Uint8Array(wide * deep), quarter = quarterFor(quarters, east, north);
  let farm = 0;
  for (let y = 0; y < deep; y += 1) for (let x = 0; x < wide; x += 1) {
    const no = cannotStand(ground, east + x, north + y, 1, 1, taken), field = no === null && ground.land[(north + y) * ground.wide + east + x] === FIELD;
    cells[(deep - 1 - y) * wide + x] = no !== null ? NOT : field ? FARM : FREE;
    if (field) farm += 1;
  }
  const why = cannotStand(ground, east, north, wide, deep, taken) ?? (quarter === null && quarters.length >= QUARTERS ? 'this place has as many quarters as it can have' : null);
  return { kind, lines, east, north, wide, deep, why, cells, hectares: (farm * RULES.hectares) / 100, quarter, rings: state.rings(at, east, north) };
}
export function lineTo(state: CampaignState, at: string, way: LineKind, many: number, from: number | null, east: number, north: number): Drawn {
  const quarters = state.quarters(at), near = quarters.reduce((a, b) => (Math.hypot(b.east - east, b.north - north) < Math.hypot(a.east - east, a.north - north) ? b : a)), close = Math.hypot(near.east - east, near.north - north) <= 14;
  if (from === null) return { way, many, from: close ? near.q : null, to: null, east, north, why: close ? null : 'begin at a quarter', metres: 0 };
  const a = quarters.find((q) => q.q === from)!, to = close && near.q !== from ? near.q : null, b = to === null ? { east, north } : near;
  const held = state.lines(at), same = held.some((l) => l.kind === 41 + ['road', 'bus', 'rail'].indexOf(way) && ((l.from === from && l.to === to) || (l.from === to && l.to === from)));
  const full = held.length + state.sites(at).filter((s) => s.kind >= 41 && s.kind <= 43).length >= LINES && !same;
  return { way, many, from, to, east, north, why: to === null ? 'end at another quarter' : full ? 'this place has as many lines as it can have' : null, metres: metresBetween(a.east, a.north, b.east, b.north) };
}

/** What is in the hand, and where it is. The pointer puts it somewhere; keys and sticks move it by cells. */
export class Hand {
  thing: { kind: number; lines: number } | { way: LineKind; many: number } | null = null;
  ghost: Ghost | null = null;
  drawn: Drawn | null = null;
  private cell: [east: number, north: number] = [0, 0];
  private from: number | null = null;
  constructor(readonly state: () => CampaignState, readonly at: string, private readonly rows: number) {}
  hold(thing: Hand['thing']): void { this.thing = thing; this.from = null; this.look(); }
  drop(): void { this.thing = null; this.ghost = null; this.drawn = null; this.from = null; }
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
    this.drawn = thing && 'way' in thing ? lineTo(state, at, thing.way, thing.many, this.from, cell[0], cell[1]) : null;
  }
  /** The middle of what is held, in metres of the place. */
  get middle(): Flat { const g = this.ghost; if (!g) return middleOf(this.rows, ...this.cell); const c = cornerOf(this.rows, g.east, g.north, g.deep); return { x: c.x + (g.wide * CELL_METRES) / 2, z: c.z + (g.deep * CELL_METRES) / 2 }; }
  /** Puts it down. The first press on a line only says where it begins. What comes back is for the engine; null says it stays in the hand. */
  put(): Part | null {
    const { ghost: g, drawn: d, at } = this;
    if (g) return g.why === null ? { type: 'build', at, kind: g.kind, lines: g.lines, cell: [g.east, g.north] } : null;
    if (!d || d.why !== null) return null;
    if (this.from === null) { this.from = d.from; this.look(); return null; }
    const part: Part = { type: 'way', at, way: d.way, from: d.from!, to: d.to!, many: d.many };
    this.from = null;
    this.look();
    return part;
  }
}

/** Points of the sheet that shows how long the way to a spot is, each way. */
export const REACH = 96;
/** The minutes that one point of colour stands for in that sheet; 127 of them are as far as it goes. */
export const MINUTE = 2;
/**
 * Minutes to the spot from anywhere in the place. In a quarter it is what the engine says. Between quarters it is the quicker
 * of two: along a road to the nearest quarters and on from there, or straight to the spot. The engine counts only quarters, so
 * the line between two of them is a picture and not a rule.
 */
export function reachOf(spot: Flat, rings: Ghost['rings'], quarters: readonly { q: number; at: Flat }[], wide: number, deep: number, out: Uint8Array): void {
  const a = ((RULES.road as readonly number[])[0]! / 60_000) * (RULES.detour / 1000), known = quarters.flatMap(({ q, at }) => { const r = rings.find((x) => x.quarter === q); return r ? [{ ...at, minutes: r.minutes }] : []; });
  for (let j = 0; j < REACH; j += 1) for (let i = 0; i < REACH; i += 1) {
    const x = ((i + 0.5) / REACH) * wide, z = ((j + 0.5) / REACH) * deep;
    let best = Math.hypot(x - spot.x, z - spot.z) * a * 2.5;
    for (const k of known) best = Math.min(best, k.minutes + Math.hypot(x - k.x, z - k.z) * a);
    out[j * REACH + i] = Math.min(255, Math.round(best * MINUTE));
  }
}
