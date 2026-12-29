// Asking the one council that keeps the timetable for a change to a train: what
// is wished, in words, which other ways a train could go, and what a change
// would do to the other trains and to those who wait for the loads.
import type { PlanningAct, PlanningCommand } from '../shared/commands';
import { TURNS_PER_ROUND } from '../shared/constants';
import type { Fixed } from '../shared/fixed';
import type { PathId, SeatId, ServiceId, StretchId } from '../shared/ids';
import type { ShortageCard, TrainAsk, TrainWish, WorldState } from '../shared/state';
import { booked, cardsFor, cardsIf, deskOf, keeper, kept, loadIn, localRegions, planned, routeOf, serviceOf, setsTrains, thisRound, waitsBehind } from './look';
import { refuse, type Game, type Model, type Result } from './model';
import { headline, outlooks, sayOf } from './outlook';
import { otherEnd } from './route';
import { lay } from './views/parts';
import { cap, fig, goodName, list, pathName, plural, regionName, roman, seatName, serviceName, theSeat, uncap } from './words';

/** Whether this seat has somebody to ask: another council keeps the timetable. */
export const asksTrains = (env: Game): boolean => keeper(env) !== null && env.seat !== null && env.seat !== keeper(env);

/** Whether a train has left this round, or missed its hour. Then nothing about it can be changed before the next round opens. */
export function hasLeft(env: Game, service: ServiceId): boolean {
  const { clock, works, services } = env.state;
  if (!works) return false;
  const t = works.trains.find((x) => x.service === service);
  if (t && t.status !== 'standing' && t.status !== 'loading') return true;
  return clock.phase === 'dispatch' && clock.progress > Math.floor((TURNS_PER_ROUND * services[service]!.window) / env.scenario.rules.windows.length);
}
/** The train that a change on the desk has to wait for, or null when it can be sent now. */
export function waitsFor(env: Game, c: PlanningAct): ServiceId | null {
  const about = c.type === 'setService' || c.type === 'setRoute' || (c.type === 'askForTrain' && c.wish !== null) || (c.type === 'answerTrain' && c.agree) ? c.service : null;
  return about !== null && hasLeft(env, about) ? about : null;
}

export const openAsk = (w: WorldState, service: ServiceId, seat: SeatId | null): TrainAsk | undefined => w.services[service]?.asks?.find((x) => x.seat === seat && x.answer === undefined);
/** How this seat would have a train run: what it asks for already, else as it runs now. */
export function wishOf(env: Game, m: Model, service: ServiceId): TrainWish {
  const w = planned(env, m);
  const now = w.services[service]!;
  return openAsk(w, service, env.seat)?.wish ?? { runs: now.runs, window: now.window, priority: now.priority, route: null };
}

/** A train inside a sentence. A name that begins with a place keeps its capital. */
export function theTrain(env: Game, service: ServiceId): string {
  const name = serviceName(env, service);
  const { seats, regions, paths, map } = env.scenario;
  const places = [...seats.map((x) => x.name), ...regions.map((x) => x.name), ...paths.map((x) => x.name.split(',')[1] ?? ''), ...(map?.stretches ?? []).map((x) => x.name)].flatMap((x) => x.split(/[\s,]+/));
  return `the ${places.includes(name.split(' ')[0]!) ? name : uncap(name)}`;
}
const same = (a: readonly PathId[], b: readonly PathId[]): boolean => a.length === b.length && a.every((p, i) => p === b[i]);
/** A way by the first line that tells it from another way. */
export const wayName = (env: Game, way: readonly PathId[], from: readonly PathId[]): string => uncap(pathName(env, way.find((p) => !from.includes(p)) ?? way[0] ?? -1));

/** What a wish would change against a state, or null when the train runs so already. */
export function wishWords(env: Game, w: WorldState, service: ServiceId, wish: TrainWish): string | null {
  const now = w.services[service]!;
  const way = routeOf(env, w, service);
  const parts: ((x: string) => string)[] = [];
  if (!wish.runs) { if (now.runs) parts.push((x) => `cancel ${x} for this year`); } else {
    if (!now.runs) parts.push((x) => `run ${x} this year`);
    if (wish.route && !same(wish.route, way)) parts.push((x) => `send ${x} by ${wayName(env, wish.route!, way)}`);
    if (wish.window !== now.window) parts.push((x) => `move ${x} to the ${uncap(env.scenario.rules.windows[wish.window] ?? '')}`);
    if (wish.priority !== now.priority) parts.push((x) => `let ${x} ${wish.priority ? 'go first' : 'give way'} on a shared line`);
  }
  return parts.length === 0 ? null : list(parts.map((p, i) => p(i === 0 ? theTrain(env, service) : 'it')));
}

