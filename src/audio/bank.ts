// Gets the sounds ready before they are needed and lets go of those that no longer are.
// Models are worked out in a worker, or in slices here where there is none. Recordings are
// fetched, and decoded by the browser away from the page.
import { jobOf, type Ask } from './asks';
import { finish, hall, type Job, type Sound } from './dsp';
import { EFFECTS, type EffectId } from './effects';
import { keyOf, loudnessOf, SAMPLES, type Need } from './sources';

/** Every sound of the score is brought to this loudness, in LUFS, before the score's own levels apply. */
const REFERENCE = -23;
/** Recordings fetched at once. */
const AT_ONCE = 4;

const URLS = import.meta.glob<string>('./samples/*.ogg', { query: '?url', import: 'default', eager: true });
const loudOf = new Map(Object.values(SAMPLES).flat().map((s) => [s.file, s.loud]));
/** Recordings are kept at the rate of the models. That keeps all below 16 kHz and saves a third of the memory. */
const RATE = 32000;
let decoder: OfflineAudioContext | null = null;
const loadSample = async (file: string): Promise<AudioBuffer> => {
  const answer = await fetch(URLS[`./samples/${file}`]!);
  if (!answer.ok) throw new Error(`${file}: ${answer.status}`);
  decoder ??= new OfflineAudioContext(2, 1, RATE);
  return decoder.decodeAudioData(await answer.arrayBuffer());
};

export interface Ready {
  buffer: AudioBuffer;
  /** Brings it to the reference. */
  gain: number;
}
interface Order {
  key: string;
  ask: Ask;
}

export class Bank {
  private readonly ready = new Map<string, Ready>();
  private readonly effects: Order[] = [];
  private models: Order[] = [];
  private files: string[] = [];
  private wanted = new Set<string>();
  private readonly failed = new Set<string>();
  private readonly fetching = new Set<string>();
  private job: (Order & { work: Job }) | null = null;
  /** What the worker is at. */
  private away: Order | null = null;

  constructor(
    private readonly ctx: BaseAudioContext, private worker: Worker | null = null,
    private readonly load: (file: string) => Promise<AudioBuffer> = loadSample, private readonly clock: () => number = () => performance.now(),
  ) {
    if (!worker) return;
    worker.onmessage = ({ data }: MessageEvent<{ sound: Sound; loud: number }>) => {
      if (this.away) this.keep(this.away, data.sound, data.loud);
      this.away = null;
      this.send();
    };
    // Where no worker may run, the page does the work, beginning with what was lost.
    worker.onerror = () => {
      this.close();
      if (this.away) ('effect' in this.away.ask ? this.effects : this.models).unshift(this.away);
      this.away = null;
    };
  }

  close(): void {
    this.worker?.terminate();
    this.worker = null;
  }

  wantEffect(id: EffectId): void {
    for (let take = 0; take < EFFECTS[id].takes; take++) this.effects.push({ key: `${id}#${take}`, ask: { effect: id, take } });
  }

  /** Says which sounds the score needs, the most urgent first. All others of the score are dropped. */
  want(needs: readonly Need[]): void {
    const list = new Map(needs.map((n) => [keyOf(n), n]));
    for (const key of this.wanted) if (!list.has(key)) this.ready.delete(key);
    this.wanted = new Set(list.keys());
    const missing = [...list].filter(([key]) => !this.ready.has(key) && !this.failed.has(key) && !this.fetching.has(key) && this.away?.key !== key && this.job?.key !== key);
    this.models = missing.flatMap(([key, n]) => ('model' in n ? [{ key, ask: n }] : []));
    this.files = missing.flatMap(([, n]) => ('file' in n ? [n.file] : []));
    this.fetchMore();
    this.send();
  }

  has = (key: string): boolean => this.ready.has(key);
  sound = (key: string): Ready | null => this.ready.get(key) ?? null;
  /** Recordings that could not be fetched or decoded. */
  get lost(): number {
    return this.failed.size;
  }
  /** Whether nothing is left to do. */
  get idle(): boolean {
    return !this.away && !this.job && this.fetching.size === 0 && this.files.length + this.models.length + this.effects.length === 0;
  }
  /** Bytes of sound held for the score. */
  get bytes(): number {
    return [...this.wanted].reduce((sum, key) => sum + (this.ready.get(key)?.buffer.length ?? 0) * 8, 0);
  }

  effect(id: EffectId, turn: number): AudioBuffer | null {
    const { takes } = EFFECTS[id];
    for (let n = 0; n < takes; n++) {
      const made = this.ready.get(`${id}#${(turn + n) % takes}`);
      if (made) return made.buffer;
    }
    return null;
  }

  private keep({ key, ask }: Order, s: Sound, loud: number): void {
    const model = 'model' in ask;
    // The game may have moved on while it was being made.
    if (model && !this.wanted.has(key)) return;
    const buffer = this.ctx.createBuffer(2, s.left.length, s.rate);
    buffer.getChannelData(0).set(s.left);
    buffer.getChannelData(1).set(s.right);
    this.ready.set(key, { buffer, gain: model ? 10 ** ((REFERENCE - loud) / 20) : 1 });
  }

  private fetchMore(): void {
    while (this.fetching.size < AT_ONCE) {
      const file = this.files.shift();
      if (file === undefined) return;
      this.fetching.add(file);
      this.load(file).then(
        (buffer) => { if (this.wanted.has(file)) this.ready.set(file, { buffer, gain: 10 ** ((REFERENCE - loudOf.get(file)!) / 20) }); },
        () => void this.failed.add(file),
      ).finally(() => {
        this.fetching.delete(file);
        this.fetchMore();
      });
    }
  }

  private next = (): Order | undefined => this.effects.shift() ?? this.models.shift();

  /** One at a time, so that something urgent waits for one sound at most. */
  private send(): void {
    if (!this.worker || this.away) return;
    this.away = this.next() ?? null;
    if (this.away) this.worker.postMessage(this.away.ask);
  }

  /** Works for about this long, where there is no worker to do it. */
  work(ms: number): void {
    if (this.worker) return this.send();
    const until = this.clock() + ms;
    do {
      if (!this.job) {
        const order = this.next();
        if (!order) return;
        this.job = { ...order, work: jobOf(order.ask) };
      }
      const step = this.job.work.next();
      if (step.done) {
        this.keep(this.job, step.value, 'model' in this.job.ask ? loudnessOf(step.value) : 0);
        this.job = null;
      }
    } while (this.clock() < until);
  }

  /** The room everything is heard in. */
  room(): AudioBuffer {
    // A convolver wants the rate of its context.
    const s = hall(this.ctx.sampleRate, 2.6);
    const buffer = this.ctx.createBuffer(2, s.left.length, s.rate);
    buffer.getChannelData(0).set(s.left);
    buffer.getChannelData(1).set(s.right);
    return buffer;
  }
}

/** Works out an effect outside a bank, for measuring. */
export const soundOfEffect = (id: EffectId, take = 0): Sound => finish(jobOf({ effect: id, take }));
