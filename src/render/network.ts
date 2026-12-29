// The railway as lines on the land: where every stretch runs, how a train goes
// through a station, and where it stands while it is loaded. The sim says how
// far along a stretch a train is; this says which metre of the land that is.
// The rails are drawn from the same lines, so a train never leaves them.
// Pure; nothing here knows three.js.
import type { ServiceDef } from '../shared/scenario';
import type { GroundId, PathId, RegionId, StretchId } from '../shared/ids';
import type { GroundDef, MapDef, StretchDef, StretchState, TrackSpot, TrainState } from '../shared/works';
import { FIXED_ONE } from '../shared/fixed';
import { madeOf, trackOf } from './grounds/made/known';
import { flatOf, groundRect, type Flat } from './place';

/** From the middle of one track to the middle of the next. */
export const GAP = 5.3;
const HALF = GAP / 2;
/** Metres between two points of a line. */
const STEP = 12;
/** At a station on a single line there are two tracks for so far on both sides of it, so that one train can wait while another passes. */
export const STATION = 780;
/** Metres over which one track draws near another. */
export const EASE = 170;

const smooth = (t: number): number => { const k = Math.min(1, Math.max(0, t)); return k * k * (3 - 2 * k); };

/** A line that can be walked by the metre. */
export class Way {
  readonly s: Float64Array;
  readonly length: number;
  constructor(readonly points: readonly Flat[]) {
    this.s = new Float64Array(points.length);
    for (let i = 1; i < points.length; i += 1) {
      const [a, b] = [points[i - 1] as Flat, points[i] as Flat];
      this.s[i] = (this.s[i - 1] as number) + Math.hypot(b.x - a.x, b.z - a.z);
    }
    this.length = this.s[points.length - 1] ?? 0;
  }
  private seg(s: number): number {
    let lo = 0;
    let hi = this.s.length - 2;
    while (lo < hi) { const m = (lo + hi + 1) >> 1; if ((this.s[m] as number) <= s) lo = m; else hi = m - 1; }
    return lo;
  }
  /** The point `s` metres along, written into `out` so that nothing is made while trains run. Past an end it goes straight on. */
  at(s: number, out: Flat): Flat {
    const i = this.seg(s);
    const [a, b] = [this.points[i] as Flat, this.points[i + 1] as Flat];
    const l = (this.s[i + 1] as number) - (this.s[i] as number);
    const t = l > 0 ? (s - (this.s[i] as number)) / l : 0;
    out.x = a.x + (b.x - a.x) * t;
    out.z = a.z + (b.z - a.z) * t;
    return out;
  }
}

/** Where a line crosses the edge of a ground, and which way is in. */
interface Gate { at: Flat; inward: Flat }

function gateOf(ground: GroundDef, at: Flat): Gate | null {
  const r = groundRect(ground);
  if (at.z >= r.z0 - 1 && at.z <= r.z1 + 1) {
    if (Math.abs(at.x - r.x0) < 1) return { at, inward: { x: 1, z: 0 } };
    if (Math.abs(at.x - r.x1) < 1) return { at, inward: { x: -1, z: 0 } };
  }
  if (at.x >= r.x0 - 1 && at.x <= r.x1 + 1) {
    if (Math.abs(at.z - r.z0) < 1) return { at, inward: { x: 0, z: 1 } };
    if (Math.abs(at.z - r.z1) < 1) return { at, inward: { x: 0, z: -1 } };
  }
  return null;
}

