// Tooltips inside tooltips. The open ones are a stack in the model: the first
// hangs on a cell or a figure of the page, each further one on a word of the
// one before. What is pointed at and for how long is told from outside, so a
// test can hold all of it. Nothing here reaches the simulation.
import type { Direction4, Intent } from '../shared/input';
import type { ScreenPoint } from '../shared/view';
import type { Box } from './aside';
import type { Env, Model, Result } from './model';
import { sign, termSign } from './pictograms';
import { explain, refOf } from './reasons';
import { FRAME, pieces, type Piece } from './terms';
import { h, type Focus, type Kid, type VNode } from './vnode';

export interface Tip {
  /** The entry, and which one of its kind. */
  ref: string;
  /** What it hangs on: `f:` and a cell of the page, `t:` and a figure of it, or `m:` and the number of a word in the tooltip before. */
  at: string;
  /** It stays until it is closed. */
  pinned: boolean;
  /** Arrows and stick belong to it, and stand on this word; -1 where it has none. Null while the pointer leads. */
  on: number | null;
}
/** What the pointer is over: a thing on the page, a word of the tooltip `depth` counts to, or, with no `at`, only a tooltip or nothing. */
export interface Over { depth: number; at: string | null; ref: string | null }
export interface Anchor { at: string; ref: string }

/** Seconds the pointer rests before a tooltip opens, where nothing else is set, and is away before it closes. */
export const REST = 0.35;
export const AWAY = 0.5;

/** Every cell and figure of a page, in reading order. One without an entry has a null for it. */
function thingsOf(env: Env, m: Model, root: VNode): { at: string; ref: string | null }[] {
  const out: { at: string; ref: string | null }[] = [];
  const seen = new Map<string, number>();
  const walk = (n: VNode): void => {
    const own = n.attrs['data-t'];
    if (n.focus) out.push({ at: `f:${n.focus.id}`, ref: refOf(env, m, n.focus.id) });
    if (typeof own === 'string') { const k = seen.get(own) ?? 0; seen.set(own, k + 1); out.push({ at: `t:${own}#${k}`, ref: own }); }
    for (const k of n.kids) if (typeof k !== 'string') walk(k);
  };
  walk(root);
  return out;
}
const known = (a: { at: string; ref: string | null }): a is Anchor => a.ref !== null;
/** Everything on a page that can be explained, in reading order. */
export const anchorsOf = (env: Env, m: Model, root: VNode): Anchor[] => thingsOf(env, m, root).filter(known);

const cellIn = (all: readonly Focus[], at: string): Focus | undefined => (at.startsWith('f:') ? all.find((f) => f.id === at.slice(2)) : undefined);
/** The texts of a tooltip cut at their marks, in the order they are printed. */
function textsOf(env: Env, m: Model, tip: Tip, all: readonly Focus[]): { title: string; what: Piece[]; now: Piece[][]; then: Piece[] | null; press: string | null } | null {
  const t = explain(env, m, tip.ref, cellIn(all, tip.at));
  return t && { title: t.title, what: pieces(t.what), now: t.now.map(pieces), then: t.then === null ? null : pieces(t.then), press: t.press };
}
/** The entries that the words of a tooltip open, in order. */
export function marksOf(env: Env, m: Model, tip: Tip, all: readonly Focus[]): string[] {
  const t = textsOf(env, m, tip, all);
  return t ? [t.what, ...t.now, t.then ?? []].flat().flatMap((p) => (typeof p === 'string' ? [] : [p.opens])) : [];
}

/** The stack after the pointer has been somewhere for a while. The same stack when nothing changes. */
export function rest(tips: readonly Tip[], over: Over, time: { rested: number; away: number }, wait = REST): readonly Tip[] {
  const held = tips.reduce((n, t, k) => (t.pinned ? k + 1 : n), 0);
  const stays = over.at !== null && tips[over.depth]?.at === over.at;
  const keep = Math.max(held, Math.min(tips.length, over.depth + (stays ? 1 : 0)));
  if (over.at !== null && over.ref !== null && !stays && over.depth >= held && over.depth <= tips.length && time.rested >= wait) {
    return [...tips.slice(0, over.depth), { ref: over.ref, at: over.at, pinned: false, on: null }];
  }
  return keep < tips.length && time.away >= AWAY ? tips.slice(0, keep) : tips;
}
/** Whether some open tooltip has lost what held it: the pointer is neither in it nor on what it hangs on. */
export const straying = (tips: readonly Tip[], over: Over): boolean => {
  const held = tips.reduce((n, t, k) => (t.pinned ? k + 1 : n), 0);
  return tips.length > Math.max(held, over.depth + (over.at !== null && tips[over.depth]?.at === over.at ? 1 : 0));
};

