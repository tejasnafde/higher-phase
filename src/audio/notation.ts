// How music is written down in a palette. Notes are named by sargam, which names a
// step and not a pitch, so a palette can be sung from any home note:
//   S r R g G m M P d D n N   the twelve steps, from the home note up
//   S' an octave up, S, an octave down (as many marks as needed)
//   m>R starts on m and slides into R
//   -  silence
// and each is followed by a colon and its length in units: "m>R:6 -:4 S:2".
// Drums are written one letter a unit:
//   B both hands, L the low drum, h the high drum ringing, c the high drum
//   stopped, w wood, . nothing.

/** One note of a phrase. Steps are semitones from the home note. */
export interface Tone {
  at: number;
  len: number;
  step: number;
  /** Where a slide starts, or null. */
  from: number | null;
}

export interface Phrase {
  units: number;
  tones: readonly Tone[];
}

const STEPS = 'SrRgGmMPdDnN';

/** Reads one note name: P, is -5. */
export function step(name: string): number {
  const base = STEPS.indexOf(name[0] ?? '?');
  if (base < 0 || !/^.(,*|'*)$/.test(name)) throw new Error(`not a note: ${name}`);
  return base + 12 * (name.length - 1) * (name[1] === ',' ? -1 : 1);
}

/** Reads a phrase. It throws on a slip of the pen, and the tests read every palette. */
export function phrase(text: string): Phrase {
  const tones: Tone[] = [];
  let at = 0;
  for (const word of text.trim().split(/\s+/)) {
    const [name = '', length = ''] = word.split(':');
    const len = Number(length);
    if (!Number.isInteger(len) || len < 1) throw new Error(`no length: ${word}`);
    if (name !== '-') {
      const [a = '', b] = name.split('>');
      tones.push({ at, len, step: step(b ?? a), from: b === undefined ? null : step(a) });
    }
    at += len;
  }
  return { units: at, tones };
}

/** Three times the same phrase, spaced so that its last stroke falls on the next first beat (a tihai). */
export function tihai(units: number): { starts: [number, number, number]; length: number } {
  for (let length = 5; length > 1; length--) {
    const gap = (units + 1 - 3 * length) / 2;
    if (Number.isInteger(gap) && gap >= 1 && gap <= 4) {
      return { starts: [0, length + gap, 2 * (length + gap)], length };
    }
  }
  // Long or odd cycles: the last nine units, three by three, less the landing.
  return { starts: [units - 8, units - 5, units - 2], length: 3 };
}
