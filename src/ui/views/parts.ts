// Pieces that several sheets share.
import type { PlanningAct } from '../../shared/commands';
import { add, fx, type Fixed } from '../../shared/fixed';
import { putOnDesk } from '../desk';
import { deskOf } from '../look';
import { command, refuse, type Game, type Model, type Result } from '../model';
import { focusable, h, type Focus, type Kid, type VNode } from '../vnode';

/** Lays a change on the desk. Nothing is sent. */
export function lay(m: Model, env: Game, act: PlanningAct, notice: string | null = null): Result {
  if (env.seat === null) return refuse(m, 'You are watching. Only a delegation can change things.');
  if (env.state.clock.phase === 'ended') return refuse(m, 'The game is over.');
  const next = putOnDesk(env.state, env.scenario, deskOf(m), command(env, act) as Extract<ReturnType<typeof command>, PlanningAct>);
  const desks = m.desk === 0 ? [next, m.desks[1]] as const : [m.desks[0], next] as const;
  return { model: { ...m, desks, notice, warnedStage: null }, sound: 'move' };
}

/** A number changed by steps, held between limits. */
export function stepped(value: Fixed, steps: number, large: boolean, small: number, coarse: number, low = 0, high = Infinity): Fixed {
  const next = add(value, fx(steps * (large ? coarse : small)));
  return Math.max(low, Math.min(high, next)) as Fixed;
}

/** A cell with an action. `on` marks the one in focus. */
export function cell(tag: string, attrs: Parameters<typeof h>[1], focus: Focus, on: string | null, ...kids: Kid[]): VNode {
  // With a pointer, a number is changed by the two steps that show while it is in focus.
  const steps = on === focus.id && focus.adjust ? h('span.steps', { 'aria-hidden': 'true' }, h('i', { 'data-step': -1 }, '\u2212'), h('i', { 'data-step': 1 }, '+')) : null;
  const n = h(tag, attrs, ...kids, steps);
  n.attrs['class'] = [n.attrs['class'], 'cell', on === focus.id ? 'on' : ''].filter(Boolean).join(' ');
  return focusable(n, focus);
}

/** A button as a printed line: a word, underlined by its frame when in focus. */
export function button(word: Kid, focus: Focus, on: string | null, kind = ''): VNode {
  return cell(`div.button${kind ? `.${kind}` : ''}`, { role: 'button' }, focus, on, word);
}

/** A labelled value that steps left and right through choices or numbers. */
export function setting(label: string, value: Kid, focus: Focus, on: string | null, extra = ''): VNode {
  return cell(`div.setting${extra}`, null, focus, on, h('span.setting-label', null, label), h('span.setting-value', null, value));
}

export const next = <T>(all: readonly T[], now: T, steps: number): T => {
  const at = all.indexOf(now);
  return all[(((at < 0 ? 0 : at) + steps) % all.length + all.length) % all.length] as T;
};

/** A choice among a few: adjust and confirm both turn it. */
export function choice<T>(all: readonly T[], now: T, set: (m: Model, value: T) => Result): Pick<Focus, 'confirm' | 'adjust'> {
  return { confirm: (m) => set(m, next(all, now, 1)), adjust: (m, steps) => set(m, next(all, now, steps)) };
}

/** Heading of a table, numbered like one in a yearbook. */
export function caption(title: Kid, note?: Kid, who?: Kid): VNode {
  return h('header.caption', null, h('h2', null, title), note ? h('p', null, note, who ? h('b', null, ' ', who) : null) : null);
}

/** Puts another list of changes on the open desk. */
export const swap = (m: Model, desk: Model['desks'][number]): Model => ({ ...m, desks: m.desk === 0 ? [desk, m.desks[1]] : [m.desks[0], desk], warnedStage: null });
