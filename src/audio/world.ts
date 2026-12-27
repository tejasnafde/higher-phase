// How the state of the world becomes music. Pure functions only: state in, a list of
// voices out. The rule in words:
//
// - A game opens with three voices.
// - One voice enters for each machine kit in use, for each order that was compulsory
//   and is now given freely, and for each shift given back. Each cause has voices of
//   its own, so a listener learns which is which.
// - When people go without, voices fall silent, the newest first: at least one, and
//   all but the ground if everyone goes without.
// - The Congress has music of its own, and its stages decide who speaks. While votes
//   are counted, everything else waits.
import type { Frame } from '../shared/net';
import type { Scenario } from '../shared/scenario';
import type { CongressStage, WorldState } from '../shared/state';
import type { Cause, Movement, Palette } from './palette';
import { commonSong } from './palettes/common';

/** What the score hears of the world. */
export interface Reading {
  /** Machine kits in use. */
  kits: number;
  /** Orders that were forced at the opening and now run freely. */
  freed: number;
  /** Whole shifts given back since the opening, over all groups, less those added to anyone. */
  shifts: number;
  /** Share of all people whose group went without something last round, 0 to 1. */
  without: number;
}

export type Piece = 'title' | 'work' | 'congress' | 'won' | 'lost';

/** What is to be played now. */
export interface Arrangement {
  piece: Piece;
  /** Voices that sound, in the order of the movement. */
  voices: string[];
  /** Share of the movement's voices that sound, 0 to 1. */
  intensity: number;
}

const forced = (basis: string): boolean => basis === 'compulsory' || basis === 'emergency';

export function readWorld(scenario: Scenario, state: WorldState): Reading {
  const freed = scenario.orders.filter((o) => {
    if (!forced(o.basis)) return false;
    const now = state.orders.find((s) => s.id === o.id);
    return now !== undefined && now.status === 'running' && !forced(now.basis);
  }).length;
  let shifts = 0;
  let people = 0;
  let without = 0;
  for (const [i, g] of state.groups.entries()) {
    shifts += g.freeTime.women + g.freeTime.men;
    const def = scenario.groups[i];
    if (!def) continue;
    const size = def.crews.women + def.crews.men + def.dependants;
    people += size;
    if (g.missed.some((q) => q.amount > 0)) without += size;
  }
  return {
    kits: state.kits.filter((k) => k.status === 'inUse').length,
    freed,
    // Fixed counts thousandths.
    shifts: Math.max(0, Math.floor(shifts / 1000)),
    without: people > 0 ? without / people : 0,
  };
}

/** Voices of the Congress that speak at each stage. The rest of its voices follow the world. */
const STAGES: Record<CongressStage, readonly string[]> = {
  // Promises are read against receipts: one voice, no drum.
  readback: ['floor', 'speaker'],
  dispute: ['floor', 'speaker', 'clock'],
  drafts: ['floor', 'speaker', 'reply', 'clock'],
  amendments: ['floor', 'speaker', 'reply', 'clock', 'hall'],
  // Nobody speaks while hands are counted.
  draftVote: ['floor', 'clock'],
  finalVote: ['floor', 'hall'],
};

/** Voices that have been earned: all of the ground, and the first few of each cause. */
export function earned(movement: Movement, r: Reading): string[] {
  const left: Record<Cause, number> = { ground: Infinity, kit: r.kits, order: r.freed, shift: r.shifts };
  return movement.voices.filter((v) => left[v.cause]-- > 0).map((v) => v.id);
}

/** Takes voices away when people go without: the newest first, never the first one. */
export function thin(voices: readonly string[], without: number): string[] {
  if (without <= 0) return [...voices];
  const lose = Math.max(1, Math.round(Math.min(1, without) * voices.length));
  return voices.slice(0, Math.max(1, voices.length - lose));
}

/** The music for this moment. `held` is an intensity to keep, or null to follow the game. */
export function arrange(frame: Pick<Frame, 'scenario' | 'state'> | null, held: number | null, palette: Palette): Arrangement {
  const piece = pieceOf(frame);
  const movement = movementOf(palette, piece);
  let voices: string[];
  if (held !== null && Number.isFinite(held)) {
    const h = Math.min(1, Math.max(0, held));
    voices = movement.voices.slice(0, Math.max(1, Math.round(h * movement.voices.length))).map((v) => v.id);
  } else if (!frame || piece === 'title') voices = movement.voices.slice(0, 3).map((v) => v.id);
  else if (piece === 'won') voices = movement.voices.map((v) => v.id);
  else if (piece === 'lost') voices = movement.voices.slice(0, 1).map((v) => v.id);
  else {
    const r = readWorld(frame.scenario, frame.state);
    const have = earned(movement, r);
    const stage = frame.state.congress?.stage;
    const counting = stage === 'draftVote' || stage === 'finalVote';
    const grown = (id: string): boolean => !counting && movement.voices.find((v) => v.id === id)?.cause !== 'ground';
    const speaking = piece === 'congress' && stage ? have.filter((id) => STAGES[stage].includes(id) || grown(id)) : have;
    voices = thin(speaking, r.without);
    // The clock stops for revision, and the drum with it.
    if (frame.state.clock.phase === 'revision' && voices.length > 1) voices = voices.filter((id) => id !== 'pulse');
  }
  return { piece, voices, intensity: voices.length / movement.voices.length };
}

function pieceOf(frame: Pick<Frame, 'state'> | null): Piece {
  if (!frame) return 'title';
  if (frame.state.end) return frame.state.end.outcome;
  return frame.state.clock.phase === 'congress' ? 'congress' : 'work';
}

export function movementOf(palette: Palette, piece: Piece): Movement {
  return piece === 'title' || piece === 'won' ? commonSong : piece === 'congress' ? palette.congress : palette.work;
}
