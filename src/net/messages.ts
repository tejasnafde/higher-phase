// What peers of a game say to each other. A star: guests speak to the host and
// the host to the guests. Everything here arrives from another machine, so
// decode() gives back a checked message or null, and never throws.
import type { Command } from '../shared/commands';
import { MAX_SEATS } from '../shared/constants';
import type { SeatId } from '../shared/ids';
import type { LobbySeat, PeerId, Replay, SaveFile, SessionProblem, TurnCommands } from '../shared/net';
import type { BotAct } from '../shared/sim';
import { fromUtf8, toUtf8 } from './bytes';
import { type Check, count, countOrNull, flag, list, obj, optional, orNull, tagged, text, textUpTo, word } from './check';
import { isBotAct, isCommand } from './check-command';

/** Someone in the game, here or away. The list is in join order, which is the order in which the host's place passes on. */
export interface Member {
  id: PeerId;
  name: string;
  seat: SeatId | null;
  /** False while a bot holds the seat. */
  here: boolean;
}

/** The turns one host ordered, from `start` on. A peer's history is known by the last term it saw and its turn. */
export interface Term {
  id: string;
  start: number;
}

export type FromGuest =
  /** Asks for a place, or for what was missed. `have` is null when it has no world, or a wrong one. */
  | { t: 'hello'; protocol: number; version?: string; name: string; ask: number; have: { term: string; turn: number } | null }
  | { t: 'seat'; seat: SeatId | null }
  | { t: 'line'; line: number }
  | { t: 'ready'; ready: boolean }
  /** This seat's commands for turn n. Checked one by one, so one bad command does not hold up the turn. */
  | { t: 'in'; n: number; c: unknown[] }
  /** The hash after n turns. */
  | { t: 'hash'; n: number; h: number }
  | { t: 'bye' };

export type FromHost =
  | { t: 'lobby'; scenario: string; seats: LobbySeat[]; watching: { peer: PeerId; name: string }[] }
  /** The whole game: at the start, for a newcomer, and after a desync. `ask` is 0 at the start. */
  | { t: 'game'; ask: number; terms: Term[]; members: Member[]; save: SaveFile }
  /** Only the turns missed, from `from` up to but not including `to`. Turns not in the log were empty. */
  | { t: 'missed'; ask: number; terms: Term[]; members: Member[]; from: number; to: number; log: TurnCommands[] }
  /** Turn n: the players' commands, and what the bots do after them, which only the host works out. */
  | { t: 'turn'; n: number; c: Command[]; b: BotAct[] }
  /** Also sent as a sign of life while the game waits. */
  | { t: 'wait'; seats: SeatId[] }
  | { t: 'members'; members: Member[] }
  /** Your hash after n turns is wrong, the host's is h: ask for the game. */
  | { t: 'desync'; n: number; h?: number }
  | { t: 'refuse'; problem: SessionProblem; version?: string }
  | { t: 'bye' };

/** Longest message a host reads from a guest. */
export const MAX_GUEST_BYTES = 256 * 1024;
/** Most commands a guest sends for one turn. A longer plan goes on in the next. */
export const MAX_COMMANDS_PER_TURN = 100;
/** Longest name of a player. */
export const MAX_NAME = 24;

const MAX_LOG = 1_000_000;
const MAX_MEMBERS = 64;
const MAX_TERMS = 1000;

const peerId = textUpTo(64);
const command: Check<Command> = isCommand;
const bots = list(isBotAct, 100_000);
const turnCommands = obj<TurnCommands>({ turn: count, commands: list(command, 100_000), bots: optional(bots) });
const member = obj<Member>({ id: peerId, name: text, seat: countOrNull, here: flag });
const members = list(member, MAX_MEMBERS);
const terms = list(obj<Term>({ id: textUpTo(64), start: count }), MAX_TERMS);
const seats = list<SeatId>(count, MAX_SEATS);

const replay = obj<Replay>({
  protocol: count,
  scenario: obj<Replay['scenario']>({ key: text, version: count }),
  seed: count,
  seats: list(obj<Replay['seats'][number]>({ seat: count, name: text, line: count, bot: flag }), MAX_SEATS),
  log: list(turnCommands, MAX_LOG),
  turns: count,
});
/** The shape of a save, whether from a file or a peer. */
export const isSaveFile = obj<SaveFile>({
  replay, snapshot: textUpTo(64 * 1024 * 1024), hash: count, name: text,
  players: optional(list(obj<{ seat: SeatId; name: string }>({ seat: count, name: text }), MAX_SEATS)),
});

const fromGuest = tagged<FromGuest, 't'>('t', {
  hello: {
    protocol: count, version: optional(textUpTo(40)), name: textUpTo(200), ask: count,
    have: orNull(obj<{ term: string; turn: number }>({ term: textUpTo(64), turn: count })),
  },
  seat: { seat: countOrNull },
  line: { line: count },
  ready: { ready: flag },
  in: { n: count, c: list((v): v is unknown => v !== undefined, MAX_COMMANDS_PER_TURN) },
  hash: { n: count, h: count },
  bye: {},
});
const fromHost = tagged<FromHost, 't'>('t', {
  lobby: {
    scenario: text,
    seats: list(obj<LobbySeat>({ seat: count, peer: orNull(peerId), name: text, line: count, ready: flag }), MAX_SEATS),
    watching: list(obj<{ peer: PeerId; name: string }>({ peer: peerId, name: text }), MAX_MEMBERS),
  },
  game: { ask: count, terms, members, save: isSaveFile },
  missed: { ask: count, terms, members, from: count, to: count, log: list(turnCommands, MAX_LOG) },
  turn: { n: count, c: list(command, 100_000), b: bots },
  wait: { seats },
  members: { members },
  desync: { n: count, h: optional(count) },
  refuse: {
    problem: word<SessionProblem>({
      roomNotFound: true, roomFull: true, cannotConnect: true, signallingDown: true, versionDiffers: true,
      olderThanHost: true, newerThanHost: true, saveOtherVersion: true,
      saveUnreadable: true, hostLost: true, removed: true,
    }),
    version: optional(textUpTo(40)),
  },
  bye: {},
});

export const encode = (msg: FromGuest | FromHost): Uint8Array => toUtf8(JSON.stringify(msg));

function decode<T>(bytes: Uint8Array, check: Check<T>): T | null {
  const s = fromUtf8(bytes);
  if (s === null) return null;
  try {
    const v: unknown = JSON.parse(s);
    return check(v) ? v : null;
  } catch {
    // Not JSON, or nested so deeply that the parser gave up.
    return null;
  }
}
export const decodeFromGuest = (bytes: Uint8Array): FromGuest | null =>
  bytes.length > MAX_GUEST_BYTES ? null : decode(bytes, fromGuest);
export const decodeFromHost = (bytes: Uint8Array): FromHost | null => decode(bytes, fromHost);

/** A name fit to show: no control characters, no runs of blanks, not too long. */
export function cleanName(name: string): string {
  const s = name.replace(/[\p{C}\s]+/gu, ' ').trim();
  return [...s].slice(0, MAX_NAME).join('').trim() || 'Delegate';
}
export const sameName = (a: string, b: string): boolean => a.toLowerCase() === b.toLowerCase();
