// The forecast: one line beside the round strip, and the paper it opens. Only
// words: what is open is told by how likely it is, and never as settled.
import type { Game, Model, Panel, Result } from '../model';
import { changePanel, closePanel, looking, openPanel } from '../model';
import { doesOf, headline, hurts, LIKELY, outlooks, sayOf, spanOf, strikes, whenOf, type Outlook } from '../outlook';
import { TURNS_PER_ROUND } from '../../shared/constants';
import { likelihoodOf } from '../../shared/forecast';
import { roundsOfYear, thisRound } from '../look';
import { select } from '../modes';
import { sign } from '../pictograms';
import { h, type VNode } from '../vnode';
import { cap, roman, roundName, uncap } from '../words';
import { stretchesOf } from '../asks';
import { roundIt } from './asks';
import { button, caption, cell } from './parts';

const paperOf = (o: Outlook): Panel => ({ kind: 'forecast', condition: o.now.condition, round: o.now.round });

/** The rounds of the year. Those that a forecast is out for carry a mark, a full one where it could hurt, and open it. */
export function rounds(env: Game, on: string | null, title: string): VNode {
  const all = outlooks(env);
  const { round, progress } = env.state.clock;
  const now = thisRound(env);
  return h('ol', { 'aria-label': title }, ...roundsOfYear(env).map((i) => {
    const attrs = { class: i < now ? 'past' : i === now ? 'now' : '', style: i === now ? `--done:${Math.floor((progress / TURNS_PER_ROUND) * 100)}%` : null };
    const here = all.filter((o) => (o.now.round - round + now) % roundsOfYear(env).length === i);
    if (here.length === 0) return h('li', attrs, roman(i + 1));
    return cell('li', { ...attrs, class: `${attrs.class} has${here.some(hurts) ? ' bad' : ''}` }, {
      id: `round:${i}`, x: 7 + i * 0.4, y: 900, hint: `${cap(whenOf(env, here[0]!.now.round))}. ${here.map((o) => `${o.def.name}: ${uncap(sayOf(o))}.`).join(' ')}`,
      confirm: (mm) => openPanel({ ...looking(mm), panels: [], notice: null }, paperOf(here[0]!)),
    }, on, roman(i + 1));
  }));
}

/** This round and the two ahead, beside the clock. The first cell opens them all, so none is out of reach where the width holds only some. */
export function outlook(env: Game, on: string | null): VNode | null {
  const all = outlooks(env);
  if (all.length === 0) return null;
  return h('div.forecasts', { 'aria-label': 'Forecast' },
    cell('div.press.entry', null, { id: 'forecasts', x: 8.9, y: 900, hint: 'What the weather may do in this round and the next two.', confirm: (mm) => openForecast({ ...looking(mm), notice: null }, env) }, on, sign('rain'), h('span.small', null, all.length > 1 ? `${all.length} forecasts` : 'Forecast')),
    h('div.outlook', null, h('i.room', null), ...all.map((o, n) => cell('div.may', { key: o.key, class: `${hurts(o) ? 'hurts' : ''}${o.now.step === null ? '' : ' came'}` }, {
    id: `forecast:${o.key}`, x: 9 + n * 0.5, y: 900, hint: spanOf(o), confirm: (mm) => openPanel({ ...looking(mm), panels: [], notice: null }, paperOf(o)),
  }, on, h('small', null, headline(env, o)), h('b', null, h('span', null, o.worst.name), o.now.step === null ? h('i', null, `: ${LIKELY[o.worstIs]}`) : null)))));
}

