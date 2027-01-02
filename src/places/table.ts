// A game of the four places on this machine: it gives the core its turns in time, keeps the page's mirror of the state, and writes down who did what.
// A turn is what src/net sends between peers today: the players' acts, the bots' acts as the host worked them out, and a hash. So a room can take the
// place of `update` and nothing else has to change; docs/FOUR-PLACES.md says what is still missing for it.
import { type Act, type CampaignState, ENGINE_VERSION, type EngineEvent, lookAt, type Mirror, type Part } from '../engine/index';
import { HASH_EVERY_TURNS, PROTOCOL_VERSION, TURN_MS } from '../shared/constants';
import type { LineId, SeatId } from '../shared/ids';
import type { Replay, SaveFile, TurnCommands } from '../shared/net';
import type { Aim } from './aims';
import { createCore, type FromCore, type Logged, type Opening, type ToCore, worldOf } from './core';

/** The key of the scenario in menus, saves and recordings. */
export const KEY = 'fourPlaces';
/** Ticks in a turn for each speed a player can choose. A round of 600 ticks then takes 40, 20 or 7.5 seconds. */
export const PACES = [3, 6, 16] as const;

/** What is used of a Worker. */
export interface Thread { postMessage(m: ToCore): void; onmessage: ((e: { data: FromCore }) => void) | null; onerror: ((e: never) => void) | null; terminate(): void }
/** Told of each turn, for the recorder and the monitor. */
export interface Watch { begun(game: Omit<Replay, 'log' | 'turns'>): void; played(turn: number, acts: readonly Act[], bots: readonly Act[], hash: number | null): void }

/** Plays where it is asked, as late as an answer from a worker would come. */
export function here(): Thread {
  const t: Thread = { postMessage: (m) => { setTimeout(() => work(m)); }, onmessage: null, onerror: null, terminate() { t.onmessage = null; } };
  const work = createCore((m) => t.onmessage?.({ data: m }));
  return t;
}

export class Table {
  /** True once the state can be read. */
  ready = false;
  /** What the core threw. The game cannot go on. */
  broken: unknown = null;
  /** Whether the clock runs, and how fast. */
  running = false;
  pace = 0;
  turn = 0;
  /** What would help most in the round that is open. Undefined while it is being worked out, null when nothing does. */
  aim: Aim | null | undefined = undefined;
  /** Set when a turn with acts of this player has been played. Whoever shows them sets it back. */
  acted = false;
  readonly state: CampaignState;
  private readonly mirror: Mirror;
  private readonly log: Logged[] = [];
  private queue: Act[] = [];
  private sent: readonly Act[] | null = null;
  private come: EngineEvent[] = [];
  private hash = 0;
  private n = 1;
  private wait = 0;
  private thread: Thread;
  private up = false;
  private told = -1;

  constructor(private readonly opening: Opening, readonly seat: number, open: () => Thread, private readonly watch: Watch | null, save: SaveFile | null) {
    this.mirror = lookAt(worldOf(opening));
    this.state = this.mirror.state;
    // The commands of this scenario are the engine's acts; the file around them is that of every game.
    const old = (save?.replay.log ?? []) as unknown as { turn: number; commands: Act[]; bots?: Act[] }[];
    for (const t of old) { this.log.push({ turn: t.turn, acts: t.commands, bots: t.bots ?? [] }); for (const a of t.commands) if (a.seat === seat) this.n = Math.max(this.n, a.n + 1); }
    this.turn = save?.replay.turns ?? 0;
    this.hash = save?.hash ?? 0;
    watch?.begun(this.replayHead());
    // A recording of a loaded game begins at its first turn too, so it can be played again from nothing.
    const first: ToCore = { t: 'open', opening, log: this.log, turns: this.turn, hash: save?.hash ?? null };
    const listen = (t: Thread): Thread => { t.onmessage = ({ data }) => this.hear(data); t.postMessage(first); return t; };
    const alone = (): Thread => { console.warn('the four places: no worker here, so they are played in the thread that draws'); return listen(here()); };
    try {
      this.thread = listen(open());
      this.thread.onerror = (e: { message?: string }) => { if (this.up) { this.broken = new Error(`the thread of the game has stopped: ${e.message ?? ''}`); return; } this.thread.terminate(); this.thread = alone(); };
    } catch { this.thread = alone(); }
  }
  /** Hands the recorder what was played before this sitting. Call it once the recorder has opened its file. */
  retell(): void { for (const t of this.log) this.watch?.played(t.turn, t.acts, t.bots, null); if (this.turn > 0) this.watch?.played(this.turn - 1, [], [], this.hash); }

