// One person and three bots on the grain line: each seat in turn follows its
// part of a winning route. Then what the loop does beside a route that wins.
import { describe, expect, it, vi } from 'vitest';
import { tightestStretch } from '../../src/shared/ground';
import { fx } from '../../src/shared/fixed';
import type { Scenario } from '../../src/shared/scenario';
import { GROUP as G, PATH, PROCESS, REGION, SERVICE, STOCK } from '../../src/shared/scenarios/grain-line-ids';
import type { Sim } from '../../src/shared/sim';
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
  /** What the bot at the Plain has chosen, by round, each time it changes. */
  const chosen = (scenario: Scenario) => {
    const seen: { round: number; process: number; before: number; after: number; shifts: number }[] = [];
    botGame(scenario, 1, (sim) => {
      for (const { why } of sim.state.planned.runs) if (why && seen.at(-1)?.process !== why.process && sim.state.planned.runs.find((r) => r.process === why.instead)!.byRound.every((n) => n === 0)) {
        seen.push({ round: sim.state.clock.round, process: why.process, before: why.before, after: why.after, shifts: why.shifts });
      }
    });
    return seen;
  };
  const limit = (n: number): Scenario => ({ ...s, stocks: s.stocks.map((x) => (x.id === STOCK.groundwater ? { ...x, limit: fx(n) } : x)) });

  it('changes when the water table would pass its limit, for two shifts, and changes back when there is room', () => {
    const seen = chosen(s);
    expect(seen[0]).toEqual({ round: 0, process: PROCESS.otherCrop, before: fx(1.96), after: fx(0.96), shifts: fx(2) });
    expect(seen[1]).toMatchObject({ process: PROCESS.paddy, shifts: fx(-2) });
    expect(seen[1]!.after).toBeLessThanOrEqual(fx(1.5));
    expect(seen).toHaveLength(2);
  });

  it('stays with the paddy where the limit is far off', () => expect(chosen(limit(3))).toEqual([]));
});

it('two loads of wheat stand in the fields at the opening, and the first harvest is 17.25', () => {
  const g = new Ground();
  expect(g.w.actual.stock[SITE.fields]).toContainEqual({ good: GOOD.crop, amount: fx(2) });
  expect(g.w.reported.stock[SITE.fields]).toContainEqual({ good: GOOD.crop, amount: fx(2) });
  const harvest = g.round().find((e) => e.type === 'worked' && e.process === PROCESS.harvestWheat);
  expect(harvest).toMatchObject({ runs: fx(2) });
  expect(s.processes[PROCESS.harvestWheat]!.outputs).toEqual([{ good: GOOD.grain, amount: fx(8.625) }]);
});

describe('beside a winning route', () => {
  const outcome = (route: Route) => {
    const { sim, events } = play(s, 1, follow(route));
    expect(events.filter((e) => e.type === 'commandRefused')).toEqual([]);
    const { groups, stocks, actual } = sim.state;
    return {
      outcome: sim.state.end!.outcome,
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

  it('a loop lets steel go up while the railhead\'s three loads come down, and without it the plan is lost', () => {
    const without = outcome(both(railheadRoute, steelUp));
    const withIt = outcome(both(both(railheadRoute, steelUp), loop));
    expect([without.outcome, withIt.outcome]).toEqual(['lost', 'won']);
    expect(without.rows.missed - withIt.rows.missed).toBe(fx(4));
  });

});
