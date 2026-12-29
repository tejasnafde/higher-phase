// Sessions and transports. Lockstep: every peer runs the same sim and only
// commands travel. A session owns its sim and hides whether the game is
// offline, hosted here or hosted by a peer.
import type { Command } from './commands';
import type { SimEvent } from './events';
import type { LineId, SeatId } from './ids';
import type { Scenario } from './scenario';
import type { BotAct } from './sim';
import type { WorldState } from './state';

/** Names a peer for the length of a session. */
export type PeerId = string;

/** Moves bytes between peers, in order and without loss. In-memory for tests, WebRTC or the signalling relay in play. */
export interface Transport {
  /** This peer. */
  readonly selfId: PeerId;
  /** Peers connected now, in join order. */
  readonly peers: readonly PeerId[];
  /** Sends to one peer or to all. */
  send(to: PeerId | 'all', bytes: Uint8Array): void;
  /** Called for each message. Returns a function that stops it. */
  onMessage(cb: (from: PeerId, bytes: Uint8Array) => void): () => void;
  /** Called when a peer joins or leaves. Returns a function that stops it. */
  onPeer(cb: (peer: PeerId, change: 'joined' | 'left') => void): () => void;
  /** Whether a peer is reached directly or through the relay. */
  route(peer: PeerId): 'direct' | 'relay' | 'none';
  /** Leaves and frees everything. */
  close(): void;
}

/** One seat in the lobby. */
export interface LobbySeat {
  /** The delegation. */
  seat: SeatId;
  /** The peer that plays it, or null for a bot. */
  peer: PeerId | null;
  /** The player's name, or '' for a bot. */
  name: string;
  /** The line it opens with. */
  line: LineId;
  /** Ready to start. Bots always are. */
  ready: boolean;
}

/** A room before the game, for up to ten seats. */
export interface Lobby {
  /** The code friends type to join. */
  readonly code: string;
  /** This peer. */
  readonly selfId: PeerId;
  /** The peer that orders turns now. */
  readonly hostId: PeerId;
  /** The scenario on the table. */
  readonly scenarioKey: string;
  /** Seats in seat order. */
  readonly seats: readonly LobbySeat[];
  /** Peers who have not taken a seat. */
  readonly watching: readonly { peer: PeerId; name: string }[];
  /** Called after any change. Returns a function that stops it. */
  onChange(cb: () => void): () => void;
  /** Takes a free seat, or gives one's own up with null. */
  takeSeat(seat: SeatId | null): void;
  /** Picks a line for one's own seat. */
  setLine(line: LineId): void;
  /** Says whether one is ready. */
  setReady(ready: boolean): void;
  /** Host only: puts another scenario on the table. */
  setScenario(key: string): void;
  /** Host only: starts, or resumes the save given to hostLobby. Bots fill the empty seats. */
  start(): void;
  /** Called on every peer when the game begins. Returns a function that stops it. */
  onStart(cb: (session: Session) => void): () => void;
  /** Called when the room is lost. Returns a function that stops it. */
  onError(cb: (reason: SessionProblem) => void): () => void;
  /** Leaves the room. */
  leave(): void;
}

/** One lockstep turn: the players' commands, in seat order and then in the order they were sent, and the acts of the bots. */
export interface TurnCommands {
  /** The turn. */
  turn: number;
  /** Its commands. */
  commands: Command[];
  /** What the bots did after them, as the host of that turn worked it out. Missing when they did nothing. */
  bots?: BotAct[];
}

/** A replay: the seed and the command log give back the whole game. */
export interface Replay {
  /** PROTOCOL_VERSION when it was written. */
  protocol: number;
  /** The scenario, by key and version. */
  scenario: { key: string; version: number };
  /** The seed. */
  seed: number;
  /** Seats as the game began. */
  seats: { seat: SeatId; name: string; line: LineId; bot: boolean }[];
  /** Turns in which somebody did something; the others were empty. */
  log: TurnCommands[];
  /** Turns played. */
  turns: number;
}

/** A save: a replay, and a snapshot so that a long game resumes at once. */
export interface SaveFile {
  /** Seed and command log. */
  replay: Replay;
  /** Sim.snapshot() at replay.turns, in base64. */
  snapshot: string;
  /** Sim.hash() at that turn: a resumed game must match it. */
  hash: number;
  /** What the player called it. */
  name: string;
  /** Who held which seat when it was saved, so that a player who comes back by name finds the seat again. */
  players?: { seat: SeatId; name: string }[];
}