/** A thing beside the open tooltip that would say the very same words. The tooltip stays where it is, and is not shut and opened again for each of them. */
export function alike(env: Env, m: Model, over: Over, all: readonly Focus[]): Over {
  const open = m.tips[over.depth];
  if (!open || over.at === null || over.ref === null || open.at === over.at) return over;
  const words = (t: Pick<Tip, 'at' | 'ref'>): string => JSON.stringify(textsOf(env, m, { ...t, pinned: false, on: null }, all));
  return words(open) === words({ at: over.at, ref: over.ref }) ? { ...over, at: open.at, ref: open.ref } : over;
}

/** Between a tooltip and what it hangs on there is a gap. Who crosses it, or stops in it, has left neither. */
export function bridged(over: Over, at: ScreenPoint, papers: readonly Box[], gap: number): Over {
  if (over.at !== null || over.depth > 0) return over;
  for (let n = papers.length - 1; n >= 0; n--) {
    const b = papers[n]!;
    if (at.x >= b.left - gap && at.x <= b.right + gap && at.y >= b.top - gap && at.y <= b.bottom + gap) return { depth: n + 1, at: null, ref: null };
  }
  return over;
}

/** What is known of the pointer: how long it has rested on a thing, how long an open tooltip has been left alone, and what is kept quiet. */
export interface Attention {
  over: Over; rested: number; away: number;
  /** Closed or pressed here: nothing opens until the pointer has been elsewhere. */
  quiet: string;
  /** Where the pointer stood when the page changed under it. Nothing opens until it has moved from there. */
  still: ScreenPoint | null;
}
/** Nothing that can be explained. */
export const NOTHING: Over = { depth: 0, at: null, ref: null };
export const attentive = (still: ScreenPoint): Attention => ({ over: NOTHING, rested: 0, away: 0, quiet: '', still });
const nameOf = (o: Over): string => `${o.depth}${o.at}`;
/** A hand that trembles has not moved. */
const TREMBLE = 3;
/** The attention one frame later, with the pointer over something. */
export function attend(was: Attention, over: Over, at: ScreenPoint, tips: readonly Tip[], dt: number): Attention {
  const same = over.at === was.over.at && over.depth === was.over.depth;
  const quiet = nameOf(over) === was.quiet ? was.quiet : '';
  const still = was.still && Math.hypot(at.x - was.still.x, at.y - was.still.y) <= TREMBLE ? was.still : null;
  return { over, quiet, still, rested: quiet !== '' || still !== null ? 0 : (same ? was.rested : 0) + dt, away: straying(tips, over) ? was.away + dt : 0 };
}
/** After a press, or after the tooltips were put away: this thing says nothing until the pointer has been elsewhere. */
export const silenced = (was: Attention, over: Over): Attention => ({ ...was, over, rested: 0, quiet: nameOf(over) });

const set = (m: Model, tips: readonly Tip[], sound: Result['sound'] = 'paper'): Result => ({ model: { ...m, tips }, ...(sound ? { sound } : {}) });
const first = (env: Env, m: Model, a: { at: string; ref: string }, all: readonly Focus[], below: readonly Tip[] = []): Tip => {
  const tip: Tip = { ...a, pinned: true, on: 0 };
  return { ...tip, on: marksOf(env, { ...m, tips: below }, tip, all).length > 0 ? 0 : -1 };
};
export const keyed = (m: Model): boolean => (m.tips[m.tips.length - 1]?.on ?? null) !== null;

