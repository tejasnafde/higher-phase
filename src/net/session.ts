// Sessions. OfflineSession plays alone. NetSession is one peer of a lockstep
// game: the host gathers every seat's commands for a turn, orders them and
// sends the turn out; all peers, the host too, step their own sim with it.
//
// How nothing is lost when links break or the host goes:
// - A guest keeps every command it ever sent (`mine`) and counts its own
//   commands in the turns it gets back (`seen`). After any break it asks for
//   what it missed, and then sends again exactly what has not come back.
// - A peer's history is named by the last host's term it saw and its turn. If
//   that is a beginning of the host's own history, only the missed turns are
//   sent. If not, the whole game is.
//
// Turns are played by an engine that may take its time (src/shared/turns.ts), so
// a turn is given to it in one call and taken back in a later one. The world, the
// log and the count of turns move only when it is taken back.
//
// Only the host asks the bots. It learns what they do from playing a turn, and so
// a turn goes out once the host has played it. Everybody else applies it.
import type { Command } from '../shared/commands';
import { COMMAND_DELAY_TURNS, HASH_EVERY_TURNS, PROTOCOL_VERSION, TURN_MS } from '../shared/constants';
import type { SimEvent } from '../shared/events';
import type { SeatId } from '../shared/ids';
import { type Frame, NetError, type PeerId, type Replay, type SaveFile, type Session, type SessionEvent, type TurnCommands } from '../shared/net';
import type { SeatState } from '../shared/state';
import type { TurnInput } from '../shared/turns';
import { randomId } from './bytes';
import { isCommand, isHostAct } from './check-command';
import { Game, type GameDeps, type NetWatch, type Played } from './game';
import {
  cleanName, decodeFromGuest, decodeFromHost, encode, type FromGuest, type FromHost, MAX_COMMANDS_PER_TURN, type Member, sameName, type Term,
} from './messages';
import type { RoomTransport } from './transport';
import { GAME_VERSION, problemOf, sameGame } from './version';

/** A lost peer has this long to come back before a bot takes its seat. */
export const PEER_GRACE_MS = 3000;
/** The game waits this long for a peer who is connected and says nothing. */
export const SILENT_MS = 10_000;
/** A wait shorter than this is not worth a word on the screen. */
const NOTICE_MS = 500;
/** While the game waits, the host says so this often, so that the others know it is alive. */
const WAIT_EVERY_MS = 2000;
/** The host has this long to come back before the next peer asks for its place. */
export const HOST_GRACE_MS = 4000;
/** Each peer further down the join order waits this much longer. */
const CLAIM_STEP_MS = 3000;
/** Cut off from everyone, a peer waits this long before it says that the session is lost. */
export const ISOLATED_MS = 60_000;
/** An unanswered question is asked again after this. */
const ASK_AGAIN_MS = 8000;
/** The same question is not answered twice within this: the answer may be long and still on its way. */
const ANSWER_AGAIN_MS = 20_000;
/** A peer further behind than this gets a snapshot instead of the turns. */
const CATCH_UP_TURNS = 1500;
/** An absent player who is this close to the present turn gets the seat back. */
const RETURN_LAG_TURNS = 25;
/** A guest with this many turns still to play sends nothing new, so the others wait for a slow machine. */
const MAX_LEAD_TURNS = 10;
/** Turns stepped in one call at most, so that catching up does not freeze the screen. */
const MAX_STEPS = 40;
/** Time saved up while a turn is being played, at most: enough to make up for an uneven line, not for a long wait. */
const MAX_LATE_MS = 3 * TURN_MS;
/** Messages kept while this peer plays the last turns of a host whose place it takes. */
const MAX_HELD = 1000;
/** Commands of one seat waiting to be ordered, at most. */
const MAX_PENDING = 5000;
/** Events kept while nobody draws, at most: a hidden window may run for hours. */
const MAX_EVENTS = 2000;
/** With no frame for this long the window is hidden, and the session keeps its own time. */
const HIDDEN_MS = 400;

type Control = SeatState['control'];

/** Exactly as every other machine will read it, or null when it is not a command. */
function normal(command: Command): Command | null {
  const c: unknown = JSON.parse(JSON.stringify(command));
  if (isCommand(c)) return c;
  console.warn('net: not a complete command', command);
  return null;
}

/** Whether peers compare the hash that comes after this turn. */
const hashedAfter = (turn: number): boolean => (turn + 1) % HASH_EVERY_TURNS === 0;

const handOver = (from: SeatId, round: number, target: SeatId, control: Control): Command =>
  ({ seat: from, round, type: 'setControl', target, control });

