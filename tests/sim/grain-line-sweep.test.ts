// Who wins the grain line, over many seeds. The whole sweep takes a quarter of an
// hour, so it runs only when asked for:
//   SWEEP=1-30 corepack pnpm exec vitest run tests/sim/grain-line-sweep.test.ts --maxWorkers=2 --silent=false
// SWEEP is the first seed and the last. The suite plays the few games in grain-line-seats.test.ts.
import { describe, expect, it } from 'vitest';
import { grainLine as s, SEAT } from './ground';
import { follow } from './grain-routes';
import { play } from './helpers';
import { byRailhead, careful, chores, game, HELD, railheadRound, sowing, teams } from './people';
import { STOCK } from '../../src/shared/scenarios/grain-line-ids';
import { longestWeek } from '../../src/sim/base';

const env = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env ?? {};
const [from = 1, to = 0] = (env['SWEEP'] ?? '').split('-').filter(Boolean).map(Number);
const seeds = Array.from({ length: Math.max(0, to - from + 1) }, (_, i) => from + i);
const hour = 3600000;

describe.runIf(seeds.length > 0)('the grain line over many seeds', () => {
  const share = (name: string, won: (seed: number) => boolean) => {
    const lost = seeds.filter((seed) => !won(seed));
    console.log(`SWEEP ${name}: ${seeds.length - lost.length} of ${seeds.length} won; lost ${lost.join(' ')}`);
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
  // The question put to the summer crop: is one of them always right? Best is: won, then fewest meals missed, then most water left, then the shorter week.
  it.each(['kitchens', 'railhead'] as const)('no crop held to is best in more than three games of five, by the %s', (route) => {
    const best = new Map<string, number>();
    const rows = Object.entries({ ...HELD, answering: null }).map(([name, part]) => ({ name, part, won: 0, missed: 0, water: 0 }));
    for (const seed of seeds) {
      const seen = rows.map((r) => {
        const x = game(seed, SEAT.plain, ...sowing(route, r.part));
        const missed = x.events.reduce((n, e) => n + (e.type === 'shortage' ? e.short : 0), 0);
        const water = x.sim.state.stocks[STOCK.groundwater]!.level;
        r.won += Number(wins(x)); r.missed += missed; r.water += water;
        return { name: r.name, key: [Number(!wins(x)), missed, water, longestWeek(x.sim.state).perCrew] };
      });
      const by = (a: number[], b: number[]) => a.map((n, i) => n - b[i]!).find((n) => n !== 0) ?? 0;
      const [first] = seen.filter((x) => x.name !== 'answering').sort((a, b) => by(a.key, b.key));
      best.set(first!.name, (best.get(first!.name) ?? 0) + 1);
      console.log(`SWEEP crops ${route} seed ${seed}: best ${first!.name}; ${seen.map((x) => `${x.name} ${x.key[0] === 0 ? 'won' : 'lost'} ${x.key[1]! / 1000} missed ${x.key[2]! / 1000} m`).join(', ')}`);
    }
    for (const r of rows) console.log(`SWEEP crops ${route} ${r.name}: won ${r.won} of ${seeds.length}, best ${r.name === 'answering' ? 'not counted' : best.get(r.name) ?? 0}, missed ${(r.missed / seeds.length / 1000).toFixed(1)}, water ${(r.water / seeds.length / 1000).toFixed(2)}`);
    expect(Math.max(...best.values()) / seeds.length).toBeLessThanOrEqual(0.6);
  }, hour);
});