/** Where trains stand on a ground: the middle of the station as metres from its north-west corner, and its spare tracks as metres south or east of the line. */
interface Yard { x: number; z: number; side: { x: number; z: number }; berths: readonly number[]; single: boolean }
const YARDS: Readonly<Record<string, Yard>> = {
  plain: { x: 1570, z: 950, side: { x: 0, z: 1 }, berths: [0, -GAP, -GAP * 2, -GAP * 3], single: true },
  works: { x: 1500, z: 450, side: { x: 0, z: 1 }, berths: [-HALF - GAP, -HALF - GAP * 2, -HALF - GAP * 3, -HALF - GAP * 4], single: false },
  junction: { x: 1850, z: 1050, side: { x: 0, z: 1 }, berths: [-HALF - GAP, HALF + GAP, -HALF - GAP * 2], single: false },
  harbour: { x: 1950, z: 1000, side: { x: 1, z: 0 }, berths: [-HALF - GAP, -HALF - GAP * 2, -HALF - GAP * 3, -HALF - GAP * 4], single: false },
};
/** Where a train that leaves Rewari for the north stands: beside the line in the eighth column. */
const NORTH_STAND = 520;

/** A track beside the line for a while: metres from the gate to its middle, metres to the side in the frame of the ground, half of its straight part, and how long it takes to get there. */
export interface Berth { centre: number; off: number; half: number; ease: number }
export const BERTH_HALF = 400;

const beside = (b: Berth, t: number, main: number): number => main + (b.off - main) * smooth((b.half + b.ease - Math.abs(t - b.centre)) / b.ease);

/** A bend through points with a heading at both ends. */
function bend(a: Flat, b: Flat, ta: Flat, tb: Flat): Flat[] {
  const l = Math.hypot(b.x - a.x, b.z - a.z);
  const n = Math.max(2, Math.ceil((l * 1.1) / STEP));
  const out: Flat[] = [];
  for (let i = 0; i <= n; i += 1) {
    const t = i / n;
    const [h0, h1, h2, h3] = [2 * t ** 3 - 3 * t ** 2 + 1, t ** 3 - 2 * t ** 2 + t, -2 * t ** 3 + 3 * t ** 2, t ** 3 - t ** 2];
    out.push({ x: h0 * a.x + h1 * l * ta.x + h2 * b.x + h3 * l * tb.x, z: h0 * a.z + h1 * l * ta.z + h2 * b.z + h3 * l * tb.z });
  }
  return out;
}
const unit = (x: number, z: number): Flat => { const l = Math.hypot(x, z) || 1; return { x: x / l, z: z / l }; };

/** The middle line of every stretch, from its first end to its second. */
export function stretchLines(map: MapDef): Flat[][] {
  const same = (a: Flat, b: Flat): boolean => Math.hypot(a.x - b.x, a.z - b.z) < 1;
  /** The heading at one end, looking along the path from its first end to its second. */
  const heading = (s: StretchDef, end: 0 | 1): Flat => {
    const [a, b] = [flatOf(s.at[0]), flatOf(s.at[1])];
    const here = end === 0 ? a : b;
    for (const g of map.grounds) {
      const gate = gateOf(g, here);
      if (gate) return end === 0 ? { x: -gate.inward.x, z: -gate.inward.z } : gate.inward;
    }
    const next = map.stretches.find((k) => k.path === s.path && k.id !== s.id && same(flatOf(k.at[end === 0 ? 1 : 0]), here));
    const other = next ? flatOf(next.at[end]) : here;
    return end === 0 ? unit(b.x - other.x, b.z - other.z) : unit(other.x - a.x, other.z - a.z);
  };
  return map.stretches.map((s) => bend(flatOf(s.at[0]), flatOf(s.at[1]), heading(s, 0), heading(s, 1)));
}

/** Points moved to the right of the way they run by a distance that may change along them. */
export function shifted(points: readonly Flat[], off: (s: number, i: number) => number): Flat[] {
  let s = 0;
  return points.map((p, i) => {
    const a = points[Math.max(0, i - 1)] as Flat;
    const b = points[Math.min(points.length - 1, i + 1)] as Flat;
    if (i > 0) s += Math.hypot(p.x - a.x, p.z - a.z);
    const h = unit(b.x - a.x, b.z - a.z);
    const o = off(s, i);
    return { x: p.x - h.z * o, z: p.z + h.x * o };
  });
}
const lengthOf = (points: readonly Flat[]): number => new Way(points).length;

