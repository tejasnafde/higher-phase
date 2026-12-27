// Forecasts in plain steps, for the interface and the minutes. The likelihoods
// are in the state; nobody, a bot or a preview included, knows more than they say.
import type { ConditionState } from './state';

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
