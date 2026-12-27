// What a peer and the room server say to each other. signal/ reads this file
// too, so it holds no browser, Node or Worker API.
//
// Text messages are JSON. Binary messages are frames for one peer: 8 bytes of
// peer id, then the bytes to pass on. On the way in the id is the addressee's;
// the server puts the sender's in its place, so nobody can speak as another.

/** This game's own rooms, in case the server is shared with another game. */
export const ROOM_PATH = '/higher-phase/room/';

/** No 0 or O, 1, I or L: codes are read out loud. */
export const CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
export const CODE_LENGTH = 6;
export const CODE_PATTERN = new RegExp(`^[${CODE_ALPHABET}]{${CODE_LENGTH}}$`);
/** The one room of a server that a player runs at home. Its address is all there is to know. */
export const DIRECT_CODE = 'DRCTHP';

export const PEER_ID_LENGTH = 8;
/** Longest text message. An offer for one data channel is about 1 kB. */
export const MAX_TEXT_CHARS = 16_384;
/** Longest frame, id included. */
export const MAX_FRAME_BYTES = 64 * 1024;
/** Peers in a room at once. */
export const MAX_PEERS = 10;

/** The server answers this text with PONG, without waking the room. */
export const PING = 'ping';
export const PONG = 'pong';
export const PING_EVERY_MS = 10_000;

export type RoomRefusal =
  | 'bad-code' | 'taken' | 'not-found' | 'full' | 'expired'
  /** Too much, too fast. */
  | 'flood'
  /** The same peer has come in again from somewhere else. */
  | 'replaced';

/** Opens a socket at ROOM_PATH + code, with ?create=1, with nothing, or with ?id=&token= to come back. */
export type ToRoom =
  /** Passed on to one peer. */
  | { t: 'signal'; to: string; data: unknown }
  /** Asks for the host's place. Granted when the host has gone. */
  | { t: 'host' };

export type FromRoom =
  /** `peers` are the others here now, in join order. */
  | { t: 'welcome'; id: string; token: string; host: string; peers: string[] }
  | { t: 'joined'; id: string }
  | { t: 'left'; id: string }
  | { t: 'host'; id: string }
  | { t: 'signal'; from: string; data: unknown }
  | { t: 'refused'; why: RoomRefusal };
