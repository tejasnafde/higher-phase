// The instruments of the score. Each is a small model of how something sounds: a
// string fed back into itself, a bar with the modes of a bar, singers with throats.
// None copies an instrument of a living tradition; each is described in `heard`.
import { Biquad, cents, hz, pause, saw, seeded, seedOf, Tape, type Job, type Mode } from './dsp';

export type InstrumentId =
  | 'wire' | 'bowed' | 'reed' | 'voicesA' | 'voicesU' | 'bar' | 'plate' | 'wood' | 'skinLow' | 'skinHigh' | 'skinDry';

export interface Instrument {
  /** What it sounds like, for the owner's page. */
  heard: string;
  /** Held notes repeat a loop and can slide; struck ones ring once. */
  held: boolean;
  /** Seconds for a held note to open and to close. */
  attack: number;
  release: number;
  /** Semitones between two notes worked out; those between are played a little faster or slower. */
  step: number;
  make(midi: number): Job;
}

const RATE = 32000;
/** Length of a loop. Every wave in it fits a whole number of times, so it has no seam. */
const LOOP = 4;
/** Run in before a loop is kept, until the filters have settled. */
const RUN_IN = 0.4;

/** The nearest frequency that fits the loop a whole number of times. */
const fit = (f: number): number => Math.round(f * LOOP) / LOOP;

/** Cents to a ratio, in a straight line: a sway then averages to nothing, and the loop closes in phase. */
const lean = (c: number): number => 1 + (c * Math.LN2) / 1200;

/** A string: a burst of noise goes round and round and loses its edge on the way. */
function* wire(midi: number): Job {
  const f = hz(midi);
  const seconds = midi < 45 ? 4 : 3.2;
  const ring = midi < 45 ? 5.5 : Math.max(1.4, 4.4 - (midi - 45) * 0.075);
  const length = Math.ceil(seconds * RATE);
  const sides: Float32Array[] = [];
  const common = seeded(seedOf('wire', midi));
  const burst = Array.from({ length: 2048 }, () => common() * 2 - 1);
  for (const side of [0, 1]) {
    const own = seeded(seedOf('wireSide', midi * 2 + side));
    // The string swings in two planes that are never quite in tune with each other.
    const period = RATE / (f * cents(side ? 0.9 : -0.9));
    const dull = midi < 45 ? 0.42 : 0.34;
    const whole = Math.floor(period - dull - 0.2);
    const part = period - dull - whole;
    const allpass = (1 - part) / (1 + part);
    const line = new Float32Array(whole);
    const pluck = Math.max(2, Math.round(whole * 0.21));
    let soft = 0;
    let mean = 0;
    for (let i = 0; i < whole; i++) {
      soft += (burst[i % 2048]! * 0.8 + (own() * 2 - 1) * 0.35 - soft) * 0.38;
      line[i] = soft;
    }
    // Where it is plucked decides which overtones are missing.
    for (let i = whole - 1; i >= pluck; i--) line[i] = line[i]! - line[i - pluck]! * 0.8;
    for (const v of line) mean += v / whole;
    for (let i = 0; i < whole; i++) line[i] = line[i]! - mean;
    const keep = 10 ** (-3 / (f * ring));
    const out = new Float32Array(length);
    const belly = new Biquad('band', RATE, 190, 1.2);
    const bridge = new Biquad('band', RATE, 940, 1.6);
    let last = 0;
    let apIn = 0;
    let apOut = 0;
    for (let i = 0, p = 0; i < length; i++) {
      const x = line[p]!;
      const damped = keep * ((1 - dull) * x + dull * last);
      last = x;
      apOut = allpass * damped + apIn - allpass * apOut;
      apIn = damped;
      line[p] = apOut;
      p = p + 1 === whole ? 0 : p + 1;
      // The finger lets go within a millisecond, not in no time.
      out[i] = (x * 0.7 + belly.run(x) * 0.9 + bridge.run(x) * 0.5) * Math.min(1, i / 32);
      if (pause(i)) yield;
    }
    sides.push(out);
  }
  const tape = new Tape(RATE, seconds, common);
  tape.left.set(sides[0]!);
  tape.right.set(sides[1]!);
  return yield* tape.done(0.5);
}

