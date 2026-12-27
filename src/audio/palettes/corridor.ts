// The first palette: a grain line from the Punjab plain to Bombay harbour, 2030.
//
// It takes structure, not costume. No sitar, no tabla and no singer is imitated; the
// instruments are our own. What is taken, and from where:
//
// - Work uses the notes of Raga Megh, the raga of the rain clouds: S R m P n, no
//   third at all, with R leaned into from m. The line lives by the monsoon, so the
//   game opens under a sky that has not broken. When shifts are given back, a second
//   tune brings in the notes of Brindabani Sarang, a raga of midday on the same
//   steps: climbing it takes the natural seventh (n, S R m P N S'), and coming down
//   the flat one (S' n P m R S). One note opens, and the weather changes.
// - The cycle of work is Keherva, eight beats in two halves, the common cycle of
//   songs from Punjab to Maharashtra. Its strokes are Dha Ge Na Ti, Na Ka Dhi Na:
//   the low drum falls silent as the second half begins, which is the empty half.
// - The Congress uses Raga Durga, S R m P D: the same five notes with one changed.
//   Its cycle is Jhaptal, ten beats as 2 3 2 3: Dhi Na, Dhi Dhi Na, Ti Na, Dhi Dhi
//   Na. A speaker takes the first five beats and is answered in the second five.
// - A voice that enters is announced with a tihai: one figure three times over,
//   counted so that its last stroke is the first beat of the new cycle.
//
// This rests on general knowledge of the two ragas and cycles and was not checked by
// a musician who plays them. The chords are ours: raga music has a drone and no
// chords, so they only stack fourths and fifths out of the raga's own notes.
import { phrase, step } from '../notation';
import type { Chord, Movement, Palette } from '../palette';

const whole = (units: number, names: string): Chord[] => [{ units, steps: names.split(' ').map(step) }];

const work: Movement = {
  units: 16,
  parts: [4, 4],
  empty: 1,
  beat: [0.72, 0.6],
  scale: [0, 2, 5, 7, 10, 11],
  chords: [
    whole(16, "S P S' R'"), whole(16, "S P S' m'"), whole(16, "R P R' P'"), whole(16, "S P S' R'"),
    whole(16, "m, S m S'"), whole(16, "m, S P S'"), whole(16, "P, R P R'"), whole(16, "S P S' P'"),
  ],
  voices: [
    {
      id: 'ground', cause: 'ground', heard: 'long steel strings, four strokes a round, always there', instrument: 'wire', level: 0.6, pan: -0.1, shift: -12,
      part: { kind: 'phrases', book: ["P:5 S':4 S':3 S:4", "P:5 S':4 -:3 S:4", "m:5 S':4 S':3 S:4"].map(phrase), form: [0, 1, 0, 0, 2, 2, 1, 0] },
    },
    {
      id: 'pulse', cause: 'ground', heard: 'a low drum on the first beat; later the whole eight-beat figure', instrument: 'skinLow', level: 0.5, pan: 0.08, shift: 0,
      part: {
        kind: 'strokes',
        form: ['L.........c...h.', 'L...........c...', 'L.........c...h.', 'L.....h.....L...'],
        open: ['B.L.h.c.h.c.B.h.', 'B.L.h.c.h.c.B.h.', 'B.L.h.c.h.c.B.hc', 'B.Lch.c.h.chB.L.'],
      },
    },
    {
      id: 'line', cause: 'ground', heard: 'one low bowed string, a phrase and then a long wait', instrument: 'bowed', level: 0.8, pan: -0.25, shift: 0,
      part: {
        kind: 'phrases',
        book: [
          'S:4 m>R:8 -:4', 'm>R:4 P:7 m:2 R:3', 'P:3 m:1 m>R:4 n,:2 S:6', 'n,:2 S:2 m>R:8 -:4', 'R:2 m:2 P:6 n:2 P:4',
          'n:3 P:3 m:2 m>R:6 -:2', "S':7 n:3 P:6", 'm:2 R:2 n,:2 S:10',
        ].map(phrase),
        form: [0, null, null, 2, 3, null, null, 7],
        open: [0, 1, null, 2, 4, 5, null, 7, 4, 6, null, 5, 1, 2, null, 7],
      },
    },
    {
      id: 'bars', cause: 'kit', heard: 'the first kit: steel bars turning over in threes and a two', instrument: 'bar', level: 0.42, pan: 0.4, shift: 0,
      part: {
        kind: 'phrases', book: ["S:3 P:3 m:2 S:3 P:3 R:2", "S:3 P:3 S':2 P:3 m:3 R:2", 'm:3 P:3 S:2 m:3 S:3 R:2', "R:3 P:3 R':2 P:3 m:3 R:2"].map(phrase),
        form: [0, 0, 3, 1, 2, 2, 3, 0],
      },
    },
    {
      id: 'low', cause: 'order', heard: 'the first order given freely: people singing low, breathing every other round', instrument: 'voicesU', level: 0.55, pan: 0, shift: 0,
      part: { kind: 'chord', take: [0, 1], cycles: [true, true, false, true] },
    },
    {
      id: 'answer', cause: 'shift', heard: 'the first shift given back: a small reed that answers the string', instrument: 'reed', level: 0.36, pan: 0.3, shift: 0,
      part: {
        kind: 'phrases',
        book: ["P:2 N:2 S':8 -:4", "R:2 m:2 P:2 N:2 S':6 -:2", "S':2 n:2 P:2 m:2 R:4 S:4", "R':3 S':3 n:2 P:6 -:2", 'n,:2 S:2 R:4 m:2 R:2 S:4'].map(phrase),
        form: [null, null, 0, null, null, null, 2, null, null, null, 1, null, null, null, 3, 4],
      },
    },
    {
      id: 'blocks', cause: 'kit', heard: 'the second kit: dry wood between the drum strokes', instrument: 'wood', level: 0.2, pan: -0.45, shift: 0,
      part: { kind: 'strokes', form: ['..w...w...w..w..', '..w...w..w...w.w'] },
    },
    {
      id: 'run', cause: 'shift', heard: 'the second shift: a plucked string that strolls up and down', instrument: 'wire', level: 0.3, pan: 0.5, shift: 0,
      part: {
        kind: 'phrases',
        book: ["S:2 R:2 m:2 P:2 S':4 P:2 m:2", "R:2 m:2 P:4 R':2 S':2 P:4", "P:2 S':2 R':4 S':2 P:2 m:2 R:2", 'm:2 P:2 m:2 R:2 S:8'].map(phrase),
        form: [0, 3, 1, 0, 2, 3, 1, 3],
      },
    },
    {
      id: 'deep', cause: 'kit', heard: 'the third kit: a deep string that walks', instrument: 'wire', level: 0.55, pan: 0, shift: -24,
      part: {
        kind: 'phrases', book: ["S':6 P:4 S':4 R':2", "S':6 P:4 S':6", "m':6 S':4 m':6", "R':6 P:4 R':4 P:2"].map(phrase),
        form: [0, 1, 3, 1, 2, 2, 3, 0],
      },
    },
    {
      id: 'high', cause: 'order', heard: 'the second free order: more people, higher, on an open vowel', instrument: 'voicesA', level: 0.42, pan: 0, shift: 0,
      part: { kind: 'chord', take: [2, 3], cycles: [false, true, true, false, false, true, true, true] },
    },
    {
      id: 'second', cause: 'shift', heard: 'the third shift: the tune again an octave up, a step behind', instrument: 'bowed', level: 0.3, pan: 0.2, shift: 12,
      part: { kind: 'double', of: 'line', lag: 1 },
    },
    {
      id: 'plates', cause: 'kit', heard: 'the fourth kit: steel plates ringing far off', instrument: 'plate', level: 0.2, pan: -0.5, shift: 12,
      part: { kind: 'phrases', book: ["-:4 R':7 S':5", "-:8 P:8", "S':16"].map(phrase), form: [2, 0, 1, null] },
    },
  ],
};

