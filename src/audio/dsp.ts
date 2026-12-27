// The arithmetic every sound is made with. Nothing here touches WebAudio: a sound
// is worked out sample by sample into plain arrays, so the tests can measure it
// without a browser, and the game plays exactly what was measured.

/** A finished sound in stereo. A loop repeats without a seam. */
export interface Sound {
  rate: number;
  left: Float32Array;
  right: Float32Array;
  loop: boolean;
}

/** Work on a sound. It yields every few milliseconds, so a frame is never held up. */
export type Job = Generator<void, Sound>;

/** Samples worked between two yields. */
const SLICE = 2048;
export const pause = (i: number): boolean => i % SLICE === SLICE - 1;

/** Runs a job to its end, for tests and offline takes. */
export function finish(job: Job): Sound {
  for (;;) {
    const step = job.next();
    if (step.done) return step.value;
  }
}

/** A seeded generator (mulberry32): every run of the game sounds the same. */
export function seeded(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seed from a word and a number. */
export function seedOf(word: string, n = 0): number {
  let h = 2166136261 ^ n;
  for (let i = 0; i < word.length; i++) h = Math.imul(h ^ word.charCodeAt(i), 16777619);
  return h >>> 0;
}

export const hz = (midi: number): number => 440 * 2 ** ((midi - 69) / 12);
export const cents = (c: number): number => 2 ** (c / 1200);

/** A second-order filter, after the well-known formulas of Robert Bristow-Johnson. */
export class Biquad {
  private x1 = 0;
  private x2 = 0;
  private y1 = 0;
  private y2 = 0;
  private b0 = 1;
  private b1 = 0;
  private b2 = 0;
  private a1 = 0;
  private a2 = 0;

  constructor(kind: 'low' | 'high' | 'band', rate: number, f: number, q = 0.707) {
    this.tune(kind, rate, f, q);
  }

  tune(kind: 'low' | 'high' | 'band', rate: number, f: number, q: number): void {
    const w = (2 * Math.PI * Math.min(f, rate * 0.45)) / rate;
    const cos = Math.cos(w);
    const alpha = Math.sin(w) / (2 * q);
    const a0 = 1 + alpha;
    if (kind === 'band') [this.b0, this.b1, this.b2] = [alpha / a0, 0, -alpha / a0];
    else {
      const k = kind === 'low' ? 1 - cos : 1 + cos;
      [this.b0, this.b1, this.b2] = [k / 2 / a0, (kind === 'low' ? k : -k) / a0, k / 2 / a0];
    }
    this.a1 = (-2 * cos) / a0;
    this.a2 = (1 - alpha) / a0;
  }

  run(x: number): number {
    const y = this.b0 * x + this.b1 * this.x1 + this.b2 * this.x2 - this.a1 * this.y1 - this.a2 * this.y2;
    this.x2 = this.x1;
    this.x1 = x;
    this.y2 = this.y1;
    this.y1 = y;
    return y;
  }
}

/** A sawtooth with its corner rounded, so that it does not alias. Phase and step are in turns. */
export function saw(phase: number, step: number): number {
  let v = 2 * phase - 1;
  if (phase < step) {
    const t = phase / step;
    v -= t + t - t * t - 1;
  } else if (phase > 1 - step) {
    const t = (phase - 1) / step;
    v -= t * t + t + t + 1;
  }
  return v;
}

/** One mode of a struck body. */
export interface Mode {
  /** Frequency against the fundamental. */
  ratio: number;
  amp: number;
  /** Seconds until it has fallen by 60 dB. */
  t60: number;
}

/** Breakpoints as [seconds, value], joined by straight lines. */
export type Shape = readonly (readonly [number, number])[];

export function shapeAt(shape: Shape, t: number): number {
  let [t0, v0] = shape[0]!;
  if (t <= t0) return v0;
  for (let i = 1; i < shape.length; i++) {
    const [t1, v1] = shape[i]!;
    if (t < t1) return v0 + ((v1 - v0) * (t - t0)) / (t1 - t0);
    [t0, v0] = [t1, v1];
  }
  return v0;
}

interface Strike {
  at?: number;
  f: number;
  modes: readonly Mode[];
  gain: number;
  pan?: number;
  soft?: number;
  bend?: number;
  bendTime?: number;
}

interface Rush {
  at?: number;
  shape: Shape;
  low: Shape | number;
  high: Shape | number;
  gain: number;
  pan?: Shape | number;
  rough?: number;
  grain?: number;
}

interface Scatter {
  at?: number;
  seconds: number;
  count: number;
  low: number;
  high: number;
  ring: number;
  gain: number;
  crowd: Shape;
  spread?: number;
  pan?: number;
}

/** A stretch of stereo tape that sounds are laid on, one over the other. Laying a sound only notes it down; done() does the work, in slices. */
export class Tape {
  readonly left: Float32Array;
  readonly right: Float32Array;
  private readonly laid: Generator<void, void>[] = [];

  constructor(readonly rate: number, seconds: number, readonly rng: () => number) {
    this.left = new Float32Array(Math.ceil(seconds * rate));
    this.right = new Float32Array(this.left.length);
  }

  /** Between two values, by chance. */
  between(a: number, b: number): number {
    return a + (b - a) * this.rng();
  }

  private sides(pan: number): [number, number] {
    const a = ((Math.max(-1, Math.min(1, pan)) + 1) * Math.PI) / 4;
    return [Math.cos(a), Math.sin(a)];
  }

  /** Something struck: each mode rings and dies at its own speed. bend is where the pitch starts, against where it settles. */
  strike(o: Strike): void {
    this.laid.push(this.strikeWork(o));
  }

  private *strikeWork(o: Strike): Generator<void, void> {
    const from = Math.floor((o.at ?? 0) * this.rate);
    const [l, r] = this.sides(o.pan ?? 0);
    const rise = Math.max(1, (o.soft ?? 0.0008) * this.rate);
    for (const m of o.modes) {
      const f = o.f * m.ratio;
      if (f > this.rate * 0.45) continue;
      const fall = Math.exp(-6.908 / (m.t60 * this.rate));
      const settle = Math.exp(-1 / ((o.bendTime ?? 0.03) * this.rate));
      const end = Math.min(this.left.length, from + Math.ceil(m.t60 * 1.1 * this.rate));
      const tilt = this.between(-0.12, 0.12);
      let amp = o.gain * m.amp;
      let phase = 0;
      let bend = (o.bend ?? 1) - 1;
      const step = (2 * Math.PI * f) / this.rate;
      for (let i = from; i < end; i++) {
        const v = Math.sin(phase) * amp * Math.min(1, (i - from) / rise);
        phase += step * (1 + bend);
        bend *= settle;
        amp *= fall;
        this.left[i] = this.left[i]! + v * l * (1 - tilt);
        this.right[i] = this.right[i]! + v * r * (1 + tilt);
        if (pause(i - from)) yield;
      }
    }
  }

  /** Air and friction: noise in a band that may move, with some unevenness of its own. */
  rush(o: Rush): void {
    this.laid.push(this.rushWork(o));
  }

  private *rushWork(o: Rush): Generator<void, void> {
    const from = Math.floor((o.at ?? 0) * this.rate);
    const length = o.shape[o.shape.length - 1]![0];
    const end = Math.min(this.left.length, from + Math.floor(length * this.rate));
    const at = (s: Shape | number, t: number): number => (typeof s === 'number' ? s : shapeAt(s, t));
    const filters = [0, 1].map(() => ({
      hp: new Biquad('high', this.rate, at(o.low, 0)), lp: new Biquad('low', this.rate, at(o.high, 0)),
    }));
    let drift = 0;
    let l = 1;
    let r = 1;
    let level = 0;
    for (let i = from; i < end; i++) {
      const t = (i - from) / this.rate;
      if ((i - from) % 64 === 0) {
        for (const f of filters) {
          f.hp.tune('high', this.rate, at(o.low, t), 0.707);
          f.lp.tune('low', this.rate, at(o.high, t), 0.707);
        }
        [l, r] = this.sides(at(o.pan ?? 0, t));
        const k = Math.min(1, ((o.grain ?? 30) * 64) / this.rate);
        drift += (this.rng() * 2 - 1 - drift) * k;
        level = shapeAt(o.shape, t) * o.gain * Math.max(0, 1 + (o.rough ?? 0) * drift * 2.5);
      }
      const both = this.rng() * 2 - 1;
      const a = filters[0]!.lp.run(filters[0]!.hp.run(both * 0.6 + (this.rng() * 2 - 1) * 0.6));
      const b = filters[1]!.lp.run(filters[1]!.hp.run(both * 0.6 + (this.rng() * 2 - 1) * 0.6));
      this.left[i] = this.left[i]! + a * level * l;
      this.right[i] = this.right[i]! + b * level * r;
      if (pause(i - from)) yield;
    }
  }

  /** Many small hard things: grain, crumbs of ink, fibres. crowd says how dense they fall over the time. */
  scatter(o: Scatter): void {
    this.laid.push(this.scatterWork(o));
  }

  private *scatterWork(o: Scatter): Generator<void, void> {
    let peak = 0;
    for (const [, v] of o.crowd) peak = Math.max(peak, v);
    for (let n = 0; n < o.count; n++) {
      if (n % 64 === 63) yield;
      const t = this.rng() * o.seconds;
      if (this.rng() * peak > shapeAt(o.crowd, t)) continue;
      const from = Math.floor(((o.at ?? 0) + t) * this.rate);
      const f = o.low * (o.high / o.low) ** this.rng();
      const ring = o.ring * this.between(0.5, 1.7);
      const span = Math.ceil(ring * 5 * this.rate);
      const amp = o.gain * this.rng() ** 2;
      const [l, r] = this.sides((o.pan ?? 0) + this.between(-1, 1) * (o.spread ?? 0.4));
      const step = (2 * Math.PI * f) / this.rate;
      const fall = Math.exp(-1 / (ring * this.rate));
      let env = amp;
      for (let i = 0; i < span && from + i < this.left.length; i++) {
        const v = env * (Math.sin(i * step) * 0.5 + (this.rng() - 0.5) * 0.9);
        env *= fall;
        this.left[from + i] = this.left[from + i]! + v * l;
        this.right[from + i] = this.right[from + i]! + v * r;
      }
    }
  }

  /** Does the work and ends it: takes out what a speaker cannot show, sets the peak and closes the end softly. */
  *done(peak: number): Job {
    for (const work of this.laid) yield* work;
    let top = 1e-9;
    for (const side of [this.left, this.right]) {
      const clean = new Biquad('high', this.rate, 32);
      for (let i = 0; i < side.length; i++) {
        side[i] = clean.run(side[i]!);
        top = Math.max(top, Math.abs(side[i]!));
        if (i % 65536 === 65535) yield;
      }
    }
    const k = peak / top;
    const close = Math.min(this.left.length, Math.floor(0.03 * this.rate));
    for (const side of [this.left, this.right]) {
      for (let i = 0; i < side.length; i++) side[i] = side[i]! * k * Math.min(1, (side.length - 1 - i) / close);
    }
    return { rate: this.rate, left: this.left, right: this.right, loop: false };
  }
}

/** The answer of a hall to a clap: a few early walls, then a tail that darkens as it dies. */
export function hall(rate: number, seconds: number): Sound {
  const length = Math.ceil(rate * seconds);
  const sides = [0, 1].map((c) => {
    const rng = seeded(4100 + c);
    const out = new Float32Array(length);
    let soft = 0;
    let sum = 0;
    for (let i = 0; i < length; i++) {
      const t = i / length;
      const open = 0.04 + 0.42 * (1 - t) ** 3;
      soft += (rng() * 2 - 1 - soft) * open;
      out[i] = (soft / Math.sqrt(open)) * Math.min(1, i / (rate * 0.035)) * Math.exp(-6.2 * t) * (1 - t);
    }
    for (let n = 0; n < 7; n++) {
      const i = Math.floor(rate * (0.011 + 0.012 * n + 0.009 * rng()));
      out[i] = out[i]! + (rng() < 0.5 ? -1 : 1) * (1.1 - n * 0.12);
    }
    // Low notes do not pile up between the walls.
    const thin = new Biquad('high', rate, 190);
    for (let i = 0; i < length; i++) {
      out[i] = thin.run(out[i]!);
      sum += out[i]! ** 2;
    }
    // Unit energy, so the send level alone says how much hall there is.
    const k = 1 / Math.sqrt(sum);
    for (let i = 0; i < length; i++) out[i] = out[i]! * k;
    return out;
  });
  return { rate, left: sides[0]!, right: sides[1]!, loop: false };
}
