// The quick replay compares two worlds field by field, by hand. If a field is
// added to the state and not to that list, the quick replay would go on using
// an old answer without a word. So: change every kind of field there is, one at
// a time, and ask that the quick replay and the full one still agree.
import { afterEach, describe, expect, it } from 'vitest';
import type { Scenario } from '../../src/shared/scenario';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import type { WorldState } from '../../src/shared/state';
import { createSim } from '../../src/sim/clock';
import { fullReplay, incremental, replay, reuse, type Replay } from '../../src/sim/planner';
import { madeWorld, SIZES } from '../bench/world';

afterEach(() => { incremental.on = true; reuse.on = true; });

function played(s: Scenario, seed: number, rounds: number): WorldState {
  const sim = createSim(s, seed);
  const first = s.seats[0]!.id;
  let cmds = s.seats.map((x) => ({ seat: first, round: 0, type: 'setControl' as const, target: x.id, control: 'bot' as const }));
  while (sim.state.clock.phase !== 'ended' && sim.state.clock.round < rounds) { sim.step(cmds); cmds = []; }
  return structuredClone(sim.state) as WorldState;
}

type Leaf = { shape: string; at: (string | number)[] };
/** Never changed once made, and changing them makes a world that cannot be: a site's own number, and the ground a building stands on. */
const FIXED = /^sites\.\*\.id$|\.spot\.ground$/;
/** The first, middle and last example of every kind of field: numbers in a list count as one kind. */
function leaves(state: WorldState): Leaf[] {
  const found = new Map<string, Leaf[]>();
  const walk = (v: unknown, path: (string | number)[]): void => {
    if (v !== null && typeof v === 'object') { for (const k of Object.keys(v)) walk((v as Record<string, unknown>)[k], [...path, Array.isArray(v) ? Number(k) : k]); return; }
    if (typeof v !== 'number' && typeof v !== 'boolean') return;
    const shape = path.map((k) => (typeof k === 'number' ? '*' : k)).join('.');
    found.set(shape, [...(found.get(shape) ?? []), { shape, at: path }]);
  };
  walk(state, []);
  return [...found].filter(([shape]) => !FIXED.test(shape)).map(([, l]) => l).flatMap((l) => [...new Set([l[0]!, l[l.length >> 1]!, l[l.length - 1]!])]);
}

const seen = (r: Replay): string => {
  const sort = (l: readonly unknown[]): string[] => l.map((x) => JSON.stringify(x)).sort();
  const { regions, sites, groups, stocks, goods, paths, services, orders, actual, missedByYear } = r.c.w;
  return JSON.stringify([r.from, r.rounds, regions, sites, groups, stocks, goods, paths, services, orders, actual.stock, missedByYear, r.trace.carbon,
    sort(r.trace.missed), sort(r.trace.idle), sort(r.trace.finished), sort(r.trace.stalls)]);
};
const outcome = (f: () => Replay): string => { try { return seen(f()); } catch { return 'throws'; } };

describe('the quick replay looks at every field of the state', () => {
  it.each([['grain line', grainLine, 21, 5], ['sixteen regions', madeWorld({ ...SIZES[16]!, links: 'ring' }), 22, 2]] as const)('%s', (_, s, seed, rounds) => {
    const base = played(s, seed, rounds);
    const list = leaves(base);
    const wrong: string[] = [];
    let counted = 0;
    for (const leaf of list) {
      const next = structuredClone(base);
      let o = next as unknown as Record<string | number, unknown>;
      for (const k of leaf.at.slice(0, -1)) o = o[k] as typeof o;
      const last = leaf.at[leaf.at.length - 1]!;
      o[last] = typeof o[last] === 'boolean' ? !o[last] : (o[last] as number) + 1;
      const full = outcome(() => fullReplay(next, s));
      if (full === 'throws') continue;
      counted += 1;
      replay(base, s); // the old answer is the one at hand
      if (outcome(() => replay(next, s)) !== full) wrong.push(leaf.at.join('.'));
    }
    expect(counted).toBeGreaterThan(100);
    expect(wrong).toEqual([]);
  }, 240000);
});
