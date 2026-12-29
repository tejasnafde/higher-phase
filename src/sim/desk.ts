// What every bot works with: a copy of the world to try its acts on, and the
// order in which it judges two futures.
import type { Act, Command, PlanningAct } from '../shared/commands';
import type { DraftId, PathId, RegionId, SeatId, ServiceId, SiteId } from '../shared/ids';
import type { Scenario } from '../shared/scenario';
import type { BotReason, Comparison, DraftTerms, KitReason, SowingNeed, SowingReason, WorldState } from '../shared/state';
import { at, cloneWorld, F, indexOf, legsOf, ONE, type Ctx } from './base';
import { comparisonOf, missedIn, replay, replayDraft, type Replay } from './planner';
import { applyPlanning } from './planning';

/** What decided a bot. */
export type Reason = BotReason | SowingReason | SowingNeed | KitReason;

/** A command, and for a vote, a change of crop, a kit or help with a railhead what decided it. */
export interface BotAct { command: Command; reason?: Reason }

// Judging.

export interface Judged { id: DraftId | null; rows: Comparison; broken: number }

export function judged(state: WorldState, s: Scenario, id: DraftId | null, terms: DraftTerms | null): Judged {
  const run = replayDraft(state, s, terms);
  return { id, rows: comparisonOf(run, state, terms), broken: run.trace.broken.length };
}

/** The first difference between two drafts, in the bots' fixed order. Positive when `a` is better. */
export function firstDifference(s: Scenario, line: number, a: Judged, b: Judged): { reason: BotReason; better: number } {
  const said = (decidedBy: BotReason['decidedBy'], row: BotReason['row'], better: number) => ({ reason: { decidedBy, row, difference: F(Math.abs(better)) }, better });
  if (a.rows.needsMissed !== b.rows.needsMissed) return said('unmetNeeds', 'needsMissed', b.rows.needsMissed - a.rows.needsMissed);
  if (a.broken !== b.broken) return said('brokenObligations', null, (b.broken - a.broken) * ONE);
  for (const row of at(s.lines, line).tieBreak) {
    if (row === 'reserves') {
      const other = a.rows.reserves.find((q, i) => q.amount !== b.rows.reserves[i]?.amount);
      if (other) return said('linePriority', row, other.amount - (b.rows.reserves.find((q) => q.good === other.good)?.amount ?? 0));
    } else if (a.rows[row] !== b.rows[row]) return said('linePriority', row, b.rows[row] - a.rows[row]);
  }
  // Nothing differs: the lower id, and a draft before carrying on.
  return { reason: { decidedBy: 'draftOrder', row: null, difference: F(0) }, better: (b.id ?? Infinity) > (a.id ?? Infinity) ? 1 : -1 };
}

// The desk: a copy of the world on which a bot tries its acts.

export class Desk {
  readonly acts: BotAct[] = [];
  readonly c: Ctx;
  /** What the plan sends on to other cities in a round, as the bot found it. */
  readonly sends: number;
  constructor(state: WorldState, readonly s: Scenario, readonly seat: SeatId) {
    this.c = { s, ix: indexOf(s), w: cloneWorld(state), ev: [], trace: null, bump: null };
    this.sends = this.w.planned.spare?.cities ?? 0;
    this.setAside();
  }
  /**
   * Spare grain decides nothing else. A bot plans as if none went on to other cities, or it would cut the trains that feed people
   * for them, and as if nothing were in the store that opens by itself, so that it is full when a bad round comes.
   */
  private setAside(): void {
    const { w, s: { spare } } = this;
    if (!spare || !w.planned.spare) return;
    w.planned.spare = { cities: F(0), store: F(0) };
    const kept = new Set(w.receipts.flatMap((r) => (r.store === undefined ? [] : [r.id])));
    w.actual.transit = w.actual.transit.filter((t) => !kept.has(t.receipt));
    for (const { stock } of [w.actual, w.reported]) for (const q of at(stock, spare.store.site)) if (q.good === spare.good) q.amount = F(0);
  }
  get w(): WorldState { return this.c.w; }
  get regions(): readonly RegionId[] { return this.w.regions.filter((r) => r.seat === this.seat).map((r) => r.id); }
  /** Tries a planning act, and keeps it if it would be worked. */
  plan(act: PlanningAct, reason?: Reason): boolean {
    if (applyPlanning(this.c, this.seat, act) !== null) return false;
    this.send(act, reason);
    return true;
  }
  send(act: Act, reason?: Reason): void {
    const command = { seat: this.seat, round: this.w.clock.round, ...act };
    this.acts.push(reason ? { command, reason } : { command });
  }
  replay(): Replay { return replay(this.w, this.s); }
  /** The plan replayed with something changed first. */
  play(prepare: (c: Ctx) => void): Replay { return replay(this.w, this.s, prepare); }
  /** What people in the seat's own regions go without in a replay. */
  own(run: Replay): number { return run.trace.missed.reduce((n, m) => n + (this.regions.includes(m.region) ? m.short : 0), 0); }
}

