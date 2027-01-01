// The plain: steel and string, with the strings leading. All of it is modelled. Its drum
// goes in eight beats after Keherva, as a field song would, and stays behind the strings.
import { HARD_BASS, announce, patternOf, rooted, turned } from './form';
import { scenesOf, type Band } from './band';
import { OPENED, pads, tune } from './theme';
import type { Score, Voice } from './write';

/** The long notes are slid into: the reach is a real reach. */
export const slid = (text: string): string =>
  text.replace('E4:.5 A4:2', 'E4:.5 G4>A4:2').replace('E4:.5 C5:2', 'E4:.5 A4>C5:2').replace('E4:.5 D5:2', 'E4:.5 C5>D5:2').replace('E4:.5 F#5:2', 'E4:.5 D5>F#5:2');

export const DRUM = { low: 38, high: 62, dry: 62 } as const;
/** An eight-beat figure, sixteen strokes over two bars: B both drums, L low, h high, c stopped. */
export function drums(s: Score, bar: number, figure: string, db: number): void {
  const pick = (letters: string): string => [...figure].map((x) => (letters.includes(x) ? 'x' : '.')).join('');
  s.strike('low', bar, pick('BL').replace('x', 'X'), { midi: DRUM.low, db }).strike('high', bar, pick('Bh'), { midi: DRUM.high, db }).strike('dry', bar, pick('c'), { midi: DRUM.dry, db });
}
/** The announcement on the same drums. */
export function drumsAnnounce(s: Score, bar: number): void {
  announce((beat, stroke, db) => s.note(`${stroke}3`, bar * 4 + beat, 0.5, DRUM[stroke], { db, loose: 0.005 }));
}

const FIGURES = [
  ['L.........c...h.', 'L...........c...', 'L.....h.....c...'],
  ['L...h...c...h...', 'L.L.h...c...h.c.', 'L...h.c.....h.c.'],
  ['B.L.h.c.h.c.B.h.', 'B.L.h.c.h.c.B.hc', 'B.Lch.c.h.chB.L.'],
] as const;

const bow = { source: 'model:bowed', attack: 0.12, release: 0.3, bright: 5200 } as const;
const voices = {
  string: { part: 'bass', source: 'model:wire', level: -4, pan: -0.05, wet: 0.5 },
  low: { part: 'pulse', source: 'model:skinLow', level: -4, pan: 0, wet: 0.4 },
  high: { part: 'pulse', source: 'model:skinHigh', level: -7, pan: 0.12 },
  dry: { part: 'pulse', source: 'model:skinDry', level: -8, pan: 0.12 },
  low3: { part: 'fill', source: 'model:skinLow', level: -6, pan: 0, wet: 0.4 },
  high3: { part: 'fill', source: 'model:skinHigh', level: -8, pan: 0.12 },
  dry3: { part: 'fill', source: 'model:skinDry', level: -9, pan: 0.12 },
  bow: { part: 'lead', level: 0, pan: -0.25, ...bow },
  turn: { part: 'kit1', source: 'model:wire', level: -10, pan: 0.45 },
  hum: { part: 'order1', source: 'model:voicesU', level: -10, pan: 0, attack: 0.5, release: 0.9, wet: 1.3 },
  pipe: { part: 'shift1', source: 'model:pipe', level: -5, pan: 0.3, attack: 0.09, release: 0.25, wet: 1.3 },
  wood: { part: 'kit2', source: 'model:wood', level: -9, pan: -0.5 },
  bow2: { part: 'shift2', level: -5, pan: 0.25, ...bow },
  deep: { part: 'kit3', level: -7, pan: 0.05, ...bow, attack: 0.05, release: 0.14, wet: 0.6 },
  people: { part: 'order2', source: 'model:voicesA', level: -8, pan: 0, attack: 0.4, release: 0.8, wet: 1.2 },
  bow3: { part: 'shift3', level: -6, pan: -0.5, ...bow, attack: 0.16 },
  plate: { part: 'kit4', source: 'model:plate', level: -8, pan: -0.5, wet: 1.8 },
  pipes: { part: 'win', source: 'model:pipe', level: -3, pan: 0.25, attack: 0.09, release: 0.25, wet: 1.3 },
  all: { part: 'win', source: 'model:voicesA', level: -6, pan: 0, attack: 0.3, release: 0.8, wet: 1.2 },
} satisfies Record<string, Voice>;

const WOODS = ['..x...x...x..x..', '..x..x....x...x.', '......x...x..x.x'] as const;

