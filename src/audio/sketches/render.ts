// Plays a sketch into memory, faster than real time. The browser does the mixing in its
// own audio thread; the models and the last levelling are done in the worker.
import { hall, type Sound } from '../dsp';
import { choose, keyOf, SAMPLES, type Choice, type ModelId, type Need } from './sources';
import type { Hit, Piece } from './write';
import type { Order } from './worker';
import SketchWorker from './worker?worker&inline';

export const RATE = 44100;
/** Loudness every sketch is set to, in LUFS. */
export const TARGET = -17;
/** Every sound is brought to this loudness before the score's own levels apply. */
const REFERENCE = -23;

const files = import.meta.glob<string>('./samples/*.ogg', { query: '?url', import: 'default' });

interface Ready {
  buffer: AudioBuffer;
  /** Brings it to the reference. */
  gain: number;
}

export interface Take {
  buffer: AudioBuffer;
  /** Milliseconds: models worked out, recordings fetched and decoded, mixing, levelling. */
  took: { models: number; samples: number; mix: number; level: number };
  /** Bytes of recordings used, and bytes of sound held in memory meanwhile. */
  bytes: { files: number; memory: number };
  /** Most the last stage turned a peak down, in dB. */
  turned: number;
}

const loudOf = new Map(Object.values(SAMPLES).flat().map((s) => [s.file, s.loud]));

class Shop {
  /** Two at a time: the page and the sound card keep cores of their own. */
  private readonly workers = [new SketchWorker(), new SketchWorker()];
  private next = 0;
  private readonly waiting = new Map<number, { done: (m: never) => void; failed: (e: Error) => void }>();

  constructor() {
    for (const worker of this.workers) {
      worker.onmessage = ({ data }: MessageEvent<{ id: number }>) => {
        this.waiting.get(data.id)?.done(data as never);
        this.waiting.delete(data.id);
      };
      worker.onerror = (e) => {
        for (const w of this.waiting.values()) w.failed(new Error(e.message));
        this.waiting.clear();
      };
    }
  }

  private send<T>(order: Omit<Order, 'id'>, move: Transferable[] = []): Promise<T> {
    return new Promise<T>((done, failed) => {
      const id = this.next++;
      this.waiting.set(id, { done, failed });
      this.workers[id % this.workers.length]!.postMessage({ ...order, id }, move);
    });
  }

  model(model: ModelId, midi: number): Promise<{ sound: Sound; loud: number }> {
    return this.send({ model, midi } as Omit<Order, 'id'>);
  }

  level(left: Float32Array<ArrayBuffer>, right: Float32Array<ArrayBuffer>, target: number): Promise<{ left: Float32Array<ArrayBuffer>; right: Float32Array<ArrayBuffer>; turned: number }> {
    return this.send({ left, right, rate: RATE, target } as Omit<Order, 'id'>, [left.buffer, right.buffer]);
  }

  close(): void {
    for (const worker of this.workers) worker.terminate();
  }
}

/** Every note of a piece with the sound it will use. */
export function cast(piece: Piece): { hit: Hit; choice: Choice }[] {
  const turns = new Map<string, number>();
  return piece.hits.map((hit) => {
    const turn = turns.get(hit.voice) ?? 0;
    turns.set(hit.voice, turn + 1);
    return { hit, choice: choose(piece.voices[hit.voice]!.source, hit.midi, turn) };
  });
}

