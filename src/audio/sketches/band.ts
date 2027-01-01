// Direction B: the club band. Recordings of real players (VSCO 2 CE and VCSL, CC0): a
// piano, a clarinet, strings, a horn, a flute, a hand drum. The size of band that could
// rehearse in the hall of a works or a village. It thinks in chords and second tunes.
import { ASK, basses, COUNTER, COUNTER_OPENED, OPENED, over, pads, stretches, TAIL, THEME, tune, UNDER_ASK, UNDER_OPENED, UNDER_START, UNDER_TAIL, UNDER_THEME } from './theme';
import { BEATS, endOf, midiOf, Score, type Piece, type Voice } from './write';

const VOICES = {
  clarinet: { source: 'set:cl', level: 0, pan: -0.15, attack: 0.05, release: 0.22, heard: 'a clarinet' },
  violin: { source: 'set:vln', level: 2, pan: -0.3, attack: 0.07, release: 0.28, heard: 'one violin' },
  violins: { source: 'set:vns', level: 3, pan: -0.35, attack: 0.1, release: 0.35, heard: 'a section of violins' },
  violas: { source: 'set:vla', level: -10, pan: 0.2, attack: 0.25, release: 0.5, heard: 'violas, holding the inside of the chords' },
  cellos: { source: 'set:vc', level: -9, pan: 0.35, attack: 0.2, release: 0.5, heard: 'cellos' },
  bounce: { source: 'set:vcs', level: -9, pan: 0.3, heard: 'cellos with a bouncing bow' },
  singing: { source: 'set:vc', level: -6, pan: 0.3, attack: 0.09, release: 0.3, wet: 1.1, heard: 'cellos with a tune of their own' },
  horn: { source: 'set:hn', level: -10, pan: 0.15, attack: 0.07, release: 0.3, wet: 1.5, heard: 'a horn, holding' },
  flute: { source: 'set:fl', level: -6, pan: -0.05, attack: 0.05, release: 0.2, wet: 1.2, heard: 'a flute that fills the gaps' },
  piano: { source: 'set:pno', level: -5, pan: 0.05, wet: 0.8, heard: 'an upright piano' },
  bass: { source: 'set:cbp', level: -5, pan: 0.1, wet: 0.4, heard: 'a plucked double bass' },
  drum: { source: 'set:fd', level: -5, pan: 0.05, wet: 0.7, heard: 'a hand drum' },
  glass: { source: 'set:glk', level: -10, pan: -0.4, wet: 1.5, heard: 'a few small steel bars' },
} satisfies Record<string, Voice>;

/** The left hand and the right, broken over the bar. */
const broken = (bars: readonly string[]): string =>
  over(bars, (c, beats) => {
    const low = nameUp(c.bass);
    const notes = [low, c.pad[0], c.pad[1], c.pad[2], c.pad[1], c.pad[2], c.pad[1], c.pad[0]];
    return notes.slice(0, beats * 2).map((n) => `${n}:.5`).join(' ');
  });
/** Bass notes too deep for an upright go up an octave. */
const nameUp = (name: string): string => (midiOf(name) < 36 ? name.replace(/\d/, (d) => String(Number(d) + 1)) : name);
/** Three, three and two: the chord struck on each. */
const driven = (bars: readonly string[]): string =>
  over(bars, (c, beats) => (beats === 4
    ? `${c.pad.join('+')}:1 ${c.pad[1]}:.5 ${c.pad.join('+')}:1 ${c.pad[1]}:.5 ${c.pad.join('+')}:.5 ${c.pad[1]}:.5`
    : `${c.pad.join('+')}:1 ${c.pad[1]}:.5 ${c.pad.join('+')}:.5`));
function walk(s: Score, bar: number, bars: readonly string[]): void {
  for (const x of stretches(bars)) {
    const root = midiOf(x.chord.bass);
    for (const [beat, up] of (x.beats === 4 ? [[0, 0], [1.5, 7], [3, 0]] : [[0, 0], [1.5, 0]]) as [number, number][]) {
      const at = x.at + beat;
      s.play('bass', bar + Math.floor(at / BEATS), `${at % BEATS ? `-:${at % BEATS} ` : ''}D2:1`, { up: root + up - 38, db: beat ? -3 : 0 });
    }
  }
}

