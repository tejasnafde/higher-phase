// What a bot does with grain that nobody at home or down the line will miss:
// it goes on to other cities. The store for a bad round is kept full by the
// plan as it stands, so there is nothing to settle about it.
import { at, F, ONE, stockIn } from './base';
import type { Desk } from './desk';
import { missedIn, type Replay } from './planner';
import { applyPlanning } from './planning';

/** Grain left lying in the leanest round while a harvest is still to come, in case it is a poor one. */
const IN_HAND = ONE; // tuning
const STEP = ONE / 4; // tuning
/** What the other end of the line keeps in its own stores beyond what it eats, for a train that is late. */
const THERE = 2 * ONE; // tuning

const sentBy = (w: Desk['w']): number => (w.sentOn ?? []).reduce((n, x) => n + x.amount, 0);
const total = (d: Desk): number => (d.s.length.years ?? 0) * d.s.length.roundsPerYear;

/** How much other cities would still lack at the end of the game, if grain went on being left over at the pace of the rounds played ahead. */
export function shortElsewhere(d: Desk, run: Replay): number {
  const { spare } = d.s;
  if (!spare) return 0;
  const region = at(d.s.sites, spare.from).region;
  const now = sentBy(d.w) + stockIn(d.c, region, spare.good);
  const then = sentBy(run.c.w) + stockIn(run.c, region, spare.good);
  const left = Math.max(0, total(d) - run.from - run.rounds);
  return Math.max(0, spare.need - then - Math.trunc(((then - now) * left) / Math.max(1, run.rounds)));
}

/** Sends no more down the line in the next round than is eaten there or kept for a late train. What stays behind can feed others. */
function holdBack(d: Desk): void {
  const { spare } = d.s;
  if (!spare) return;
  const place = d.w.clock.round % d.s.length.roundsPerYear;
  for (const o of [...d.w.orders]) {
    const t = o.terms;
    if (o.giver !== d.seat || o.status !== 'running' || t.kind !== 'delivery' || t.good !== spare.good || t.from !== at(d.s.sites, spare.from).region) continue;
    const now = d.replay();
    const over = now.trace.spare.filter((x) => x.region === t.to && x.good === t.good && x.round > now.from).reduce((n, x) => Math.min(n, x.amount), Infinity) - THERE;
    const less = Math.min(at(t.byRound, place), Math.trunc(over / STEP) * STEP);
    if (!(less > 0)) continue;
    const act = { type: 'setOrder' as const, order: o.id, terms: { ...t, byRound: t.byRound.map((n, i) => (i === place ? F(n - less) : n)) } };
    if (missedIn(d.play((c) => { applyPlanning(c, d.seat, act); }).trace) <= missedIn(now.trace)) d.plan(act);
  }
}

/** Sends on as much in a round as can go on in every round to come without anybody missing a meal for it. */
export function shareGrain(d: Desk): void {
  const { spare } = d.s;
  const plan = d.w.planned.spare;
  if (!spare || !plan || !d.regions.includes(at(d.s.sites, spare.from).region)) return;
  holdBack(d);
  const region = at(d.s.sites, spare.from).region;
  const put = (n: number) => ({ type: 'setSpare' as const, to: 'cities' as const, amount: F(n) });
  const play = (n: number) => d.play((c) => { applyPlanning(c, d.seat, put(n)); });
  const leanest = (run: Replay) => run.trace.spare.filter((x) => x.region === region && x.good === spare.good).reduce((n, x) => Math.min(n, x.amount), Infinity);
  const none = plan.cities === 0 ? d.replay() : play(0);
  const inHand = d.w.clock.round + d.s.length.roundsPerYear < total(d) ? Math.min(IN_HAND, leanest(none)) : 0;
  let n: number = at(d.s.paths, spare.path).freightSlots;
  for (; n > 0; n -= STEP) {
    const run = play(n);
    if (missedIn(run.trace) <= missedIn(none.trace) && leanest(run) >= inHand) break;
  }
  if (n !== d.sends) d.plan(put(n));
}
