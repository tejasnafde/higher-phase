// What scripts/bench/run.mjs times. It only calls the sim; it changes nothing in it.
import type { Command } from '../../src/shared/commands';
import type { Scenario } from '../../src/shared/scenario';
import type { Sim } from '../../src/shared/sim';
import type { WorldState } from '../../src/shared/state';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { contextOf, copy } from '../../src/sim/base';
import { botActs } from '../../src/sim/bots';
import { createSim } from '../../src/sim/clock';
import { closeRound } from '../../src/sim/close';
import { decode, encode, hashBytes } from '../../src/sim/codec';
import { openConditions, settleConditions } from '../../src/sim/conditions';
import { outlook, replay } from '../../src/sim/planner';
import { workRound } from '../../src/sim/round';
import { lateTrains } from '../../src/sim/trains';
import { ask, flatKernel, lay, madeAsk, today, wasmKernel, type Ask, type Kernel, type Rel, type Row as Row_ } from './kernel';
import { madeWorld, SIZES, type WorldSize } from './world';

export { createSim, decode, encode, grainLine, madeWorld, SIZES };
export type { WorldSize };

export interface Row { what: string; median: number; worst: number; n: number; note?: string }
type Say = (row: Row) => void;

const now = () => performance.now();
export function rowOf(what: string, times: number[], note?: string): Row {
  const sorted = [...times].sort((a, b) => a - b);
  return { what, median: sorted[Math.floor(sorted.length / 2)] ?? 0, worst: sorted.at(-1) ?? 0, n: times.length, ...(note ? { note } : {}) };
}
/** Times something until it has run for a second and a half and three times, or once if it is slow. `fresh` is not timed. */
function time<T>(fresh: () => T, run: (x: T) => void): number[] {
  const times: number[] = [];
  let spent = 0;
  while (times.length < 200 && (times.length < 3 || spent < 1500) && !(times.length > 0 && spent > 60000)) {
    const x = fresh();
    const t = now();
    run(x);
    times.push(now() - t);
    spent += times.at(-1)!;
  }
  return times;
}

const ready = (sim: Sim): Command[] => sim.state.seats.map((x) => ({ seat: x.id, round: sim.state.clock.round, type: 'ready' as const, stage: sim.state.clock.stage }));
/** The same world with nobody but idle people in it, so that no bot plans while a turn is timed. */
export function peopled(state: WorldState): WorldState {
  const w = copy(state);
  for (const x of w.seats) x.control = 'player';
  return w;
}
export function open(s: Scenario, state: WorldState): Sim {
  const sim = createSim(s, 1);
  sim.restore(encode(state));
  return sim;
}
/** Goes on with nobody doing anything until a round is open for dispatch. */
export function toDispatch(sim: Sim, round: number): void {
  for (let i = 0; i < 4000 && !(sim.state.clock.phase === 'dispatch' && sim.state.clock.round >= round) && sim.state.clock.phase !== 'ended'; i += 1) sim.step(ready(sim));
}

/** Every part of a round without bots, on a world in dispatch. */
export function measureParts(s: Scenario, state: WorldState, say: Say): void {
  const start = peopled(state);
  const bytes = encode(start);
  say(rowOf('snapshot', time(() => 0, () => { encode(start); }), `${bytes.length} bytes`));
  say(rowOf('hash', time(() => 0, () => { hashBytes(encode(start)); })));
  say(rowOf('restore', time(() => 0, () => { decode(bytes); })));
  say(rowOf('copy', time(() => 0, () => { copy(start); })));
  const context = () => contextOf(s, decode(bytes), []);
  say(rowOf('late trains', time(context, (c) => { lateTrains(c); })));
  say(rowOf('books', time(context, (c) => { settleConditions(c, 'close'); closeRound(c, workRound(c)); if (!c.w.end) openConditions(c); }), 'one round worked and closed, without the forecast'));
  let rounds = 0;
  say(rowOf('one replay', time(() => 0, () => { rounds = replay(start, s, () => {}).rounds; }), `${rounds} rounds ahead`));
  let cards = 0;
  const seen = time(() => 0, () => { cards = outlook(start, s, () => {}).cards.length; });
  say(rowOf('forecast', seen, `${cards} cards`));

  const sim = open(s, start);
  const plain: number[] = [];
  const leaving: number[] = [];
  let close = 0;
  for (let i = 0; i < 700 && sim.state.clock.round === start.clock.round && sim.state.clock.phase === 'dispatch'; i += 1) {
    const t = now();
    const events = sim.step([]);
    const took = now() - t;
    if (sim.state.clock.phase !== 'dispatch' || sim.state.clock.round !== start.clock.round) close = took;
    else (events.some((e) => e.type === 'trainDeparted') ? leaving : plain).push(took);
  }
  say(rowOf('plain turn', plain));
  say(rowOf('turn a train leaves', leaving));
  say(rowOf('closing turn', [close], 'books, forecast and all'));
}