function theme(): Piece {
  const s = new Score(VOICES, 22, [[0, 58], [2, 66], [5.5, 67], [6, 62], [6, 67], [9.5, 66], [10, 58], [10, 69], [17, 69], [18, 60], [18, 64], [20, 60], [22, 46]]);
  s.play('piano', 0, 'D2+A2+D3:4 | D4:1.5 E4:.5 A4:2', { db: -3 }).play('cellos', 0, 'D2+A2:4 | D2+A2:4', { db: -2 });
  // A clarinet, and the strings under it.
  s.play('clarinet', 2, tune(THEME), { legato: 1.02 });
  s.play('violas', 2, pads(UNDER_THEME, [1]), { swell: [-2, 1] }).play('cellos', 2, pads(UNDER_THEME, [0]), { swell: [-2, 1], db: -1 });
  s.play('piano', 2, over(UNDER_THEME, (c, beats) => `${nameUp(c.bass)}+${c.pad[0]}+${c.pad[1]}:${beats}`), { db: -5, lag: 0.02 });
  s.play('flute', 5, '-:1 D5:.5 E5:.5 G5:1 A5:1', { db: -3 });
  // The whole band. The cellos move while the tune holds.
  s.play('violins', 10, tune(THEME), { legato: 1.03, swell: [-1, 1] }).play('clarinet', 10, tune(THEME), { db: -7 });
  s.play('singing', 10, tune(COUNTER), { legato: 1.02, swell: [-2, 1] }).play('horn', 14, pads(UNDER_THEME.slice(4), [0]), { db: -3, swell: [-3, 1] });
  s.play('piano', 10, broken(UNDER_THEME), { db: -3, swell: [-2, 1] });
  s.play('violas', 10, pads(UNDER_THEME, [1, 2]), { db: 1 }).play('cellos', 10, basses(UNDER_THEME).replaceAll('A1', 'A2').replaceAll('G1', 'G2'), { db: 2 });
  walk(s, 10, UNDER_THEME);
  s.play('flute', 13, '-:1 D5:.5 E5:.5 G5:1 A5:1').play('flute', 17, '-:1 A4:.5 C5:.5 D5:1 E5:1');
  s.play('glass', 14, '-:2 D6:2', { db: 2 });
  // The three reaches, each by someone else. The fourth is not given.
  s.play('clarinet', 18, 'D4:1.5 E4:.5 A4:2', { db: -3 }).play('horn', 19, 'D4:1.5 E4:.5 C5:2', { db: 0, up: -12 });
  s.play('violin', 20, 'D4:1.5 E4:.5 D5:4', { db: -2 });
  s.play('cellos', 18, 'D2+A2:4 | A2+E3:4 | G2+D3:4 | D2+A2:4', { db: 0 }).play('violas', 18, 'A3:4 | G3:4 | A3:4 | A3:4');
  s.play('piano', 18, 'D2+D3:4 A2+E3:4 G2+D3:4 D2+A2+D3:4', { db: -4 });
  return {
    id: 'b-theme', direction: 'B', part: 'theme', title: 'The club band: opening and title',
    about: 'Recorded players: a clarinet sings the tune over quiet strings, then the whole band takes it while the cellos answer; written to be the warmest of the three.',
    hall: [2, 0.26], voices: VOICES, hits: s.hits, seconds: endOf(s.hits) + 3, opens: null,
  };
}