/** How far to the side a train keeps on a stretch: to its left where there are two tracks, and at stations of a single line. */
export function keeping(s: number, length: number, tracks: number, opens: readonly [number, number]): number {
  // Into a ground with one line both tracks run together at its edge.
  if (tracks === 2) return HALF * Math.min(opens[0] === 0 ? smooth(s / EASE) : 1, opens[1] === 0 ? smooth((length - s) / EASE) : 1);
  // `opens` says how many tracks lie past each end: two at a country station, or in a ground with a double line.
  const near = (d: number, open: number): number => (open === STATION ? smooth((STATION + EASE - d) / EASE) : open > 0 ? smooth((EASE - d) / EASE) : 0);
  return HALF * Math.max(near(s, opens[0]), near(length - s, opens[1]));
}

/** What a train does over a round, as one line, with the metre at which each leg ends. */
export interface Journey {
  way: Way;
  /** Metres to the head of the train as it stands, at the end of each leg, and where it stops. */
  marks: number[];
  /** Which of those marks lie in a ground, where a train goes slowly. */
  slow: boolean[];
  legs: { path: PathId; stretch: StretchId | null }[];
}

/** Everything the railway of a scenario is drawn and run by. */
export class Network {
  readonly lines: Flat[][];
  private readonly own = new Map<string, { track: readonly Flat[]; yard: Yard } | null>();
  constructor(readonly map: MapDef, private readonly regionGround: (r: RegionId) => GroundDef | undefined = (r) => map.grounds.find((g) => g.region === r)) {
    this.lines = stretchLines(map);
  }
  /** The line and the station of a made ground, which are its own; null for one drawn by hand. */
  private made(ground: GroundDef): { track: readonly Flat[]; yard: Yard } | null {
    if (ground.key in YARDS) return null;
    let own = this.own.get(ground.key);
    if (own === undefined) {
      const m = madeOf(ground);
      const r = groundRect(ground);
      const track = m ? trackOf(m).map(([x, z]) => ({ x: x + r.x0, z: z + r.z0 })) : [];
      const s = m?.survey.station;
      own = m && s && track.length > 1 ? { track, yard: { x: (s.x + 0.5) * ground.cell, z: (s.y + 0.5) * ground.cell, side: s.run === 0 ? { x: 0, z: 1 } : { x: 1, z: 0 }, berths: [0], single: true } } : null;
      this.own.set(ground.key, own);
    }
    return own;
  }
  yardOf(ground: GroundDef): Yard | undefined { return YARDS[ground.key] ?? this.made(ground)?.yard; }
  /** The line of a made ground from the gate at a point inward; null for one drawn by hand. */
  private inward(ground: GroundDef, gate: Flat): Way | null {
    const own = this.made(ground);
    if (!own) return null;
    const [a, b] = [own.track[0] as Flat, own.track[own.track.length - 1] as Flat];
    return new Way(Math.hypot(a.x - gate.x, a.z - gate.z) <= Math.hypot(b.x - gate.x, b.z - gate.z) ? own.track : [...own.track].reverse());
  }

  /** The gate a stretch uses into a ground, or null in open country. */
  private gate(p: Flat): { gate: Gate; ground: GroundDef } | null {
    for (const ground of this.map.grounds) { const gate = gateOf(ground, p); if (gate) return { gate, ground }; }
    return null;
  }
  /** Tracks past both ends of a stretch, for `keeping`. */
  opens(stretch: StretchId): [number, number] {
    const line = this.lines[stretch] as Flat[];
    const side = (p: Flat): number => { const g = this.gate(p); return g === null ? STATION : this.yardOf(g.ground)?.single ? 0 : 1; };
    return [side(line[0] as Flat), side(line[line.length - 1] as Flat)];
  }

