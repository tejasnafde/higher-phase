// One room, without any platform in it: src/index.ts runs it inside a Durable
// Object, dev/server.mjs inside Node, and the tests with nothing around it.
// It introduces peers, passes on frames for those who cannot reach each other
// directly, and keeps the host's place. It never reads what it passes on.
import {
  type FromRoom, MAX_FRAME_BYTES, MAX_PEERS, MAX_TEXT_CHARS, PEER_ID_LENGTH, type RoomRefusal, type ToRoom,
} from '../../src/net/room-protocol';

/** A room is never kept longer than this. A campaign evening is shorter, and the next evening opens a new room from a save. */
export const ROOM_LIFE_MS = 48 * 60 * 60 * 1000;
/** An empty room waits this long for someone to come back. */
export const EMPTY_GRACE_MS = 15 * 60 * 1000;
/** A host that has not been heard for this long is gone, even if its socket still stands. */
export const STALE_MS = 25_000;
/** Peers that ever came into one room, at most. */
const MAX_KNOWN = 200;
/** Each peer may send this many messages at once, and this many a second for long. Ten seats on the relay need 50. */
const MESSAGE_BURST = 1500;
const MESSAGES_PER_SEC = 120;
/** The same in bytes. A burst is a whole game sent to nine peers. */
const BYTE_BURST = 48 * 1024 * 1024;
const BYTES_PER_SEC = 256 * 1024;

/** Kept with the socket, so that it outlives a sleep of the room. */
export interface Place {
  id: string;
  /** Join order. */
  order: number;
  messages: number;
  bytes: number;
  at: number;
}

export interface RoomSocket {
  /** Null once the socket no longer stands for a peer. */
  place: Place | null;
  /** When a ping was last answered, or 0. */
  lastPing(): number;
  send(data: string | Uint8Array): void;
  close(code: number, reason: string): void;
}

export interface RoomInfo {
  host: string;
  expires: number;
  /** Everyone who was ever let in, with the secret that lets them come back. */
  known: Record<string, { token: string; order: number }>;
}

/** What a room needs from the platform. */
export interface RoomPlatform {
  now(): number;
  sockets(): RoomSocket[];
  load(): Promise<RoomInfo | undefined>;
  store(info: RoomInfo): Promise<void>;
  wipe(): Promise<void>;
  /** Calls alarm() at this time, instead of at any time set before. */
  wakeAt(time: number): Promise<void>;
}

export class Room {
  // Written out, not as a parameter property: Node runs this file by leaving out the types, and can leave out no more.
  private readonly on: RoomPlatform;
  constructor(on: RoomPlatform) {
    this.on = on;
  }

  /** Lets a peer in, or says why not. `accept` makes the socket. */
  async enter(query: URLSearchParams, accept: () => RoomSocket): Promise<RoomRefusal | null> {
    const now = this.on.now();
    let info = await this.on.load();
    if (info && now >= info.expires) {
      await this.end();
      info = undefined;
    }
    const present = this.present();
    let id = query.get('id') ?? '';
    if (query.has('create')) {
      if (info) return 'taken';
      id = newId();
      info = { host: id, expires: now + ROOM_LIFE_MS, known: {} };
    } else if (!info) {
      return 'not-found';
    } else if (id !== '') {
      const known = Object.hasOwn(info.known, id) ? info.known[id] : undefined;
      if (!known || known.token !== query.get('token')) return 'not-found';
    } else {
      if (present.length >= MAX_PEERS || Object.keys(info.known).length >= MAX_KNOWN) return 'full';
      id = newId();
    }
    const { token, order } = (info.known[id] ??= { token: crypto.randomUUID(), order: Object.keys(info.known).length });
    await this.on.store(info);
    await this.on.wakeAt(info.expires);

    // The old socket of someone who comes back may not know yet that it is dead.
    for (const old of present) {
      if (old.place?.id !== id) continue;
      old.place = null;
      say(old, { t: 'refused', why: 'replaced' });
      old.close(4001, 'replaced');
    }
    const socket = accept();
    socket.place = { id, order, messages: MESSAGE_BURST, bytes: BYTE_BURST, at: now };
    const others = this.present().filter((s) => s !== socket);
    say(socket, { t: 'welcome', id, token, host: info.host, peers: others.map((s) => s.place!.id) });
    for (const s of others) say(s, { t: 'joined', id });
    return null;
  }

