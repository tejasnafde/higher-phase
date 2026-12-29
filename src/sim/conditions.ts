// Weather, water and the line, as they differ from game to game. Nothing is
// drawn before it comes: the state holds likelihoods, so there is no answer
// for a preview or a bot to leak. A forecast counts each step by its
// likelihood; the round itself is worked on what came.
import { inSeason } from '../shared/calendar';
import type { PathId, ProcessId, StockId, StretchId } from '../shared/ids';
import type { ConditionDef, ConditionEffect, Scenario } from '../shared/scenario';
import type { ConditionState } from '../shared/state';
import { at, F, ONE, recipesAt, type Ctx, type Recipe } from './base';
import { measureLines } from './projects';

/** Rounds ahead for which likelihoods are published. */
const AHEAD = 2;

/** The next whole number below `n` from the one generator of the world. */
function roll(c: Ctx, n: number): number {
  c.w.rng = (c.w.rng + 0x6d2b79f5) >>> 0;
  let t = Math.imul(c.w.rng ^ (c.w.rng >>> 15), c.w.rng | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) % n;
}
/** The index that a roll falls on. */
function pick(c: Ctx, weights: readonly number[]): number {
  let left = roll(c, weights.reduce((n, x) => n + x, 0));
  return weights.findIndex((x) => (left -= x) < 0);
}

const mayCome = (s: Scenario, d: ConditionDef, round: number): boolean => round >= d.firstRound && inSeason(s.length, d.season, round);

/**
 * A sign of what is coming: it is one of two neighbouring steps. Each step gives half of its weight to the sign on
 * either side of it, so that over all the signs every step stays exactly as likely as it was.
 */
function narrow(c: Ctx, x: ConditionState): void {
  const n = x.weights.length;
  x.narrowed = true;
  if (n < 3) return;
  const parts = Array.from({ length: n - 1 }, (_, k) => [k, k + 1].map((i) => at(x.weights, i) * (i === 0 || i === n - 1 ? 2 : 1)));
  const k = pick(c, parts.map(([a = 0, b = 0]) => a + b));
  const [a = 0, b = 0] = at(parts, k);
  const first = Math.floor((a * ONE) / (a + b));
  x.weights = x.weights.map((_, i) => F(i === k ? first : i === k + 1 ? ONE - first : 0));
}

/** Decides what comes this round, for the conditions that are known at this moment of it. */
export function settleConditions(c: Ctx, known: ConditionDef['known']): void {
  const { round } = c.w.clock;
  for (const x of c.w.conditions ?? []) {
    const def = at(c.s.conditions ?? [], x.condition);
    if (x.round !== round || x.step !== null || def.known !== known) continue;
    x.step = pick(c, x.weights);
    c.ev.push({ type: 'conditionCame', condition: x.condition, round, step: x.step });
    for (const e of at(def.steps, x.step).effects) {
      if (e.kind !== 'damages' || !c.w.works) continue;
      const row = at(c.w.works.stretches, e.stretch);
      row.damage = F(Math.max(row.damage ?? 0, e.slots));
      c.ev.push({ type: 'stretchDamaged', stretch: row.id, slots: row.damage });
    }
  }
  if (c.w.works) measureLines(c);
}

/** At the opening of a round: publishes what may come, narrows what is a round away, and settles what is here. */
export function openConditions(c: Ctx): void {
  const defs = c.s.conditions;
  if (!defs) return;
  const { round } = c.w.clock;
  const end = c.s.length.years === null ? Infinity : c.s.length.years * c.s.length.roundsPerYear;
  const list = (c.w.conditions ?? []).filter((x) => x.round >= round);
  for (let r = round; r <= Math.min(round + AHEAD, end - 1); r += 1) defs.forEach((d, condition) => {
    if (mayCome(c.s, d, r) && !list.some((x) => x.condition === condition && x.round === r)) list.push({ condition, round: r, weights: d.steps.map((x) => x.weight), narrowed: false, step: null });
  });
  c.w.conditions = list.sort((a, b) => a.round - b.round || a.condition - b.condition);
  for (const x of c.w.conditions) {
    if (x.narrowed || x.round > round + 1) continue;
    narrow(c, x);
    c.ev.push({ type: 'forecastNarrowed', condition: x.condition, round: x.round });
  }
  settleConditions(c, 'opening');
}

