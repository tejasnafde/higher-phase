// How people would come to a spot, and how they go now. The engine says the ways, the minutes and who is refused; here they
// are made ready to be drawn. No rule of the engine is worked out a second time. Pure.
import { BUS, RAIL, WAYS as RULES } from '../../engine/data';
import type { FlowView, Ground, LineView, QuarterView, WayView } from '../../engine/index';
import { metresBetween } from '../../engine/journey';
import { isDry, metresOnFoot } from '../../engine/walk';
import { CELL_METRES } from '../../ground/real';
import type { Flat } from './frame';
import { routeOf } from './route';

export type By = 'foot' | 'cycle' | 'bus' | 'train';
/** Under twenty minutes, under three quarters of an hour, longer, and longer than anybody goes. */
export const NEAR = 1, MIDDLE = 2, LONG = 3, OUT = 4;
export const classOf = (minutes: number, refused = false): number => (refused ? OUT : minutes <= 20 ? NEAR : minutes <= 45 ? MIDDLE : LONG);
/** The signs for what the engine calls the ways of going; who works where they live walks. */
export const SIGN_OF: Readonly<Record<FlowView['mode'], By>> = { within: 'foot', foot: 'foot', road: 'cycle', bus: 'bus', rail: 'train' };

export interface Stretch { from: number; /** Null at the spot. */ to: number | null; by: By }
export interface Leg { quarter: number; minutes: number; refused: boolean; /** What carries them farthest. */ most: By; stretches: Stretch[] }
export const legsOf = (ways: readonly WayView[]): Leg[] => ways.map((w) => ({ quarter: w.quarter, minutes: w.minutes, refused: w.refused, most: SIGN_OF[w.mode], stretches: w.steps.map((s, i) => ({ from: i === 0 ? w.quarter : w.steps[i - 1]!.to!, to: s.to, by: SIGN_OF[s.mode] })) }));
/** Every stretch once, however many share it, in the class of the quickest who do. Those nobody can go are left out. */
export function shared(legs: readonly Leg[]): (Stretch & { of: number })[] {
  const out = new Map<string, Stretch & { of: number }>();
  for (const l of legs) if (!l.refused) for (const s of l.stretches) { const key = `${s.from} ${s.to} ${s.by}`, was = out.get(key), of = classOf(l.minutes); if (!was) out.set(key, { ...s, of }); else was.of = Math.min(was.of, of); }
  return [...out.values()];
}

/** The line of a walk between two points of a place, in its metres: straight where that is dry, and round the water where it is not. */
export function walkOf(ground: Ground, a: Flat, b: Flat): Flat[] {
  const at = (p: Flat): [number, number] => [Math.floor(p.x / CELL_METRES), ground.deep - 1 - Math.floor(p.z / CELL_METRES)], [e, n] = at(a), [u, v] = at(b), long = Math.hypot(b.x - a.x, b.z - a.z);
  // As many points as it takes to lie on the hills.
  const line = (p: Flat, q: Flat): Flat[] => { const k = Math.max(1, Math.ceil(Math.hypot(q.x - p.x, q.z - p.z) / 400)); return Array.from({ length: k + 1 }, (_, i) => ({ x: p.x + ((q.x - p.x) * i) / k, z: p.z + ((q.z - p.z) * i) / k })); };
  if (long < CELL_METRES || metresOnFoot(ground, e, n, u, v) <= metresBetween(e, n, u, v)) return line(a, b);
  // Only the land round both ends is searched, so that the building in the hand can move without a wait.
  const pad = 20, west = Math.max(0, Math.min(e, u) - pad), east = Math.min(ground.wide, Math.max(e, u) + pad + 1), top = Math.min(ground.deep, Math.max(n, v) + pad + 1), low = Math.max(0, Math.min(n, v) - pad), x = west * CELL_METRES, z = (ground.deep - top) * CELL_METRES;
  const way = routeOf({ wide: (east - west) * CELL_METRES, deep: (top - low) * CELL_METRES, step: CELL_METRES, cost: (px, pz) => (isDry(ground, west + Math.floor(px / CELL_METRES), top - 1 - Math.floor(pz / CELL_METRES)) ? 1 : 400) }, { x: a.x - x, z: a.z - z }, { x: b.x - x, z: b.z - z });
  return way.map((p) => ({ x: p.x + x, z: p.z + z }));
}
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
    out.push({ from: on, to: off, by: l.kind === RAIL ? 'train' : l.kind === BUS ? 'bus' : 'cycle' }); here = off;
  }
  if (here !== f.work) out.push({ from: here, to: f.work, by: 'foot' });
  return out;
}

/** Of a hundred who live somewhere, about so many work. The engine counted 36 to 39 in the first rounds. */
const WORK = 0.36;
/** Ten figures for the hands a works needs: how many come from near, from the middle, from far, and how many nobody can fill. It says who can get there and not who is free. */
export function figuresFor(staff: number, legs: readonly Leg[], people: ReadonlyMap<number, number>): [near: number, middle: number, long: number, none: number] {
  const reach = legs.filter((l) => !l.refused).sort((a, b) => a.minutes - b.minutes).map((l) => ({ of: classOf(l.minutes), hands: (people.get(l.quarter) ?? 0) * WORK, draw: RULES.half ** 2 / (RULES.half ** 2 + l.minutes ** 2) })), all = reach.reduce((n, r) => n + r.hands, 0), come = Math.min(staff, all), drawn = reach.reduce((n, r) => n + r.hands * r.draw, 0), share = [0, 0, 0, 0];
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