  private hear(m: FromCore): void {
    if (m.t === 'up') { this.up = true; return; }
    if (m.t === 'advised') { if (m.round === this.state.round) this.aim = m.aim; return; }
    if (m.t === 'failed') { this.broken = m.error; return; }
    for (const [from, cells] of m.cells) this.mirror.block.cells.set(cells, from);
    if (m.t === 'opened') { this.ready = true; return; }
    const { events, bots, hash } = m.result, acts = this.sent ?? [];
    if (acts.some((a) => a.seat === this.seat && a.parts.some((p) => p.type !== 'speed'))) this.acted = true;
    if (acts.length > 0 || bots.length > 0) this.log.push({ turn: this.turn, acts, bots });
    this.hash = hash!;
    this.turn += 1;
    this.sent = null;
    this.watch?.played(this.turn - 1, acts, bots, this.turn % HASH_EVERY_TURNS === 0 || this.state.next === 'open' ? hash : null);
    this.come.push(...events);
  }

  /** Asks the worker what would help most now. The answer comes to `aim`. */
  ask(): void { this.aim = undefined; this.thread.postMessage({ t: 'advise', seat: this.seat }); }
  /** Something this player does. The number comes back with a refusal. */
  act(...parts: Part[]): number { const n = this.n++; this.queue.push({ seat: this.seat, n, parts }); return n; }
  /** Starts the clock, or stops it. The speed is in the state, so it is an act like any other. */
  run(on: boolean, pace = this.pace): void { this.running = on; this.pace = pace; this.tellSpeed(); }
  private tellSpeed(): void {
    const speed = this.running ? PACES[this.pace]! : 0;
    if (speed !== this.told) { this.told = speed; this.act({ type: 'speed', speed }); }
  }

  /** Once a frame. Gives what has happened since the last one. The clock stops by itself when a round has closed. */
  update(dt: number): EngineEvent[] {
    if (this.broken) throw this.broken;
    const out = this.come;
    this.come = [];
    this.wait = Math.max(0, this.wait - dt * 1000);
    if (!this.ready || this.sent) return out;
    const { next } = this.state;
    // A closing and an opening are not waited for. With the clock standing a turn is played only when there is something in it.
    if (next === 'play' && (this.running ? this.wait > 0 && this.queue.length === 0 : this.queue.length === 0)) return out;
    if (next === 'close') this.running = false;
    if (next === 'open') this.tellSpeed();
    // A closing turn carries no acts.
    const commands = next === 'close' ? [] : this.queue;
    if (next !== 'close') this.queue = [];
    this.sent = commands;
    this.wait = TURN_MS;
    this.thread.postMessage({ t: 'play', turn: { commands, bots: null, hash: true } });
    return out;
  }

  private replayHead(): Omit<Replay, 'log' | 'turns'> {
    return { protocol: PROTOCOL_VERSION, scenario: { key: KEY, version: ENGINE_VERSION }, seed: this.opening.seed, seats: this.opening.seats.map((by, seat) => ({ seat: seat as SeatId, name: '', line: 0 as LineId, bot: by === 'bot' })) };
  }
  /** The seed and everything that was done. Playing it again takes a second or two for a whole game, where the state itself would take 12 MB. */
  save(name: string): SaveFile {
    return { name, snapshot: '', hash: this.hash, replay: { ...this.replayHead(), turns: this.turn, log: this.log.map((t) => ({ turn: t.turn, commands: t.acts, bots: t.bots })) as unknown as TurnCommands[] } };
  }
  /** Whether nothing is on its way, so that a save holds all that is on the screen. */
  get settled(): boolean { return this.ready && !this.sent && this.queue.length === 0; }
  dispose(): void { this.thread.terminate(); }
}
