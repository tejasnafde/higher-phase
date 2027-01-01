// Turns played away from whoever asked for them: in a worker, or at once in the
// same thread. src/net orders turns and src/sim plays them, and both know this.
import type { Command } from './commands';
import type { SimEvent } from './events';
import type { Scenario } from './scenario';
import type { BotAct, Sim, SimOf } from './sim';

/** A turn to be played. */
export interface TurnInputOf<Command, Act> {
  /** The players' commands. */
  commands: Command[];
  /** What the bots do, as the host sent it. Null where this peer has to work it out. */
  bots: Act[] | null;
  /** Whether the hash after this turn is wanted. */
  hash: boolean;
}
export type TurnInput = TurnInputOf<Command, BotAct>;

/** What came of a turn. */
export interface TurnResultOf<Event, Act> {
  events: Event[];
  /** What the bots did. */
  bots: readonly Act[];
  /** The hash after it, or null when nobody asked. */
  hash: number | null;
}
export type TurnResult = TurnResultOf<SimEvent, BotAct>;

/** Plays the turns of one world. It is given turns again only once the last ones have been taken. */
export interface EngineOf<Command, Event, Act> {
  /** Begins to play some turns, in order. */
  play(turns: TurnInputOf<Command, Act>[]): void;
  /** What came of them, or null while they are being played. Only this call changes the world the caller sees. Throws what the sim threw. */
  take(): TurnResultOf<Event, Act>[] | null;
  /** Ends it. What is still being played is lost. */
  close(): void;
}
export type Engine = EngineOf<Command, SimEvent, BotAct>;

/**
 * Opens an engine for a world. The sim it is given stands at the present turn: its state is brought up to each
 * turn that is taken, in place, so that it can be read, hashed and saved. `done` is called when there is something to take.
 */
export type CreateEngine = (sim: Sim, scenario: Scenario, done: () => void) => Engine;

export function playTurn<State, Command, Event, Act>(
  sim: SimOf<State, Command, Event, Act>, { commands, bots, hash }: TurnInputOf<Command, Act>,
): TurnResultOf<Event, Act> {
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
