// Direction A: steel and string. The modelled instruments of the game, a few players,
// one tune passed between them. It goes in cycles of eight beats as the grain line does
// now, but the bass moves and the tune is the game's own.
import { tihai } from '../notation';
import { ASK, basses, COUNTER, COUNTER_OPENED, OPENED, over, pads, stretches, TAIL, THEME, tune, UNDER_ASK, UNDER_OPENED, UNDER_START, UNDER_TAIL, UNDER_THEME } from './theme';
import { BEATS, endOf, midiOf, Score, type Piece, type Voice } from './write';

/** The long notes are slid into: the reach is a real reach. */
const SLID = tune(THEME).replace('E4:.5 A4:2', 'E4:.5 G4>A4:2').replace('E4:.5 C5:2', 'E4:.5 A4>C5:2').replace('E4:.5 D5:2', 'E4:.5 C5>D5:2');
const SLID_OPEN = tune(OPENED).replace('F#5:2', 'D5>F#5:2');

/** A low string plucked on the root, then its fifth and octave. */
function plucks(score: Score, voice: string, bar: number, bars: readonly string[], db = 0): void {
  for (const s of stretches(bars)) {
    const root = midiOf(s.chord.bass);
    const steps: [number, number][] = s.beats === 4 ? [[0, 0], [1.5, 7], [2.5, 12]] : [[0, 0], [1.5, 7]];
    for (const [beat, up] of steps) {
      const at = s.at + beat;
      score.play(voice, bar + Math.floor(at / BEATS), `${at % BEATS ? `-:${at % BEATS} ` : ''}D2:1.5`, { up: root + up - midiOf('D2'), db: db - (beat ? 3 : 0) });
    }
  }
}
/** Steel bars turning over in threes and a two. */
const turning = (bars: readonly string[]): string => over(bars, (c, beats) => (beats === 4 ? `${c.turn[0]}:1.5 ${c.turn[1]}:1.5 ${c.turn[2]}:1` : `${c.turn[0]}:1.5 ${c.turn[1]}:.5`));
/** The same three notes, strolling. */
const strolling = (bars: readonly string[]): string => over(bars, (c, beats) => `${[c.turn[0], c.turn[2], c.turn[1], c.turn[2]].slice(0, beats).map((n) => `${n}:1`).join(' ')}`);

const VOICES = {
  bow: { source: 'model:bowed', level: 0, pan: -0.2, attack: 0.12, release: 0.3, bright: 5200, heard: 'one low bowed string that slides up into the long notes' },
  pipe: { source: 'model:pipe', level: -3, pan: 0.25, attack: 0.09, release: 0.25, wet: 1.3, heard: 'a wide wooden pipe' },
  reed: { source: 'model:reed', level: -8, pan: 0.45, attack: 0.07, release: 0.2, bright: 3000, heard: 'a small box of metal reeds' },
  string: { source: 'model:wire', level: -4, pan: -0.05, wet: 0.5, heard: 'a long low steel string that moves with the tune' },
  bars: { source: 'model:bar', level: -8, pan: 0.4, heard: 'steel bars turning over in threes and a two' },
  hum: { source: 'model:voicesU', level: -10, pan: 0, attack: 0.9, release: 1.1, wet: 1.3, heard: 'a few people humming' },
  people: { source: 'model:voicesA', level: -7, pan: 0, attack: 0.4, release: 0.8, wet: 1.2, heard: 'the same people, mouths open' },
  plate: { source: 'model:plate', level: -12, pan: -0.5, wet: 1.8, heard: 'a hanging steel plate, far off' },
  low: { source: 'model:skinLow', level: -3, pan: 0, wet: 0.4, heard: 'a wide low drum' },
  high: { source: 'model:skinHigh', level: -5, pan: 0.12, heard: 'a small tuned drum' },
  dry: { source: 'model:skinDry', level: -6, pan: 0.12, heard: 'the same drum stopped with the fingers' },
  wood: { source: 'model:wood', level: -11, pan: -0.45, heard: 'two dry blocks of wood' },
  run: { source: 'model:wire', level: -11, pan: 0.5, heard: 'a light plucked string that strolls' },
} satisfies Record<string, Voice>;

