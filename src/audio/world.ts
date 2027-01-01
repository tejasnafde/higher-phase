// How the state of the world becomes music. Pure functions only: state in, a scene and a
// list of its parts out. The rule in words:
//
// - The moment says which scene: planning while the clock stands, a round while it runs,
//   the Congress, an ending. Planning and rounds are played by one's own delegation's band,
//   all else by the same players for everyone. This is heard here only, and nothing of it
//   goes back into the game.
// - A game opens with three parts.
// - One part enters for each machine kit in use, for each order that was compulsory
//   and is now given freely, and for each shift given back. Each cause has parts of
//   its own, so a listener learns which is which.
// - When people go without, parts fall silent, the newest first: at least one, and
//   all but the first if everyone goes without. The tune stops before its reach.
// - When forced work ends or hours are given back, the tune reaches the note it had missed.
// - The stages of the Congress decide who speaks. While votes are counted, everything
//   else waits.
import { SPEEDS } from '../shared/constants';
import type { Frame } from '../shared/net';
import type { Scenario } from '../shared/scenario';
import type { CongressStage, WorldState } from '../shared/state';
import { sceneOf, type Moment } from './score';
import type { Cause, Mood, Scene } from './score/scene';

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

/** What is to be played now. */
export interface Arrangement {
  moment: Moment;
  /** The key of the delegation played here, or null. */
  seat: string | null;
  scene: Scene;
  mood: Mood;
  /** Parts that sound, in the order of the scene. */
  parts: string[];
  /** Share of the scene's parts that sound, 0 to 1. */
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

/** Parts of the Congress that speak at each stage. The rest of its parts follow the world. */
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

/** Parts the world can bring in or send away. */
const lasting = (scene: Scene) => scene.parts.filter((p) => p.cause !== 'win' && p.cause !== 'fill');

/** Parts that have been earned: all of the ground, and the first few of each cause. */
export function earned(scene: Scene, r: Reading): string[] {
  const left: Record<Cause, number> = { ground: Infinity, kit: r.kits, order: r.freed, shift: r.shifts, win: 0, fill: 0 };
  return scene.parts.filter((p) => left[p.cause]-- > 0).map((p) => p.id);
}

/** Takes parts away when people go without: the newest first, never the first one. */
export function thin(parts: readonly string[], without: number): string[] {
  if (without <= 0) return [...parts];
  const lose = Math.max(1, Math.round(Math.min(1, without) * parts.length));
  return parts.slice(0, Math.max(1, parts.length - lose));
}

/** Whether something was won for working people between two readings of one game. */
export const won = (before: Reading, now: Reading): boolean => now.freed > before.freed || now.shifts > before.shifts;

/** The music for this moment. `held` is an intensity to keep, or null to follow the game. */
export function arrange(frame: Pick<Frame, 'scenario' | 'state' | 'localSeat'> | null, held: number | null, r = frame && readWorld(frame.scenario, frame.state)): Arrangement {
  const moment = momentOf(frame);
  const seat = frame?.scenario.seats.find((s) => s.id === frame.localSeat)?.key ?? null;
  const scene = sceneOf(moment, seat);
  const all = lasting(scene);
  const ownBand = moment === 'round' || moment === 'planning';
  const mood: Mood = !r || !ownBand ? 'plain' : r.without > 0 ? 'hard' : r.freed + r.shifts > 0 ? 'open' : 'plain';
  let parts: string[];
  if (held !== null && Number.isFinite(held)) {
    parts = all.slice(0, Math.max(1, Math.round(Math.min(1, Math.max(0, held)) * all.length))).map((p) => p.id);
  } else if (!frame || !r) parts = all.map((p) => p.id);
  else if (ownBand) parts = thin(earned(scene, r), r.without);
  else if (moment === 'congress') {
    const stage = frame.state.congress?.stage;
    const counting = stage === 'draftVote' || stage === 'finalVote';
    const grown = (id: string): boolean => !counting && scene.parts.find((p) => p.id === id)?.cause !== 'ground';
    parts = thin(earned(scene, r).filter((id) => !stage || STAGES[stage].includes(id) || grown(id)), r.without);
  } else parts = all.map((p) => p.id);
  return { moment, seat, scene, mood, parts, intensity: parts.length / all.length };
}

function momentOf(frame: Pick<Frame, 'state'> | null): Moment {
  if (!frame) return 'title';
  const { end, clock } = frame.state;
  if (end) return end.outcome;
  if (clock.phase === 'congress') return 'congress';
  // Stopping the clock in the middle of a round is planning too.
  return clock.phase === 'dispatch' && (SPEEDS[clock.speed] ?? 1) > 0 ? 'round' : 'planning';
}
