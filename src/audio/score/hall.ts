// The hall: what everyone hears alike, whoever they speak for. The title, the Congress and
// the two endings, by the brass, the iron and the choir of the works (see works.ts).
import { REFRAIN, REFRAIN_LOW, REFRAIN_MIDDLE } from './refrain';
import type { Part, Scene } from './scene';
import { basses, COUNTER_OPENED, OPENED, pads, TAIL, THEME, tune, under, UNDER_OPENED, UNDER_TAIL, UNDER_THEME } from './theme';
import { BEATS, Score, type Voice } from './write';
import { OPEN_LOW, OPEN_MIDDLE } from './works';

const sing = { attack: 0.12, release: 0.45, wet: 1.2 } as const;
const brass = { attack: 0.05, release: 0.22 } as const;
const PLAYERS = {
  trumpets: { source: 'set:tp', level: -2, pan: -0.2, ...brass },
  trumpets2: { source: 'set:tp', level: -6, pan: -0.35, ...brass },
  horns: { source: 'set:hnf', level: -3, pan: 0.3, ...brass },
  trombones: { source: 'set:tb', level: -3, pan: 0.15, ...brass },
  trombones2: { source: 'set:tb', level: -5, pan: 0.35, ...brass },
  tuba: { source: 'set:tu', level: -6, pan: 0.05, attack: 0.07, release: 0.25, wet: 0.7 },
  men: { source: 'model:menA', level: -4, pan: 0.1, ...sing },
  men2: { source: 'model:menA', level: -7, pan: 0.3, ...sing },
  hum: { source: 'model:menO', level: -8, pan: 0.15, attack: 0.5, release: 0.9, wet: 1.3 },
  women: { source: 'model:womenA', level: -2, pan: -0.15, ...sing },
  women2: { source: 'model:womenO', level: -6, pan: -0.3, ...sing },
  anvil: { source: 'set:anv', level: -12, pan: -0.55, wet: 1.2 },
  iron: { source: 'set:brk', level: -7, pan: 0.55, wet: 0.9 },
  great: { source: 'set:bd', level: -7, pan: 0, wet: 0.9 },
  bell: { source: 'set:chm', level: -7, pan: -0.25, wet: 1.5 },
} satisfies Record<string, Omit<Voice, 'part'>>;
type Player = keyof typeof PLAYERS;
/** Says who plays in which part. */
const seated = (parts: Readonly<Record<string, readonly Player[]>>): Record<string, Voice> =>
  Object.fromEntries(Object.entries(parts).flatMap(([part, who]) => who.map((id) => [id, { ...PLAYERS[id], part }])));

const ground = (id: string, heard: string): Part => ({ id, cause: 'ground', heard });

/** The theme whole, from far off to everybody, and back. It never gets its last note. */
function theme(voices: Readonly<Record<string, Voice>>, n: number): Score {
  const s = new Score(voices, 24, [[0, 62], [3, 65], [11, 66], [19, 64], [22, 50], [22, 62]], n);
  const first = 3;
  const again = 11;
  s.strike('great', 0, 'X...x...x...', { step: 1, midi: 62, db: -3 });
  s.play('tuba', 0, 'D2:4 D2:4 D2:4', { db: -3 }).play('hum', 0, 'D3:12', { db: -2 });
  s.play('men', 1, 'D3:1.5 E3:.5 A3:4', { db: -6 });
  s.strike('anvil', 0, '....x.......x.x.....x...', { midi: 61, db: -5 });
  // Brass and men, low. The part under the tune keeps to bare fourths and fifths.
  const low = tune(THEME);
  s.play('horns', first, low, { up: -12 }).play('trombones2', first, under(low), { up: -12, db: -2 });
  s.play('hum', first, pads(UNDER_THEME, [0, 1])).play('men', first + 4, tune(THEME, 4), { up: -12, db: -2 });
  s.play('tuba', first, basses(UNDER_THEME));
  s.strike('great', first, 'X.......'.repeat(8), { midi: 62, db: -2 });
  // Everybody, and three gears against each other: every third, fifth and eighth stroke.
  s.play('trumpets', again, low).play('trumpets2', again, under(low)).play('trombones', again, low, { up: -12 });
  s.play('women', again, low).play('women2', again, under(low)).play('men', again, low, { up: -12 }).play('men2', again, under(low), { up: -12 });
  s.play('tuba', again, basses(UNDER_THEME), { db: 2 }).play('horns', again, pads(UNDER_THEME, [0, 2]), { db: -4 });
  s.strike('great', again, 'X......x'.repeat(8), { midi: 64 });
  s.strike('iron', again, 'x..'.repeat(21), { midi: 61, db: -2 }).strike('anvil', again, 'x....'.repeat(12), { midi: 62, db: 1 });
  s.play('bell', again, 'D4:4').play('bell', again + 4, 'D4:4');
  // The three reaches, men alone. The fourth is not given.
  s.play('men', 19, 'D3:1.5 E3:.5 A3:2 | D3:1.5 E3:.5 C4:2 | D3:1.5 E3:.5 D4:5', { db: -3 });
  s.play('hum', 19, 'D3:4 | E3:4 | D3+G3:4', { db: -1 }).play('tuba', 19, 'D2:4 | A1:4 | G1:4', { db: -3 });
  s.strike('great', 19, 'x...x...x', { step: 1, midi: 62, db: -5 }).strike('anvil', 21, '....x', { midi: 61, db: -6 });
  return s;
}

