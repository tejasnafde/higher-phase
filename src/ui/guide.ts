// What to do now, and what needs attention. Both are routes: each line of them
// opens the place to act, and "Show me how" marks the one control to press,
// on the map, in the bar or inside an open panel.
import { alertsOf, type Alarm } from './alerts';
import { ownStretches, sidingsFor } from './ground';
import { press, task } from './controls';
import { deskOf, planned } from './look';
import type { Game, Model, Result } from './model';
import { openAlarm } from './modes';
import type { Sign } from './pictograms';
import { h, type VNode } from './vnode';
import { siteName } from './words';
import type { AlertKind, Target } from '../shared/view';

/** One step of the guided first year. */
export interface Lesson {
  key: string;
  sign: Sign;
  /** One thing to do, in plain words. */
  action: string;
  place: string | null;
  /** The cell to press, by its name on the page. It may be a pin, a button of the bar or one inside a panel. */
  at: string;
  /** What the camera goes to when one asks how. */
  look?: Target;
  why: string;
}

/** The first step of each other delegation: sign, action, why. Punjab's steps follow docs/FIRST-GAME.md; these follow each delegation's `earlySuccess`. */
const FIRST: Record<string, readonly [Sign, string, string]> = {
  harbour: ['care', 'Build a creche', 'Children are looked after together. Families near it do 5 fewer shifts of care a week.'],
  works: ['steel', 'Offer steel to a building site', 'Only Faridabad makes steel. Building elsewhere stops without it.'],
  junction: ['rail', 'Build a passing loop', 'One train waits there while another passes, so one more trainload gets through each round.'],
};

/** The step one is at, or null when there is nothing to teach. */
export function lessonNow(env: Game, m: Model): Lesson | null {
  const { clock: c } = env.state;
  if (env.seat === null || m.screen !== 'map' || m.mode.kind !== 'inspect' || m.overlay !== 'none' || m.shown || c.round > 0 || c.phase !== 'revision' || !env.scenario.map || env.state.seats[env.seat]!.readyStage === c.stage) return null;
  const top = m.panels[m.panels.length - 1];
  if (!top && deskOf(m).commands.length > 0) return { key: 'send', sign: 'out', action: 'Send your changes', place: null, at: 'adopt', why: 'They are still a draft that only you can see. Nothing is built until you send them.' };
  const begun = planned(env, m).works?.projects.some((p) => p.seat === env.seat) ?? false;
  if (!top && begun) return { key: 'ready', sign: 'people', action: 'Press Ready', place: null, at: 'ready', why: 'The trains leave when every delegation is ready. One round is three months.' };
  if (begun) return null;
  const seat = env.scenario.seats[env.seat]!;
  const site = { kind: 'site', site: seat.firstSite } as const;
  const full = alertsOf(env).find((a) => a.card?.kind === 'loading' && env.state.regions[env.scenario.map!.grounds[a.card.ground]!.region]!.seat === env.seat);
  if (seat.key === 'plain' && full) {
    if (!top) return { key: 'pin', sign: 'freight', action: 'Open the red pin', place: siteName(env, seat.firstSite), at: `alert:${full.key}`, look: full.at, why: 'Ten trainloads are booked to leave this year. By hand, eight can be loaded.' };
    const siding = env.scenario.map.lineWorks.find((w) => w.kind === 'siding');
    const rail = env.scenario.map.buildingTypes.find((t) => t.uses.some((u) => u.effects.some((e) => e.kind === 'loading')));
    const here = m.selection?.kind === 'plot' && siding !== undefined && sidingsFor(env, m, siding.id, env.scenario.map.plots[m.selection.plot]!.ground).length > 0;
    if (top.kind === 'loading' && rail) return { key: 'loads', sign: 'railhead', action: `Choose ${rail.name}`, place: null, at: `type:${rail.id}`, why: 'A railhead is a loading station: machines fill the wagons. It needs a siding beside it, and the siding is built first.' };
    if (top.kind === 'thing' && m.panels.length === 1 && here) return { key: 'siding', sign: 'rail', action: `Choose ${siding.name}`, place: null, at: `line:${siding.id}`, why: 'A siding is a side track where a whole train can stand. Build it first. The railhead goes beside it.' };
    return null;
  }
  const first = FIRST[seat.key];
  if (top || !first) return null;
  const stretch = seat.key === 'junction' ? ownStretches(env)[0] : undefined;
  return { key: 'first', sign: first[0], action: first[1], place: siteName(env, seat.firstSite), at: seat.key === 'junction' ? 'menu:rail' : seat.key === 'harbour' ? 'menu:care' : 'open:congress', look: stretch === undefined ? site : { kind: 'stretch', stretch }, why: first[2] };
}

