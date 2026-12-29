// Forecasts in plain steps, and what a crop would give
// under them, for the interface, the minutes and the sim. The likelihoods
// are in the state; nobody, a bot or a preview included, knows more than they say.
import { inSeason } from './calendar';
import { FIXED_ONE, type Fixed } from './fixed';
import type { GoodId, ProcessId, SiteId, StockId } from './ids';
import type { ConditionEffect, ProcessDef, Scenario } from './scenario';
import type { ConditionState, WorldState } from './state';

/** How likely something is, in words anyone can use. */
export type Likelihood = 'ruledOut' | 'unlikely' | 'possible' | 'likely' | 'certain';

/** A share of a thousand as a plain step. */
export function likelihoodOf(weight: number): Likelihood {
  if (weight <= 0) return 'ruledOut';
  if (weight >= 1000) return 'certain';
  return weight < 250 ? 'unlikely' : weight < 600 ? 'possible' : 'likely';
}

/** The mildest and the worst step that may still come. */
export function rangeOf(x: Pick<ConditionState, 'weights' | 'step'>): { mildest: number; worst: number } {
  if (x.step !== null) return { mildest: x.step, worst: x.step };
  const open = x.weights.flatMap((w, i) => (w > 0 ? [i] : []));
  return { mildest: open[0] ?? 0, worst: open[open.length - 1] ?? 0 };
}

/** One thing that bears on a round, with its likelihood in thousandths. */
export interface Bearing { effect: ConditionEffect; share: number }

/**
 * What bears on a round: what came, what is forecast, or beyond the forecasts the odds of the scenario. With `worst`
 * every condition that is still open is taken to come as the worst step that may still come.
 */
export function bearingOn(s: Scenario, conditions: readonly ConditionState[] | undefined, round: number, worst = false): Bearing[] {
  return (s.conditions ?? []).flatMap((d, condition) => {
    if (round < d.firstRound || !inSeason(s.length, d.season, round)) return [];
    const now = conditions?.find((x) => x.condition === condition && x.round === round);
    const last = worst ? rangeOf(now ?? { weights: d.steps.map((x) => x.weight), step: null }).worst : -1;
    return d.steps.flatMap((step, i) => {
      const share = worst ? (i === last ? FIXED_ONE : 0) : now ? (now.step === null ? now.weights[i] ?? 0 : now.step === i ? FIXED_ONE : 0) : step.weight;
      return share > 0 ? step.effects.map((effect) => ({ effect, share })) : [];
    });
  });
}
/** A factor in thousandths that is one unless something bears on it. */
export const factorOf = (list: readonly Bearing[], of: (e: ConditionEffect) => number | null): number => list.reduce((n, { effect, share }) => {
  const times = of(effect);
  return times === null ? n : n + Math.trunc(((times - FIXED_ONE) * share) / FIXED_ONE);
}, FIXED_ONE as number);

/** What sowing a site in some way would give and take the next time it is done. */
export interface CropOutlook {
  /** The round it is about. */
  round: number;
  /** The harvest by good, as forecast, and what would stay after the promise is met. */
  loads: { good: GoodId; ordinary: Fixed; grown: Fixed; owed: Fixed; kept: Fixed; keptAtWorst: Fixed }[];
  /** What it draws on each stock, as forecast and in the worst weather that may still come. */
  draws: { stock: StockId; amount: Fixed; atWorst: Fixed }[];
  /** Shifts a week it takes. */
  shifts: Fixed;
}

/** Ways of doing one piece of owed work at a site that promise part of what they give: the crops to choose between. */
export function cropsAt(s: Scenario, site: SiteId): ProcessId[] {
  return (s.sites[site]?.capacity ?? []).map((r) => r.process).filter((p) => s.processes[p]?.pledged !== undefined);
}

/** What a mix of crops would give and take under the forecast. It knows no more than the forecast does. */
export function cropOutlook(s: Scenario, w: Pick<WorldState, 'clock' | 'conditions'>, site: SiteId, mix: readonly { process: ProcessId; runs: Fixed }[]): CropOutlook {
  const all = cropsAt(s, site).map((p) => s.processes[p]!);
  let round = w.clock.round;
  for (let i = 0; i < s.length.roundsPerYear && !all.some((p) => inSeason(s.length, p.season, round)); i += 1) round += 1;
  const [likely, worst] = [false, true].map((x) => bearingOn(s, w.conditions, round, x)) as [Bearing[], Bearing[]];
  const rows = mix.filter((x) => x.runs > 0).map((x) => ({ p: s.processes[x.process]!, runs: x.runs }));
  const part = (n: number, times: number): number => Math.floor((n * times) / FIXED_ONE);
  const crop = (p: ProcessDef, good: GoodId) => (e: ConditionEffect) => (e.kind === 'yield' && e.process === p.id && e.good === good ? e.times : null);
  const pump = (p: ProcessDef, stock: StockId) => (e: ConditionEffect) => (e.kind === 'draw' && e.process === p.id && e.stock === stock ? e.times : null);
  const sum = (list: readonly number[]): Fixed => list.reduce((n, x) => n + x, 0) as Fixed;
  const goods = [...new Set(all.flatMap((p) => [...p.outputs, ...(p.pledged ?? [])].map((q) => q.good)))].sort((a, b) => a - b);
  const stocks = [...new Set(all.flatMap((p) => p.ecology.map((e) => e.stock)))].sort((a, b) => a - b);
  return {
    round,
    loads: goods.map((good) => {
      const made = rows.map(({ p, runs }) => ({ p, n: part(p.outputs.reduce((n, q) => n + (q.good === good ? q.amount : 0), 0), runs) }));
      const grown = sum(made.map(({ p, n }) => part(n, factorOf(likely, crop(p, good)))));
      const owed = pledgeOf(s, site, good, round);
      return {
        good, ordinary: sum(made.map((x) => x.n)), grown, owed, kept: Math.max(0, grown - owed) as Fixed,
        keptAtWorst: Math.max(0, sum(made.map(({ p, n }) => part(n, factorOf(worst, crop(p, good))))) - owed) as Fixed,
      };
    }),
    draws: stocks.map((stock) => {
      const drawn = (list: readonly Bearing[]): Fixed => sum(rows.map(({ p, runs }) => part(part(p.ecology.reduce((n, e) => n + (e.stock === stock ? e.amount : 0), 0), runs), factorOf(list, pump(p, stock)))));
      return { stock, amount: drawn(likely), atWorst: drawn(worst) };
    }),
    shifts: sum(rows.map(({ p, runs }) => part(p.shifts.reduce((n, x) => n + x.shifts, 0), runs))),
  };
}

/** What a site owes out of the crops of a round to those outside the scenario. Crops that are ways of doing the same owed work owe it once. */
export function pledgeOf(s: Scenario, site: SiteId, good: GoodId, round: number): Fixed {
  const most = new Map<string, number>();
  for (const { process, runs } of s.sites[site]?.capacity ?? []) {
    const p = s.processes[process]!;
    if (!p.pledged || !inSeason(s.length, p.season, round)) continue;
    const key = p.owed ?? p.key;
    const n = p.pledged.reduce((m, q) => m + (q.good === good ? Math.floor((q.amount * runs) / FIXED_ONE) : 0), 0);
    most.set(key, Math.max(most.get(key) ?? 0, n));
  }
  return [...most.values()].reduce((n, x) => n + x, 0) as Fixed;
}