export function forecastPanel(env: Game, m: Model, p: Extract<Panel, { kind: 'forecast' }>, on: string | null): VNode {
  const all = outlooks(env).sort((a, b) => a.now.round - b.now.round || a.now.condition - b.now.condition);
  const o = all.find((x) => x.now.condition === p.condition && x.now.round === p.round);
  const close = (y: number): VNode => button('Close', { id: 'close', x: 0, y, confirm: closePanel }, on);
  if (!o) return h('div.panel', { key: 'forecast' }, caption('That round is over', 'The minutes say what happened.'), close(0));
  const { def, now } = o;
  const known = now.step !== null;
  const at = o.at ?? strikes(env, def, now.round)?.at ?? null;
  return h('div.panel.forecast', { key: `forecast:${o.key}` },
    caption(def.name, `${cap(roundName(env.scenario.length, now.round))}. ${known ? `It happened: ${uncap(o.worst.name)}.` : `Nobody knows yet which of these it will be. It is known when the round ${def.known === 'opening' ? 'starts' : 'ends'}.`}`),
    h('ul.may-be', null, ...def.steps.map((s, i) => {
      const is = known ? (now.step === i ? 'this happened' : 'did not happen') : LIKELY[likelihoodOf(now.weights[i] ?? 0)];
      const out = known ? now.step !== i : (now.weights[i] ?? 0) <= 0;
      const does = doesOf(env, s);
      return h('li', { class: out ? 'out' : '' }, h('b', null, s.name), h('span', null, is), out ? null : h('small', null, does.length === 0 ? 'An ordinary year. Nothing changes' : does.map((d) => `${d}.`).join(' ')));
    })),
    known ? null : h('h4', { 'data-t': 'remedy' }, 'What can be done now'), known ? null : h('ul.can', null, ...def.prepare.map((x) => h('li', null, x))),
    h('h4', null, known ? 'What can be done' : 'If the worst happens'), h('p', null, def.repair),
    ...roundIt(env, m, known ? stretchesOf(o.worst.effects) : [...new Set(def.steps.flatMap((s, i) => ((now.weights[i] ?? 0) > 0 ? stretchesOf(s.effects) : [])))], -10, on),
    at ? button('Show the place', { id: 'place', x: 0, y: 0, target: at, hint: o.mine ? 'It would affect your district or your trains.' : 'It would not affect your district or your trains.', confirm: (mm) => ({ ...select(mm, at), look: { target: at, scale: at.kind === 'stretch' ? 'region' : 'district' } }) }, on, 'strong') : null,
    all.length > 1 ? h('h4', { 'data-t': 'forecast' }, 'The other forecasts') : null,
    ...all.filter((x) => x !== o).map((x, n) => button([h('span', null, headline(env, x)), h('small', null, sayOf(x))], { id: `other:${x.key}`, x: 0, y: 1 + n, hint: spanOf(x), confirm: (mm) => changePanel(mm, paperOf(x)) }, on, 'line')),
    close(50));
}

/** The forecasts a card rests on: those that are published as lines to open, the rest by name. */
export function restsLines(env: Game, rests: readonly { condition: number; round: number }[] | undefined, on: string | null): VNode[] {
  if (!rests || rests.length === 0) return [];
  const open = outlooks(env).filter((o) => o.now.step === null && rests.some((r) => r.condition === o.now.condition && r.round === o.now.round));
  const later = rests.filter((r) => !open.some((o) => o.now.condition === r.condition && o.now.round === r.round));
  const names = [...new Set(later.map((r) => uncap(env.scenario.conditions?.[r.condition]?.name ?? '')))].filter(Boolean);
  return [h('h4', { 'data-t': 'forecast' }, 'This depends on the weather'),
    ...open.map((o, n) => button([h('span', null, headline(env, o)), h('small', null, sayOf(o))], { id: `rests:${o.key}`, x: 0, y: 40 + n, hint: spanOf(o), confirm: (mm) => openPanel(mm, paperOf(o)) }, on, 'line')),
    names.length > 0 ? h('p.note', null, `${open.length > 0 ? 'And on' : 'It depends on'} something no forecast covers yet: ${names.join(', ')}.`) : h('span', null)];
}
export const openForecast = (m: Model, env: Game): Result => { const o = outlooks(env)[0]; return o ? openPanel({ ...m, panels: [] }, paperOf(o)) : { model: m }; };
