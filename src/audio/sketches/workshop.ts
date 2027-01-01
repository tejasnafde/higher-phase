// Direction C: the workshop and the choir. Recorded brass, iron and drums (CC0) with a
// choir that is modelled, because no recorded one with an allowed licence was found.
// Hard blocks of sound: the tune in bare fourths and fifths, and machines as gears that
// turn at different lengths and meet on one beat.
//
// The idea of music made of machines is that of the 1920s: Mosolov's "Zavod" (1926 to
// 1927) and Avraamov's Symphony of Sirens (Baku, 1922). Nothing of either is quoted.
import { ASK, basses, OPENED, pads, stretches, TAIL, THEME, tune, under, UNDER_ASK, UNDER_OPENED, UNDER_START, UNDER_TAIL, UNDER_THEME } from './theme';
import { BEATS, endOf, midiOf, Score, type Piece, type Voice } from './write';

const VOICES = {
  trumpets: { source: 'set:tp', level: -2, pan: -0.2, attack: 0.04, release: 0.2, heard: 'trumpets' },
  trumpets2: { source: 'set:tp', level: -6, pan: -0.35, attack: 0.05, release: 0.2, heard: 'trumpets, the part below' },
  horns: { source: 'set:hnf', level: -3, pan: 0.3, attack: 0.05, release: 0.25, heard: 'horns' },
  trombones: { source: 'set:tb', level: -3, pan: 0.15, attack: 0.05, release: 0.22, heard: 'trombones' },
  trombones2: { source: 'set:tb', level: -5, pan: 0.35, attack: 0.06, release: 0.22, heard: 'trombones, the part below' },
  tuba: { source: 'set:tu', level: -6, pan: 0.05, attack: 0.07, release: 0.25, wet: 0.7, heard: 'a tuba' },
  stabs: { source: 'set:tbs', level: -8, pan: 0.2, heard: 'trombones, short' },
  engine: { source: 'set:tus', level: -8, pan: 0, wet: 0.5, heard: 'a tuba, short: the engine' },
  belts: { source: 'set:vcs', level: -9, pan: 0.3, wet: 0.6, heard: 'low strings with a bouncing bow: the belts' },
  men: { source: 'model:menA', level: -4, pan: 0.1, attack: 0.12, release: 0.45, wet: 1.2, heard: 'men singing on an open vowel' },
  men2: { source: 'model:menA', level: -7, pan: 0.3, attack: 0.14, release: 0.45, wet: 1.2, heard: 'men, the part below' },
  hum: { source: 'model:menO', level: -8, pan: 0.15, attack: 0.5, release: 0.9, wet: 1.3, heard: 'men, mouths nearly closed' },
  women: { source: 'model:womenA', level: -2, pan: -0.15, attack: 0.11, release: 0.4, wet: 1.2, heard: 'women singing on an open vowel' },
  women2: { source: 'model:womenO', level: -6, pan: -0.3, attack: 0.15, release: 0.5, wet: 1.2, heard: 'women, the part below' },
  anvil: { source: 'set:anv', level: -9, pan: -0.55, wet: 1.2, heard: 'an anvil' },
  iron: { source: 'set:brk', level: -5, pan: 0.55, wet: 0.9, heard: 'brake drums struck with a hammer' },
  great: { source: 'set:bd', level: -7, pan: 0, wet: 0.9, heard: 'a great drum' },
  snare: { source: 'set:sn', level: -6, pan: -0.1, heard: 'a rope snare drum' },
  bell: { source: 'set:chm', level: -7, pan: -0.25, wet: 1.5, heard: 'one tubular bell' },
} satisfies Record<string, Voice>;

/** The chord under each note of the opened tune: the first full chords of the piece. */
const OPEN_MIDDLE = 'A3:1.5 A3:.5 D5:2 | B4:1 D5:.5 B4:.5 B4:2 | G4:1.5 G4:.5 E4:1 C4:1 | D4:3 -:1';
const OPEN_LOW = 'D3:1.5 E3:.5 A4:2 | G4:1 A4:.5 G4:.5 G4:2 | D4:1.5 D4:.5 C4:1 G3:1 | A3:3 -:1';