/** What both sorts of session do for the frame loop. */
abstract class BaseSession implements Session {
  abstract readonly role: Session['role'];
  localSeat: SeatId | null = null;
  protected acc = TURN_MS;
  protected disposed = false;
  private events: SimEvent[] = [];
  private sessionEvents: SessionEvent[] = [];

  constructor(protected game: Game) {
    this.open(game);
  }

  abstract send(command: Command): void;
  protected abstract tick(ms: number): void;
  protected abstract players(): { seat: SeatId; name: string }[];

  update(dtSec: number): Frame {
    if (!this.disposed) this.tick(Math.max(0, dtSec) * 1000);
    const { events, sessionEvents } = this;
    this.events = [];
    this.sessionEvents = [];
    return {
      scenario: this.game.scenario, state: this.game.sim.state, events, sessionEvents, localSeat: this.localSeat,
      alpha: Math.min(1, this.acc / TURN_MS),
    };
  }
  replay(): Replay {
    return this.game.toReplay();
  }
  save(name: string): SaveFile {
    return this.game.toSave(name, this.players());
  }
  dispose(): void {
    this.disposed = true;
    this.game.close();
  }

  /** Goes on with this game. */
  protected open(game: Game): void {
    if (game !== this.game) this.game.close();
    this.game = game;
    game.open(() => this.ready());
  }
  /** A turn can be taken back. The next frame does so, if there is one. */
  protected ready(): void {}
  /** Takes back what has been played. False while something still is. */
  protected collect(): boolean {
    for (const t of this.game.take()) {
      this.acc = Math.max(0, this.acc - TURN_MS);
      this.events.push(...t.events);
      this.played(t);
    }
    if (this.events.length > MAX_EVENTS) this.events.splice(0, this.events.length - MAX_EVENTS);
    if (this.game.next === this.game.turns) return true;
    this.acc = Math.min(this.acc, MAX_LATE_MS);
    return false;
  }
  protected played(_: Played): void {}
  protected emit(event: SessionEvent): void {
    this.sessionEvents.push(event);
    if (this.sessionEvents.length > MAX_EVENTS) this.sessionEvents.shift();
  }
}

export class OfflineSession extends BaseSession {
  readonly role = 'offline';
  private queue: Command[] = [];

  /** Bots take every seat but one. An absent friend's seat goes to a full bot, not to one that only holds it: nobody is coming back. */
  constructor(game: Game, seat: SeatId, private readonly names: { seat: SeatId; name: string }[]) {
    super(game);
    this.localSeat = seat;
    for (const { id } of game.scenario.seats) {
      const control = id === seat ? 'player' : 'bot';
      if (game.control(id) !== control) this.queue.push(handOver(seat, game.sim.state.clock.round, id, control));
    }
  }

  send(command: Command): void {
    const c = normal(command);
    if (c && c.seat === this.localSeat) this.queue.push(c);
  }
  protected tick(ms: number): void {
    this.acc += ms;
    while (this.collect() && this.acc >= TURN_MS) this.game.play([{ commands: this.queue.splice(0), bots: null, hash: __HP_TEST_BUILD__ && hashedAfter(this.game.next) }]);
  }
  protected players(): { seat: SeatId; name: string }[] {
    return this.names;
  }
}

/** What the host knows of a guest beyond its place in the list. */
interface Follower {
  /** When its link broke, or null while it stands and it has said hello. */
  down: number | null;
  /** Its last question, and when that was answered. */
  ask: number;
  answeredAt: number;
  /** The first turn that waits for its commands. */
  firstTurn: number;
  /** The last turn it has sent commands for. */
  through: number;
  /** Its commands, in order, not yet given to a turn. */
  pending: Command[];
  /** After a desync its hashes are not looked at before this time; longer each time it happens again. */
  hashAfter: number;
  heals: number;
}

export interface NetSessionOptions {
  deps: GameDeps;
  game: Game;
  transport: RoomTransport;
  host: boolean;
  /** In join order, this peer among them. */
  members: Member[];
  terms: Term[];
  /** The time in ms, to go on while the window is hidden. Left out in tests. */
  clock?: (() => number) | undefined;
}

export class NetSession extends BaseSession {
  role: 'host' | 'client';
  private readonly deps: GameDeps;
  private readonly transport: RoomTransport;
  private readonly selfId: PeerId;
  private hostId: PeerId;
  private members: Member[];
  private terms: Term[];
  /** Time as told by update(), in ms. */
  private time = 0;
  private waiting: SeatId[] = [];

  /** Every command this player has given since taking the seat. */
  private mine: Command[] = [];
  /** How many of them have gone to the present host, or, on the host, into a turn. */
  private sent = 0;
  /** Commands of this seat in the log before `mine` began, and in all now. */
  private before = 0;
  private seen = 0;

