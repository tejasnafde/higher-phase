// Follow it back: a shortage as a path over the map, stop by stop, to the act
// that began it. Each kind of link is drawn with a line of its own.
import { focusable, h, type VNode } from '../vnode';
import { at, fixed, glyph, LINK_NAME, PAID_NAME } from './ink';
import { mapAt, mapOf } from './ground';
import type { Ground, Link, LinkKind, Look, Stop, Trace } from './types';

export type Point = [number, number];
/** The points of a bent line, evenly enough spaced for a wave to ride on. */
function bend([x0, y0]: Point, [x1, y1]: Point, by: number): Point[] {
  const [dx, dy] = [x1 - x0, y1 - y0];
  const [cx, cy] = [(x0 + x1) / 2 - dy * by, (y0 + y1) / 2 + dx * by];
  const n = Math.max(2, Math.min(160, Math.round(Math.hypot(dx, dy) / 3)));
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; const u = 1 - t; return [u * u * x0 + 2 * u * t * cx + t * t * x1, u * u * y0 + 2 * u * t * cy + t * t * y1]; });
}
/** A smooth line through some points. */
export function through(p: readonly Point[]): Point[] {
  if (p.length < 3) return p.length === 2 ? bend(p[0]!, p[1]!, 0) : [...p];
  const out: Point[] = [p[0]!];
  for (let i = 0; i + 1 < p.length; i += 1) {
    const [a, b, c, d] = [p[Math.max(0, i - 1)]!, p[i]!, p[i + 1]!, p[Math.min(p.length - 1, i + 2)]!];
    const n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / 3));
    for (let k = 1; k <= n; k += 1) {
      const t = k / n;
      const on = (q: 0 | 1): number => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t * t * t);
      out.push([on(0), on(1)]);
    }
  }
  return out;
}
export const path = (points: readonly Point[]): string => points.map(([x, y], i) => `${i === 0 ? 'M' : 'L'}${fixed(x)} ${fixed(y)}`).join('');
/** Pushed off the line, by a rule of the distance along it. */
function off(points: readonly Point[], by: (along: number, i: number) => number): Point[] {
  let along = 0;
  return points.map(([x, y], i) => {
    const [px, py] = points[Math.max(0, i - 1)]!; const [nx, ny] = points[Math.min(points.length - 1, i + 1)]!;
    along += Math.hypot(x - px, y - py);
    const long = Math.hypot(nx - px, ny - py) || 1; const d = by(along, i);
    return [x - ((ny - py) / long) * d, y + ((nx - px) / long) * d];
  });
}

/** One link as it is drawn: rails with sleepers, a wake, a wire with its masts, a wave, heads in a row, a line signed twice. */
export function linkLines(kind: LinkKind, points: readonly Point[]): VNode[] {
  const line = (cls: string, d: string): VNode => h('path', { class: `link ${cls}`, d });
  switch (kind) {
    case 'track': return [line('sleepers', path(points)), line('core', path(points))];
    case 'sea': return [line('core long', path(points))];
    case 'wire': return [line('core thin', path(off(points, (a) => -Math.abs(Math.sin(a / 9)) * 5))), line('masts', path(points))];
    case 'water': return [line('core', path(off(points, (a) => Math.sin(a / 5) * 5)))];
    case 'people': return [line('heads', path(points))];
    case 'promise': return [line('core thin', path(off(points, () => 4))), line('core thin', path(off(points, () => -4)))];
  }
}

/** The stops from the shortage back to the act. A stop nothing leads to comes last. */
export function inOrder(t: Trace): Stop[] {
  const out: Stop[] = [];
  const see = (id: string): void => {
    const s = t.stops.find((x) => x.id === id);
    if (!s || out.includes(s)) return;
    out.push(s);
    for (const l of t.links) if (l.effect === id) see(l.cause);
  };
  const first = t.stops.find((s) => !t.links.some((l) => l.cause === s.id));
  if (first) see(first.id);
  for (const s of t.stops) if (!out.includes(s)) out.push(s);
  return out;
}

