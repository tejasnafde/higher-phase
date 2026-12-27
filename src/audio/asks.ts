import type { Job } from './dsp';
import { makeEffect, type EffectId } from './effects';
import { INSTRUMENTS, type InstrumentId } from './instruments';

/** A sound to be worked out, as plain data that can be sent to the worker. */
export type Ask = { instrument: InstrumentId; midi: number } | { effect: EffectId; take: number };

export const jobOf = (ask: Ask): Job => ('effect' in ask ? makeEffect(ask.effect, ask.take) : INSTRUMENTS[ask.instrument].make(ask.midi));
