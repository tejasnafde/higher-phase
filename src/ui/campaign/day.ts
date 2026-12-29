// One group's day as a clock face, 2030 beside now. Two treatments:
// "hours" lays the day out as it is lived, "wedge" gathers it into work, free time and sleep.
import { focusable, h, type VNode } from '../vnode';
import { at, byHour, fixed, hourWord, hrs, KIND_NAME, real, sector, swatch, words } from './ink';
import { mapOf } from './ground';
import { KINDS, type Day, type DayOf, type GroupDay, type Kind, type Look } from './types';

export type Treatment = 'hours' | 'wedge';
export const WORK: readonly Kind[] = ['paid', 'unpaid', 'travel'];
const FREE: readonly Kind[] = ['council', 'study', 'rest'];
const FULL = 24;

export const hoursOf = (d: Day | null, ...kinds: readonly Kind[]): number => (d?.parts ?? []).reduce((n, p) => n + (kinds.includes(p.kind) ? real(p.hours) : 0), 0);
export const workOf = (d: Day | null): number => hoursOf(d, ...WORK);

/**
 * The day as pieces that fill the face exactly. Hours nobody reported are a
 * piece of their own; a report of more than 24 is drawn to fit and says so.
 */
export function pieces(d: Day | null): { kind: Kind | 'unknown'; from: number; hours: number; what?: string }[] {
  const start = Number.isFinite(d?.from) ? d!.from : 0;
  const parts = (d?.parts ?? []).filter((p) => real(p.hours) > 0);
  const total = parts.reduce((n, p) => n + p.hours, 0);
  const fit = total > FULL ? FULL / total : 1;
  const out: ReturnType<typeof pieces> = [];
  let hour = start;
  for (const p of parts) { out.push({ kind: p.kind, from: hour, hours: p.hours * fit, ...(p.what ? { what: p.what } : {}) }); hour += p.hours * fit; }
  const missing = FULL - Math.min(FULL, total);
  if (missing > 0.01) out.push({ kind: 'unknown', from: hour, hours: missing });
  return out;
}

/** What is wrong with a report, in words, or nothing. */
function doubt(d: Day | null): string | null {
  if (!d || d.parts.length === 0) return 'Not counted';
  const total = d.parts.reduce((n, p) => n + real(p.hours), 0);
  return Math.abs(total - FULL) < 0.02 ? null : `The report adds up to ${hrs(total)} hours`;
}

const lit = (kind: string, only: Kind | null): string => (only !== null && only !== kind ? ' dim' : '');

/** The day as it is lived, on one ring. */
function ring(d: Day | null, cx: number, cy: number, inner: number, outer: number, only: Kind | null): VNode[] {
  return pieces(d).map((p) => h('path', { class: `part k-${p.kind}${lit(p.kind, only)}`, d: sector(cx, cy, inner, outer, byHour(p.from), byHour(p.from + p.hours)) }));
}

/** A face: the longer day on the wide ring, the other on the narrow one inside it. */
function face(days: readonly DayOf[], year: 'then' | 'now', r: number, only: Kind | null, big: boolean): VNode[] {
  const two = days.length > 1;
  const wide: [number, number] = two ? [r * 0.7, r] : [r * 0.58, r];
  const out = days.slice(0, 2).flatMap((d, n) => ring(d[year], 0, 0, ...(n === 0 ? wide : [r * 0.48, r * 0.66] as [number, number]), only));
  if (big) {
    // The hours stand close to the ring; what is done in them is written outside.
    for (let hour = 0; hour < 24; hour += 1) {
      const a = byHour(hour); const long = hour % 6 === 0;
      out.push(h('path.tick', { d: `M${fixed(Math.sin(a) * (r + 3))} ${fixed(-Math.cos(a) * (r + 3))}L${fixed(Math.sin(a) * (r + (long ? 12 : 7)))} ${fixed(-Math.cos(a) * (r + (long ? 12 : 7)))}`, 'stroke-width': long ? 3 : 1.5 }));
    }
    out.push(words(0, -r - 16, 'hour', 'middle', 'noon'), words(0, r + 27, 'hour', 'middle', 'midnight'));
    if (two) days.slice(0, 2).forEach((d, n) => out.push(words(0, n === 0 ? -9 : 27, 'inhole', 'middle', `${d.who} `, h('tspan', { class: 'figure' }, hrs(workOf(d[year]))))));
    else if (days[0]) out.push(words(0, 12, 'figure lone', 'middle', hrs(workOf(days[0][year]))));
    if (days.length > 0) out.push(words(0, two ? -r * 0.48 + 26 : 34, 'hour', 'middle', two ? 'Work' : 'hours of work'));
  }
  return out;
}