const PLAN = 6;
function round(): Piece {
  const s = new Score(VOICES, PLAN + 24, [[0, 60], [1.6, 64], [2, 56], [2, 63], [3.7, 64], [4, 58], [4, 64], [PLAN - 0.3, 54], [PLAN, 54], [PLAN, 100], [PLAN + 16, 103], [PLAN + 22, 102], [PLAN + 24, 70]]);
  s.play('piano', 0, tune(ASK), { db: 4 }).play('piano', 0, over(UNDER_ASK, (c, beats) => `${nameUp(c.bass)}+${c.pad[0]}+${c.pad[1]}:${beats}`), { db: -1, lag: 0.03 });
  s.play('clarinet', 1, '-:2 G4:1 E4:1 | -:4 | -:2 A4:1 G4:1', { db: -5, lag: 0.5 });
  s.play('cellos', 2, pads(UNDER_ASK.slice(2), [0]), { swell: [-4, 1] }).play('violas', 4, pads(UNDER_ASK.slice(4), [1]), { db: -1 });
  const at = PLAN;
  const chords = [...UNDER_START, ...UNDER_THEME, ...UNDER_OPENED, ...UNDER_TAIL];
  s.play('piano', at, driven(chords.slice(0, 22)), { db: -4, swell: [-2, 2] });
  walk(s, at + 2, chords.slice(2, 22));
  s.strike('drum', at + 2, 'X..o..x.', { times: 2, midi: 61 }).strike('drum', at + 4, 'X..x..x.', { times: 17, midi: 61 });
  s.strike('drum', at + 4, '..o..o.x', { times: 16, midi: 62 }).strike('drum', at + 12, '.x.o.x.o', { times: 9, midi: 63, db: -3 });
  s.play('bounce', at + 4, over(chords.slice(4, 20), (c, beats) => Array.from({ length: beats }, () => `-:.5 ${c.pad[0]}:.5`).join(' ')), { swell: [-3, 1] });
  s.play('clarinet', at + 4, '-:4 | -:2 G4:1 A4:1 | G4:1.5 E4:.5 C4:2 | D4:3 -:1', { db: -3 });
  // The tune: one violin, then the cellos beside it.
  s.play('violin', at + 8, tune(THEME), { legato: 1.02, db: 1 }).play('clarinet', at + 12, tune(THEME, 4), { db: -4 });
  s.play('singing', at + 11, tune(COUNTER, 3), { db: 0, swell: [-2, 1] });
  s.play('violas', at + 8, pads(chords.slice(8, 24), [1, 2]), { swell: [-2, 2] });
  s.play('flute', at + 11, '-:1 D5:.5 E5:.5 G5:1 A5:1');
  // The fourth reach.
  s.play('violins', at + 16, tune(OPENED), { db: 3, legato: 1.03 }).play('violin', at + 16, tune(OPENED), { db: -2 }).play('flute', at + 16, tune(OPENED), { db: 0 });
  s.play('singing', at + 16, tune(COUNTER_OPENED), { db: 2 }).play('horn', at + 16, pads(UNDER_OPENED, [0]), { db: 2 });
  s.play('cellos', at + 16, basses([...UNDER_OPENED, ...UNDER_TAIL]).replaceAll('G1', 'G2'), { db: 2 });
  s.play('glass', at + 16, '-:2 F#6:2 | E6:2 D6:2 | -:4 | F#6:4', { db: 2 });
  s.play('violins', at + 20, tune(TAIL, 0, 2), { db: 0 }).play('clarinet', at + 22, tune(TAIL, 2), { db: 0 }).play('singing', at + 20, 'A3:2 D4:2 | D4:4 | E4:2 D4:2 | A3:4', { db: -2 });
  s.play('piano', at + 22, 'C3+G3+E4:2 D3+A3+D4:2 | D2+A2+D3+F#3:4', { db: -2 });
  return {
    id: 'b-round', direction: 'B', part: 'round', title: 'The club band: planning, then the round runs',
    about: 'A piano thinks aloud while the clock stands still; then bass, hand drum and bouncing bows set it moving, a violin has the tune, and the full band opens the missing note.',
    hall: [1.7, 0.22], voices: VOICES, hits: s.hits, seconds: endOf(s.hits) + 2.5, opens: s.time((at + 16) * BEATS + 2),
  };
}

export const band = (): Piece[] => [theme(), round()];