/** A held loop from a function that gives one stereo sample, scaled to an even loudness. */
function* loop(sample: (i: number) => readonly [number, number]): Job {
  const runIn = Math.floor(RUN_IN * RATE);
  const length = LOOP * RATE;
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  let power = 0;
  for (let i = -runIn; i < length; i++) {
    const [l, r] = sample(i + LOOP * RATE);
    if (i >= 0) {
      left[i] = l;
      right[i] = r;
      power += l * l + r * r;
    }
    if (pause(i + runIn)) yield;
  }
  const k = 0.13 / Math.sqrt(power / (2 * length));
  for (let i = 0; i < length; i++) {
    // A rare high crest is rounded off, not cut.
    left[i] = 0.7 * Math.tanh((left[i]! * k) / 0.7);
    right[i] = 0.7 * Math.tanh((right[i]! * k) / 0.7);
  }
  return { rate: RATE, left, right, loop: true };
}

/** Noise that repeats with the loop. */
function loopNoise(seed: number): Float32Array {
  const rng = seeded(seed);
  return Float32Array.from({ length: LOOP * RATE }, () => rng() * 2 - 1);
}

/** Pitch over the loop in cents: slow drift, and a shake of the hand that comes and goes. Whole turns only. */
function sway(rng: () => number, rate: number, depth: number, drift: number): (t: number) => number {
  const turns = Math.round(rate * LOOP);
  const [a, b, c] = [rng(), rng(), rng()].map((x) => x * Math.PI * 2) as [number, number, number];
  const w = (2 * Math.PI) / LOOP;
  return (t) =>
    depth * Math.sin(w * turns * t + a) * (0.7 + 0.3 * Math.sin(w * t + b)) + drift * (Math.sin(w * t + c) + 0.6 * Math.sin(w * 3 * t + a));
}

/** A bow on gut: a saw through a wooden box, with the hair of the bow in it. */
function bowed(midi: number): Job {
  const rng = seeded(seedOf('bowed', midi));
  const f = fit(hz(midi));
  const pitch = sway(rng, 5.1, 9, 3);
  const hair = loopNoise(seedOf('hair', midi));
  const box = [[230, 2.2, 1], [430, 2.6, 0.9], [820, 2, 0.6], [1650, 1.6, 0.42], [2900, 1.4, 0.2]] as const;
  const bodies = [0.985, 1.015].map((k) => box.map(([bf, q, g]) => ({ filter: new Biquad('band', RATE, bf * k, q), g })));
  const scrape = new Biquad('band', RATE, 2400, 0.7);
  let phase = 0;
  return loop((i) => {
    const t = i / RATE;
    const step = (f * lean(pitch(t))) / RATE;
    phase = (phase + step) % 1;
    const swell = 1 + 0.1 * Math.sin((2 * Math.PI * t * 2) / LOOP);
    const x = (saw(phase, step) + scrape.run(hair[i % hair.length]!) * 0.22 * (0.3 + phase)) * swell;
    const [l, r] = bodies.map((b) => b.reduce((s, m) => s + m.filter.run(x) * m.g, x * 0.05)) as [number, number];
    return [l, r];
  });
}

/** Two metal tongues in a wind box, a hair apart, so that they beat slowly. */
function reed(midi: number): Job {
  const rng = seeded(seedOf('reed', midi));
  const f = fit(hz(midi));
  const tongues = [0, 0.75].map((off, n) => ({ f: f + off, phase: rng(), left: n ? 0.45 : 0.9 }));
  const air = loopNoise(seedOf('air', midi));
  const chest = [0, 1].map(() => [new Biquad('band', RATE, 520, 1.1), new Biquad('band', RATE, 1250, 1.3), new Biquad('low', RATE, 2600, 0.6)] as const);
  const hiss = new Biquad('band', RATE, 1900, 0.8);
  return loop((i) => {
    let l = hiss.run(air[i % air.length]!) * 0.05;
    let r = l;
    const push = 1 + 0.06 * Math.sin((2 * Math.PI * 3 * i) / (RATE * LOOP));
    for (const g of tongues) {
      const step = g.f / RATE;
      g.phase = (g.phase + step) % 1;
      // The tongue shuts the slot for part of its swing: a narrow pulse, made of two saws.
      const x = (saw(g.phase, step) - saw((g.phase + 0.31) % 1, step)) * push;
      l += x * g.left;
      r += x * (1.35 - g.left);
    }
    const [a, b] = [l, r].map((x, c) => {
      const [p, q, low] = chest[c]!;
      return low.run(p.run(x) * 1.1 + q.run(x) * 0.7 + x * 0.22);
    }) as [number, number];
    return [a, b];
  });
}