  // Host.
  private followers = new Map<PeerId, Follower>();
  /** Acts of the host for the next turn. */
  private acts: Command[] = [];
  private hashes = new Map<number, number>();
  private stalledAt: number | null = null;
  private saidWaitAt = 0;
  /** Who held a seat before the host gave it to a bot. */
  private former = new Map<SeatId, PeerId>();

  // Guest.
  /** Turns received and not yet given to the engine. */
  private queue: TurnInput[] = [];
  /** The room has given this peer the host's place, and it still plays what the last host ordered. */
  private taking = false;
  private held: [PeerId, Uint8Array][] = [];
  /** The next turn for which commands are to be sent. */
  private inputDue = 0;
  /** False from the moment something is known to be missing until the host has answered. */
  private synced = true;
  private wantAll = false;
  private ask = 1;
  private askedAt = 0;
  private heardAt = 0;
  private hostDown: number | null = null;
  private claimAt = 0;
  private saidLost = false;

  private readonly stops: (() => void)[] = [];
  private post: ReturnType<NonNullable<NetWatch['room']>> | undefined;
  private readonly clock: (() => number) | undefined;
  private lastFrame = 0;
  private lastTick = 0;

  constructor(options: NetSessionOptions) {
    super(options.game);
    this.deps = options.deps;
    this.transport = options.transport;
    this.selfId = options.transport.selfId;
    this.role = options.host ? 'host' : 'client';
    this.hostId = options.host ? this.selfId : options.transport.hostId;
    this.members = options.members;
    this.terms = options.terms;
    this.deps.watch?.hide(this.members.map((m) => m.name));
    this.takeOwnSeat();
    if (options.host) {
      for (const m of this.members) if (m.id !== this.selfId && m.here) this.followers.set(m.id, this.newFollower(null));
      this.settleSeats();
    } else {
      this.transport.connect(this.hostId);
      this.sendInput();
    }
    this.stops.push(
      this.transport.onMessage((from, bytes) => this.onMessage(from, bytes)),
      this.transport.onPeer((peer, change) => this.onPeer(peer, change)),
      this.transport.onHost((host) => this.onHost(host)),
      this.transport.onClosed((problem) => {
        // Links that stand go on without the room.
        if (this.transport.peers.length === 0) this.emit({ type: 'problem', problem });
      }),
    );
    if (__HP_TEST_BUILD__ && this.deps.watch?.room) {
      this.post = this.deps.watch.room({
        isHost: () => this.role === 'host',
        free: () => this.synced && !this.taking && this.received - this.game.turns <= 2 && this.transport.peers.includes(this.hostId),
        direct: () => this.transport.route(this.hostId) === 'direct',
        send: (to, bytes) => { const out = new Uint8Array(bytes.length + 1); out.set(bytes, 1); this.transport.send(to === 'host' ? this.hostId : to, out); },
        peers: () => [...this.followers].filter(([, f]) => f.down === null).map(([id]) => id),
      });
      this.stops.push(() => this.post?.stop());
    }
    this.clock = options.clock;
    if (this.clock) {
      this.lastFrame = this.lastTick = this.clock();
      const timer = setInterval(() => this.keepTime(), 250);
      this.stops.push(() => clearInterval(timer));
    }
  }

  send(command: Command): void {
    const c = this.disposed ? null : normal(command);
    if (!c) return;
    if (isHostAct(c)) {
      if (this.role === 'host') this.hostAct(c);
    } else if (c.seat === this.localSeat) {
      this.mine.push(c);
    }
  }

  override update(dtSec: number): Frame {
    if (this.clock) this.lastFrame = this.lastTick = this.clock();
    return super.update(dtSec);
  }

  override dispose(): void {
    if (this.disposed) return;
    super.dispose();
    for (const stop of this.stops) stop();
    this.transport.send('all', encode({ t: 'bye' }));
    this.transport.close();
  }

  protected tick(ms: number): void {
    this.time += ms;
    this.acc += ms;
    if (this.taking) this.takeOver();
    else if (this.role === 'host') this.hostTick();
    else this.guestTick();
  }

  protected players(): { seat: SeatId; name: string }[] {
    return this.members.flatMap((m) => (m.seat === null ? [] : [{ seat: m.seat, name: m.name }])).sort((a, b) => a.seat - b.seat);
  }

  protected override ready(): void {
    this.keepTime();
  }