  /** Where a siding or a spare track lies, seen from a gate. */
  berth(ground: GroundDef, gate: Gate, off: number, siding: TrackSpot | null): Berth {
    const r = groundRect(ground);
    const yard = this.yardOf(ground) ?? { x: groundRect(ground).x1 - r.x0 - 600, z: 0, side: { x: 0, z: 1 }, berths: [0], single: true };
    const from = (x: number, z: number): number => (x - gate.at.x) * gate.inward.x + (z - gate.at.z) * gate.inward.z;
    if (siding) {
      const c = ground.cell;
      const step = siding.length * c;
      const [dx, dz] = [[1, 0], [0, 1], [-1, 0], [0, -1]][siding.turn] as [number, number];
      const mx = r.x0 + (siding.x + 0.5) * c + (dx * (step - c)) / 2;
      const mz = r.z0 + (siding.y + 0.5) * c + (dz * (step - c)) / 2;
      const side = gate.inward.x !== 0 ? mz - gate.at.z : mx - gate.at.x;
      return { centre: from(mx, mz), off: side, half: step / 2 - 90, ease: 180 };
    }
    if (ground.key === 'junction' && gate.inward.z > 0) return { centre: NORTH_STAND, off: HALF, half: BERTH_HALF - 60, ease: EASE };
    return { centre: from(r.x0 + yard.x, r.z0 + yard.z), off, half: BERTH_HALF, ease: EASE };
  }
  /** Whether a siding runs beside the line that comes in by a gate. */
  private alongside(gate: Gate, spot: TrackSpot): boolean { return (spot.turn % 2 === 0) === (gate.inward.x !== 0); }

