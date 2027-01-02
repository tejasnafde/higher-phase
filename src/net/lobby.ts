// The room before the game. The host keeps the list and sends it whole after
// every change; guests send wishes. When the game starts, each peer makes a
// session of it and the lobby is done.
import { MAX_SEATS, PROTOCOL_VERSION } from '../shared/constants';
import type { LineId, SeatId } from '../shared/ids';
import {
  type FindScenario, type Lobby, type LobbySeat, NetError, type PeerId, type SaveFile, type Session, type SessionProblem,
} from '../shared/net';
import type { Scenario } from '../shared/scenario';
import { randomId } from './bytes';
import { Game, type GameDeps } from './game';
import { cleanName, decodeFromGuest, decodeFromHost, encode, type FromGuest, type FromHost, type Member, sameName } from './messages';
import { NetSession } from './session';
import { Hook, type RoomTransport } from './transport';
import { GAME_VERSION, problemOf, sameGame } from './version';

/** The host's list is asked for again after this. */
const ASK_AGAIN_MS = 3000;
/** Then the host is taken not to be there. */
const JOIN_TIMEOUT_MS = 20_000;

export interface LobbyDeps extends GameDeps {
  clock?: (() => number) | undefined;
}

abstract class BaseLobby implements Lobby {
  scenarioKey = '';
  seats: LobbySeat[] = [];
  watching: { peer: PeerId; name: string }[] = [];
  readonly selfId: PeerId;
  readonly hostId: PeerId;
  protected done = false;
  protected readonly stops: (() => void)[] = [];
  private readonly changed = new Hook<[]>();
  private readonly startHook = new Hook<[Session]>();
  private readonly errorHook = new Hook<[SessionProblem]>();
  private session: Session | null = null;
  private problem: SessionProblem | null = null;

  constructor(protected readonly deps: LobbyDeps, protected readonly transport: RoomTransport, readonly code: string) {
    this.selfId = transport.selfId;
    this.hostId = transport.hostId;
    deps.watch?.hide([code, code.replace('-', '')]);
  }

  abstract takeSeat(seat: SeatId | null): void;
  abstract setLine(line: LineId): void;
  abstract setReady(ready: boolean): void;
  setScenario(_key: string): void {}
  start(): void {}

  onChange(cb: () => void): () => void {
    return this.changed.add(cb);
  }
  onStart(cb: (session: Session) => void): () => void {
    // A player who joins a running game is in it before the ui can ask.
    if (this.session) {
      cb(this.session);
      return () => {};
    }
    return this.startHook.add(cb);
  }
  onError(cb: (reason: SessionProblem) => void): () => void {
    if (this.problem) {
      cb(this.problem);
      return () => {};
    }
    return this.errorHook.add(cb);
  }
  leave(): void {
    if (this.done) return;
    this.finish();
    this.transport.send('all', encode({ t: 'bye' }));
    this.transport.close();
  }

  protected notify(): void {
    this.deps.watch?.hide([...this.seats, ...this.watching].map((p) => p.name));
    this.changed.call();
  }
  protected finish(): void {
    this.done = true;
    for (const stop of this.stops) stop();
  }
  protected fail(problem: SessionProblem): void {
    if (this.done) return;
    this.finish();
    this.transport.close();
    this.problem = problem;
    this.errorHook.call(problem);
  }
  /** Hands the transport over to a session. */
  protected begin(game: Game, host: boolean, members: Member[], terms: { id: string; start: number }[]): void {
    this.finish();
    const { deps, transport } = this;
    this.session = new NetSession({ deps, game, transport, host, members, terms, clock: deps.clock });
    this.startHook.call(this.session);
  }
}

export class HostLobby extends BaseLobby {
  private scenario: Scenario;
  /** Everyone in the room, in join order. */
  private people: { id: PeerId; name: string }[];

  constructor(deps: LobbyDeps, transport: RoomTransport, code: string, name: string, key: string, private readonly resumed: SaveFile | null) {
    super(deps, transport, code);
    this.people = [{ id: this.selfId, name: cleanName(name) }];
    this.scenario = findOrFail(deps.findScenario, resumed?.replay.scenario.key ?? key);
    this.lay();
    this.seatByName(this.people[0]!);
    this.stops.push(
      transport.onMessage((from, bytes) => {
        const msg = decodeFromGuest(bytes);
        if (msg) this.fromGuest(from, msg);
      }),
      transport.onPeer((peer, change) => {
        if (change === 'left') this.remove(peer);
      }),
      transport.onHost((host) => {
        if (host !== this.selfId) this.fail('hostLost');
      }),
      transport.onClosed((problem) => this.fail(problem)),
    );
  }

