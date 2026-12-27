// The calendar. State counts rounds from 0 without a break; people read plan
// years and rounds from 1. These helpers are the only place that converts.

/** How long a game is. */
export interface Length {
  /** Dispatch rounds in a plan year. The last is for fitting and reconciliation. */
  roundsPerYear: number;
  /** Plan years in the game, or null for a campaign that runs until it is won or lost. */
  years: number | null;
  /** Plan years in one plan period. */
  planPeriodYears: number;
}

/** The plan year a round falls in, counted from 1. */
export function yearOf(length: Length, round: number): number {
  return Math.floor(round / length.roundsPerYear) + 1;
}

/** The place of a round in its plan year, counted from 1. */
export function roundOfYear(length: Length, round: number): number {
  return (round % length.roundsPerYear) + 1;
}

/** The running number of a round: roundAt(length, 2, 1) is the first round of year two. */
export function roundAt(length: Length, year: number, round: number): number {
  return (year - 1) * length.roundsPerYear + round - 1;
}

/** The plan period a round falls in, counted from 1. */
export function planPeriodOf(length: Length, round: number): number {
  return Math.floor((yearOf(length, round) - 1) / length.planPeriodYears) + 1;
}

/** Whether a yearly pattern of rounds (from 1; empty means every round) covers this round. */
export function inSeason(length: Length, season: readonly number[], round: number): boolean {
  return season.length === 0 || season.includes(roundOfYear(length, round));
}
