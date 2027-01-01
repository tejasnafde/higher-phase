// The junction: steel and string, with the steel and the pulse leading. Modelled as the
// plain is. Steel bars have the tune, and the wood keeps the gait of wheels over rail joints:
// two and two, and a gap.
import { scenesOf, type Band } from './band';
import { HARD_BASS, patternOf, rooted, turned } from './form';
import { drums, drumsAnnounce, slid } from './plain';
import { OPENED, pads, tune } from './theme';
import type { Voice } from './write';

const FIGURES = [
  ['L...c...L...c...', 'L...c...L..cc...'],
  ['L..hc...L.L.c.h.', 'L..hc.h.L...c.hc', 'L.L.c..hL.L.c...'],
  ['B.hcL.hcB.LhL.hc', 'B.hcL.hcB.hcLLhc', 'BchcL.hcB.LhL.Lh'],
] as const;
const RAILS = ['xx..xx..xx..xx..', 'xx..xx..xx..xxx.', 'xx...xx.xx...xx.'] as const;

const steel = { source: 'model:bar', wet: 1.1 } as const;
const voices = {
  string: { part: 'bass', source: 'model:wire', level: -5, pan: -0.1, wet: 0.4 },
  low: { part: 'pulse', source: 'model:skinLow', level: -3, pan: 0, wet: 0.4 },
  high: { part: 'pulse', source: 'model:skinHigh', level: -6, pan: 0.12 },
  dry: { part: 'pulse', source: 'model:skinDry', level: -6, pan: 0.12 },
  low3: { part: 'fill', source: 'model:skinLow', level: -3, pan: 0, wet: 0.4 },
  high3: { part: 'fill', source: 'model:skinHigh', level: -5, pan: 0.12 },
  dry3: { part: 'fill', source: 'model:skinDry', level: -5, pan: 0.12 },
  bars: { part: 'lead', level: 0, pan: 0.2, ...steel },
  low2: { part: 'lead', level: -5, pan: 0.05, source: 'model:wire' },
  turn: { part: 'kit1', level: -10, pan: -0.45, ...steel },
  hum: { part: 'order1', source: 'model:voicesU', level: -10, pan: 0, attack: 0.5, release: 0.9, wet: 1.3 },
  reed: { part: 'shift1', source: 'model:reed', level: -7, pan: 0.45, attack: 0.07, release: 0.2, bright: 3000 },
  rails: { part: 'kit2', source: 'model:wood', level: -8, pan: -0.35 },
  pipe: { part: 'shift2', source: 'model:pipe', level: -6, pan: 0.3, attack: 0.09, release: 0.25, wet: 1.2 },
  drive: { part: 'kit3', source: 'model:wire', level: -8, pan: 0.35, wet: 0.5 },
  people: { part: 'order2', source: 'model:voicesA', level: -8, pan: 0, attack: 0.3, release: 0.7, wet: 1.2 },
  bow: { part: 'shift3', source: 'model:bowed', level: -4, pan: -0.25, attack: 0.1, release: 0.3, bright: 5200 },
  plate: { part: 'kit4', source: 'model:plate', level: -7, pan: -0.5, wet: 1.8 },
  bow2: { part: 'win', source: 'model:bowed', level: -2, pan: -0.3, attack: 0.1, release: 0.3, bright: 5200 },
  all: { part: 'win', source: 'model:voicesA', level: -6, pan: 0, attack: 0.25, release: 0.8, wet: 1.2 },
} satisfies Record<string, Voice>;

