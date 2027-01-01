// What every side panel is made of, so that they all read alike: its name and
// one number on top, rows that open or do something, and the way out at the foot.
import type { Kid, VNode, Focus } from '../vnode';
import { h } from '../vnode';
import { away, picks, press, lister, type Option } from '../controls';
import { closePanel, type Model, type Result } from '../model';
import { sign, type Sign } from '../pictograms';

/** What it is called and what it is; then its picture beside the one number that matters most here. */
export const head = (what: Sign, name: string, is: Kid, number: Kid): VNode => h('header', null, h('h2', null, name), h('p.small', null, is), h('div.onething', null, h('span.face', null, sign(what)), number));
/** One number and what it counts, with as many symbols where they can be counted. */
export const key = (number: Kid, word: string, drawn: VNode | null = null, trouble = false, ref: string | null = null): VNode => h('div.state', { 'data-t': ref, class: trouble ? 'bad' : null }, h('p', null, h('b', null, trouble ? sign('warn') : null, number), h('span.small', null, word)), drawn);
/** Where there is no one number, a few words beside the picture. */
export const note = (...words: Kid[]): VNode => h('div.state.says', null, h('div', null, ...words));

/** A side panel. What it is stands on top, and its last row stays in sight. */
export const side = (name: string, kind: string, ...kids: Kid[]): VNode => h(`div.panel.first.side${kind ? `.${kind}` : ''}`, { key: name }, ...kids);
/** The way out, lower left, and beside it whatever else the foot has to hold. */
export const ends = (on: string | null, y = 95, beside: Kid = null, word = 'Close', confirm: (m: Model) => Result = closePanel): VNode => h('div.ends', null, away(word, { id: 'close', x: 0, y, confirm }, on), beside);
/** The name of a part. */
export const part = (words: Kid, ref: string | null = null, count: Kid = null): VNode => h('h4.part', { 'data-t': ref }, h('span', null, words), count);

/** A plate across the panel: a picture, what it is, a smaller line under it, and a number at the end. */
export function row(what: Sign | null, name: Kid, focus: Focus, on: string | null, look: { small?: Kid; end?: Kid; goes?: boolean; off?: string | null; chosen?: boolean } = {}): VNode {
  const { small, end, goes, off, chosen } = look;
  return press([h('span.what', null, h('b', null, name), small ? h('small', null, small) : null), end === undefined || end === null ? null : h('span.end', null, end)], focus, on, { sign: what, kind: 'full', ...(goes ? { goes } : {}), ...(off ? { off } : {}), ...(chosen === undefined ? {} : { chosen }) });
}
/** A fact with its picture. It cannot be pressed, so it has no plate. */
export const fact = (what: Sign, words: Kid, number: Kid = null, kind = ''): VNode => h(`p.fact${kind ? `.${kind}` : ''}`, null, sign(what), h('span', null, words), number === null ? null : h('b', null, number));
/** Something is wrong here: the triangle as well as the red. */
export const trouble = (...words: Kid[]): VNode => fact('warn', words, null, 'warn');

/** A few named things in sight, or a list where there are more than five. */
export const choose = <T>(label: string | null, options: readonly Option<T>[], now: T, at: { id: string; x: number; y: number }, set: (m: Model, value: T) => Result, on: string | null, place: string): VNode =>
  (options.length > 5 ? lister(label ?? '', options, now, { ...at, place }, set, on) : picks(label, options, now, at, set, on));
