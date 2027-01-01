// What the sheets read off the plan: the plan with the desk laid on it, the
// planner's cards, and sums that need no planner. Costly answers are kept until
// the world or the desk changes.
import type { Answers, Question } from '../shared/ask';
import type { PlanDraft, PlanningCommand } from '../shared/commands';
import { roundAt, roundOfYear, yearOf } from '../shared/calendar';
import { FIXED_ZERO, div, mul, sum, type Fixed } from '../shared/fixed';
import type { DraftId, GoodId, GroupId, OrderId, PathId, RegionId, SeatId, ServiceId } from '../shared/ids';
import type { KitValue, WorksPreview } from '../shared/sim';
import type { Comparison, DraftTerms, OrderState, ReceiptState, ShortageCard, WorldState } from '../shared/state';
import type { Sex } from '../shared/terms';
import { withDesk } from './desk';
import type { Game, Model } from './model';

/** One answer per question for as long as the world and the desk stay the same. */
class Memo {
  private epoch = '';
  private answers = new Map<string, unknown>();
  private readonly names = new WeakMap<object, number>();
  private count = 0;
  /** What is asked and not yet answered, by slot, and the last answer each slot had in this epoch. */
  private readonly asked = new Map<string, string>();
  private readonly last = new Map<string, unknown>();
  /** A desk or a draft is replaced when it changes, so the object itself names it. */
  name(o: object | null): number {
    if (o === null) return -1;
    let n = this.names.get(o);
    if (n === undefined) { n = this.count++; this.names.set(o, n); }
    return n;
  }
  has(env: Game, key: string): boolean { return `${env.epoch}|${this.name(env.sim)}` === this.epoch && this.answers.has(key); }
  private turn(env: Game): void {
    const epoch = `${env.epoch}|${this.name(env.sim)}`;
    if (epoch === this.epoch) return;
    this.epoch = epoch;
    for (const x of [this.answers, this.asked, this.last]) x.clear();
  }
  /**
   * The answer of the simulation, or undefined while it works on it; the page is built again when it has come. A slot holds one
   * question at a time. With nobody to ask, `work` answers at once.
   */
  ask<K extends Question['kind']>(env: Game, slot: string, key: string, question: Extract<Question, { kind: K }>, work: () => Answers[K]): Answers[K] | undefined {
    if (!env.asker) return this.get(env, key, work);
    this.turn(env);
    if (this.answers.has(key)) return this.answers.get(key) as Answers[K];
    if (this.asked.get(slot) === key) return undefined;
    this.asked.set(slot, key);
    const { epoch } = this;
    env.asker.ask<K>(slot, question, (answer) => {
      if (this.epoch !== epoch) return;
      if (this.asked.get(slot) === key) this.asked.delete(slot);
      this.answers.set(key, answer);
      this.last.set(slot, answer);
    });
    return undefined;
  }
  /** What a slot said last, of the world as it still is. */
  before<T>(slot: string): T | undefined { return this.last.get(slot) as T | undefined; }
  get<T>(env: Game, key: string, work: () => T): T {
    this.turn(env);
    if (!this.answers.has(key)) this.answers.set(key, work());
    return this.answers.get(key) as T;
  }
}
const memo = new Memo();

export const deskOf = (m: Model): PlanDraft => m.desks[m.desk];

/** The world as it would stand with the desk adopted. */
export function planned(env: Game, m: Model): WorldState {
  const desk = deskOf(m);
  return memo.get(env, `planned:${memo.name(desk)}`, () => withDesk(env.state, env.scenario, desk));
}

/** The planner's cards for a desk. With nothing on the desk, those the state already carries. Until new ones have come the last ones stay. */
export function cardsFor(env: Game, desk: PlanDraft): readonly ShortageCard[] {
  if (desk.commands.length === 0) return env.state.shortages;
  const slot = `cards:${desk.name}`;
  return memo.ask<'plan'>(env, slot, `cards:${memo.name(desk)}`, { kind: 'plan', draft: desk }, () => env.sim.previewPlan(env.state, env.scenario, desk))
    ?? memo.before<readonly ShortageCard[]>(slot) ?? env.state.shortages;
}
/** The cards with something tried on top of a desk, or undefined while they are worked out. */
export const cardsIf = (env: Game, draft: PlanDraft): readonly ShortageCard[] | undefined =>
  memo.ask<'plan'>(env, 'cards:trial', `trial:${JSON.stringify(draft)}`, { kind: 'plan', draft }, () => env.sim.previewPlan(env.state, env.scenario, draft));
