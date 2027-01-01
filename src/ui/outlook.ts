// What may come, read off the published likelihoods: in plain words, with the
// place it would strike, and whether that would hurt this seat. Nothing here
// knows more than the state says, and what is open is never told as settled.
import { roundOfYear } from '../shared/calendar';
import { TURNS_PER_ROUND } from '../shared/constants';
import { FIXED_ONE, mul, type Fixed } from '../shared/fixed';
import { likelihoodOf, rangeOf, type Likelihood } from '../shared/forecast';
import type { ProcessId, ServiceId, StretchId } from '../shared/ids';
import type { ConditionDef, ConditionEffect } from '../shared/scenario';
import type { ConditionState } from '../shared/state';
import type { Target } from '../shared/view';
import { loadIn, localRegions, routeOf, serviceOf } from './look';
import type { Game } from './model';
import { cap, fig, goods, roman, stretchName, uncap } from './words';

type Step = ConditionDef['steps'][number];
export interface Outlook {
  /** What it is told apart by. */
  key: string;
  def: ConditionDef;
  now: ConditionState;
  mildest: Step;
  worst: Step;
  /** How likely the worst step still open is. */
  worstIs: Likelihood;
  /** How likely it is that it does any harm at all. */
  harm: Likelihood;
  /** Where the harm would be done, or null when it would do none. */
  at: Target | null;
  /** Whether that is this seat's own work, or a line that its loads are booked over. */
  mine: boolean;
}

export const LIKELY: Record<Likelihood, string> = { ruledOut: 'ruled out', unlikely: 'unlikely', possible: 'possible', likely: 'likely', certain: 'certain' };

function harms(e: ConditionEffect): boolean {
  switch (e.kind) {
    case 'loss': return e.more > 0;
    case 'slowsLoading': return e.to < FIXED_ONE;
    case 'draw': return e.times > FIXED_ONE;
    case 'recharge': case 'yield': return e.times < FIXED_ONE;
    case 'closes': case 'damages': return true;
  }
}

/** Whether loads or people of this seat are booked over a stretch in a round, or the seat keeps the stretch. */
export function crosses(env: Game, stretch: StretchId, round: number): boolean {
  const { scenario, state } = env;
  const own = localRegions(env);
  const def = scenario.map!.stretches[stretch]!;
  if (own.includes(scenario.sites[def.site]!.region)) return true;
  const i = roundOfYear(scenario.length, round) - 1;
  return state.orders.some((o) => {
    const s = serviceOf(o);
    if (s === null || !state.services[s]!.runs || !routeOf(env, state, s).includes(def.path)) return false;
    const { from, to } = scenario.services[s]!;
    const l = loadIn(env, o, round - i, i);
    return (own.includes(from) || own.includes(to)) && (l.slots > 0 || l.seats > 0);
  });
}

function placeOf(env: Game, e: ConditionEffect, round: number): { at: Target; mine: boolean } | null {
  const { scenario, state } = env;
  const own = localRegions(env);
  const doing = (process: ProcessId) => {
    const all = scenario.sites.filter((s) => {
      const t = state.sites[s.id]!.technique;
      return [...s.capacity, ...(t === null ? [] : scenario.techniques[t]!.processes)].some((r) => r.process === process);
    });
    return all.find((s) => own.includes(s.region)) ?? all[0];
  };
  switch (e.kind) {
    case 'closes': case 'damages': return scenario.map && state.works ? { at: { kind: 'stretch', stretch: e.stretch }, mine: crosses(env, e.stretch, round) } : null;
    case 'loss': case 'slowsLoading': case 'yield': { const s = doing(e.process); return s ? { at: { kind: 'site', site: s.id }, mine: own.includes(s.region) } : null; }
    case 'draw': case 'recharge': {
      const { regions } = scenario.stocks[e.stock]!;
      const well = scenario.sites.find((s) => s.kind === 'waterworks' && regions.includes(s.region));
      return well ? { at: { kind: 'site', site: well.id }, mine: regions.some((r) => own.includes(r)) } : null;
    }
  }
}

/** Where a condition strikes, from the worst it can do down: known whatever comes. */
export function strikes(env: Game, def: ConditionDef, round: number): { at: Target; mine: boolean } | null {
  for (const s of [...def.steps].reverse()) for (const e of s.effects) { const p = placeOf(env, e, round); if (p) return p; }
  return null;
}

