// The controls of docs/UI.md. What can be pressed is a plate with a lip under it;
// what cannot is flat. dev/ui.html shows each of them in each state.
import type { Model, Result } from './model';
import { sign, type Sign } from './pictograms';
import { focusable, h, type Focus, type Kid, type VNode } from './vnode';
import { cell } from './views/parts';

export interface Look { sign?: Sign | null; /** The one that holds now. */ chosen?: boolean; /** Why it cannot be used. It can still be pointed at, and says so. */ off?: string | null; kind?: string; /** It leads to another place and changes nothing. */ goes?: boolean }

/** Anything that can be pressed. */
export function press(word: Kid, focus: Focus, on: string | null, look: Look = {}): VNode {
  const { sign: what, chosen, off, kind, goes } = look;
  return cell(`div.press${kind ? `.${kind}` : ''}`, { role: 'button', class: `${chosen ? 'chosen' : ''}${off ? ' off' : ''}${goes ? ' go' : ''}`.trim() || null, 'aria-disabled': off ? 'true' : null, 'aria-pressed': chosen === undefined ? null : String(chosen) },
    off ? { ...focus, hint: off } : focus, on, what ? sign(what) : null, word === null ? null : h('span', null, word), goes && kind !== 'away' ? h('i.chev', null) : null);
}
/** The one thing a screen is for. It points onward, and stands in the lower right corner. */
export const goal = (word: Kid, focus: Focus, on: string | null): VNode => press(word, focus, on, { kind: 'goal' });
/** The way out, in the lower left corner. */
export const away = (word: Kid, focus: Focus, on: string | null): VNode => press(word, focus, on, { sign: 'back', kind: 'away', goes: true });

export interface Option<T> { value: T; word: Kid; sign?: Sign | null; off?: string | null; hint?: string }
/** A few named things, all in sight. Each is a cell of its own: `id:0`, `id:1`. */
export function picks<T>(label: string | null, options: readonly Option<T>[], now: T, at: { id: string; x: number; y: number }, set: (m: Model, value: T) => Result, on: string | null): VNode {
  return h('div.picks', { role: 'radiogroup', 'aria-label': label }, label ? h('span.small', null, label) : null,
    h('div', null, ...options.map((o, n) => press(o.word, { id: `${at.id}:${n}`, x: at.x + n, y: at.y, ...(o.hint ? { hint: o.hint } : {}), confirm: (m) => set(m, o.value) }, on, { sign: o.sign ?? null, chosen: o.value === now, off: o.off ?? null }))));
}

/** Yes or no. */
export function toggle(label: string, yes: boolean, focus: Omit<Focus, 'confirm' | 'adjust'>, set: (m: Model, yes: boolean) => Result, on: string | null): VNode {
  const turn = (m: Model): Result => set(m, !yes);
  return cell('div.press.toggle', { role: 'switch', 'aria-checked': String(yes) }, { ...focus, confirm: turn, adjust: turn }, on, h('span', null, label), h('i', { class: yes ? 'yes' : 'no' }), h('b', null, yes ? 'On' : 'Off'));
}

/** An amount between its two steps. Nothing else has a minus and a plus. */
export function amount(label: Kid, value: Kid, focus: Focus, on: string | null, what: Sign | null = null): VNode {
  const n = h('div.amount', { role: 'spinbutton', class: `cell${on === focus.id ? ' on' : ''}` }, what ? sign(what) : null, h('span', null, label),
    h('span.stepper', null, h('i.press', { 'data-step': -1 }, '\u2212'), h('b', null, value), h('i.press', { 'data-step': 1 }, '+')));
  return focusable(n, focus);
}

/** Many named things: a plate with the one that holds, and the list while the focus is in it. Its cells are `id` and `id:0`, `id:1`. */
export function lister<T>(label: string, options: readonly Option<T>[], now: T, at: { id: string; x: number; y: number; place: string }, set: (m: Model, value: T) => Result, on: string | null): VNode {
  const open = on?.startsWith(`${at.id}:`) ?? false;
  const held = Math.max(0, options.findIndex((o) => o.value === now));
  const to = (m: Model, id: string): Model => ({ ...m, focus: { ...m.focus, [at.place]: id } });
  const top = options[held]!;
  return h('div.lister', { class: open ? 'open' : null }, h('span.small', null, label),
    press([top.word, h('i.down', null)], { id: at.id, x: at.x, y: at.y, confirm: (m) => ({ model: to(m, `${at.id}:${held}`), sound: 'paper' }) }, on, { sign: top.sign ?? null, kind: 'holds' }),
    open ? h('div.options', null, ...options.map((o, n) => press(o.word, { id: `${at.id}:${n}`, x: at.x, y: at.y + (n + 1) / 100, ...(o.hint ? { hint: o.hint } : {}), confirm: (m) => { const r = set(m, o.value); return { ...r, model: to(r.model, at.id) }; } }, on, { sign: o.sign ?? null, chosen: o.value === now, off: o.off ?? null }))) : null);
}

/** Symbol, number, word. Flat; inside a plate when it opens something. */
export const figure = (what: Sign, number: Kid, word: Kid, trouble: Kid = null): VNode =>
  h('span.figure', { class: trouble ? 'bad' : null }, sign(what), h('b', null, number), h('span.small', null, word), trouble ? tag('warn', trouble) : null);

/** A state in a word. Red is for trouble and compulsion, green for what is sound. It is never pressed. */
export const tag = (what: Sign | null, word: Kid, kind: 'bad' | 'sound' | 'plain' = 'bad'): VNode => h(`span.tag.${kind}`, null, what ? sign(what) : null, h('span', null, word));

/** A number as it is and as it would be. It stands where one decides, before anything is sent. */
export const becomes = (what: Sign, from: Kid, to: Kid, name: string, worse = false): VNode =>
  h('span.becomes', { class: worse ? 'bad' : null, 'aria-label': name }, sign(what), h('b', null, from), h('i', { 'aria-label': 'becomes' }), h('b', null, to), h('span.small', null, name));

/** What to do now: a symbol, one action, its place or its reason, and the ways to ask about it. */
export function task(what: Sign, action: string, under: string | null, asks: Kid): VNode {
  return h('aside.task', { key: `task:${action}`, role: 'status' }, sign(what), h('div', null, h('b', null, action), under ? h('span.small', null, under) : null, h('div.row', null, asks)));
}