/** Bars at which the theme is cut into sections, so that whoever is late can still come in. */
const CUTS = [0, 3, 7, 11, 15, 19] as const;
const titleVoices = seated({
  brass: ['horns', 'trumpets', 'trumpets2', 'trombones', 'trombones2', 'tuba'], iron: ['great', 'anvil', 'iron', 'bell'], men: ['hum', 'men', 'men2'], women: ['women', 'women2'],
});
/** It begins while the game is loading, over the Earth, and runs on into the title. */
export const title: Scene = {
  id: 'title', gain: 3.5, wet: 0.36, free: false, voices: titleVoices, form: CUTS.length,
  parts: [
    ground('brass', 'brass, the tune in bare fourths and fifths'), ground('iron', 'a great drum, an anvil and brake drums, turning at different lengths'),
    ground('men', 'men singing without words'), ground('women', 'women, when everybody has the tune'),
  ],
  write(n) {
    const s = theme(titleVoices, Math.floor(n / CUTS.length));
    const from = CUTS[n % CUTS.length]!;
    const to = CUTS[(n % CUTS.length) + 1] ?? s.bars;
    const start = s.time(from * BEATS);
    return {
      bars: to - from, time: (beat) => s.time(from * BEATS + beat) - start,
      hits: s.hits.filter((h) => h.beat >= from * BEATS && h.beat < to * BEATS).map((h) => ({ ...h, beat: h.beat - from * BEATS, at: Math.max(0, h.at - start) })),
    };
  },
};

interface Speech { floor: readonly string[]; speaker?: string; reply?: string; hall?: string; ease?: string }
/** Ten speeches of four bars. Somebody calls, somebody answers, and there is time between. */
const SPEECHES: readonly Speech[] = [
  { floor: ['D', 'D', 'C', 'D'], speaker: 'D4:1.5 E4:.5 A4:2 | G4:1 E4:3 | -:4 | -:4', hall: '-:4 | -:4 | C4+E4:4 | D4+A4:3 -:1' },
  { floor: ['D', 'G', 'C', 'D'], speaker: '-:4 | -:4 | D4:1 E4:1 G4:1 E4:1 | D4:3 -:1', reply: 'D5:1.5 C5:.5 A4:2 | G4:3 -:1', ease: '-:4 | -:4 | C4:1 G4:1 E4:1 G4:1 | D4:4' },
  { floor: ['Am', 'C', 'G', 'D7'], speaker: 'D4:1.5 E4:.5 C5:2 | A4:1 G4:1 E4:2 | -:4 | -:4', reply: '-:4 | -:4 | G4:1.5 A4:.5 C5:1 A4:1 | G4:3 -:1' },
  { floor: ['D', 'D', 'D', 'D'], hall: 'D4+A4:4 | -:4 | C4+G4:4 | -:4' },
  { floor: ['G', 'Am', 'C', 'D'], speaker: 'D4:1.5 E4:.5 D5:2 | C5:1 A4:3 | -:4 | -:4', reply: '-:4 | -:4 | E4:1.5 G4:.5 A4:1 G4:1 | D4:3 -:1', hall: '-:4 | -:4 | C4+E4:4 | D4+A4:4' },
  { floor: ['C', 'G', 'D', 'D'], reply: 'E4:1 G4:1 C5:2 | A4:1.5 G4:.5 D4:2 | -:4 | -:4', ease: 'E4:1 G4:1 C4:1 G4:1 | D4:1 A4:1 G4:2 | -:4 | -:4' },
  { floor: ['D', 'C', 'Am', 'C'], speaker: 'A4:1.5 G4:.5 E4:2 | G4:1.5 E4:.5 C4:2 | -:4 | D4:1.5 E4:.5 G4:2' },
  { floor: ['G', 'G', 'Am', 'D7'], speaker: 'A4:2 G4:2 | -:4 | -:4 | -:4', reply: '-:4 | D4:1.5 E4:.5 A4:2 | C5:1 A4:3 | -:4', hall: '-:4 | -:4 | C4+G4:4 | C4+A4:3 -:1' },
  { floor: ['C', 'C', 'D', 'D'], hall: 'C4+E4:4 | C4+G4:4 | D4+A4:4 | -:4', ease: '-:4 | C4:1 E4:1 G4:1 E4:1 | D4:1 A4:3 | -:4' },
  { floor: ['Am', 'G', 'C', 'D'], speaker: '-:4 | -:4 | G4:1.5 A4:.5 E4:1 C4:1 | D4:3 -:1', reply: 'C5:1.5 A4:.5 E4:2 | G4:1 A4:1 D4:2 | -:4 | -:4' },
];