/** Names written round the outside of the ring, each along its own hours, and right way up in the lower half too. */
function callouts(d: Day | null, r: number, only: Kind | null, name: string): VNode[] {
  return pieces(d).filter((p) => p.what).flatMap((p, n) => {
    const mid = byHour(p.from + p.hours / 2); const low = Math.cos(mid) < 0;
    // A long name may run past its own hours, never past a third of the face.
    const [a, b] = [mid - 1.05, mid + 1.05]; const R = r + (low ? 43 : 31);
    const point = (x: number): string => `${fixed(Math.sin(x) * R)} ${fixed(-Math.cos(x) * R)}`;
    const id = `along-${name}-${n}`;
    return [h('path', { id, fill: 'none', d: low ? `M${point(b)}A${R} ${R} 0 0 0 ${point(a)}` : `M${point(a)}A${R} ${R} 0 0 1 ${point(b)}` }),
      h('text', { class: `callout${lit(p.kind, only)}`, 'text-anchor': 'middle' }, h('textPath', { href: `#${id}`, startOffset: '50%' }, p.what!))];
  });
}

/** The day gathered: work runs clockwise from the top, sleep the other way, and what is left open between them is free. */
function gathered(d: Day | null, inner: number, outer: number, only: Kind | null): VNode[] {
  const order: Kind[] = [...WORK, ...FREE, 'sleep'];
  const day = pieces(d);
  const sums = order.map((kind) => ({ kind: kind as Kind | 'unknown', hours: day.filter((p) => p.kind === kind).reduce((n, p) => n + p.hours, 0) }));
  sums.splice(WORK.length + FREE.length, 0, { kind: 'unknown', hours: day.filter((p) => p.kind === 'unknown').reduce((n, p) => n + p.hours, 0) });
  let a = 0;
  return sums.filter((s) => s.hours > 0).map((s) => {
    const from = a; a += (s.hours / FULL) * 2 * Math.PI;
    return h('path', { class: `part k-${s.kind}${lit(s.kind, only)}`, d: sector(0, 0, inner, outer, from, a) });
  });
}

/** 2030 is the core, now is the ring round it. The hand stands where work ended in 2030. */
function wedge(d: DayOf, r: number, only: Kind | null, big: boolean): VNode[] {
  const core = r * 0.52;
  const [was, is] = [workOf(d.then), workOf(d.now)];
  const [a, b] = [was, is].map((n) => (Math.min(FULL, n) / FULL) * 2 * Math.PI) as [number, number];
  const out = [...gathered(d.then, 0, core, only), ...gathered(d.now, core + (big ? 5 : 2), r, only)];
  if (d.then) out.push(h('path.handline', { d: `M0 0L${fixed(Math.sin(a) * (r + (big ? 16 : 3)))} ${fixed(-Math.cos(a) * (r + (big ? 16 : 3)))}`, 'stroke-width': big ? 5 : 3 }));
  if (!big || !d.then || !d.now) return out;
  const change = was - is;
  if (Math.abs(change) >= 0.25) {
    const [lo, hi] = change > 0 ? [b, a] : [a, b];
    out.push(h('path', { class: change > 0 ? 'gain' : 'gain lost', d: sector(0, 0, r + 6, r + 14, lo, hi) }));
    // In the corner below the face, where a circle leaves room and the open part of the day lies.
    out.push(words(r * 0.74, r * 0.93, `freed${change > 0 ? '' : ' lost'}`, 'start', hrs(Math.abs(change))), words(r * 0.74, r * 0.93 + 20, 'hour', 'start', change > 0 ? `${hourWord(change)} free` : `${hourWord(-change)} longer`));
  }
  return out;
}

/** The small picture, for beside a region on the map. */
export function smallDay(g: GroupDay, how: Treatment, r = 30): VNode {
  const pad = 4;
  if (how === 'wedge') {
    const d = g.days[0];
    return h('svg', { class: 'day small', width: (r + pad) * 2, height: (r + pad) * 2, viewBox: `${-r - pad} ${-r - pad} ${(r + pad) * 2} ${(r + pad) * 2}`, 'aria-hidden': 'true' }, ...(d ? wedge(d, r, null, false) : []));
  }
  const one = (year: 'then' | 'now', x: number): VNode => h('g', { transform: `translate(${x} ${r + pad})` }, ...face(g.days.slice(0, 1), year, r, null, false));
  return h('svg', { class: 'day small', width: r * 4 + pad * 3, height: (r + pad) * 2, viewBox: `0 0 ${r * 4 + pad * 3} ${(r + pad) * 2}`, 'aria-hidden': 'true' }, one('then', r + pad), one('now', r * 3 + pad * 2));
}

/** The large picture. `width` is the room it has. */
export function largeDay(g: GroupDay, how: Treatment, width: number, height: number, only: Kind | null): VNode {
  const half = width / 2;
  const lone = how === 'wedge' && g.days.length < 2;
  const r = Math.max(60, Math.min((lone ? half : half / 2) - (how === 'wedge' ? 26 : 50), height / 2 - (how === 'wedge' ? 26 : 50)));
  const cy = height / 2;
  const kids = how === 'wedge'
    ? g.days.slice(0, 2).map((d, n) => h('g', { transform: `translate(${fixed(lone ? half : half * (n + 0.5))} ${fixed(cy)})` }, ...wedge(d, r, only, true)))
    : (['then', 'now'] as const).map((year, n) => h('g', { transform: `translate(${fixed(half * (n + 0.5))} ${fixed(cy)})` }, ...face(g.days, year, r, only, true), ...callouts(g.days[0]?.[year] ?? null, r, only, year)));
  const said = g.days.map((d) => `${d.who}: ${hrs(workOf(d.then))} hours of work in 2030, ${hrs(workOf(d.now))} in ${g.year}`).join('. ');
  return h('svg', { class: `day large ${how}`, width, height, viewBox: `0 0 ${width} ${height}`, role: 'img', 'aria-label': said }, ...kids);
}

