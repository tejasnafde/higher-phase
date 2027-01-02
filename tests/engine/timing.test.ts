// The time of a round of the window and of each system by name, and the three plans side by side:
// `ENGINE_BENCH=1 corepack pnpm exec vitest run tests/engine/timing.test.ts --silent=false --disable-console-intercept`. The clock is here and never in the engine.
import { describe, expect, it } from 'vitest';
import { createCampaign, grainForMumbai } from '../../src/engine/index';
import { alone, careful, careless, measure, play } from './plans';

declare const process: { env: Record<string, string | undefined>; getBuiltinModule(name: 'os'): { loadavg(): number[] } };
const ON = process.env.ENGINE_BENCH === '1';
const median = (list: readonly number[]): number => [...list].sort((a, b) => a - b)[Math.floor(list.length / 2)] ?? 0, worst = (list: readonly number[]): number => list.reduce((a, b) => Math.max(a, b), 0);

describe.runIf(ON)('the window on the clock', () => {
  it('a round, and each name by itself without what it holds', () => {
    const own = new Map<string, number[]>(), now = new Map<string, number>(), stack: { name: string; from: number; inner: number }[] = [];
    const probe = {
      begin(name: string) { stack.push({ name, from: performance.now(), inner: 0 }); },
      end() { const x = stack.pop()!, took = performance.now() - x.from; now.set(x.name, (now.get(x.name) ?? 0) + took - x.inner); const up = stack.at(-1); if (up) up.inner += took; },
    };
    const rounds: number[] = [], plain: number[] = [], turns: number[] = [];
    for (const seed of [1, 2, 3]) {
      let from = performance.now();
      play(careful, seed, 16, () => { rounds.push(performance.now() - from); for (const [name, ms] of now) { const list = own.get(name) ?? []; list.push(ms); own.set(name, list); } now.clear(); from = performance.now(); }, createCampaign(grainForMumbai(), seed, undefined, probe));
      // The same with nobody listening: what listening itself costs. And the longest single turn, which is what a player feels.
      const sim = createCampaign(grainForMumbai(), seed), step = sim.step.bind(sim);
      sim.step = (acts, bots) => { const t = performance.now(), e = step(acts, bots); turns.push(performance.now() - t); return e; };
      from = performance.now();
      play(careful, seed, 16, () => { plain.push(performance.now() - from); from = performance.now(); }, sim);
    }
    const row = (name: string, list: readonly number[]) => `${name.padEnd(22)} ${median(list).toFixed(2).padStart(8)} ${worst(list).toFixed(2).padStart(8)}`;
    console.log([`load ${process.getBuiltinModule('os').loadavg().map((x) => x.toFixed(1)).join(' ')}`, 'ms a round               median    worst', row('a round, listening', rounds), row('a round, not', plain), row('one turn', turns), ...[...own].sort((a, b) => median(b[1]) - median(a[1])).map(([name, list]) => row(name, list))].join('\n'));
    expect(stack).toEqual([]);
  }, 120_000);
  it('the plans', () => {
    const lines: string[] = [];
    for (const [name, plan] of Object.entries({ careful, alone, careless })) for (const seed of [1, 2, 3, 4, 5]) {
      const marks: string[] = [];
      play(plan, seed, 16, (sim, round) => { if (round === 0 || round === 15) marks.push(JSON.stringify(measure(sim))); });
      lines.push(`${name} ${seed} first ${marks[0]!}`, `${name} ${seed} last  ${marks[1]!}`);
    }
    console.log(lines.join('\n'));
  }, 120_000);
});
