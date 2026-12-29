// Turns played away from whoever asked for them: in a worker, or at once in the
// same thread. src/net orders turns and src/sim plays them, and both know this.
import type { Command } from './commands';
import type { SimEvent } from './events';
import type { Scenario } from './scenario';
import type { BotAct, Sim } from './sim';

/** A turn to be played. */
export interface TurnInput {
  /** The players' commands. */
  commands: Command[];
  /** What the bots do, as the host sent it. Null where this peer has to work it out. */
  bots: BotAct[] | null;
  /** Whether the hash after this turn is wanted. */
  hash: boolean;
}

/** What came of a turn. */
export interface TurnResult {
  events: SimEvent[];
  /** What the bots did. */
  bots: readonly BotAct[];
  /** The hash after it, or null when nobody asked. */
  hash: number | null;
}

/** Plays the turns of one world. It is given turns again only once the last ones have been taken. */
export interface Engine {
  /** Begins to play some turns, in order. */
  play(turns: TurnInput[]): void;
  /** What came of them, or null while they are being played. Only this call changes the world the caller sees. Throws what the sim threw. */
  take(): TurnResult[] | null;
  /** Ends it. What is still being played is lost. */
  close(): void;
}

/**
 * Opens an engine for a world. The sim it is given stands at the present turn: its state is brought up to each
 * turn that is taken, in place, so that it can be read, hashed and saved. `done` is called when there is something to take.
 */
export type CreateEngine = (sim: Sim, scenario: Scenario, done: () => void) => Engine;

export function playTurn(sim: Sim, { commands, bots, hash }: TurnInput): TurnResult {
  const events = sim.step(commands, bots ?? undefined);
  return { events, bots: sim.acted, hash: hash ? sim.hash() : null };
}

/** Plays at once, in this thread. */
export const playHere: CreateEngine = (sim) => {
  let results: TurnResult[] | null = null;
  return {
    // A copy: the sim may keep a command's terms in its state and change them there, and the log must not change with it.
    play(turns) { results = structuredClone(turns).map((t) => playTurn(sim, t)); },
    take() { const r = results; results = null; return r; },
    close() {},
  };
};