const congressVoices = {
  hum: { ...PLAYERS.hum, part: 'floor' }, horns: { ...PLAYERS.horns, part: 'speaker', level: 0 }, women2: { ...PLAYERS.women2, part: 'reply', level: -2 },
  great: { ...PLAYERS.great, part: 'clock', level: -9 }, men: { ...PLAYERS.men, part: 'hall', level: -6 }, women: { ...PLAYERS.women, part: 'hall', level: -5 },
  bell: { ...PLAYERS.bell, part: 'marks', level: -9 }, tuba: { ...PLAYERS.tuba, part: 'given' }, trombones: { ...PLAYERS.trombones, part: 'ease', level: -7 },
} satisfies Record<string, Voice>;
export const congress: Scene = {
  id: 'congress', gain: 4.5, wet: 0.4, free: false, voices: congressVoices, form: SPEECHES.length,
  parts: [
    ground('floor', 'men, mouths nearly closed: the hall itself'), ground('speaker', 'horns: somebody speaks'), ground('reply', 'women who answer from the other side'),
    ground('clock', 'a great drum, two strokes a bar'), ground('hall', 'the hall joins in on an open vowel'),
    { id: 'marks', cause: 'kit', heard: 'if a kit is in use: a bell at the head of each speech' },
    { id: 'given', cause: 'order', heard: 'if an order is given freely: a tuba under the hall' },
    { id: 'ease', cause: 'shift', heard: 'if a shift was given back: trombones, lightly' },
  ],
  write(n) {
    const s = new Score(congressVoices, 4, [[0, 72]], n);
    const p = SPEECHES[n % SPEECHES.length]!;
    s.play('hum', 0, pads(p.floor, [0, 1])).play('tuba', 0, basses(p.floor));
    for (let i = 0; i < 4; i++) s.strike('great', i, i === 3 && n % 2 ? 'X...o.o.' : 'X...o...', { midi: 62 });
    if (p.speaker) s.play('horns', 0, p.speaker, { up: -12 });
    if (p.reply) s.play('women2', 0, p.reply);
    if (p.hall) s.play('women', 0, p.hall).play('men', 0, p.hall, { up: -12 });
    if (p.ease) s.play('trombones', 0, p.ease, { up: -12 });
    s.play('bell', 0, 'D4:4');
    return s;
  },
};

