// What a piece of the score is. A scene has parts, each standing for something in the
// world, and is written a section at a time, so that it can go wherever the game goes.
import type { Hit, Voice } from './write';

/** What in the world a part stands for. The listener learns to hear it. */
export type Cause =
  /** Always there. */
  | 'ground'
  /** One for each machine kit in use. */
  | 'kit'
  /** One for each order that was compulsory and is now given freely. */
  | 'order'
  /** One for each shift given back. */
  | 'shift'
  /** Joins for a win of working people only. */
  | 'win'
  /** Drums that announce a part about to enter, in place of the pulse. */
  | 'fill';

export interface Part {
  id: string;
  cause: Cause;
  /** What to listen for, for the owner's page. */
  heard: string;
}

/**
 * How things stand. `hard`: people go without, and the call stops before its reach. `open`: forced
 * work has ended or hours were returned, and the missing note is there to be used. `win`: the
 * moment that happens, and the fourth reach.
 */
export type Mood = 'plain' | 'open' | 'hard' | 'win';

export interface Section {
  bars: number;
  hits: readonly Hit[];
  /** Seconds at a beat from its start. */
  time(beat: number): number;
}

export const SEAT_KEYS = ['plain', 'harbour', 'works', 'junction'] as const;
export type SeatKey = (typeof SEAT_KEYS)[number];

export interface Scene {
  id: string;
  /** Sets the scene against the others, in dB. */
  gain: number;
  /** How much of the hall there is. */
  wet: number;
  /** Nothing beats time in it, so it may be left on any beat and not only on the first. */
  free: boolean;
  /** Parts in the order they enter. */
  parts: readonly Part[];
  voices: Readonly<Record<string, Voice>>;
  /** Sections before the written notes come round again. */
  form: number;
  /** Writes a section. The same call gives the same music on every machine. */
  write(n: number, mood: Mood): Section;
}