/** The whole way on a line of years, true to scale. */
function years(stops: readonly Stop[], w: number, on: string | null): VNode | null {
  const dated = stops.map((s, n) => ({ s, n })).filter(({ s }) => s.when !== null && Number.isFinite(s.when)) as { s: Stop & { when: number }; n: number }[];
  if (dated.length === 0) return null;
  const from = Math.floor(Math.min(...dated.map((d) => d.s.when)));
  const until = Math.max(from + 1, Math.ceil(Math.max(...dated.map((d) => d.s.when)) + 0.05));
  const x = (when: number): number => 34 + ((when - from) / (until - from)) * (w - 90);
  let last = -Infinity;
  return h('svg', { class: 'years', width: w, height: 62, viewBox: `0 0 ${w} 62`, 'aria-hidden': 'true' },
    h('path.base', { d: `M${fixed(x(from))} 40H${fixed(x(until))}` }),
    ...Array.from({ length: until - from + 1 }, (_, i) => h('g', null, h('path.base', { d: `M${fixed(x(from + i))} 34V46` }), h('text', { x: fixed(x(from + i) + 5), y: 58, class: 'yearname' }, i < until - from ? String(from + i) : ''))),
    ...[...dated].sort((a, b) => a.s.when - b.s.when).map(({ s, n }) => {
      // Two in one season stand side by side and not on top of each other.
      const px = Math.max(x(s.when), last + 25); last = px;
      return h('g', { class: `dot${s.act ? ' act' : ''}${on === `stop:${s.id}` ? ' on' : ''}`, transform: `translate(${fixed(px)} 18)` }, h('rect', { x: -11, y: -12, width: 22, height: 22 }), h('path', { d: 'M0 10V22' }), h('text', { y: 5, 'text-anchor': 'middle' }, String(n + 1)));
    }));
}

function delayOf(l: Link, points: readonly Point[], lit: boolean): VNode {
  const [x, y] = points[Math.floor((points.length - 1) * (l.tell ?? 0.5))]!;
  return h('div', { class: `delay${lit ? ' lit' : ''}`, style: at(x, y) }, h('b', null, l.delay), h('small', null, LINK_NAME[l.kind].toLowerCase()));
}