const wonVoices = seated({
  choir: ['women', 'women2', 'men', 'men2', 'hum'], brass: ['trumpets', 'trumpets2', 'trombones', 'tuba', 'horns'], iron: ['great', 'bell', 'anvil', 'iron'],
});
/** The arrival, the refrain of The Internationale, once, and sections that go round after it for as long as anyone stays. */
const ARRIVAL = 2;
const SONG_ENDS = ARRIVAL + REFRAIN.length;
const AFTER = 4;
export const won: Scene = {
  id: 'won', gain: 3.5, wet: 0.4, free: false, voices: wonVoices, form: SONG_ENDS + AFTER,
  parts: [ground('choir', 'everybody: the tune to its last note, then the refrain of The Internationale, once'), ground('brass', 'the brass, in full chords'), ground('iron', 'the great drum, one bell, and the iron that stops')],
  write(n) {
    const song = n >= ARRIVAL && n < SONG_ENDS ? n - ARRIVAL : null;
    const s = new Score(wonVoices, song === null ? 4 : 2, [[0, n === 0 ? 70 : song === null ? 64 : 76]], n);
    if (n === 0) {
      const high = tune(OPENED);
      s.play('trumpets', 0, high).play('trumpets2', 0, OPEN_MIDDLE, { db: 2 }).play('trombones', 0, OPEN_LOW, { up: -12 });
      s.play('women', 0, high, { db: 2 }).play('women2', 0, OPEN_MIDDLE, { db: 1 }).play('men', 0, high, { up: -12, db: 1 }).play('men2', 0, OPEN_LOW, { up: -12, db: 1 });
      s.play('tuba', 0, basses(UNDER_OPENED), { db: 1 }).play('bell', 0, 'D4:2 F#4:2 | -:4 | D4:4');
      s.strike('great', 0, 'X.......X.......X.......X', { midi: 64 }).strike('anvil', 0, 'X', { midi: 63 }).strike('iron', 0, 'X', { midi: 63 });
    } else if (n === 1) {
      // The machines stop. The people are left singing.
      s.play('women', 0, tune(TAIL)).play('women2', 0, pads(UNDER_TAIL, [1, 2])).play('men', 0, 'A3:2 D3:2 | D3:4 | C3:2 D3:2 | A3:4', { db: -2 }).play('hum', 0, pads(UNDER_TAIL, [0, 1]));
      s.play('tuba', 0, basses(UNDER_TAIL), { db: -3 }).strike('great', 0, 'x.......x.......x.......x', { midi: 62, db: -4 });
    } else if (song !== null) {
      // Men begin it, low. From the second time the line comes, everyone.
      const line = REFRAIN[song]!;
      const all = song >= 5;
      s.play('men', 0, line, { up: all ? -12 : 0, db: all ? 0 : 2 }).play('hum', 0, REFRAIN_LOW[song]!).strike('great', 0, 'x...x...x...x...', { midi: all ? 63 : 62, db: all ? 0 : -6 });
      if (song === 4) s.play('women', 0, '-:4 | -:3 F#4:.5 E4:.5');
      if (all) {
        s.play('women', 0, line, { db: 2 }).play('trumpets', 0, line, { db: -1 }).play('women2', 0, REFRAIN_MIDDLE[song - 5]!).play('trombones', 0, REFRAIN_LOW[song]!, { db: -1 });
        s.play('tuba', 0, REFRAIN_LOW[song]!.replace(/\+[A-G]#?\d/g, ''), { up: -12 });
      }
    } else {
      // And it goes on, quietly, for as long as anyone stays.
      const at = (n - SONG_ENDS) % AFTER;
      const chords = at === 1 ? UNDER_OPENED : UNDER_TAIL;
      s.play('hum', 0, pads(chords, [0, 1]), { db: -2 });
      if (at === 0) s.play('women2', 0, tune(COUNTER_OPENED));
      if (at === 1) s.play('men', 0, tune(OPENED), { up: -12, db: -4 }).play('women2', 0, pads(chords, [2]), { db: -4 });
      if (at === 2) s.play('horns', 0, '-:4 | D4:1.5 E4:.5 F#4:2 | -:4 | D4:4', { up: -12, db: -4 }).play('bell', 0, '-:4 | -:4 | -:4 | D4:4', { db: -5 });
      if (at === 3) s.play('women2', 0, tune(TAIL), { db: -3 }).play('tuba', 0, basses(chords), { db: -6 });
    }
    return s;
  },
};

const lostVoices = { hum: { ...PLAYERS.hum, part: 'floor' }, trombones: { ...PLAYERS.trombones, part: 'speaker' }, great: { ...PLAYERS.great, part: 'speaker', level: -10 } } satisfies Record<string, Voice>;
/** The first call, and it does not reach. Then the record is left to be read. */
const LOST: readonly (string | null)[] = ['D4:1.5 E4:.5 -:2 | -:4 | -:4 | C4:2 A3:2', null, '-:4 | D4:1.5 E4:.5 -:2 | -:4 | -:4', null, '-:4 | -:4 | A3:2 C4:1 A3:1 | G3:4'];
export const lost: Scene = {
  id: 'lost', gain: 4, wet: 0.45, free: true, voices: lostVoices, form: LOST.length,
  parts: [ground('floor', 'men, mouths nearly closed'), ground('speaker', 'one trombone that begins and does not reach')],
  write(n) {
    const s = new Score(lostVoices, 4, [[0, 58]], n);
    const text = LOST[n % LOST.length];
    if (text) s.play('trombones', 0, text, { up: -12 }).strike('great', 0, 'x', { midi: 61 });
    if (n % 2 === 0) s.play('hum', 0, pads(['Am', 'G'], [0]), { db: -2 });
    return s;
  },
};