const congress: Movement = {
  units: 20,
  parts: [2, 3, 2, 3],
  empty: 2,
  beat: [0.86, 0.78],
  scale: [0, 2, 5, 7, 9],
  chords: [whole(20, "S P S' R'"), whole(20, "m, S m D"), whole(20, "R, D, R m"), whole(20, "S P S' P'")],
  voices: [
    {
      id: 'floor', cause: 'ground', heard: 'a closed low hum, the hall itself', instrument: 'voicesU', level: 0.42, pan: 0, shift: 0,
      part: { kind: 'chord', take: [0, 1], cycles: [true] },
    },
    {
      id: 'speaker', cause: 'ground', heard: 'the low string speaks for five beats and stops', instrument: 'bowed', level: 0.8, pan: -0.4, shift: 0,
      part: {
        kind: 'phrases',
        book: ['S:2 R:2 m:5 -:11', 'm:2 P:2 D:3 P:3 -:10', "S':3 D:2 P:2 m:3 -:10", 'R:2 m:2 P:5 -:11'].map(phrase),
        form: [0, 3, 1, null, 2, 3, 0, null],
      },
    },
    {
      id: 'reply', cause: 'ground', heard: 'the reed answers from the other side in the second five beats', instrument: 'reed', level: 0.4, pan: 0.45, shift: 0,
      part: {
        kind: 'phrases',
        book: ['-:10 P:2 m:2 R:3 S:3', '-:10 m>R:4 D,:2 S:4', '-:10 D:2 P:2 m:2 R:4', '-:10 D,:2 S:2 m>R:2 S:4'].map(phrase),
        form: [0, 2, 1, null, 2, 0, 3, null],
      },
    },
    {
      id: 'clock', cause: 'ground', heard: 'the ten-beat figure on drums, kept low', instrument: 'skinLow', level: 0.38, pan: 0.05, shift: 0,
      part: { kind: 'strokes', form: ['B.h.B.B.h.c.h.B.B.h.'] },
    },
    {
      id: 'hall', cause: 'ground', heard: 'the hall joins in on an open vowel', instrument: 'voicesA', level: 0.45, pan: 0, shift: 0,
      part: { kind: 'chord', take: [2, 3], cycles: [true, true, false, true] },
    },
    {
      id: 'marks', cause: 'kit', heard: 'if a kit is in use: a steel bar at the head of each part', instrument: 'bar', level: 0.3, pan: 0.3, shift: 0,
      part: { kind: 'phrases', book: ["S:4 P:6 m:4 P:6", 'm:4 S:6 D:4 P:6'].map(phrase), form: [0, 1] },
    },
    {
      id: 'given', cause: 'order', heard: 'if an order is given freely: the low string under the hall', instrument: 'wire', level: 0.45, pan: 0, shift: 0,
      part: { kind: 'chord', take: [0, 1], cycles: [true] },
    },
    {
      id: 'ease', cause: 'shift', heard: 'if a shift was given back: a light plucked line', instrument: 'wire', level: 0.28, pan: 0.5, shift: 0,
      part: { kind: 'phrases', book: ["S:2 R:2 m:2 P:4 S':4 D:2 P:4", 'P:4 m:2 R:4 S:10'].map(phrase), form: [0, 1, 0, null] },
    },
  ],
};

export const corridorPalette: Palette = {
  key: 'corridor',
  source: 'Notes of Raga Megh and Brindabani Sarang over the eight beats of Keherva; Raga Durga over the ten beats of Jhaptal for the Congress.',
  home: 49,
  work,
  congress,
};
