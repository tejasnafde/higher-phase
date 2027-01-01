// What every delegation's band has in common: the parts and what they stand for, and how
// its two scenes, the round and the planning, are put together.
import { FORM, passages, type Passage } from './form';
import type { Mood, Part, Scene, SeatKey } from './scene';
import { ASK, tune } from './theme';
import { Score, type Voice } from './write';

/** Parts of a round in the order they enter; they leave from the other end. A cause has the same place in every band. */
export const ROUND_PARTS = [
  ['bass', 'ground'], ['lead', 'ground'], ['pulse', 'ground'], ['kit1', 'kit'], ['order1', 'order'], ['shift1', 'shift'],
  ['kit2', 'kit'], ['shift2', 'shift'], ['kit3', 'kit'], ['order2', 'order'], ['shift3', 'shift'], ['kit4', 'kit'], ['win', 'win'], ['fill', 'fill'],
] as const;
type RoundPart = (typeof ROUND_PARTS)[number][0];
export const PLAN_PARTS = [['ask', 'ground'], ['floor', 'ground'], ['order1', 'order'], ['shift1', 'shift'], ['win', 'win']] as const;
type PlanPart = (typeof PLAN_PARTS)[number][0];

export interface Band<V extends string> {
  key: SeatKey;
  wet: number;
  round: {
    bpm: number;
    gain: number;
    voices: Readonly<Record<V, Voice>>;
    heard: Readonly<Record<RoundPart, string>>;
    /** Writes four bars. `n` counts sections since the round's music began. */
    write(s: Score, bar: number, p: Passage, n: number, mood: Mood): void;
  };
  plan: {
    bpm: number;
    gain: number;
    voices: Readonly<Record<string, Voice>>;
    heard: Readonly<Record<PlanPart, string>>;
    /** One low note to think over, at a bar. */
    floor(s: Score, bar: number, n: number): void;
    /** A question. */
    ask(s: Score, bar: number, text: string): void;
    /** People who give freely, under it. */
    under(s: Score, bar: number, chords: readonly string[]): void;
    /** Somebody with time to answer. */
    reply(s: Score, bar: number, text: string): void;
    /** The fourth reach, unhurried: four bars. */
    win(s: Score): void;
  };
}

const named = (list: readonly (readonly [string, Part['cause']])[], heard: Readonly<Record<string, string>>): Part[] =>
  list.map(([id, cause]) => ({ id, cause, heard: heard[id]! }));

interface Thought { floor: readonly number[]; ask?: string; under?: readonly string[]; reply?: string }
/** Planning, ten thoughts of four bars. More than half of it is silence, and two of them are nothing else. */
const THOUGHTS: readonly Thought[] = [
  { floor: [0], ask: tune(ASK, 0, 1), reply: '-:4 | -:2 G4:1 E4:1' },
  { floor: [2], under: ['D', 'D'] },
  { floor: [0], ask: tune(ASK, 2, 3), reply: '-:4 | -:2 A4:1 G4:1' },
  { floor: [0], ask: tune(ASK, 4, 6), under: ['Am', 'D7'] },
  { floor: [] },
  { floor: [1], ask: '-:4 | A4:2 G4:1 E4:1 | D4:4' },
  { floor: [0], under: ['C', 'D'], reply: 'C5:1.5 A4:.5 G4:2 | -:4 | E4:2 D4:2' },
  { floor: [] },
  { floor: [0], ask: 'A4:1.5 G4:.5 D4:2', under: ['G', 'D'] },
  { floor: [3], reply: '-:4 | D4:1.5 E4:.5 G4:2' },
];
/** The same once the missing note has been won. */
const OPEN_THOUGHTS: Readonly<Record<number, Thought>> = {
  3: { floor: [0], ask: 'D4:1.5 E4:.5 F#4:2 | A4:3 -:1', under: ['DM', 'GM'] },
  8: { floor: [0], ask: 'A4:1.5 G4:.5 F#4:2', under: ['G', 'DM'] },
};
const HARD_THOUGHTS: readonly Thought[] = [{ floor: [0], ask: 'D4:1.5 E4:.5 -:2' }, { floor: [] }, { floor: [1], under: ['Am', 'Am'] }, { floor: [] }];

export function scenesOf<V extends string>(b: Band<V>): { round: Scene; plan: Scene } {
  const { round, plan } = b;
  return {
    round: {
      id: `${b.key}:round`, gain: round.gain, wet: b.wet, free: false, voices: round.voices, form: FORM.length, parts: named(ROUND_PARTS, round.heard),
      write(n, mood) {
        const list = passages(n, mood);
        const s = new Score(round.voices, list.length * 4, [[0, round.bpm]], n);
        for (const [i, p] of list.entries()) round.write(s, i * 4, p, n + i, mood);
        return s;
      },
    },
    plan: {
      id: `${b.key}:plan`, gain: plan.gain, wet: b.wet * 1.35, free: true, voices: plan.voices, form: THOUGHTS.length, parts: named(PLAN_PARTS, plan.heard),
      write(n, mood) {
        const s = new Score(plan.voices, mood === 'win' ? 6 : 4, [[0, plan.bpm], [4, plan.bpm * 0.94]], n);
        if (mood === 'win') {
          plan.win(s);
          return s;
        }
        const i = n % THOUGHTS.length;
        const t = mood === 'hard' ? HARD_THOUGHTS[n % HARD_THOUGHTS.length]! : (mood === 'open' ? OPEN_THOUGHTS[i] : undefined) ?? THOUGHTS[i]!;
        for (const bar of t.floor) plan.floor(s, bar, n);
        if (t.ask) plan.ask(s, 0, t.ask);
        if (t.under) plan.under(s, 0, t.under);
        if (t.reply) plan.reply(s, 0, t.reply);
        return s;
      },
    },
  };
}
