// What a palette is. The engine knows cycles, voices and the state of the world; a
// palette holds the notes. A new scenario brings a new palette and no new code.
import type { InstrumentId } from './instruments';
import type { Phrase } from './notation';

/** What in the world a voice stands for. The listener learns to hear it. */
export type Cause =
  /** Always there. */
  | 'ground'
  /** One for each machine kit in use. */
  | 'kit'
  /** One for each order that was compulsory and is now given freely. */
  | 'order'
  /** One for each shift given back. */
  | 'shift';

/** How a voice is played. */
export type Part =
  /** Phrases from a book. The form says which one each cycle plays, null being silence; `open` is used once the world is half awake. */
  | { kind: 'phrases'; book: readonly Phrase[]; form: readonly (number | null)[]; open?: readonly (number | null)[] }
  /** Drums, one line a cycle. */
  | { kind: 'strokes'; form: readonly string[]; open?: readonly string[] }
  /** Notes of the chord of the moment, held. `cycles` says in which it sounds. */
  | { kind: 'chord'; take: readonly number[]; cycles: readonly boolean[] }
  /** Another voice's phrase, later and an octave or more away, the way two people sing one tune. */
  | { kind: 'double'; of: string; lag: number };

export interface VoiceDef {
  id: string;
  cause: Cause;
  /** What to listen for, for the owner's page. */
  heard: string;
  instrument: InstrumentId;
  /** Loudness, 1 being the lead. */
  level: number;
  /** -1 left to 1 right. */
  pan: number;
  /** Semitones added to what is written. */
  shift: number;
  part: Part;
}

/** Notes that sound together for some units. */
export interface Chord {
  units: number;
  steps: readonly number[];
}

/** One piece of music: a cycle that comes round, and the voices in the order they enter. */
export interface Movement {
  /** Units in a cycle, two to a beat. */
  units: number;
  /** Beats of each part of the cycle; the first beat of a part is marked. */
  parts: readonly number[];
  /** Which part is the empty one, played without the low drum, or null. */
  empty: number | null;
  /** Seconds a beat: with one voice, and with all. */
  beat: readonly [number, number];
  /** Steps in use, 0 to 11. The tests hold the voices to it. */
  scale: readonly number[];
  /** Chords, cycle by cycle, and round again. */
  chords: readonly (readonly Chord[])[];
  /** Voices in the order they enter. */
  voices: readonly VoiceDef[];
}

export interface Palette {
  key: string;
  /** Where the notes come from, for the owner's page. */
  source: string;
  /** The home note, as a MIDI number. */
  home: number;
  /** Plan years, by day and night. */
  work: Movement;
  /** The Congress in session. */
  congress: Movement;
}
