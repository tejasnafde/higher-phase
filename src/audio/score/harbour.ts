// The harbour: the club band. Recordings of real players (VSCO 2 CE and VCSL, CC0), the
// size of band that could rehearse in the hall of a dock or a mill. It thinks in chords and
// second tunes.
import { scenesOf, type Band } from './band';
import { HARD_BASS, announce, patternOf, rooted, turned } from './form';
import { OPENED, over, pads, tune } from './theme';
import { midiOf, type Voice } from './write';

/** Notes too deep for an upright go up an octave. */
const nameUp = (name: string): string => (midiOf(name) < 36 ? name.replace(/\d/, (d) => String(Number(d) + 1)) : name);
/** Three, three and two: the chord struck on each. */
const DRIVEN = [
  (c: string, m: string, beats: number): string => (beats === 4 ? `${c}:1 ${m}:.5 ${c}:1 ${m}:.5 ${c}:.5 ${m}:.5` : `${c}:1 ${m}:.5 ${c}:.5`),
  (c: string, m: string, beats: number): string => (beats === 4 ? `-:.5 ${c}:1 ${m}:.5 -:.5 ${c}:.5 ${m}:1` : `-:.5 ${c}:1 ${m}:.5`),
] as const;
const DRUMS = [
  ['X.......', 'X.....o.'],
  ['X..o..x.', 'X..o..xo', 'X.....x.'],
  ['X..x..x.', 'X.ox..x.', 'X..x.ox.'],
] as const;
const OFF = ['..o..o.x', '..o..oox', '..o...ox'] as const;

const clarinet = { source: 'set:cl', attack: 0.05, release: 0.22 } as const;
const violin = { source: 'set:vln', attack: 0.07, release: 0.28 } as const;
const voices = {
  bass: { part: 'bass', source: 'set:cbp', level: -4, pan: 0.1, wet: 0.4 },
  drum: { part: 'pulse', source: 'set:fd', level: -5, pan: 0.05, wet: 0.7 },
  drum3: { part: 'fill', source: 'set:fd', level: -3, pan: 0.05, wet: 0.7 },
  clarinet: { part: 'lead', level: 0, pan: -0.15, ...clarinet },
  violin: { part: 'lead', level: 1, pan: -0.3, ...violin },
  piano: { part: 'kit1', source: 'set:pno', level: -8, pan: 0.05, wet: 0.8 },
  violas: { part: 'order1', source: 'set:vla', level: -6, pan: 0.2, attack: 0.25, release: 0.5 },
  flute: { part: 'shift1', source: 'set:fl', level: -5, pan: -0.05, attack: 0.05, release: 0.2, wet: 1.2 },
  bounce: { part: 'kit2', source: 'set:vcs', level: -8, pan: 0.3 },
  cellos: { part: 'shift2', source: 'set:vc', level: -5, pan: 0.3, attack: 0.09, release: 0.3, wet: 1.1 },
  glass: { part: 'kit3', source: 'set:glk', level: -7, pan: -0.45, wet: 1.3 },
  high: { part: 'order2', source: 'set:vns', level: -6.5, pan: -0.35, attack: 0.3, release: 0.5, wet: 1.2 },
  beside: { part: 'shift3', level: -5, pan: -0.05, ...clarinet },
  beside2: { part: 'shift3', level: -4, pan: -0.3, ...violin },
  horn: { part: 'kit4', source: 'set:hn', level: -9, pan: 0.15, attack: 0.07, release: 0.3, wet: 1.5 },
  violins: { part: 'win', source: 'set:vns', level: 2, pan: -0.35, attack: 0.1, release: 0.35 },
  flutes: { part: 'win', source: 'set:fl', level: -4, pan: 0.1, attack: 0.05, release: 0.2, wet: 1.2 },
} satisfies Record<string, Voice>;

const STROKES = { low: 61, high: 62, dry: 63 } as const;