/** What each bot takes to decide at the opening of a stage. */
export function measureBots(s: Scenario, state: WorldState, seats: number[], say: Say): void {
  const w = copy(state);
  for (const x of w.seats) { x.control = 'bot'; x.readyStage = -1; }
  const all: number[] = [];
  for (const seat of seats) {
    const t = now();
    const acts = botActs(w, s, s.seats[seat]!.id);
    all.push(now() - t);
    say({ what: `bot ${seat}`, median: all.at(-1)!, worst: all.at(-1)!, n: 1, note: `${acts.length} acts` });
  }
  say(rowOf('a bot decides', all, `${all.length} seats, first call of the stage, sum ${Math.round(all.reduce((a, b) => a + b, 0))} ms`));
}

/** Kept by the marks that scripts/bench/run.mjs sets into the sim when it bundles it; the sim itself knows nothing of them. */
interface Marks { replays: number; botReplays: number; botMs: number; forecastMs: number; thought: boolean; inBot: boolean }
export const marks: Marks = ((globalThis as { __marks?: Marks }).__marks ??= { replays: 0, botReplays: 0, botMs: 0, forecastMs: 0, thought: false, inBot: false });

export interface RoundSeen {
  round: number;
  /** Turns in which the bots were asked, all their time, and the longest such turn. */
  thinking: number; thinkingTurns: number; longest: number;
  /** Of that, in the bots' own code and in the forecast after they acted. */
  bots: number; forecast: number; replays: number;
  /** What a peer that joins now works before it can go on: the state read, checked by its hash, and the bots asked once more. */
  join: number;
  closing: number; plain: number; plainWorst: number; plainTurns: number; bytes: number;
}
/** A game with bots in every seat but the first, where an idle person sits, at speed 4 so that a round is 150 turns. */
export function playOn(s: Scenario, from: WorldState | null, rounds: number, until: number, everyone: boolean, each: (seen: RoundSeen, sim: Sim) => void): Sim {
  const sim = from ? open(s, from) : createSim(s, 1);
  const first = s.seats[0]!.id;
  const setUp: Command[] = s.seats.filter((x) => everyone || x.id !== first).map((x) => ({ seat: first, round: sim.state.clock.round, type: 'setControl', target: x.id, control: 'bot' }));
  setUp.push({ seat: first, round: sim.state.clock.round, type: 'setSpeed', speed: 3 });
  const fresh = (round: number): RoundSeen => ({ round, thinking: 0, thinkingTurns: 0, longest: 0, bots: 0, forecast: 0, replays: 0, join: 0, closing: 0, plain: 0, plainWorst: 0, plainTurns: 0, bytes: 0 });
  let row = fresh(sim.state.clock.round);
  const last = sim.state.clock.round + rounds;
  for (let i = 0; sim.state.clock.phase !== 'ended' && sim.state.clock.round < last && now() < until; i += 1) {
    const { stage, round, phase } = sim.state.clock;
    // The idle person says ready where the clock stands still, once the bots have had the turn before.
    const waits = phase !== 'dispatch' && !everyone && !marks.thought && sim.state.seats[0]!.readyStage !== stage;
    Object.assign(marks, { replays: 0, botReplays: 0, botMs: 0, forecastMs: 0, thought: false });
    const t = now();
    sim.step(i === 0 ? setUp : waits ? [{ seat: first, round, type: 'ready', stage }] : []);
    const took = now() - t;
    if (sim.state.clock.round !== round) {
      row.closing += took;
      row.bytes = encode(sim.state).length;
      each(row, sim);
      row = fresh(sim.state.clock.round);
    } else if (marks.thought) {
      row.thinking += took;
      row.thinkingTurns += 1;
      row.longest = Math.max(row.longest, took);
      row.bots += marks.botMs;
      row.forecast += marks.forecastMs;
      row.replays += marks.replays;
    } else {
      row.plain += took;
      row.plainTurns += 1;
      row.plainWorst = Math.max(row.plainWorst, took);
      if (row.plainTurns === 10) {
        const bytes = encode(sim.state);
        const other = createSim(s, 1);
        const from0 = now();
        other.restore(bytes);
        other.hash();
        other.step([]);
        row.join = now() - from0;
      }
    }
  }
  return sim;
}

