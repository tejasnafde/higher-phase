// The common song: the title, and the end of a game that is won. It is the same in
// every scenario, and the only music here that people will already know.
//
// The melody is the refrain of The Internationale by Pierre De Geyter (1888; died
// 1932), a public domain composition (docs/assets/sources-audio.md, section 3). The
// notes were checked on 2026-12-27 against two transcriptions that agree but for a
// passing rhythm in the last line: French Wikipedia, "L'Internationale" (from the
// first printing), and John Chambers' ABC collection. The harmony and the setting are
// made here. No recording and no later arrangement was used.
import { phrase, step } from '../notation';
import type { Chord, Movement } from '../palette';

const chords = (text: string): Chord[] =>
  text.split('|').map((bar) => {
    const [units, ...names] = bar.trim().split(/\s+/);
    return { units: Number(units), steps: names.map(step) };
  });

const SONG = [
  "-:14 G':1 R':1",
  "S':4 P:3 G:1 D:4 m:2 R':1 S':1",
  'N:4 D:3 P:1 P:5 -:1 P:2',
  "G':4 R':2 P:2 S':4 N:3 N:1",
  "D:3 d:1 D:2 R':2 R':5 -:1 G':1 R':1",
  "S':4 P:3 G:1 D:4 m:2 R':1 S':1",
  "N:4 D:3 P:1 G':5 -:1 G':2",
  "P':4 m':2 G':2 R':1 r':1 R':1 G':1 m':3 m':1",
  "G':3 G':1 R':3 R':1 S':6 -:2",
].map(phrase);

/** The song once through, then two cycles of rest on the home chord. */
const SUNG = [0, 1, 2, 3, 4, 5, 6, 7, 8, null, null];

export const commonSong: Movement = {
  units: 16,
  parts: [2, 2, 2, 2],
  empty: null,
  beat: [1.02, 0.86],
  scale: [0, 1, 2, 4, 5, 7, 8, 9, 11],
  chords: [
    chords('16 S P S'), chords("8 S P S' G|8 m, S D m"), chords("8 P, N R P|8 S P S' G"), chords("4 S P S' G|4 P, N R P|4 D, S G D|4 G N, P G"),
    chords('8 R D, m D|8 P, N R P'), chords("8 S P S' G|8 m, S D m"), chords("8 P, N R P|8 S P S' G"), chords('4 D, r G P|4 R D, m D|8 R D, m D'),
    chords("4 P, S G S'|4 P, N m P|8 S P S' G"), chords("16 S P S' G"), chords('16 S P S'),
  ],
  voices: [
    {
      id: 'chords', cause: 'ground', heard: 'low reeds holding the chords', instrument: 'reed', level: 0.34, pan: -0.15, shift: 0,
      part: { kind: 'chord', take: [0, 1], cycles: [true] },
    },
    {
      id: 'song', cause: 'ground', heard: 'the refrain, slowly, on one low string', instrument: 'bowed', level: 0.85, pan: 0.1, shift: 0,
      part: { kind: 'phrases', book: SONG, form: SUNG },
    },
    {
      id: 'far', cause: 'ground', heard: 'people singing without words at the back of a hall', instrument: 'voicesU', level: 0.42, pan: 0, shift: 0,
      part: { kind: 'chord', take: [2, 3], cycles: [false, false, false, false, false, true, true, true, true, true, false] },
    },
    {
      id: 'walk', cause: 'kit', heard: 'a low string on each half bar', instrument: 'wire', level: 0.6, pan: 0, shift: -12,
      part: { kind: 'chord', take: [0], cycles: [true] },
    },
    {
      id: 'people', cause: 'order', heard: 'the refrain sung by many', instrument: 'voicesA', level: 0.75, pan: 0, shift: 0,
      part: { kind: 'phrases', book: SONG, form: SUNG },
    },
    {
      id: 'steps', cause: 'kit', heard: 'a low drum, two steps a bar', instrument: 'skinLow', level: 0.6, pan: 0, shift: 0,
      part: { kind: 'strokes', form: ['L...L...L...L...', 'L...L...L...L.L.'] },
    },
    {
      id: 'steel', cause: 'shift', heard: 'steel bars under the tune', instrument: 'bar', level: 0.4, pan: 0.35, shift: 12,
      part: { kind: 'chord', take: [0, 1, 3], cycles: [true] },
    },
  ],
};