  /** The points of a spare track or a siding with the leads at both of its ends, in the scene. */
  berthLine(ground: GroundDef, gateAt: Flat, off: number, siding: TrackSpot | null, main: number): Flat[] {
    const gate = gateOf(ground, gateAt);
    if (!gate) return [];
    const b = this.berth(ground, gate, off, siding);
    const reach = b.half + b.ease;
    const n = Math.ceil((reach * 2) / STEP);
    const side: Flat = gate.inward.x !== 0 ? { x: 0, z: 1 } : { x: 1, z: 0 };
    return Array.from({ length: n + 1 }, (_, i) => {
      const t = b.centre - reach + (i * reach * 2) / n;
      const o = beside(b, t, main);
      return { x: gate.at.x + gate.inward.x * t + side.x * o, z: gate.at.z + gate.inward.z * t + side.z * o };
    });
  }
  /** Metres from the line that comes in by a gate to a siding beside it, or null when it lies across that line. */
  siding(ground: GroundDef, at: Flat, spot: TrackSpot): number | null {
    const gate = gateOf(ground, at);
    return gate && this.alongside(gate, spot) ? this.berth(ground, gate, 0, spot).off : null;
  }
  /** Every gate of a ground: where stretches come in. */
  gates(ground: GroundDef): Flat[] {
    const out: Flat[] = [];
    for (const l of this.lines) for (const p of [l[0] as Flat, l[l.length - 1] as Flat]) if (gateOf(ground, p) && !out.some((q) => Math.hypot(p.x - q.x, p.z - q.z) < 1)) out.push(p);
    return out;
  }
  /** The middle line from one gate of a ground to another: straight, or round the corner. */
  crossing(ground: GroundDef, a: Flat, b: Flat): Flat[] {
    const [ga, gb] = [gateOf(ground, a), gateOf(ground, b)];
    if (!ga || !gb) return [a, b];
    const own = this.inward(ground, a);
    if (own) return [...own.points];
    const straight = (p: Flat, q: Flat): Flat[] => { const n = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / STEP)); return Array.from({ length: n + 1 }, (_, i) => ({ x: p.x + ((q.x - p.x) * i) / n, z: p.z + ((q.z - p.z) * i) / n })); };
    if (ga.inward.x === -gb.inward.x && ga.inward.z === -gb.inward.z) return straight(a, b);
    const corner: Flat = ga.inward.x !== 0 ? { x: b.x, z: a.z } : { x: a.x, z: b.z };
    const t = 260;
    const p = { x: corner.x - ga.inward.x * t, z: corner.z - ga.inward.z * t };
    const q = { x: corner.x - gb.inward.x * t, z: corner.z - gb.inward.z * t };
    const n = Math.ceil((t * 1.62) / STEP);
    const arc = Array.from({ length: n + 1 }, (_, i) => { const k = i / n; const u = 1 - k; return { x: u * u * p.x + 2 * u * k * corner.x + k * k * q.x, z: u * u * p.z + 2 * u * k * corner.z + k * k * q.z }; });
    return [...straight(a, p).slice(0, -1), ...arc, ...straight(q, b).slice(1)];
  }

  /**
   * The way of a service through the whole round. `berth` is its place among the spare tracks of the ground where it
   * starts and of the one where it ends; `sidings` are those that lie on the ground now.
   */
  journey(service: Pick<ServiceDef, 'from' | 'to'>, route: readonly PathId[], trainLength: number, stretches: readonly StretchState[], berths: readonly [number, number], sidings: readonly TrackSpot[]): Journey | null {
    const start = this.regionGround(service.from);
    const end = this.regionGround(service.to);
    if (!start || !end) return null;
    // Which way round each path is run follows from where the one before it ended.
    const legs: { path: PathId; stretch: StretchId; points: Flat[]; back: boolean }[] = [];
    let here: GroundId = start.id;
    for (const path of route) {
      const own = this.map.stretches.filter((s) => s.path === path);
      const first = own[0];
      const last = own[own.length - 1];
      if (!first || !last) return null;
      const a = this.gate((this.lines[first.id] as Flat[])[0] as Flat);
      const endLine = this.lines[last.id] as Flat[];
      const b = this.gate(endLine[endLine.length - 1] as Flat);
      const back = a?.ground.id !== here;
      const run = back ? [...own].reverse() : own;
      for (const s of run) legs.push({ path, stretch: s.id, back, points: back ? [...(this.lines[s.id] as Flat[])].reverse() : this.lines[s.id] as Flat[] });
      here = (back ? a : b)?.ground.id ?? here;
    }
    const firstLeg = legs[0];
    const lastLeg = legs[legs.length - 1];
    if (!firstLeg || !lastLeg) return null;
    const out: Flat[] = [];
    const marks: number[] = [];
    const slow: boolean[] = [];
    const add = (points: readonly Flat[]): void => { for (const p of points) { const l = out[out.length - 1]; if (!l || Math.hypot(l.x - p.x, l.z - p.z) > 0.5) out.push(p); } };
    const mark = (): void => { marks.push(lengthOf(out)); };
    /** A run through the station of a ground between its gate and the far end of the train. */
    const station = (ground: GroundDef, at: Flat, leaving: boolean, berth: number): Flat[] => {
      const gate = gateOf(ground, at) as Gate;
      const yard = this.yardOf(ground);
      const own = this.inward(ground, at);
      if (own) {
        // On the land of a made ground the line bends as it likes, and the train with it.
        const mid = own.points.reduce((n, p, i) => { const d = Math.hypot(p.x - groundRect(ground).x0 - (yard?.x ?? 0), p.z - groundRect(ground).z0 - (yard?.z ?? 0)); return d < n.d ? { d, s: own.s[i] as number } : n; }, { d: Infinity, s: 0 }).s;
        const deep = Math.min(own.length, mid + trainLength / 2);
        const points = Array.from({ length: Math.ceil(deep / STEP) + 1 }, (_, i) => own.at(Math.min(deep, i * STEP), { x: 0, z: 0 }));
        return leaving ? points.reverse() : points;
      }
      const siding = sidings.find((t) => t.ground === ground.id && t.length >= 7 && this.alongside(gate, t) && berth === 0) ?? null;
      const b = this.berth(ground, gate, yard?.berths[berth % yard.berths.length] ?? 0, siding);
      const deep = b.centre + trainLength / 2;
      const side: Flat = gate.inward.x !== 0 ? { x: 0, z: 1 } : { x: 1, z: 0 };
      // Left of the way it goes, on the ground's own double line.
      const h: Flat = leaving ? { x: -gate.inward.x, z: -gate.inward.z } : gate.inward;
      const left = (h.z * side.x - h.x * side.z) * (yard?.single && gate.inward.x !== 0 ? 0 : HALF);
      const n = Math.max(2, Math.ceil(deep / STEP));
      const points = Array.from({ length: n + 1 }, (_, i) => { const t = (deep * i) / n; const o = beside(b, t, left); return { x: gate.at.x + gate.inward.x * t + side.x * o, z: gate.at.z + gate.inward.z * t + side.z * o }; });
      return leaving ? points.reverse() : points;
    };
    const firstPoints = station(start, firstLeg.points[0] as Flat, true, berths[0]);
    add(firstPoints);
    legs.forEach((leg, i) => {
      const length = lengthOf(leg.points);
      const [o0, o1] = this.opens(leg.stretch);
      const opens: [number, number] = leg.back ? [o1, o0] : [o0, o1];
      const tracks = stretches.find((s) => s.id === leg.stretch)?.tracks ?? this.map.stretches[leg.stretch]?.tracks ?? 1;
      add(shifted(leg.points, (s) => -keeping(s, length, tracks, opens)));
      const next = legs[i + 1];
      if (!next) return;
      const [a, b] = [leg.points[leg.points.length - 1] as Flat, next.points[0] as Flat];
      const g = this.gate(a);
      slow.push(g !== null && g !== undefined);
      if (Math.hypot(a.x - b.x, a.z - b.z) < 1) { mark(); return; }
      const cross = g ? this.crossing(g.ground, a, b) : [a, b];
      const main = g && this.yardOf(g.ground)?.single ? 0 : HALF;
      const run = shifted(cross, () => -main);
      add(run.slice(0, Math.ceil(run.length / 2)));
      mark();
      add(run.slice(Math.ceil(run.length / 2)));
    });
    add(station(end, lastLeg.points[lastLeg.points.length - 1] as Flat, false, berths[1]));
    mark();
    marks.unshift(trainLength);
    return { way: new Way(out), marks, slow: [true, ...slow, true], legs: legs.map(({ path, stretch }) => ({ path, stretch })) };
  }
}

