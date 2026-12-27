// The desk: every sound goes through here, no more than so many at once, into one
// output that cannot clip. Works live and offline alike.

/** Sounds at once, at most. */
export const MAX_VOICES = 44;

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
  /** For held notes: how long, and how fast they open and close. */
  held?: { seconds: number; attack: number; release: number; offset: number };
}

export class Mixer {
  /** Where the score plays. */
  readonly score: GainNode;
  /** Effects in the player's hands, almost dry. */
  readonly near: GainNode;
  /** Effects out in the world, with the hall around them. */
  readonly far: GainNode;
  private readonly master: GainNode;
  private readonly effects: GainNode;
  private readonly duck: GainNode;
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

    this.duck = gain(1, this.master);
    this.duck.connect(gain(0.32, hall));
    this.score = gain(1, this.duck);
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
    this.score.gain.setTargetAtTime(v.score ** 2, now, 0.03);
    for (const g of [this.near, this.far]) g.gain.setTargetAtTime(v.effects ** 2, now, 0.03);
  }

  /** How many sound at this moment. */
  active(now = this.ctx.currentTime): number {
    return this.voices.filter((v) => v.start <= now && v.end > now).length;
  }

  /** The score steps back, and comes back by itself. */
  hush(depth: number, seconds: number): void {
    const now = this.ctx.currentTime;
    this.duck.gain.cancelScheduledValues(now);
    this.duck.gain.setTargetAtTime(1 - depth, now, 0.4);
    this.duck.gain.setTargetAtTime(1, now + seconds, 1.6);
  }

  /** Plays a buffer. Returns false when everything else sounding matters more. */
  play(buffer: AudioBuffer, o: PlayOptions): boolean {
    const at = Math.max(o.at, this.ctx.currentTime);
    const rate = o.rate ?? 1;
    const end = o.held ? at + o.held.seconds + o.held.release * 1.6 : at + buffer.duration / rate;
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
      const slide = Math.min(0.24, o.held ? o.held.seconds * 0.4 : 0.2);
      source.playbackRate.setValueAtTime(o.slideFrom, at + slide * 0.35);
      source.playbackRate.exponentialRampToValueAtTime(rate, at + slide);
    }
    const gain = this.ctx.createGain();
    const pan = this.ctx.createStereoPanner();
    pan.pan.value = Math.min(1, Math.max(-1, o.pan));
    source.connect(gain).connect(pan).connect(o.to);
    if (o.held) {
      const { seconds, attack, release, offset } = o.held;
      const open = Math.min(attack, seconds * 0.6);
      source.loop = true;
      gain.gain.setValueAtTime(0, at);
      gain.gain.linearRampToValueAtTime(o.gain, at + open);
      gain.gain.linearRampToValueAtTime(o.gain * 0.86, at + seconds);
      gain.gain.setTargetAtTime(0, at + seconds, release / 4);
      source.start(at, offset * buffer.duration);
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
