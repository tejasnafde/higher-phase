// What a session needs from a room beyond the shared Transport. The room, not
// the peers, says who the host is: it is the one place that everyone sees, so
// two peers can never both be right about it.
import type { PeerId, SessionProblem, Transport } from '../shared/net';

/** A place in a room. Peers join and leave; between the two, messages arrive whole, in order and without loss. */
export interface RoomTransport extends Transport {
  /** False while this peer itself has lost the room. Links that already stand may still work. */
  readonly online: boolean;
  /** The host as the room has it. */
  readonly hostId: PeerId;
  /** Asks for a direct link to a peer that is talked to a lot. Until there is one, and if there is none, the relay carries on. */
  connect(peer: PeerId): void;
  /** Asks the room for the host's place. Granted only when the host has gone; the answer comes through onHost. */
  claimHost(): void;
  /** Called when the room has a new host. Returns a function that stops it. */
  onHost(cb: (host: PeerId) => void): () => void;
  /** Called when the room will not have this peer back. Returns a function that stops it. */
  onClosed(cb: (reason: SessionProblem) => void): () => void;
}

/** Where rooms are found. create and join reject with a NetError. */
export interface Rooms {
  create(playerName: string): Promise<{ code: string; transport: RoomTransport }>;
  /** Gives back the same peer id to a player who was in the room before, where that is known. */
  join(code: string, playerName: string): Promise<{ code: string; transport: RoomTransport }>;
}

/** Callbacks of one kind. */
export class Hook<A extends unknown[]> {
  private readonly cbs = new Set<(...args: A) => void>();
  add(cb: (...args: A) => void): () => void {
    this.cbs.add(cb);
    return () => this.cbs.delete(cb);
  }
  call(...args: A): void {
    // A copy: a callback may add another, which must not hear of this call.
    for (const cb of [...this.cbs]) if (this.cbs.has(cb)) cb(...args);
  }
  clear(): void {
    this.cbs.clear();
  }
}
