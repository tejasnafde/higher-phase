// Rails put down along the lines of the network: the bed as a long body, the
// track in pieces of twelve metres, the masts with their wire.
import type { GroundDef } from '../shared/works';
import { BERTH_HALF, EASE, GAP, shifted, type Network } from './network';
import type { Flat } from './place';
import type { Kit, Layout, Town } from './lay';
import { TRACK_Y, trackbed } from './lay';
import type { Strip } from './models/landmarks';
import type { Solid, P3 } from './solid';

/** A long body along any line. Strips are measured to the right of the way it runs. */
export function along(g: Solid, points: readonly Flat[], strips: readonly Strip[], every = 3): void {
  const at = points.filter((_, i) => i % every === 0 || i === points.length - 1);
  const side = at.map((p, i) => {
    const a = at[Math.max(0, i - 1)] as Flat;
    const b = at[Math.min(at.length - 1, i + 1)] as Flat;
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    return { p, x: -(b.z - a.z) / l, z: (b.x - a.x) / l };
  });
  for (const s of strips) {
    g.paint(s.colour, s.surface, { open: s.open ?? 1 });
    let run = 0;
    for (let i = 1; i < side.length; i += 1) {
      const [a, b] = [side[i - 1] as (typeof side)[number], side[i] as (typeof side)[number]];
      const q = (k: typeof a, [o, y]: readonly [number, number]): P3 => [k.p.x + k.x * o, y, k.p.z + k.z * o];
      g.quad(q(a, s.from), q(b, s.from), q(b, s.to), q(a, s.to), run, 0);
      run += Math.hypot(b.p.x - a.p.x, b.p.z - a.p.z);
    }
  }
}
/** Degrees by which a thing made along +x is turned to lie from one point to the next. */
export const turnAlong = (a: Flat, b: Flat): number => (Math.atan2(b.z - a.z, b.x - a.x) * 180) / Math.PI;

/** Track along a line, in the scene's metres. */
export function track(kit: Pick<Kit, 'put' | 'ox' | 'oz'>, points: readonly Flat[], cell?: (x: number, z: number) => number | undefined): void {
  for (let i = 1; i < points.length; i += 1) {
    const [a, b] = [points[i - 1] as Flat, points[i] as Flat];
    const [x, z] = [(a.x + b.x) / 2, (a.z + b.z) / 2];
    const own = cell?.(x, z);
    kit.put('mark.track', { x: x - kit.ox, y: TRACK_Y, z: z - kit.oz, turn: turnAlong(a, b), size: [Math.hypot(b.x - a.x, b.z - a.z) / 12, 1, 1], ...(own === undefined ? {} : { cell: own }) });
  }
}
/** Masts along a line, `off` metres to its right, each with the wire over a track at `over`. */
export function wire(kit: Kit, points: readonly Flat[], off: number, over: number, skip?: (p: Flat) => boolean): void {
  let last: P3 | null = null;
  for (let i = 2; i < points.length - 1; i += 1) {
    if ((i - 2) % 4 !== 0) continue;
    const [a, p, b] = [points[i - 1] as Flat, points[i] as Flat, points[i + 1] as Flat];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const [nx, nz] = [-(b.z - a.z) / l, (b.x - a.x) / l];
    if (skip?.({ x: p.x + nx * off, z: p.z + nz * off })) { continue; }
    kit.put('mark.railMast', { x: p.x + nx * off - kit.ox, y: 0.4, z: p.z + nz * off - kit.oz, turn: turnAlong(a, b) + (off < over ? 0 : 180) });
    const top: P3 = [p.x + nx * over, 7.3, p.z + nz * over];
    if (last) kit.spans.push({ from: last, to: top, sag: 0.75, r: 0.011 }, { from: [last[0], 6.05, last[2]], to: [top[0], 6.05, top[2]], sag: 0.04, r: 0.011 });
    last = top;
  }
}
export { trackbed };

