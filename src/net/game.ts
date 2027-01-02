// One game: the sim, the turn it stands at and the log that leads there. No
// network here. A replay is the seed, the seats as they opened and the log.
import type { Command } from '../shared/commands';
import { PROTOCOL_VERSION } from '../shared/constants';
import type { SeatId } from '../shared/ids';
import { type FindScenario, NetError, type Replay, type SaveFile, type TurnCommands } from '../shared/net';
import type { Scenario } from '../shared/scenario';
import type { BotAct, CreateSim, Sim } from '../shared/sim';
import type { SeatState } from '../shared/state';
import { type CreateEngine, type Engine, playHere, type TurnInput, type TurnResult } from '../shared/turns';
import { fromBase64, toBase64 } from './bytes';
import { isSaveFile } from './messages';

/** Told what passes between peers, for the monitor (src/monitor). Nothing here reads anything back from it. A seat is null for who only watches. */
export interface NetWatch {
  /** The host has sent this turn, or a guest its commands for it. */
  sent(turn: number): void;
  /** What was sent for this turn has been answered. */
  answered(seat: SeatId | null, turn: number): void;
  /** So many turns lie between the host and the guest. */
  behind(seat: SeatId | null, turns: number): void;
  /** Two worlds are not the same after this turn. `tables` is for an engine that has a hash for each. */
  differ(split: { turn: number; seat: SeatId | null; here: number | null; there: number | null; tables?: { table: string; here: number; there: number | null }[] }): void;
  /** Names, room codes and addresses, which may not be in a report. */
  hide(words: readonly string[]): void;
  // The rest is for the recorder of a test version (src/monitor/record), and nobody calls it in any other.
  /** A game begins, or goes on from a save. It may only be the trial of a save. */
  begun?(game: Omit<Replay, 'log' | 'turns'>, save: SaveFile | null): void;
  played?(turn: number, commands: readonly Command[], bots: readonly BotAct[], hash: number | null): void;
  /** Lends a room's links to send recordings to the host. */
  room?(line: RoomLine): { hear(from: string, fromHost: boolean, bytes: Uint8Array): void; stop(): void };
}
export interface RoomLine {
  isHost(): boolean;
  /** False while this peer catches up or has no link. */
  free(): boolean;
  direct(): boolean;
  /** To the host, or from the host to a peer. */
  send(to: string | 'host', bytes: Uint8Array): void;
  peers(): readonly string[];
}

/** What a game needs from outside. */
export interface GameDeps {
  createSim: CreateSim;
  findScenario: FindScenario;
  /** Where turns are played. Left out, they are played at once, in this thread. */
  engine?: CreateEngine | undefined;
  watch?: NetWatch | undefined;
}

/** A turn that has been played. */
export interface Played extends TurnResult {
  turn: number;
  commands: Command[];
  /** Whether this peer worked out what the bots do. */
  own: boolean;
}

type SeatSetup = Replay['seats'][number];

/** The scenario with the lines the table chose. A sim takes its opening lines from there, so no command is needed for them. */
function withLines(scenario: Scenario, seats: readonly SeatSetup[]): Scenario {
  return {
    ...scenario,
    seats: scenario.seats.map((s) => ({ ...s, openingLine: seats.find((x) => x.seat === s.id)?.line ?? s.openingLine })),
  };
}

function open(deps: GameDeps, replay: Replay): { sim: Sim; scenario: Scenario } {
  if (replay.protocol !== PROTOCOL_VERSION) throw new NetError('versionDiffers');
  const found = deps.findScenario(replay.scenario.key);
  if (!found || found.version !== replay.scenario.version) throw new NetError('versionDiffers');
  if (replay.seats.some((s) => !found.seats[s.seat] || !found.lines[s.line])) throw new NetError('saveUnreadable');
  const scenario = withLines(found, replay.seats);
  return { sim: deps.createSim(scenario, replay.seed), scenario };
}

function opened(deps: GameDeps, replay: Replay): ReturnType<typeof open> {
  try {
    return open(deps, replay);
  } catch (err) {
    throw err instanceof NetError && err.problem === 'versionDiffers' ? new NetError('saveOtherVersion') : err;
  }
}

export class Game {
  private engine: Engine | null = null;
  /** Turns given to the engine and not yet taken back. */
  private away: TurnInput[] = [];

  private constructor(
    private readonly create: CreateEngine,
    readonly scenario: Scenario,
    readonly sim: Sim,
    /** Turns played, which is also the number of the next turn. */
    public turns: number,
    private readonly opening: Omit<Replay, 'log' | 'turns'>,
    /** Turns in which somebody did something. */
    readonly log: TurnCommands[],
    private readonly watch?: NetWatch | undefined,
  ) {}