/** `near` is the enlarged part, drawn by the page to the bounds of `t.inset`. It hangs at the upper right. */
export function traceView(t: Trace, { on, ground }: Look, near: Ground | null = null): VNode {
  const stops = inOrder(t);
  const byId = (id: string): Stop | undefined => stops.find((x) => x.id === id);
  const [nx, ny] = [ground.w - (near?.w ?? 0) - 16, 16];
  const inNear = (s: Stop): boolean => near !== null && s.near === true;
  const wide = (s: Stop): Point => ground.at(s.at);
  /** Where the mark with the number's card is: in the enlarged part for those that crowd. */
  const markOf = (s: Stop): Point => { if (!near || !inNear(s)) return wide(s); const [x, y] = near.at(s.at); return [nx + x, ny + y]; };
  const chosen = stops.find((s) => on === `stop:${s.id}`) ?? null;
  const drawn = t.links.flatMap((l) => {
    const [a, b] = [byId(l.effect), byId(l.cause)];
    if (!a || !b) return [];
    // A link that leaves the crowd is drawn on the wide map, between the true places.
    const small = inNear(a) && inNear(b);
    const [p, q] = small ? [markOf(a), markOf(b)] : [wide(a), wide(b)];
    return [{ l, small, points: l.via ? through([p, ...l.via.map((v) => ground.at(v)), q]) : bend(p, q, l.bend ?? 0.15), lit: chosen !== null && (l.effect === chosen.id || l.cause === chosen.id) }];
  });
  const onWide = stops.filter((s) => !inNear(s) || t.links.some((l) => (l.effect === s.id || l.cause === s.id) && !inNear(byId(l.effect === s.id ? l.cause : l.effect) ?? s)));
  const from = stops.find((s) => s.held) ?? stops[0];
  const lines = (small: boolean): VNode[] => [...drawn.filter((d) => d.small === small).map((d) => h('path.bed', { d: path(d.points) })), ...drawn.filter((d) => d.small === small).map((d) => h('g', { class: d.lit ? 'lit' : '' }, ...linkLines(d.l.kind, d.points),
    // The head points the way the player walks: back, to the cause.
    (() => { const n = Math.floor(d.points.length * 0.8); const [x, y] = d.points[n]!; const [px, py] = d.points[Math.max(0, n - 2)]!; return h('path.way', { d: 'M-9 -9L10 0L-9 9Z', transform: `translate(${fixed(x)} ${fixed(y)}) rotate(${fixed((Math.atan2(y - py, x - px) * 180) / Math.PI)})` }); })()))];
  const square = ([x, y]: Point, s: Stop): VNode => h('rect', { class: `spot${s.act ? ' act' : ''}`, x: fixed(x - 7), y: fixed(y - 7), width: 14, height: 14 });
  const frame = (): VNode[] => {
    if (!near || !t.inset) return [];
    const [west, south, east, north] = t.inset;
    const [x0, y0] = ground.at([west, north]); const [x1, y1] = ground.at([east, south]);
    return [h('path.framed', { d: `M${fixed(x1)} ${fixed(y0)}L${nx} ${ny}M${fixed(x1)} ${fixed(y1)}L${nx} ${ny + near.h}` }), h('rect.framed', { x: fixed(x0), y: fixed(y0), width: fixed(x1 - x0), height: fixed(y1 - y0) }), mapAt(near, nx, ny), h('rect.framed.large', { x: nx, y: ny, width: near.w, height: near.h })];
  };
  // Where stores paid for all of it nobody was hurt, and the picture has no red.
  const spared = stops.every((s) => s.paid === null || s.paid.by === 'reserve');
  return h('section.camp.traceview', { key: 'trace', class: spared ? 'spared' : '' },
    mapOf(ground,
      ...(from ? t.also.map((a) => h('path.also', { d: path(bend(wide(from), ground.at(a.at), -0.16)) })) : []),
      ...lines(false), ...onWide.map((s) => square(wide(s), s)), ...frame(), ...lines(true),
      // A leader runs to the nearest point of the card's edge.
      ...stops.map((s) => { const [x, y] = markOf(s); const cx = x + s.card[0]; return h('path.stem', { d: `M${fixed(x)} ${fixed(y)}L${fixed(Math.max(cx + 6, Math.min(cx + 170, x)))} ${fixed(y + s.card[1] + (s.card[1] < -30 ? 30 : 4))}` }); }),
      ...stops.filter(inNear).map((s) => square(markOf(s), s)),
    ),
    ...drawn.map((d) => delayOf(d.l, d.points, d.lit)),
    ...t.also.map((a, n) => { const [x, y] = ground.at(a.at); const out = x < 14; return h('div', { class: `alsoat${out ? ' edge' : ''}`, style: at(out ? 14 : Math.min(ground.w - 14, x), Math.max(14, Math.min(ground.h - 120, y) - (out ? n * 60 : 0))) }, h('b', null, a.name), h('span', null, a.what)); }),
    ...stops.map((s, n) => {
      const [x, y] = markOf(s);
      return focusable(h('div', { class: `stop cell${s.act ? ' act' : ''}${n === 0 ? ' first' : ''}${s.card[0] < 0 ? ' west' : ''}${on === `stop:${s.id}` ? ' on' : ''}`, style: at(x + s.card[0], y + s.card[1]) },
        h('i', null, String(n + 1)), h('b', null, s.title),
        s.paid ? h('span', { class: `paid p-${s.paid.by}` }, glyph(s.paid.by, 20), s.paid.what) : null),
      { id: `stop:${s.id}`, x: n, y: 0, hint: `${n + 1}. ${s.title}. ${s.paid ? `${PAID_NAME[s.paid.by]}: ${s.paid.what}.` : ''}${s.act ? ' This is where it began.' : ''}` });
    }),
    h('header.title-card', null, h('h2', null, t.title), h('ul.payers', null, ...(['reserve', 'hours', 'need'] as const).map((p) => h('li', null, glyph(p, 20), PAID_NAME[p])))),
    h('div.yearline', null, years(stops, ground.w, on)));
}