export const cards = (env: Game, m: Model): readonly ShortageCard[] => cardsFor(env, deskOf(m));

/** Cards of projects that stand still or will. With building acts on the desk, those of the preview. */
export function stalls(env: Game, m: Model): readonly ShortageCard[] {
  const { works } = env.state;
  if (!works) return [];
  return forecast(env, m)?.projects.flatMap((p) => (p.card ? [p.card] : [])) ?? works.stalls;
}
/** Every project with the desk adopted, by the sim's own preview; null while the desk is empty, the preview does not exist or is still worked out. */
export function forecast(env: Game, m: Model, more: PlanningCommand | null = null): WorksPreview | null {
  const desk = deskOf(m);
  if (!env.sim.previewWorks || (desk.commands.length === 0 && more === null)) return null;
  const draft = more === null ? desk : { ...desk, commands: [...desk.commands, more] };
  return memo.ask<'works'>(env, more === null ? 'works' : 'works:trial', trialKey(desk, more), { kind: 'works', draft }, () => env.sim.previewWorks!(env.state, env.scenario, draft)) ?? null;
}
const trialKey = (desk: PlanDraft, more: PlanningCommand | null): string => `works:${memo.name(desk)}:${more === null ? '' : JSON.stringify(more)}`;
/** Whether a trial has an answer without working for it, or may be worked now. While the hand moves over new ground it has neither. */
export const answered = (env: Game, m: Model, more: PlanningCommand): boolean => env.calm || !env.sim.previewWorks || memo.has(env, trialKey(deskOf(m), more));
/** An answer kept for as long as the world and the desk stay as they are. */
export const kept = <T>(env: Game, m: Model, key: string, work: () => T): T => memo.get(env, `${key}|${memo.name(deskOf(m))}`, work);

/** The four rows, or null while they are worked out. */
export function compare(env: Game, draft: DraftTerms | null): Comparison | null {
  return memo.ask<'compare'>(env, draft === null ? 'compare:now' : 'compare', `compare:${memo.name(draft)}`, { kind: 'compare', terms: draft }, () => env.sim.compareDraft(env.state, env.scenario, draft)) ?? null;
}
/** What a kit is worth at each site, or null while it is worked out. */
export function kitValues(env: Game): readonly KitValue[] | null {
  return memo.ask<'kits'>(env, 'kits', 'kits', { kind: 'kits' }, () => env.sim.valueKits(env.state, env.scenario)) ?? null;
}
/** How a bot would vote if a draft on this table read as given. Nothing is sent: the bot reads a copy. Null while it is worked out. */
export function voteIf(env: Game, seat: SeatId, ballot: 'draftVote' | 'finalVote', draftId: DraftId | null, terms: DraftTerms | null) {
  return memo.ask<'vote'>(env, `vote:${seat}`, `vote:${seat}:${ballot}:${draftId}:${memo.name(terms)}`, { kind: 'vote', seat, ballot, draft: draftId, terms }, () => {
    let state = env.state;
    if (terms !== null && state.congress !== null) {
      state = JSON.parse(JSON.stringify(state)) as WorldState;
      const d = state.congress!.drafts.find((x) => x.id === draftId);
      if (d) { d.terms = terms; d.comparison = env.sim.compareDraft(env.state, env.scenario, terms); }
    }
    return env.sim.previewVote(state, env.scenario, seat, ballot);
  }) ?? null;
}

export const roundsOfYear = (env: Game): number[] => Array.from({ length: env.scenario.length.roundsPerYear }, (_, i) => i);
/** First round of the year shown on the sheet. */
export function yearStart(env: Game, m: Model): number {
  const l = env.scenario.length;
  return roundAt(l, yearOf(l, env.state.clock.round) + m.yearAhead, 1);
}
export const thisRound = (env: Game): number => roundOfYear(env.scenario.length, env.state.clock.round) - 1;

/** Whether an order holds in a round. */
export const holds = (o: OrderState, round: number): boolean =>
  o.status !== 'ended' && o.status !== 'suspended' && round >= o.firstRound && (o.lastRound === null || round <= o.lastRound);