function theme(): Piece {
  const s = new Score(VOICES, 22, [[0, 62], [3, 65], [11, 66], [19, 64], [22, 50]]);
  const first = 3;
  const again = 11;
  s.strike('great', 0, 'X...x...x...', { step: 1, midi: 62, db: -3 });
  s.play('tuba', 0, 'D2:4 D2:4 D2:4', { db: -3 }).play('hum', 0, 'D3:12', { db: -2 });
  s.play('men', 1, 'D3:1.5 E3:.5 A3:4', { db: -6 });
  s.strike('anvil', 0, '....x.......x.x.....x...', { midi: 61, db: -5 });
  // Brass and men, low. The part under the tune keeps to bare fourths and fifths.
  const low = tune(THEME);
  s.play('horns', first, low, { up: -12 }).play('trombones2', first, under(low), { up: -12, db: -2 });
  s.play('hum', first, pads(UNDER_THEME, [0, 1]), { db: 0 }).play('men', first + 4, tune(THEME, 4), { up: -12, db: -2 });
  s.play('tuba', first, basses(UNDER_THEME));
  s.strike('great', first, 'X.......', { times: 8, midi: 62, db: -2 });
  // Everybody, and three gears against each other: every third, fifth and eighth stroke.
  s.play('trumpets', again, low).play('trumpets2', again, under(low)).play('trombones', again, low, { up: -12 });
  s.play('women', again, low, { db: 0 }).play('women2', again, under(low)).play('men', again, low, { up: -12 }).play('men2', again, under(low), { up: -12 });
  s.play('tuba', again, basses(UNDER_THEME), { db: 2 }).play('horns', again, pads(UNDER_THEME, [0, 2]), { db: -4 });
  s.strike('great', again, 'X......x', { times: 8, midi: 64 });
  s.strike('iron', again, 'x..', { times: 21, midi: 61, db: -4 }).strike('anvil', again, 'x....', { times: 12, midi: 62, db: -2 });
  s.play('bell', again, 'D4:4', { db: 0 }).play('bell', again + 4, 'D4:4');
  // The three reaches, men alone. The fourth is not given.
  s.play('men', 19, 'D3:1.5 E3:.5 A3:2 | D3:1.5 E3:.5 C4:2 | D3:1.5 E3:.5 D4:5', { db: -3 });
  s.play('hum', 19, 'D3:4 | E3:4 | D3+G3:4', { db: -1 }).play('tuba', 19, 'D2:4 | A1:4 | G1:4', { db: -3 });
  s.strike('great', 19, 'x...x...x', { step: 1, midi: 62, db: -5 }).strike('anvil', 21, '....x', { midi: 61, db: -6 });
  return {
    id: 'c-theme', direction: 'C', part: 'theme', title: 'The workshop and the choir: opening and title',
    about: 'Brass and a wordless choir carry the tune in bare fourths over a great drum and iron; written to be the largest and hardest of the three.',
    hall: [3.8, 0.36], voices: VOICES, hits: s.hits, seconds: endOf(s.hits) + 3, opens: null,
  };
}

