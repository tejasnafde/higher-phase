// The works: the workshop and the choir. Recorded brass, iron and drums (CC0) with a choir
// that is modelled, because no recorded one with an allowed licence was found. The machines
// are gears that turn at different lengths; what people are given back is heard as singing.
//
// The idea of music made of machines is that of the 1920s: Mosolov's "Zavod" (1926 to
// 1927) and Avraamov's Symphony of Sirens (Baku, 1922). Nothing of either is quoted.
import { scenesOf, type Band } from './band';
import { announce, HARD_BASS, patternOf, rooted } from './form';
import { OPENED, pads, stretches, tune } from './theme';
import { BEATS, type Voice } from './write';

/** The chord under each note of the opened tune: the first full chords there are. */
export const OPEN_MIDDLE = 'A3:1.5 A3:.5 D5:2 | B4:1 D5:.5 B4:.5 B4:2 | G4:1.5 G4:.5 E4:1 C4:1 | D4:3 -:1';
export const OPEN_LOW = 'D3:1.5 E3:.5 A4:2 | G4:1 A4:.5 G4:.5 G4:2 | D4:1.5 D4:.5 C4:1 G3:1 | A3:3 -:1';

const ENGINES = [[0, 1, 1.5, 2.5, 3], [0, 1.5, 2, 3], [0, 0.5, 1.5, 2.5, 3]] as const;
const GREAT = [['X.......', 'X.......'], ['X.....x.', 'X.......'], ['X.....x.', 'X..x..x.']] as const;
const SNARES = ['o.oxo.xo', 'o.oxo.ox', '..oxo.xo'] as const;
/** A gear: one stroke in so many, going on over the bar line from section to section. */
const gear = (teeth: number, n: number): string => Array.from({ length: 32 }, (_, i) => ((n * 32 + i) % teeth === 0 ? 'x' : '.')).join('');

const sing = { attack: 0.12, release: 0.45, wet: 1.2 } as const;
const voices = {
  engine: { part: 'bass', source: 'set:tus', level: -6, pan: 0, wet: 0.5 },
  great: { part: 'pulse', source: 'set:bd', level: -5, pan: 0, wet: 0.8 },
  great3: { part: 'fill', source: 'set:bd', level: -6, pan: 0, wet: 0.8 },
  snare3: { part: 'fill', source: 'set:sn', level: -6, pan: -0.1 },
  horns: { part: 'lead', source: 'set:hnf', level: 0, pan: 0.3, attack: 0.05, release: 0.25 },
  trumpet: { part: 'lead', source: 'set:tp', level: -3, pan: -0.15, attack: 0.05, release: 0.22 },
  iron: { part: 'kit1', source: 'set:brk', level: -5, pan: 0.55, wet: 0.9 },
  hum: { part: 'order1', source: 'model:menO', level: -8, pan: 0.15, attack: 0.4, release: 0.8, wet: 1.3 },
  women: { part: 'shift1', source: 'model:womenO', level: -4, pan: -0.25, ...sing },
  belts: { part: 'kit2', source: 'set:vcs', level: -9, pan: 0.3, wet: 0.6 },
  trombones: { part: 'shift2', source: 'set:tb', level: -5, pan: 0.15, attack: 0.05, release: 0.22 },
  anvil: { part: 'kit3', source: 'set:anv', level: -7, pan: -0.55, wet: 1.2 },
  choir: { part: 'order2', source: 'model:womenO', level: -8, pan: -0.1, attack: 0.3, release: 0.6, wet: 1.3 },
  men: { part: 'shift3', source: 'model:menA', level: -3, pan: 0.1, ...sing },
  snare: { part: 'kit4', source: 'set:sn', level: -9, pan: -0.1 },
  stabs: { part: 'kit4', source: 'set:tbs', level: -9, pan: 0.2 },
  trumpets: { part: 'win', source: 'set:tp', level: -2, pan: -0.2, attack: 0.04, release: 0.2 },
  trumpets2: { part: 'win', source: 'set:tp', level: -5, pan: -0.35, attack: 0.05, release: 0.2 },
  all: { part: 'win', source: 'model:womenA', level: -1, pan: -0.15, ...sing },
  all2: { part: 'win', source: 'model:menA', level: -4, pan: 0.2, ...sing },
  bell: { part: 'win', source: 'set:chm', level: -7, pan: -0.25, wet: 1.5 },
} satisfies Record<string, Voice>;

