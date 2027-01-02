// A table of peers over the in-memory network, on a clock the test moves.
import { expect } from 'vitest';
import type { Command } from '../../src/shared/commands';
import type { SeatId } from '../../src/shared/ids';
import type { FindScenario, Lobby, SaveFile, Session, SessionEvent } from '../../src/shared/net';
import type { Scenario } from '../../src/shared/scenario';
import { corridor } from '../../src/shared/scenarios/corridor';
import type { Sim } from '../../src/shared/sim';
import { playHere, type CreateEngine, type TurnInput } from '../../src/shared/turns';
import { markedSim } from '../../src/net/dev/fake-sim';
import type { NetWatch } from '../../src/net/game';
import { GuestLobby, HostLobby, type LobbyDeps } from '../../src/net/lobby';
import { MemoryNetwork, type MemoryOptions, type MemoryTransport } from '../../src/net/memory';

export const seat = (n: number): SeatId => n as SeatId;

/** The corridor with ten delegations. The extra ones lead nothing: only their seats matter here. */
export const ten: Scenario = {
  ...corridor,
  key: 'ten',
  seats: Array.from({ length: 10 }, (_, i) => ({ ...corridor.seats[i % 4]!, id: seat(i), regions: i < 4 ? corridor.seats[i]!.regions : [] })),
};
export const find: FindScenario = (key) => [corridor, ten].find((s) => s.key === key) ?? null;

export const speed = (s: SeatId, n = 1): Command => ({ seat: s, round: 0, type: 'setSpeed', speed: n });
export const line = (s: SeatId, reason: string): Command => ({ seat: s, round: 0, type: 'changeLine', line: 0 as never, reason });

export interface Player {
  name: string;
  transport: MemoryTransport;
  lobby: Lobby;
  session: Session;
  sim: Sim;
  events: SessionEvent[];
  /** Drives no frames while false, as a program that hangs. */
  running: boolean;
}

export class Table {
  readonly net: MemoryNetwork;
  readonly players: Player[] = [];
  code = '';
  /** What a player's monitor is told, by his name. */
  watch: ((name: string) => NetWatch) | undefined;

  /** With a clock the sessions go on by themselves when nobody draws them, as in a browser. */
  constructor(options: MemoryOptions = {}, private readonly clock = false, private readonly engineMs = 0) {
    this.net = new MemoryNetwork(options);
  }

  /** Plays turns only when `engineMs` have gone by for each of them, as a worker on a slow machine. */
  private readonly late: CreateEngine = (sim, scenario, done) => {
    const here = playHere(sim, scenario, done);
    let away: { turns: TurnInput[]; at: number } | null = null;
    return {
      play: (turns) => { away = { turns, at: this.net.now + this.engineMs * turns.length }; },
      take: () => {
        if (!away || this.net.now < away.at) return null;
        here.play(away.turns);
        away = null;
        return here.take();
      },
      close: () => { away = null; },
    };
  };

  /** Remembers the sim that a lobby makes last. */
  private deps(player: Player): LobbyDeps {
    return {
      clock: this.clock ? () => this.net.now : undefined,
      findScenario: find,
      watch: this.watch?.(player.name),
      engine: this.engineMs > 0 ? this.late : undefined,
      createSim: (scenario, seed) => (player.sim = markedSim(player.name)(scenario, seed)),
    };
  }
  private blank(name: string, transport: MemoryTransport): Player {
    return { name, transport, events: [], running: true } as unknown as Player;
  }

  async open(names: string[], key = 'corridor', save: SaveFile | null = null): Promise<void> {
    const { code, transport } = await this.net.create();
    this.code = code;
    const host = this.blank(names[0]!, transport);
    host.lobby = new HostLobby(this.deps(host), transport, code, host.name, key, save);
    host.lobby.onStart((s) => (host.session = s));
    this.players.push(host);
    for (const name of names.slice(1)) await this.join(name);
  }

  async join(name: string, transport?: MemoryTransport): Promise<Player> {
    const player = this.blank(name, transport ?? (await this.net.join(this.code)).transport);
    const entering = GuestLobby.enter(this.deps(player), player.transport, this.code, name);
    let there = false;
    void entering.then(() => (there = true), () => (there = true));
    for (let i = 0; i < 400 && !there; i++) {
      this.run(50);
      await Promise.resolve();
      await Promise.resolve();
    }
    player.lobby = await entering;
    player.lobby.onStart((s) => (player.session = s));
    this.players.push(player);
    return player;
  }

  /** Everyone sits down in order, is ready, and the host starts. */
  start(sit = true): void {
    if (sit) this.players.forEach((p, i) => p.lobby.takeSeat(seat(i)));
    this.run(1000);
    for (const p of this.players) p.lobby.setReady(true);
    this.run(1000);
    this.players[0]!.lobby.start();
    this.run(1000);
    for (const p of this.players) expect(p.session, `${p.name} is in the game`).toBeDefined();
  }

  /** Moves time on in frames of 50 ms. */
  run(ms: number, each?: () => void): void {
    for (let t = 0; t < ms; t += 50) {
      this.net.advance(50);
      each?.();
      for (const p of this.players) if (p.running && p.session) p.events.push(...p.session.update(0.05).sessionEvents);
    }
  }
  /** Runs until every player stands at this turn, or fails. */
  runTo(turn: number, players = this.players, each?: () => void): void {
    for (let i = 0; i < 20 * turn + 4000; i++) {
      if (players.every((p) => p.session.replay().turns >= turn)) return;
      this.run(50, each);
    }
    throw new Error(`stuck at ${players.map((p) => `${p.name} ${p.session.replay().turns}`).join(', ')}, wanted ${turn}`);
  }

  /** Lets the last turns arrive, then compares every world and every log. */
  settle(players = this.players): void {
    // Whoever orders the turns stops, and the others play what is on its way.
    const host = players.find((p) => p.session.role === 'host')!;
    host.running = false;
    this.run(3000);
    host.running = true;
    const turns = players.map((p) => p.session.replay().turns);
    expect(new Set(turns).size, `all at one turn: ${turns.join()}`).toBe(1);
    expect(new Set(players.map((p) => p.sim.hash())).size, 'one hash').toBe(1);
    expect(new Set(players.map((p) => JSON.stringify(p.session.replay().log))).size, 'one log').toBe(1);
  }
}

export const said = (p: Player, type: SessionEvent['type']): SessionEvent[] => p.events.filter((e) => e.type === type);
export const reasons = (p: Player): string[] =>
  p.session.replay().log.flatMap((t) => t.commands).flatMap((c) => (c.type === 'changeLine' ? [c.reason] : []));