/** What an order puts on its train in a round of the year that begins at `start`. */
export function loadIn(env: Game, o: OrderState, start: number, i: number): { slots: Fixed; seats: Fixed } {
  const none = { slots: FIXED_ZERO, seats: FIXED_ZERO };
  if (!holds(o, start + i)) return none;
  const t = o.terms;
  if (t.kind === 'delivery') return { slots: t.byRound[i] ?? FIXED_ZERO, seats: FIXED_ZERO };
  if (t.kind === 'travel') return { slots: FIXED_ZERO, seats: t.byRound[i] ?? FIXED_ZERO };
  if (t.kind === 'kit' && t.service !== null && t.technique !== null) {
    const fitting = env.scenario.techniques[t.technique]?.fitting;
    return { slots: env.scenario.kitTypes[t.kitType]?.freightSlots ?? FIXED_ZERO, seats: t.way === 'fitter' ? fitting?.seats ?? FIXED_ZERO : FIXED_ZERO };
  }
  return none;
}
export function serviceOf(o: OrderState): ServiceId | null {
  const t = o.terms;
  return t.kind === 'delivery' || t.kind === 'travel' || t.kind === 'kit' ? t.service : null;
}

/** The one council that sets when trains leave and by which line, or null where every council on the way may. */
export const keeper = (env: Game): SeatId | null => env.scenario.timetable ?? null;
export const setsTrains = (env: Game): boolean => keeper(env) === null || keeper(env) === env.seat;

/** The paths a service runs now: those a council has sent it by, else the scenario's. */
export const routeOf = (env: Game, state: WorldState, s: ServiceId): readonly PathId[] => state.services[s]?.route ?? env.scenario.services[s]?.route ?? [];

/** The train shown on the sheet of trains: the one chosen, else the first that carries something for this seat, else the first that carries. */
export function shownTrain(env: Game, m: Model): ServiceId {
  if (m.held) { const o = env.state.orders.find((x) => x.id === m.held!.order); const s = o && serviceOf(o); if (s !== null && s !== undefined) return s; }
  if (m.selection?.kind === 'service') return m.selection.service;
  const carry = planned(env, m).orders.filter((o) => serviceOf(o) !== null && o.status !== 'ended');
  const own = carry.find((o) => o.giver === env.seat || o.recipient === env.seat) ?? carry[0];
  return (own ? serviceOf(own) : null) ?? env.scenario.services[0]!.id;
}

/** What is booked on a path in a round, against what it can carry. */
export function booked(env: Game, state: WorldState, path: PathId, start: number, i: number) {
  const on = state.orders.filter((o) => {
    const s = serviceOf(o);
    return s !== null && state.services[s]?.runs && routeOf(env, state, s).includes(path);
  }).map((o) => loadIn(env, o, start, i));
  const p = state.paths[path]!;
  return { slots: sum(on.map((l) => l.slots)), seats: sum(on.map((l) => l.seats)), openSlots: p.freightSlots, openSeats: p.passengerSeats };
}

/** Where a train would leave its last wagon standing: a shared path and window, and no right to go first. */
export function waitsBehind(env: Game, state: WorldState, service: ServiceId, start: number, i: number): { path: PathId; behind: ServiceId } | null {
  const busy = (s: ServiceId): boolean => state.orders.some((o) => {
    if (serviceOf(o) !== s) return false;
    const l = loadIn(env, o, start, i);
    return l.slots > 0 || l.seats > 0;
  });
  const slots = sum(state.orders.filter((o) => serviceOf(o) === service).map((o) => loadIn(env, o, start, i).slots));
  const mine = state.services[service]!;
  if (slots === 0 || mine.priority || !mine.runs) return null;
  for (const path of routeOf(env, state, service)) {
    const other = state.services.find((s) => s.id !== service && s.runs && s.window === mine.window && s.priority
      && routeOf(env, state, s.id).includes(path) && busy(s.id));
    if (other) return { path, behind: other.id };
  }
  return null;
}

/** Reported stock of a good in a region, and what of it is held back. */
export function inStore(env: Game, state: WorldState, region: RegionId, good: GoodId): { stock: Fixed; held: Fixed } {
  const here = env.scenario.sites.filter((s) => s.region === region);
  return {
    stock: sum(here.flatMap((s) => (state.reported.stock[s.id] ?? []).filter((q) => q.good === good).map((q) => q.amount))),
    held: sum(here.flatMap((s) => (state.sites[s.id]?.reserves ?? []).filter((r) => r.good === good).map((r) => r.amount))),
  };
}

