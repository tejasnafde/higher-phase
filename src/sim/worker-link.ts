// The page's end of the worker: an engine for sessions and an asker for the ui.
// Where no worker can run, both go on in this thread, and nobody else notices.
import type { Asker, Question } from '../shared/ask';
import type { Scenario } from '../shared/scenario';
import type { Sim } from '../shared/sim';
import type { WorldState } from '../shared/state';
import { playHere, type CreateEngine, type Engine, type TurnInput } from '../shared/turns';
import { answer, type FromWorker, type ToWorker } from './worker-core';

/** What is used of a Worker. */
export interface Thread {
  postMessage(m: ToWorker): void;
  onmessage: ((e: MessageEvent<FromWorker>) => void) | null;
  onerror: ((e: ErrorEvent) => void) | null;
  terminate(): void;
}

interface World {
  id: number;
  sim: Sim;
  scenario: Scenario;
  done: () => void;
  /** Turns the worker is playing. */
  turns: TurnInput[] | null;
  played: Extract<FromWorker, { t: 'played' }> | null;
  /** What the sim threw, to be thrown again where the caller of a sim in this thread would have met it. */
  error: { thrown: unknown } | null;
  /** Plays in this thread once the worker has turned out not to run. */
  here: Engine | null;
}

type Waiting = { question: Question; done: (a: never) => void };

export interface SimWorker {
  engine: CreateEngine;
  asker: Asker;
  /** Whether the worker runs: null while that is not known. */
  readonly runs: boolean | null;
}

export const start = (): Thread => new Worker(new URL('./worker.ts', import.meta.url), { type: 'module' }) as unknown as Thread;

export function openWorker(open: () => Thread = start): SimWorker {
  let thread: Thread | null = null;
  let runs: boolean | null = null;
  let ids = 0;
  const worlds = new Map<number, World>();
  /** The world being played: the last one opened. Questions are about it. */
  let current: World | null = null;
  /** The question the worker is at, and those that wait, by slot. One at a time, so that a turn waits for one answer at most. */
  let asked: (Waiting & { world: number }) | null = null;
  const waiting = new Map<string, Waiting>();

  /** The worker cannot be loaded. Nothing has been played in it yet, so every world still stands in this thread. */
  function goOnHere(): void {
    thread?.terminate();
    thread = null;
    runs = false;
    console.warn('sim: no worker here, so the simulation runs in the thread that draws');
    for (const w of worlds.values()) {
      w.here = playHere(w.sim, w.scenario, w.done);
      if (w.turns) w.here.play(w.turns);
      w.turns = null;
    }
    if (asked) { waiting.set('', asked); asked = null; }
    next();
  }

  function next(): void {
    if (asked || !current || current.error) return;
    const [first] = waiting;
    if (!first) return;
    const [slot, w] = first;
    waiting.delete(slot);
    asked = { ...w, world: current.id };
    if (thread) { thread.postMessage({ t: 'ask', world: current.id, question: w.question }); return; }
    // As late as an answer from the worker would come, and with room for a frame between two.
    const { id, sim, scenario } = current;
    setTimeout(() => {
      if (asked?.world === id && worlds.has(id)) (asked as Waiting).done(answer(sim.state, scenario, w.question) as never);
      asked = null;
      next();
    });
  }

  function hear(m: FromWorker): void {
    if (m.t === 'up') { runs = true; return; }
    const w = worlds.get(m.world);
    if (m.t === 'answer') {
      const q = asked;
      asked = null;
      if (w) q?.done(m.answer as never);
      next();
    } else if (m.t === 'failed') {
      if (asked?.world === m.world) asked = null;
      if (w) { w.error = { thrown: m.error }; w.done(); }
      next();
    } else if (w) {
      w.played = m;
      w.done();
    }
  }

  try {
    thread = open();
    thread.onmessage = (e) => hear(e.data);
    thread.onerror = (e) => {
      if (runs === null) { goOnHere(); return; }
      // The sim's own errors come as messages. This is the thread itself, for example without memory.
      // The games in it are lost, as they are when the sim throws; the next one is played in this thread.
      thread?.terminate();
      thread = null;
      runs = false;
      asked = null;
      for (const w of worlds.values()) { w.error = { thrown: new Error(`the simulation's thread has stopped: ${e.message}`) }; w.done(); }
    };
  } catch {
    goOnHere();
  }

  const engine: CreateEngine = (sim, scenario, done) => {
    const w: World = { id: ids++, sim, scenario, done, turns: null, played: null, error: null, here: thread ? null : playHere(sim, scenario, done) };
    worlds.set(w.id, w);
    current = w;
    waiting.clear();
    thread?.postMessage({ t: 'open', world: w.id, scenario, bytes: sim.snapshot() });
    return {
      play(turns) {
        if (w.here) { w.here.play(turns); return; }
        w.turns = turns;
        thread!.postMessage({ t: 'play', world: w.id, turns });
      },
      take() {
        if (w.error) throw w.error.thrown;
        if (w.here) return w.here.take();
        const { played } = w;
        if (!played) return null;
        w.played = w.turns = null;
        // In place: a new object would mean another world to the ui and the renderer.
        const state = sim.state as WorldState;
        Object.assign(state, played.parts);
        for (const key of played.gone) delete state[key];
        return played.results;
      },
      close() {
        worlds.delete(w.id);
        thread?.postMessage({ t: 'close', world: w.id });
        if (current === w) { current = null; waiting.clear(); }
      },
    };
  };

  return {
    engine,
    asker: {
      ask(slot, question, done) {
        // Behind those that wait already, also when it takes an older one's place.
        waiting.delete(slot);
        waiting.set(slot, { question, done: done as Waiting['done'] });
        next();
      },
    },
    get runs() { return runs; },
  };
}
