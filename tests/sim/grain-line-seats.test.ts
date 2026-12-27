// One person and three bots on the grain line: each seat in turn follows its
// part of a winning route. Then what the loop, the workshop and the jig do
// beside a route that wins.
import { describe, expect, it, vi } from 'vitest';
import { tightestStretch, validSpots } from '../../src/shared/ground';
import { fx } from '../../src/shared/fixed';
import type { OrderId, SeatId } from '../../src/shared/ids';
import type { Command } from '../../src/shared/commands';
import type { Scenario } from '../../src/shared/scenario';
import { GROUP as G, ORDER, PATH, PROCESS, REGION, SERVICE, STOCK } from '../../src/shared/scenarios/grain-line-ids';
import type { Sim } from '../../src/shared/sim';
import { createSim } from '../../src/sim/clock';
import { BUILDING, GOOD, grainLine as s, Ground, GROUND, LINE_WORK, SEAT, SITE, TECHNIQUE } from './ground';
import { follow, kitchenRoute, railheadRoute, type Route } from './grain-routes';
import { botGame, play } from './helpers';

// A whole game with bots takes some three seconds, and ten times that when the machine is busy.
vi.setConfig({ testTimeout: 180000 });

/** Lays a loop where the single line is tightest, with the Junction's own steel. */
const loop: Route = { 0: (sim) => [{ seat: SEAT.junction, act: {
  type: 'placeLineWork', work: LINE_WORK.loop, start: true, crews: [{ group: G.trainCrews, sex: 'men', shifts: fx(10) }],
  place: { kind: 'stretch', stretch: tightestStretch(s, sim.state.works!.stretches, PATH.singleLine)!.stretch },
} }] };
const both = (a: Route, b: Route): Route => Object.fromEntries([...new Set([...Object.keys(a), ...Object.keys(b)])].map((k) => [k, (sim: Sim) => [...(a[+k]?.(sim) ?? []), ...(b[+k]?.(sim) ?? [])]]));

/** A game in which one seat is a person and the rest are bots. */
function alone(seat: SeatId, seed: number, route: Route) {
  const sim = createSim(s, seed);
  const events = sim.step(s.seats.filter((x) => x.id !== seat).map((x): Command => ({ seat: SEAT.plain, round: 0, type: 'setControl', target: x.id, control: 'bot' })));
  const acts = follow(route);
  for (let i = 0; i < 2000 && sim.state.clock.phase !== 'ended'; i += 1) {
    const { round, stage } = sim.state.clock;
    const mine = acts(sim).filter((x) => x.seat === seat).map((x) => ({ seat, round, ...x.act }));
    if (mine.length > 0) events.push(...sim.step(mine));
    events.push(...sim.step([{ seat, round, type: 'ready', stage }]));
  }
  return { sim, events };
}

describe('one person with three bots', () => {
  // Neither route asks anything of the Junction, so its person lays the loop.
  const parts: [string, SeatId, Route][] = [['the Plain', SEAT.plain, kitchenRoute], ['the Harbour', SEAT.harbour, kitchenRoute], ['the Works', SEAT.works, kitchenRoute], ['the Junction', SEAT.junction, loop]];
  // Ten seeds, dealt out over the seats: a seed changes nothing in a game yet, as the last test shows.
  it.each(Array.from({ length: 10 }, (_, i) => [i + 1, ...parts[i % 4]!] as const))('wins on seed %i from %s', (seed, _, seat, route) => {
    const { sim, events } = alone(seat, seed, route);
    expect(events.filter((e) => e.type === 'commandRefused')).toEqual([]);
    expect(sim.state.end).toMatchObject({ outcome: 'won', round: 15 });
  });

  it('loses from the Plain, the Harbour or the Works when that person only says ready', () => {
    for (const seat of [SEAT.plain, SEAT.harbour, SEAT.works]) expect(alone(seat, 1, {}).sim.state.end?.outcome).toBe('lost');
  });

  it('is one game whatever the seed: nothing in the sim draws on it', () => {
    const end = (seed: number) => ({ ...botGame(s, seed).sim.state, rng: 0 });
    expect(end(2)).toEqual(end(1));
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
  const game = (route: Route) => {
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
    const without = game(both(railheadRoute, steelUp));
    const withIt = game(both(both(railheadRoute, steelUp), loop));
    expect([without.outcome, withIt.outcome]).toEqual(['lost', 'won']);
    expect(without.rows.missed - withIt.rows.missed).toBe(fx(4));
  });

  // A problem of design, set down so that a cure shows: see 'Open' in docs/BUILD_PLAN.md, job 8.
  const kit = (site: number, technique: number, service: number | null) => ({ seat: SEAT.works, act: { type: 'setKit' as const, order: ORDER.kitYear3 as OrderId, site: site as never, technique: technique as never, way: 'fitter' as const, custody: 'commonPlan' as const, service: service as never } });
  const put = (seat: SeatId, building: number, ground: number, group: number, shifts: number): Route[number] => (sim) => [{ seat, act: {
    type: 'placeBuilding', building: building as never, spot: validSpots(s, sim.state, seat, building as never, ground as never)[0]!, start: true, crews: [{ group: group as never, sex: 'men', shifts: fx(shifts) }],
  } }];
  const fitterRides: Route[number] = (sim) => [{ seat: SEAT.works, act: { type: 'setOrder', order: ORDER.instructor, terms: { ...sim.state.orders[ORDER.instructor]!.terms, byRound: [1, 1, 1, 0].map(fx) } as never } }];
  const workshop: Route = { 10: put(SEAT.harbour, BUILDING.schoolWorkshop, GROUND.harbour, G.settlement, 5), 11: (sim) => [...fitterRides(sim), kit(SITE.dockSchool, TECHNIQUE.workshop, SERVICE.worksSouth)] };
  const jig: Route = { 10: put(SEAT.works, BUILDING.jig, GROUND.works, G.worksCooks, 4), 11: () => [kit(SITE.kitShop, TECHNIQUE.jig, null)] };
  it.each([['railhead', railheadRoute], ['kitchen', kitchenRoute]] as const)('a workshop or a jig changes none of the four rows beside the %s', (_, route) => {
    const plain = game(route);
    for (const [more, technique] of [[workshop, TECHNIQUE.workshop], [jig, TECHNIQUE.jig]] as const) {
      const other = game(both(route, more));
      expect(other.kits).toContain(technique);
      expect(other.rows).toEqual(plain.rows);
    }
  });
});