  async message(socket: RoomSocket, data: string | Uint8Array): Promise<void> {
    const { place } = socket;
    if (!place || !this.afford(socket, place, data)) return;
    if (typeof data !== 'string') {
      if (data.length <= PEER_ID_LENGTH) return;
      const to = this.find(readId(data));
      if (!to || to === socket) return;
      const frame = data.slice();
      for (let i = 0; i < PEER_ID_LENGTH; i++) frame[i] = place.id.charCodeAt(i);
      pass(to, frame);
      return;
    }
    const msg = parse(data);
    if (msg?.t === 'signal' && typeof msg.to === 'string') {
      const to = this.find(msg.to);
      if (to) say(to, { t: 'signal', from: place.id, data: msg.data });
    } else if (msg?.t === 'host') {
      await this.claim(place.id);
    }
  }

  /** The socket has closed or failed. */
  async gone(socket: RoomSocket): Promise<void> {
    const { place } = socket;
    if (!place) return;
    socket.place = null;
    const left = this.present();
    for (const s of left) say(s, { t: 'left', id: place.id });
    if (left.length === 0) await this.on.wakeAt(this.on.now() + EMPTY_GRACE_MS);
  }

  /** The room is too old, or has been empty for too long. */
  async alarm(): Promise<void> {
    const info = await this.on.load();
    if (info && this.present().length > 0 && this.on.now() < info.expires) {
      await this.on.wakeAt(info.expires);
      return;
    }
    await this.end();
  }

  private async end(): Promise<void> {
    for (const s of this.present()) {
      s.place = null;
      say(s, { t: 'refused', why: 'expired' });
      s.close(4000, 'expired');
    }
    await this.on.wipe();
  }

  private async claim(id: string): Promise<void> {
    const info = await this.on.load();
    if (!info || info.host === id) return;
    const host = this.find(info.host);
    if (host?.place) {
      if (this.on.now() - Math.max(host.lastPing(), host.place.at) < STALE_MS) return;
      host.close(4000, 'silent');
      await this.gone(host);
    }
    info.host = id;
    await this.on.store(info);
    for (const s of this.present()) say(s, { t: 'host', id });
  }

  private afford(socket: RoomSocket, place: Place, data: string | Uint8Array): boolean {
    const now = this.on.now();
    const sec = Math.max(0, now - place.at) / 1000;
    const next = {
      ...place, at: now,
      messages: Math.min(MESSAGE_BURST, place.messages + sec * MESSAGES_PER_SEC) - 1,
      bytes: Math.min(BYTE_BURST, place.bytes + sec * BYTES_PER_SEC) - data.length,
    };
    socket.place = next;
    if (next.messages >= 0 && next.bytes >= 0 && data.length <= (typeof data === 'string' ? MAX_TEXT_CHARS : MAX_FRAME_BYTES)) return true;
    say(socket, { t: 'refused', why: 'flood' });
    socket.close(4000, 'flood');
    void this.gone(socket);
    return false;
  }

  private present(): RoomSocket[] {
    return this.on.sockets().filter((s) => s.place !== null).sort((a, b) => a.place!.order - b.place!.order);
  }
  private find(id: string): RoomSocket | undefined {
    return this.on.sockets().find((s) => s.place?.id === id);
  }
}

const newId = (): string => crypto.randomUUID().slice(0, PEER_ID_LENGTH);
const readId = (frame: Uint8Array): string => String.fromCharCode(...frame.subarray(0, PEER_ID_LENGTH));

export function say(socket: Pick<RoomSocket, 'send'>, msg: FromRoom): void {
  pass(socket, JSON.stringify(msg));
}
function pass(socket: Pick<RoomSocket, 'send'>, data: string | Uint8Array): void {
  try {
    socket.send(data);
  } catch {
    // It is closing: its close event tells the others.
  }
}

function parse(raw: string): ToRoom | null {
  try {
    const msg: unknown = JSON.parse(raw);
    return typeof msg === 'object' && msg !== null && 't' in msg ? (msg as ToRoom) : null;
  } catch {
    return null;
  }
}
