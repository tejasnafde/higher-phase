// What goes on inside the worker, apart from the thread itself, so that tests can
// run it where they stand. Messages are worked in the order they come.
import type { Scenario } from '../shared/scenario';
import type { Sim } from '../shared/sim';
import type { WorldState } from '../shared/state';
import type { Answers, Question } from '../shared/ask';
import { playTurn, type TurnInput, type TurnResult } from '../shared/turns';
import { previewVote } from './bots';
import { createSim } from './clock';
import { compareDraft, previewPlan, previewWorks, valueKits } from './planner';

export type ToWorker =
  /** Opens a world, given as bytes. The numbers of worlds are the caller's. */
  | { t: 'open'; world: number; scenario: Scenario; bytes: Uint8Array }
  | { t: 'play'; world: number; turns: TurnInput[] }
  | { t: 'ask'; world: number; question: Question }
  | { t: 'close'; world: number };

export type FromWorker =
  /** The worker runs. Sent once. */
  | { t: 'up' }
  /** Turns that have been played, and the parts of the state that differ from what was last sent. */
  | { t: 'played'; world: number; results: TurnResult[]; parts: Partial<WorldState>; gone: (keyof WorldState)[] }
  | { t: 'answer'; world: number; answer: Answers[Question['kind']] }
  /** The sim threw. */
  | { t: 'failed'; world: number; error: unknown };

/** Answers a question about a world, and changes nothing in it. */
export function answer(state: WorldState, s: Scenario, q: Question): Answers[Question['kind']] {
  switch (q.kind) {
    case 'plan': return previewPlan(state, s, q.draft);
    case 'works': return previewWorks(state, s, q.draft);
    case 'compare': return compareDraft(state, s, q.terms);
    case 'kits': return valueKits(state, s);
    case 'vote': {
      if (q.terms === null || state.congress === null) return previewVote(state, s, q.seat, q.ballot);
      const w = structuredClone(state);
      const d = w.congress!.drafts.find((x) => x.id === q.draft);
      if (d) Object.assign(d, { terms: q.terms, comparison: compareDraft(state, s, q.terms) });
      return previewVote(w, s, q.seat, q.ballot);
    }
  }
}

/**
 * Finds what has changed in a state since the last time, by its top-level parts. In most turns that is the clock
 * and the trains, a tenth of the state; what is not sent is not copied on the thread that draws.
 */
function changes(): (state: WorldState) => { parts: Partial<WorldState>; gone: (keyof WorldState)[] } {
  const sent = new Map<string, string>();
  return (state) => {
    const parts: Record<string, unknown> = {};
    const gone: string[] = [];
    for (const [key, part] of Object.entries(state)) {
      if (part === undefined) continue;
      const text = JSON.stringify(part);
      if (sent.get(key) === text) continue;
      sent.set(key, text);
      parts[key] = part;
    }
    for (const key of sent.keys()) if ((state as unknown as Record<string, unknown>)[key] === undefined) { sent.delete(key); gone.push(key); }
    return { parts: parts as Partial<WorldState>, gone: gone as (keyof WorldState)[] };
  };
}

/** Takes the messages of one page. `post` sends a copy of what it is given. */
export function createCore(post: (m: FromWorker) => void): (m: ToWorker) => void {
  const worlds = new Map<number, { sim: Sim; scenario: Scenario; changes: ReturnType<typeof changes> }>();
  post({ t: 'up' });
  return (m) => {
    try {
      if (m.t === 'close') { worlds.delete(m.world); return; }
      if (m.t === 'open') {
        const sim = createSim(m.scenario, 0);
        sim.restore(m.bytes);
        const x = { sim, scenario: m.scenario, changes: changes() };
        // The caller has the state it sent.
        x.changes(sim.state);
        worlds.set(m.world, x);
        return;
      }
      const x = worlds.get(m.world);
      if (!x) return;
      if (m.t === 'ask') { post({ t: 'answer', world: m.world, answer: answer(x.sim.state, x.scenario, m.question) }); return; }
      const results = m.turns.map((turn) => playTurn(x.sim, turn));
      post({ t: 'played', world: m.world, results, ...x.changes(x.sim.state) });
    } catch (error) {
      worlds.delete(m.world);
      post({ t: 'failed', world: m.world, error });
    }
  };
}
