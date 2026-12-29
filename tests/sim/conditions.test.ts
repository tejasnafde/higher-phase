// What differs from game to game: it is forecast, it narrows, nothing that
// looks ahead knows more than the forecast, and it can be prepared for and
// put right afterwards.
import { describe, expect, it } from 'vitest';
import { likelihoodOf, rangeOf } from '../../src/shared/forecast';
import { fx } from '../../src/shared/fixed';
import type { Act } from '../../src/shared/commands';
import { validSpots } from '../../src/shared/ground';
import type { SimEvent } from '../../src/shared/events';
import type { ConditionState, WorldState } from '../../src/shared/state';
import type { Scenario } from '../../src/shared/scenario';
import { corridor } from '../../src/shared/scenarios/corridor';
import { PATH, PROCESS, SERVICE, STOCK, STRETCH } from '../../src/shared/scenarios/grain-line-ids';
import { botCommands } from '../../src/sim/bots';
import { createSim } from '../../src/sim/clock';
import { textOf } from '../../src/sim/codec';
import { outlook } from '../../src/sim/planner';
import { lateTrains } from '../../src/sim/trains';
import { BUILDING, GOOD, GROUND, Ground, GROUP, grainLine as s, LINE_WORK, SEAT, SITE } from './ground';
import { ready } from './helpers';

const defs = s.conditions!;
const which = (key: string) => defs.findIndex((d) => d.key === key);
const RAIN = which('harvestRain'), MONSOON = which('monsoon'), WATER = which('waterOnTheLine'), FOG = which('winterFog');

/** Plays a game with everybody ready at once and looks at each round as it opens. */
function rounds(seed: number, scenario: Scenario = s): { seen: WorldState[]; events: SimEvent[] } {
  const sim = createSim(scenario, seed);
  const seen = [structuredClone(sim.state)];
  const events: SimEvent[] = [];
  for (let i = 0; i < 200 && sim.state.clock.phase !== 'ended'; i += 1) {
    const { round } = sim.state.clock;
    events.push(...sim.step(ready(sim)));
    if (sim.state.clock.round > round) seen.push(structuredClone(sim.state));
  }
  return { seen, events };
}
/** A round on the ground in which a condition has come as one of its steps, or is still open with these likelihoods. */
function ground(round: number, ...rows: [number, number | number[]][]): Ground {
  const g = new Ground(s, round);
  g.w.conditions = rows.map(([condition, x]): ConditionState => ({ condition, round, weights: typeof x === 'number' ? defs[condition]!.steps.map((_, i) => fx(i === x ? 1 : 0)) : x.map(fx), narrowed: true, step: typeof x === 'number' ? x : null }));
  return g;
}