/** What can go wrong with a room or a session. The ui has the words. */
export type SessionProblem =
  | 'roomNotFound' | 'roomFull' | 'cannotConnect' | 'signallingDown' | 'versionDiffers' | 'saveUnreadable'
  | 'hostLost' | 'removed'
  /** The same as versionDiffers, where it is known which side has the older game. */
  | 'olderThanHost' | 'newerThanHost'
  /** A save from a version whose games this one cannot go on with. */
  | 'saveOtherVersion';

/** What the calls of NetApi throw or reject with, so that the ui can find the words. */
export class NetError extends Error {
  constructor(
    /** What went wrong. */
    readonly problem: SessionProblem,
  ) {
    super(problem);
    this.name = 'NetError';
  }
}

/** Things a session reports beside the sim's own events. */
export type SessionEvent =
  /** A peer joined or came back. */
  | { type: 'peerJoined'; peer: PeerId; seat: SeatId | null }
  /** A peer has gone; a bot holds its seat under the standing orders. */
  | { type: 'peerLeft'; peer: PeerId; seat: SeatId | null }
  /** The game waits for these seats' commands. An empty list means it goes on. */
  | { type: 'waitingFor'; seats: SeatId[] }
  /** Hashes differed at this turn; the host sends a snapshot. */
  | { type: 'desync'; turn: number; peer: PeerId }
  /** The snapshot has been taken over. */
  | { type: 'resynced'; turn: number }
  /** The next peer in join order now orders turns. */
  | { type: 'hostChanged'; host: PeerId }
  /** The session cannot go on here. */
  | { type: 'problem'; problem: SessionProblem };

/** What the frame loop gets back from a session: everything ui, render and audio need. */
export interface Frame {
  /** The scenario being played. */
  scenario: Scenario;
  /** The world now. Read only. */
  state: WorldState;
  /** What happened since the last frame, each event once. */
  events: readonly SimEvent[];
  /** Session events since the last frame, each once. */
  sessionEvents: readonly SessionEvent[];
  /** The seat played here, or null for a spectator. */
  localSeat: SeatId | null;
  /** Progress from the last turn to the next, 0 to 1, for smooth drawing. */
  alpha: number;
}

/** A game in progress. */
export interface Session {
  /** Offline, ordering turns, or following. It can change when the host leaves. */
  readonly role: 'offline' | 'host' | 'client';
  /** The seat played here, or null. */
  readonly localSeat: SeatId | null;
  /** Queues a command for a turn soon to come. The session sets nothing: seat and round are the sender's. */
  send(command: Command): void;
  /** Call once per rendered frame with the seconds passed. Steps the sim when turns are complete. */
  update(dtSec: number): Frame;
  /** The replay so far. */
  replay(): Replay;
  /** A save of this moment. Any peer can save. */
  save(name: string): SaveFile;
  /** Leaves and frees everything. */
  dispose(): void;
}

/** What an offline game needs. */
export interface OfflineOptions {
  /** The scenario. */
  scenario: Scenario;
  /** The seed. */
  seed: number;
  /** The seat played here; bots hold the rest. */
  seat: SeatId;
  /** The player's opening line, or null for the seat's own. */
  line: LineId | null;
}

/** What src/net offers. */
export interface NetApi {
  /** Starts a game against bots, with no network. */
  playOffline(options: OfflineOptions): Session;
  /** Resumes a save offline. The seat is the one to play. */
  resumeOffline(save: SaveFile, seat: SeatId): Session;
  /** Opens a room for a new game or for a save. */
  hostLobby(playerName: string, scenarioKey: string, save: SaveFile | null): Promise<Lobby>;
  /** Joins a room by code, or rejoins a running game and gets one's seat back. */
  joinLobby(code: string, playerName: string): Promise<Lobby>;
  /** Joins by address in the same room or house, without signalling. */
  joinDirect(address: string, playerName: string): Promise<Lobby>;
}

/** Finds a scenario by key. src/main.ts passes it to net and ui. */
export type FindScenario = (key: string) => Scenario | null;