/** How the day has changed, as a plain sentence. */
export function daySays(g: GroupDay): string {
  const d = g.days[0];
  if (!d?.then || !d.now) return 'Nobody has counted this day yet.';
  const change = workOf(d.then) - workOf(d.now);
  const who = g.days.length > 1 ? `${d.who[0]!.toUpperCase()}${d.who.slice(1)} work` : 'They work';
  return Math.abs(change) < 0.25 ? `${who} as long as in 2030` : `${who} ${hrs(Math.abs(change))} ${hourWord(Math.abs(change))} ${change > 0 ? 'less' : 'more'} a day`;
}

/** Small faces stand on their places, and slide down where two would cover each other. */
export function apart(spots: readonly [number, number][], w: number, high: number, room: number): [number, number][] {
  const out: [number, number][] = [];
  const order = spots.map((_, i) => i).sort((a, b) => spots[a]![1] - spots[b]![1]);
  const laid: [number, number][] = [];
  for (const i of order) {
    const x = Math.max(w / 2 + 8, Math.min(room - w / 2 - 14, spots[i]![0]));
    let y = Math.max(high / 2 + 8, spots[i]![1]);
    for (const [ox, oy] of laid) if (Math.abs(ox - x) < w + 8 && Math.abs(oy - y) < high + 10) y = oy + high + 10;
    laid.push([x, y]); out[i] = [x, y];
  }
  return out;
}

export function dayView(groups: readonly GroupDay[], chosen: string, how: Treatment, { on, ground }: Look): VNode {
  const g = groups.find((x) => x.id === chosen) ?? groups[0];
  const width = Math.round(Math.min(1100, ground.w * 0.71));
  const only = on?.startsWith('kind:') ? (on.slice(5) as Kind) : null;
  if (!g) return h('section.camp.dayview', { key: 'day' }, mapOf(ground), h('p.empty', null, 'No group has been counted yet.'));
  const doubts = [...new Set(g.days.flatMap((d) => [doubt(d.then), doubt(d.now)]))].filter((x) => x !== null);
  const spots = groups.map((x) => ground.at(x.at));
  const plates = apart(spots, how === 'wedge' ? 104 : 146, how === 'wedge' ? 108 : 94, ground.w - width);
  return h('section.camp.dayview', { key: 'day' },
    mapOf(ground, ...spots.map(([x, y], n) => h('path.stem', { d: `M${fixed(x)} ${fixed(y)}L${fixed(plates[n]![0])} ${fixed(plates[n]![1])}` })), ...spots.map(([x, y]) => h('rect.spot', { x: fixed(x - 6), y: fixed(y - 6), width: 12, height: 12 }))),
    ...groups.map((x, n) => {
      const [px, py] = plates[n]!;
      return focusable(h('div', { class: `plate cell${x.id === g.id ? ' chosen' : ''}${on === `group:${x.id}` ? ' on' : ''}`, style: at(px, py) }, smallDay(x, how, how === 'wedge' ? 38 : 30), h('b', null, x.place)),
        { id: `group:${x.id}`, x: n, y: Math.round(py / 10), hint: `${x.name}, ${x.place}. ${daySays(x)}.` });
    }),
    h('div.sheetlet', { style: `width:${width}px` },
      h('header', null, h('h2', null, g.name), h('p', null, daySays(g))),
      how === 'hours' ? h('div.years', null, h('b', null, '2030'), h('b', null, String(g.year)))
        : h('div.years', null, ...(g.days.length > 1 ? g.days.map((d) => h('b.who', null, d.who)) : [h('b.who', null, 'everyone')])),
      largeDay(g, how, width - 48, Math.max(260, ground.h - 262), only),
      how === 'wedge' ? h('p.core', null, `The inner disc is 2030. The outer ring is ${g.year}.`) : null,
      doubts.length > 0 ? h('p.doubt', null, `${doubts.join('. ')}.`) : null,
      h('ul.kinds', null, ...KINDS.map((k, n) => focusable(h('li', { class: `cell${on === `kind:${k}` ? ' on' : ''}` }, swatch(k), h('span', null, KIND_NAME[k]),
        h('small', null, h('s', null, hrs(hoursOf(g.days[0]?.then ?? null, k))), h('b', null, hrs(hoursOf(g.days[0]?.now ?? null, k))))),
      { id: `kind:${k}`, x: 100 + n, y: 200, hint: `${KIND_NAME[k]}, hours a day. ${g.days.map((d) => `${d.who[0]!.toUpperCase()}${d.who.slice(1)} ${hrs(hoursOf(d.then, k))} in 2030, ${hrs(hoursOf(d.now, k))} now`).join('. ')}.` }))),
    ));
}