  static start(deps: GameDeps, key: string, seed: number, seats: SeatSetup[]): Game {
    const scenario = deps.findScenario(key);
    if (!scenario) throw new NetError('versionDiffers');
    const opening = { protocol: PROTOCOL_VERSION, scenario: { key, version: scenario.version }, seed, seats };
    const made = open(deps, { ...opening, log: [], turns: 0 });
    if (__HP_TEST_BUILD__) deps.watch?.begun?.(opening, null);
    return new Game(deps.engine ?? playHere, made.scenario, made.sim, 0, opening, [], deps.watch);
  }

  /** Resumes from the snapshot. Throws a NetError when the save is damaged, or belongs to another version. */
  static load(deps: GameDeps, save: SaveFile): Game {
    if (!isSaveFile(save)) throw new NetError('saveUnreadable');
    const { log, turns, ...opening } = save.replay;
    const { sim, scenario } = opened(deps, save.replay);
    const bytes = fromBase64(save.snapshot);
    if (!bytes || !inOrder(log, turns)) throw new NetError('saveUnreadable');
    try {
      sim.restore(bytes);
    } catch {
      throw new NetError('saveUnreadable');
    }
    if (sim.hash() !== save.hash) throw new NetError('saveUnreadable');
    if (__HP_TEST_BUILD__) deps.watch?.begun?.(opening, save);
    return new Game(deps.engine ?? playHere, scenario, sim, turns, opening, [...log], deps.watch);
  }

  /** Plays a replay from its seed to its last turn, at once. No bot is asked: what they did is in the log. */
  static replay(deps: GameDeps, replay: Replay): Game {
    const { log, turns, ...opening } = replay;
    const { sim, scenario } = open(deps, replay);
    const game = new Game(playHere, scenario, sim, 0, opening, []);
    for (let next = 0; game.turns < turns; game.take()) {
      const said: TurnCommands = log[next]?.turn === game.turns ? log[next++]! : { turn: game.turns, commands: [] };
      game.play([{ commands: said.commands, bots: said.bots ?? [], hash: false }]);
    }
    return game;
  }

  /** Makes the engine ready. `done` is called when turns can be taken; with playHere they can be at once, and it is not. */
  open(done: () => void): void {
    this.engine ??= this.create(this.sim, this.scenario, done);
  }
  close(): void {
    this.engine?.close();
    this.engine = null;
    this.away = [];
  }

  /** The number of the first turn that has not been given to the engine. */
  get next(): number {
    return this.turns + this.away.length;
  }
  /** Commands of turns that are being played. */
  get underway(): readonly Command[] {
    return this.away.flatMap((t) => t.commands);
  }

  /** Begins to play the next turns. The commands must have been through JSON, as they are on every other machine. */
  play(turns: TurnInput[]): void {
    if (this.away.length > 0) throw new Error('turns are still being played');
    this.open(() => {});
    this.away = turns;
    this.engine!.play(turns);
  }

  /** The turns that have been played since, each once. Until then state, log and `turns` stand where they stood. */
  take(): Played[] {
    const results = this.away.length > 0 ? this.engine?.take() : null;
    if (!results) return [];
    return this.away.splice(0).map((t, i) => {
      const r = results[i]!;
      const { turns: turn } = this;
      if (t.commands.length > 0 || r.bots.length > 0) this.log.push({ turn, commands: t.commands, ...(r.bots.length > 0 ? { bots: [...r.bots] } : {}) });
      this.turns++;
      if (__HP_TEST_BUILD__) this.watch?.played?.(turn, t.commands, r.bots, r.hash);
      return { ...r, turn, commands: t.commands, own: t.bots === null };
    });
  }

  control(seat: SeatId): SeatState['control'] | undefined {
    return this.sim.state.seats[seat]?.control;
  }

  toReplay(): Replay {
    return { ...this.opening, log: [...this.log], turns: this.turns };
  }

  toSave(name: string, players: { seat: SeatId; name: string }[]): SaveFile {
    return { replay: this.toReplay(), snapshot: toBase64(this.sim.snapshot()), hash: this.sim.hash(), name, players };
  }
}

function inOrder(log: readonly TurnCommands[], turns: number): boolean {
  let last = -1;
  for (const { turn } of log) {
    if (turn <= last || turn >= turns) return false;
    last = turn;
  }
  return true;
}