/** Six people singing one note, each with a throat, a breath and a sense of pitch of their own. */
function voices(vowel: 'A' | 'U', midi: number): Job {
  const high = midi >= 57;
  const throat = vowel === 'A'
    ? (high ? [[790, 1, 9], [1190, 0.55, 11], [2850, 0.16, 17], [3700, 0.07, 18]] : [[640, 1, 8], [1070, 0.5, 11], [2480, 0.13, 17], [3150, 0.09, 18]])
    : (high ? [[390, 1, 6], [820, 0.32, 9], [2700, 0.05, 15], [3500, 0.03, 16]] : [[310, 1, 5], [680, 0.3, 8], [2300, 0.04, 14], [3000, 0.03, 16]]);
  const people = Array.from({ length: 6 }, (_, n) => {
    const rng = seeded(seedOf(`voice${vowel}${n}`, midi));
    const f = fit(hz(midi) * cents((rng() - 0.5) * 15));
    const size = 0.95 + rng() * 0.1;
    const pan = ((n + 0.5) / 6) * Math.PI / 2;
    return {
      f, phase: rng(), pitch: sway(rng, 4.7 + rng() * 1.1, 10 + rng() * 11, 5), breath: loopNoise(seedOf('breath', midi * 8 + n)),
      glottis: [new Biquad('low', RATE, high ? 1500 : 950, 0.6), new Biquad('high', RATE, 90)] as const,
      throat: throat.map(([tf, g, q]) => ({ filter: new Biquad('band', RATE, tf! * size, q!), g: g! })),
      left: Math.cos(pan), right: Math.sin(pan), swell: rng() * Math.PI * 2,
    };
  });
  return loop((i) => {
    let l = 0;
    let r = 0;
    const t = i / RATE;
    for (const p of people) {
      const step = (p.f * lean(p.pitch(t))) / RATE;
      p.phase = (p.phase + step) % 1;
      const air = p.breath[i % p.breath.length]! * 0.07 * (1 - p.phase);
      const x = p.glottis[1].run(p.glottis[0].run(saw(p.phase, step) + air)) * (1 + 0.15 * Math.sin((2 * Math.PI * t) / LOOP + p.swell));
      let v = x * 0.03;
      for (const m of p.throat) v += m.filter.run(x) * m.g;
      l += v * p.left;
      r += v * p.right;
    }
    return [l, r];
  });
}

/** Something struck once. `knock` is the noise of the stick or hand. */
function struck(
  word: string, seconds: number, peak: number,
  play: (tape: Tape, f: number) => void,
): (midi: number) => Job {
  return function* (midi) {
    const tape = new Tape(RATE, seconds, seeded(seedOf(word, midi)));
    play(tape, hz(midi));
    return yield* tape.done(peak);
  };
}

const BAR: readonly Mode[] = [{ ratio: 1, amp: 1, t60: 1.5 }, { ratio: 3.0, amp: 0.28, t60: 0.5 }, { ratio: 6.15, amp: 0.12, t60: 0.2 }, { ratio: 10.1, amp: 0.05, t60: 0.09 }];
/** An untuned free bar: the ratios of a railway fishplate hung on a wire. */
const PLATE: readonly Mode[] = [{ ratio: 1, amp: 0.8, t60: 3.4 }, { ratio: 1.003, amp: 0.5, t60: 3 }, { ratio: 2.756, amp: 0.42, t60: 1.7 }, { ratio: 5.404, amp: 0.16, t60: 0.7 }, { ratio: 8.933, amp: 0.05, t60: 0.3 }];
const WOOD: readonly Mode[] = [{ ratio: 1, amp: 1, t60: 0.14 }, { ratio: 2.31, amp: 0.5, t60: 0.07 }, { ratio: 3.9, amp: 0.25, t60: 0.04 }];
/** A skin with a weight at its middle rings in whole-number ratios, as Raman found for Indian drums. */
const LOADED: readonly Mode[] = [{ ratio: 1, amp: 0.5, t60: 0.5 }, { ratio: 2, amp: 0.8, t60: 0.42 }, { ratio: 3, amp: 0.4, t60: 0.28 }, { ratio: 4, amp: 0.2, t60: 0.2 }, { ratio: 5, amp: 0.1, t60: 0.14 }];
const LOOSE: readonly Mode[] = [{ ratio: 1, amp: 1, t60: 0.75 }, { ratio: 1.59, amp: 0.4, t60: 0.3 }, { ratio: 2.14, amp: 0.22, t60: 0.2 }, { ratio: 2.65, amp: 0.12, t60: 0.14 }];