/** Everything published from this round on. What would hurt the seat comes first, then the sooner before the later. */
export function outlooks(env: Game): Outlook[] {
  const { scenario, state } = env;
  const { round } = state.clock;
  return (state.conditions ?? []).filter((x) => x.round >= round).flatMap((now): Outlook[] => {
    const def = scenario.conditions?.[now.condition];
    if (!def) return [];
    const { mildest, worst } = rangeOf(now);
    const weigh = (i: number): number => (now.step === null ? now.weights[i] ?? 0 : now.step === i ? FIXED_ONE : 0);
    const bad = def.steps.flatMap((s, i) => (weigh(i) > 0 && s.effects.some(harms) ? [i] : []));
    const place = def.steps[bad[bad.length - 1] ?? -1]?.effects.filter(harms).map((e) => placeOf(env, e, now.round)).find((p) => p !== null) ?? null;
    return [{
      key: `${now.condition}:${now.round}`, def, now, mildest: def.steps[mildest]!, worst: def.steps[worst]!, worstIs: likelihoodOf(weigh(worst)),
      harm: likelihoodOf(bad.reduce((n, i) => n + weigh(i), 0)), at: place?.at ?? null, mine: place?.mine ?? false,
    }];
  }).sort((a, b) => Number(hurts(b)) - Number(hurts(a)) || a.now.round - b.now.round || a.now.condition - b.now.condition);
}
/** Whether it is worth a player's eye: it may well come, and it would hurt. */
export const hurts = (o: Outlook): boolean => o.mine && o.harm !== 'ruledOut' && o.harm !== 'unlikely';

/** The round a forecast is about, as the round strip names it. */
export const whenOf = (env: Game, round: number): string => (round === env.state.clock.round ? 'this round' : `round ${roman(roundOfYear(env.scenario.length, round))}`);
/** Whether it has come and gone already: a line that was shut this morning is open again. */
export const isOver = (env: Game, o: Outlook): boolean => o.now.step !== null && o.worst.effects.length > 0 && o.worst.effects.every((e) => e.kind === 'closes' && env.state.clock.progress > e.until);

/** The one thing to say: what came, or the worst that still may and how likely that is. */
export const sayOf = (o: Outlook): string => (o.now.step !== null ? o.worst.name : `${o.worst.name}, ${LIKELY[o.worstIs]}`);
/** The two ends of what is still open. */
export const spanOf = (o: Outlook): string => (o.mildest === o.worst ? `${o.worst.name}.` : `At best: ${uncap(o.mildest.name)}. At worst: ${uncap(o.worst.name)}.`);

const PART = ['', 'the first quarter', 'the first half', 'the first three quarters', 'the whole'];
/** What a step does, in one line for each thing. */
export function doesOf(env: Game, step: Step): string[] {
  const { scenario } = env;
  const times = (t: Fixed): string => `${fig(t)} times as much as in an ordinary year`;
  return step.effects.map((e) => {
    switch (e.kind) {
      case 'loss': return `Lost from the open stacks: ${scenario.processes[e.process]!.inputs.map((q) => goods(env, mul(q.amount, e.more), q.good)).join(', ')}`;
      case 'slowsLoading': return `Loading by hand moves ${e.to * 4 === FIXED_ONE * 3 ? 'three quarters' : e.to * 2 === FIXED_ONE ? 'half' : fig(e.to)} of its usual loads where sacks are stacked in the open`;
      case 'draw': return `${scenario.processes[e.process]!.name}: pumps ${times(e.times)}`;
      case 'yield': return `${scenario.processes[e.process]!.name}: gives ${fig(e.times)} of what it gives in an ordinary year`;
      case 'recharge': return `The wells take in ${times(e.times)}`;
      case 'closes': return `No train passes between ${stretchName(env, e.stretch)} for about ${PART[Math.max(1, Math.round(((e.until - e.from) / TURNS_PER_ROUND) * 4))]} of the round`;
      case 'damages': return `${fig(e.slots)} loads a round fewer between ${stretchName(env, e.stretch)}, until track crews repair it`;
    }
  });
}
/** The stretch on the way of a service that is shut at this moment, and the name of what shuts it. Only what has come counts. */
export function shutFor(env: Game, service: ServiceId): { stretch: StretchId; by: string } | null {
  const way = routeOf(env, env.state, service);
  for (const s of env.scenario.map?.stretches ?? []) { const by = way.includes(s.path) ? shutBy(env, s.id) : null; if (by !== null) return { stretch: s.id, by }; }
  return null;
}
/** What shuts a stretch in this round, where that is known: the name of the step that came. */
export function shutBy(env: Game, stretch: StretchId): string | null {
  const { round, progress } = env.state.clock;
  for (const x of env.state.conditions ?? []) {
    if (x.round !== round || x.step === null) continue;
    const step = env.scenario.conditions?.[x.condition]?.steps[x.step];
    if (step?.effects.some((e) => e.kind === 'closes' && e.stretch === stretch && progress <= e.until)) return step.name;
  }
  return null;
}
export const headline = (env: Game, o: Outlook): string => `${cap(whenOf(env, o.now.round))}, ${uncap(o.def.name)}`;