const DRUM = { low: 38, high: 62, dry: 62 };

function theme(): Piece {
  const s = new Score(VOICES, 24, [[0, 66], [3, 72], [18, 72], [19, 69], [23, 52]]);
  // From far off: the call alone, over an open fifth.
  s.play('hum', 0, 'D3+A3:10', { db: -3 }).play('string', 0, 'D2:4 D2:4 D2:2 A2:2', { db: -3 }).strike('plate', 0, 'x...', { step: 4, midi: 74 });
  s.play('pipe', 1, 'D4:1.5 E4:.5 G4>A4:3', { db: -6 });
  // Once through, by one string.
  s.play('bow', 3, SLID, { up: -12 });
  plucks(s, 'string', 3, UNDER_THEME);
  s.play('hum', 3, pads(UNDER_THEME, [0, 1]), { db: -2 });
  s.strike('plate', 7, 'x', { midi: 69 });
  // Again, by the pipe and the reed a little behind it, while the string has a tune of its own.
  s.play('pipe', 11, SLID).play('reed', 11, tune(THEME), { lag: 0.25, db: -3 });
  s.play('bow', 11, tune(COUNTER), { db: -4 });
  plucks(s, 'string', 11, UNDER_THEME);
  s.play('bars', 11, turning(UNDER_THEME), { swell: [-5, 1] });
  s.play('hum', 11, pads(UNDER_THEME, [0, 1]));
  s.play('people', 15, pads(UNDER_THEME.slice(4), [1, 2]), { db: -2 });
  s.strike('low', 11, 'X......x', { times: 8, midi: DRUM.low, db: -3, swell: [-3, 1] });
  s.strike('plate', 11, 'x', { midi: 74 }).strike('plate', 15, 'x', { midi: 69 });
  // The three reaches one after the other. The fourth is not given.
  s.play('bow', 19, 'D3:1.5 E3:.5 G3>A3:2 | D3:1.5 E3:.5 A3>C4:2 | D3:1.5 E3:.5 C4>D4:6', { db: -2 });
  s.play('string', 19, 'D2:4 A1:4 G1:4 D2:4', { db: -2 }).play('hum', 19, 'D3+A3:4 E3+A3:4 D3+G3:4 D3+A3:4', { db: -2 });
  s.strike('plate', 21, 'x', { step: 4, midi: 74 });
  return {
    id: 'a-theme', direction: 'A', part: 'theme', title: 'Steel and string: opening and title',
    about: 'One low string plays the tune alone, then a pipe takes it over and the string answers; few players, close by, and it ends still waiting for its last note.',
    hall: [2.8, 0.34], voices: VOICES, hits: s.hits, seconds: endOf(s.hits) + 3.5, opens: null,
  };
}

/** The eight-beat figure, sixteen strokes over two bars: B both drums, L low, h high, c stopped. */
function drums(s: Score, bar: number, figure: string, db: number): void {
  const pick = (letters: string): string => [...figure].map((x) => (letters.includes(x) ? 'x' : '.')).join('');
  s.strike('low', bar, pick('BL').replace('x', 'X'), { midi: DRUM.low, db }).strike('high', bar, pick('Bh'), { midi: DRUM.high, db }).strike('dry', bar, pick('c'), { midi: DRUM.dry, db });
}

