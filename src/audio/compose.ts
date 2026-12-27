// Writes one cycle of music as a list of notes. Pure and seeded: the same cycle with
// the same voices is the same music on every machine.
import { seeded, seedOf } from './dsp';
import type { InstrumentId } from './instruments';
import { tihai } from './notation';
import type { Chord, Movement, VoiceDef } from './palette';

export interface Note {
  voice: string;
  instrument: InstrumentId;
  /** Units from the start of the cycle. */
  at: number;
  /** Units it lasts. */
  len: number;
  midi: number;
  /** Where a slide starts, or null. */
  from: number | null;
  gain: number;
  pan: number;
}

export interface CycleRequest {
  movement: Movement;
  home: number;
  /** Which cycle since the piece began. */
  cycle: number;
  /** Voices that sound. */
  voices: readonly string[];
  /** Share of all voices, from 0 to 1. */
  intensity: number;
  /** A voice enters on the next cycle: announce it. */
  announce: boolean;
}

/** From this share on, drums play the whole figure and the line takes shorter waits. */
export const OPENS_AT = 0.4;

const LOW_DRUM = 37;
const WOOD = 79;

/** Weight of a place in the cycle: the first beat most, the head of the empty part least. */
function accent(m: Movement, unit: number): number {
  let head = 0;
  for (const [i, beats] of m.parts.entries()) {
    if (unit === head) return i === 0 ? 1 : i === m.empty ? 0.78 : 0.92;
    head += beats * 2;
  }
  return unit % 2 === 0 ? 0.82 : 0.7;
}

const around = <T>(list: readonly T[], i: number): T => list[i % list.length] as T;

export function composeCycle(q: CycleRequest): Note[] {
  const { movement: m, home, cycle } = q;
  const notes: Note[] = [];
  const open = q.intensity >= OPENS_AT;
  const on = m.voices.filter((v) => q.voices.includes(v.id));

  for (const v of on) {
    const rng = seeded(seedOf(v.id, cycle));
    /** Hands are never exactly together: a few hundredths of a unit, and some notes a shade softer. */
    const put = (instrument: InstrumentId, at: number, len: number, midi: number, from: number | null, gain: number): void => {
      const late = at === 0 ? rng() * 0.012 : (rng() - 0.35) * 0.035;
      notes.push({ voice: v.id, instrument, at: Math.max(0, at + late), len, midi, from, gain: gain * (0.88 + rng() * 0.17), pan: v.pan });
    };
    const drum = (stroke: string, at: number, gain: number): void => {
      if (stroke === 'L' || stroke === 'B') put('skinLow', at, 1, LOW_DRUM, null, gain);
      if (stroke === 'h' || stroke === 'B') put('skinHigh', at, 1, home + 12, null, gain * 0.62);
      if (stroke === 'c') put('skinDry', at, 1, home + 12, null, gain * 0.5);
      if (stroke === 'w') put('wood', at, 1, at % 4 < 2 ? WOOD : WOOD - 5, null, gain);
    };

    const part = v.part;
    if (part.kind === 'strokes') {
      const line = around((open && part.open) || part.form, cycle);
      const figure = q.announce && v.cause === 'ground' ? tihai(m.units) : null;
      if (figure) {
        // Dry taps that end each time on a full stroke; the third ending is the next first beat.
        for (const start of figure.starts) {
          for (let i = 0; i < figure.length; i++) {
            const at = start + i;
            if (at < m.units) drum(i === figure.length - 1 ? 'B' : i % 2 === 0 ? 'h' : 'c', at, v.level * (0.72 + 0.28 * (at / m.units)));
          }
        }
      } else {
        for (let i = 0; i < line.length; i++) drum(line[i]!, i, v.level * accent(m, i));
      }
    } else if (part.kind === 'chord') {
      if (!around(part.cycles, cycle)) continue;
      let at = 0;
      const chords: readonly Chord[] = around(m.chords, cycle);
      for (const c of chords) {
        for (const [n, i] of part.take.entries()) {
          const step = c.steps[i];
          // Singers do not all come in on the stroke.
          if (step !== undefined) put(v.instrument, at + n * 0.22, c.units - n * 0.22 - 0.3, home + step + v.shift, null, v.level / Math.sqrt(part.take.length));
        }
        at += c.units;
      }
    } else {
      const source: VoiceDef | undefined = part.kind === 'double' ? m.voices.find((o) => o.id === part.of) : v;
      if (source?.part.kind !== 'phrases') continue;
      const which = around((open && source.part.open) || source.part.form, cycle);
      if (which === null) continue;
      const lag = part.kind === 'double' ? part.lag : 0;
      for (const t of source.part.book[which]!.tones) {
        put(v.instrument, t.at + lag, t.len, home + t.step + v.shift, t.from === null ? null : home + t.from + v.shift, v.level * accent(m, t.at));
      }
    }
  }
  return notes.sort((a, b) => a.at - b.at);
}

/** Every sound a movement can ask for, so that it can be made ready in good time. */
export function soundsOf(movement: Movement, home: number, voices?: readonly string[]): { instrument: InstrumentId; midi: number }[] {
  const seen = new Map<string, { instrument: InstrumentId; midi: number }>();
  const every = voices ?? movement.voices.map((v) => v.id);
  for (const intensity of [0, 1]) {
    for (let cycle = 0; cycle < 16; cycle++) {
      for (const announce of [false, true]) {
        for (const n of composeCycle({ movement, home, cycle, voices: every, intensity, announce })) {
          seen.set(`${n.instrument}${n.midi}`, { instrument: n.instrument, midi: n.midi });
        }
      }
    }
  }
  return [...seen.values()];
}
