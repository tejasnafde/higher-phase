// One person and three bots on the grain line: each seat in turn follows its
// part of a winning route. Then what the loop does beside a route that wins.
import { describe, expect, it, vi } from 'vitest';
import { tightestStretch } from '../../src/shared/ground';
import { fx } from '../../src/shared/fixed';
import type { Scenario } from '../../src/shared/scenario';
import { GROUP as G, PATH, PROCESS, REGION, SERVICE, STOCK } from '../../src/shared/scenarios/grain-line-ids';
import type { Sim } from '../../src/shared/sim';
import type { SowingNeed, SowingReason } from '../../src/shared/state';
import { GOOD, fair as s, Ground, LINE_WORK, SEAT, SITE } from './ground';
import { follow, railheadRoute, type Route } from './grain-routes';
import { botGame, play } from './helpers';
import { careful, game } from './people';

// A whole game with bots takes some three seconds, and ten times that when the machine is busy.
vi.setConfig({ testTimeout: 180000 });

/** Lays a loop where the single line is tightest, with the Junction's own steel. */
const loop: Route = { 0: (sim) => [{ seat: SEAT.junction, act: {
  type: 'placeLineWork', work: LINE_WORK.loop, start: true, crews: [{ group: G.trainCrews, sex: 'men', shifts: fx(10) }],
  place: { kind: 'stretch', stretch: tightestStretch(s, sim.state.works!.stretches, PATH.singleLine)!.stretch },
} }] };
const both = (a: Route, b: Route): Route => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, (sim: Sim) => [...(a[+k]?.(sim) ?? []), ...(b[+k]?.(sim) ?? [])]]));

describe('one person with three bots', () => {
  // A small fixed sample: grain-line-sweep.test.ts plays them all over many seeds.
  it.each(careful)('wins from %s with care, and loses when that person only says ready', (_, seat, people) => {
    const { sim, events } = game(1, seat, ...people());
    expect(events.filter((e) => e.type === 'commandRefused')).toEqual([]);
    expect(sim.state.end).toMatchObject({ outcome: 'won', round: 15 });
    expect(game(1, seat).sim.state.end?.outcome).toBe('lost');
  });
  it('is another game with another seed: four bots win one and lose the other', () => {
    expect([1, 3].map((seed) => game(seed, null).sim.state.end?.outcome)).toEqual(['won', 'lost']);
  });
});

describe('what is sown', () => {
  /** What the bot at the Plain has on its fields for the summer, by round, each time it changes, and why. */
  const chosen = (scenario: Scenario) => {
    const seen: { round: number; paddy: number; maize: number; why: SowingReason | SowingNeed }[] = [];
    botGame(scenario, 1, (sim) => {
      const [paddy = 0, maize = 0] = [PROCESS.paddy, PROCESS.otherCrop].map((p) => sim.state.planned.runs.find((r) => r.process === p)!.byRound[1]);
      const { why } = sim.state.planned.runs.find((r) => r.why) ?? {};
      if (why && (seen.at(-1)?.paddy !== paddy || seen.at(-1)?.maize !== maize)) seen.push({ round: sim.state.clock.round, paddy, maize, why });
    });
    return seen;
  };
  const limit = (n: number): Scenario => ({ ...s, stocks: s.stocks.map((x) => (x.id === STOCK.groundwater ? { ...x, limit: fx(n) } : x)) });

  it('is half of each when paddy alone would take the water past its limit, and paddy again when there is room', () => {
    const seen = chosen(s);
    expect(seen[0]).toEqual({ round: 0, paddy: fx(0.5), maize: fx(0.5), why: { decidedBy: 'ecology', stock: STOCK.groundwater, process: PROCESS.otherCrop, instead: PROCESS.paddy, before: fx(1.96), after: fx(1.46), shifts: fx(1) } });
    expect(seen[1]).toMatchObject({ paddy: fx(1), maize: 0, why: { process: PROCESS.paddy, shifts: fx(-1) } });
    expect(seen[1]!.why.after).toBeLessThanOrEqual(fx(1.5));
    // It is settled before the crop goes in, and not turned over afterwards.
    for (const x of seen) expect(x.round % 4).toBeLessThan(2);
  });

  it('stays with the paddy where the limit is far off', () => expect(chosen(limit(3))).toEqual([]));
});

it('two loads of wheat stand in the fields at the opening, and the first harvest is 13.5', () => {
  const g = new Ground();
  expect(g.w.actual.stock[SITE.fields]).toContainEqual({ good: GOOD.crop, amount: fx(2) });
  expect(g.w.reported.stock[SITE.fields]).toContainEqual({ good: GOOD.crop, amount: fx(2) });
  const harvest = g.round().find((e) => e.type === 'worked' && e.process === PROCESS.harvestWheat);
  expect(harvest).toMatchObject({ runs: fx(2) });
  expect(s.processes[PROCESS.harvestWheat]!.outputs).toEqual([{ good: GOOD.grain, amount: fx(6.75) }]);
});

describe('beside a winning route', () => {
  const outcome = (route: Route) => {
    const { sim, events } = play(s, 1, follow(route));
    expect(events.filter((e) => e.type === 'commandRefused')).toEqual([]);
    const { groups, stocks, actual } = sim.state;
    return {
      fed: sim.state.verdict.win[s.win.conditions.findIndex((x) => x.kind === 'needMet')]!.holds,
      rows: {
        missed: events.reduce((n, e) => n + (e.type === 'shortage' ? e.short : 0), 0), longest: Math.max(...groups.flatMap((x) => [x.weekPerCrew.women, x.weekPerCrew.men])),
        grain: actual.stock.flat().reduce((n, q) => n + (q.good === GOOD.grain ? q.amount : 0), 0), carbon: stocks[STOCK.freightBudget]!.level,
      },
      trained: groups.reduce((n, x) => n + x.skills.reduce((m, k) => m + k.crews, 0), 0), kits: sim.state.kits.filter((k) => k.status === 'inUse').map((k) => k.technique),
    };
  };
  /** A load of steel up the single line in the second monsoon, when three loads of grain come down it. */
  const steelUp: Route = { 4: () => [{ seat: SEAT.works, act: {
    type: 'offerOrder', title: 'Steel for the Plain', recipient: SEAT.plain, firstRound: 5, lastRound: 5,
    terms: { kind: 'delivery', good: GOOD.steelwork, from: REGION.works, to: REGION.plain, service: SERVICE.worksNorth, byRound: [0, 1, 0, 0].map(fx) },
  } }] };

  it('a loop lets steel go up while the railhead\'s three loads come down, and without it people go hungry', () => {
    // With a full store at Borivali the lean round passes unnoticed. Here it is not filled again.
    const noStore: Route = { 0: () => [{ seat: SEAT.plain, act: { type: 'setSpare', to: 'store', amount: fx(0) } }] };
    const plan = both(both(railheadRoute, steelUp), noStore);
    const without = outcome(plan);
    const withIt = outcome(both(plan, loop));
    expect([without.fed, withIt.fed]).toEqual([true, true]);
    expect(without.rows.missed - withIt.rows.missed).toBe(fx(4));
  });

});
