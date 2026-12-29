// One game: the sim, the turn it stands at and the log that leads there. No
// network here. A replay is the seed, the seats as they opened and the log.
import type { Command } from '../shared/commands';
import { PROTOCOL_VERSION } from '../shared/constants';
import type { SimEvent } from '../shared/events';
import type { SeatId } from '../shared/ids';
import { type FindScenario, NetError, type Replay, type SaveFile, type TurnCommands } from '../shared/net';
import type { Scenario } from '../shared/scenario';
import type { CreateSim, Sim } from '../shared/sim';
import type { SeatState } from '../shared/state';
import { fromBase64, toBase64 } from './bytes';
import { isSaveFile } from './messages';

/** What a game needs from outside. */
export interface GameDeps {
  createSim: CreateSim;
  findScenario: FindScenario;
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
  private constructor(
    readonly scenario: Scenario,
    readonly sim: Sim,
    /** Turns played, which is also the number of the next turn. */
    public turns: number,
    private readonly opening: Omit<Replay, 'log' | 'turns'>,
    /** Turns that carried commands. */
    readonly log: TurnCommands[],
  ) {}

  static start(deps: GameDeps, key: string, seed: number, seats: SeatSetup[]): Game {
    const scenario = deps.findScenario(key);
    if (!scenario) throw new NetError('versionDiffers');
    const opening = { protocol: PROTOCOL_VERSION, scenario: { key, version: scenario.version }, seed, seats };
    const made = open(deps, { ...opening, log: [], turns: 0 });
    return new Game(made.scenario, made.sim, 0, opening, []);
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
    return new Game(scenario, sim, turns, opening, [...log]);
  }

  /** Plays a replay from its seed to its last turn. */
  static replay(deps: GameDeps, replay: Replay): Game {
    const { log, turns, ...opening } = replay;
    const { sim, scenario } = open(deps, replay);
    const game = new Game(scenario, sim, 0, opening, []);
    let next = 0;
    while (game.turns < turns) game.step(log[next]?.turn === game.turns ? log[next++]!.commands : []);
    return game;
  }

  /** Plays the next turn. The commands must have been through JSON, as they are on every other machine. */
  step(commands: Command[]): SimEvent[] {
    if (commands.length > 0) this.log.push({ turn: this.turns, commands });
    this.turns++;
    // A copy: the sim may keep a command's terms in its state and change them there, and the log must not change with it.
    return this.sim.step(structuredClone(commands));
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
