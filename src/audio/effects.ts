// The effects: things and hands, never tones for their own sake. Each is described in
// `heard`, so that the owner knows what it is meant to be.
import type { UiSound } from '../shared/audio';
import { hz, seeded, seedOf, Tape, type Job, type Mode } from './dsp';

export type EffectId =
  | UiSound
  | 'train' | 'unload' | 'crate' | 'kitchen' | 'kit' | 'bowl' | 'missed' | 'kept' | 'pen' | 'bell' | 'bolt';

export interface Effect {
  heard: string;
  seconds: number;
  /** Peak level it is made at. */
  peak: number;
  /** Takes of it, played in turn, so that a repeat is never quite the same. */
  takes: number;
  play(t: Tape, take: number): void;
}

const RATE = 44100;
/** The home note of the score, an octave up. The few tuned effects agree with it. */
const HOME = 61;

const mode = (ratio: number, amp: number, t60: number): Mode => ({ ratio, amp, t60 });
const DESK = [mode(1, 1, 0.16), mode(1.72, 0.6, 0.1), mode(2.9, 0.3, 0.06), mode(4.6, 0.15, 0.04)];
const BOX = [mode(1, 1, 0.12), mode(1.48, 0.8, 0.1), mode(2.36, 0.5, 0.06), mode(3.7, 0.25, 0.04)];
const IRON = [mode(1, 0.7, 0.5), mode(1.41, 0.8, 0.4), mode(2.27, 0.6, 0.3), mode(3.63, 0.5, 0.2), mode(5.2, 0.3, 0.12), mode(7.9, 0.15, 0.07)];
const POT = [mode(1, 0.8, 0.9), mode(1.52, 0.5, 0.7), mode(2.41, 0.6, 0.5), mode(3.33, 0.35, 0.35), mode(4.9, 0.2, 0.2)];
const WAGON = [mode(1, 1, 1.3), mode(1.37, 0.7, 1.1), mode(1.93, 0.6, 0.8), mode(2.81, 0.4, 0.5), mode(4.4, 0.22, 0.25)];
const BAR = [mode(1, 1, 1.9), mode(3, 0.24, 0.6), mode(6.15, 0.09, 0.2)];
const HANDBELL = [mode(1, 0.7, 2.2), mode(2.02, 0.6, 1.5), mode(2.98, 0.4, 1), mode(4.1, 0.28, 0.6), mode(5.43, 0.14, 0.35)];

/** A dull blow: something heavy with something soft in between. */
function thud(t: Tape, at: number, f: number, gain: number, pan = 0): void {
  t.strike({ at, f, modes: DESK, gain, pan, soft: 0.002, bend: 1.25, bendTime: 0.015 });
  t.rush({ at, shape: [[0, 0], [0.003, 1], [0.05, 0.2], [0.11, 0]], low: 60, high: 900, gain: gain * 0.8, pan });
}

/** Iron meeting iron. */
function clank(t: Tape, at: number, f: number, gain: number, pan = 0): void {
  t.strike({ at, f, modes: IRON, gain: gain * 0.6, pan, soft: 0.0006 });
  t.rush({ at, shape: [[0, 0], [0.001, 1], [0.03, 0.15], [0.09, 0]], low: 350, high: 5200, gain: gain * 0.7, pan });
}

/** A latch or a small lever falling home. */
function click(t: Tape, at: number, f: number, gain: number, pan = 0): void {
  t.strike({ at, f, modes: BOX, gain: gain * 0.7, pan, soft: 0.0003 });
  t.rush({ at, shape: [[0, 0], [0.0008, 1], [0.009, 0]], low: 1100, high: 6500, gain: gain * 0.5, pan });
}

function rustle(t: Tape, at: number, seconds: number, gain: number, pan = 0): void {
  t.rush({
    at, shape: [[0, 0], [seconds * 0.15, 0.8], [seconds * 0.4, 0.35], [seconds * 0.6, 1], [seconds, 0]], low: 1500,
    high: [[0, 5200], [seconds * 0.5, 8500], [seconds, 4200]], gain: gain * 0.5, pan: [[0, pan - 0.15], [seconds, pan + 0.2]], rough: 1.6, grain: 60,
  });
  t.scatter({
    at, seconds, count: Math.round(seconds * 130), low: 1800, high: 7000, ring: 0.0015, gain: gain * 0.9,
    crowd: [[0, 0.4], [seconds * 0.55, 1], [seconds, 0.1]], spread: 0.25, pan,
  });
}