/** Games between bots alone, one for each seed: the time of each round and of its longest turn, with the hashes of all its turns drawn into one. */
export function playGames(s: Scenario, seeds: number[], until: number, say: (row: object) => void): void {
  for (const seed of seeds) {
    const sim = createSim(s, seed);
    const first = s.seats[0]!.id;
    let commands: Command[] = s.seats.map((x) => ({ seat: first, round: 0, type: 'setControl', target: x.id, control: 'bot' }));
    const game = { ms: 0, longest: 0, turns: 0, digest: 0 };
    for (let round = { ms: 0, longest: 0 }; sim.state.clock.phase !== 'ended' && now() < until; commands = []) {
      const at = sim.state.clock.round;
      const t = now();
      sim.step(commands);
      const took = now() - t;
      for (const x of [game, round]) { x.ms += took; x.longest = Math.max(x.longest, took); }
      game.turns += 1;
      game.digest = (Math.imul(game.digest, 31) + sim.hash()) >>> 0;
      if (sim.state.clock.round === at) continue;
      say({ what: 'round', seed, round: at, ...round, digest: game.digest });
      round = { ms: 0, longest: 0 };
    }
    say({ what: 'game', seed, ended: sim.state.clock.phase === 'ended', ...game });
  }
}

/**
 * Games between bots on two peers: the one that is host, and a guest that is sent what the bots did, through JSON as on the wire.
 * With a sim that cannot be told, from before only the host asked the bots, the guest works them out itself, as it did then.
 */
export function playPeers(s: Scenario, seeds: number[], rounds: number, until: number, say: (row: object) => void): void {
  for (const seed of seeds) {
    const [host, guest] = [createSim(s, seed), createSim(s, seed)];
    const first = s.seats[0]!.id;
    let commands: Command[] = s.seats.map((x) => ({ seat: first, round: 0, type: 'setControl', target: x.id, control: 'bot' }));
    const game = { hostMs: 0, hostLongest: 0, guestMs: 0, guestLongest: 0, turns: 0, acts: 0, bytes: 0, mostBytes: 0, same: true, digest: 0 };
    for (; host.state.clock.phase !== 'ended' && host.state.clock.round < rounds && now() < until; commands = []) {
      let t = now();
      host.step(commands);
      let took = now() - t;
      game.hostMs += took;
      game.hostLongest = Math.max(game.hostLongest, took);
      const wire = JSON.stringify((host as Partial<Sim>).acted ?? null);
      t = now();
      const acts = (JSON.parse(wire) ?? undefined) as Sim['acted'] | undefined;
      guest.step(commands, acts);
      took = now() - t;
      game.guestMs += took;
      game.guestLongest = Math.max(game.guestLongest, took);
      if (acts?.length) { game.acts += acts.length; game.bytes += wire.length; game.mostBytes = Math.max(game.mostBytes, wire.length); }
      game.turns += 1;
      const hash = host.hash();
      game.same &&= hash === guest.hash();
      game.digest = (Math.imul(game.digest, 31) + hash) >>> 0;
    }
    say({ what: 'peers', seed, ended: host.state.clock.phase === 'ended', ...game });
  }
}