  /** Browsers stop drawing a hidden window. The others must not stand still for it. */
  private keepTime(): void {
    if (!this.clock || this.disposed) return;
    const now = this.clock();
    if (now - this.lastFrame < HIDDEN_MS) return;
    const ms = Math.min(now - this.lastTick, 2000);
    this.lastTick = now;
    this.tick(ms);
  }

  // Both.

  private onMessage(from: PeerId, bytes: Uint8Array): void {
    if (this.disposed) return;
    // A piece of a recording begins with a nought, and no message of the game does.
    if (__HP_TEST_BUILD__ && bytes[0] === 0) { this.post?.hear(from, from === this.hostId, bytes.subarray(1)); return; }
    if (this.taking) {
      if (this.held.length < MAX_HELD) this.held.push([from, bytes]);
    } else if (this.role === 'host') {
      const msg = decodeFromGuest(bytes);
      if (msg) this.fromGuest(from, msg);
    } else if (from === this.hostId) {
      const msg = decodeFromHost(bytes);
      if (msg) this.fromHost(msg);
    }
    this.keepTime();
  }

  private onPeer(peer: PeerId, change: 'joined' | 'left'): void {
    if (this.role === 'host') {
      const f = this.followers.get(peer);
      // A link that came back still has to say hello: until then it counts as down.
      if (f) f.down ??= this.time;
    } else if (peer === this.hostId) {
      if (change === 'joined') {
        this.transport.connect(peer);
        this.requestSync(this.wantAll);
      } else {
        this.hostDown ??= this.time;
        this.synced = false;
      }
    }
  }

  private onHost(host: PeerId): void {
    if (this.disposed || host === this.hostId) return;
    this.hostId = host;
    this.emit({ type: 'hostChanged', host });
    this.held = [];
    this.taking = host === this.selfId;
    if (this.taking) this.takeOver();
    else this.follow();
  }

  private ownCommands(commands: readonly Command[]): number {
    let n = 0;
    for (const c of commands) if (c.seat === this.localSeat && !isHostAct(c)) n++;
    return n;
  }

  private countSeen(): number {
    let n = 0;
    for (const t of this.game.log) n += this.ownCommands(t.commands);
    n += this.ownCommands(this.game.underway);
    for (const t of this.queue) n += this.ownCommands(t.commands);
    return n;
  }

  /** Reads this peer's seat from the list, and starts afresh when it is another one. */
  private takeOwnSeat(): void {
    const seat = this.members.find((m) => m.id === this.selfId)?.seat ?? null;
    if (seat === this.localSeat) return;
    this.localSeat = seat;
    this.mine = [];
    this.sent = 0;
    this.before = this.seen = this.countSeen();
  }

  /** Forgets what was sent and has not come back, so that it is sent again. */
  private rewindSent(): void {
    this.sent = Math.min(Math.max(0, this.seen - this.before), this.mine.length);
  }

  private setWaiting(seats: SeatId[]): void {
    if (seats.join() === this.waiting.join()) return;
    this.waiting = seats;
    this.emit({ type: 'waitingFor', seats });
  }

  // Host.

  private newFollower(down: number | null): Follower {
    return {
      down, ask: 0, answeredAt: -Infinity, firstTurn: this.game.next + COMMAND_DELAY_TURNS, through: -1, pending: [],
      hashAfter: 0, heals: 0,
    };
  }

  private act(target: SeatId, control: Control): void {
    this.acts.push(handOver(this.localSeat ?? target, this.game.sim.state.clock.round, target, control));
  }

  /** Brings seat control in line with who is here: at the start, on resuming, and after taking over from another host. */
  private settleSeats(): void {
    for (const { id } of this.game.scenario.seats) {
      const now = this.game.control(id);
      const holder = this.members.find((m) => m.seat === id);
      const want: Control | undefined = holder ? (holder.here ? 'player' : 'botHolding') : now === 'player' ? 'bot' : now;
      if (want !== undefined && want !== now) this.act(id, want);
    }
  }

  private hostTick(): void {
    // Cut off from everybody: the others may have gone on without us, so do not run ahead at once.
    const isolated = !this.transport.online && this.transport.peers.length === 0;
    for (const m of [...this.members]) {
      const f = this.followers.get(m.id);
      if (m.here && f && f.down !== null && this.time - f.down > (isolated ? ISOLATED_MS : PEER_GRACE_MS)) this.sendAway(m);
    }
    for (let steps = 0; this.collect() && this.acc >= TURN_MS && steps < MAX_STEPS; steps++) {
      const missing = this.missing();
      if (missing.length > 0) {
        this.stall(missing);
        break;
      }
      if (this.stalledAt !== null) {
        this.stalledAt = null;
        if (this.waiting.length > 0) this.sayWaiting([]);
      }
      this.orderTurn();
    }
  }

