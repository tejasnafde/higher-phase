// Who wins the grain line, over many seeds. The whole sweep takes a quarter of an
// hour, so it runs only when asked for:
//   SWEEP=30 corepack pnpm exec vitest run tests/sim/grain-line-sweep.test.ts --maxWorkers=2 --silent=false
// SWEEP is the number of seeds, SWEEP_FROM the first of them (1 if left out). The suite plays the few games in grain-line-seats.test.ts.
import { describe, expect, it } from 'vitest';
import { grainLine as s, SEAT } from './ground';
import { follow } from './grain-routes';
import { play } from './helpers';
import { byRailhead, careful, chores, game, railheadRound, teams } from './people';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const seeds = Array.from({ length: Number(env['SWEEP'] ?? 0) }, (_, i) => i + Number(env['SWEEP_FROM'] ?? 1));
const hour = 3600000;

describe.runIf(seeds.length > 0)('the grain line over many seeds', () => {
  const share = (name: string, won: (seed: number) => boolean) => {
    const lost = seeds.filter((seed) => !won(seed));
    console.log(`${name}: ${seeds.length - lost.length} of ${seeds.length} won; lost ${lost.join(' ')}`);
    return (seeds.length - lost.length) / seeds.length;
  };
  const wins = (x: ReturnType<typeof game>) => x.sim.state.end?.outcome === 'won';

  it('four bots win between a fifth and two fifths', () => {
    const n = share('four bots', (seed) => wins(game(seed, null)));
    expect(n).toBeGreaterThanOrEqual(0.2);
    expect(n).toBeLessThanOrEqual(0.4);
  }, hour);
  it.each(careful)('from %s an idle person wins a quarter at most', (name, seat) => {
    expect(share(`idle, ${name}`, (seed) => wins(game(seed, seat)))).toBeLessThanOrEqual(0.25);
  }, hour);
  it.each(careful)('from %s a careful person wins three quarters at least', (name, seat, people) => {
    expect(share(`careful, ${name}`, (seed) => wins(game(seed, seat, ...people())))).toBeGreaterThanOrEqual(0.75);
  }, hour);
  it('a careful Plain with three bots wins by the railhead more than half the time', () => {
    expect(share('careful, the Plain by the railhead', (seed) => {
      const x = game(seed, SEAT.plain, ...byRailhead());
      return wins(x) && railheadRound(x.sim) === 4;
    })).toBeGreaterThan(0.5);
  }, hour);
  it.each(teams)('four people win more than half by %s', (name, route) => {
    const care = () => { let done = -1; return (sim: Parameters<ReturnType<typeof chores>>[0]) => { const { stage } = sim.state.clock; if (stage === done) return []; done = stage; return chores(SEAT.junction)(sim); }; };
    expect(share(`four people, ${name}`, (seed) => play(s, seed, follow(route, care())).sim.state.end?.outcome === 'won')).toBeGreaterThan(0.5);
  }, hour);
});
