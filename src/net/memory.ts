// Rooms inside one program, for tests and headless runs. Time moves only when
// advance() is called, so a run is the same every time.
import { NetError, type PeerId, type SessionProblem } from '../shared/net';
import { Hook, type Rooms, type RoomTransport } from './transport';

export interface MemoryOptions {
  /** One way, in ms. */
  delay?: number;
  /** Up to this many ms more for each message. Order is kept, as in a real channel. */
  jitter?: number;
  seed?: number;
}

interface Room {
  code: string;
  host: PeerId;
  /** In join order. */
  inside: MemoryTransport[];
}

export class MemoryNetwork implements Rooms {
  now = 0;
  delay: number;
  jitter: number;
  /** Bytes sent since the start, by all. */
  bytes = 0;
  private readonly rooms = new Map<string, Room>();
  private queue: { at: number; n: number; run: () => void }[] = [];
  private n = 0;
  private ids = 0;
  private rng: number;

  constructor(options: MemoryOptions = {}) {
    this.delay = options.delay ?? 0;
    this.jitter = options.jitter ?? 0;
    this.rng = options.seed ?? 1;
  }

  async create(_playerName = ''): Promise<{ code: string; transport: MemoryTransport }> {
    const code = `ROOM${this.rooms.size + 1}`;
    const transport = new MemoryTransport(this, `p${++this.ids}`, code);
    this.rooms.set(code, { code, host: transport.selfId, inside: [transport] });
    return { code, transport };
  }

  async join(code: string, _playerName = ''): Promise<{ code: string; transport: MemoryTransport }> {
    const room = this.rooms.get(code);
    if (!room) throw new NetError('roomNotFound');
    if (room.inside.length >= 10) throw new NetError('roomFull');
    const transport = new MemoryTransport(this, `p${++this.ids}`, code);
    this.enter(room, transport);
    return { code, transport };
  }

  /** Moves time on and delivers what is due. */
  advance(ms: number): void {
    const end = this.now + ms;
    for (;;) {
      let next: (typeof this.queue)[number] | undefined;
      for (const q of this.queue) if (q.at <= end && (!next || q.at < next.at || (q.at === next.at && q.n < next.n))) next = q;
      if (!next) break;
      this.queue.splice(this.queue.indexOf(next), 1);
      this.now = next.at;
      next.run();
    }
    this.now = end;
  }

  /** The peer loses the room, and the room loses the peer. It can come back with rejoin(). */
  drop(peer: MemoryTransport): void {
    const room = this.rooms.get(peer.room);
    if (!room || !room.inside.includes(peer)) return;
    room.inside = room.inside.filter((p) => p !== peer);
    peer.online = false;
    peer.life++;
    for (const other of room.inside) {
      // What was already on its way still arrives before the news.
      this.after(peer, other, () => other.peerHook.call(peer.selfId, 'left'));
      peer.peerHook.call(other.selfId, 'left');
    }
  }

  rejoin(peer: MemoryTransport): void {
    const room = this.rooms.get(peer.room);
    if (!room || room.inside.includes(peer) || peer.closed) return;
    this.enter(room, peer);
    peer.hostHook.call(room.host);
  }

  /** The same place in the room for a program that has started again. */
  comeBack(peer: MemoryTransport): MemoryTransport {
    const again = new MemoryTransport(this, peer.selfId, peer.room);
    this.drop(peer);
    this.enter(this.rooms.get(peer.room)!, again);
    return again;
  }

  /** @internal */
  room(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  /** @internal */
  claim(peer: MemoryTransport): void {
    const room = this.rooms.get(peer.room);
    if (!room || !room.inside.includes(peer) || room.inside.some((p) => p.selfId === room.host)) return;
    room.host = peer.selfId;
    for (const p of room.inside) this.after(peer, p, () => p.hostHook.call(peer.selfId));
  }

  /** @internal Runs after the delay, unless either end has left by then. */
  after(from: MemoryTransport, to: MemoryTransport, run: () => void): void {
    this.rng = (Math.imul(this.rng, 1664525) + 1013904223) >>> 0;
    const at = this.now + this.delay + (this.rng / 2 ** 32) * this.jitter;
    const lane = Math.max(at, to.lanes.get(from.selfId) ?? 0);
    to.lanes.set(from.selfId, lane);
    const { life } = to;
    this.queue.push({ at: lane, n: this.n++, run: () => to.life === life && run() });
  }

  private enter(room: Room, peer: MemoryTransport): void {
    const others = room.inside;
    room.inside = [...others, peer];
    peer.online = true;
    for (const other of others) {
      this.after(peer, other, () => other.peerHook.call(peer.selfId, 'joined'));
      this.after(other, peer, () => peer.peerHook.call(other.selfId, 'joined'));
    }
  }
}

export class MemoryTransport implements RoomTransport {
  online = true;
  closed = false;
  /** @internal */
  life = 0;
  /** @internal */
  readonly lanes = new Map<PeerId, number>();
  /** @internal */
  readonly peerHook = new Hook<[PeerId, 'joined' | 'left']>();
  /** @internal */
  readonly hostHook = new Hook<[PeerId]>();
  private readonly messageHook = new Hook<[PeerId, Uint8Array]>();
  private readonly closedHook = new Hook<[SessionProblem]>();

  constructor(private readonly net: MemoryNetwork, readonly selfId: PeerId, readonly room: string) {}

  get peers(): readonly PeerId[] {
    if (!this.online) return [];
    return (this.net.room(this.room)?.inside ?? []).filter((p) => p !== this).map((p) => p.selfId);
  }
  get hostId(): PeerId {
    return this.net.room(this.room)?.host ?? '';
  }
  send(to: PeerId | 'all', bytes: Uint8Array): void {
    if (!this.online) return;
    for (const p of this.net.room(this.room)?.inside ?? []) {
      if (p === this || (to !== 'all' && p.selfId !== to)) continue;
      const copy = bytes.slice();
      this.net.bytes += copy.length;
      this.net.after(this, p, () => p.messageHook.call(this.selfId, copy));
    }
  }
  route(peer: PeerId): 'direct' | 'relay' | 'none' {
    return this.peers.includes(peer) ? 'direct' : 'none';
  }
  connect(): void {}
  claimHost(): void {
    this.net.claim(this);
  }
  close(): void {
    this.net.drop(this);
    this.closed = true;
    for (const h of [this.peerHook, this.hostHook, this.messageHook, this.closedHook]) h.clear();
  }
  onMessage(cb: (from: PeerId, bytes: Uint8Array) => void): () => void {
    return this.messageHook.add(cb);
  }
  onPeer(cb: (peer: PeerId, change: 'joined' | 'left') => void): () => void {
    return this.peerHook.add(cb);
  }
  onHost(cb: (host: PeerId) => void): () => void {
    return this.hostHook.add(cb);
  }
  onClosed(cb: (reason: SessionProblem) => void): () => void {
    return this.closedHook.add(cb);
  }
}
