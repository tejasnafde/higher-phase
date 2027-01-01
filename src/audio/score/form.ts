// The form of a round, the same for every delegation: sixteen sections of four bars. The
// tune is heard whole twice, once broad, and is otherwise only hinted at. At the speeds used
// it takes longer than the two minutes of a round to come round again.
import { COUNTER, OPENED, stretches, TAIL, THEME, tune, UNDER_OPENED, UNDER_TAIL, UNDER_THEME } from './theme';
import { BEATS, midiOf, tihai, type Score } from './write';

export interface Passage {
  /** Four bars of chords. */
  chords: readonly string[];
  /** The tune or a piece of it. */
  lead: string | null;
  /** What fills the gaps. */
  answer: string | null;
  /** The second tune, which moves while the first one holds. */
  counter: string | null;
  /** How much the drums do: 0 only the first beats, 1 the figure, 2 the figure in full. */
  drive: 0 | 1 | 2;
  /** Whether those who double the tune are in it. */
  both: boolean;
}

const at = (chords: readonly string[], drive: 0 | 1 | 2, more: Partial<Passage> = {}): Passage => ({ chords, lead: null, answer: null, counter: null, both: false, ...more, drive });

export const FORM: readonly Passage[] = [
  at(['D', 'D', 'C', 'D'], 0),
  at(['D', 'G', 'C', 'D7'], 1, { lead: 'D4:1.5 E4:.5 G4:2 | -:4 | D4:1.5 E4:.5 A4:2 | -:4', answer: '-:4 | -:2 G4:1 A4:1 | -:4 | C5:1.5 A4:.5 G4:2' }),
  at(UNDER_THEME.slice(0, 4), 1, { lead: tune(THEME, 0, 4), answer: '-:4 | -:4 | -:4 | -:1 D5:.5 C5:.5 A4:1 G4:1' }),
  at(UNDER_THEME.slice(4), 2, { lead: tune(THEME, 4), both: true }),
  at(['Am', 'C', 'G', 'D'], 2, { answer: 'E4:2 G4:1 A4:1 | C5:1.5 A4:.5 G4:2 | -:4 | A4:1 G4:.5 E4:.5 D4:2' }),
  at(UNDER_THEME.slice(0, 4), 1, { counter: tune(COUNTER, 0, 4) }),
  at(UNDER_THEME.slice(4), 2, { counter: tune(COUNTER, 4) }),
  at(['G', 'G', 'Am', 'D7'], 1, { lead: '-:4 | -:4 | D4:1.5 E4:.5 C5:2 | A4:3 -:1' }),
  at(UNDER_THEME.slice(0, 4), 2, { lead: tune(THEME, 0, 4), counter: tune(COUNTER, 0, 4) }),
  at(UNDER_THEME.slice(4), 2, { lead: tune(THEME, 4), counter: tune(COUNTER, 4), both: true }),
  at(['G', 'Am', 'C', 'D'], 0, { answer: 'D5:4 | C5:4 | G4:4 | A4:3 -:1' }),
  at(['D', 'C', 'D', 'C'], 1, { lead: 'D4:1.5 E4:.5 A4:2 | -:4 | -:4 | -:4', answer: '-:4 | D5:1 C5:.5 A4:.5 G4:2 | -:4 | C5:1.5 A4:.5 G4:1 E4:1' }),
  // The tune at half speed.
  at(['D', 'D', 'C', 'Am'], 1, { lead: 'D4:3 E4:1 | A4:4 | G4:2 A4:1 G4:1 | E4:4', both: true }),
  at(['G', 'G', 'Am', 'D7'], 2, { lead: 'D4:3 E4:1 | D5:4 | C5:2 D5:1 C5:1 | A4:4', both: true }),
  at(['C', 'G', 'Am', 'D'], 2, { answer: 'G4:1 E4:1 D4:2 | -:4 | C5:1 A4:.5 G4:.5 E4:2 | D4:4', counter: '-:4 | G3:2 A3:1 D4:1 | -:4 | -:4' }),
  at(['C', 'C', 'D7', 'D7'], 1, { counter: '-:4 | G4:1.5 E4:.5 D4:1 C4:1 | D4:4 | -:4' }),
];

