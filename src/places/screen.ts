// What stands over the map of the four places, worked out from the state and from what the player is doing. It changes nothing.
import type { CampaignState } from '../engine/index';
import { sign, type Sign } from '../ui/pictograms';
import type { Aim } from './aims';
import * as say from './lines';
import { AIM_TABLE, OUR_AIM } from './our-aim';
import { h, Sheet, type Kid, type VNode } from './page';

/** The places as the railway passes them, north to south, each with the sign of what it has. */
export const ROW: readonly { at: string; sign: Sign }[] = [{ at: 'Malwa', sign: 'grain' }, { at: 'Faridabad', sign: 'kit' }, { at: 'Rewari', sign: 'rail' }, { at: 'Mumbai', sign: 'homes' }];

/** What the player is doing. */
export interface View {
  on: string | null;
  menu: boolean;
  running: boolean;
  pace: number;
  /** The place the eye is over. */
  over: string;
  /** A short word about something that happened, such as a save. */
  word: string | null;
  /** What is worth doing first, and how far it is. `seen` says whether its place is in the picture. */
  aim: { is: Aim; stage: 'open' | 'done'; seen: boolean } | null;
  size: number;
  still: boolean;
}
export interface Does {
  menu(open: boolean): void;
  run(on: boolean): void;
  pace(n: number): void;
  go(at: string): void;
  aim(): void;
  show(): void;
  later(): void;
  save(): void;
  leave(): void;
}
export interface Page { root: VNode; sheet: Sheet }

export const monthsOf = (round: number): string => say.MONTHS[round % 4]!;
export const yearOf = (round: number): number => Math.floor(round / 4) + 1;

/** The signs of the aims. */
const SIGNS: Readonly<Record<Aim['kind'], Sign>> = { rail: 'rail', bus: 'seats', machines: 'kit', clinics: 'clinic', schools: 'school' };
/** The words of an aim, with the names of its quarters as the engine has them. */
export function wordsFor(s: CampaignState, mine: string, a: Aim): { a: string; b: string; at: string; n: string; riders: string; room: string } {
  const all = s.quarters(a.kind === 'machines' ? mine : a.at), name = (q: number | undefined): string => all.find((x) => x.q === q)?.name ?? '';
  return { a: name(a.quarter), b: name(a.other), at: say.NAMES[a.at]!, n: say.about(a.without), riders: say.about(a.riders ?? 0), room: say.about(a.room ?? 0) };
}
export function pageOf(s: CampaignState, mine: string, v: View, does: Does): Page {
  const p = new Sheet(v.on);
  const words = v.aim && wordsFor(s, mine, v.aim.is), flag = v.aim?.is.kind === 'machines' ? v.aim : null;
  const layer = (...kids: Kid[]): VNode => h('div.ui.places', { class: v.still ? 'still' : null, style: `--size:${v.size}` }, ...kids);
  const head = h('header.head', null,
    h('div.when', null, h('b', null, monthsOf(s.round)), h('span.small', null, say.YEAR(yearOf(s.round))), h('i.gone', { style: `--gone:${Math.round(s.tick / 6)}%` })),
    h('nav.line', null, ...ROW.map(({ at, sign: what }, n) => h('div.calls', { class: at === mine ? 'mine' : null }, at === mine ? h('em', null, say.YOU) : null,
      p.press(`place:${at}`, 10 + n * 20, 0, say.NAMES[at]!, () => does.go(at), { sign: what, kind: 'stopplate', goes: true, chosen: at === v.over }),
      flag?.is.at === at ? h('small.flag', { class: flag.stage }, flag.stage === 'done' ? sign('tick') : null, flag.stage === 'done' ? say.SENT : say.ASKS) : null))));
  if (v.menu) {
    // Only the menu can be pressed while it is open.
    const q = new Sheet(v.on), item = (id: string, y: number, word: string, act: () => void): VNode => q.press(id, 0, y, word, act);
    return { sheet: q, root: layer(head, h('aside.menu', { role: 'dialog' }, h('h2', null, say.MENU_TITLE), item('resume', 0, say.RESUME, () => does.menu(false)), item('save', 1, say.SAVE, does.save), item('leave', 2, say.LEAVE, does.leave)), foot(null, null)) };
  }
  // Nobody has counted anything before the first round closes, so the aim comes with the second.
  const aims = s.round === 0 ? null : h('div.ouraim', null, h('span', null, OUR_AIM), ...AIM_TABLE.map((x) => h('span.figure', null, sign(x.sign), h('b', null, x.figure(s, mine)), h('small', null, x.word))));
  function foot(left: Kid, right: Kid): VNode { return h('footer.foot', null, h('div.left', null, left), h('div.middle', null, v.word ? h('p.word', { role: 'status' }, v.word) : aims), h('div.right', null, right)); }
  // In the first round one thing at a time: what is offered is the goal of the screen, and the clock waits for a yes or a no. Later the card has its own press,
  // because advice comes a moment after the round has opened, and the goal must not change under a hand.
  const first = s.round === 0, a = v.aim, card = a && words ? h('aside.task.aim', { class: a.stage }, sign(a.stage === 'done' ? 'tick' : SIGNS[a.is.kind]), h('div', null,
    h('b', null, a.stage === 'done' ? say.HELPS[a.is.lack](say.about(a.is.helps), say.FROM(s.round, a.is.rounds)) : say.AIMS[a.is.kind].says(words)),
    a.stage === 'open' ? h('div.row', null, first ? p.press('later', 0, 70, say.NOT_NOW, does.later) : p.press('do', 0, 70, say.AIMS[a.is.kind].press(words), does.aim), a.seen ? null : p.press('show', 10, 70, say.SHOW, does.show, { goes: true })) : null)) : null;
  // Speeds come when the clock has run.
  const speeds = s.round === 0 && s.tick === 0 && !v.running ? null : h('div.speeds', { role: 'radiogroup' }, ...say.SPEEDS.map((word, n) => p.press(`pace:${n}`, 20 + n, 90, h('i.ticks', { 'data-n': n + 1, 'aria-label': word }), () => does.pace(n), { chosen: n === v.pace }, word)));
  return { sheet: p, root: layer(head, card, foot([p.press('menu', 0, 90, say.MENU, () => does.menu(true), { goes: true }), speeds],
    v.running ? p.press('stop', 90, 90, say.STOP, () => does.run(false), { sign: 'pause' })
      : first && a?.stage === 'open' && words ? p.press('goal', 100, 90, say.AIMS[a.is.kind].press(words), does.aim, { kind: 'goal' }) : p.press('goal', 100, 90, say.START(monthsOf(s.round)), () => does.run(true), { kind: 'goal' }))) };
}
