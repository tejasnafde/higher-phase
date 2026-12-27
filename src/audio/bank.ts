// Works the sounds out once and keeps them; what is asked for first is ready first.
// A worker does it where there is one. Without it the work is cut into slices here.
import { jobOf, type Ask } from './asks';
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
  private readonly queue: { key: string; ask: Ask }[] = [];
  private job: { key: string; work: Job } | null = null;
  /** What the worker is at. */
  private away: { key: string; ask: Ask } | null = null;

  constructor(private readonly ctx: BaseAudioContext, private worker: Worker | null = null, private readonly clock: () => number = () => performance.now()) {
    if (!worker) return;
    worker.onmessage = ({ data }: MessageEvent<Sound>) => {
      if (this.away) this.ready.set(this.away.key, this.toBuffer(data));
      this.away = null;
      this.send();
    };
    // Where no worker may run, the page does the work, beginning with what was lost.
    worker.onerror = () => {
      this.close();
      if (this.away) this.queue.unshift(this.away);
      this.away = null;
    };
  }

  close(): void {
    this.worker?.terminate();
    this.worker = null;
  }

  /** One at a time, so that something urgent waits for one sound at most. */
  private send(): void {
    if (!this.worker || this.away) return;
    this.away = this.queue.shift() ?? null;
    if (this.away) this.worker.postMessage(this.away.ask);
  }

  /** Asks for a note. Urgent ones go to the head of the queue. */
  wantNote(instrument: InstrumentId, midi: number, urgent = false): void {
    this.want(noteKey(instrument, midi), { instrument, midi: sampled(instrument, midi) }, urgent);
  }

  wantEffect(id: EffectId): void {
    for (let n = 0; n < EFFECTS[id].takes; n++) this.want(`${id}#${n}`, { effect: id, take: n }, false);
  }

  private want(key: string, ask: Ask, urgent: boolean): void {
    if (this.asked.has(key)) {
      if (!urgent) return;
      const i = this.queue.findIndex((q) => q.key === key);
      if (i > 0) this.queue.unshift(...this.queue.splice(i, 1));
      return;
    }
    this.asked.add(key);
    if (urgent) this.queue.unshift({ key, ask });
    else this.queue.push({ key, ask });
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
    if (this.worker) {
      this.send();
      return this.away !== null;
    }
    const until = this.clock() + ms;
    do {
      if (!this.job) {
        const next = this.queue.shift();
        if (!next) return false;
        this.job = { key: next.key, work: jobOf(next.ask) };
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