export const localRegions = (env: Game): readonly RegionId[] =>
  (env.seat === null ? env.scenario.regions.map((r) => r.id) : env.scenario.regions.filter((r) => env.state.regions[r.id]?.seat === env.seat).map((r) => r.id));
export const seatOfRegion = (env: Game, region: number) => env.state.regions[region]!.seat;

/** Seed already sown: what stands in the ground in a region, counted in the good it was sown from. */
export function sown(env: Game, state: WorldState, region: RegionId, good: GoodId): Fixed {
  const all = env.scenario.processes;
  const crops = all.flatMap((p) => p.inputs.filter((q) => q.good === good).flatMap((q) => p.outputs
    .filter((o) => all.some((reap) => reap.inputs.some((x) => x.good === o.good) && reap.outputs.some((x) => x.good === good)))
    .map((o) => ({ crop: o.good, per: div(q.amount, o.amount) }))));
  return sum(env.scenario.sites.filter((s) => s.region === region).flatMap((s) => (state.reported.stock[s.id] ?? []).flatMap((q) =>
    crops.filter((c) => c.crop === q.good).map((c) => mul(q.amount, c.per)))));
}

/** Seed in a set of regions: in store, in the ground, and asked for at the opening. */
export function seed(env: Game, state: WorldState, regions: readonly RegionId[]) {
  return env.scenario.sites.filter((s) => regions.includes(s.region)).flatMap((s) => s.reserves.filter((r) => r.purpose === 'seed').map((r) => ({
    site: s.id, good: r.good, whole: r.amount, sown: sown(env, state, s.region, r.good),
    held: state.sites[s.id]?.reserves.find((x) => x.good === r.good && x.purpose === 'seed')?.amount ?? FIXED_ZERO,
  })));
}
/** Unpaid shifts a week at home, housework and care together. */
export function unpaid(env: Game, week: 'now' | 'opening', state: WorldState, regions: readonly RegionId[], sex: Sex): Fixed {
  return sum(env.scenario.groups.filter((g) => regions.includes(g.region)).flatMap((g) =>
    (week === 'now' ? state.groups[g.id]!.week : g.week).filter((l) => l.sex === sex && l.kind !== 'assigned').map((l) => l.shifts)));
}
/** The longest combined week on the table: who works it, and how long it is. */
export function longestWeek(state: WorldState): { group: GroupId; sex: Sex; shifts: Fixed } | null {
  let best: { group: GroupId; sex: Sex; shifts: Fixed } | null = null;
  for (const g of state.groups) {
    for (const sex of ['women', 'men'] as const) if (best === null || g.weekPerCrew[sex] > best.shifts) best = { group: g.id, sex, shifts: g.weekPerCrew[sex] };
  }
  return best;
}

export const receiptIn = (state: WorldState, order: OrderId, round: number): ReceiptState | undefined => state.receipts.find((r) => r.order === order && r.round === round);
export const gapOf = (r: ReceiptState): Fixed => (r.sent - r.received - r.receivedLate) as Fixed;

/** Trained shifts a region can give in a week, and what its planned work asks. */
export function skilled(env: Game, state: WorldState, region: RegionId, good: GoodId, i: number): { asked: Fixed; have: Fixed } {
  const skills = env.scenario.skills.filter((s) => s.good === good);
  const have = sum(skills.flatMap((k) => state.groups.filter((g) => env.scenario.groups[g.id]!.region === region)
    .flatMap((g) => g.skills.filter((s) => s.skill === k.id).map((s) => mul(s.crews, k.shiftsPerCrew)))));
  const asked = sum(skills.flatMap((k) => state.planned.runs.filter((r) => env.scenario.sites[r.site]!.region === region)
    .flatMap((r) => env.scenario.processes[r.process]!.shifts.filter((s) => s.skill === k.id).map((s) => mul(s.shifts, r.byRound[i] ?? FIXED_ZERO)))));
  return { asked, have };
}

/** Kits that can still be sent, this year's and later ones. */
export const openKitsLeft = (env: Game, state: WorldState): number =>
  state.orders.filter((o) => o.terms.kind === 'kit' && o.status !== 'ended' && (o.lastRound === null || o.lastRound >= env.state.clock.round)).length;
