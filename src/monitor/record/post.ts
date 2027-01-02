// How a player's recording comes to the host, over the links the game has. One piece is under way at a time, and the next goes
// out only some time after the last was taken, so that it never stands in the way of a turn. What was not sent waits for the next
// game with the same host, who is known by a random key.
//
// The host trusts nothing in a piece. It takes only what belongs to a game it played itself, in order, in the form of a recording
// and within limits, and it gives every one a number of its own: no name comes from a peer.
import { isEntry, isHead } from './format';

export const PIECE_CHARS = 24_000;
/** Between two pieces. Over the relay each one is work for the room server. */
const DIRECT_MS = 500;
const RELAY_MS = 3000;
/** Asked again when no answer came. */
const AGAIN_MS = 20_000;
export const MAX_RECORDING = 16 * 2 ** 20;
/** Recordings from one game, as each return of a player makes one more, and characters from all games together. */
export const MAX_FROM_GAME = 40;
export const MAX_RECEIVED = 300 * 2 ** 20;

type Said =
  /** The host, to each guest: which host this is. */
  | { t: 'host'; key: string }
  /** A guest: the piece of this recording that begins at this character. */
  | { t: 'piece'; game: string; id: string; at: number; text: string }
  /** The host: it has so many characters of it. -1: it takes no more. */
  | { t: 'have'; id: string; at: number };

const ID = /^[0-9a-f]{16}$/;
const isId = (v: unknown): v is string => typeof v === 'string' && ID.test(v);

export function readSaid(bytes: Uint8Array): Said | null {
  if (bytes.length > 4 * PIECE_CHARS) return null;
  try {
    const m = JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes)) as Said;
    if (m?.t === 'host') return isId(m.key) ? m : null;
    if (m?.t === 'piece') return isId(m.game) && isId(m.id) && Number.isSafeInteger(m.at) && m.at >= 0 && typeof m.text === 'string' && m.text.length > 0 && m.text.length <= PIECE_CHARS ? m : null;
    if (m?.t === 'have') return isId(m.id) && Number.isSafeInteger(m.at) ? m : null;
  } catch { /* Not ours. */ }
  return null;
}
const say = (m: Said): Uint8Array => new TextEncoder().encode(JSON.stringify(m));

/** What a session lends (NetWatch.room in src/net/game.ts). */
export interface Line {
  isHost(): boolean;
  /** False while this peer catches up or has no link: then nothing is sent. */
  free(): boolean;
  direct(): boolean;
  /** To the host, or from the host to a peer. */
  send(to: string | 'host', bytes: Uint8Array): void;
  peers(): readonly string[];
}
/** One's own recordings for this host that it does not have whole. */
export interface Outbox {
  next(hostKey: string): Promise<{ game: string; id: string; at: number; text: string } | null>;
  /** The host has this much. Null: it will not have it. */
  taken(id: string, at: number | null): Promise<void>;
  /** The game being played belongs to this host. */
  belongs(hostKey: string): void;
}
export interface Received { game: string; id: string; number: number; chars: number; /** The end of the last piece, without its line break. */ open: string; refused: boolean }
export interface Inbox {
  /** Whether this machine has a recording of its own of this game. */
  held(game: string): Promise<boolean>;
  all(): Promise<Received[]>;
  keep(r: Received, text: string): Promise<void>;
}

export class Post {
  private hostKey: string | null = null;
  private waits = 0;
  private busy = false;
  private told = new Set<string>();
  private working: Promise<void> = Promise.resolve();
  private queued = 0;

  constructor(private readonly line: Line, private readonly key: string, private readonly out: Outbox, private readonly into: Inbox) {}

  /** Call about twice a second with the time in ms. */
  async tick(now: number): Promise<void> {
    if (this.line.isHost()) {
      const peers = this.line.peers();
      for (const p of this.told) if (!peers.includes(p)) this.told.delete(p);
      for (const p of peers) if (!this.told.has(p)) { this.told.add(p); this.line.send(p, say({ t: 'host', key: this.key })); }
      return;
    }
    if (this.busy || this.hostKey === null || now < this.waits || !this.line.free()) return;
    this.busy = true;
    try {
      const piece = await this.out.next(this.hostKey);
      if (!piece) { this.waits = now + RELAY_MS; return; }
      this.waits = now + AGAIN_MS;
      this.line.send('host', say({ t: 'piece', ...piece }));
    } finally { this.busy = false; }
  }

  hear(from: string, fromHost: boolean, bytes: Uint8Array, now: number): void {
    const m = readSaid(bytes);
    if (!m) return;
    if (this.line.isHost()) {
      // One after another, and no more in hand than an honest peer can have sent.
      if (m.t !== 'piece' || this.queued >= 20) return;
      this.queued += 1;
      this.working = this.working.then(() => this.take(from, m)).catch(() => {}).finally(() => { this.queued -= 1; });
    } else if (fromHost && m.t === 'host') {
      this.hostKey = m.key;
      this.out.belongs(m.key);
      this.waits = now + RELAY_MS;
    } else if (fromHost && m.t === 'have') {
      void this.out.taken(m.id, m.at < 0 ? null : m.at);
      this.waits = now + (this.line.direct() ? DIRECT_MS : RELAY_MS);
    }
  }

  private async take(from: string, m: Extract<Said, { t: 'piece' }>): Promise<void> {
    const answer = (at: number): void => this.line.send(from, say({ t: 'have', id: m.id, at }));
    if (!(await this.into.held(m.game))) { answer(-1); return; }
    const all = await this.into.all();
    let r = all.find((x) => x.id === m.id && x.game === m.game);
    if (!r) {
      const total = all.reduce((n, x) => n + x.chars, 0);
      if (all.filter((x) => x.game === m.game).length >= MAX_FROM_GAME || total >= MAX_RECEIVED) { answer(-1); return; }
      r = { game: m.game, id: m.id, number: Math.max(0, ...all.map((x) => x.number)) + 1, chars: 0, open: '', refused: false };
    }
    if (r.refused) { answer(-1); return; }
    // Sent twice, or something between is missing: say where we are.
    if (m.at !== r.chars) { answer(r.chars); return; }
    const next = { ...r, chars: r.chars + m.text.length };
    const lines = (r.open + m.text).split('\n');
    next.open = lines.pop()!;
    const first = r.chars === r.open.length;
    const good = next.chars <= MAX_RECORDING && next.open.length <= MAX_RECORDING / 4 && lines.every((l, n) => {
      try {
        const v: unknown = JSON.parse(l);
        return first && n === 0 ? isHead(v) && v.id === m.id && v.game === m.game : isEntry(v);
      } catch { return false; }
    });
    if (!good) { await this.into.keep({ ...r, refused: true }, ''); answer(-1); return; }
    await this.into.keep(next, m.text);
    answer(next.chars);
  }
}
