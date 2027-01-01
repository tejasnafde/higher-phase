// Offline takes: the same desk, player and sounds as the game, worked out faster than
// real time so that they can be kept and measured. Used by the owner's pages.
import { Bank } from './bank';
import { EFFECT_LEVEL, type Cue } from './cues';
import type { EffectId } from './effects';
import { integrated } from './loudness';
import { Mixer } from './mixer';
import { needsOf, Player } from './player';
import SoundWorker from './worker?worker&inline';
import type { Arrangement } from './world';

export interface TakeRequest {
  seconds: number;
  /** From each second on, this arrangement. `win` tells the player that something was won. */
  steps: readonly { at: number; arrangement: Arrangement; win?: boolean }[];
  effects?: readonly (Pick<Cue, 'gain' | 'pan' | 'near'> & { sound: EffectId; at: number })[];
  volumes?: { master: number; score: number; effects: number };
}

export interface Measured {
  /** Highest sample. */
  peak: number;
  /** Loudness of the whole as root mean square, in dB below full scale. */
  rms: number;
  /** Loudness as people hear it, in LUFS. */
  lufs: number;
  /** Quietest and loudest second, in dB. */
  low: number;
  high: number;
  /** Balance of the bands: under 200 Hz, 200 to 2000, above, as shares of the power. */
  bands: [number, number, number];
  /** Most sounds at once. */
  voices: number;
  /** Biggest jump from one sample to the next: a click shows here. */
  jump: number;
}

const db = (power: number): number => 10 * Math.log10(Math.max(1e-12, power));

export async function take(q: TakeRequest): Promise<{ buffer: AudioBuffer; measured: Measured; cost: { seconds: number; bytes: number; lost: number } }> {
  const rate = 44100;
  const ctx = new OfflineAudioContext(2, Math.ceil(q.seconds * rate), rate);
  const bank = new Bank(ctx, new SoundWorker());
  const mixer = new Mixer(ctx, bank.room());
  mixer.setVolumes(q.volumes ?? { master: 0.9, score: 0.85, effects: 0.9 });
  const player = new Player(ctx, mixer, bank);
  const began = performance.now();
  let voices = 0;
  const effects = [...(q.effects ?? [])];
  for (const e of effects) bank.wantEffect(e.sound);
  // Only what will be heard is made.
  bank.want(q.steps.flatMap(({ arrangement: { scene, parts } }) =>
    scene.parts.filter((p) => parts.includes(p.id) || p.cause === 'win' || p.cause === 'fill').flatMap((p) => needsOf(scene).get(p.id)!)));
  // Nothing starts before every sound is there: a take is for listening, not for testing how fast they come.
  while (!bank.idle) {
    bank.work(0);
    await new Promise((done) => setTimeout(done, 20));
  }
  const made = performance.now() - began;
  bank.close();

  const TICK = 0.5;
  const steps = [...q.steps];
  const tick = (now: number): void => {
    while (steps[0] && steps[0].at <= now) {
      const { arrangement, win } = steps.shift()!;
      player.set(arrangement);
      if (win) player.arrive();
    }
    player.schedule(now + TICK + 0.3);
    for (const e of effects.filter((x) => x.at >= now && x.at < now + TICK)) {
      const buffer = bank.effect(e.sound, 0);
      if (buffer) mixer.play(buffer, { at: e.at, gain: e.gain * EFFECT_LEVEL, pan: e.pan, to: e.near ? mixer.near : mixer.far, weight: 3 + e.gain });
    }
    voices = Math.max(voices, mixer.active(now));
  };
  tick(0);
  for (let t = TICK; t < q.seconds; t += TICK) {
    void ctx.suspend(t).then(() => {
      tick(t);
      return ctx.resume();
    });
  }
  const buffer = await ctx.startRendering();
  return { buffer, measured: { ...measure(buffer), voices }, cost: { seconds: made / 1000, bytes: bank.bytes, lost: bank.lost } };
}

export function measure(b: { sampleRate: number; length: number; getChannelData(c: number): Float32Array }): Omit<Measured, 'voices'> {
  const sides = [b.getChannelData(0), b.getChannelData(1)];
  const second = b.sampleRate;
  const powers: number[] = [];
  let peak = 0;
  let jump = 0;
  const bands: [number, number, number] = [0, 0, 0];
  for (const side of sides) {
    let low = 0;
    let mid = 0;
    const a = 1 - Math.exp((-2 * Math.PI * 200) / second);
    const c = 1 - Math.exp((-2 * Math.PI * 2000) / second);
    for (let i = 0; i < b.length; i++) {
      const x = side[i]!;
      peak = Math.max(peak, Math.abs(x));
      if (i > 0) jump = Math.max(jump, Math.abs(x - side[i - 1]!));
      low += (x - low) * a;
      mid += (x - mid) * c;
      bands[0] += low * low;
      bands[1] += (mid - low) ** 2;
      bands[2] += (x - mid) ** 2;
      const s = Math.floor(i / second);
      powers[s] = (powers[s] ?? 0) + (x * x) / (2 * second);
    }
  }
  const sum = bands[0] + bands[1] + bands[2] || 1;
  const full = powers.slice(0, Math.max(1, Math.floor(b.length / second)));
  return {
    peak, jump, lufs: integrated(sides[0]!, sides[1]!, second), rms: db(powers.reduce((s, v) => s + v, 0) / (b.length / second)), low: db(Math.min(...full)), high: db(Math.max(...full)),
    bands: bands.map((v) => v / sum) as [number, number, number],
  };
}
