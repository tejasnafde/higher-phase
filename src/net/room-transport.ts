// The transport of a real room. Two peers speak through the room server first,
// so the game can begin at once. Where a direct link can be made they move to
// it; where it cannot, they stay on the relay. When a direct link breaks, both
// ends start again on the relay.
//
// Between 'joined' and 'left' nothing may be lost or change places, and there
// are two roads. So:
// - A stream begins with a greeting that names it, on the relay. A peer that
//   greets under a new name has started again: the old stream has ended.
// - Moving to the direct link, a sender says "over" as its last word on the
//   relay. The receiver holds what comes directly until it has read that.
import type { PeerId, SessionProblem } from '../shared/net';
import { fromUtf8, randomId, toUtf8 } from './bytes';
import type { DirectLink, OpenDirect } from './direct';
import type { RoomClient } from './room-client';
import { Hook, type RoomTransport } from './transport';

/** Longest piece on either road. A frame of the relay, less its head; every browser's channel takes it. */
const PIECE_BYTES = 48 * 1024;
/** Longest message put together from pieces. A save of a long campaign must fit. */
const MAX_MESSAGE_BYTES = 64 * 1024 * 1024;
/** Held back while the word "over" is on its way, at most. */
const MAX_HELD = 2000;
const GREET_AGAIN_MS = 3000;
/** Between attempts at a direct link. A network that blocks one rarely changes its mind. */
const DIRECT_AGAIN_MS = 120_000;
/** After a link that had worked: soon, but not at once, in case the network is still down. */
const DIRECT_BACK_MS = 10_000;

/** First byte of a piece. */
const MORE = 0;
const LAST = 1;
const OVER = 2;
const GREETING = 3;

class Peer {
  /** The names of the two halves of the stream: ours to them, theirs to us. */
  mine = randomId();
  theirs = '';
  up = false;
  link: DirectLink | null = null;
  /** Same on both ends, so that words about an abandoned link are not taken for this one's. */
  linkName = '';
  offering = false;
  /** Whether we speak directly, and whether they do. */
  sendsDirect = false;
  hearsDirect = false;
  held: Uint8Array[] = [];
  parts: Uint8Array[] = [];
  size = 0;
  /** Someone here asked for a direct link. */
  wanted = false;
  triedAt = -Infinity;
}

export class ServerTransport implements RoomTransport {
  private readonly byId = new Map<PeerId, Peer>();
  private readonly messageHook = new Hook<[PeerId, Uint8Array]>();
  private readonly peerHook = new Hook<[PeerId, 'joined' | 'left']>();
  private readonly hostHook = new Hook<[PeerId]>();
  private readonly closedHook = new Hook<[SessionProblem]>();
  private readonly timer: ReturnType<typeof setInterval>;
  private closed = false;
  private readonly onPageHide = (): void => this.close();

  constructor(private readonly room: RoomClient, private readonly openDirect: OpenDirect | null) {
    room.events = {
      onUp: () => this.greetAll(),
      onDown: () => {
        for (const id of [...this.byId.keys()]) this.lostRelay(id);
      },
      onJoined: (id) => this.greet(id),
      onLeft: (id) => this.lostRelay(id),
      onHost: (id) => this.hostHook.call(id),
      onSignal: (from, data) => this.onSignal(from, data),
      onFrame: (from, body) => this.onRelay(from, body),
      onClosed: (problem) => this.closedHook.call(problem),
    };
    this.greetAll();
    this.timer = setInterval(() => {
      this.greetAll();
      for (const [id, p] of this.byId) this.tryDirect(id, p);
    }, GREET_AGAIN_MS);
    // So that the others hear at once, and need not find out.
    if (typeof window !== 'undefined') window.addEventListener('pagehide', this.onPageHide);
  }