describe('a forecast', () => {
  const games = [1, 2, 3, 4, 5, 6].map((seed) => rounds(seed));

  it('is published a round ahead or more for everything that comes, and what comes was never ruled out', () => {
    for (const { seen, events } of games) {
      const came = events.filter((e) => e.type === 'conditionCame');
      expect(came.length).toBeGreaterThan(8);
      for (const e of came) {
        const before = seen[e.round - 1]!.conditions!.find((x) => x.condition === e.condition && x.round === e.round)!;
        expect(before).toMatchObject({ narrowed: true, step: null });
        expect(before.weights[e.step]).toBeGreaterThan(0);
        expect(before.weights.filter((w) => w > 0)).toHaveLength(2);
      }
    }
  });
  it('gives every likelihood in thousandths that add up to one, and widens to all steps two rounds ahead', () => {
    for (const { seen } of games) for (const w of seen) for (const x of w.conditions!) {
      expect(x.weights.reduce((n, y) => n + y, 0)).toBe(1000);
      if (x.round === w.clock.round + 2) expect(x.weights).toEqual(defs[x.condition]!.steps.map((y) => y.weight));
    }
  });
  it('differs from seed to seed, and is the same for the same seed', () => {
    const story = (g: { events: SimEvent[] }) => textOf(g.events.filter((e) => e.type === 'conditionCame'));
    expect(new Set(games.map(story)).size).toBe(games.length);
    expect(story(rounds(3))).toBe(story(games[2]!));
  });
  it('comes about as often as its weights say', () => {
    const quick = Array.from({ length: 60 }, (_, i) => rounds(i + 100, { ...s, rules: { ...s.rules, previewRounds: 1 } }).events).flat().filter((e) => e.type === 'conditionCame');
    defs.forEach((d, condition) => d.steps.forEach((x, step) => {
      const all = quick.filter((e) => e.condition === condition);
      expect(Math.abs(all.filter((e) => e.step === step).length / all.length - x.weight / 1000)).toBeLessThan(0.1);
    }));
  }, 60000);
  it('is put in plain words', () => {
    expect([0, 100, 400, 700, 1000].map(likelihoodOf)).toEqual(['ruledOut', 'unlikely', 'possible', 'likely', 'certain']);
    expect(rangeOf({ weights: [0, 300, 700].map((x) => x as never), step: null })).toEqual({ mildest: 1, worst: 2 });
    expect(rangeOf({ weights: [0, 300, 700].map((x) => x as never), step: 2 })).toEqual({ mildest: 2, worst: 2 });
  });
  it('is the same after a restore at any stage', () => {
    let a = createSim(s, 9);
    const b = createSim(s, 9);
    for (let i = 0; i < 40; i += 1) {
      a.step(ready(a));
      b.step(ready(b));
      const fresh = createSim(s, 1);
      fresh.restore(a.snapshot());
      a = fresh;
      expect(a.hash()).toBe(b.hash());
    }
  });
});

describe('what looks ahead', () => {
  it('knows the forecast and not the draw: the generator changes nothing in a card or in a bot', () => {
    const sim = createSim(s, 4);
    for (let i = 0; i < 6; i += 1) sim.step(ready(sim));
    const other = { ...structuredClone(sim.state), rng: 12345 };
    expect(textOf(outlook(other, s, () => {}))).toBe(textOf(outlook(sim.state, s, () => {})));
    for (const x of s.seats) expect(textOf(botCommands(other, s, x.id))).toBe(textOf(botCommands(sim.state, s, x.id)));
  });
  it('says on a card which forecasts it rests on', () => {
    const { shortages, clock } = createSim(s, 1).state;
    const later = shortages.filter((k) => k.round > clock.round);
    expect(later.length).toBeGreaterThan(0);
    for (const k of later) expect(k.restsOn!.every((x) => x.round > clock.round && x.round <= k.round)).toBe(true);
    expect(later.some((k) => k.restsOn!.length > 0)).toBe(true);
  });
  it('is not touched where a scenario has no conditions', () => {
    const { state } = createSim(corridor, 1);
    expect('conditions' in state).toBe(false);
    expect(state.shortages.every((k) => !('restsOn' in k))).toBe(true);
  });
});

describe('rain at the harvest', () => {
  const sent = (g: Ground) => { g.round(); return g.w.receipts.filter((r) => r.good === GOOD.grain).reduce((n, r) => n + r.sent, 0); };
  const stock = (g: Ground) => g.w.actual.stock.flat().reduce((n, q) => n + (q.good === GOOD.grain ? q.amount : 0), 0);
  const roof = (g: Ground) => {
    g.works.buildings.push({ id: 50 as never, type: BUILDING.coveredStore, spot: validSpots(s, g.w, SEAT.plain, BUILDING.coveredStore, GROUND.plain)[0]!, site: SITE.mandi, use: 0, builtRound: 0, idle: null });
    return g;
  };
  it('halves what is carried by hand and spoils what stands in the open', () => {
    const [dry, wet] = [ground(4, [RAIN, 0]), ground(4, [RAIN, 2])];
    // Nothing goes on to other cities, so that all the grain is still to be counted.
    for (const g of [dry, wet]) g.w.planned.spare = { cities: fx(0), store: fx(0) };
    const [a, b] = [sent(dry), sent(wet)];
    expect([a, b]).toEqual([fx(2), fx(1)]);
    expect(stock(dry) - stock(wet)).toBe(fx(0.75));
  });
  it('does nothing to grain under a roof', () => {
    const [dry, wet] = [roof(ground(4, [RAIN, 0])), roof(ground(4, [RAIN, 2]))];
    expect(sent(wet)).toBe(sent(dry));
    expect(stock(wet)).toBe(stock(dry));
  });
});

