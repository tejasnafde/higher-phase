// The timetable in the hands of a bot, and what others ask of it. The delegation
// that keeps the timetable sends a train that would be late another way, and
// answers every ask in the round it is put. The others ask a person who keeps it.
import type { PathId, RegionId, ServiceId } from '../shared/ids';
import type { Scenario } from '../shared/scenario';
import type { TrainAsk, TrainRefusal, TrainWish } from '../shared/state';
import { at, ONE, routeOf } from './base';
import { mapOf } from './buildings';
import { textOf } from './codec';
import { Desk } from './desk';
import { missedIn, type Replay } from './planner';
import { gone, hasWindowPassed, lateTrains } from './trains';

/** Every way between two regions that passes no place twice. */
function waysBetween(s: Scenario, from: RegionId, to: RegionId, been: readonly RegionId[] = [from]): PathId[][] {
  if (from === to) return [[]];
  return s.paths.flatMap((p) => {
    const next = p.ends[0] === from ? p.ends[1] : p.ends[1] === from ? p.ends[0] : null;
    return next === null || been.includes(next) ? [] : waysBetween(s, next, to, [...been, next]).map((rest) => [p.id, ...rest]);
  });
}
/** Freight services that would be late, or find their line cut; for the keeper, also those that have been sent round. */
const inTrouble = (d: Desk, sentRound: boolean): ServiceId[] => {
  const late = lateTrains(d.c);
  return d.s.services.filter((v) => {
    const now = at(d.w.services, v.id);
    const cut = routeOf(d.c, v.id).some((p) => (d.w.works?.stretches ?? []).some((x) => x.damage && at(mapOf(d.c).stretches, x.id).path === p));
    return now.runs && v.freightSlots > 0 && ((sentRound && now.route !== undefined) || cut || late.includes(v.id));
  }).map((v) => v.id);
};
/** What people go without in this round and the next: what comes too late to be mended by another plan. */
const missedSoon = (run: Replay): number => run.trace.missed.reduce((n, m) => n + (m.round <= run.from + 1 ? m.short : 0), 0);
/** What people go without over the rounds ahead, then soon: a train a round late moves the hunger into one bad round. */
const hunger = (run: Replay): [number, number] => [missedIn(run.trace), missedSoon(run)];
const by = (a: readonly number[], b: readonly number[]): number => a.map((n, i) => n - at(b, i)).find((n) => n !== 0) ?? 0;

/** The way that serves people best for a train, null when the present one does, and what it saves them. */
function bestWay(d: Desk, service: ServiceId): { route: PathId[]; saves: number } | null {
  const { s } = d;
  const v = at(s.services, service);
  const seen = [null, ...waysBetween(s, v.from, v.to)].flatMap((route) => {
    const trial = new Desk(d.w, s, s.timetable ?? d.seat);
    if (route && !trial.plan({ type: 'setRoute', service, route })) return [];
    // ponytail: what people miss, then trains late today, then the usual way; no windows are tried.
    return [{ route, cost: [...hunger(trial.replay()), lateTrains(trial.c).length, trial.w.services[service]?.route === undefined ? 0 : 1] }];
  });
  const now = at(seen, 0).cost;
  const best = [...seen].sort((a, b) => by(a.cost, b.cost))[0];
  return best?.route && by(best.cost, now) < 0 ? { route: best.route, saves: at(now, 0) - at(best.cost, 0) || at(now, 1) - at(best.cost, 1) } : null;
}
const asksOf = (d: Desk, service: ServiceId): readonly TrainAsk[] => at(d.w.services, service).asks ?? [];

/** Keeps the timetable: a train that would be late, or finds its line cut, goes another way, and comes back when it can. */
export function dispatch(d: Desk): void {
  if (d.s.timetable !== d.seat) return;
  for (const service of inTrouble(d, true)) {
    // What was agreed with another council holds for the round.
    if (asksOf(d, service).some((a) => a.answer === 'agreed')) continue;
    const best = bestWay(d, service);
    if (best) d.plan({ type: 'setRoute', service, route: best.route });
  }
}