/** What is asked about the step now: how, why, or both. */
const asked = (m: Model, key: string): { how: boolean; why: boolean } => (m.taught?.step === key ? m.taught : { how: false, why: false });
/** The cell that is marked, while one has asked how. */
export function marked(env: Game, m: Model): string | null {
  const l = m.taught?.how ? lessonNow(env, m) : null;
  return l !== null && asked(m, l.key).how ? l.at : null;
}

export function todo(env: Game, m: Model, on: string | null): VNode | null {
  const l = lessonNow(env, m);
  if (!l) return null;
  const now = asked(m, l.key);
  const flip = (which: 'how' | 'why') => (mm: Model): Result => {
    const r: Result = { model: { ...mm, taught: { step: l.key, ...now, [which]: !now[which] } }, sound: 'paper' };
    return which === 'how' && !now.how && l.look && m.panels.length === 0 ? { ...r, look: { target: l.look, scale: 'district' } } : r;
  };
  return task(l.sign, l.action, now.why ? l.why : l.place, [
    press('Show me how', { id: 'how', x: 0, y: 880, ...(l.look ? { target: l.look } : {}), confirm: flip('how') }, on, { chosen: now.how }),
    press('Why', { id: 'why', x: 5, y: 880, confirm: flip('why') }, on, { chosen: now.why }),
  ]);
}

/** A symbol for each sort of alert, so that a pin is told apart without its colour. */
export const KIND_SIGN: Record<AlertKind, Sign> = { needMissed: 'meals', projectStalled: 'stopped', trainHeld: 'timetable', idle: 'stopped', full: 'freight', asked: 'ask', limit: 'water', band: 'warn' };
export const alarmSign = (a: Alarm): Sign => (a.letter === 'W' ? 'rain' : KIND_SIGN[a.kind]);

/** What is wrong, in two or three words; the place stands under it. */
const KIND_WORDS: Record<AlertKind, string> = { needMissed: 'People go short', projectStalled: 'Building stopped', trainHeld: 'Train held', idle: 'Building idle', full: 'Too much to load', asked: 'A request', limit: 'Water table falling', band: 'Line closed' };
const MOST = 3;
/** The short list: the worst first, each a way to its place. */
export function attention(env: Game, m: Model, on: string | null, nameOf: (t: Target) => string): VNode | null {
  if (m.mode.kind !== 'inspect' || m.overlay !== 'none' || m.shown || m.panels[0]?.kind === 'build') return null;
  const all = alertsOf(env).filter((a, n, list) => nameOf(a.at) !== '' && (a.letter !== 'W' || list.findIndex((x) => x.letter === 'W') === n)).slice(0, MOST);
  return all.length === 0 ? null : h('nav.attention', { 'aria-label': 'Needs attention' }, h('span.small', null, 'Needs attention'),
    ...all.map((a, n) => press([h('b', null, a.letter === 'W' ? 'Bad weather' : KIND_WORDS[a.kind]), h('span.small', null, nameOf(a.at))], { id: `need:${a.key}`, x: -5, y: 20 + n, hint: a.words, target: a.at, confirm: (mm) => openAlarm(mm, a) }, on, { sign: alarmSign(a), goes: true, kind: a.urgency === 'now' ? 'now' : '' })));
}