/** The same change as something that is so: the grain train goes by the older line. Null when there is none. */
function thenWords(env: Game, now: Omit<TrainWish, 'route'>, way: readonly PathId[], service: ServiceId, wish: TrainWish): string | null {
  const parts: string[] = [];
  if (!wish.runs) { if (now.runs) parts.push('does not run this year'); } else {
    if (!now.runs) parts.push('runs this year');
    if (wish.route && !same(wish.route, way)) parts.push(`goes by ${wayName(env, wish.route, way)}`);
    if (wish.window !== now.window) parts.push(`leaves in the ${uncap(env.scenario.rules.windows[wish.window] ?? '')}`);
    if (wish.priority !== now.priority) parts.push(`${wish.priority ? 'goes first' : 'gives way'} on a shared line`);
  }
  return parts.length === 0 ? null : `${theTrain(env, service)} ${list(parts)}`;
}
/** What the asks among some acts would change, told while the trains still run as before. An answer is told in these words. */
export function rememberAsks(m: Model, env: Game, acts: readonly PlanningAct[]): Model['asked'] {
  const out = { ...m.asked };
  for (const c of acts) if (c.type === 'askForTrain' && c.wish) {
    const now = env.state.services[c.service]!;
    out[c.service] = { wish: JSON.stringify(c.wish), words: thenWords(env, now, routeOf(env, env.state, c.service), c.service, c.wish) ?? '' };
  }
  return out;
}
/** The keeper's answer to this seat in one sentence, or null while there is none. */
export function answerWords(env: Game, m: Model, service: ServiceId): string | null {
  const ask = env.state.services[service]?.asks?.find((a) => a.seat === env.seat);
  if (!ask?.answer) return null;
  const who = seatName(env, keeper(env));
  if (ask.answer === 'refused') return `${who} refuses to ${wishWords(env, env.state, service, ask.wish) ?? `change ${theTrain(env, service)}`}.`;
  const known = m.asked[service];
  if (known && known.words !== '' && known.wish === JSON.stringify(ask.wish)) return `${who} agrees: ${known.words}.`;
  // Asked before the game was opened again: what was new in it is not known any more, so how the train runs now is told whole.
  const { route } = ask.wish;
  const now = env.state.services[service]!;
  const way = route && waysOf(env, service).find((x) => !same(x, route));
  return `${who} agrees: ${way ? thenWords(env, now, way, service, { ...ask.wish, runs: now.runs, window: now.window, priority: now.priority }) : `${theTrain(env, service)} ${now.runs ? `leaves in the ${uncap(env.scenario.rules.windows[now.window] ?? '')} and ${now.priority ? 'goes first' : 'gives way'} on a shared line` : 'does not run this year'}`}.`;
}

/** Every way a train could take from where it starts to where it goes, the shortest first. */
export function waysOf(env: Game, service: ServiceId): PathId[][] {
  if (!env.scenario.map) return [];
  const def = env.scenario.services[service]!;
  const out: PathId[][] = [];
  const go = (at: number, been: readonly number[], way: readonly PathId[]): void => {
    if (at === def.to) { out.push([...way]); return; }
    for (const p of env.scenario.paths) {
      const to = p.ends.includes(at as never) ? otherEnd(env.scenario, at as never, [p.id]) : null;
      if (to !== null && !been.includes(to)) go(to, [...been, to], [...way, p.id]);
    }
  };
  go(def.from, [def.from], []);
  return out.sort((a, b) => a.length - b.length);
}

