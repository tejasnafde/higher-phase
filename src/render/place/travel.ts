// How people would come to a spot: the way from every quarter, what they ride on it, and how long it takes. The engine says
// the minutes and keeps the way to itself, so the same rule is worked here once more; a test holds the two together. Pure.
import { WAYS as RULES } from '../../engine/data';
import type { FlowView, LineView, QuarterView } from '../../engine/index';
import { metresBetween, secondsFor } from '../../engine/journey';

export type By = 'foot' | 'cycle' | 'bus' | 'train';
/** Under twenty minutes, under three quarters of an hour, under the longest anyone goes, and out of reach. */
export const NEAR = 1, MIDDLE = 2, LONG = 3, OUT = 4;
/** Longest way to work that anyone takes, in minutes, by the standard setting. The engine does not hand out the one in force. */
export const LONGEST = 90;
export const classOf = (minutes: number): number => (minutes <= 20 ? NEAR : minutes <= 45 ? MIDDLE : minutes <= LONGEST ? LONG : OUT);

export interface Leg { quarter: number; minutes: number; /** The quarter they come through next; null when they go straight to the spot. */ next: number | null; /** How they go that stretch. */ by: By; /** What carries them farthest on the whole way. */ most: By }

const RIDES: Readonly<Record<number, { by: By; rule: readonly number[] }>> = { 41: { by: 'cycle', rule: RULES.road }, 42: { by: 'bus', rule: RULES.bus }, 43: { by: 'train', rule: RULES.rail } };
/** The quickest ways between the quarters of a place. Made once after each turn. */
export class Network {
  private readonly seconds: Float64Array;
  private readonly next: Int32Array;
  private readonly by: By[];
  private readonly metres: Float64Array;
  constructor(readonly quarters: readonly QuarterView[], lines: readonly LineView[]) {
    const n = quarters.length, at = new Map(quarters.map((q, i) => [q.q, i]));
    const seconds = this.seconds = new Float64Array(n * n), next = this.next = new Int32Array(n * n), metres = this.metres = new Float64Array(n * n);
    this.by = new Array<By>(n * n).fill('foot');
    quarters.forEach((a, i) => quarters.forEach((b, j) => { metres[i * n + j] = metresBetween(a.east, a.north, b.east, b.north); seconds[i * n + j] = i === j ? 0 : secondsFor(metres[i * n + j]!, RULES.foot); next[i * n + j] = j; }));
    for (const l of lines) { const a = at.get(l.from), b = at.get(l.to), ride = RIDES[l.kind]; if (a === undefined || b === undefined || !ride) continue; const time = secondsFor(l.metres, ride.rule); for (const k of [a * n + b, b * n + a]) if (time < seconds[k]!) { seconds[k] = time; this.by[k] = ride.by; } }
    for (let m = 0; m < n; m += 1) for (let i = 0; i < n; i += 1) if (i !== m) for (let j = 0; j < n; j += 1) {
      const through = seconds[i * n + m]! + seconds[m * n + j]!;
      if (j !== m && j !== i && through < seconds[i * n + j]!) { seconds[i * n + j] = through; next[i * n + j] = next[i * n + m]!; }
    }
  }
  /** The way from each quarter to a cell. Only the last stretch, from the quarter nearest to it, is always on foot. */
  to(east: number, north: number): Leg[] {
    const { quarters, seconds, next, by, metres } = this, n = quarters.length, foot = quarters.map((q) => metresBetween(q.east, q.north, east, north)), last = foot.map((m) => secondsFor(m, RULES.foot));
    return quarters.map((q, i) => {
      let best = last[i]!, end = i;
      for (let j = 0; j < n; j += 1) if (j !== i && seconds[i * n + j]! + last[j]! < best) { best = seconds[i * n + j]! + last[j]!; end = j; }
      const on: Record<By, number> = { foot: foot[end]!, cycle: 0, bus: 0, train: 0 };
      for (let k = i; k !== end;) { const to = next[k * n + end]!; on[by[k * n + to]!] += metres[k * n + to]!; k = to; }
      const step = end === i ? null : next[i * n + end]!;
      return { quarter: q.q, minutes: Math.floor((best + 59) / 60), next: step === null ? null : quarters[step]!.q, by: step === null ? 'foot' : by[i * n + step]!, most: (Object.keys(on) as By[]).reduce((a, b) => (on[b] > on[a] ? b : a)) };
    });
  }
}

