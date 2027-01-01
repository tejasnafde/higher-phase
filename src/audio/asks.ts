import type { Job } from './dsp';
import { makeEffect, type EffectId } from './effects';
import { modelJob, type ModelId } from './sources';

/** A sound to be worked out, as plain data that can be sent to the worker. */
export type Ask = { model: ModelId; midi: number } | { effect: EffectId; take: number };

export const jobOf = (ask: Ask): Job => ('effect' in ask ? makeEffect(ask.effect, ask.take) : modelJob(ask.model, ask.midi));
