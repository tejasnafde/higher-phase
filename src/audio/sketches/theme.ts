// The tune of the whole game, and the chords under it. Written for Higher Phase.
//
// It has one idea. A call climbs two notes and then reaches: first up to A, then to C,
// then to D. Each reach is higher than the last. The notes are the five of D E G A C,
// so home has a fifth but no third: it is neither major nor minor. One note is missing,
// F sharp. It is heard only when people have been given something back, as the fourth
// and highest reach, and then the tune ends on it.
import { midiOf } from './write';

/** Eight bars. The reaches are in bars 1, 3 and 5. */
export const THEME = [
  'D4:1.5 E4:.5 A4:2', 'G4:1 A4:.5 G4:.5 E4:2', 'D4:1.5 E4:.5 C5:2', 'A4:3 -:1',
  'D4:1.5 E4:.5 D5:2', 'C5:1 D5:.5 C5:.5 A4:2', 'G4:1.5 A4:.5 E4:1 C4:1', 'D4:3 -:1',
] as const;
/** The fourth reach: the missing note, and home for the first time with a third. */
export const OPENED = ['D4:1.5 E4:.5 F#5:2', 'E5:1 F#5:.5 E5:.5 D5:2', 'B4:1.5 A4:.5 G4:1 E4:1', 'F#4:3 -:1'] as const;
/** Afterwards: the missing note is now the next one up, close at hand. */
export const TAIL = ['F#5:1.5 E5:.5 D5:2', 'A4:1.5 B4:.5 A4:2', 'D4:1.5 E4:.5 F#4:2', 'F#4:4'] as const;
/** Planning: the call as a question, asked three times, with room to think. */
export const ASK = ['D4:1.5 E4:.5 A4:2', '-:2 G4:1 E4:1', 'D4:1.5 E4:.5 G4:2', '-:2 A4:1 G4:1', 'D4:1.5 E4:.5 C5:2', 'A4:3 -:1'] as const;
/** A second tune that moves while the first one holds. */
export const COUNTER = [
  'A3:2 D4:1 E4:1', 'G3:2 C4:1 D4:1', 'E4:2 D4:1 C4:1', 'A3:1 D4:1 E4:1 G4:1',
  'G4:2 D4:1 G3:1', 'E4:2 G4:1 E4:1', 'E4:1.5 D4:.5 C4:1 A3:1', 'A3:4',
] as const;
export const COUNTER_OPENED = ['A3:2 D4:1 A4:1', 'G4:2 B3:1 D4:1', 'D4:2 E4:1 C4:1', 'A3:1 D4:3'] as const;

export const tune = (bars: readonly string[], from = 0, to = bars.length): string => bars.slice(from, to).join(' | ');

export interface Chord {
  bass: string;
  /** Three inner voices, low to high. */
  pad: readonly [string, string, string];
  /** Three notes that turn over in the middle. */
  turn: readonly [string, string, string];
}

/** The first five have no F sharp and no B. The last three are kept for when it opens. */
const CHORDS = {
  D: { bass: 'D2', pad: ['D3', 'A3', 'D4'], turn: ['D4', 'A4', 'G4'] },
  C: { bass: 'C2', pad: ['E3', 'G3', 'C4'], turn: ['C4', 'G4', 'E4'] },
  Am: { bass: 'A1', pad: ['E3', 'G3', 'C4'], turn: ['E4', 'C5', 'A4'] },
  D7: { bass: 'D2', pad: ['D3', 'A3', 'C4'], turn: ['D4', 'A4', 'C5'] },
  G: { bass: 'G1', pad: ['D3', 'G3', 'A3'], turn: ['D4', 'G4', 'A4'] },
  DM: { bass: 'D2', pad: ['D3', 'A3', 'F#4'], turn: ['D4', 'A4', 'F#4'] },
  Em: { bass: 'E2', pad: ['D3', 'G3', 'B3'], turn: ['E4', 'B4', 'G4'] },
  GM: { bass: 'G1', pad: ['D3', 'G3', 'B3'], turn: ['D4', 'B4', 'G4'] },
} as const satisfies Record<string, Chord>;
export type ChordName = keyof typeof CHORDS;

/** Chords bar by bar; a slash splits a bar in two. */
export const UNDER_THEME = ['D', 'C', 'Am', 'D7', 'G', 'Am', 'C/Am', 'D'] as const;
/** The missing note is heard in the tune and the chord together, on the third beat. */
export const UNDER_OPENED = ['D/DM', 'Em', 'GM/C', 'DM'] as const;
export const UNDER_TAIL = ['DM', 'GM', 'C/DM', 'DM'] as const;
export const UNDER_ASK = ['D', 'C', 'C', 'D7', 'Am', 'D7'] as const;
/** The first eight bars of a round, before the tune. */
export const UNDER_START = ['D', 'D', 'C', 'D', 'D', 'G', 'C', 'D7'] as const;

export interface Stretch {
  /** Beats from the start of the list. */
  at: number;
  beats: number;
  chord: Chord;
}

export function stretches(bars: readonly string[]): Stretch[] {
  return bars.flatMap((bar, n) => {
    const names = bar.split('/') as ChordName[];
    return names.map((name, i) => ({ at: n * 4 + (i * 4) / names.length, beats: 4 / names.length, chord: CHORDS[name] }));
  });
}

/** Writes a figure over chords: for each stretch of chord, the words it gives, joined into bars. */
export const over = (bars: readonly string[], figure: (chord: Chord, beats: number, bar: number) => string): string =>
  stretches(bars).map((s) => `${figure(s.chord, s.beats, Math.floor(s.at / 4))}${(s.at + s.beats) % 4 === 0 ? ' |' : ''}`).join(' ');

/** Held inner voices. */
export const pads = (bars: readonly string[], take: readonly (0 | 1 | 2)[] = [0, 1, 2]): string =>
  over(bars, (c, beats) => `${take.map((i) => c.pad[i]).join('+')}:${beats}`);
/** Held bass. */
export const basses = (bars: readonly string[]): string => over(bars, (c, beats) => `${c.bass}:${beats}`);

/** The tune in bare fourths and fifths, each note with one under it from the same five. */
const UNDER: Readonly<Record<string, number>> = { D: -5, E: -7, G: -5, A: -5, C: -5 };
const NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
const nameOf = (midi: number): string => `${NAMES[midi % 12]}${Math.floor(midi / 12) - 1}`;
/** Writes the second part under a tune. */
export const under = (text: string): string =>
  text.split(/\s+/).map((w) => {
    if (w === '|' || w.startsWith('-')) return w;
    const [name = '', len] = w.split(':');
    return `${nameOf(midiOf(name) + (UNDER[name.slice(0, -1)] ?? -12))}:${len}`;
  }).join(' ');