const band: Band<keyof typeof voices> = {
  key: 'works', wet: 0.34,
  round: {
    bpm: 99, gain: 5, voices,
    heard: {
      bass: 'a tuba, short: the engine', pulse: 'a great drum', lead: 'horns with the tune, and a trumpet where it goes too high for them', kit1: 'brake drums struck with a hammer, one stroke in three', order1: 'men, mouths nearly closed',
      shift1: 'women who answer', kit2: 'low strings with a bouncing bow: the belts', shift2: 'trombones with a tune of their own', kit3: 'an anvil, one stroke in five', order2: 'women holding the chords',
      shift3: 'men singing the tune', kit4: 'a rope snare drum and short trombones', win: 'trumpets, a bell and everybody singing the fourth reach', fill: 'one drum figure three times over: somebody is about to join',
    },
    write(s, bar, p, n, mood) {
      rooted(s, 'engine', bar, p.chords, mood === 'hard' ? HARD_BASS[n % HARD_BASS.length]!.map(([b]) => [b, 0] as const) : patternOf(ENGINES, n).map((b) => [b, 0] as const), { len: 0.5 });
      for (let i = 0; i < 4; i++) s.strike('great', bar + i, GREAT[p.drive][i % 2]!, { midi: p.drive === 2 ? 63 : 62, db: mood === 'hard' ? -5 : 0 });
      announce((beat, stroke, db) => (stroke === 'low' ? s.note('great3', (bar + 2) * 4 + beat, 0.5, 63, { db, loose: 0.005 }) : s.note('snare3', (bar + 2) * 4 + beat, 0.5, 60, { db: db - (stroke === 'dry' ? 5 : 0), loose: 0.005 })));
      // The fourth reach lies above a horn.
      if (p.lead) void (p.lead.includes('F#5') ? s.play('trumpet', bar, p.lead) : s.play('horns', bar, p.lead, { up: -12 }));
      s.strike('iron', bar, gear(3, n), { midi: 62 });
      s.play('hum', bar, pads(p.chords, [0, 1]));
      if (p.answer) s.play('women', bar, p.answer);
      if (p.drive > 0) rooted(s, 'belts', bar, p.chords, [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5].map((b) => [b, 12] as const), { len: 0.5 });
      if (p.counter) s.play('trombones', bar, p.counter, { up: -12 });
      s.strike('anvil', bar, gear(5, n), { midi: 62 });
      if (n % 3) s.play('choir', bar, pads(p.chords, [1, 2]), { up: 12 });
      if (p.both && p.lead) s.play('men', bar, p.lead, { up: -12 });
      for (let i = 0; i < 4; i++) s.strike('snare', bar + i, patternOf(SNARES, n + i), { db: p.drive ? 0 : -4 });
      if (p.drive > 0) for (const x of stretches(p.chords)) if (x.at % BEATS === 0) s.play('stabs', bar + x.at / BEATS, `${x.chord.pad.slice(0, 2).join('+')}:.5 -:1 ${x.chord.pad.slice(0, 2).join('+')}:.5`);
      if (mood !== 'win') return;
      if (p.lead) s.play('trumpets', bar, p.lead).play('all', bar, p.lead);
      if (bar === 0) s.play('trumpets2', bar, OPEN_MIDDLE).play('all2', bar, OPEN_LOW, { up: -12 }).play('bell', bar, '-:2 F#4:2 | -:4 | D4:4');
      else s.play('all2', bar, pads(p.chords, [0, 1])).play('trumpets2', bar, pads(p.chords, [2]), { db: -4 });
    },
  },
  plan: {
    bpm: 61, gain: -0.5,
    voices: {
      tuba: { part: 'floor', source: 'set:tu', level: -5, pan: 0.05, attack: 0.2, release: 0.5 },
      cold: { part: 'floor', source: 'set:anv', level: -19, pan: -0.55, wet: 2 },
      horn: { part: 'ask', source: 'set:hnf', level: -1, pan: 0.3, attack: 0.07, release: 0.3, wet: 1.3 },
      hum: { part: 'order1', source: 'model:menO', level: -9, pan: 0.15, attack: 0.8, release: 1, wet: 1.3 },
      women: { part: 'shift1', source: 'model:womenO', level: -6, pan: -0.25, ...sing },
      all: { part: 'win', source: 'model:womenA', level: -2, pan: -0.15, ...sing },
      all2: { part: 'win', source: 'model:menA', level: -6, pan: 0.2, ...sing },
    },
    heard: { floor: 'a tuba, and something that settles in the cold iron', ask: 'one horn, asking', order1: 'men humming', shift1: 'women, answering', win: 'everybody singing the fourth reach' },
    floor: (s, bar, n) => void s.play('tuba', bar, 'D2:4', { db: -1 }).strike('cold', bar, n % 2 ? '.....x..' : '.......x', { midi: 61 }),
    ask: (s, bar, text) => void s.play('horn', bar, text, { up: -12 }),
    under: (s, bar, chords) => void s.play('hum', bar, pads(chords, [0, 1])),
    reply: (s, bar, text) => void s.play('women', bar, text),
    win: (s) => void s.play('all', 0, tune(OPENED)).play('all2', 0, OPEN_LOW, { up: -12 }).play('horn', 0, 'D3:4 | E3:4 | D3:2 C3:2 | D3:4', { db: -4 }).play('tuba', 0, 'D2:4 E2:4 G1:4 D2:4'),
  },
};

export const works = scenesOf(band);