/** Room left on a train in a round of the year, once the running orders are aboard. */
export function roomOn(c: Ctx, service: ServiceId, round: number): number {
  const place = round % c.s.length.roundsPerYear;
  return c.w.orders.reduce<number>((n, o) => n - (o.status === 'running' && o.terms.kind === 'delivery' && o.terms.service === service && o.firstRound <= round && (o.lastRound ?? round) >= round
    ? at(o.terms.byRound, place) : 0), at(c.s.services, service).freightSlots);
}

/** A train that can take a kit from one of the giver's regions to a site, one with room for it before one without. */
export function trainFor(c: Ctx, giver: SeatId, site: SiteId, round = c.w.clock.round): { service: ServiceId | null; legs: PathId[] } | null {
  const to = at(c.s.sites, site).region;
  const home = at(c.s.seats, giver).regions;
  if (home.includes(to)) return { service: null, legs: [] };
  let full: { service: ServiceId; legs: PathId[] } | null = null;
  for (const v of c.s.services) {
    if (v.freightSlots === 0 || !at(c.w.services, v.id).runs) continue;
    for (const from of home) {
      const legs = legsOf(c, v.id, from, to);
      if (!legs) continue;
      if (roomOn(c, v.id, round) >= ONE) return { service: v.id, legs };
      full ??= { service: v.id, legs };
    }
  }
  return full;
}

/** Raises a delivery when others go without and there is grain to spare. */
export function shareSpare(d: Desk): void {
  const { s } = d;
  for (const o of [...d.w.orders]) {
    if (o.giver !== d.seat || o.terms.kind !== 'delivery' || o.status !== 'running') continue;
    const t = o.terms;
    const before = d.replay();
    const need = before.trace.idle.filter((x) => x.region === t.to && x.cause.kind === 'good' && x.cause.good === t.good)
      .reduce((n, x) => n + (x.cause.kind === 'good' ? x.cause.short : 0), 0);
    if (need === 0) continue;
    const spare = before.trace.spare.filter((x) => x.region === t.from && x.good === t.good).reduce((n, x) => Math.min(n, x.amount), Infinity);
    const slots = at(s.services, t.service).freightSlots;
    for (let place = t.byRound.length - 1; place >= 0; place -= 1) {
      const more = Math.min(need, spare, slots - at(t.byRound, place));
      if (!Number.isFinite(more) || more < ONE) continue;
      const terms = { ...t, byRound: t.byRound.map((n, i) => (i === place ? F(n + more) : n)) };
      const after = replay(d.w, s, (c) => { applyPlanning(c, d.seat, { type: 'setOrder', order: o.id, terms }); });
      if (missedIn(after.trace) < missedIn(before.trace) && d.own(after) <= d.own(before)) {
        d.plan({ type: 'setOrder', order: o.id, terms });
        break;
      }
    }
  }
}