  get selfId(): PeerId {
    return this.room.id;
  }
  get hostId(): PeerId {
    return this.room.host;
  }
  get online(): boolean {
    return this.room.online;
  }
  get peers(): readonly PeerId[] {
    const up = [...this.byId].filter(([, p]) => p.up).map(([id]) => id);
    // The room knows the join order. Whoever it has lost and we still reach comes last.
    const order = (id: PeerId): number => (this.room.peers.includes(id) ? this.room.peers.indexOf(id) : Infinity);
    return up.sort((a, b) => (order(a) === order(b) ? 0 : order(a) - order(b)));
  }
  route(id: PeerId): 'direct' | 'relay' | 'none' {
    const p = this.byId.get(id);
    return !p?.up ? 'none' : p.sendsDirect ? 'direct' : 'relay';
  }

  send(to: PeerId | 'all', bytes: Uint8Array): void {
    for (const [id, p] of this.byId) {
      if (!p.up || (to !== 'all' && to !== id)) continue;
      for (let at = 0; at === 0 || at < bytes.length; at += PIECE_BYTES) {
        const part = bytes.subarray(at, at + PIECE_BYTES);
        const piece = new Uint8Array(part.length + 1);
        piece[0] = at + PIECE_BYTES < bytes.length ? MORE : LAST;
        piece.set(part, 1);
        if (p.sendsDirect) p.link?.send(piece);
        else this.room.frame(id, piece);
      }
    }
  }

