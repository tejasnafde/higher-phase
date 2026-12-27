// One peer's socket to the room server. It comes back by itself when the
// socket drops, with the same peer id, for as long as the room will have it.
import { NetError, type PeerId, type SessionProblem } from '../shared/net';
import {
  CODE_ALPHABET, CODE_LENGTH, CODE_PATTERN, type FromRoom, PEER_ID_LENGTH, PING, PING_EVERY_MS, PONG, ROOM_PATH, type RoomRefusal, type ToRoom,
} from './room-protocol';

const OPEN_TIMEOUT_MS = 10_000;
const RETRY_MS = [500, 1000, 2000, 4000, 8000];

const PROBLEMS: Record<RoomRefusal, SessionProblem> = {
  'bad-code': 'roomNotFound', 'not-found': 'roomNotFound', expired: 'roomNotFound', taken: 'cannotConnect', full: 'roomFull',
  flood: 'removed', replaced: 'removed',
};

/** Refused by the room server, with its own word for it. */
export class RoomError extends NetError {
  constructor(readonly why: RoomRefusal) {
    super(PROBLEMS[why]);
  }
}

export function newCode(): string {
  // 256 is not a multiple of the alphabet. The slight slant does not matter in a room code.
  return Array.from(crypto.getRandomValues(new Uint8Array(CODE_LENGTH)), (b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
}
/** 'kx7 m2q' and 'KX7-M2Q' give 'KX7M2Q'. Null when it cannot be a code. */
export function readCode(typed: string): string | null {
  const code = typed.toUpperCase().replace(/[^A-Z0-9]/g, '');
  return CODE_PATTERN.test(code) ? code : null;
}
export const showCode = (code: string): string => `${code.slice(0, 3)}-${code.slice(3)}`;

/** What brings a peer back to its place in a room. */
export interface Pass {
  id: string;
  token: string;
}

export interface RoomClientEvents {
  /** In the room, for the first time or again. Everything sent before may be lost. */
  onUp(peers: PeerId[]): void;
  onDown(): void;
  onJoined(peer: PeerId): void;
  onLeft(peer: PeerId): void;
  onHost(host: PeerId): void;
  onSignal(from: PeerId, data: unknown): void;
  onFrame(from: PeerId, body: Uint8Array): void;
  /** The room will not have us back. */
  onClosed(problem: SessionProblem): void;
}

export class RoomClient {
  id: PeerId = '';
  host: PeerId = '';
  online = false;
  /** In join order. */
  peers: PeerId[] = [];
  events: RoomClientEvents | null = null;
  private token = '';
  private socket: WebSocket | null = null;
  private pinger: ReturnType<typeof setInterval> | undefined;
  private retry: ReturnType<typeof setTimeout> | undefined;
  private tries = 0;
  private heard = true;
  private closed = false;

  /** `server` is a ws: or wss: address without a path. */
  constructor(private readonly server: string, readonly code: string) {}

  get pass(): Pass {
    return { id: this.id, token: this.token };
  }
  /** Rejects with a RoomError when refused, or with 'signallingDown'. */
  create(): Promise<void> {
    return this.dial('?create=1');
  }
  enter(pass: Pass | null): Promise<void> {
    return this.dial(pass ? `?id=${encodeURIComponent(pass.id)}&token=${encodeURIComponent(pass.token)}` : '');
  }

  say(msg: ToRoom): void {
    if (this.open()) this.socket!.send(JSON.stringify(msg));
  }
  /** Passes bytes to a peer through the room. */
  frame(to: PeerId, body: Uint8Array): void {
    if (!this.open()) return;
    const frame = new Uint8Array(PEER_ID_LENGTH + body.length);
    for (let i = 0; i < PEER_ID_LENGTH; i++) frame[i] = to.charCodeAt(i);
    frame.set(body, PEER_ID_LENGTH);
    this.socket!.send(frame);
  }
  close(): void {
    this.closed = true;
    clearTimeout(this.retry);
    clearInterval(this.pinger);
    this.online = false;
    this.socket?.close(1000);
    this.socket = null;
  }

  private open(): boolean {
    return this.online && this.socket?.readyState === WebSocket.OPEN;
  }

  private dial(query: string): Promise<void> {
    return new Promise((resolve, reject) => {
      let socket: WebSocket;
      try {
        socket = new WebSocket(`${this.server.replace(/\/+$/, '')}${ROOM_PATH}${this.code}${query}`);
      } catch {
        // Not an address, or not allowed at this moment. A peer that has been in the room keeps trying.
        reject(new NetError('signallingDown'));
        if (this.token && !this.closed) this.redial();
        return;
      }
      this.socket = socket;
      socket.binaryType = 'arraybuffer';
      let refused: RoomRefusal | null = null;
      let over = false;
      // Not left to the close event alone: a dead line can take minutes to say that it has closed.
      const end = (): void => {
        if (over) return;
        over = true;
        clearTimeout(timer);
        reject(refused ? new RoomError(refused) : new NetError('signallingDown'));
        if (this.socket !== socket || this.closed) return;
        clearInterval(this.pinger);
        this.socket = null;
        const was = this.online;
        this.online = false;
        if (was) this.events?.onDown();
        if (refused) this.events?.onClosed(PROBLEMS[refused]);
        // Only a peer that has been in the room tries to come back.
        else if (this.token) this.redial();
      };
      const drop = (): void => {
        socket.close();
        end();
      };
      const timer = setTimeout(drop, OPEN_TIMEOUT_MS);
      socket.onclose = end;
      socket.onmessage = (e: MessageEvent) => {
        if (this.socket !== socket || over) return;
        this.heard = true;
        if (e.data === PONG) return;
        if (e.data instanceof ArrayBuffer) {
          const bytes = new Uint8Array(e.data);
          if (bytes.length > PEER_ID_LENGTH) this.events?.onFrame(String.fromCharCode(...bytes.subarray(0, PEER_ID_LENGTH)), bytes.subarray(PEER_ID_LENGTH));
          return;
        }
        const msg = read(e.data);
        if (msg?.t === 'refused') {
          refused = msg.why;
          drop();
        } else if (msg?.t === 'welcome') {
          clearTimeout(timer);
          this.welcome(msg, socket, drop);
          resolve();
        } else if (msg) {
          this.take(msg);
        }
      };
    });
  }

  private welcome(msg: Extract<FromRoom, { t: 'welcome' }>, socket: WebSocket, drop: () => void): void {
    this.id = msg.id;
    this.token = msg.token;
    this.peers = [...msg.peers];
    this.online = true;
    this.tries = 0;
    this.heard = true;
    clearInterval(this.pinger);
    this.pinger = setInterval(() => {
      // Nothing since the last ping: the line is dead, whatever the socket says.
      if (!this.heard) {
        drop();
        return;
      }
      this.heard = false;
      if (socket.readyState === WebSocket.OPEN) socket.send(PING);
    }, PING_EVERY_MS);
    const changed = this.host !== '' && this.host !== msg.host;
    this.host = msg.host;
    this.events?.onUp(this.peers);
    if (changed) this.events?.onHost(msg.host);
  }

  private take(msg: Exclude<FromRoom, { t: 'welcome' | 'refused' }>): void {
    if (msg.t === 'joined') {
      if (!this.peers.includes(msg.id)) this.peers.push(msg.id);
      this.events?.onJoined(msg.id);
    } else if (msg.t === 'left') {
      this.peers = this.peers.filter((p) => p !== msg.id);
      this.events?.onLeft(msg.id);
    } else if (msg.t === 'host') {
      this.host = msg.id;
      this.events?.onHost(msg.id);
    } else {
      this.events?.onSignal(msg.from, msg.data);
    }
  }

  private redial(): void {
    const wait = RETRY_MS[Math.min(this.tries++, RETRY_MS.length - 1)]!;
    this.retry = setTimeout(() => {
      this.enter(this.pass).catch(() => {});
    }, wait);
  }
}

/** Null for anything that this version does not know. */
function read(data: unknown): FromRoom | null {
  let msg: unknown;
  try {
    msg = JSON.parse(String(data));
  } catch {
    return null;
  }
  if (typeof msg !== 'object' || msg === null) return null;
  const m = msg as Record<string, unknown>;
  const s = (key: string): boolean => typeof m[key] === 'string';
  const ok = m.t === 'welcome' ? s('id') && s('token') && s('host') && Array.isArray(m.peers) && m.peers.every((p) => typeof p === 'string')
    : m.t === 'joined' || m.t === 'left' || m.t === 'host' ? s('id')
    : m.t === 'signal' ? s('from')
    : m.t === 'refused' && typeof m.why === 'string' && Object.hasOwn(PROBLEMS, m.why);
  return ok ? (msg as FromRoom) : null;
}