/** `only` leaves out every other voice, for measuring the balance; the piece is then not levelled. */
export async function render(piece: Piece, progress: (share: number) => void = () => {}, only?: readonly string[]): Promise<Take> {
  const ctx = new OfflineAudioContext(2, Math.ceil(piece.seconds * RATE), RATE);
  const shop = new Shop();
  try {
    const notes = cast(piece).filter((n) => !only || only.includes(n.hit.voice));
    const needs = new Map<string, Need>(notes.map((n) => [keyOf(n.choice.need), n.choice.need]));
    const ready = new Map<string, Ready>();
    const took = { models: 0, samples: 0, mix: 0, level: 0 };
    const bytes = { files: 0, memory: 0 };
    const db = (v: number): number => 10 ** (v / 20);
    const put = (key: string, r: Ready): void => {
      ready.set(key, r);
      bytes.memory += r.buffer.length * 8;
      progress((ready.size / needs.size) * 0.8);
    };
    const all = [...needs];
    let t = performance.now();
    await Promise.all(all.map(async ([key, need]) => {
      if (!('file' in need)) return;
      const url = await files[`./samples/${need.file}`]!();
      const data = await (await fetch(url)).arrayBuffer();
      bytes.files += data.byteLength;
      put(key, { buffer: await ctx.decodeAudioData(data), gain: db(REFERENCE - loudOf.get(need.file)!) });
    }));
    took.samples = performance.now() - t;
    t = performance.now();
    await Promise.all(all.map(async ([key, need]) => {
      if ('file' in need) return;
      const { sound, loud } = await shop.model(need.model, need.midi);
      const buffer = ctx.createBuffer(2, sound.left.length, sound.rate);
      buffer.getChannelData(0).set(sound.left);
      buffer.getChannelData(1).set(sound.right);
      put(key, { buffer, gain: db(REFERENCE - loud) });
    }));
    took.models = performance.now() - t;

    const start = performance.now();
    const room = hall(RATE, piece.hall[0]);
    const walls = ctx.createBuffer(2, room.left.length, RATE);
    walls.getChannelData(0).set(room.left);
    walls.getChannelData(1).set(room.right);
    const echo = new ConvolverNode(ctx, { buffer: walls, disableNormalization: true });
    echo.connect(new GainNode(ctx, { gain: piece.hall[1] })).connect(ctx.destination);
    const desks = new Map(Object.entries(piece.voices).map(([id, v]) => {
      const pan = new StereoPannerNode(ctx, { pan: v.pan });
      pan.connect(ctx.destination);
      pan.connect(new GainNode(ctx, { gain: v.wet ?? 1 })).connect(echo);
      return [id, pan] as const;
    }));
    for (const { hit, choice } of notes) {
      const voice = piece.voices[hit.voice]!;
      const { buffer, gain } = ready.get(keyOf(choice.need))!;
      const speed = (midi: number): number => (choice.base === null ? 1 : 2 ** ((midi - choice.base) / 12));
      const loud = gain * db(voice.level + hit.db);
      const source = new AudioBufferSourceNode(ctx, { buffer, playbackRate: speed(hit.midi) });
      const fader = new GainNode(ctx, { gain: loud });
      if (voice.bright) {
        const tone = new BiquadFilterNode(ctx, { type: 'lowpass', frequency: voice.bright * 2 ** ((voice.level + hit.db) / 9), Q: 0.3 });
        source.connect(tone).connect(fader);
      } else source.connect(fader);
      fader.connect(desks.get(hit.voice)!);
      if (!choice.held) {
        source.start(hit.at);
        continue;
      }
      if (hit.from !== null) {
        const slide = Math.min(0.26, hit.len * 0.35);
        source.playbackRate.setValueAtTime(speed(hit.from), hit.at);
        source.playbackRate.setValueAtTime(speed(hit.from), hit.at + slide * 0.35);
        source.playbackRate.exponentialRampToValueAtTime(speed(hit.midi), hit.at + slide);
      }
      const release = voice.release ?? 0.25;
      const open = Math.min(voice.attack ?? 0.06, hit.len * 0.5);
      const end = hit.at + hit.len;
      const g = fader.gain;
      g.setValueAtTime(0, hit.at);
      g.linearRampToValueAtTime(loud * 0.88, hit.at + open);
      // A held note grows a little and then lets go, as breath and bow do.
      if (hit.len > open * 2) g.linearRampToValueAtTime(loud * 1.06, hit.at + open + (hit.len - open) * 0.4);
      g.linearRampToValueAtTime(loud * 0.8, end);
      g.setTargetAtTime(0, end, release / 3);
      source.loop = choice.seconds === null;
      source.start(hit.at, source.loop ? (hit.at * 0.37) % (buffer.duration * 0.9) : 0);
      source.stop(end + release * 2);
    }
    const mixed = await ctx.startRendering();
    took.mix = performance.now() - start;
    progress(0.95);
    if (only) return { buffer: mixed, took, bytes, turned: 0 };
    t = performance.now();
    // Copies go to the worker: the buffer itself may not be handed over.
    const done = await shop.level(mixed.getChannelData(0).slice(), mixed.getChannelData(1).slice(), TARGET);
    mixed.copyToChannel(done.left, 0);
    mixed.copyToChannel(done.right, 1);
    took.level = performance.now() - t;
    progress(1);
    return { buffer: mixed, took, bytes, turned: done.turned };
  } finally {
    shop.close();
  }
}