const PLAN = 6;
function round(): Piece {
  const s = new Score(VOICES, PLAN + 24, [[0, 66], [PLAN - 1, 70], [PLAN, 84], [PLAN, 102], [PLAN + 16, 104], [PLAN + 22, 104], [PLAN + 24, 76]]);
  // The clock stands still: a question, and nobody hurries the answer.
  s.play('string', 0, basses(UNDER_ASK), { db: 1 }).play('hum', 0, pads(UNDER_ASK, [0, 1]), { db: 1, swell: [-3, 1] });
  s.play('bow', 0, tune(ASK), { up: -12 });
  s.play('reed', 1, '-:2 G4:1 E4:1 | -:4 | -:2 A4:1 G4:1', { lag: 0.5, db: -3 });
  s.strike('plate', 0, 'x...x', { step: 4, midi: 74, db: -3 });
  s.strike('dry', PLAN - 1, '....x.xx', { midi: DRUM.dry });
  // It runs. First the strings and the drum, then a voice more every four bars.
  const at = PLAN;
  const chords = [...UNDER_START, ...UNDER_THEME, ...UNDER_OPENED, ...UNDER_TAIL];
  plucks(s, 'string', at, chords);
  s.play('bars', at, turning(chords.slice(0, 22)), { swell: [-3, 1] });
  drums(s, at, 'L.........c...h.', 0);
  drums(s, at + 2, 'L.....h...c.B.h.', 0);
  for (let n = 4; n < 20; n += 2) if (n !== 14) drums(s, at + n, n % 4 === 2 ? 'B.L.h.c.h.c.B.hc' : 'B.L.h.c.h.c.B.h.', n < 16 ? 0 : 1);
  // What is coming is announced: one figure three times, its last stroke on the bar where the note opens.
  const three = tihai(16);
  const figure = Array<string>(16).fill('.');
  for (const start of three.starts) for (let i = 0; i < three.length; i++) if (start + i < 16) figure[start + i] = i === three.length - 1 ? 'B' : i % 2 ? 'c' : 'h';
  drums(s, at + 14, figure.join(''), 2);
  drums(s, at + 20, 'B.L.h.c.h.c.B.h.', -2);
  s.strike('low', at + 22, 'X...x...x', { midi: DRUM.low, db: -3 });
  s.strike('wood', at + 4, '..x...x...x..x..', { times: 9 });
  s.play('hum', at + 4, pads(chords.slice(4, 16), [0, 1]), { swell: [-2, 1] });
  s.play('reed', at + 4, '-:4 | -:2 G4:1 A4:1 | G4:1.5 E4:.5 C4:2 | D4:3 -:1');
  s.play('bow', at + 8, SLID, { up: -12, db: 1 });
  s.play('pipe', at + 12, tune(THEME, 4), { lag: 0.02 });
  s.play('run', at + 10, strolling(chords.slice(10, 22)));
  s.play('reed', at + 12, tune(COUNTER, 4), { up: 12, db: -2 });
  // The fourth reach. Everyone is in it.
  s.play('pipe', at + 16, SLID_OPEN, { db: 2 }).play('bow', at + 16, tune(OPENED), { up: -12, db: 1 });
  s.play('people', at + 16, pads([...UNDER_OPENED, ...UNDER_TAIL]), { db: 1 }).play('hum', at + 16, pads([...UNDER_OPENED, ...UNDER_TAIL], [0, 1]), { db: 1 });
  s.play('reed', at + 16, tune(COUNTER_OPENED));
  s.strike('plate', at + 8, 'x...x...x.x.x', { step: 4, midi: 74 });
  s.play('bow', at + 20, tune(TAIL, 0, 2), { up: -12 }).play('pipe', at + 20, tune(TAIL), { db: -1 });
  s.play('bow', at + 22, 'A3:2 A3:2 | A3:4', { db: -3 });
  return {
    id: 'a-round', direction: 'A', part: 'round', title: 'Steel and string: planning, then the round runs',
    about: 'The string asks three times while the clock stands still; the round starts as a small band that gains a player every few bars, until the missing note arrives.',
    hall: [2.4, 0.28], voices: VOICES, hits: s.hits, seconds: endOf(s.hits) + 3, opens: s.time((at + 16) * BEATS + 2),
  };
}

export const steel = (): Piece[] => [theme(), round()];
