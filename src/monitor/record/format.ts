// The file of a recorded game, and how to read it and play it again. docs/RECORDING.md describes it. This file imports
// nothing but types, so node runs it as it is, and it knows no command of any engine: they pass through as they came.
import type { SimOf } from '../../shared/sim';

/** Also how the release check knows the recorder (desktop/release.mjs): it may be in no bundle without the switch. */
export const MARK = 'higher-phase-recording';
export const FORMAT = 1;

export interface Head {
  kind: typeof MARK;
  format: number;
  /** The game, the same for all who play it, and this recording of it. Both are random. */
  game: string;
  id: string;
  made: string;
  /** The seat of whoever recorded it, or null for who only watched. */
  seat: number | null;
  version: string;
  commit: string;
  /** PROTOCOL_VERSION: raised when an old game can no longer be read. */
  rules: number;
  scenario: { key: string; version: number };
  /** What was set for this game before it began. Empty until a game has such settings. */
  settings: Record<string, number>;
  seed: number;
  seats: { seat: number; line: number; by: 'person' | 'bot' }[];
}
/** The lines after the head. Times are in ms since the recording began. */
export type Entry =
  /** The state is this one now, with so many turns behind it: a loaded save, a late joiner, or after two worlds differed. */
  | ['state', turn: number, hash: number, snapshot: string]
  /** The game was loaded, and this is the last recording of it on the same machine. */
  | ['from', at: number, id: string]
  /** A turn in which somebody did something: the players' commands and the bots' acts, as the engine was given them. Others were empty. */
  | ['turn', turn: number, commands: unknown[], bots: unknown[]]
  /** The hash after so many turns. */
  | ['hash', turns: number, hash: number]
  /** A screen and what lay over it, when it was left again, and how long it had been there. */
  | ['screen', at: number, name: string, ms: number]
  | ['press', at: number, control: string]
  /** A press that did nothing, and why. */
  | ['refused', at: number, control: string, why: string]
  /** Nobody touched anything for so long. */
  | ['pause', at: number, ms: number]
  | ['figures', at: number, figures: unknown]
  | ['note', at: number, text: string]
  | ['fault', at: number, fault: unknown]
  | ['machine', at: number, machine: unknown]
  /** The limit was reached: from here on only turns and hashes, or nothing. */
  | ['full', at: number, left: 'turns' | 'nothing'];

const KINDS: ReadonlySet<unknown> = new Set(['state', 'from', 'turn', 'hash', 'screen', 'press', 'refused', 'pause', 'figures', 'note', 'fault', 'machine', 'full'] satisfies Entry[0][]);
const whole = (v: unknown): v is number => Number.isSafeInteger(v) && (v as number) >= 0;
const ID = /^[0-9a-f]{16}$/;

export function isHead(v: unknown): v is Head {
  const h = v as Head | null;
  return typeof h === 'object' && h !== null && h.kind === MARK && h.format === FORMAT && ID.test(h.game) && ID.test(h.id)
    && (h.seat === null || whole(h.seat)) && whole(h.seed) && whole(h.rules) && typeof h.scenario?.key === 'string' && whole(h.scenario.version) && Array.isArray(h.seats);
}
export function isEntry(v: unknown): v is Entry {
  return Array.isArray(v) && KINDS.has(v[0]) && whole(v[1]) && (v[0] !== 'turn' || (Array.isArray(v[2]) && Array.isArray(v[3])))
    && (v[0] !== 'hash' || whole(v[2])) && (v[0] !== 'state' || (whole(v[2]) && typeof v[3] === 'string'));
}

export interface Recording { head: Head; entries: Entry[] }

/** Reads a file. A last line that a crash cut off is left out; anything else that is wrong is an error with its line. */
export function readRecording(text: string): Recording {
  const lines = text.split('\n').filter((l) => l !== '');
  const parsed = lines.map((l, n): unknown => {
    try { return JSON.parse(l); } catch {
      if (n === lines.length - 1 && n > 0) return null;
      throw new Error(`line ${n + 1} is not JSON`);
    }
  });
  const [head, ...rest] = parsed;
  if (!isHead(head)) throw new Error(`not a recording of format ${FORMAT}`);
  const entries = rest.filter((e) => e !== null);
  const bad = entries.findIndex((e) => !isEntry(e));
  if (bad >= 0) throw new Error(`line ${bad + 2} is not an entry`);
  return { head, entries: entries as Entry[] };
}

export interface Played { turns: number; checked: number; /** The first checkpoint whose hash was another. */ differs: { turns: number; recorded: number; now: number } | null }

/**
 * Plays a recording again. `open` makes the sim of its scenario, seed and opening lines, with any engine that keeps the
 * contract. No bot is asked: what they did is in the file. It stops at the first hash that differs.
 */
export function playAgain<State, Command, Event, Act>({ head, entries }: Recording, open: (head: Head) => SimOf<State, Command, Event, Act>): Played {
  const sim = open(head);
  let turns = 0;
  let checked = 0;
  const upTo = (n: number): void => { for (; turns < n; turns++) sim.step([], []); };
  const check = (recorded: number): Played['differs'] => {
    checked += 1;
    const now = sim.hash();
    return now === recorded ? null : { turns, recorded, now };
  };
  for (const e of entries) {
    let differs: Played['differs'] = null;
    if (e[0] === 'state') {
      sim.restore(Uint8Array.from(atob(e[3]), (c) => c.charCodeAt(0)));
      turns = e[1];
      differs = check(e[2]);
    } else if (e[0] === 'turn') {
      if (e[1] < turns) throw new Error(`turn ${e[1]} comes twice`);
      upTo(e[1]);
      sim.step(e[2] as Command[], e[3] as Act[]);
      turns += 1;
    } else if (e[0] === 'hash') {
      upTo(e[1]);
      differs = check(e[2]);
    }
    if (differs) return { turns, checked, differs };
  }
  return { turns, checked, differs: null };
}
