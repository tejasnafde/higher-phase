// Where the sounds of the score come from: models worked out in the worker, and recordings
// of real instruments (CC0, see THIRD-PARTY.md).
import type { Job, Sound } from './dsp';
import { INSTRUMENTS, type InstrumentId } from './instruments';
import { loudest } from './loudness';
import index from './samples/index.json';
import { choir, pipe } from './voices';

export type SetId = keyof typeof index;
export type ModelId = InstrumentId | 'menA' | 'menO' | 'womenA' | 'womenO' | 'pipe';
export type SourceId = `model:${ModelId}` | `set:${SetId}`;

export interface Sample {
  file: string;
  /** The note it sounds, or null for a drum. */
  midi: number | null;
  seconds: number;
  /** Its loudest moment, in LUFS. */
  loud: number;
}
export const SAMPLES: Readonly<Record<SetId, readonly Sample[]>> = index;

/** One sound to fetch or work out. */
export type Need = { model: ModelId; midi: number } | { file: string };
export const keyOf = (need: Need): string => ('file' in need ? need.file : `${need.model}:${need.midi}`);

/** What a note is played with. */
export interface Choice {
  need: Need;
  /** The note it was made at, or null when it always plays as it is. */
  base: number | null;
  held: boolean;
  /** Seconds there are of it, or null for a loop. */
  seconds: number | null;
}

/** Sets that are struck or plucked, and ring by themselves. */
const STRUCK: ReadonlySet<string> = new Set(['cbp', 'pno', 'glk', 'tbs', 'tus', 'vcs', 'anv', 'brk', 'bd', 'fd', 'sn', 'chm'] satisfies SetId[]);
/** Semitones between two notes of a model that are worked out. */
const OWN_STEP = 3;

const isGame = (m: ModelId): m is InstrumentId => Object.hasOwn(INSTRUMENTS, m);

/** Chooses the nearest sound. `turn` counts the notes of a voice, so that a repeated stroke is not the same stroke. */
export function choose(source: SourceId, midi: number, turn: number): Choice {
  const [kind, name] = source.split(':') as ['model' | 'set', string];
  if (kind === 'model') {
    const model = name as ModelId;
    const step = isGame(model) ? INSTRUMENTS[model].step : OWN_STEP;
    const base = Math.round(midi / step) * step;
    return { need: { model, midi: base }, base, held: isGame(model) ? INSTRUMENTS[model].held : true, seconds: null };
  }
  const set = SAMPLES[name as SetId];
  const held = !STRUCK.has(name);
  const first = set[0]!;
  if (first.midi === null) {
    // A drum: the note names which of its strokes, counted from 60, and 60 itself goes round them all.
    const s = set[midi === 60 ? turn % set.length : Math.min(set.length, midi - 60) - 1]!;
    return { need: { file: s.file }, base: null, held, seconds: s.seconds };
  }
  const away = (s: Sample): number => Math.abs(s.midi! - midi);
  const near = Math.min(...set.map(away));
  const equal = set.filter((s) => away(s) < near + 0.4);
  const s = equal[turn % equal.length]!;
  return { need: { file: s.file }, base: s.midi, held, seconds: s.seconds };
}

/** The work of making one note of a model. */
export function modelJob(model: ModelId, midi: number): Job {
  if (isGame(model)) return INSTRUMENTS[model].make(midi);
  if (model === 'pipe') return pipe(midi);
  return choir(model.startsWith('men') ? 'men' : 'women', model.endsWith('A') ? 'A' : 'O', midi);
}

/** Its loudest moment, in LUFS, by which it is set against the recordings. */
export const loudnessOf = (s: Sound): number => loudest(s.left, s.right, s.rate, s.loop ? 0.4 : 0.3);
