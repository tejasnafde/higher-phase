// The desk: every sound goes through here, no more than so many at once, into one
// output that cannot clip. Works live and offline alike.

/** Sounds at once, at most. */
export const MAX_VOICES = 64;

interface Voice {
  id: number;
  weight: number;
  start: number;
  end: number;
  source: AudioBufferSourceNode;
  gain: GainNode;
}

export interface PlayOptions {
  /** Context time. */
  at: number;
  gain: number;
  pan: number;
  to: AudioNode;
  /** What it is worth when there are too many: the least goes first. */
  weight: number;
  /** Playback speed; a slide starts from another and arrives in a moment. */
  rate?: number;
  slideFrom?: number;
  /** Highest frequency let through, in Hz. */
  bright?: number;
  /** For held notes: how long, and how fast they open and close. A loop begins at a share of itself. */
  held?: { seconds: number; attack: number; release: number; loopFrom: number | null };
}

export class Mixer {
  /** Where the score plays, and where it is sent to the hall. */
  readonly score: GainNode;
  readonly scoreHall: GainNode;
  /** Effects in the player's hands, almost dry. */
  readonly near: GainNode;
  /** Effects out in the world, with the hall around them. */
  readonly far: GainNode;
  private readonly master: GainNode;
  private readonly effects: GainNode;
  /** The score steps back here, and its hall with it. */
  private readonly ducks: readonly [GainNode, GainNode];
  private voices: Voice[] = [];
  private nextId = 0;

  constructor(private readonly ctx: BaseAudioContext, room: AudioBuffer, out: AudioNode = ctx.destination) {
    const gain = (v: number, to: AudioNode): GainNode => {
      const g = ctx.createGain();
      g.gain.value = v;
      g.connect(to);
      return g;
    };
    const ceiling = ctx.createWaveShaper();
    ceiling.curve = ceilingCurve();
    ceiling.connect(out);
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -5;
    limiter.knee.value = 3;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.002;
    limiter.release.value = 0.18;
    limiter.connect(ceiling);
    this.master = gain(1, limiter);

    const hall = ctx.createConvolver();
    // The room has unit energy already.
    hall.normalize = false;
    hall.buffer = room;
    hall.connect(this.master);

    this.ducks = [gain(1, this.master), gain(1, hall)];
    this.score = gain(1, this.ducks[0]);
    this.scoreHall = gain(1, this.ducks[1]);
    this.effects = gain(1, this.master);
    const effectsHall = gain(0.4, hall);
    this.near = gain(1, this.effects);
    this.far = gain(1, this.effects);
    this.effects.connect(gain(0.12, effectsHall));
    this.far.connect(effectsHall);
  }

  /** Volumes from 0 to 1. Squared, since hearing is nearer to a power than to a line. */
  setVolumes(v: { master: number; score: number; effects: number }): void {
    const now = this.ctx.currentTime;
    this.master.gain.setTargetAtTime(v.master ** 2, now, 0.03);
    for (const g of [this.score, this.scoreHall]) g.gain.setTargetAtTime(v.score ** 2, now, 0.03);
    for (const g of [this.near, this.far]) g.gain.setTargetAtTime(v.effects ** 2, now, 0.03);
  }

  /** How many sound at this moment. */
  active(now = this.ctx.currentTime): number {
    return this.voices.filter((v) => v.start <= now && v.end > now).length;
  }

  /** The score steps back, and comes back by itself. */
  hush(depth: number, seconds: number): void {
    const now = this.ctx.currentTime;
    for (const { gain } of this.ducks) {
      gain.cancelScheduledValues(now);
      gain.setTargetAtTime(1 - depth, now, 0.4);
      gain.setTargetAtTime(1, now + seconds, 1.6);
    }
  }

  /** Plays a buffer. Returns false when everything else sounding matters more. */
  play(buffer: AudioBuffer, o: PlayOptions): boolean {
    const at = Math.max(o.at, this.ctx.currentTime);
    const rate = o.rate ?? 1;
    const end = o.held ? at + o.held.seconds + o.held.release * 2 : at + buffer.duration / rate;
    this.voices = this.voices.filter((v) => v.end > this.ctx.currentTime);
    const together = this.voices.filter((v) => v.start < end && v.end > at);
    if (together.length >= MAX_VOICES) {
      // What is nearly over counts for less.
      const worth = (v: Voice): number => v.weight * Math.min(1, 0.2 + Math.max(0, v.end - at));
      const least = together.reduce((a, b) => (worth(b) < worth(a) ? b : a));
      if (worth(least) >= o.weight) return false;
      this.cut(least, at);
    }

    const source = this.ctx.createBufferSource();
    source.buffer = buffer;
    source.playbackRate.setValueAtTime(o.slideFrom ?? rate, at);
    if (o.slideFrom !== undefined) {
      // A finger slides: it waits, moves, and is there.
      const slide = Math.min(0.26, o.held ? o.held.seconds * 0.35 : 0.2);
      source.playbackRate.setValueAtTime(o.slideFrom, at + slide * 0.35);
      source.playbackRate.exponentialRampToValueAtTime(rate, at + slide);
    }
    const gain = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = Math.min(1, Math.max(-1, o.pan));
    if (o.bright) {
      const tone = this.ctx.createBiquadFilter();
      tone.type = 'lowpass';
      tone.frequency.value = Math.min(18000, o.bright);
      tone.Q.value = 0.3;
      source.connect(tone).connect(gain);
    } else source.connect(gain);
    gain.connect(pan).connect(o.to);
    if (o.held) {
      const { seconds, attack, release, loopFrom } = o.held;
      const open = Math.min(attack, seconds * 0.5);
      source.loop = loopFrom !== null;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(o.gain * 0.88, at + open);
      // It grows a little and then lets go, as breath and bow do.
      if (seconds > open * 2) gain.gain.linearRampToValueAtTime(o.gain * 1.06, at + open + (seconds - open) * 0.4);
      gain.gain.linearRampToValueAtTime(o.gain * 0.8, at + seconds);
      gain.gain.setTargetAtTime(0, at + seconds, release / 3);
      source.start(at, (loopFrom ?? 0) * buffer.duration);
      source.stop(end);
    } else {
      gain.gain.setValueAtTime(o.gain, at);
      source.start(at);
    }
    const voice: Voice = { id: this.nextId++, weight: o.weight, start: at, end, source, gain };
    this.voices.push(voice);
    source.onended = () => {
      pan.disconnect();
      this.voices = this.voices.filter((v) => v !== voice);
    };
    return true;
  }

  /** Ends one early, without a click. */
  private cut(v: Voice, at: number): void {
    this.voices = this.voices.filter((o) => o !== v);
    v.gain.gain.cancelScheduledValues(at);
    v.gain.gain.setTargetAtTime(0, at, 0.012);
    v.source.stop(at + 0.08);
  }
}

/** Straight up to 0.7, then bending towards 0.96: nothing gets past it, whatever the limiter lets by. */
export function ceilingCurve(): Float32Array<ArrayBuffer> {
  const n = 4097;
  const curve = new Float32Array(n);
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    const a = Math.abs(x);
    curve[i] = Math.sign(x) * (a < 0.7 ? a : 0.7 + 0.26 * Math.tanh((a - 0.7) / 0.26));
  }
  return curve;
}
