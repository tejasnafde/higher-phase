// A replay is reused when the same world is played ahead again. Nothing else may change by it.
import { afterEach, describe, expect, it } from 'vitest';
import type { Scenario } from '../../src/shared/scenario';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { addStock } from '../../src/sim/base';
import { createSim } from '../../src/sim/clock';
import { replay, reuse } from '../../src/sim/planner';
import { botGame, corridor } from './helpers';
import { upland } from './upland';

const { kept } = reuse;
afterEach(() => { reuse.kept = kept; });
/** The hash after every turn of a game between bots. */
const hashes = (s: Scenario, seed: number, keep: number): number[] => {
  reuse.kept = keep;
  const out: number[] = [];
  botGame(s, seed, (sim) => out.push(sim.hash()));
  return out;
};

describe('replays that are reused', () => {
  it.each([['the grain line', grainLine, 3], ['the corridor', corridor, 4], ['the upland', upland, 4]] as const)('give the same game as replays made anew: %s', (_, s, seed) => {
    expect(hashes(s, seed, kept)).toEqual(hashes(s, seed, 0));
  }, 60000);

  it('are the same whoever read them before, and not mixed up with a changed world or one more unit', () => {
    const { state } = createSim(grainLine, 1);
    const ask = (more = 0, bump: Parameters<typeof replay>[3] = null) => {
      const { c, ...rest } = replay(state, grainLine, (x) => { addStock(x.w, 0 as never, 0 as never, more); }, bump);
      return { w: c.w, ...rest };
    };
    reuse.kept = 0;
    const [plain, richer, helped] = [ask(), ask(1000), ask(0, { kind: 'path', path: 0 as never })];
    expect(richer).not.toEqual(plain);
    expect(helped).not.toEqual(plain);
    reuse.kept = kept;
    for (let i = 0; i < 3; i += 1) {
      const seen = ask();
      expect(seen).toEqual(plain);
      seen.trace.missed.length = 0;
      seen.w.groups.length = 0;
      expect(ask(1000)).toEqual(richer);
      expect(ask(0, { kind: 'path', path: 0 as never })).toEqual(helped);
    }
  });
});