  /** Those whose commands for the next turn are not in. */
  private missing(): Member[] {
    const n = this.game.turns;
    return this.members.filter((m) => {
      const f = this.followers.get(m.id);
      return f !== undefined && m.here && m.seat !== null && n >= f.firstTurn && f.through < n;
    });
  }

  private stall(missing: Member[]): void {
    this.stalledAt ??= this.time;
    this.acc = Math.min(this.acc, MAX_LATE_MS);
    const waited = this.time - this.stalledAt;
    if (waited > SILENT_MS) {
      const cutOff = !this.transport.online && this.transport.peers.length === 0;
      if (!cutOff) for (const m of missing) this.sendAway(m);
    } else if (waited > NOTICE_MS) {
      const seats = missing.map((m) => m.seat as SeatId).sort((a, b) => a - b);
      if (seats.join() !== this.waiting.join() || this.time - this.saidWaitAt > WAIT_EVERY_MS) this.sayWaiting(seats);
    }
  }

  private sayWaiting(seats: SeatId[]): void {
    this.saidWaitAt = this.time;
    this.setWaiting(seats);
    this.transport.send('all', encode({ t: 'wait', seats }));
  }

  private orderTurn(): void {
    const n = this.game.turns;
    const commands = this.acts.splice(0);
    const own = this.mine.slice(this.sent, this.sent + MAX_COMMANDS_PER_TURN);
    this.sent += own.length;
    this.seen += own.length;
    commands.push(...own);
    for (const m of this.members) {
      const f = this.followers.get(m.id);
      if (f && m.here && m.seat !== null && n >= f.firstTurn) commands.push(...f.pending.splice(0, 5 * MAX_COMMANDS_PER_TURN));
    }
    // Stable, so within a seat they stay in the order they were sent.
    commands.sort((a, b) => a.seat - b.seat);
    this.game.play([{ commands, bots: null, hash: hashedAfter(n) }]);
  }

  protected override played(t: Played): void {
    const after = t.turn + 1;
    if (t.hash !== null) {
      this.hashes.set(after, t.hash);
      this.hashes.delete(after - 40 * HASH_EVERY_TURNS);
    }
    if (this.role === 'client') {
      if (this.synced && t.hash !== null) this.toHost({ t: 'hash', n: after, h: t.hash });
      return;
    }
    // One that was ordered before another peer took this one's place has stayed here, and is not sent now.
    if (!t.own) return;
    this.transport.send('all', encode({ t: 'turn', n: t.turn, c: t.commands, b: [...t.bots] }));
    this.deps.watch?.sent(t.turn);
  }

  private sendAway(m: Member): void {
    if (!m.here) return;
    m.here = false;
    if (m.seat !== null) this.act(m.seat, 'botHolding');
    this.emit({ type: 'peerLeft', peer: m.id, seat: m.seat });
    this.tellMembers();
  }

  private giveBack(m: Member, f: Follower): void {
    m.here = true;
    f.firstTurn = this.game.next + COMMAND_DELAY_TURNS;
    if (m.seat !== null) this.act(m.seat, 'player');
    this.emit({ type: 'peerJoined', peer: m.id, seat: m.seat });
    this.tellMembers();
  }

  private tellMembers(): void {
    this.deps.watch?.hide(this.members.map((m) => m.name));
    this.transport.send('all', encode({ t: 'members', members: this.members }));
  }

  private hostAct(c: Command): void {
    if (c.type !== 'setControl') {
      this.acts.push(c);
      return;
    }
    const { target } = c;
    if (!this.game.scenario.seats[target]) return;
    const holder = this.members.find((m) => m.seat === target);
    if (c.control === 'player') {
      // The seat goes back to whoever had it, or to the first who only watches. With nobody there the game would wait for ever.
      const free = this.members.filter((m) => m.here && m.seat === null);
      const next = free.find((m) => m.id === this.former.get(target)) ?? free[0];
      if (holder || !next) return;
      next.seat = target;
      const f = this.followers.get(next.id);
      if (f) {
        f.firstTurn = this.game.next + COMMAND_DELAY_TURNS;
        f.pending = [];
      }
    } else if (holder) {
      this.former.set(target, holder.id);
      holder.seat = null;
    }
    this.acts.push(c);
    this.takeOwnSeat();
    this.tellMembers();
  }

  private fromGuest(from: PeerId, msg: FromGuest): void {
    if (msg.t === 'hello') {
      this.greet(from, msg);
      return;
    }
    const f = this.followers.get(from);
    const m = this.members.find((x) => x.id === from);
    // Until it has said hello on this link, what it says belongs to an older one.
    if (!f || !m || f.down !== null) return;
    if (msg.t === 'in') this.takeInput(m, f, msg);
    else if (msg.t === 'hash') this.compare(m, f, msg.n, msg.h);
    else if (msg.t === 'bye') this.sendAway(m);
  }

