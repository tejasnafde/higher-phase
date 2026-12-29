// Questions about the world that take the sim some time, asked without waiting.
// SimApi has the same as calls that answer at once.
import type { PlanDraft } from './commands';
import type { DraftId, SeatId } from './ids';
import type { KitValue, PreviewVote, WorksPreview } from './sim';
import type { Comparison, DraftTerms, ShortageCard } from './state';

export type Question =
  /** PreviewPlan. */
  | { kind: 'plan'; draft: PlanDraft }
  /** PreviewWorks. */
  | { kind: 'works'; draft: PlanDraft }
  /** CompareDraft. */
  | { kind: 'compare'; terms: DraftTerms | null }
  /** ValueKits. */
  | { kind: 'kits' }
  /** PreviewVote, with a draft on the table read as if it had other terms, unless `terms` is null. */
  | { kind: 'vote'; seat: SeatId; ballot: 'draftVote' | 'finalVote'; draft: DraftId | null; terms: DraftTerms | null };

/** The answer to each kind of question. */
export interface Answers {
  plan: ShortageCard[];
  works: WorksPreview;
  compare: Comparison;
  kits: KitValue[];
  vote: ReturnType<PreviewVote>;
}

/** Someone who answers later, about the world being played. */
export interface Asker {
  /**
   * Asks. While a question waits, a newer one with the same slot takes its place, and the older one is never answered.
   * The answer comes between two frames, never inside this call.
   */
  ask<K extends Question['kind']>(slot: string, question: Extract<Question, { kind: K }>, done: (answer: Answers[K]) => void): void;
}
