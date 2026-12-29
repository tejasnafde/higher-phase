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
  /** The harvest by good: in an ordinary year, as forecast, and in the worst weather that may still come. */
  loads: { good: GoodId; ordinary: Fixed; grown: Fixed; grownAtWorst: Fixed }[];
  /** What it draws on each stock, as forecast and in the worst weather that may still come. */
  draws: { stock: StockId; amount: Fixed; atWorst: Fixed }[];
  /** Shifts a week it takes. */
  shifts: Fixed;
}

/** Ways of doing one piece of owed work at a site that give something to store: the crops to choose between. */
export function cropsAt(s: Scenario, site: SiteId): ProcessId[] {
  const all = (s.sites[site]?.capacity ?? []).map((r) => s.processes[r.process]!).filter((p) => p.owed !== undefined && p.outputs.some((q) => s.goods[q.good]!.lasts === 'stored'));
  return all.filter((p) => all.some((q) => q !== p && q.owed === p.owed)).map((p) => p.id);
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
  const goods = [...new Set(all.flatMap((p) => p.outputs.map((q) => q.good)))].sort((a, b) => a - b);
  const stocks = [...new Set(all.flatMap((p) => p.ecology.map((e) => e.stock)))].sort((a, b) => a - b);
  return {
    round,
    loads: goods.map((good) => {
      const made = rows.map(({ p, runs }) => ({ p, n: part(p.outputs.reduce((n, q) => n + (q.good === good ? q.amount : 0), 0), runs) }));
      const under = (list: readonly Bearing[]) => sum(made.map(({ p, n }) => part(n, factorOf(list, crop(p, good)))));
      return { good, ordinary: sum(made.map((x) => x.n)), grown: under(likely), grownAtWorst: under(worst) };
    }),
    draws: stocks.map((stock) => {
      const drawn = (list: readonly Bearing[]): Fixed => sum(rows.map(({ p, runs }) => part(part(p.ecology.reduce((n, e) => n + (e.stock === stock ? e.amount : 0), 0), runs), factorOf(list, pump(p, stock)))));
      return { stock, amount: drawn(likely), atWorst: drawn(worst) };
    }),
    shifts: sum(rows.map(({ p, runs }) => part(p.shifts.reduce((n, x) => n + x.shifts, 0), runs))),
  };
}

/** What the plan for spare grain comes to, for whoever has to choose. */
export interface SpareOutlook {
  /** Sent on so far, what the plan would send in the rounds still to come if the grain and the slots are there, and what is needed. */
  sent: Fixed; planned: Fixed; need: Fixed;
  /** What the store has now. */
  held: Fixed;
  /** What the people of the store's region eat in a round as the plan cooks now: the kitchens that need least of the good first. */
  eaten: Fixed;
  /** Slots of the line, and what trains of the scenario take of them in the next round; they go first. */
  slots: Fixed; trains: Fixed;
}
export function spareOutlook(s: Scenario, w: WorldState): SpareOutlook | null {
  const def = s.spare;
  const plan = w.planned.spare;
  if (!def || !plan) return null;
  const { roundsPerYear, years } = s.length;
  const place = w.clock.round % roundsPerYear;
  const { region } = s.sites[def.store.site]!;
  // Every way of cooking there, with the shares of meals it can make: what stands on the site, what its technique adds, and what was built.
  const cooks = s.sites.filter((x) => x.region === region).flatMap((x) => {
    const technique = w.sites[x.id]!.technique;
    return [...x.capacity, ...(technique === null ? [] : s.techniques[technique]!.processes),
      ...(w.works?.buildings ?? []).flatMap((b) => (b.site === x.id && !b.idle && b.use !== null ? s.map!.buildingTypes[b.type]!.uses[b.use]!.effects.flatMap((e) => (e.kind === 'process' ? [e] : [])) : []))];
  });
  const ways = cooks.flatMap(({ process, runs }) => {
    const p = s.processes[process]!;
    const meal = p.outputs.find((q) => s.goods[q.good]!.lasts === 'round');
    return meal && w.planned.finalUses.some((f) => f.region === region && f.good === meal.good) ? [{ takes: p.inputs.find((q) => q.good === def.good)?.amount ?? 0, shares: Math.floor((runs * meal.amount) / FIXED_ONE), good: meal.good }] : [];
  }).sort((a, b) => a.takes - b.takes);
  let hungry: number = w.planned.finalUses.filter((f) => f.region === region && ways.some((x) => x.good === f.good)).reduce((n, f) => n + f.perRound, 0);
  let eaten = 0;
  for (const x of ways) {
    const n = Math.min(hungry, x.shares);
    eaten += Math.floor((n * x.takes) / FIXED_ONE);
    hungry -= n;
  }
  return {
    sent: (w.sentOn ?? []).reduce((n, x) => n + x.amount, 0) as Fixed, planned: (plan.cities * Math.max(0, (years ?? 0) * roundsPerYear - w.clock.round)) as Fixed, need: def.need,
    held: (w.actual.stock[def.store.site]?.find((q) => q.good === def.good)?.amount ?? 0) as Fixed, eaten: eaten as Fixed, slots: w.paths[def.path]!.freightSlots,
    trains: w.orders.reduce((n, o) => n + (o.status === 'running' && o.terms.kind === 'delivery' && w.services[o.terms.service]!.runs
      && (w.services[o.terms.service]!.route ?? s.services[o.terms.service]!.route).includes(def.path) ? o.terms.byRound[place] ?? 0 : 0), 0) as Fixed,
  };
}