  private takeInput(m: Member, f: Follower, msg: Extract<FromGuest, { t: 'in' }>): void {
    const n = this.game.turns;
    // Nobody can answer turns that have not been ordered.
    if (m.seat === null || msg.n >= n + COMMAND_DELAY_TURNS) return;
    f.through = Math.max(f.through, msg.n);
    // A guest sends these as soon as it has the turn before them.
    this.deps.watch?.answered(m.seat, msg.n - COMMAND_DELAY_TURNS);
    for (const c of msg.c) {
      // A command for a seat its sender does not hold, or an act of the host, is refused here.
      if (isCommand(c) && c.seat === m.seat && !isHostAct(c)) f.pending.push(c);
    }
    if (f.pending.length > MAX_PENDING) {
      // No hand gives orders that fast.
      f.pending = [];
      this.transport.send(m.id, encode({ t: 'refuse', problem: 'removed' }));
      this.followers.delete(m.id);
      this.sendAway(m);
    } else if (!m.here && msg.n >= n - RETURN_LAG_TURNS) {
      this.giveBack(m, f);
    }
  }

  private compare(m: Member, f: Follower, n: number, hash: number): void {
    this.deps.watch?.behind(m.seat, this.game.turns - n);
    const right = this.hashes.get(n);
    if (right === undefined || this.time < f.hashAfter) return;
    if (right === hash) {
      f.heals = 0;
      return;
    }
    f.hashAfter = this.time + Math.min(60_000, 1000 * 2 ** f.heals++);
    this.emit({ type: 'desync', turn: n, peer: m.id });
    this.deps.watch?.differ({ turn: n, seat: m.seat, here: right, there: hash });
    this.transport.send(m.id, encode({ t: 'desync', n, h: right }));
  }

  /** Someone new, someone who was gone, or someone who missed something. */
  private greet(from: PeerId, msg: Extract<FromGuest, { t: 'hello' }>): void {
    if (!sameGame(msg)) {
      this.transport.send(from, encode({ t: 'refuse', problem: 'versionDiffers', version: GAME_VERSION }));
      return;
    }
    const name = cleanName(msg.name);
    let m = this.members.find((x) => x.id === from);
    if (!m) {
      // A player who comes back on another machine, or to a save, is known by name, if whoever had the seat is
      // not connected. That can be before the grace has run out: a program is quickly started again.
      const gone = (x: Member): boolean => x.id !== this.selfId && !this.transport.peers.includes(x.id);
      m = this.members.find((x) => x.seat !== null && sameName(x.name, name) && gone(x));
      if (m) {
        this.followers.delete(m.id);
        m.id = from;
        this.tellMembers();
      } else {
        this.members = this.members.filter((x) => x.here || x.seat !== null);
        m = { id: from, name, seat: null, here: false };
        this.members.push(m);
      }
    }
    const old = this.followers.get(from);
    if (old && old.down === null && old.ask === msg.ask && this.time - old.answeredAt < ANSWER_AGAIN_MS) return;
    // What it had sent and we have not used, it will send again: it counts what came back.
    const f = { ...this.newFollower(null), ask: msg.ask, answeredAt: this.time, hashAfter: old?.hashAfter ?? 0, heals: old?.heals ?? 0 };
    this.followers.set(from, f);
    // A player gets the seat back with the first commands, once caught up. Someone who watches is simply here.
    if (!m.here && m.seat === null) this.giveBack(m, f);
    const { terms, members } = this;
    const to = this.game.turns;
    if (msg.have && this.knows(msg.have.term, msg.have.turn)) {
      const { turn } = msg.have;
      this.transport.send(from, encode({ t: 'missed', ask: msg.ask, terms, members, from: turn, to, log: this.logFrom(turn) }));
    } else {
      this.transport.send(from, encode({ t: 'game', ask: msg.ask, terms, members, save: this.save('') }));
    }
  }

  private logFrom(turn: number): TurnCommands[] {
    const { log } = this.game;
    let i = log.length;
    while (i > 0 && log[i - 1]!.turn >= turn) i--;
    return log.slice(i);
  }

  /** Whether a history that ends in this term, at this turn, is a beginning of ours, and recent. */
  private knows(term: string, turn: number): boolean {
    const i = this.terms.findIndex((t) => t.id === term);
    if (i < 0) return false;
    const end = this.terms[i + 1]?.start ?? this.game.turns;
    return turn <= end && this.game.turns - turn <= CATCH_UP_TURNS;
  }