const band: Band<keyof typeof voices> = {
  key: 'junction', wet: 0.28,
  round: {
    bpm: 108, gain: 4.5, voices,
    heard: {
      bass: 'a low steel string, striding', pulse: 'a tuned pair of drums, in front', lead: 'steel bars with the tune, a plucked string under them',
      kit1: 'more bars, turning over', order1: 'a few people humming', shift1: 'a small box of metal reeds that answers', kit2: 'wood: wheels over rail joints',
      shift2: 'a wooden pipe with a tune of its own', kit3: 'a string that never stops', order2: 'the people again, mouths open', shift3: 'a bowed string beside the tune',
      kit4: 'a hanging steel plate', win: 'bow and people with the fourth reach', fill: 'one drum figure three times over: somebody is about to join',
    },
    write(s, bar, p, n, mood) {
      rooted(s, 'string', bar, p.chords, mood === 'hard' ? HARD_BASS[n % HARD_BASS.length]! : patternOf([[[0, 0], [1, 7], [2, 12], [3, 7]], [[0, 0], [1.5, 0], [2, 7], [3, 12]], [[0, 0], [1, 12], [2.5, 7], [3, 7]]], n), { len: 1 });
      for (const half of [0, 2]) drums(s, bar + half, patternOf(FIGURES[p.drive], n + half), mood === 'hard' ? -5 : 0);
      drumsAnnounce(s, bar + 2);
      if (p.lead) s.play('bars', bar, p.lead, { db: mood === 'win' ? 1 : 0 }).play('low2', bar, p.lead, { up: -12 });
      turned(s, 'turn', bar, p.chords, patternOf([[[0, 1, 0.5], [0.5, 2, 0.5], [1.5, 0, 0.5], [2, 1, 0.5], [3, 2, 0.5], [3.5, 0, 0.5]], [[0.5, 1, 0.5], [1, 0, 0.5], [2, 2, 0.5], [2.5, 1, 0.5], [3.5, 0, 0.5]]] as const, n), { up: 12 });
      s.play('hum', bar, pads(p.chords, [0, 1]));
      if (p.answer) s.play('reed', bar, p.answer);
      for (const half of [0, 2]) s.strike('rails', bar + half, patternOf(RAILS, n + half), { midi: half ? 74 : 79 });
      if (p.counter) s.play('pipe', bar, p.counter, { up: 12 });
      rooted(s, 'drive', bar, p.chords, [[0, 12], [0.5, 12], [1, 19], [1.5, 12], [2, 12], [2.5, 19], [3, 12], [3.5, 12]], { len: 0.5 });
      if (n % 3) s.play('people', bar, pads(p.chords, [1, 2]));
      if (p.both && p.lead) s.play('bow', bar, slid(p.lead), { up: -12 });
      s.strike('plate', bar, n % 2 ? 'x.x.' : 'x..x', { step: 4, midi: n % 2 ? 74 : 69 });
      if (mood === 'win') {
        if (p.lead) s.play('bow2', bar, slid(p.lead));
        s.play('all', bar, pads(p.chords));
      }
    },
  },
  plan: {
    bpm: 64, gain: 1.5,
    voices: {
      plate: { part: 'floor', source: 'model:plate', level: -9, pan: -0.4, wet: 1.6 },
      string: { part: 'floor', source: 'model:wire', level: -5, pan: -0.05, wet: 0.7 },
      bars: { part: 'ask', level: 0, pan: 0.2, ...steel, wet: 1.4 },
      hum: { part: 'order1', source: 'model:voicesU', level: -10, pan: 0, attack: 0.9, release: 1.1, wet: 1.3 },
      reed: { part: 'shift1', source: 'model:reed', level: -8, pan: 0.45, attack: 0.07, release: 0.25, bright: 3000 },
      bow: { part: 'win', source: 'model:bowed', level: -2, pan: -0.25, attack: 0.12, release: 0.3, bright: 5200 },
      all: { part: 'win', source: 'model:voicesU', level: -7, pan: 0, attack: 0.6, release: 1, wet: 1.3 },
    },
    heard: { floor: 'a low string and a steel plate, left to ring', ask: 'steel bars, asking', order1: 'people humming', shift1: 'the reeds, answering', win: 'bow and people with the fourth reach' },
    floor: (s, bar, n) => void (n % 2 ? s.play('string', bar, 'D2:4') : s.play('string', bar, 'D2:4').strike('plate', bar, 'x', { midi: 74 })),
    ask: (s, bar, text) => void s.play('bars', bar, text),
    under: (s, bar, chords) => void s.play('hum', bar, pads(chords, [0, 1])),
    reply: (s, bar, text) => void s.play('reed', bar, text),
    win: (s) => void s.play('bars', 0, tune(OPENED)).play('bow', 0, slid(tune(OPENED)), { up: -12 }).play('all', 0, pads(['D/DM', 'Em', 'GM/C', 'DM'], [0, 1])).play('string', 0, 'D2:4 E2:4 G2:4 D2:4'),
  },
};

export const junction = scenesOf(band);
