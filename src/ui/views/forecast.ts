// The forecast: one line beside the round strip, and the paper it opens. Only
// words: what is open is told by how likely it is, and never as settled.
import type { Game, Model, Panel, Result } from '../model';
import { changePanel, looking, openPanel } from '../model';
import { doesOf, headline, hurts, LIKELY, outlooks, sayOf, spanOf, strikes, whenOf, type Outlook } from '../outlook';
import { TURNS_PER_ROUND } from '../../shared/constants';
import { likelihoodOf, type Likelihood } from '../../shared/forecast';
import { roundsOfYear, thisRound } from '../look';
import { select } from '../modes';
import { press, tag } from '../controls';
import { sign } from '../pictograms';
import { conditionSign } from '../signs';
import { h, type Focus, type VNode } from '../vnode';
import { cap, roman, roundName, uncap } from '../words';
import { stretchesOf } from '../asks';
import { roundIt } from './asks';
import { cell } from './parts';
import { ends, fact, head, key, note, part, row, side } from './sides';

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
  if (!o) return side('forecast', '', head('tick', 'That round is over', '', null), ends(on));
  const { def, now } = o;
  const known = now.step !== null;
  const at = o.at ?? strikes(env, def, now.round)?.at ?? null;
  const what = conditionSign(def.key);
  return side(`forecast:${o.key}`, 'forecast', head(what, def.name, cap(roundName(env.scenario.length, now.round)), known ? note(tag(hurts(o) ? 'warn' : 'tick', o.worst.name, hurts(o) ? 'bad' : 'plain')) : key(`${def.steps.filter((_, i) => (now.weights[i] ?? 0) > 0).length}`, `ways it can go. Known when the round ${def.known === 'opening' ? 'starts' : 'ends'}`)),
    h('ul.may-be', null, ...def.steps.map((s, i) => {
      const like = likelihoodOf(now.weights[i] ?? 0);
      const out = known ? now.step !== i : (now.weights[i] ?? 0) <= 0;
      const does = doesOf(env, s);
      return h('li', { class: out ? 'out' : '' }, known ? h('span.odds', null, now.step === i ? sign('tick') : null) : h('span.odds', { 'aria-hidden': 'true' }, ...[0, 1, 2, 3].map((n) => h('i', { class: n < ODDS[like] ? 'lit' : null }))),
        h('b', null, s.name), h('span.small', null, known ? (now.step === i ? 'this happened' : 'did not happen') : LIKELY[like]), out ? null : h('small', null, does.length === 0 ? 'Nothing changes' : does.join('. ')));
    })),
    part(known ? 'What can be done' : 'What can be done now', 'remedy'), h('div.rows', null, ...(known ? [] : def.prepare.map((x) => fact('go', x))), fact(known ? 'go' : 'warn', known ? def.repair : [h('small', null, 'If the worst happens'), def.repair])),
    ...roundIt(env, m, known ? stretchesOf(o.worst.effects) : [...new Set(def.steps.flatMap((s, i) => ((now.weights[i] ?? 0) > 0 ? stretchesOf(s.effects) : [])))], -10, on),
    all.length > 1 ? [part('Other forecasts', 'forecast'), h('div.rows', null, ...all.filter((x) => x !== o).map((x, n) => forecastRow(env, x, { id: `other:${x.key}`, x: 0, y: 1 + n, hint: spanOf(x), confirm: (mm) => changePanel(mm, paperOf(x)) }, on)))] : null,
    ends(on, 50, at ? press('Show the place', { id: 'place', x: 10, y: 50, target: at, hint: o.mine ? 'It would affect your district or your trains.' : 'It would not affect your district or your trains.', confirm: (mm) => ({ ...select(mm, at), look: { target: at, scale: at.kind === 'stretch' ? 'region' : 'district' } }) }, on, { goes: true }) : null));
}
/** How likely, in marks out of four, beside the word. */
const ODDS: Record<Likelihood, number> = { ruledOut: 0, unlikely: 1, possible: 2, likely: 3, certain: 4 };
const forecastRow = (env: Game, o: Outlook, focus: Focus, on: string | null): VNode => row(conditionSign(o.def.key), o.def.name, focus, on, { small: `${cap(whenOf(env, o.now.round))}. ${sayOf(o)}`, goes: true });

/** The forecasts a card rests on: those that are published as lines to open, the rest by name. */
export function restsLines(env: Game, rests: readonly { condition: number; round: number }[] | undefined, on: string | null): VNode[] {
  if (!rests || rests.length === 0) return [];
  const open = outlooks(env).filter((o) => o.now.step === null && rests.some((r) => r.condition === o.now.condition && r.round === o.now.round));
  const later = rests.filter((r) => !open.some((o) => o.now.condition === r.condition && o.now.round === r.round));
  const names = [...new Map(later.map((r) => { const c = env.scenario.conditions?.[r.condition]; return [c?.key ?? '', c?.name ?? ''] as const; }))].filter(([, name]) => name !== '');
  return [part('This depends on the weather', 'forecast'), h('div.rows', null, ...open.map((o, n) => forecastRow(env, o, { id: `rests:${o.key}`, x: 0, y: 40 + n, hint: spanOf(o), confirm: (mm) => openPanel(mm, paperOf(o)) }, on)),
    ...names.map(([k, name]) => fact(conditionSign(k), [name, h('small', null, ' no forecast yet')])))];
}
export const openForecast = (m: Model, env: Game): Result => { const o = outlooks(env)[0]; return o ? openPanel({ ...m, panels: [] }, paperOf(o)) : { model: m }; };