const band: Band<keyof typeof voices> = {
  key: 'harbour', wet: 0.24,
  round: {
    bpm: 102, gain: 5, voices,
    heard: {
      bass: 'a plucked double bass', pulse: 'a hand drum', lead: 'a clarinet with the tune, then a violin', kit1: 'an upright piano: three, three and two', order1: 'violas, holding the inside of the chords',
      shift1: 'a flute that fills the gaps', kit2: 'cellos with a bouncing bow', shift2: 'cellos with a tune of their own', kit3: 'a few small steel bars', order2: 'a section of violins, high and quiet',
      shift3: 'the clarinet beside the violin, or the violin beside the clarinet', kit4: 'a horn, holding', win: 'all the violins and the flute with the fourth reach', fill: 'one drum figure three times over: somebody is about to join',
    },
    write(s, bar, p, n, mood) {
      rooted(s, 'bass', bar, p.chords, mood === 'hard' ? HARD_BASS[n % HARD_BASS.length]! : patternOf([[[0, 0], [1.5, 7], [3, 0]], [[0, 0], [2, 7], [3.5, 0]], [[0, 0], [1.5, 0], [2, 7], [3, 7]]], n), { len: 1 });
      for (let i = 0; i < 4; i++) {
        s.strike('drum', bar + i, patternOf(DRUMS[p.drive], n + i), { midi: STROKES.low, db: mood === 'hard' ? -5 : 0 });
        if (p.drive === 2) s.strike('drum', bar + i, patternOf(OFF, n + i), { midi: STROKES.high });
      }
      announce((beat, stroke, db) => s.note('drum3', (bar + 2) * 4 + beat, 0.5, STROKES[stroke], { db, loose: 0.005 }));
      // They take turns with it, and change places the next time round.
      const bowed = (n % 16 >= 7) !== (Math.floor(n / 16) % 2 === 1);
      if (p.lead) s.play(bowed ? 'violin' : 'clarinet', bar, p.lead, { legato: 1.02, db: mood === 'win' ? 1 : 0 });
      s.play('piano', bar, over(p.chords, (c, beats) => patternOf(DRIVEN, n)(c.pad.join('+'), c.pad[1], beats)));
      s.play('violas', bar, pads(p.chords, [1, 2]));
      if (p.answer) s.play('flute', bar, p.answer);
      if (p.drive > 0) s.play('bounce', bar, over(p.chords, (c, beats) => Array.from({ length: beats }, () => `-:.5 ${c.pad[0]}:.5`).join(' ')));
      if (p.counter) s.play('cellos', bar, p.counter, { legato: 1.02 });
      turned(s, 'glass', bar, p.chords, patternOf([[[1, 0, 1], [3, 0, 1]], [[0.5, 0, 1], [2, 0, 1], [3.5, 0, 0.5]]] as const, n), { up: 24 });
      if (n % 3) s.play('high', bar, pads(p.chords, [1, 2]), { up: 12 });
      if (p.both && p.lead) s.play(bowed ? 'beside' : 'beside2', bar, p.lead);
      if (n % 2) s.play('horn', bar, pads(p.chords, [0]));
      if (mood === 'win') {
        if (p.lead) s.play('violins', bar, p.lead, { legato: 1.03 }).play('flutes', bar, p.lead);
      }
    },
  },
  plan: {
    bpm: 60, gain: 5,
    voices: {
      left: { part: 'floor', source: 'set:pno', level: -5, pan: 0, wet: 1 },
      right: { part: 'ask', source: 'set:pno', level: 0, pan: 0.05, wet: 1 },
      violas: { part: 'order1', source: 'set:vla', level: -11, pan: 0.2, attack: 0.5, release: 0.7 },
      clarinet: { part: 'shift1', level: -6, pan: -0.15, ...clarinet, wet: 1.2 },
      violin: { part: 'win', level: -1, pan: -0.3, ...violin, wet: 1.2 },
      cellos: { part: 'win', source: 'set:vc', level: -8, pan: 0.3, attack: 0.3, release: 0.5 },
    },
    heard: { floor: 'the low end of an upright piano', ask: 'the piano, thinking aloud', order1: 'violas, very quiet', shift1: 'a clarinet, answering', win: 'a violin and cellos with the fourth reach' },
    floor: (s, bar) => void s.play('left', bar, 'D2+A2+D3:4', { lag: 0.02 }),
    ask: (s, bar, text) => void s.play('right', bar, text),
    under: (s, bar, chords) => void s.play('violas', bar, pads(chords, [1])),
    reply: (s, bar, text) => void s.play('clarinet', bar, text),
    win: (s) => void s.play('violin', 0, tune(OPENED), { legato: 1.03 }).play('cellos', 0, pads(['D/DM', 'Em', 'GM/C', 'DM'], [0, 1]))
      .play('left', 0, over(['D', 'Em', 'GM', 'DM'], (c, beats) => `${nameUp(c.bass)}+${c.pad[0]}+${c.pad[1]}:${beats}`)).play('right', 0, tune(OPENED), { up: -12, db: -4 }),
  },
};

export const harbour = scenesOf(band);