/** What bears on the round the clock shows, each effect with its likelihood in thousandths. */
function bearing(c: Ctx): { effect: ConditionEffect; share: number }[] {
  const defs = c.s.conditions;
  if (!defs) return [];
  const { round } = c.w.clock;
  return defs.flatMap((d, condition) => {
    if (!mayCome(c.s, d, round)) return [];
    const now = c.w.conditions?.find((x) => x.condition === condition && x.round === round);
    return d.steps.flatMap((step, i) => {
      const share = now ? (now.step === null ? at(now.weights, i) : now.step === i ? ONE : 0) : step.weight;
      return share > 0 ? step.effects.map((effect) => ({ effect, share })) : [];
    });
  });
}
/** A factor that is one unless something bears on it. */
const factor = (c: Ctx, of: (e: ConditionEffect) => number | null): number => bearing(c).reduce((n, { effect, share }) => {
  const times = of(effect);
  return times === null ? n : n + Math.trunc(((times - ONE) * share) / ONE);
}, ONE);

/** Conditions between two rounds that have not been decided yet. */
export function openForecasts(s: Scenario, from: number, to: number): { condition: number; round: number }[] {
  const out: { condition: number; round: number }[] = [];
  for (let round = from + 1; round <= to; round += 1) (s.conditions ?? []).forEach((d, condition) => { if (mayCome(s, d, round)) out.push({ condition, round }); });
  return out;
}

export const extraLoss = (c: Ctx, process: ProcessId): number => bearing(c).reduce((n, { effect: e, share }) => n + (e.kind === 'loss' && e.process === process ? Math.floor((e.more * share) / ONE) : 0), 0);
/** The part of its loads that a loading gang can move today. What stands under a roof is moved in any weather. */
export const loadingShare = (c: Ctx, r: Recipe): number => Math.max(0, factor(c, (e) => (e.kind === 'slowsLoading' && e.process === r.process
  && at(c.ix.sitesOf, r.region).some((x) => recipesAt(c, x).some((y) => y.process === e.while && y.cap > 0)) ? e.to : null)));
export const drawTimes = (c: Ctx, process: ProcessId, stock: number): number => factor(c, (e) => (e.kind === 'draw' && e.process === process && e.stock === (stock as StockId) ? e.times : null));
export const rechargeTimes = (c: Ctx, stock: number): number => factor(c, (e) => (e.kind === 'recharge' && e.stock === (stock as StockId) ? e.times : null));

/** Slots a path may lose to damage that has not happened yet, by its likelihood. What has happened is in the stretches. */
export function slotsExpectedLost(c: Ctx, path: PathId): number {
  if (!c.trace) return 0;
  return bearing(c).reduce((n, { effect: e, share }) => n + (e.kind === 'damages' && share < ONE && c.s.map?.stretches[e.stretch]?.path === path ? Math.floor((e.slots * share) / ONE) : 0), 0);
}

/** Whether nothing may enter a stretch at a moment of this round. Only what is known counts: a train does not wait for a forecast. */
export const isClosed = (c: Ctx, stretch: StretchId, tick: number): boolean =>
  bearing(c).some(({ effect: e, share }) => e.kind === 'closes' && share === ONE && e.stretch === stretch && tick > e.from && tick <= e.until);

/** Everything isClosed goes by in this round. */
export const closures = (c: Ctx): (StretchId | number)[][] =>
  bearing(c).flatMap(({ effect: e, share }) => (e.kind === 'closes' && share === ONE ? [[e.stretch, e.from, e.until]] : []));

/** What the worst step of any condition would add to a stock in one round, beyond an ordinary one, if all that draws on it ran in full. */
export function badYear(c: Ctx, stock: number): number {
  return (c.s.conditions ?? []).flatMap((d) => d.steps.flatMap((x) => x.effects)).reduce((most, e) => {
    if (e.kind !== 'draw' || e.stock !== (stock as StockId)) return most;
    const amount = at(c.s.processes, e.process).ecology.reduce((n, l) => n + (l.stock === e.stock ? l.amount : 0), 0);
    return Math.max(most, Math.floor((amount * (e.times - ONE)) / ONE));
  }, 0);
}