export const EFFECTS: Record<EffectId, Effect> = {
  move: {
    heard: 'A wooden counter slid one place: a tick you stop noticing.', seconds: 0.09, peak: 0.16, takes: 3,
    play(t) { click(t, 0.002, 900 * t.between(0.96, 1.05), 0.5); },
  },
  confirm: {
    heard: 'A key pressed home: a click, then felt on wood.', seconds: 0.26, peak: 0.34, takes: 2,
    play(t) {
      click(t, 0.002, 760, 0.4);
      thud(t, 0.045, 175 * t.between(0.98, 1.02), 0.8);
    },
  },
  back: {
    heard: 'The same key let go: softer, the felt first.', seconds: 0.22, peak: 0.24, takes: 2,
    play(t) {
      thud(t, 0.002, 140, 0.6);
      click(t, 0.05, 620, 0.25);
    },
  },
  refuse: {
    heard: 'A drawer that is locked: two dull pulls, no ring. Not a buzzer.', seconds: 0.42, peak: 0.36, takes: 2,
    play(t) {
      for (const [at, g] of [[0.002, 0.8], [0.13, 1]] as const) {
        thud(t, at, 105, g);
        t.strike({ at: at + 0.012, f: 410, modes: BOX, gain: g * 0.25 });
      }
    },
  },
  stamp: {
    heard: 'A rubber stamp: the pad, a breath, then the blow on paper with the desk under it.', seconds: 0.95, peak: 0.62, takes: 3,
    play(t) {
      thud(t, 0.01, 210, 0.22, -0.25);
      t.rush({ at: 0.06, shape: [[0, 0], [0.03, 1], [0.08, 0]], low: 700, high: 2800, gain: 0.07, pan: -0.2 });
      const at = 0.36 + t.between(0, 0.03);
      thud(t, at, 92, 1.1);
      t.strike({ at, f: 340, modes: DESK, gain: 0.3 });
      t.rush({ at, shape: [[0, 0], [0.001, 1], [0.02, 0]], low: 900, high: 4500, gain: 0.35 });
      // The rubber comes away from the ink.
      t.rush({ at: at + 0.17, shape: [[0, 0], [0.02, 1], [0.05, 0]], low: 1600, high: 5000, gain: 0.05 });
    },
  },
  paper: {
    heard: 'A sheet lifted from a pile and laid down.', seconds: 0.62, peak: 0.26, takes: 3,
    play(t) {
      rustle(t, 0, t.between(0.3, 0.38), 1, -0.1);
      t.rush({ at: 0.42, shape: [[0, 0], [0.01, 1], [0.09, 0]], low: 250, high: 2600, gain: 0.4, pan: 0.1 });
    },
  },
  ready: {
    heard: 'A signal lever thrown over in a signal box: a scrape, the iron catch, the frame.', seconds: 0.85, peak: 0.42, takes: 2,
    play(t) {
      t.rush({ at: 0, shape: [[0, 0], [0.05, 0.4], [0.17, 0.9], [0.19, 0]], low: 260, high: 1900, gain: 0.22, rough: 1.2, grain: 45 });
      clank(t, 0.19, 370, 0.7);
      thud(t, 0.195, 88, 0.9);
      click(t, 0.3, 980, 0.2);
    },
  },
  ballot: {
    heard: 'A folded paper goes through a slot and lands in a wooden box.', seconds: 0.95, peak: 0.36, takes: 3,
    play(t) {
      rustle(t, 0, 0.24, 0.45);
      t.rush({ at: 0.26, shape: [[0, 0], [0.04, 1], [0.13, 0.5], [0.15, 0]], low: 900, high: 3600, gain: 0.3, rough: 0.8 });
      const at = 0.53 + t.between(0, 0.03);
      t.strike({ at, f: 168, modes: BOX, gain: 0.8, soft: 0.002 });
      t.rush({ at, shape: [[0, 0], [0.003, 1], [0.05, 0]], low: 200, high: 2200, gain: 0.4 });
      t.strike({ at: at + 0.085, f: 190, modes: BOX, gain: 0.22, soft: 0.002 });
    },
  },
  train: {
    heard: 'A freight train takes up its slack: air let go, the couplings pulling tight one after another down the train, then wheels over the rail joints, gathering speed and leaving.',
    seconds: 7.5, peak: 0.6, takes: 2,
    play(t) {
      t.rush({ shape: [[0, 0], [0.03, 1], [0.35, 0.5], [0.8, 0]], low: 1300, high: [[0, 7500], [0.8, 3200]], gain: 0.16, pan: -0.55 });
      // Slack runs down the train, each wagon a little farther away.
      let at = 0.75;
      for (let n = 0; n < 9; n++) {
        const pan = -0.6 + n * 0.13;
        clank(t, at, t.between(205, 265), 0.62 * 0.87 ** n, pan);
        t.strike({ at: at + 0.01, f: t.between(61, 76), modes: WAGON, gain: 0.34 * 0.88 ** n, pan });
        at += (0.17 - n * 0.008) * t.between(0.85, 1.15);
      }
      t.rush({ at: 1, shape: [[0, 0], [2.2, 0.75], [4.2, 1], [6.4, 0]], low: 38, high: [[0, 130], [3.5, 330], [6.4, 170]], gain: 0.95, pan: [[0, -0.4], [6.4, 0.5]], rough: 0.5, grain: 9 });
      t.rush({ at: 1.6, shape: [[0, 0], [2.6, 1], [5.8, 0]], low: 1700, high: 3600, gain: 0.018, pan: [[0, -0.3], [5.8, 0.5]], rough: 1.3, grain: 6 });
      // Two axles, a gap, two axles: closer and closer.
      let gap = 0.78;
      for (let time = 2.1; time < 7; time += gap) {
        const away = Math.min(1, (time - 1.6) / 1.2) * Math.max(0, 1 - Math.max(0, time - 4) / 3.1);
        const pan = -0.4 + ((time - 2.1) / 5) * 0.9;
        for (const [d, g] of [[0, 1], [0.2, 0.8]] as const) {
          const beat = time + d * gap;
          t.strike({ at: beat, f: t.between(84, 92), modes: WAGON.slice(0, 3).map((x) => ({ ...x, t60: x.t60 * 0.2 })), gain: 0.42 * g * away, pan, soft: 0.002 });
          t.rush({ at: beat, shape: [[0, 0], [0.002, 1], [0.05, 0]], low: 260, high: 1900, gain: 0.34 * g * away, pan });
        }
        gap *= 0.88;
      }
    },
  },
  unload: {
    heard: 'Three sacks set down on planks, then loose grain running out of a wagon door.', seconds: 3.6, peak: 0.5, takes: 2,
    play(t) {
      for (const [n, at] of [0.02, 0.62, 1.16].entries()) {
        const time = at + t.between(0, 0.06);
        thud(t, time, 78 + n * 5, 0.95, -0.3 + n * 0.25);
        t.scatter({ at: time, seconds: 0.2, count: 50, low: 1700, high: 5200, ring: 0.002, gain: 0.1, crowd: [[0, 1], [0.2, 0]], pan: -0.3 + n * 0.25 });
      }
      t.rush({ at: 1.5, shape: [[0, 0], [0.25, 1], [1.2, 0.8], [1.95, 0]], low: 900, high: [[0, 3000], [0.5, 5600], [1.95, 2800]], gain: 0.2, pan: 0.25, rough: 0.7, grain: 25 });
      t.scatter({ at: 1.5, seconds: 2, count: 1500, low: 1300, high: 6000, ring: 0.0022, gain: 0.2, crowd: [[0, 0.1], [0.3, 1], [1.2, 0.9], [2, 0.02]], spread: 0.45, pan: 0.2 });
    },
  },
  crate: {
    heard: 'A machine crate let down on a chain: links over a wheel, then timber and iron on concrete.', seconds: 2.7, peak: 0.55, takes: 2,
    play(t) {
      for (let n = 0, at = 0.02; at < 1.25; n++) {
        t.strike({ at, f: t.between(900, 1300), modes: IRON.map((m) => ({ ...m, t60: m.t60 * 0.18 })), gain: 0.13 * (0.7 + 0.3 * (n % 2)), pan: 0.15 });
        at += 0.062 + n * 0.0016 + t.between(0, 0.008);
      }
      thud(t, 1.42, 58, 1.2);
      t.strike({ at: 1.42, f: 128, modes: BOX.map((m) => ({ ...m, t60: m.t60 * 2 })), gain: 0.6 });
      clank(t, 1.5, 240, 0.3, 0.2);
      thud(t, 1.63, 66, 0.5, -0.1);
    },
  },
  kitchen: {
    heard: 'A big pot is stirred, the ladle taps twice on its rim, the lid goes on over the steam; bowls are stacked beside it.', seconds: 3.4, peak: 0.42, takes: 2,
    play(t) {
      t.rush({ shape: [[0, 0], [0.3, 1], [1.5, 0.8], [2.4, 0.25], [3.3, 0]], low: 1900, high: 6200, gain: 0.05, rough: 0.6, grain: 12 });
      // The boil: slow round bubbles.
      for (let at = 0.05; at < 1.9; at += t.between(0.045, 0.14)) {
        t.strike({ at, f: t.between(210, 430), modes: [mode(1, 1, 0.07)], gain: t.between(0.03, 0.1), soft: 0.006, bend: 0.7, bendTime: 0.03, pan: t.between(-0.2, 0.2) });
      }
      t.rush({ at: 0.15, shape: [[0, 0], [0.2, 1], [0.4, 0.2], [0.62, 0.9], [0.9, 0]], low: 420, high: 1700, gain: 0.07, rough: 0.9 });
      for (const [at, g] of [[1.05, 0.55], [1.24, 0.42]] as const) {
        t.strike({ at, f: 452 * t.between(0.99, 1.01), modes: POT, gain: g * 0.5, soft: 0.0007 });
        click(t, at, 1500, g * 0.2);
      }
      t.strike({ at: 1.95, f: 262, modes: POT.map((m) => ({ ...m, t60: m.t60 * 0.45 })), gain: 0.4, soft: 0.002 });
      thud(t, 1.95, 150, 0.2);
      for (const [n, at] of [2.35, 2.56, 2.74].entries()) {
        t.strike({ at, f: 1180 + n * 70, modes: POT.map((m) => ({ ...m, t60: m.t60 * 0.14 })), gain: 0.15, pan: 0.45 });
      }
    },
  },
  kit: {
    heard: 'A machine comes into use: a spanner takes six bites, a belt picks up, a wheel turns over and settles; then one steel bar, the first note of its voice in the score.', seconds: 5, peak: 0.5, takes: 1,
    play(t) {
      for (let n = 0; n < 6; n++) click(t, 0.02 + n * 0.115 + (n > 2 ? 0.16 : 0), 1250 - n * 25, 0.42, -0.2);
      t.rush({ at: 1, shape: [[0, 0], [1.4, 1], [2.6, 0.7], [3.7, 0]], low: 70, high: [[0, 180], [1.4, 620], [3.7, 480]], gain: 0.5, rough: 0.4, grain: 14 });
      for (let at = 1.1, gap = 0.42; at < 4.3; at += gap) {
        const g = Math.min(1, (at - 1) / 0.8) * Math.max(0, 1 - Math.max(0, at - 2.6) / 1.8);
        thud(t, at, 96, 0.32 * g, 0.1);
        t.rush({ at: at + gap * 0.5, shape: [[0, 0], [0.03, 1], [0.09, 0]], low: 800, high: 2600, gain: 0.1 * g, pan: 0.1 });
        gap = Math.max(0.19, gap * 0.86);
      }
      t.strike({ at: 2.75, f: hz(HOME), modes: BAR, gain: 0.45, soft: 0.002 });
      t.strike({ at: 3.05, f: hz(HOME + 7), modes: BAR, gain: 0.38, soft: 0.002, pan: 0.2 });
    },
  },
  bowl: {
    heard: 'An empty metal bowl put down on a table. Nothing follows.', seconds: 1.5, peak: 0.34, takes: 2,
    play(t) {
      const f = 610 * t.between(0.98, 1.02);
      t.strike({ at: 0.004, f, modes: POT, gain: 0.5, soft: 0.0006 });
      thud(t, 0.004, 165, 0.25);
      // It rocks on its foot and comes to rest.
      for (const [at, g] of [[0.17, 0.3], [0.29, 0.19], [0.375, 0.12], [0.435, 0.07]] as const) t.strike({ at, f: f * 1.01, modes: POT.map((m) => ({ ...m, t60: m.t60 * 0.4 })), gain: 0.5 * g });
    },
  },
  missed: {
    heard: 'An empty wagon: one coupling falls shut and the hollow steel rings on; under it a low string sinks a step and is let go.', seconds: 4.2, peak: 0.5, takes: 1,
    play(t) {
      clank(t, 0.01, 212, 0.7, -0.15);
      t.strike({ at: 0.012, f: 71, modes: WAGON.map((m) => ({ ...m, t60: m.t60 * 2 })), gain: 0.75, soft: 0.002 });
      t.strike({ at: 0.6, f: hz(HOME - 24), modes: [1, 2, 3, 4, 5].map((n) => mode(n, 0.6 / n, 2.8 / Math.sqrt(n))), gain: 0.45, soft: 0.006, bend: 1.122, bendTime: 0.5 });
      t.rush({ at: 0.3, shape: [[0, 0], [0.8, 1], [3.5, 0]], low: 200, high: 700, gain: 0.05, rough: 0.8, grain: 3 });
    },
  },
  kept: {
    heard: 'A promise kept: a hand laid flat on a table, then three steel bars climbing by a step and a fifth to the home note.', seconds: 3.4, peak: 0.46, takes: 1,
    play(t) {
      thud(t, 0.005, 124, 0.7);
      for (const [n, s] of [2, 7, 12].entries()) t.strike({ at: 0.14 + n * 0.21, f: hz(HOME + s), modes: BAR, gain: 0.42 + n * 0.05, pan: -0.2 + n * 0.2, soft: 0.002 });
      t.strike({ at: 0.56, f: hz(HOME - 12), modes: BAR, gain: 0.4, soft: 0.003 });
    },
  },
  pen: {
    heard: 'A name signed with a steel nib: five strokes and a dot.', seconds: 1.3, peak: 0.24, takes: 3,
    play(t) {
      let at = 0.01;
      for (let n = 0; n < 5; n++) {
        const long = t.between(0.07, 0.2);
        t.rush({ at, shape: [[0, 0], [long * 0.3, 1], [long * 0.8, 0.6], [long, 0]], low: 2100, high: [[0, 4200], [long, n % 2 ? 6800 : 3400]], gain: 0.5, rough: 1.5, grain: 160, pan: -0.15 + n * 0.08 });
        at += long + t.between(0.02, 0.06);
      }
      click(t, at + 0.05, 1400, 0.12, 0.3);
    },
  },
  bell: {
    heard: 'The chair\'s handbell, shaken twice: the Congress moves on.', seconds: 3, peak: 0.36, takes: 2,
    play(t) {
      for (const [at, g] of [[0.01, 1], [0.13, 0.45], [0.36, 0.85], [0.49, 0.35]] as const) {
        t.strike({ at, f: 1108 * t.between(0.999, 1.001), modes: HANDBELL, gain: g * 0.4, soft: 0.0007, pan: at > 0.2 ? 0.12 : -0.05 });
      }
    },
  },
  bolt: {
    heard: 'A heavy bolt drawn back and a door that opens: a power retired, or a store unlocked.', seconds: 2.4, peak: 0.46, takes: 1,
    play(t) {
      t.rush({ shape: [[0, 0], [0.05, 0.7], [0.3, 1], [0.34, 0]], low: 300, high: 2400, gain: 0.24, rough: 1.3, grain: 40 });
      clank(t, 0.34, 290, 0.8);
      thud(t, 0.345, 95, 0.8);
      t.rush({ at: 0.75, shape: [[0, 0], [0.5, 1], [1.5, 0]], low: 110, high: [[0, 380], [0.6, 900], [1.5, 420]], gain: 0.16, rough: 0.8, grain: 7 });
    },
  },
};

export const EFFECT_IDS = Object.keys(EFFECTS) as EffectId[];

/** Works out one take of an effect. */
export function* makeEffect(id: EffectId, take: number): Job {
  const e = EFFECTS[id];
  const tape = new Tape(RATE, e.seconds, seeded(seedOf(id, take)));
  e.play(tape, take);
  return yield* tape.done(e.peak);
}
