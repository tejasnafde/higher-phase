// How the sketches are written down. Notes have their usual names and a length in beats:
//   "D4:1.5 E4:.5 A4:2 | G4 A4:.5 G4:.5 E4:2"
//   G4>A4:2   slides up into A4       D3+A3:4   together       -:2   silence
// A bar line must fall where a bar ends, or reading throws.
import { seeded, seedOf } from '../dsp';
import type { SourceId } from './sources';

export const BEATS = 4;

export interface Tone {
  at: number;
  len: number;
  midi: readonly number[];
  from: number | null;
}

const STEPS: Readonly<Record<string, number>> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };

export function midiOf(name: string): number {
  const m = /^([A-G])(#?)(\d)$/.exec(name);
  if (!m) throw new Error(`not a note: ${name}`);
  return STEPS[m[1]!]! + (m[2] ? 1 : 0) + 12 * (Number(m[3]) + 1);
}

export function read(text: string): Tone[] {
  const tones: Tone[] = [];
  let at = 0;
  for (const word of text.trim().split(/\s+/)) {
    if (word === '|') {
      if (Math.abs(at / BEATS - Math.round(at / BEATS)) > 1e-9) throw new Error(`bar line at beat ${at}: ${text}`);
      continue;
    }
    const [name = '', length = '1'] = word.split(':');
    const len = Number(length);
    if (!(len > 0)) throw new Error(`no length: ${word}`);
    if (name !== '-') {
      const [a = '', b] = name.split('>');
      tones.push({ at, len, midi: (b ?? a).split('+').map(midiOf), from: b === undefined ? null : midiOf(a) });
    }
    at += len;
  }
  return tones;
}

/** One sound of a finished piece. */
export interface Hit {
  voice: string;
  /** Seconds from the start, and seconds held. */
  at: number;
  len: number;
  midi: number;
  from: number | null;
  /** Loudness against the lead line, in dB. */
  db: number;
}

export interface Voice {
  source: SourceId;
  /** Loudness of the whole voice, in dB; the lead line stands near 0. */
  level: number;
  /** -1 left to 1 right. */
  pan: number;
  /** How much of the hall it has, 1 being normal. */
  wet?: number;
  /** Seconds to open and to close, for held sounds. */
  attack?: number;
  release?: number;
  /** Highest frequency let through at 0 dB. Softer notes are darker, louder ones brighter. */
  bright?: number;
  /** What to listen for. */
  heard: string;
}

interface PlayOptions {
  /** dB on top of the voice's own level. */
  db?: number;
  /** Semitones up or down. */
  up?: number;
  /** Beats late. */
  lag?: number;
  /** Share of its written length a note is held. */
  legato?: number;
  /** dB at the first beat and at the last, in a straight line between. */
  swell?: readonly [number, number];
}

/** A piece being written: voices are laid on it bar by bar. */
export class Score {
  readonly hits: Hit[] = [];
  private readonly clock: number[] = [0];
  private readonly turns = new Map<string, () => number>();

  /** The tempo is given at some bars and moves in a straight line between them. Two entries at one bar make a jump. */
  constructor(private readonly voices: Readonly<Record<string, Voice>>, readonly bars: number, private readonly tempo: readonly (readonly [number, number])[]) {
    for (let n = 0; n < (bars + 1) * BEATS * 8; n++) this.clock.push(this.clock[n]! + 60 / 8 / this.bpm((n + 0.5) / 8 / BEATS));
  }

  private bpm(bar: number): number {
    let last = this.tempo[0]!;
    for (const point of this.tempo) {
      if (point[0] > bar) return last[0] >= bar ? last[1] : last[1] + ((point[1] - last[1]) * (bar - last[0])) / (point[0] - last[0]);
      last = point;
    }
    return last[1];
  }

  /** Seconds at a beat. */
  time(beat: number): number {
    const x = Math.max(0, Math.min(beat * 8, this.clock.length - 1.001));
    const i = Math.floor(x);
    return this.clock[i]! + (this.clock[i + 1]! - this.clock[i]!) * (x - i);
  }

  private put(voice: string, beat: number, beats: number, midi: number, from: number | null, db: number, loose: number): void {
    if (!this.voices[voice]) throw new Error(`no such voice: ${voice}`);
    let rng = this.turns.get(voice);
    if (!rng) this.turns.set(voice, (rng = seeded(seedOf(voice, 7))));
    const at = Math.max(0, this.time(beat) + (rng() + rng() - 1) * loose);
    this.hits.push({ voice, at, len: this.time(beat + beats) - this.time(beat), midi, from, db: db + (rng() - 0.5) * 1.6 });
  }

  /** Lays a written line, beginning at a bar. */
  play(voice: string, bar: number, text: string, o: PlayOptions = {}): this {
    const tones = read(text);
    const end = Math.max(1, ...tones.map((t) => t.at));
    const middle = tones.reduce((s, t) => s + t.midi[0]!, 0) / Math.max(1, tones.length);
    const [a, b] = o.swell ?? [0, 0];
    for (const t of tones) {
      const place = t.at % BEATS === 0 ? 0.6 : t.at % 1 === 0 ? 0 : -0.8;
      for (const [n, midi] of t.midi.entries()) {
        // A line leans a little into its high notes. People in a chord share its loudness.
        const db = (o.db ?? 0) + a + ((b - a) * t.at) / end + place + (midi - middle) * (t.midi.length > 1 ? 0 : 0.12) - 10 * Math.log10(t.midi.length);
        this.put(voice, bar * BEATS + t.at + (o.lag ?? 0), t.len * (o.legato ?? 1), midi + (o.up ?? 0), t.from === null ? null : t.from + (o.up ?? 0), db, n ? 0.022 : 0.012);
      }
    }
    return this;
  }

  /** Strikes: one letter a step. X loud, x plain, o soft, a dot for none. */
  strike(voice: string, bar: number, pattern: string, o: { times?: number; step?: number; midi?: number; db?: number; swell?: readonly [number, number] } = {}): this {
    const { times = 1, step = 0.5, midi = 60, db = 0 } = o;
    const [a, b] = o.swell ?? [0, 0];
    const line = pattern.repeat(times);
    const loud: Readonly<Record<string, number>> = { X: 2, x: -1, o: -7 };
    for (let i = 0; i < line.length; i++) {
      const l = loud[line[i]!];
      if (l !== undefined) this.put(voice, bar * BEATS + i * step, step, midi, null, db + l + ((b - a) * i) / line.length + a, 0.005);
      else if (line[i] !== '.') throw new Error(`not a stroke: ${pattern}`);
    }
    return this;
  }
}

/** When the last note has ended. */
export const endOf = (hits: readonly Hit[]): number => hits.reduce((t, h) => Math.max(t, h.at + h.len), 0);

/** A finished sketch. */
export interface Piece {
  id: string;
  direction: 'A' | 'B' | 'C';
  part: 'theme' | 'round';
  title: string;
  /** One sentence for the owner. */
  about: string;
  /** Seconds of hall after a clap, and how much of it there is. */
  hall: readonly [seconds: number, level: number];
  voices: Readonly<Record<string, Voice>>;
  hits: readonly Hit[];
  /** Seconds, the ring at the end included. */
  seconds: number;
  /** When the withheld note first sounds, or null. */
  opens: number | null;
}
