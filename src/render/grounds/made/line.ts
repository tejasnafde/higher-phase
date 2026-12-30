// The railway through a made ground, and on along the lines of the map.
import type { MadeGround } from '../../../ground';
import type { Flat } from '../../place';
import { eased, smooth, type P2 } from './wide';

const EVERY = 12;
/** The line within a ground as trains run on it, from edge to edge, in metres from its corner; empty without a railway. */
export function trackOf(m: MadeGround): P2[] {
  const line = m.survey.courses.find((c) => c.kind === 'line');
  return line ? eased(smooth(line.cells, new Set(), 2, EVERY, 50), 11) : [];
}
/** The same line carried on along the stretches of a map that begin at its ends; straight on where there is none. */
export function carriedOn(own: readonly P2[], lines: readonly (readonly Flat[])[], ox: number, oz: number, far: number): P2[] {
  const [first, last] = [own[0], own[own.length - 1]];
  if (!first || !last) return [];
  const onward = (end: P2, before: P2): P2[] => {
    for (const l of lines) for (const way of [l, [...l].reverse()]) {
      const p = way[0];
      if (!p || Math.hypot(p.x - ox - end[0], p.z - oz - end[1]) > 70) continue;
      const out: P2[] = [];
      let run = 0;
      for (let i = 1; i < way.length && run < far; i += 1) { const [a, b] = [way[i - 1] as Flat, way[i] as Flat]; run += Math.hypot(b.x - a.x, b.z - a.z); out.push([b.x - ox, b.z - oz]); }
      return out;
    }
    const l = Math.hypot(end[0] - before[0], end[1] - before[1]) || 1;
    return Array.from({ length: Math.floor(far / EVERY) }, (_, i): P2 => [end[0] + ((end[0] - before[0]) / l) * EVERY * (i + 1), end[1] + ((end[1] - before[1]) / l) * EVERY * (i + 1)]);
  };
  return [...onward(first, own[1] ?? first).reverse(), ...own, ...onward(last, own[own.length - 2] ?? last)];
}
