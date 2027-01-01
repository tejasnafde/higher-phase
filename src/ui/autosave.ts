// When the game saves itself. A round has ended and the next one stands as it
// opened: then the state is settled. The save is made in the first quiet frame
// after that, because making one takes several milliseconds.
import type { SimEvent } from '../shared/events';
import type { Frame, Replay, SaveFile, Session } from '../shared/net';
import type { WorldState } from '../shared/state';
import type { About } from './saves';
import { roundName } from './words';

export type SaveEvery = 'round' | 'year' | 'off';
export const SAVE_EVERY: readonly SaveEvery[] = ['round', 'year', 'off'];
export const KEEP: readonly number[] = [3, 5, 10];

/** Whether these events open a round that is to be saved. */
export const isDue = (events: readonly SimEvent[], every: SaveEvery): boolean =>
  every !== 'off' && events.some((e) => e.type === 'roundAdvanced' && (every === 'round' || e.roundOfYear === 1));

/** How far a game has come. While it stands at the same mark there is nothing new to save: a game that waits plays empty turns. */
export const markOf = (state: WorldState, replay: Replay): string => {
  const { round, stage, progress } = state.clock;
  return [round, stage, progress, replay.log.filter((t) => t.commands.length > 0).length].join(':');
};

/** Frames a due save waits for a quiet one, at most: half a second. */
const PATIENCE = 30;
/** What came of it: kept, or not kept and not said before. */
export type Saved = 'saved' | 'full' | null;
export interface Autosaver {
  /** Another game begins, or none. */
  begin(): void;
  /** Once a frame. `quiet` is a frame in which nothing else is worked out. */
  frame(f: Frame, session: Session, every: SaveEvery, quiet: boolean): Saved;
  /** The player leaves. Saves if anything was done since the last save. */
  leave(f: Frame, session: Session, every: SaveEvery): Saved;
  /** Whether leaving now would lose what was done: it is in no save, and none would be made. Never for a guest, whose game goes on without him. */
  loses(f: Frame, session: Session, every: SaveEvery): boolean;
  /** The player saved this moment by hand. */
  byHand(f: Frame, session: Session): void;
}

/** `keep` puts a save away and says whether it could. */
export function createAutosaver(keep: (save: SaveFile, about: Omit<About, 'at'>) => boolean): Autosaver {
  let waited = -1;
  let mark: string | null = null;
  let firstTurn = -1;
  let told = false;
  // In a room only the host's machine saves.
  const may = (f: Frame, session: Session, every: SaveEvery): boolean => every !== 'off' && !f.state.end && session.role !== 'client';
  function save(f: Frame, session: Session, left = false): Saved {
    waited = -1;
    const { round } = f.state.clock;
    const place = f.localSeat === null ? '' : `${f.scenario.seats[f.localSeat]?.name ?? ''}, `;
    let kept = false;
    try { kept = keep(session.save(`${place}${roundName(f.scenario.length, round)}`), { round, seat: f.localSeat, ...(left ? { left } : {}) }); } catch (error) { console.error(error); }
    if (kept) { mark = markOf(f.state, session.replay()); told = false; return 'saved'; }
    if (told) return null;
    told = true;
    return 'full';
  }
  return {
    begin() { waited = -1; mark = null; firstTurn = -1; },
    frame(f, session, every, quiet) {
      const { turn } = f.state.clock;
      if (firstTurn < 0) firstTurn = turn;
      // The first turn hands the other seats to the bots. What is done after it is the player's.
      if (mark === null && turn > firstTurn) mark = markOf(f.state, session.replay());
      if (!may(f, session, every)) { waited = -1; return null; }
      if (isDue(f.events, every)) { waited = 0; return null; }
      if (waited < 0 || (!quiet && ++waited < PATIENCE)) return null;
      return save(f, session);
    },
    leave(f, session, every) {
      return may(f, session, every) && mark !== null && markOf(f.state, session.replay()) !== mark ? save(f, session, true) : null;
    },
    loses(f, session, every) {
      return !f.state.end && session.role !== 'client' && (every === 'off' || told) && mark !== null && markOf(f.state, session.replay()) !== mark;
    },
    byHand(f, session) { mark = markOf(f.state, session.replay()); told = false; waited = -1; },
  };
}