/** Metres from the start of its journey to the head of a train. */
export function headOf(j: Journey, t: Pick<TrainState, 'status' | 'path' | 'stretch' | 'along'>): number {
  const last = j.marks[j.marks.length - 1] as number;
  if (t.status === 'unloading' || t.status === 'arrived') return last;
  const i = j.legs.findIndex((l) => l.path === t.path && l.stretch === t.stretch);
  if (i < 0) return j.marks[0] as number;
  const [a, b] = [j.marks[i] as number, j.marks[i + 1] as number];
  return a + (b - a) * eased(t.along / FIXED_ONE, j.slow[i] === true, j.slow[i + 1] === true);
}

/** Share of the pace that is left where a train enters or leaves a ground. */
const CRAWL = 0.03;
/**
 * How far along a stretch a train is drawn when the round has it `u` along, both 0 to 1. The line between two grounds
 * is folded, and a pace that suits it would throw a train through a yard. So it draws out and in slowly and makes
 * that up in the open country, and at both ends of the stretch it is just where the round has it.
 */
export function eased(u: number, slowStart: boolean, slowEnd: boolean): number {
  const smooth = (t: number): number => t ** 4 * (35 - 84 * t + 70 * t * t - 20 * t ** 3);
  const bent = slowStart && slowEnd ? smooth(u) : slowStart ? 2 * smooth(u / 2) : slowEnd ? 1 - 2 * smooth((1 - u) / 2) : u;
  return bent * (1 - CRAWL) + u * CRAWL;
}