/** The signs for what the engine calls the ways of going; who works where they live walks. */
export const SIGN_OF: Readonly<Record<FlowView['mode'], By>> = { within: 'foot', foot: 'foot', road: 'cycle', bus: 'bus', rail: 'train' };
/** Of these at most so many are drawn, so that the picture stays one. */
export const FLOWS = 6;
/** What the look for travel draws: from each home the largest of its journeys over the mark, and of those the largest. */
export function longest(flows: readonly FlowView[]): FlowView[] {
  const out = new Map<number, FlowView>();
  for (const f of flows) if (f.overMark && f.home !== f.work && f.people > (out.get(f.home)?.people ?? 0)) out.set(f.home, f);
  return [...out.values()].sort((a, b) => b.people - a.people).slice(0, FLOWS);
}

/** The stretches of a journey by the lines the engine says they ride; what lies between two lines they walk. */
export function stretches(f: Pick<FlowView, 'home' | 'work' | 'lines'>, lines: readonly LineView[], quarters: readonly QuarterView[]): { from: number; to: number; by: By }[] {
  const out: { from: number; to: number; by: By }[] = [], far = (a: number, b: number): number => { const p = quarters.find((q) => q.q === a)!, r = quarters.find((q) => q.q === b)!; return metresBetween(p.east, p.north, r.east, r.north); };
  let here = f.home;
  for (const k of f.lines) {
    const l = lines[k]!, near = here === l.from || (here !== l.to && far(here, l.from) < far(here, l.to)), on = near ? l.from : l.to, off = near ? l.to : l.from;
    if (on !== here) out.push({ from: here, to: on, by: 'foot' });
    out.push({ from: on, to: off, by: RIDES[l.kind]!.by }); here = off;
  }
  if (here !== f.work) out.push({ from: here, to: f.work, by: 'foot' });
  return out;
}

/** Of a hundred who live somewhere, about so many work. The engine counted 36 to 39 in the first rounds. */
const WORK = 0.36;
/** Ten figures for the hands a works needs: how many come from near, from the middle, from far, and how many nobody can fill. It says who can get there and not who is free. */
export function figuresFor(staff: number, legs: readonly Leg[], people: ReadonlyMap<number, number>): [near: number, middle: number, long: number, none: number] {
  const reach = legs.filter((l) => l.minutes <= LONGEST).sort((a, b) => a.minutes - b.minutes).map((l) => ({ of: classOf(l.minutes), hands: (people.get(l.quarter) ?? 0) * WORK, draw: RULES.half ** 2 / (RULES.half ** 2 + l.minutes ** 2) })), all = reach.reduce((n, r) => n + r.hands, 0), come = Math.min(staff, all), drawn = reach.reduce((n, r) => n + r.hands * r.draw, 0), share = [0, 0, 0, 0];
  if (staff <= 0) return [0, 0, 0, 0];
  // Much as the engine fills posts: a part has looked over the whole district and weighs the way, the rest comes from the nearest.
  const anywhere = come * (RULES.mixed / 1000);
  let left = come - anywhere;
  for (const r of reach) { const wide = drawn > 0 ? Math.min(r.hands, (anywhere * r.hands * r.draw) / drawn) : 0, here = Math.min(left, r.hands - wide); share[r.of - 1]! += wide + here; left -= here; }
  share[3] = staff - come;
  // Ten whole figures: the parts rounded down, and the rest to those that lost most.
  const exact = share.map((s) => (s / staff) * 10), out = exact.map((x) => Math.floor(x + 1e-9));
  while (out.reduce((a, b) => a + b, 0) < 10) { let k = 0; for (let i = 1; i < 4; i += 1) if (exact[i]! - out[i]! > exact[k]! - out[k]!) k = i; out[k]! += 1; }
  return out as [number, number, number, number];
}