export { flatKernel, wasmKernel };
type Hook = { __owed?: (rows: Row_[], all: Rel[], room: boolean) => unknown };
/** The proof: the same questions about unpaid housework put to today's code and to each flat version in turn, then the same game or forecast with each inside. */
export function proveKernel(s: Scenario, kernels: Map<string, Kernel>, until: number, say: (row: object) => void): Int32Array[] {
  const hook = globalThis as Hook;
  // Bots play until creches and kitchens stand, or until a third of the time is gone.
  const sim = playOn(s, null, 8, now() + (until - now()) / 3, true, () => {});
  toDispatch(sim, sim.state.clock.round);
  const start = copy(sim.state);
  say({ what: 'played', round: start.clock.round, buildings: start.works?.buildings.length ?? 0 });
  const asks: Ask[] = [];
  let met = 0;
  hook.__owed = (rows, all, room) => { if (met % 7 === 0 && asks.length < 200) asks.push({ rows, all: all.map((r) => ({ ...r })), room }); met += 1; return null; };
  outlook(start, s, () => {});
  const w = copy(start);
  for (const x of w.seats) { x.control = 'bot'; x.readyStage = -1; }
  for (const x of s.seats) if (asks.length < 200) botActs(w, s, x.id);
  delete hook.__owed;
  const mean = (f: (q: Ask) => number) => Math.round(asks.reduce((n, q) => n + f(q), 0) / asks.length);
  const right = asks.map(today);
  say({ what: 'questions', n: asks.length, rows: mean((q) => q.rows.length), reliefs: mean((q) => q.all.length), withRoom: asks.filter((q) => q.room).length, answers: right.flat().filter((x) => x > 0).length });
  // Laid out beforehand, as a flat state would have it.
  const laid = asks.map((q) => { const k = flatKernel(); return k.m.slice(0, lay(q, k.m)); });
  const same = (a: number[], b: number[]) => a.length === b.length && a.every((x, i) => x === b[i]);
  for (const [name, k] of kernels) say({ what: 'equal', name, wrong: asks.filter((q, i) => !same(ask(k, q), right[i]!)).length });
  // Made-up questions with far more reliefs that overlap than a game has yet.
  const made = Array.from({ length: 400 }, (_, i) => madeAsk(i + 1));
  for (const [name, k] of kernels) say({ what: 'equal on made-up questions', name, n: made.length, wrong: made.filter((q) => !same(ask(k, q), today(q))).length });
  const [inner, whole] = [new Map<string, number[]>(), new Map<string, number[]>()];
  const put = (to: Map<string, number[]>, name: string, x: number) => to.set(name, [...(to.get(name) ?? []), x]);
  for (let i = 0; i < 12; i += 1) {
    let t = now();
    for (const q of asks) today(q);
    if (i > 1) { put(inner, 'today', now() - t); put(whole, 'today', now() - t); }
    for (const [name, k] of i % 2 ? kernels : [...kernels].reverse()) {
      let spent = 0;
      for (const q of laid) { k.m.set(q); t = now(); k.run(); spent += now() - t; }
      t = now();
      for (const q of asks) ask(k, q);
      if (i > 1) { put(inner, name, spent); put(whole, name, now() - t); }
    }
  }
  for (const [name, times] of inner) say({ ...rowOf('kernel', times), name });
  for (const [name, times] of whole) say({ ...rowOf('kernel from objects', times), name });
  // The whole sim with each version inside.
  const swap = (k: Kernel): Hook['__owed'] => (rows, all, room) => ask(k, { rows, all, room }).flatMap((n, i) => (n > 0 ? [{ group: rows[i]!.group, work: rows[i]!.work, process: rows[i]!.process, shifts: n }] : []));
  for (let i = 0; i < 4 && now() < until; i += 1) {
    for (const [name, k] of [['today', null] as const, ...kernels]) {
      if (k) hook.__owed = swap(k); else delete hook.__owed;
      const t = now();
      let hash = 0;
      if (s.regions.length <= 16) playOn(s, null, 2, Infinity, true, (_, x) => { hash = x.hash(); });
      else hash = hashBytes(new TextEncoder().encode(JSON.stringify(outlook(start, s, () => {}))));
      const took = now() - t;
      delete hook.__owed;
      say({ what: s.regions.length <= 16 ? 'two rounds with bots' : 'one forecast', name, pass: i, took, hash });
    }
  }
  return laid;
}