const PLAN = 6;
function round(): Piece {
  const s = new Score(VOICES, PLAN + 24, [[0, 62], [PLAN, 62], [PLAN, 98], [PLAN + 16, 100], [PLAN + 22, 98], [PLAN + 24, 68]]);
  // The shop is still. One horn asks; now and then something settles in the cold iron.
  s.play('horns', 0, tune(ASK), { up: -12, db: -2 });
  s.play('hum', 0, pads(UNDER_ASK, [0, 1]), { swell: [-5, 0] }).play('tuba', 2, basses(UNDER_ASK.slice(2)), { db: -5 });
  s.strike('anvil', 0, '.....x..........x.........x.', { step: 0.5, midi: 61, db: -8 });
  s.strike('great', PLAN - 2, 'o...o...x...x.xx', { midi: 61, swell: [-4, 2] });
  const at = PLAN;
  const chords = [...UNDER_START, ...UNDER_THEME, ...UNDER_OPENED, ...UNDER_TAIL];
  /** Short notes on the root of each chord. */
  const roots = (voice: string, from: number, to: number, pattern: string, up: number, db = 0): void => {
    for (const x of stretches(chords.slice(from, to))) {
      for (let i = 0; i < x.beats * 2; i++) {
        if (pattern[i % 8] !== 'x') continue;
        const beat = x.at + i / 2;
        s.play(voice, at + from + Math.floor(beat / BEATS), `${beat % BEATS ? `-:${beat % BEATS} ` : ''}D2:.5`, { up: midiOf(x.chord.bass) - 38 + up, db: db - (i ? 2 : 0) });
      }
    }
  };
  roots('engine', 0, 20, 'x.xx.xx.', 0);
  roots('belts', 2, 20, 'xxxxxxxx', 12, -1);
  s.strike('great', at, 'X.....x.', { times: 20, midi: 63, db: -1 });
  // Gears of three and five strokes start together in the second bar. After fifteen bars of eight they meet again, on the bar where the note opens.
  s.strike('iron', at + 1, 'x..', { times: 40, midi: 62, db: -3, swell: [-3, 1] });
  s.strike('anvil', at + 1, 'x....', { times: 24, midi: 62, db: -2, swell: [-3, 1] });
  s.strike('snare', at + 4, 'o.oxo.xo', { times: 16, swell: [-4, 1] });
  for (const x of stretches(chords.slice(4, 16))) {
    const bar = at + 4 + Math.floor(x.at / BEATS);
    const gap = x.at % BEATS;
    s.play('stabs', bar, `${gap ? `-:${gap} ` : ''}${x.chord.pad.slice(0, 2).join('+')}:.5${x.beats === 4 ? ` -:1 ${x.chord.pad.slice(0, 2).join('+')}:.5` : ''}`);
  }
  s.play('men', at + 4, '-:4 | -:2 G3:1 A3:1 | G3:1.5 E3:.5 C3:2 | D3:3 -:1', { db: -2 });
  s.play('horns', at + 8, tune(THEME), { up: -12, db: 1 }).play('trombones', at + 8, tune(THEME), { up: -12, db: -1 }).play('trombones2', at + 12, under(tune(THEME, 4)), { up: -12 });
  s.play('men', at + 12, tune(THEME, 4), { up: -12 }).play('women2', at + 12, pads(chords.slice(12, 16), [1, 2]), { up: 12, db: -2 });
  // The fourth reach: the gears meet, and it is a full chord at last.
  const opened = tune(OPENED);
  s.play('trumpets', at + 16, opened, { db: 2 }).play('trumpets2', at + 16, OPEN_MIDDLE, { db: 2 }).play('trombones', at + 16, OPEN_LOW, { up: -12, db: 1 });
  s.play('women', at + 16, opened, { db: 3 }).play('women2', at + 16, OPEN_MIDDLE, { db: 2 }).play('men', at + 16, opened, { up: -12, db: 2 }).play('men2', at + 16, OPEN_LOW, { up: -12, db: 2 });
  s.play('tuba', at + 16, basses(UNDER_OPENED), { db: 2 }).play('bell', at + 16, '-:2 F#4:2 | -:4 | D4:4');
  s.strike('anvil', at + 16, 'X', { midi: 63 }).strike('iron', at + 16, 'X', { midi: 63 });
  // The machines fall back, and the people are left singing.
  s.play('women', at + 20, tune(TAIL), { db: 1, swell: [1, -2] }).play('women2', at + 20, pads(UNDER_TAIL, [1, 2]), { up: 0, db: 0 });
  s.play('men', at + 20, 'A3:2 D3:2 | D3:4 | C3:2 D3:2 | A3:4', { db: -2 }).play('hum', at + 20, pads(UNDER_TAIL, [0, 1]), { db: 1 });
  s.play('tuba', at + 20, basses(UNDER_TAIL), { db: -2 });
  s.strike('great', at + 20, 'x.......x.......x.......x', { midi: 62, db: -4 });
  return {
    id: 'c-round', direction: 'C', part: 'round', title: 'The workshop and the choir: planning, then the round runs',
    about: 'A still workshop wakes into gears of three, five and eight strokes that meet on the bar where the missing note opens; then the machines fall back and the people go on singing.',
    hall: [3, 0.28], voices: VOICES, hits: s.hits, seconds: endOf(s.hits) + 3, opens: s.time((at + 16) * BEATS + 2),
  };
}

export const workshop = (): Piece[] => [theme(), round()];
