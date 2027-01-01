// The inks and marks the campaign's pictures share. Every ink has a pattern of
// its own, so that no two are told apart by colour alone.
import { h, type Kid, type VNode } from '../vnode';
import type { Kind, LinkKind, Payer, Use } from './types';

export const fixed = (n: number): string => (Number.isFinite(n) ? String(Math.round(n * 10) / 10) : '0');
export const real = (n: number | null | undefined): number => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : 0);

const QUARTER = ['', '\u00bc', '\u00bd', '\u00be'];
/** Hours to the nearest quarter: 6, 6 and a half as one sign, 0. */
export function hrs(n: number): string {
  const q = Math.round(real(n) * 4);
  const whole = Math.floor(q / 4);
  return q === 0 ? '0' : `${whole > 0 ? whole : ''}${QUARTER[q % 4]}`;
}
export const hourWord = (n: number): string => (Math.round(real(n) * 4) / 4 > 1 ? 'hours' : 'hour');

export const KIND_NAME: Record<Kind, string> = { paid: 'Paid work', unpaid: 'Unpaid work', travel: 'Travel', council: 'Council', study: 'Study', rest: 'Rest', sleep: 'Sleep' };
export const USE_NAME: Record<Use, string> = { rest: 'Rest', building: 'Building', learning: 'Learning', governing: 'Governing' };
export const LINK_NAME: Record<LinkKind, string> = { track: 'By track', sea: 'By sea', wire: 'By wire', water: 'By water', people: 'By people', promise: 'By a promise' };
export const PAID_NAME: Record<Payer, string> = { reserve: 'A store paid', hours: 'Hours paid', need: 'A need unmet' };

/** The patterns, once on each page that uses them. */
export function inks(): VNode {
  const pat = (id: string, w: number, ht: number, ground: string, ...kids: VNode[]): VNode => h('pattern', { id: `ink-${id}`, width: w, height: ht, patternUnits: 'userSpaceOnUse' }, h('rect', { width: w, height: ht, fill: ground }), ...kids);
  const ink = '#11161c';
  return h('svg', { class: 'inks', width: 0, height: 0, 'aria-hidden': 'true' }, h('defs', null,
    pat('unpaid', 7, 7, '#d8d8d0', h('path', { d: 'M-2 9L9 -2M-2 2L2 -2M5 9L9 5', stroke: ink, 'stroke-width': 3 })),
    pat('travel', 7, 7, '#d8d8d0', h('circle', { cx: 3.5, cy: 3.5, r: 1.5, fill: ink })),
    pat('study', 6, 6, '#f2b544', h('path', { d: 'M0 3H6', stroke: ink, 'stroke-width': 1.6 })),
    pat('council', 9, 9, '#21634d', h('path', { d: 'M4.5 1.5V7.5M1.5 4.5H7.5', stroke: '#e6e5dc', 'stroke-width': 1.7 })),
    pat('land', 4, 4, '#262e34', h('path', { d: 'M0 2H4', stroke: '#313a40', 'stroke-width': 1 })),
  ));
}

/** The hour as an angle: noon at the top, midnight at the foot, as the sun has it. */
export const byHour = (hour: number): number => ((hour - 12) / 24) * 2 * Math.PI;

/** A piece of a ring between two angles, measured clockwise from the top. */
export function sector(cx: number, cy: number, inner: number, outer: number, from: number, to: number): string {
  // A whole turn has no two ends for an arc to join, so it is drawn as two halves.
  if (to - from > 2 * Math.PI - 0.001) return `${sector(cx, cy, inner, outer, from, from + Math.PI)}${sector(cx, cy, inner, outer, from + Math.PI, from + 2 * Math.PI - 0.002)}`;
  const end = to;
  const big = end - from > Math.PI ? 1 : 0;
  const p = (r: number, a: number): string => `${fixed(cx + Math.sin(a) * r)} ${fixed(cy - Math.cos(a) * r)}`;
  if (inner <= 0) return `M${fixed(cx)} ${fixed(cy)}L${p(outer, from)}A${outer} ${outer} 0 ${big} 1 ${p(outer, end)}Z`;
  return `M${p(outer, from)}A${outer} ${outer} 0 ${big} 1 ${p(outer, end)}L${p(inner, end)}A${inner} ${inner} 0 ${big} 0 ${p(inner, from)}Z`;
}