  takeSeat(seat: SeatId | null): void {
    this.sit(this.selfId, seat);
  }
  setLine(line: LineId): void {
    this.chooseLine(this.selfId, line);
  }
  setReady(ready: boolean): void {
    this.sayReady(this.selfId, ready);
  }
  override setScenario(key: string): void {
    const next = this.deps.findScenario(key);
    if (this.done || this.resumed || !next || next.key === this.scenarioKey) return;
    this.scenario = next;
    this.lay();
    this.change();
  }

  /** Pressing start is the host's own ready. Everyone else in a seat must have said so. */
  override start(): void {
    if (this.done || this.seats.some((s) => !s.ready && s.peer !== this.selfId)) return;
    const game = this.resumed
      ? Game.load(this.deps, this.resumed)
      : Game.start(this.deps, this.scenarioKey, crypto.getRandomValues(new Uint32Array(1))[0]!, this.seats.map((s) => ({
          seat: s.seat, name: s.name, line: s.line, bot: s.peer === null,
        })));
    const members: Member[] = this.people.map((p) => ({ ...p, seat: this.seatOf(p.id)?.seat ?? null, here: true }));
    // Players of the save who are not here yet: bots hold their seats until they come.
    for (const p of playersOf(this.resumed)) {
      if (this.seats[p.seat]?.peer === null) members.push({ id: `absent-${p.seat}`, name: p.name, seat: p.seat, here: false });
    }
    const terms = [{ id: randomId(), start: game.turns }];
    this.transport.send('all', encode({ t: 'game', ask: 0, terms, members, save: game.toSave('', []) }));
    this.begin(game, true, members, terms);
  }

  /** Puts out the seats of the scenario, empty. */
  private lay(): void {
    this.scenarioKey = this.scenario.key;
    this.seats = this.scenario.seats.slice(0, MAX_SEATS).map((s) => ({
      seat: s.id, peer: null, name: '', line: this.lineOf(s.id), ready: true,
    }));
    this.watching = [...this.people].map((p) => ({ peer: p.id, name: p.name }));
  }
  private lineOf(seat: SeatId): LineId {
    return this.resumed?.replay.seats.find((s) => s.seat === seat)?.line ?? this.scenario.seats[seat]!.openingLine;
  }
  private seatOf(peer: PeerId): LobbySeat | undefined {
    return this.seats.find((s) => s.peer === peer);
  }

  private fromGuest(from: PeerId, msg: FromGuest): void {
    if (msg.t === 'hello') {
      if (!sameGame(msg)) {
        this.transport.send(from, encode({ t: 'refuse', problem: 'versionDiffers', version: GAME_VERSION }));
        return;
      }
      if (!this.people.some((p) => p.id === from)) {
        const person = { id: from, name: cleanName(msg.name) };
        this.people.push(person);
        this.seatByName(person);
      }
      this.change();
    } else if (!this.people.some((p) => p.id === from)) {
      return;
    } else if (msg.t === 'seat') {
      this.sit(from, msg.seat);
    } else if (msg.t === 'line') {
      this.chooseLine(from, msg.line as LineId);
    } else if (msg.t === 'ready') {
      this.sayReady(from, msg.ready);
    } else if (msg.t === 'bye') {
      this.remove(from);
    }
  }

  /** In a resumed game a player finds the old seat again. */
  private seatByName(person: { id: PeerId; name: string }): void {
    const old = playersOf(this.resumed).find((p) => sameName(p.name, person.name) && this.seats[p.seat]?.peer === null);
    if (old) this.put(person.id, old.seat);
    this.watching = this.people.filter((p) => !this.seatOf(p.id)).map((p) => ({ peer: p.id, name: p.name }));
  }
  private put(peer: PeerId, seat: SeatId | null): void {
    const old = this.seatOf(peer);
    if (old) Object.assign(old, { peer: null, name: '', line: this.lineOf(old.seat), ready: true });
    const next = seat === null ? undefined : this.seats[seat];
    if (next) Object.assign(next, { peer, name: this.people.find((p) => p.id === peer)?.name ?? '', ready: false });
  }
  private sit(peer: PeerId, seat: SeatId | null): void {
    if (this.done || (seat !== null && this.seats[seat]?.peer !== null)) return;
    this.put(peer, seat);
    this.change();
  }
  private chooseLine(peer: PeerId, line: LineId): void {
    const mine = this.seatOf(peer);
    // In a save the lines are part of the world by now.
    if (this.done || this.resumed || !mine || !this.scenario.lines[line]) return;
    mine.line = line;
    this.change();
  }
  private sayReady(peer: PeerId, ready: boolean): void {
    const mine = this.seatOf(peer);
    if (this.done || !mine) return;
    mine.ready = ready;
    this.change();
  }
  private remove(peer: PeerId): void {
    if (!this.people.some((p) => p.id === peer)) return;
    this.put(peer, null);
    this.people = this.people.filter((p) => p.id !== peer);
    this.change();
  }
  private change(): void {
    this.watching = this.people.filter((p) => !this.seatOf(p.id)).map((p) => ({ peer: p.id, name: p.name }));
    this.transport.send('all', encode({ t: 'lobby', scenario: this.scenarioKey, seats: this.seats, watching: this.watching }));
    this.notify();
  }
}

