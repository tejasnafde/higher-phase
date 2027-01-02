// What passes between this machine and each peer it talks to. src/net says when; the clock is here. Peers are known by
// their seat, never by name or id, and all who only watch are one line. Links go through the host, so a guest sees only the host.
import { Ring, type Summary } from './figures';

/** Two peers whose worlds were not the same after this turn. `there` is null where the other's hash is not known. */
export interface Split {
  turn: number;
  seat: number | null;
  here: number | null;
  there: number | null;
  /** The same by table, from an engine that can tell. */
  tables: { table: string; here: number; there: number | null }[] | null;
}
export interface PeerLine {
  /** Null for those who watch. */
  seat: number | null;
  /** From the host: a turn goes out, the guest answers it. From a guest: its commands go out, their turn comes back. */
  delayMs: Summary | null;
  /** Turns the guest is behind the host. */
  behindTurns: Summary | null;
}

const TURNS = 64;
const MAX_SPLITS = 20;

export class Peers {
  private readonly sentAt = new Float64Array(TURNS);
  private readonly sentTurn = new Int32Array(TURNS).fill(-1);
  private readonly peers = new Map<number | null, { delay: Ring; behind: Ring }>();
  readonly splits: Split[] = [];
  constructor(private readonly now: () => number = () => performance.now()) {}

  private of(seat: number | null): { delay: Ring; behind: Ring } {
    let p = this.peers.get(seat);
    if (!p) this.peers.set(seat, (p = { delay: new Ring(256), behind: new Ring(64) }));
    return p;
  }
  sent(turn: number): void {
    this.sentAt[turn % TURNS] = this.now();
    this.sentTurn[turn % TURNS] = turn;
  }
  answered(seat: number | null, turn: number): void {
    if (turn >= 0 && this.sentTurn[turn % TURNS] === turn) this.of(seat).delay.add(this.now() - this.sentAt[turn % TURNS]!);
  }
  behind(seat: number | null, turns: number): void { this.of(seat).behind.add(turns); }
  differ(split: Split): void {
    this.splits.push(split);
    // The first says most: what comes after may follow from it.
    if (this.splits.length > MAX_SPLITS) this.splits.splice(1, 1);
  }
  clear(): void {
    this.peers.clear();
    this.sentTurn.fill(-1);
    this.splits.length = 0;
  }
  lines(): PeerLine[] {
    return [...this.peers].map(([seat, p]) => ({ seat, delayMs: p.delay.summary(), behindTurns: p.behind.summary() }));
  }
}