const band: Band<keyof typeof voices> = {
  key: 'plain', wet: 0.3,
  round: {
    bpm: 96, gain: 5, voices,
    heard: {
      bass: 'a long low steel string that moves with the tune', pulse: 'a soft drum, eight beats to the figure', lead: 'one low bowed string that slides up into the long notes',
      kit1: 'a plucked string turning over in threes', order1: 'a few people humming', shift1: 'a wide wooden pipe that answers', kit2: 'two dry blocks of wood',
      shift2: 'a second bowed string with a tune of its own', kit3: 'low bows, three, three and two', order2: 'the people again, mouths open', shift3: 'the tune an octave up, a step behind',
      kit4: 'a hanging steel plate, far off', win: 'the pipe and all the people with the fourth reach', fill: 'one drum figure three times over: somebody is about to join',
    },
    write(s, bar, p, n, mood) {
      rooted(s, 'string', bar, p.chords, mood === 'hard' ? HARD_BASS[n % HARD_BASS.length]! : patternOf([[[0, 0], [1.5, 7], [2.5, 12]], [[0, 0], [2, 7]], [[0, 0], [1.5, 7], [3, 12], [3.5, 7]]], n), { len: 1.5 });
      for (const half of [0, 2]) drums(s, bar + half, patternOf(FIGURES[p.drive], n + half), mood === 'hard' ? -5 : 0);
      drumsAnnounce(s, bar + 2);
      if (p.lead) s.play('bow', bar, slid(p.lead), { up: -12, db: mood === 'win' ? 1 : 0 });
      turned(s, 'turn', bar, p.chords, patternOf([[[0, 0, 1.5], [1.5, 1, 1.5], [3, 2, 1]], [[0, 2, 1.5], [1.5, 0, 1.5], [3, 1, 0.5], [3.5, 0, 0.5]]] as const, n));
      s.play('hum', bar, pads(p.chords, [0, 1]));
      if (p.answer) s.play('pipe', bar, p.answer);
      for (const half of [0, 2]) s.strike('wood', bar + half, patternOf(WOODS, n + half));
      if (p.counter) s.play('bow2', bar, p.counter);
      if (p.drive > 0) rooted(s, 'deep', bar, p.chords, [[0, 0], [1.5, 0], [3, 0]], { len: 0.8, up: 12 });
      if (n % 3) s.play('people', bar, pads(p.chords, [1, 2]));
      if (p.both && p.lead) s.play('bow3', bar, slid(p.lead), { lag: 0.25 });
      s.strike('plate', bar, n % 2 ? 'x...' : '..x.', { step: 4, midi: n % 2 ? 74 : 69 });
      if (mood === 'win') {
        if (p.lead) s.play('pipes', bar, slid(p.lead));
        s.play('all', bar, pads(p.chords));
      }
    },
  },
  plan: {
    bpm: 62, gain: -0.5,
    voices: {
      string: { part: 'floor', source: 'model:wire', level: -3, pan: -0.05, wet: 0.7 },
      bow: { part: 'ask', level: 0, pan: -0.25, ...bow },
      hum: { part: 'order1', source: 'model:voicesU', level: -10, pan: 0, attack: 0.9, release: 1.1, wet: 1.3 },
      pipe: { part: 'shift1', source: 'model:pipe', level: -6, pan: 0.3, attack: 0.09, release: 0.25, wet: 1.3 },
      pipes: { part: 'win', source: 'model:pipe', level: -3, pan: 0.25, attack: 0.09, release: 0.25, wet: 1.3 },
      all: { part: 'win', source: 'model:voicesU', level: -7, pan: 0, attack: 0.6, release: 1, wet: 1.3 },
    },
    heard: { floor: 'a low steel string, left to ring', ask: 'the bowed string, asking', order1: 'people humming', shift1: 'the pipe, answering', win: 'the pipe and the people with the fourth reach' },
    floor: (s, bar) => void s.play('string', bar, 'D2:4', { lag: 0.02 }),
    ask: (s, bar, text) => void s.play('bow', bar, slid(text), { up: -12 }),
    under: (s, bar, chords) => void s.play('hum', bar, pads(chords, [0, 1])),
    reply: (s, bar, text) => void s.play('pipe', bar, text),
    win: (s) => void s.play('pipes', 0, slid(tune(OPENED))).play('bow', 0, tune(OPENED), { up: -12, lag: 0.02 }).play('all', 0, pads(['D/DM', 'Em', 'GM/C', 'DM'], [0, 1])).play('string', 0, 'D2:4 E2:4 G2:4 D2:4'),
  },
};

export const plain = scenesOf(band);