export class GuestLobby extends BaseLobby {
  private readonly name: string;
  private entered: { resolve(): void; reject(err: Error): void } | null = null;

  private constructor(deps: LobbyDeps, transport: RoomTransport, code: string, name: string) {
    super(deps, transport, code);
    this.name = cleanName(name);
  }

  /** Resolves when the host has answered: with the lobby, or with a game that is already running. */
  static enter(deps: LobbyDeps, transport: RoomTransport, code: string, name: string): Promise<Lobby> {
    const lobby = new GuestLobby(deps, transport, code, name);
    return new Promise((resolve, reject) => {
      lobby.entered = { resolve: () => resolve(lobby), reject };
      lobby.listen();
    });
  }

  takeSeat(seat: SeatId | null): void {
    this.toHost({ t: 'seat', seat });
  }
  setLine(line: LineId): void {
    this.toHost({ t: 'line', line });
  }
  setReady(ready: boolean): void {
    this.toHost({ t: 'ready', ready });
  }

  private listen(): void {
    const hello = (): void => this.toHost({ t: 'hello', protocol: PROTOCOL_VERSION, version: GAME_VERSION, name: this.name, ask: 1, have: null });
    const again = setInterval(() => {
      if (this.entered) hello();
    }, ASK_AGAIN_MS);
    const timeout = setTimeout(() => {
      if (this.entered) this.fail('cannotConnect');
    }, JOIN_TIMEOUT_MS);
    this.stops.push(
      () => clearInterval(again),
      () => clearTimeout(timeout),
      this.transport.onMessage((from, bytes) => {
        const msg = from === this.hostId ? decodeFromHost(bytes) : null;
        if (msg) this.fromHost(msg);
      }),
      this.transport.onPeer((peer, change) => {
        if (peer !== this.hostId) return;
        // Before the game the room is the host's: nobody takes it over.
        if (change === 'left') this.fail('hostLost');
        else hello();
      }),
      this.transport.onHost(() => this.fail('hostLost')),
      this.transport.onClosed((problem) => this.fail(problem)),
    );
    this.transport.connect(this.hostId);
    hello();
  }

  private toHost(msg: FromGuest): void {
    if (!this.done) this.transport.send(this.hostId, encode(msg));
  }

  private fromHost(msg: FromHost): void {
    if (msg.t === 'lobby') {
      this.scenarioKey = msg.scenario;
      this.seats = msg.seats;
      this.watching = msg.watching;
      this.enteredNow();
      this.notify();
    } else if (msg.t === 'game') {
      // The start of a game that began before our hello was read: the answer to it is on its way.
      if (!msg.members.some((m) => m.id === this.selfId)) return;
      let game: Game;
      try {
        game = Game.load(this.deps, msg.save);
      } catch (err) {
        this.fail(err instanceof NetError ? err.problem : 'saveUnreadable');
        return;
      }
      this.scenarioKey = msg.save.replay.scenario.key;
      this.seats = msg.save.replay.seats.map(({ seat, line }) => {
        const m = msg.members.find((x) => x.seat === seat);
        return { seat, peer: m?.id ?? null, name: m?.name ?? '', line, ready: true };
      });
      this.watching = msg.members.filter((m) => m.seat === null).map((m) => ({ peer: m.id, name: m.name }));
      this.begin(game, false, msg.members, msg.terms);
      this.enteredNow();
    } else if (msg.t === 'refuse') {
      this.fail(problemOf(msg));
    } else if (msg.t === 'bye') {
      this.fail('hostLost');
    }
  }

  private enteredNow(): void {
    this.entered?.resolve();
    this.entered = null;
  }
  protected override fail(problem: SessionProblem): void {
    super.fail(problem);
    this.entered?.reject(new NetError(problem));
    this.entered = null;
  }
}

/** Who held which seat in a save. */
export function playersOf(save: SaveFile | null): { seat: SeatId; name: string }[] {
  if (!save) return [];
  return (save.players ?? save.replay.seats.filter((s) => !s.bot)).filter((p) => p.name !== '').map(({ seat, name }) => ({ seat, name }));
}

function findOrFail(find: FindScenario, key: string): Scenario {
  const scenario = find(key);
  if (!scenario) throw new NetError('versionDiffers');
  return scenario;
}