/** How much a train matters in this round: one that goes first before one that does not, then by what it carries. */
function weightOf(d: Desk, service: ServiceId): number {
  const { round } = d.w.clock;
  const load = d.w.orders.reduce((n, o) => {
    if (o.status !== 'running' || o.firstRound > round || (o.lastRound ?? round) < round || !('service' in o.terms) || o.terms.service !== service) return n;
    return n + (o.terms.kind === 'kit' ? ONE : at(o.terms.byRound, round % d.s.length.roundsPerYear));
  }, 0);
  return load === 0 ? 0 : load + (at(d.w.services, service).priority ? 1000 * ONE : 0);
}

/**
 * Answers every open ask. It agrees when nobody goes short for it and no train that matters more is made late. Of asks
 * for one train that contradict each other it takes the one that serves people best, then the one that leaves fewer trains late, then the lower seat, and refuses the rest.
 */
export function answerTrains(d: Desk): void {
  const { s } = d;
  if (s.timetable !== d.seat) return;
  for (const { id: service } of s.services) {
    const open = asksOf(d, service).filter((a) => a.answer === undefined);
    if (open.length === 0) continue;
    const before = hunger(d.replay());
    const late = lateTrains(d.c);
    // A wish says how the whole service would run, so another one would undo what was agreed.
    const agreed = asksOf(d, service).find((a) => a.answer === 'agreed');
    const no = new Map<number, TrainRefusal>();
    const refuse = (a: TrainAsk, why: TrainRefusal) => { no.set(a.seat, why); return []; };
    const seen = open.flatMap((a) => {
      const trial = new Desk(d.w, s, d.seat);
      if (agreed && textOf(agreed.wish) !== textOf(a.wish)) return refuse(a, 'other');
      if (!trial.plan({ type: 'answerTrain', service, from: a.seat, agree: true })) return refuse(a, 'gone');
      const missed = hunger(trial.replay());
      const then = lateTrains(trial.c);
      const worse = then.some((x) => x !== service && !late.includes(x) && weightOf(d, x) > weightOf(d, service));
      return by(missed, before) > 0 ? refuse(a, 'hunger') : worse ? refuse(a, 'late') : [{ wish: textOf(a.wish), cost: [...missed, then.length, a.seat] }];
    }).sort((a, b) => by(a.cost, b.cost));
    for (const a of open) {
      const agree = textOf(a.wish) === seen[0]?.wish;
      if (!d.plan({ type: 'answerTrain', service, from: a.seat, agree, ...(agree ? {} : { why: no.get(a.seat) ?? 'other' }) }) && agree) d.plan({ type: 'answerTrain', service, from: a.seat, agree: false, why: 'gone' });
    }
  }
}
/** A bot that only holds a seat changes nothing, and says so. */
export function refuseTrains(d: Desk): void {
  if (d.s.timetable !== d.seat) return;
  for (const { id: service } of d.s.services) for (const a of asksOf(d, service)) if (a.answer === undefined) d.plan({ type: 'answerTrain', service, from: a.seat, agree: false, why: 'holds' });
}

/** Asks a person who keeps the timetable to send a train that carries something of ours another way, when that would clearly feed more people. */
export function askTrains(d: Desk): void {
  const { s } = d;
  const keeper = s.timetable;
  if (keeper === undefined || keeper === d.seat || at(d.w.seats, keeper).control !== 'player') return;
  for (const service of inTrouble(d, false)) {
    if (gone(d.c, service) || hasWindowPassed(d.c, service)) continue;
    const ours = d.w.orders.some((o) => o.status === 'running' && 'service' in o.terms && o.terms.service === service && (o.giver === d.seat || o.recipient === d.seat));
    // Once in a round for a train, whoever asked and whatever was answered.
    if (!ours || asksOf(d, service).length > 0) continue;
    const best = bestWay(d, service);
    if (!best || best.saves < ONE) continue;
    const { runs, window, priority } = at(d.w.services, service);
    const wish: TrainWish = { runs, window, priority, route: best.route };
    d.plan({ type: 'askForTrain', service, wish });
  }
}
