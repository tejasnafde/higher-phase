// Works the sounds out once and keeps them. The work is cut into slices, so that it
// never holds up a frame; what is asked for first is ready first.
import { finish, hall, type Job, type Sound } from './dsp';
import { EFFECTS, makeEffect, type EffectId } from './effects';
import { INSTRUMENTS, type InstrumentId } from './instruments';

/** The note that is actually worked out for a note asked for. */
export function sampled(instrument: InstrumentId, midi: number): number {
  const { step } = INSTRUMENTS[instrument];
  return Math.round(midi / step) * step;
}

const noteKey = (instrument: InstrumentId, midi: number): string => `${instrument}:${sampled(instrument, midi)}`;

export class Bank {
  private readonly ready = new Map<string, AudioBuffer>();
  private readonly asked = new Set<string>();
  private readonly queue: { key: string; start: () => Job }[] = [];
  private job: { key: string; work: Job } | null = null;

  constructor(private readonly ctx: BaseAudioContext, private readonly clock: () => number = () => performance.now()) {}

  /** Asks for a note. Urgent ones go to the head of the queue. */
  wantNote(instrument: InstrumentId, midi: number, urgent = false): void {
    this.want(noteKey(instrument, midi), () => INSTRUMENTS[instrument].make(sampled(instrument, midi)), urgent);
  }

  wantEffect(id: EffectId): void {
    for (let n = 0; n < EFFECTS[id].takes; n++) this.want(`${id}#${n}`, () => makeEffect(id, n), false);
  }

  private want(key: string, start: () => Job, urgent: boolean): void {
    if (this.asked.has(key)) {
      if (!urgent) return;
      const i = this.queue.findIndex((q) => q.key === key);
      if (i > 0) this.queue.unshift(...this.queue.splice(i, 1));
      return;
    }
    this.asked.add(key);
    if (urgent) this.queue.unshift({ key, start });
    else this.queue.push({ key, start });
  }

  note(instrument: InstrumentId, midi: number): AudioBuffer | null {
    return this.ready.get(noteKey(instrument, midi)) ?? null;
  }

  effect(id: EffectId, turn: number): AudioBuffer | null {
    const { takes } = EFFECTS[id];
    for (let n = 0; n < takes; n++) {
      const buffer = this.ready.get(`${id}#${(turn + n) % takes}`);
      if (buffer) return buffer;
    }
    return null;
  }

  /** Works for about this long. Returns whether anything is left to do. */
  work(ms: number): boolean {
    const until = this.clock() + ms;
    do {
      if (!this.job) {
        const next = this.queue.shift();
        if (!next) return false;
        this.job = { key: next.key, work: next.start() };
      }
      const step = this.job.work.next();
      if (step.done) {
        this.ready.set(this.job.key, this.toBuffer(step.value));
        this.job = null;
      }
    } while (this.clock() < until);
    return true;
  }

  /** Does everything at once, for offline takes. */
  finishAll(): void {
    while (this.work(1000));
  }

  /** The room everything is heard in. */
  room(): AudioBuffer {
    // A convolver wants the rate of its context.
    return this.toBuffer(hall(this.ctx.sampleRate, 2.6));
  }

  private toBuffer(s: Sound): AudioBuffer {
    const buffer = this.ctx.createBuffer(2, s.left.length, s.rate);
    buffer.getChannelData(0).set(s.left);
    buffer.getChannelData(1).set(s.right);
    return buffer;
  }
}

/** Works out a note outside a bank, for measuring. */
export const soundOfNote = (instrument: InstrumentId, midi: number): Sound => finish(INSTRUMENTS[instrument].make(sampled(instrument, midi)));
export const soundOfEffect = (id: EffectId, take = 0): Sound => finish(makeEffect(id, take));
