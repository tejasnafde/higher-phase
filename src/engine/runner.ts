// Plays a game without a screen: a list of commands, or a script that decides as it goes, or both after each other. The same for the scripted plans of the
// tests and for games that were recorded (docs/EVALS.md). It knows no files and no clock.
import type { Act, Part } from './acts';
import { type Campaign, createCampaign } from './index';
import type { Probe } from '../shared/probe';
import type { Settings } from './settings';
import type { Think } from './turn';
import type { Lack, WorldData } from './world';

/** An act and the turn it was played in, counted from the first opening as 0. `n` is the seat's own number for it, which has a part in the order of a turn. */
export interface Command extends Act { turn: number }
/** What the seats do in a round just after its opening, one list for each seat. Each part is an act of its own, so that one refusal does not take others with it. */
export type Script = (sim: Campaign, round: number) => Part[][];

export interface RunOptions {
  data: WorldData;
  seed: number;
  settings?: Partial<Settings>;
  /** Rounds to play. */
  rounds: number;
  /** In the order they were given. What falls on a closing turn waits for the next, as it does with a host. */
  commands?: readonly Command[];
  /** Plays every round after its opening and says ready for all seats. */
  script?: Script;
  /** Hands seats to bots at the opening of a round. What their players had still done is left out and counted. */
  bots?: readonly { seat: number; from: number }[];
  think?: Think;
  probe?: Probe;
  /** A hash each so many turns, beside the one after every closing. As the network does: 25. */
  every?: number;
  /** After each closing. For reading alone. */
  each?: (sim: Campaign, round: number) => void;
  /** Called round each turn, for whoever holds a clock. */
  turn?: (play: () => void) => void;
}
export interface RoundFigures {
  round: number;
  /** Persons without food, in the worst month. */
  mealsMissed: number;
  /** The longest day of a group anywhere, and the mean, in minutes. */
  longestDay: number;
  meanDay: number;
  /** Minutes one way to work, and persons above the mark of this game. */
  meanWay: number;
  overMark: number;
  /** The goals that passed in this quarter, by number. */
  goals: number[];
}
export interface Skipped { turn: number; round: number; seat: number; n: number; why: string; missing?: Lack }
export interface RunResult {
  sim: Campaign;
  figures: RoundFigures[];
  hashes: { turn: number; round: number; hash: number }[];
  /** Commands the rules refused. They changed nothing. */
  skipped: Skipped[];
  /** Commands of a seat after a bot took it. */
  handed: number;
  /** Everything that was sent, as commands: the same list gives the same game. */
  sent: Command[];
}

export function figuresOf(sim: Campaign, regions: readonly string[], round: number): RoundFigures {
  const places = regions.map((name) => sim.state.place(name)), add = (f: (p: (typeof places)[number]) => number): number => places.reduce((n, p) => n + f(p), 0), people = add((p) => p.people), travel = add((p) => p.travel);
  return {
    round, mealsMissed: add((p) => p.without.food), longestDay: places.reduce((n, p) => Math.max(n, p.longestDay), 0), meanDay: people === 0 ? 0 : Math.floor(add((p) => p.day * p.people) / people),
    meanWay: travel === 0 ? 0 : Math.floor(add((p) => p.meanMinutes * p.travel) / travel), overMark: add((p) => p.overMark), goals: sim.state.goals.flatMap((g, i) => (g.passed ? [i] : [])),
  };
}

export function runGame(options: RunOptions): RunResult {
  const { data, seed, settings, rounds, commands = [], script, bots = [], think, probe, every = 25, each, turn: around = (play) => play() } = options;
  const sim = createCampaign(settings ? { ...data, settings: { ...data.settings, ...settings } } : data, seed, think, probe);
  const out: RunResult = { sim, figures: [], hashes: [], skipped: [], handed: 0, sent: [] }, regions = data.regions.map((r) => r.name), { state } = sim;
  const list = commands.map((c, i) => ({ c, i })).sort((a, b) => a.c.turn - b.c.turn || a.i - b.i).map(({ c }) => c), gone = new Set<number>();
  let turn = 0, next = 0, waiting: Act[] = [], closed = 0;
  // The runner's own acts have numbers of their own, far from those of any player.
  let own = 1_000_000_000;
  const act = (seat: number, part: Part): Act => ({ seat, n: own++, parts: [part] });
  /** One turn, with what is due in it. */
  const go = (more: readonly Act[] = []): void => {
    const closing = state.next === 'close', round = state.round;
    for (; next < list.length && list[next]!.turn <= turn; next++) { const { turn: _, ...a } = list[next]!; waiting.push(a); }
    let acts: Act[] = [];
    if (!closing) {
      const mine = waiting.filter((a) => !gone.has(a.seat));
      out.handed += waiting.length - mine.length;
      acts = [...mine, ...more];
      waiting = [];
    }
    for (const a of acts) out.sent.push({ ...a, turn });
    around(() => { for (const e of sim.step(acts)) if (e.type === 'refused') out.skipped.push({ turn, round, seat: state.seats.findIndex((s) => s.name === e.seat), n: e.n, why: e.reason, ...(e.missing ? { missing: e.missing } : {}) }); });
    if (closing) { out.figures.push(figuresOf(sim, regions, closed)); each?.(sim, closed); closed++; }
    if (closing || (turn + 1) % every === 0) out.hashes.push({ turn, round, hash: sim.hash() });
    turn++;
  };
  while (closed < rounds) {
    if (state.next !== 'open') { go(); continue; }
    const round = state.round, hand: Act[] = [];
    for (const { seat, from } of bots) if (from === round && !gone.has(seat)) { gone.add(seat); hand.push(act(seat, { type: 'control', seat: state.seats[seat]!.name, control: 'bot' })); }
    // With nobody left who plays, nobody says ready. The speed changes nothing but the number of turns.
    if (hand.length > 0 && gone.size === state.seats.length) hand.push(act(hand[0]!.seat, { type: 'speed', speed: 16 }));
    go(hand);
    if (script) go([...script(sim, round).flatMap((parts, seat) => (gone.has(seat) ? [] : parts.map((part) => act(seat, part)))), ...state.seats.flatMap((_, seat) => (gone.has(seat) ? [] : [act(seat, { type: 'ready', on: true })]))]);
  }
  return out;
}
