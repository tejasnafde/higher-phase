// What happened, one sentence each and once: a forecast that got clearer, the
// weather that came, a line that broke or was mended, an answer about a train. Each leads to its place.
import type { SimEvent } from '../shared/events';
import type { Target } from '../shared/view';
import type { Game, Panel } from './model';
import { crosses, hurts, outlooks, sayOf, strikes, whenOf } from './outlook';
import { theTrain } from './asks';
import { cap, fig, seatName, stretchName, uncap } from './words';

export interface News { words: string; at: Target | null; panel: Panel | null }
export const MOST_NEWS = 3;

/** The news of a turn for this seat, what is broken first. */
export function newsOf(env: Game, events: readonly SimEvent[]): News[] {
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
        at, panel: { kind: 'thing' }, words: e.type === 'stretchRepaired' ? `The line between ${stretchName(env, e.stretch)} is whole again.`
          : `${cause?.name ?? 'The line is broken'} between ${stretchName(env, e.stretch)}: ${fig(e.slots)} loads a round fewer until gangs repair it.`,
      });
    }
    if (e.type === 'conditionCame') {
      const def = scenario.conditions?.[e.condition];
      const step = def?.steps[e.step];
      // What broke the line is told with the line.
      if (!def || !step || step.effects.some((f) => f.kind === 'damages')) continue;
      const open = state.conditions?.some((x) => x.condition === e.condition && x.round === e.round) ?? false;
      came.push({ words: `${def.name}: ${uncap(step.name)}.`, at: strikes(env, def, e.round)?.at ?? null, panel: open ? { kind: 'forecast', condition: e.condition, round: e.round } : { kind: 'thing' } });
    }
    if (e.type === 'trainAsk' && e.seat === env.seat && (e.what === 'agreed' || e.what === 'refused')) {
      answers.push({ words: `${seatName(env, scenario.timetable ?? null)} ${e.what === 'agreed' ? 'agrees to' : 'refuses'} what you asked for ${theTrain(env, e.service)}.`, at: { kind: 'service', service: e.service }, panel: { kind: 'thing' } });
    }
    // The opening has its own first sentence, and the round strip shows the forecast from the start.
    if (e.type === 'forecastNarrowed' && state.clock.round > 0) {
      const o = outlooks(env).find((x) => x.now.condition === e.condition && x.now.round === e.round);
      if (o && o.now.step === null && hurts(o)) clearer.push({ words: `The forecast is clearer. ${cap(whenOf(env, e.round))}: ${uncap(sayOf(o))}.`, at: o.at, panel: { kind: 'forecast', condition: e.condition, round: e.round } });
    }
  }
  const mine = (n: News): boolean => n.at?.kind === 'stretch' && crosses(env, n.at.stretch, state.clock.round);
  return [...broken.sort((a, b) => Number(mine(b)) - Number(mine(a))), ...answers, ...came, ...clearer].slice(0, MOST_NEWS);
}