/** Lays an ask on the desk, as every ask of another council goes. A wish for what is so already takes the ask back. */
export function askFor(m: Model, env: Game, service: ServiceId, wish: TrainWish | null): Result {
  const w = planned(env, m);
  const tidy = wish && { ...wish, route: wish.route && !same(wish.route, routeOf(env, w, service)) ? [...wish.route] : null };
  const words = tidy && wishWords(env, w, service, tidy);
  const stood = openAsk(env.state, service, env.seat) !== undefined;
  return lay(m, env, { type: 'askForTrain', service, wish: words ? tidy : null }, words ? `In your draft: ask ${theSeat(env, keeper(env))} to ${words}.` : stood ? 'In your draft: the request is withdrawn.' : 'That is how the train runs already. Nothing is requested.');
}
/** Sends a train another way, or asks the one who may. */
export function sendBy(m: Model, env: Game, service: ServiceId, route: readonly PathId[]): Result {
  if (setsTrains(env)) return lay(m, env, { type: 'setRoute', service, route: [...route] }, `In your draft: ${serviceName(env, service)} takes another route.`);
  if (!asksTrains(env)) return refuse(m, 'You are watching. Only a delegation can change things.');
  return askFor(m, env, service, { ...wishOf(env, m, service), route: [...route] });
}

/** The keeper's answer goes on the desk. Two wishes for one train cannot both be granted, so agreeing to one takes back an agreement to another. */
export function answer(m: Model, env: Game, service: ServiceId, from: SeatId, agree: boolean): Result {
  const clear = agree ? without(m, (c) => c.type === 'answerTrain' && c.service === service && c.from !== from && c.agree) : m;
  return lay(clear, env, { type: 'answerTrain', service, from, agree }, `In your draft: you ${agree ? 'agree to' : 'refuse'} the request from ${theSeat(env, from)}.`);
}
/** Takes changes off the open desk. */
export function without(m: Model, drop: (c: PlanningCommand) => boolean): Model {
  const desk = deskOf(m);
  if (!desk.commands.some(drop)) return m;
  const next = { ...desk, commands: desk.commands.filter((c) => !drop(c)) };
  return { ...m, desks: m.desk === 0 ? [next, m.desks[1]] : [m.desks[0], next] };
}

/** What a change to a train would do to others. `short` is null where it cannot be tried, as the train is on its way, and undefined while it is worked out. */
export interface Effects { trains: string[]; short: { words: string; worse: boolean }[] | null | undefined }

/** Works out what granting a wish would do, against the plan as this seat sees it. */
export function effectsOf(env: Game, m: Model, service: ServiceId, wish: TrainWish): Effects {
  const left = hasLeft(env, service);
  const trains = kept(env, m, `wish:${service}:${JSON.stringify(wish)}`, () => {
    const before = planned(env, m);
    const row = { ...before.services[service]!, runs: wish.runs, window: wish.window, priority: wish.priority, ...(wish.route ? { route: wish.route } : {}) };
    const after: WorldState = { ...before, services: before.services.map((s) => (s.id === service ? row : s)) };
    return trainsMoved(env, before, after, service, left);
  });
  return { trains, short: left ? null : needsMoved(env, m, service, wish) };
}

function trainsMoved(env: Game, before: WorldState, after: WorldState, service: ServiceId, left: boolean): string[] {
  const now = thisRound(env);
  const start = env.state.clock.round - now;
  const rounds = Array.from({ length: env.scenario.length.roundsPerYear }, (_, i) => i).filter((i) => (left ? i > now : i >= now));
  const when = (all: readonly number[]): string => `in ${all.length > 1 ? 'rounds' : 'round'} ${list(all.map((i) => roman(i + 1)))}`;
  const out: string[] = [];
  const waits = (w: WorldState, s: ServiceId, i: number): ServiceId | null => waitsBehind(env, w, s, start, i)?.behind ?? null;
  for (const s of env.scenario.services) {
    const more = rounds.filter((i) => waits(before, s.id, i) === null && waits(after, s.id, i) !== null);
    const less = rounds.filter((i) => waits(before, s.id, i) !== null && waits(after, s.id, i) === null);
    if (more.length > 0) out.push(`${cap(theTrain(env, s.id))} would wait behind ${theTrain(env, waits(after, s.id, more[0]!)!)} ${when(more)}. Its last load arrives a round late.`);
    if (less.length > 0) out.push(`${cap(theTrain(env, s.id))} would no longer wait behind ${theTrain(env, waits(before, s.id, less[0]!)!)} ${when(less)}.`);
  }
  for (const p of env.scenario.paths) for (const kind of ['slots', 'seats'] as const) {
    const [was, is] = [before, after].map((w) => rounds.map((i) => { const b = booked(env, w, p.id, start, i); return kind === 'slots' ? { used: b.slots, open: b.openSlots } : { used: b.seats, open: b.openSeats }; })) as [{ used: Fixed; open: Fixed }[], { used: Fixed; open: Fixed }[]];
    const over = is.flatMap((b, k) => (b.used > b.open && b.used > was[k]!.used ? [k] : []));
    const worst = over.reduce((a, k) => (is[k]!.used > is[a]!.used ? k : a), over[0] ?? 0);
    if (over.length > 0) out.push(`${cap(uncap(p.name))}: up to ${fig(is[worst]!.used)} ${kind === 'slots' ? 'loads' : 'seats'} booked ${when(over.map((k) => rounds[k]!))}, and only ${fig(is[worst]!.open)} can pass.`);
  }
  const [old, next] = [routeOf(env, before, service), routeOf(env, after, service)];
  for (const o of outlooks(env)) {
    const hit = stretchesOf(o.worst.effects).find((s) => { const { path } = env.scenario.map!.stretches[s]!; return next.includes(path) && !old.includes(path); });
    if (hit !== undefined) out.push(`On the new route: ${uncap(headline(env, o))}. ${sayOf(o)}.`);
  }
  return out;
}