/** Takes away what would stand on the rails of the open country, and what would grow over them. */
export function clearOf(plan: Layout, lines: readonly (readonly Flat[])[], towns: readonly Town[] = [], width = 13): void {
  const size = 40;
  const near = new Map<number, Flat[]>();
  const key = (x: number, z: number): number => Math.floor(x / size) * 100003 + Math.floor(z / size);
  for (const l of lines) for (const p of l) for (let i = -1; i <= 1; i += 1) for (let k = -1; k <= 1; k += 1) {
    const at = key(p.x + i * size, p.z + k * size);
    const list = near.get(at);
    if (list) list.push(p); else near.set(at, [p]);
  }
  const hit = (x: number, z: number, r: number): boolean => near.get(key(x, z))?.some((p) => Math.hypot(p.x - x, p.z - z) < r) ?? false;
  for (const [name, list] of plan.stands) {
    if (name.startsWith('rail.') || name === 'mark.track' || name === 'mark.railMast') continue;
    const kept = list.filter((s) => !hit(s.x, s.z, name.startsWith('house') ? width + 12 : width));
    if (kept.length < list.length) plan.stands.set(name, kept);
  }
  const all = [...towns, ...(plan.towns ?? [])];
  plan.parcels.far = plan.parcels.far.filter((p) => !all.some((t) => Math.hypot(Math.max(p.x0 - t.x, 0, t.x - p.x1), Math.max(p.z0 - t.z, 0, t.z - p.z1)) < t.r * 0.72));
  // Cane stands higher than the bank; beside the line it has been cut.
  for (const p of plan.parcels.far) {
    if (p.height < 0.7) continue;
    let over = false;
    for (let x = p.x0; x <= p.x1 + size && !over; x += size) for (let z = p.z0; z <= p.z1 + size && !over; z += size) over = hit(Math.min(x, p.x1), Math.min(z, p.z1), 34);
    if (over) { p.crop = 'stubble'; p.height = 0.12; p.colour = '#c2a878'; }
  }
}

/** A bed whose two sides move in and out along it, for the throat of a yard. */
export function wideBed(g: Solid, points: readonly Flat[], low: (i: number) => number, high: (i: number) => number, every = 3): void {
  const at = points.map((p, i) => ({ p, i })).filter(({ i }) => i % every === 0 || i === points.length - 1);
  const n = trackbed(0, 0).length;
  for (let k = 0; k < n; k += 1) {
    const first = (trackbed(0, 0) as Strip[])[k] as Strip;
    g.paint(first.colour, first.surface);
    let run = 0;
    for (let j = 1; j < at.length; j += 1) {
      const [a, b] = [at[j - 1] as (typeof at)[number], at[j] as (typeof at)[number]];
      const l = Math.hypot(b.p.x - a.p.x, b.p.z - a.p.z) || 1;
      const [nx, nz] = [-(b.p.z - a.p.z) / l, (b.p.x - a.p.x) / l];
      const q = (m: typeof a, end: 'from' | 'to'): P3 => { const [o, y] = (trackbed(low(m.i), high(m.i))[k] as Strip)[end]; return [m.p.x + nx * o, y, m.p.z + nz * o]; };
      g.quad(q(a, 'from'), q(b, 'from'), q(b, 'to'), q(a, 'to'), run, 0);
      run += l;
    }
  }
}