  /** What has arrived has been ordered, bots and all: it counts, and is played before this peer orders anything. */
  private takeOver(): void {
    while (this.collect()) {
      if (this.queue.length > 0) {
        this.game.play(this.queue.splice(0));
        continue;
      }
      this.taking = false;
      this.becomeHost();
      for (const [from, bytes] of this.held.splice(0)) this.onMessage(from, bytes);
      return;
    }
  }

  private becomeHost(): void {
    this.role = 'host';
    this.synced = true;
    this.wantAll = false;
    this.hostDown = null;
    this.saidLost = false;
    // Every turn of the terms before has been played here by now.
    this.terms = [...this.terms.slice(-900), { id: randomId(), start: this.game.turns }];
    this.followers = new Map();
    for (const m of this.members) if (m.id !== this.selfId && m.here) this.followers.set(m.id, this.newFollower(this.time));
    const self = this.members.find((m) => m.id === this.selfId);
    if (self) self.here = true;
    this.hashes.clear();
    this.acts = [];
    this.former.clear();
    this.stalledAt = null;
    this.acc = 0;
    this.rewindSent();
    this.settleSeats();
    this.setWaiting([]);
  }

  // Guest.

  private get hostSeat(): SeatId | null {
    return this.members.find((m) => m.id === this.hostId)?.seat ?? null;
  }
  /** The present turn of the host as far as it is known here. */
  private get received(): number {
    return this.game.next + this.queue.length;
  }

  private follow(): void {
    this.role = 'client';
    this.followers.clear();
    this.acts = [];
    this.hostDown = this.transport.peers.includes(this.hostId) ? null : this.time;
    this.heardAt = this.time;
    this.setWaiting([]);
    this.transport.connect(this.hostId);
    this.requestSync(this.wantAll);
  }

  private requestSync(all: boolean): void {
    this.synced = false;
    this.wantAll = all;
    this.ask++;
    this.sayHello();
  }

  private sayHello(): void {
    this.askedAt = this.time;
    const name = this.members.find((m) => m.id === this.selfId)?.name ?? '';
    const have = this.wantAll ? null : { term: this.terms.at(-1)?.id ?? '', turn: this.received };
    this.transport.send(this.hostId, encode({ t: 'hello', protocol: PROTOCOL_VERSION, version: GAME_VERSION, name, ask: this.ask, have }));
  }

  private guestTick(): void {
    if (this.collect()) {
      // What is due by the clock, and all but two of those that have come in meanwhile.
      const due = Math.min(this.queue.length, MAX_STEPS, Math.max(Math.floor(this.acc / TURN_MS), this.queue.length - 2));
      if (due > 0) this.game.play(this.queue.splice(0, due));
      this.collect();
    }
    if (this.received === this.game.turns) this.acc = Math.min(this.acc, TURN_MS);
    this.sendInput();
    this.watchHost();
  }

  private toHost(msg: FromGuest): void {
    this.transport.send(this.hostId, encode(msg));
  }

  /** Commands go out as soon as a turn has come in, for COMMAND_DELAY_TURNS after it. */
  private sendInput(): void {
    if (!this.synced || this.localSeat === null || this.role === 'host') return;
    for (; this.inputDue < this.received + COMMAND_DELAY_TURNS && this.received - this.game.turns <= MAX_LEAD_TURNS; this.inputDue++) {
      const c = this.mine.slice(this.sent, this.sent + MAX_COMMANDS_PER_TURN);
      this.sent += c.length;
      this.toHost({ t: 'in', n: this.inputDue, c });
      this.deps.watch?.sent(this.inputDue);
    }
  }

  private watchHost(): void {
    const linked = this.transport.peers.includes(this.hostId);
    if (this.hostDown === null) {
      if (this.time - this.heardAt <= SILENT_MS + 2 * WAIT_EVERY_MS) {
        if (!this.synced && linked && this.time - this.askedAt > ASK_AGAIN_MS) this.sayHello();
        return;
      }
      this.hostDown = this.time;
    }
    if (linked && !this.synced && this.time - this.askedAt > ASK_AGAIN_MS) this.sayHello();
    const gone = this.time - this.hostDown;
    if (gone > NOTICE_MS) {
      const seat = this.members.find((m) => m.id === this.hostId)?.seat ?? null;
      this.setWaiting(seat === null ? [] : [seat]);
    }
    if (gone > ISOLATED_MS && !this.saidLost) {
      this.saidLost = true;
      this.emit({ type: 'problem', problem: 'hostLost' });
    }
    // Without the room there is no telling who is left: keep trying to get back in.
    if (gone <= HOST_GRACE_MS || !this.transport.online || this.time < this.claimAt) return;
    const next = this.members.filter((m) => m.here && m.id !== this.hostId && (m.id === this.selfId || this.transport.peers.includes(m.id)));
    const at = next.findIndex((m) => m.id === this.selfId);
    const rank = at < 0 ? next.length : at;
    if (gone - HOST_GRACE_MS < rank * CLAIM_STEP_MS) return;
    this.claimAt = this.time + CLAIM_STEP_MS;
    this.transport.claimHost();
  }

