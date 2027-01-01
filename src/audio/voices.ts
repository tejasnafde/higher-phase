// Two instruments the score adds to those in instruments.ts: a choir, and a blown pipe.
// They are made the same way, sample by sample, in the worker.
import { Biquad, cents, hz, pause, saw, seeded, seedOf, type Job } from './dsp';

const RATE = 32000;
/** Every wave fits the loop a whole number of times, so it has no seam. */
const LOOP = 4;
const RUN_IN = 0.4;
const fit = (f: number): number => Math.round(f * LOOP) / LOOP;

function* loop(sample: (i: number) => readonly [number, number]): Job {
  const runIn = Math.floor(RUN_IN * RATE);
  const length = LOOP * RATE;
  const left = new Float32Array(length);
  const right = new Float32Array(length);
  let power = 0;
  for (let i = -runIn; i < length; i++) {
    const [l, r] = sample(i + length);
    if (i >= 0) {
      left[i] = l;
      right[i] = r;
      power += l * l + r * r;
    }
    if (pause(i + runIn)) yield;
  }
  const k = 0.13 / Math.sqrt(power / (2 * length));
  for (let i = 0; i < length; i++) {
    left[i] = 0.8 * Math.tanh((left[i]! * k) / 0.8);
    right[i] = 0.8 * Math.tanh((right[i]! * k) / 0.8);
  }
  return { rate: RATE, left, right, loop: true };
}

function loopNoise(seed: number): Float32Array {
  const rng = seeded(seed);
  return Float32Array.from({ length: LOOP * RATE }, () => rng() * 2 - 1);
}

/** A slow wander made of whole turns of the loop, so that it closes. */
function wander(rng: () => number, turns: readonly number[]): (t: number) => number {
  const parts = turns.map((n) => ({ w: (2 * Math.PI * n) / LOOP, p: rng() * Math.PI * 2, a: 1 / Math.sqrt(turns.length) }));
  return (t) => parts.reduce((s, x) => s + x.a * Math.sin(x.w * t + x.p), 0);
}

type Throat = readonly (readonly [hz: number, db: number, width: number])[];
/** Where a throat rings on each vowel: rounded from the averages printed in many handbooks of singing and synthesis. */
const THROATS: Record<'men' | 'women', Record<'A' | 'O', { low: Throat; high: Throat }>> = {
  men: {
    A: { low: [[600, 0, 60], [1040, -7, 70], [2250, -9, 110], [2450, -9, 120], [2750, -18, 130]], high: [[650, 0, 80], [1080, -6, 90], [2650, -7, 120], [2900, -8, 130], [3250, -20, 140]] },
    O: { low: [[400, 0, 45], [750, -10, 80], [2400, -19, 100], [2600, -18, 120], [2900, -32, 120]], high: [[420, 0, 60], [800, -9, 80], [2600, -12, 100], [2800, -12, 120], [3000, -24, 130]] },
  },
  women: {
    A: { low: [[800, 0, 80], [1150, -4, 90], [2800, -18, 120], [3500, -30, 130], [4950, -50, 140]], high: [[820, 0, 90], [1180, -5, 100], [2900, -22, 120], [3900, -20, 130], [4950, -45, 140]] },
    O: { low: [[450, 0, 70], [800, -9, 80], [2830, -16, 100], [3500, -28, 130], [4950, -55, 135]], high: [[520, 0, 80], [850, -10, 90], [2830, -20, 100], [3800, -22, 130], [4950, -48, 135]] },
  },
};

const SINGERS = 10;

/** Ten people on one note. Each has a throat of a different size, an unsteady pitch and a place to stand. */
export function choir(who: 'men' | 'women', vowel: 'A' | 'O', midi: number): Job {
  const throat = THROATS[who][vowel][midi >= (who === 'men' ? 55 : 67) ? 'high' : 'low'];
  const people = Array.from({ length: SINGERS }, (_, n) => {
    const rng = seeded(seedOf(`${who}${vowel}${n}`, midi));
    const f = fit(hz(midi) * cents((rng() + rng() - 1) * 16));
    const size = 0.93 + rng() * 0.14;
    const side = ((n + 0.5) / SINGERS) * (Math.PI / 2);
    const shake = Math.round((4.9 + rng() * 1.1) * LOOP);
    const depth = 9 + rng() * 16;
    const drift = wander(rng, [1, 2, 3, 5]);
    const nerve = wander(rng, [37, 53, 71, 97]);
    const phase = rng() * Math.PI * 2;
    const comes = wander(rng, [1, 2]);
    return {
      f, turn: rng(), left: Math.cos(side), right: Math.sin(side), breath: loopNoise(seedOf('choirBreath', midi * 16 + n)),
      pitch: (t: number) => depth * Math.sin((2 * Math.PI * shake * t) / LOOP + phase) + 6 * drift(t) + 3.5 * nerve(t),
      loud: (t: number) => 1 + 0.16 * comes(t),
      // The voice itself falls off by about twelve decibels an octave before the throat shapes it.
      source: [new Biquad('low', RATE, vowel === 'A' ? 1500 : 800, 0.55), new Biquad('high', RATE, Math.max(70, f * 0.7), 0.6)] as const,
      throat: throat.map(([tf, db, width]) => ({ filter: new Biquad('band', RATE, tf * size, (tf / width) * 0.62), g: 10 ** (db / 20) })),
    };
  });
  return loop((i) => {
    const t = i / RATE;
    let l = 0;
    let r = 0;
    for (const p of people) {
      const step = (p.f * (1 + (p.pitch(t) * Math.LN2) / 1200)) / RATE;
      p.turn = (p.turn + step) % 1;
      const air = p.breath[i % p.breath.length]! * 0.06 * (1.1 - p.turn);
      const x = p.source[1].run(p.source[0].run(saw(p.turn, step)) + air) * p.loud(t);
      let v = x * 0.05;
      for (const m of p.throat) v += m.filter.run(x) * m.g;
      l += v * p.left;
      r += v * p.right;
    }
    return [l, r];
  });
}

/** A wide wooden pipe blown across the edge: nearly one pure tone, its breath around it. */
export function pipe(midi: number): Job {
  const rng = seeded(seedOf('pipe', midi));
  const f = fit(hz(midi));
  const drift = wander(rng, [1, 2, 3]);
  const shake = Math.round(4.6 * LOOP);
  const comes = wander(rng, [1]);
  const breath = [loopNoise(seedOf('pipeL', midi)), loopNoise(seedOf('pipeR', midi))] as const;
  const edge = [0, 1].map(() => [new Biquad('band', RATE, f, 9), new Biquad('band', RATE, f * 2.02, 5), new Biquad('band', RATE, 3100, 0.8)] as const);
  let turn = 0;
  return loop((i) => {
    const t = i / RATE;
    const wave = Math.sin((2 * Math.PI * shake * t) / LOOP);
    const deep = 0.5 + 0.5 * comes(t);
    turn = (turn + (f * (1 + ((11 * wave * deep + 4 * drift(t)) * Math.LN2) / 1200)) / RATE) % 1;
    const w = 2 * Math.PI * turn;
    const tone = (Math.sin(w) + 0.22 * Math.sin(2 * w + 0.6) + 0.13 * Math.sin(3 * w + 1.1) + 0.035 * Math.sin(4 * w)) * (1 + 0.1 * wave * deep);
    return [0, 1].map((c) => {
      const n = breath[c as 0 | 1][i % breath[0].length]!;
      const [a, b, hiss] = edge[c]!;
      return tone + a.run(n) * 0.9 + b.run(n) * 0.35 + hiss.run(n) * 0.055;
    }) as [number, number];
  });
}