/** Where the tune would only breathe, it goes on to the missing note, once that has been won. */
const OPEN: Readonly<Record<number, Passage>> = {
  10: at(UNDER_OPENED, 2, { lead: tune(OPENED), both: true }),
  11: at(UNDER_TAIL, 1, { lead: tune(TAIL) }),
  15: at(['C', 'GM', 'DM', 'DM'], 1, { counter: '-:4 | G4:1.5 E4:.5 D4:1 B3:1 | D4:4 | -:4' }),
};

/** People go without: the call climbs its two notes and stops. Chords and calls go round at different lengths, so that trouble does not loop. */
const HARD_CHORDS = [['Am', 'Am', 'G', 'Am'], ['C', 'G', 'Am', 'Am'], ['Am', 'G', 'C', 'Am'], ['G', 'G', 'Am', 'C']] as const;
const HARD_CALLS = [
  'D4:1.5 E4:.5 -:2 | -:4 | -:4 | -:4', null, '-:4 | -:4 | D4:1.5 E4:.5 -:2 | -:4', null, '-:4 | D4:1.5 E4:.5 -:2 | -:4 | -:2 E4:1 C4:1', null, '-:4 | -:4 | -:4 | D4:1 E4:1 -:2',
] as const;
/** What the bass does meanwhile. */
export const HARD_BASS = [[[0, 0]], [[0, 0], [2, 0]], [[0, 0], [3, 0]], [[0, 0], [2, 7]], [[0, 0], [1.5, 0]]] as const;

const WIN: readonly Passage[] = [
  at(UNDER_OPENED, 2, { lead: tune(OPENED), both: true }),
  at(UNDER_TAIL, 2, { lead: tune(TAIL), both: true }),
];

export function passages(n: number, mood: 'plain' | 'open' | 'hard' | 'win'): readonly Passage[] {
  if (mood === 'win') return WIN;
  if (mood === 'hard') return [at(HARD_CHORDS[n % HARD_CHORDS.length]!, 0, { lead: HARD_CALLS[n % HARD_CALLS.length]! })];
  const i = n % FORM.length;
  return [(mood === 'open' ? OPEN[i] : undefined) ?? FORM[i]!];
}

/** A figure on the root of each chord: beats, and semitones over the root. */
export function rooted(
  s: Score, voice: string, bar: number, chords: readonly string[], figure: readonly (readonly [beat: number, up: number])[], o: { len?: number; up?: number; db?: number } = {},
): void {
  for (const x of stretches(chords)) {
    for (const [beat, up] of figure) {
      if (beat < x.beats) s.note(voice, bar * BEATS + x.at + beat, o.len ?? 1, midiOf(x.chord.bass) + up + (o.up ?? 0), { db: (o.db ?? 0) + (beat === 0 ? 0.6 : -2.4) });
    }
  }
}

/** A figure on the three turning notes of each chord: beats, which of them, and how long. */
export function turned(
  s: Score, voice: string, bar: number, chords: readonly string[], figure: readonly (readonly [beat: number, which: 0 | 1 | 2, len: number])[], o: { up?: number; db?: number } = {},
): void {
  for (const x of stretches(chords)) {
    for (const [beat, which, len] of figure) {
      if (beat < x.beats) s.note(voice, bar * BEATS + x.at + beat, Math.min(len, x.beats - beat), midiOf(x.chord.turn[which]) + (o.up ?? 0), { db: (o.db ?? 0) + (beat === 0 ? 0.6 : beat % 1 ? -1.5 : -0.5) });
    }
  }
}

/** The announcement: one figure three times in two bars, its last stroke on the bar where the new part enters. */
export function announce(strike: (beat: number, stroke: 'low' | 'high' | 'dry', db: number) => void): void {
  const { starts, length } = tihai(16);
  for (const start of starts) {
    for (let i = 0; i < length; i++) if (start + i < 16) strike((start + i) / 2, i === length - 1 ? 'low' : i % 2 ? 'dry' : 'high', (start + i) / 8);
  }
}

/** A pattern of strokes for each section, moving on by itself so that form and drums do not come round together. */
export const patternOf = <T>(list: readonly T[], n: number): T => list[(n + Math.floor(n / FORM.length)) % list.length]!;