it('a weak monsoon costs paddy more water than maize, and a good one costs less', () => {
  const fall = (step: number, crop: number) => {
    const g = ground(5, [MONSOON, step]);
    for (const process of [PROCESS.paddy, PROCESS.otherCrop]) expect(g.act(SEAT.plain, { type: 'setRuns', site: SITE.fields, process, byRound: [0, process === crop ? 1 : 0, 0, 0].map(fx) } as never)).toBeNull();
    g.round();
    return g.w.stocks[STOCK.groundwater]!.level;
  };
  const [good = 0, plain = 0, weak = 0] = [0, 1, 2].map((x) => fall(x, PROCESS.paddy));
  expect(good).toBeLessThan(plain);
  expect(weak).toBeGreaterThan(plain);
  expect(fall(2, PROCESS.otherCrop)).toBeLessThan(good);
});

describe('water and fog on the line', () => {
  const slots = (g: Ground) => g.w.paths[PATH.singleLine]!.freightSlots;
  it('a bank washed out takes two slots until gangs repair it, and then the line is whole', () => {
    const live = [1, 2, 3, 4, 5, 6].map((seed) => rounds(seed)).find((x) => x.events.some((e) => e.type === 'stretchDamaged'))!;
    // Nobody repairs it there, so it stays.
    expect(live.seen.at(-1)!.works!.stretches[STRETCH.ambalaSaharanpur]!.damage).toBe(fx(2));
    expect(live.seen.at(-1)!.paths[PATH.singleLine]!.freightSlots).toBe(fx(1));
    const g = ground(5, [WATER, 0]);
    const work: Act = { type: 'placeLineWork', work: LINE_WORK.repair, place: { kind: 'stretch', stretch: STRETCH.ambalaSaharanpur }, start: true, crews: [{ group: GROUP.trainCrews, sex: 'men', shifts: fx(8) }] };
    expect(g.act(SEAT.junction, work)).not.toBeNull();
    g.works.stretches[STRETCH.ambalaSaharanpur]!.damage = fx(2);
    g.w.commonRules.startsSuspended = true;
    expect(g.act(SEAT.plain, work)).not.toBeNull();
    expect(g.act(SEAT.junction, work)).toBeNull();
    const events = g.round();
    expect(events).toContainEqual({ type: 'stretchRepaired', stretch: STRETCH.ambalaSaharanpur });
    expect(slots(g)).toBe(fx(3));
  });
  it('a stretch that is shut until the afternoon makes the grain late, and the older line does not', () => {
    for (const [condition, step, round] of [[WATER, 1, 5], [FOG, 2, 7]] as const) {
      const g = ground(round, [condition, step]);
      expect(lateTrains(g.c)).toContain(SERVICE.grainTrain);
      expect(g.act(SEAT.junction, { type: 'setRoute', service: SERVICE.grainTrain, route: [PATH.oldLine, PATH.trunkSouth] })).toBeNull();
      expect(lateTrains(g.c)).not.toContain(SERVICE.grainTrain);
    }
  });
  it('holds no train for what is only a forecast', () => expect(lateTrains(ground(7, [FOG, [0, 0.4, 0.6]]).c)).toEqual([]));
});

it('every condition has two preparations at least, one repair, and a source that says what is invented', () => {
  for (const d of defs) {
    expect(d.prepare.length).toBeGreaterThanOrEqual(2);
    expect(d.repair).not.toBe('');
    expect(d.source).toMatch(/^Invented/);
    expect(d.steps.reduce((n, x) => n + x.weight, 0)).toBe(1000);
    expect(d.firstRound).toBeGreaterThan(0);
  }
});
