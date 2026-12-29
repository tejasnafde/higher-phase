// A replay is reused when the same world is played ahead again. Nothing else may change by it.
import { afterEach, describe, expect, it } from 'vitest';
import type { Scenario } from '../../src/shared/scenario';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { addStock, copy, type Ctx } from '../../src/sim/base';
import { createSim } from '../../src/sim/clock';
import { replay, reuse } from '../../src/sim/planner';
import { botGame, corridor } from './helpers';
import { upland } from './upland';

afterEach(() => { reuse.on = true; });
/** The hash after every turn of a game between bots. */
const hashes = (s: Scenario, seed: number, on: boolean): number[] => {
  reuse.on = on;
  const out: number[] = [];
  botGame(s, seed, (sim) => out.push(sim.hash()));
  return out;
};

describe('replays that are reused', () => {
  it.each([['the grain line', grainLine, 3], ['the corridor', corridor, 4], ['the upland', upland, 4]] as const)('give the same game as replays made anew: %s', (_, s, seed) => {
    expect(hashes(s, seed, true)).toEqual(hashes(s, seed, false));
  }, 60000);

  it('are the same whoever read them before, and not mixed up with another world, a change or one more unit', () => {
    const { state } = createSim(grainLine, 1);
    const richer = copy(state);
    richer.reported.stock[0]!.push({ good: 0 as never, amount: 1000 as never });
    const add = (c: Ctx) => { addStock(c.w, 0 as never, 0 as never, 2000); };
    const ask = (...x: Parameters<typeof replay>) => { const { c, ...rest } = replay(...x); return { w: c.w, ...rest }; };
    const questions: Parameters<typeof replay>[] = [[state, grainLine], [richer, grainLine], [state, grainLine, add], [state, grainLine, undefined, { kind: 'path', path: 0 as never }]];
    reuse.on = false;
    const anew = questions.map((q) => ask(...q));
    expect(new Set(anew.map((x) => JSON.stringify(x))).size).toBe(questions.length);
    reuse.on = true;
    // Each twice in a row, so that the second one is answered from what was kept.
    for (const k of [0, 0, 2, 0, 3, 0, 1, 1, 0]) {
      const seen = ask(...questions[k]!);
      expect(seen).toEqual(anew[k]);
      seen.trace.missed.length = 0;
      seen.w.groups.length = 0;
    }
  });
});