/** The double line of a ground, its spare tracks with their leads, and the masts. `end` is where a line that goes no further stops. */
export function layGround(kit: Kit, g: Solid, net: Network, ground: GroundDef, end?: Flat): void {
  const yard = net.yardOf(ground);
  const gates = net.gates(ground);
  if (!yard) return;
  const offs = yard.berths;
  const main = yard.single ? 0 : GAP / 2;
  const mainline = (a: Flat, b: Flat, yardHere: boolean): void => {
    const points = net.crossing(ground, a, b);
    // Along x to the east or along z to the south, so that right of the way is south or west.
    const s = Math.hypot(b.x - a.x, b.z - a.z);
    const middle = yard.side.x !== 0 ? kit.oz + yard.z - a.z : Math.abs(kit.ox + yard.x - a.x);
    const flip = yard.side.x !== 0 ? -1 : 1;
    const lean = (i: number, off: number, base: number): number => {
      if (!yardHere) return base;
      const t = (i / (points.length - 1)) * s;
      const k = Math.min(1, Math.max(0, (BERTH_HALF + EASE - Math.abs(t - middle)) / EASE));
      return base + (off - base) * k * k * (3 - 2 * k);
    };
    const all = offs.map((o) => o * flip);
    wideBed(g, points, (i) => Math.min(...all.map((o) => lean(i, Math.min(o, -main), -main))), (i) => Math.max(...all.map((o) => lean(i, Math.max(o, main), main))));
    for (const o of yard.single ? [0] : [-main, main]) track(kit, shifted(points, () => o));
    const inYard = (p: Flat): boolean => yardHere && Math.abs(yard.side.x !== 0 ? p.z - kit.oz - yard.z : p.x - kit.ox - yard.x) < BERTH_HALF + EASE;
    wire(kit, points, -main - 3.1, -main, inYard);
    if (!yard.single) wire(kit, points, main + 3.1, main, inYard);
  };
  const second = gates[1];
  const facing = (p: Flat): boolean => gates.some((q) => q !== p && (Math.abs(q.x - p.x) < 1 || Math.abs(q.z - p.z) < 1));
  const first = gates.find(facing) ?? gates[0];
  const opposite = gates.find((q) => first && q !== first && (Math.abs(q.x - first.x) < 1 || Math.abs(q.z - first.z) < 1));
  if (end && first) mainlineTo(first, end);
  else if (first && opposite) {
    const [a, b] = first.x + first.z < opposite.x + opposite.z ? [first, opposite] : [opposite, first];
    if (!yard.single) mainline(a, b, true);
    // A third line comes in from the side and joins it both ways.
    for (const g3 of gates) if (g3 !== first && g3 !== opposite) for (const [i, q] of [a, b].entries()) {
      const points = net.crossing(ground, g3, q);
      const near = points.filter((p) => Math.abs(p.z - q.z) > 0.2);
      const shown = i === 0 ? near : near.filter((p) => Math.abs(p.x - g3.x) > 0.2);
      wideBed(g, shown, () => -main, () => main);
      for (const o of [-main, main]) track(kit, shifted(shown, () => o));
      if (i === 0) wire(kit, shown, -main - 3.1, -main);
    }
  }
  function mainlineTo(a: Flat, b: Flat): void {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 12);
    const points = Array.from({ length: n + 1 }, (_, i) => ({ x: a.x + ((b.x - a.x) * i) / n, z: a.z + ((b.z - a.z) * i) / n }));
    const m = yard?.side.x !== 0 ? kit.oz + (yard?.z ?? 0) - a.z : kit.ox + (yard?.x ?? 0) - a.x;
    const lean = (i: number): number => { const k = Math.min(1, Math.max(0, (BERTH_HALF + EASE - Math.abs((i * 12) - m)) / EASE)); return k * k * (3 - 2 * k); };
    const all = offs.map((o) => -o);
    wideBed(g, points, (i) => Math.min(-main, ...all.map((o) => -main + (Math.min(o, -main) + main) * lean(i))), (i) => Math.max(main, ...all.map((o) => main + (Math.max(o, main) - main) * lean(i))));
    for (const o of [-main, main]) track(kit, shifted(points, () => o));
  }
  const gate = second && !end ? opposite ?? first : first;
  if (!gate) return;
  for (const off of offs) if (off !== 0) {
    track(kit, net.berthLine(ground, gate, off, null, off < 0 ? -main : main));
    // The other main reaches it over the first by a crossover at each end.
    if (!yard.single) {
      const across = net.berthLine(ground, gate, off < 0 ? -main : main, null, off < 0 ? main : -main);
      if (off === offs[0]) { track(kit, across.slice(0, 15)); track(kit, across.slice(-15)); }
    }
  }
}