/** What an intent does to the tooltips, or null when it is not for them. */
export function tipStep(env: Env, m: Model, i: Intent, page: { root: VNode; all: readonly Focus[]; on: Focus | null }): Result | null {
  const { tips } = m;
  const top = tips[tips.length - 1];
  const { all } = page;
  if (i.type === 'explain') {
    if (top && top.on !== null) return set(m, [], 'back');
    // What the pointer opened is taken over by the keys, and stays.
    if (top) return set(m, [...tips.slice(0, -1).map((t) => ({ ...t, pinned: true })), { ...first(env, m, top, all) }]);
    const list = thingsOf(env, m, page.root).filter((a) => env.seen?.(a.at) ?? true);
    const lit = page.on?.id ?? (m.alert === null ? null : `alert:${m.alert}`);
    // What is lit comes first. Where it has no entry, the next thing on the page that has one.
    const at = lit === null ? env.tipAt?.(env.cursor)?.at : `f:${lit}`;
    const start = list.slice(Math.max(0, list.findIndex((a) => a.at === at))).find(known) ?? list.find(known);
    return start ? set(m, [first(env, m, start, all)]) : { model: m };
  }
  if (!top) return null;
  if (i.type === 'back') return set(m, tips.slice(0, -1).map((t, k) => (k === tips.length - 2 && top.on !== null && t.on === null ? first(env, m, t, all) : t)), 'back');
  if (i.type === 'pointerDown') {
    const over = env.tipAt?.(i.at);
    if (i.button !== 'primary' || !over || over.depth === 0) return null;
    // A press on a word opens it for good, and a press on the paper pins that paper.
    const under = tips.slice(0, over.depth).map((t) => ({ ...t, pinned: true }));
    return set(m, over.at !== null && over.ref !== null ? [...under, { ref: over.ref, at: over.at, pinned: true, on: null }] : [...under, ...tips.slice(over.depth)], over.at !== null ? 'paper' : 'move');
  }
  if (top.on === null) return null;
  const step = (by: number): Result => {
    const n = marksOf(env, m, top, all).length;
    const on = n === 0 ? -1 : Math.max(0, Math.min(n - 1, top.on! + by));
    return on === top.on ? { model: m } : set(m, [...tips.slice(0, -1), { ...top, on }], 'move');
  };
  const way = (d: Direction4): Result => step(d === 'up' || d === 'left' ? -1 : 1);
  switch (i.type) {
    case 'navigate': return way(i.direction);
    case 'snapCursor': return way((['up', 'right', 'down', 'left'] as const)[Math.round((((i.degrees % 360) + 360) % 360) / 90) % 4]!);
    case 'confirm': case 'inspect': {
      const ref = marksOf(env, m, top, all)[top.on];
      return ref === undefined ? { model: m } : set(m, [...tips, first(env, m, { ref, at: `m:${top.on}` }, all, tips)]);
    }
    case 'page': case 'changeScale': {
      const list = anchorsOf(env, m, page.root).filter((a) => env.seen?.(a.at) ?? true);
      const here = list.findIndex((a) => a.at === tips[0]!.at);
      const next = list[(here + i.by + list.length) % Math.max(1, list.length)];
      return next ? set(m, [first(env, m, next, all)]) : { model: m };
    }
    case 'adjust': return { model: m };
    default: return null;
  }
}
/** Intents that leave the tooltips open though they are for something else. */
export const passes = (i: Intent): boolean => ['pointerMove', 'pointerUp', 'pan', 'pause', 'speed', 'advise', 'explain', 'pin'].includes(i.type);

/** The open tooltips, the first one first. One that has nothing to say any more ends the row. */
export function tipViews(env: Env, m: Model, all: readonly Focus[], pointer: boolean): VNode[] {
  const out: VNode[] = [];
  for (const [n, tip] of m.tips.entries()) {
    const t = textsOf(env, m, tip, all);
    if (!t) break;
    let k = 0;
    const open = m.tips[n + 1]?.at;
    const run = (all: readonly Piece[]): Kid[] => all.map((p) => {
      if (typeof p === 'string') return p;
      const at = k++;
      return h('span.term', { 'data-m': at, 'data-r': p.opens, class: `${open === `m:${at}` ? 'open' : ''} ${tip.on === at && n === m.tips.length - 1 ? 'on' : ''}` }, p.words);
    });
    const key = (i: Parameters<Env['label']>[0], word: string): VNode | null => { const name = env.label(i); return name ? h('span', null, h('kbd', null, name), word) : null; };
    const top = n === m.tips.length - 1;
    const pictured = termSign(tip.ref);
    out.push(h('aside.tip', { key: `${tip.at}|${tip.ref}`, 'data-tip': n, role: 'tooltip', class: tip.pinned ? 'pinned' : '' },
      h('h4', null, pictured === null ? null : sign(pictured), h('span', null, t.title)), h('p', null, ...run(t.what)),
      t.now.length === 0 ? null : h('div.cause', null, h('b', null, FRAME.why), h('ul', null, ...t.now.map((x) => h('li', null, ...run(x))))),
      t.then === null && t.press === null ? null : h('div.effect', null, h('b', null, FRAME.then), t.then === null ? null : h('p', null, ...run(t.then)), t.press === null ? null : h('p', null, t.press)),
      !top ? null : h('p.keys', null, tip.on === null ? pointer && !tip.pinned ? key('explain', FRAME.hold) : key('back', FRAME.close) : [tip.on < 0 ? null : key('navigate', FRAME.move), tip.on < 0 ? null : key('confirm', FRAME.open), n === 0 ? key('page', FRAME.turn) : null, key('back', FRAME.close)])));
  }
  return out;
}