  connect(id: PeerId): void {
    const p = this.peer(id);
    p.wanted = true;
    this.tryDirect(id, p);
  }
  claimHost(): void {
    this.room.say({ t: 'host' });
  }
  close(): void {
    if (this.closed) return;
    this.closed = true;
    clearInterval(this.timer);
    if (typeof window !== 'undefined') window.removeEventListener('pagehide', this.onPageHide);
    for (const h of [this.messageHook, this.peerHook, this.hostHook, this.closedHook]) h.clear();
    for (const p of this.byId.values()) p.link?.close();
    this.byId.clear();
    this.room.close();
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

  private peer(id: PeerId): Peer {
    let p = this.byId.get(id);
    if (!p) this.byId.set(id, (p = new Peer()));
    return p;
  }

  // Streams.

  private greetAll(): void {
    for (const id of this.room.peers) this.greet(id);
  }
  private greet(id: PeerId): void {
    const p = this.peer(id);
    if (!p.up) this.sayGreeting(id, p);
  }
  private sayGreeting(id: PeerId, p: Peer): void {
    const text = toUtf8(JSON.stringify([p.mine, p.theirs]));
    const piece = new Uint8Array(text.length + 1);
    piece[0] = GREETING;
    piece.set(text, 1);
    this.room.frame(id, piece);
  }

  private onGreeting(id: PeerId, body: Uint8Array): void {
    let names: unknown;
    try {
      names = JSON.parse(fromUtf8(body) ?? '');
    } catch {
      return;
    }
    if (!Array.isArray(names) || typeof names[0] !== 'string' || names[0] === '' || names[0].length > 64) return;
    const [theirs, heard] = names as [string, unknown];
    const p = this.peer(id);
    if (theirs === p.theirs && p.up) {
      // It has not read our answer, or it would not greet us as a stranger.
      if (heard !== p.mine) this.sayGreeting(id, p);
      return;
    }
    if (p.up) this.end(id, p);
    p.theirs = theirs;
    // Answer first: what we send from now on arrives after it.
    if (heard !== p.mine) this.sayGreeting(id, p);
    p.up = true;
    this.peerHook.call(id, 'joined');
    this.tryDirect(id, p);
  }

  /** The stream is over. The next one gets a new name. */
  private end(id: PeerId, p: Peer): void {
    const was = p.up;
    p.link?.close();
    if (p.sendsDirect) p.triedAt = performance.now() - DIRECT_AGAIN_MS + DIRECT_BACK_MS;
    Object.assign(p, { mine: randomId(), theirs: '', up: false, link: null, linkName: '', sendsDirect: false, hearsDirect: false });
    p.held = [];
    p.parts = [];
    p.size = 0;
    if (was) this.peerHook.call(id, 'left');
  }

  /** The room is gone for one of us. Only a link that both use already goes on without it. */
  private lostRelay(id: PeerId): void {
    const p = this.byId.get(id);
    if (!p || (p.up && p.sendsDirect && p.hearsDirect)) return;
    this.end(id, p);
    if (!p.wanted) this.byId.delete(id);
  }

  private onRelay(id: PeerId, body: Uint8Array): void {
    if (body[0] === GREETING) {
      this.onGreeting(id, body.subarray(1));
      return;
    }
    const p = this.byId.get(id);
    if (!p?.up || p.hearsDirect) return;
    if (body[0] !== OVER) {
      this.piece(id, p, body);
    } else if (p.link) {
      p.hearsDirect = true;
      for (const held of p.held.splice(0)) this.piece(id, p, held);
    }
  }

  private piece(id: PeerId, p: Peer, body: Uint8Array): void {
    // Copied: the bytes may lie inside a larger buffer.
    if (p.size <= MAX_MESSAGE_BYTES) p.parts.push(body.slice(1));
    p.size += body.length - 1;
    if (body[0] === MORE) return;
    const { parts, size } = p;
    p.parts = [];
    p.size = 0;
    if (size > MAX_MESSAGE_BYTES) return;
    if (parts.length === 1) {
      this.messageHook.call(id, parts[0]!);
      return;
    }
    const whole = new Uint8Array(size);
    let at = 0;
    for (const part of parts) {
      whole.set(part, at);
      at += part.length;
    }
    this.messageHook.call(id, whole);
  }

  // Direct links.

  private tryDirect(id: PeerId, p: Peer): void {
    if (!this.openDirect || !p.wanted || !p.up || p.link || !this.room.online || performance.now() - p.triedAt < DIRECT_AGAIN_MS) return;
    p.triedAt = performance.now();
    this.startLink(id, p, randomId(), true);
  }

  private startLink(id: PeerId, p: Peer, name: string, offering: boolean): void {
    p.linkName = name;
    p.offering = offering;
    const ours = (): boolean => p.linkName === name && this.byId.get(id) === p;
    p.link = this.openDirect!(offering, {
      signal: (data) => {
        if (ours()) this.room.say({ t: 'signal', to: id, data: { link: name, data } });
      },
      open: () => {
        if (!ours() || !p.up || p.sendsDirect) return;
        // Without the room there is no saying "over", and so no moving.
        if (!this.room.online) return;
        this.room.frame(id, Uint8Array.of(OVER));
        p.sendsDirect = true;
      },
      message: (bytes) => {
        if (!ours() || !p.up || bytes.length === 0) return;
        if (p.hearsDirect) this.piece(id, p, bytes);
        else if (p.held.length < MAX_HELD) p.held.push(bytes);
        else this.restart(id, p);
      },
      closed: () => {
        if (!ours()) return;
        if (p.sendsDirect || p.hearsDirect) {
          this.restart(id, p);
        } else {
          p.link = null;
          p.linkName = '';
          p.held = [];
        }
      },
    });
  }

  private restart(id: PeerId, p: Peer): void {
    this.end(id, p);
    if (this.room.peers.includes(id)) this.greet(id);
  }

  private onSignal(from: PeerId, raw: unknown): void {
    if (typeof raw !== 'object' || raw === null || !('link' in raw) || typeof raw.link !== 'string' || !('data' in raw)) return;
    const p = this.byId.get(from);
    if (!p?.up || !this.openDirect) return;
    const { link, data } = raw;
    if (link !== p.linkName) {
      const offer = typeof data === 'object' && data !== null && 'sdp' in data && (data.sdp as { type?: unknown } | null)?.type === 'offer';
      // A link in use is not given up for an offer: when it breaks, the stream starts again.
      if (!offer || p.sendsDirect || p.hearsDirect) return;
      // Both called at once: the call of the lower id stands.
      if (p.link && p.offering && this.selfId < from) return;
      const old = p.link;
      this.startLink(from, p, link, false);
      old?.close();
    }
    p.link?.take(data);
  }
}