  private fromHost(msg: FromHost): void {
    this.heardAt = this.time;
    // A sign of life ends the wait, but only an answer ends a break in the link.
    if (this.synced) this.hostDown = null;
    switch (msg.t) {
      case 'turn':
        if (msg.n === this.received) {
          if (this.synced) this.setWaiting([]);
          this.queue.push({ commands: msg.c, bots: msg.b, hash: hashedAfter(msg.n) });
          this.seen += this.ownCommands(msg.c);
          this.deps.watch?.answered(this.hostSeat, msg.n);
          this.deps.watch?.behind(this.hostSeat, this.received - this.game.turns);
          this.sendInput();
        } else if (msg.n > this.received && this.synced) {
          this.requestSync(false);
        }
        return;
      case 'wait':
        this.setWaiting(msg.seats);
        return;
      case 'members':
        this.setMembers(msg.members);
        this.sendInput();
        return;
      case 'missed':
        this.takeMissed(msg);
        return;
      case 'game':
        this.takeGame(msg);
        return;
      case 'desync':
        this.emit({ type: 'desync', turn: msg.n, peer: this.selfId });
        this.deps.watch?.differ({ turn: msg.n, seat: this.hostSeat, here: this.hashes.get(msg.n) ?? null, there: msg.h ?? null });
        this.requestSync(true);
        return;
      case 'refuse':
        this.emit({ type: 'problem', problem: problemOf(msg) });
        return;
      case 'bye':
        // It said so itself: no need to wait for it.
        this.hostDown = this.time - HOST_GRACE_MS;
        this.synced = false;
        return;
      case 'lobby':
        return;
    }
  }

  private setMembers(members: Member[]): void {
    for (const now of members) {
      if (now.id === this.selfId) continue;
      const was = this.members.find((m) => m.id === now.id)?.here ?? false;
      if (was !== now.here) this.emit({ type: now.here ? 'peerJoined' : 'peerLeft', peer: now.id, seat: now.seat });
    }
    this.members = members;
    this.deps.watch?.hide(members.map((m) => m.name));
    const had = this.localSeat;
    this.takeOwnSeat();
    if (this.localSeat === had) return;
    this.inputDue = this.received - 1 + COMMAND_DELAY_TURNS;
    if (this.localSeat === null) this.emit({ type: 'problem', problem: 'removed' });
  }

  private takeMissed(msg: Extract<FromHost, { t: 'missed' }>): void {
    if (msg.ask !== this.ask || this.synced) return;
    if (msg.from > this.received || msg.to < this.received || msg.to - msg.from > CATCH_UP_TURNS) {
      this.requestSync(true);
      return;
    }
    const byTurn = new Map(msg.log.map((t) => [t.turn, t]));
    for (let n = this.received; n < msg.to; n++) {
      const { commands = [], bots = [] } = byTurn.get(n) ?? {};
      this.queue.push({ commands, bots, hash: hashedAfter(n) });
      this.seen += this.ownCommands(commands);
    }
    this.caughtUp(msg.terms, msg.members);
  }

  private takeGame(msg: Extract<FromHost, { t: 'game' }>): void {
    if (msg.ask !== this.ask || this.synced) return;
    try {
      this.open(Game.load(this.deps, msg.save));
    } catch (err) {
      this.emit({ type: 'problem', problem: err instanceof NetError ? err.problem : 'saveUnreadable' });
      // Asking again would bring the same answer.
      this.askedAt = Infinity;
      return;
    }
    this.queue = [];
    this.seen = this.countSeen();
    this.acc = 0;
    this.emit({ type: 'resynced', turn: this.game.turns });
    this.caughtUp(msg.terms, msg.members);
  }

  private caughtUp(terms: Term[], members: Member[]): void {
    this.terms = terms;
    this.synced = true;
    this.wantAll = false;
    this.hostDown = null;
    this.saidLost = false;
    this.setWaiting([]);
    this.setMembers(members);
    this.rewindSent();
    this.inputDue = this.received - 1 + COMMAND_DELAY_TURNS;
    this.sendInput();
  }
}