function needsMoved(env: Game, m: Model, service: ServiceId, wish: TrainWish): Effects['short'] {
  const { route, ...times } = wish;
  const change = [{ type: 'setService', service, ...times }, ...(route ? [{ type: 'setRoute', service, route }] : [])];
  // The keeper tries it on top of its own desk. Anybody else can only try it as the keeper would do it, on the plan as it stands.
  const mine = setsTrains(env);
  const seat = keeper(env) ?? env.seat ?? (0 as SeatId);
  const desk = mine ? deskOf(m).commands : [];
  const trial = { seat, name: '', commands: [...desk, ...change.map((c) => ({ ...c, seat, round: env.state.clock.round }) as PlanningCommand)] };
  const [was, is] = [mine ? cardsFor(env, deskOf(m)) : env.state.shortages, cardsIf(env, trial)];
  if (!is) return undefined;
  const of = (all: readonly ShortageCard[], c: ShortageCard): number => all.find((x) => x.region === c.region && x.good === c.good)?.shortInAll ?? 0;
  const every = [...is, ...was.filter((c) => !is.some((x) => x.region === c.region && x.good === c.good))];
  return every.flatMap((c) => {
    const by = of(is, c) - of(was, c);
    return by === 0 ? [] : [{ worse: by > 0, words: `${goodName(env, c.good)} missing at ${regionName(env, c.region)}: ${fig(Math.abs(by) as Fixed)} ${by > 0 ? 'more' : 'less'} over the next ${plural(env.scenario.rules.previewRounds, 'round')}.` }];
  }).sort((a, b) => Number(b.worse) - Number(a.worse));
}

export const stretchesOf = (effects: readonly { kind: string; stretch?: StretchId }[]): StretchId[] => effects.flatMap((e) => ((e.kind === 'closes' || e.kind === 'damages') && e.stretch !== undefined ? [e.stretch] : []));

/** Trains that this seat has a hand in and that are booked over a line, each with a way round it. */
export function waysRound(env: Game, m: Model, path: PathId): { service: ServiceId; way: PathId[]; asked: boolean }[] {
  const w = planned(env, m);
  const own = localRegions(env);
  const start = env.state.clock.round - thisRound(env);
  return env.scenario.services.flatMap((s) => {
    const now = routeOf(env, w, s.id);
    if (!w.services[s.id]!.runs || !now.includes(path) || !(setsTrains(env) || own.includes(s.from) || own.includes(s.to))) return [];
    const loaded = w.orders.some((o) => serviceOf(o) === s.id && Array.from({ length: env.scenario.length.roundsPerYear }, (_, i) => loadIn(env, o, start, i)).some((l) => l.slots > 0 || l.seats > 0));
    const way = loaded ? waysOf(env, s.id).find((x) => !x.includes(path)) : undefined;
    if (!way) return [];
    const wish = openAsk(w, s.id, env.seat)?.wish.route;
    return [{ service: s.id, way, asked: !!wish && !wish.includes(path) }];
  });
}