export const swatch = (kind: string): VNode => h('svg', { class: 'swatch', width: 26, height: 20, 'aria-hidden': 'true' }, h('rect', { class: `k-${kind}`, x: 1, y: 1, width: 24, height: 18 }));

/** Marks on a field of 24 by 24. One ink, no outline, so that they hold at any size. */
const MARKS = {
  rest: 'M3 5h3v8h12V9h3v11h-3v-3H6v3H3zM8 8h6v4H8z',
  building: 'M2 4h9v5H2zM13 4h9v5h-9zM2 11h4v5H2zM8 11h8v5H8zM18 11h4v5h-4zM2 18h9v4H2zM13 18h9v4h-9z',
  learning: 'M2 5c4-1 7 0 9 2v13c-2-2-5-3-9-2zM22 5c-4-1-7 0-9 2v13c2-2 5-3 9-2z',
  governing: 'M6 2h3v9h9v11h-3v-7H9v7H6z',
  reserve: 'M8 2h8l-2 4c5 3 7 7 7 11 0 4-3 5-9 5s-9-1-9-5c0-4 2-8 7-11z',
  hours: 'M12 2a10 10 0 1 0 .01 0zM11 5h2v6.4l4.3 2.6-1 1.7L11 12.6z',
  need: 'M2 10h20c0 6-3 9-6 10v2H8v-2c-3-1-6-4-6-10zM5 12c.6 3 2 5 4.500 6h5c2.500-1 3.900-3 4.500-6z',
  person: 'M12 2a3.500 3.500 0 1 0 .01 0zM7 10h10v7h-2v6H9v-6H7z',
  tram: 'M3 6h18v12H3zM5 8v5h4V8zM10 8v5h4V8zM15 8v5h4V8zM5 19h4v3H5zM15 19h4v3h-4zM11 2h2v4h-2z',
  track: 'M5 2h3v20H5zM16 2h3v20h-3zM2 4h20v2H2zM2 11h20v2H2zM2 18h20v2H2z',
  well: 'M4 12h16v10H4zM3 3h18v2H3zM5 5h2v7H5zM17 5h2v7h-2zM11 5h2v3h-2zM9.500 8h5v3h-5z',
  machine: 'M2 16h20v5H2zM4 7h7v9H4zM13 11h7v3h-7zM6 3h3v4H6z',
} as const;
export type Mark = keyof typeof MARKS;
export const markPath = (m: Mark): string => MARKS[m];
export const glyph = (m: Mark, size = 24, extra = ''): VNode => h('svg', { class: `mark-${m} glyph ${extra}`, width: size, height: size, viewBox: '0 0 24 24', 'aria-hidden': 'true' }, h('path', { d: MARKS[m], 'fill-rule': 'evenodd' }));
/** The same inside a drawing. */
export const stamp = (m: Mark, x: number, y: number, size: number, cls = ''): VNode => h('path', { class: `glyph ${cls}`, d: MARKS[m], 'fill-rule': 'evenodd', transform: `translate(${fixed(x)} ${fixed(y)}) scale(${size / 24})` });

export const at = (x: number, y: number, extra = ''): string => `left:${fixed(x)}px;top:${fixed(y)}px;${extra}`;
export const words = (x: number, y: number, cls: string, anchor: 'start' | 'middle' | 'end', ...kids: Kid[]): VNode => h('text', { class: cls, x: fixed(x), y: fixed(y), 'text-anchor': anchor }, ...kids);