const hit = { held: false, attack: 0, release: 0, step: 1 } as const;
const held = { held: true, step: 3 } as const;

export const INSTRUMENTS: Record<InstrumentId, Instrument> = {
  wire: { ...hit, heard: 'A long steel string plucked softly near its middle; low ones hum on for four seconds.', make: wire },
  bowed: { ...held, attack: 0.11, release: 0.22, heard: 'One low bowed string, dark and a little rough, that slides into some notes.', make: bowed },
  reed: { ...held, attack: 0.06, release: 0.14, heard: 'A small wind box with two metal reeds that beat slowly against each other.', make: reed },
  voicesA: { ...held, attack: 0.35, release: 0.7, heard: 'Six people singing an open "ah" together, not perfectly in tune.', make: (m) => voices('A', m) },
  voicesU: { ...held, attack: 0.55, release: 0.9, heard: 'The same six people on a closed "oo", as if from the back of a hall.', make: (m) => voices('U', m) },
  bar: {
    ...hit, heard: 'A tuned steel bar hit with a wrapped mallet: short, round, warm.',
    make: struck('bar', 1.7, 0.5, (t, f) => {
      t.strike({ f, modes: BAR, gain: 1, soft: 0.0022 });
      t.rush({ shape: [[0, 0], [0.002, 1], [0.022, 0]], low: 300, high: 1900, gain: 0.3 });
    }),
  },
  plate: {
    ...hit, heard: 'A hanging steel plate far off, struck once and left to ring.',
    make: struck('plate', 3.6, 0.4, (t, f) => {
      t.strike({ f, modes: PLATE, gain: 1, soft: 0.004 });
      t.rush({ shape: [[0, 0], [0.003, 1], [0.03, 0]], low: 900, high: 4200, gain: 0.12 });
    }),
  },
  wood: {
    ...hit, heard: 'Two blocks of hard wood, dry and quick.',
    make: struck('wood', 0.22, 0.45, (t, f) => {
      t.strike({ f, modes: WOOD, gain: 1, soft: 0.0004, bend: 1.04, bendTime: 0.008 });
      t.rush({ shape: [[0, 0], [0.001, 1], [0.012, 0]], low: 900, high: 5200, gain: 0.35 });
    }),
  },
  skinLow: {
    ...hit, heard: 'A wide loose drum pressed with the heel of the hand: the note sinks as it opens.',
    make: struck('skinLow', 1, 0.6, (t, f) => {
      t.strike({ f, modes: LOOSE, gain: 1, soft: 0.003, bend: 1.45, bendTime: 0.045 });
      t.rush({ shape: [[0, 0], [0.003, 1], [0.05, 0]], low: 70, high: 700, gain: 0.45 });
    }),
  },
  skinHigh: {
    ...hit, heard: 'A small tight drum, tuned to the home note, that rings for a moment.',
    make: struck('skinHigh', 0.6, 0.45, (t, f) => {
      t.strike({ f: f / 2, modes: LOADED, gain: 1, soft: 0.0009 });
      t.rush({ shape: [[0, 0], [0.001, 1], [0.014, 0.25], [0.035, 0]], low: 700, high: 4800, gain: 0.35 });
    }),
  },
  skinDry: {
    ...hit, heard: 'The same drum stopped by the fingers: a tap with no ring.',
    make: struck('skinDry', 0.14, 0.35, (t, f) => {
      t.strike({ f: f * 1.02, modes: LOADED.map((m) => ({ ...m, t60: m.t60 * 0.12 })), gain: 0.7 });
      t.rush({ shape: [[0, 0], [0.001, 1], [0.04, 0]], low: 500, high: 3600, gain: 0.55 });
    }),
  },
};
