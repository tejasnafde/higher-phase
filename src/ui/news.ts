// What happened, one sentence each and once: a forecast that got clearer, the
// weather that came, a line that broke or was mended, an answer about a train. Each leads to its place.
import type { SimEvent } from '../shared/events';
import type { SeatId, ServiceId } from '../shared/ids';
import type { Target } from '../shared/view';
import { localRegions } from './look';
import type { Game, Model, Panel } from './model';
import { crosses, hurts, outlooks, sayOf, strikes, whenOf } from './outlook';
import { answerWords, theTrain, wishWords } from './asks';
import { cap, fig, harvestLine, peopleFed, seatName, stretchName, uncap } from './words';

/** The kinds of news a player can turn off one by one. */
export const NEWS_KINDS = ['line', 'weather', 'harvest', 'request', 'forecast'] as const;
export type NewsKind = typeof NEWS_KINDS[number];
/** What is done with a kind. A pause comes only in a game played alone. */
export const TELLS = ['off', 'show', 'pause'] as const;
export type Tell = typeof TELLS[number];

export interface News {
  kind: NewsKind;
  words: string;
  at: Target | null;
  panel: Panel | null;
  /** Set for what somebody waits to hear: an ask, or the answer to one. It lies on a slip of its own, which nothing else at the foot can hide. */
  slip?: { service: ServiceId; seat: SeatId; answered: boolean };
}
export const MOST_NEWS = 3;

/** The news of a turn for this seat, what is broken first. */
export function newsOf(env: Game, m: Model, events: readonly SimEvent[]): News[] {
  const { scenario, state } = env;
  const broken: News[] = [];
  const came: News[] = [];
  const clearer: News[] = [];
  const answers: News[] = [];
  for (const e of events) {
    if (e.type === 'stretchDamaged' || e.type === 'stretchRepaired') {
      const at: Target = { kind: 'stretch', stretch: e.stretch };
      const cause = events.flatMap((x) => (x.type === 'conditionCame' ? scenario.conditions?.[x.condition]?.steps[x.step] ?? [] : [])).find((s) => s.effects.some((f) => f.kind === 'damages' && f.stretch === e.stretch));
      broken.push({
        kind: 'line', at, panel: { kind: 'thing' }, words: e.type === 'stretchRepaired' ? `The line between ${stretchName(env, e.stretch)} is repaired.`
          : `${cause?.name ?? 'The line is broken'} between ${stretchName(env, e.stretch)}: ${fig(e.slots)} loads a round fewer until track crews repair it.`,
      });
    }
    // A harvest is news where it grew.
    if (e.type === 'harvested' && localRegions(env).includes(scenario.sites[e.harvest.site]!.region)) {
      came.push({ kind: 'harvest', words: harvestLine(env, e.harvest), at: { kind: 'site', site: e.harvest.site }, panel: { kind: 'thing' } });
    }
    if (e.type === 'sentOn' && scenario.spare) {
      came.push({ kind: 'harvest', words: `Other cities collected ${fig(e.amount)} ${e.amount === 1000 ? 'load' : 'loads'} of spare grain. So far that feeds ${peopleFed(env, e.total)} for a year.`, at: { kind: 'site', site: scenario.spare.from }, panel: { kind: 'thing' } });
    }
    if (e.type === 'conditionCame') {
      const def = scenario.conditions?.[e.condition];
      const step = def?.steps[e.step];
      // What broke the line is told with the line.
      if (!def || !step || step.effects.some((f) => f.kind === 'damages')) continue;
      const open = state.conditions?.some((x) => x.condition === e.condition && x.round === e.round) ?? false;
      came.push({ kind: 'weather', words: `${def.name}: ${uncap(step.name)}.`, at: strikes(env, def, e.round)?.at ?? null, panel: open ? { kind: 'forecast', condition: e.condition, round: e.round } : { kind: 'thing' } });
    }
    if (e.type === 'trainAsk' && e.seat === env.seat && (e.what === 'agreed' || e.what === 'refused')) {
      answers.push({ kind: 'request', words: answerWords(env, m, e.service) ?? `${seatName(env, scenario.timetable ?? null)} ${e.what === 'agreed' ? 'agrees to' : 'refuses'} your request about ${theTrain(env, e.service)}.`, at: { kind: 'service', service: e.service }, panel: { kind: 'thing' }, slip: { service: e.service, seat: e.seat, answered: true } });
    }
    if (e.type === 'trainAsk' && e.what === 'asked' && env.seat !== null && env.seat === scenario.timetable) {
      const ask = state.services[e.service]?.asks?.find((x) => x.seat === e.seat);
      const words = ask && wishWords(env, state, e.service, ask.wish);
      answers.push({ kind: 'request', words: `${seatName(env, e.seat)} asks you to ${words ?? `keep ${theTrain(env, e.service)} as it runs now`}.`, at: { kind: 'service', service: e.service }, panel: { kind: 'thing' }, slip: { service: e.service, seat: e.seat, answered: false } });
    }
    // The opening has its own first sentence, and the round strip shows the forecast from the start.
    if (e.type === 'forecastNarrowed' && state.clock.round > 0) {
      const o = outlooks(env).find((x) => x.now.condition === e.condition && x.now.round === e.round);
      if (o && o.now.step === null && hurts(o)) clearer.push({ kind: 'forecast', words: `The forecast is clearer. ${cap(whenOf(env, e.round))}: ${uncap(sayOf(o))}.`, at: o.at, panel: { kind: 'forecast', condition: e.condition, round: e.round } });
    }
  }
  const mine = (n: News): boolean => n.at?.kind === 'stretch' && crosses(env, n.at.stretch, state.clock.round);
  const told = (n: News): boolean => m.settings.tell[n.kind] !== 'off';
  return [...answers.filter(told), ...[...broken.sort((a, b) => Number(mine(b)) - Number(mine(a))), ...came, ...clearer].filter(told).slice(0, MOST_NEWS)];
}
/** Puts what is new before what has not been read yet. Of asks and answers none is dropped, and a later one about the same ask takes the place of the earlier. */
export function addNews(old: readonly News[], fresh: readonly News[]): News[] {
  const key = (n: News): string => (n.slip ? `${n.slip.service}:${n.slip.seat}` : '');
  const slips = [...fresh, ...old].filter((n) => n.slip).filter((n, i, all) => all.findIndex((x) => key(x) === key(n)) === i);
  return [...slips, ...[...fresh, ...old].filter((n) => !n.slip).slice(0, MOST_NEWS)];
}
/** The ask or the answer to show now. One that was settled meanwhile is not shown any more. */
export const slipOf = (env: Game, m: Model): News | undefined => m.news.find((n) => {
  if (!n.slip) return false;
  const { service, seat, answered } = n.slip;
  const ask = env.state.services[service]?.asks?.find((x) => x.seat === seat);
  return answered ? !ask || ask.answer !== undefined : ask !== undefined && ask.answer === undefined;
});
/** With nothing in the hand and no paper open, the confirm and back keys belong to the slip. */
export const slipHasKeys = (m: Model): boolean => m.screen === 'map' && m.panels.length === 0 && m.mode.kind === 'inspect' && !m.held && !m.radial && !m.shown;
