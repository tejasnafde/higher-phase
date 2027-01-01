// The secretary of the delegation, on the first game only. Each step waits for
// the moment it is of use, points at the real thing, and is over when the
// player has done it or pressed Next. It sends nothing and never stops the game.
import type { Command } from '../shared/commands';
import type { Intent } from '../shared/input';
import { alertsOf } from './alerts';
import { deskOf } from './look';
import { inGame, type Env, type Game, type Model, type Result } from './model';
import { ADVISER, FRAME, STEPS, type StepKey } from './terms';
import { button } from './views/parts';
import { lessonNow } from './guide';
import { sign } from './pictograms';
import { fociOf, h, type Focus, type VNode } from './vnode';

/** What is remembered of her between games. */
export interface Heard { done: boolean; heard: readonly StepKey[] }
export const UNHEARD: Heard = { done: false, heard: [] };

interface Step {
  key: StepKey;
  /** Whether now is the moment. */
  when: (env: Game, m: Model) => boolean;
  /** What it points at, as the page names it. */
  at: (env: Game, m: Model) => string;
  /** Whether the player has just done it. */
  did: (m: Model, sent: readonly Command[]) => boolean;
}
const open = (env: Game, m: Model): boolean => m.screen === 'map' && m.panels.length === 0 && m.mode.kind === 'inspect' && env.state.clock.phase !== 'congress';
const planning = (env: Game): boolean => env.state.clock.phase === 'revision' && env.state.seats[env.seat!]!.readyStage !== env.state.clock.stage;

/** Seven at most, in the order they are of use. */
export const ORDER: readonly Step[] = [
  { key: 'figures', when: open, at: (env) => `[data-f="row:${env.scenario.goods.find((g) => g.onSheet)?.id ?? 0}"]`, did: (m) => m.tips.length > 0 },
  { key: 'pins', when: (env, m) => open(env, m) && alertsOf(env).length > 0, at: (env) => `[data-pin="${alertsOf(env)[0]!.key}"]`, did: (m) => m.panels.length > 0 },
  { key: 'build', when: (env, m) => open(env, m) && planning(env) && env.scenario.map !== undefined && env.scenario.map !== null && env.state.works !== undefined, at: () => '.builds', did: (m) => m.panels.some((p) => p.kind === 'build') || m.radial?.menu !== undefined || m.mode.kind === 'build' || m.mode.kind === 'line' },
  { key: 'draft', when: (_, m) => deskOf(m).commands.length > 0 && m.mode.kind === 'inspect', at: () => '[data-f="adopt"]', did: (m, sent) => sent.length > 0 && deskOf(m).commands.length === 0 },
  { key: 'ready', when: (env, m) => open(env, m) && planning(env) && deskOf(m).commands.length === 0, at: () => '[data-f="ready"]', did: (_, sent) => sent.some((c) => c.type === 'ready') },
  { key: 'clock', when: (env) => env.state.clock.phase === 'dispatch', at: () => '.speeds', did: (_, sent) => sent.some((c) => c.type === 'setSpeed') },
  { key: 'congress', when: (env, m) => env.state.congress !== null && m.screen === 'congress' && m.panels.length === 0, at: () => '.stages', did: (_, sent) => sent.length > 0 },
];

/** The step she is at, or null while she has nothing to say. */
export function stepNow(env: Env, m: Model): Step | null {
  const { done, heard } = m.settings.adviser;
  if (done || !inGame(env) || env.seat === null || env.state.clock.phase === 'ended' || m.radial || m.held || m.shown) return null;
  // One voice at a time: she waits while the map says what to do now.
  if (lessonNow(env, m) !== null) return null;
  return ORDER.find((s) => !heard.includes(s.key) && s.when(env, m)) ?? null;
}
const hear = (m: Model, key: StepKey): Model => {
  const heard = [...m.settings.adviser.heard, key];
  return { ...m, secretary: null, settings: { ...m.settings, adviser: { heard, done: ORDER.every((s) => heard.includes(s.key)) } } };
};
const silence = (m: Model): Model => ({ ...m, secretary: null, settings: { ...m.settings, adviser: { ...m.settings.adviser, done: true } } });

/** The model after something was done, with the step struck off if that was it. */
export function noticed(env: Env, before: Model, after: Model, sent: readonly Command[]): Model {
  if (after.settings.adviser.done || after.settings.adviser !== before.settings.adviser) return after;
  const s = stepNow(env, before);
  return s && s.did(after, sent) ? hear(after, s.key) : after;
}

/** Her card. Its two buttons are always there. She waits while a tooltip is open. */
export function secretary(env: Env, m: Model, pointer: boolean): { root: VNode; at: string; foci: Focus[] } | null {
  const s = stepNow(env, m);
  if (!s || !inGame(env) || m.tips.length > 0) return null;
  const on = m.secretary === null ? null : `adviser:${m.secretary}`;
  const name = env.label('advise');
  const root = h('aside.secretary', { key: `step:${s.key}`, 'data-step-key': s.key, role: 'status' },
    h('p.name', null, sign('instructor'), h('b', null, ADVISER.name), `, ${ADVISER.job}`), h('p', null, STEPS[s.key]((i) => env.label(i), pointer)),
    h('div.row', null, button(FRAME.next, { id: 'adviser:next', x: 0, y: 0, confirm: (mm) => ({ model: hear(mm, s.key), sound: 'confirm' }) }, on, 'strong'),
      button(FRAME.skip, { id: 'adviser:skip', x: 5, y: 0, confirm: (mm) => ({ model: silence(mm), sound: 'back' }) }, on),
      pointer || !name || m.secretary !== null ? null : h('span.keys', null, h('kbd', null, name), FRAME.card)));
  return { root, at: s.at(env, m), foci: fociOf(root) };
}

/** Intents while the keys are on her card, and the one that brings them there. Null for what is not hers. */
export function answer(env: Env, m: Model, i: Intent): Result | null {
  const card = secretary(env, m, false);
  if (i.type === 'advise') return { model: card ? { ...m, secretary: m.secretary === null ? 'next' : null } : m, ...(card ? { sound: 'move' as const } : {}) };
  if (!card || m.secretary === null) return null;
  switch (i.type) {
    case 'navigate': return i.direction === 'left' || i.direction === 'right' ? { model: { ...m, secretary: i.direction === 'left' ? 'next' : 'skip' }, sound: 'move' } : { model: m };
    case 'confirm': return card.foci.find((f) => f.id === `adviser:${m.secretary}`)!.confirm!(m);
    case 'back': return { model: { ...m, secretary: null }, sound: 'back' };
    case 'adjust': case 'page': return { model: m };
    default: return null;
  }
}
