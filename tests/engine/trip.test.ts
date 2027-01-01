import { describe, expect, it } from 'vitest';
import { COAL, COPPER, EVENING, GOODS, GRAIN, OIL, STATION, STEEL, type Take, type WorldData } from '../../src/engine/world';
import { advanceLoads, openTrips, reserve, serveQueue, shut } from '../../src/engine/trip';
import { charged, hear, lacks, line, load, offer, place, promised, reserved, start, stretch, tookLast, types, want, yard } from './trial';

const KG = 1_000_000;
/** A steel train from West to East that wants one MWh in the evening, and a clinic in West that wants the same. */
function light(mwh: number) {
  const game = start({
    key: 'light', seats: [],
    regions: [{ name: 'West', people: 10, gives: [[EVENING, mwh]], stock: [[STEEL, KG]], evening: [[[EVENING, 1]]] }, { name: 'East', people: 10 }],
    stretches: [stretch('line', 'West', 'East', 3, { trip: { group: 0, minutes: 0, noon: 0, evening: 1 } })],
  });
  openTrips(game);
  want(game, 'East', STEEL, KG, 1);
  offer(game, 'West', STEEL, KG);
  tookLast(game, 'West', EVENING, 1);
  const train = load(game, STEEL, 'West', 'East', KG, ['line'], 50, 5);
  const clinic = () => hear(game, [{ rank: 1, place: 0, units: 1, evening: 1, takes: [] }])[0];
  return { game, train, clinic };
}

describe('T1: one MWh, wanted by a steel train at tick 50 and by a clinic at the closing', () => {
  it('is kept for the clinic. The trip is not booked, and the want stands open', () => {
    const { game, train, clinic } = light(1);
    expect(reserve(game, train)).not.toBeNull();
    advanceLoads(game, 600);
    expect(types(game)).toEqual([]);
    expect(clinic()).toBe(1);
    expect(lacks(game, 'East', STEEL)).toBe(KG);
    expect([yard(game, 'West', STEEL), promised(game, 'West', STEEL)]).toEqual([KG, 0]);
  });
});

describe('T2: two MWh', () => {
  it('one is charged at tick 50, and the closing has one left and asks nothing for the train', () => {
    const { game, train, clinic } = light(2);
    expect(reserve(game, train)).toBeNull();
    advanceLoads(game, 49);
    expect([reserved(game, 'West', EVENING), charged(game, 'West', EVENING), types(game)]).toEqual([1, 0, []]);
    advanceLoads(game, 50);
    expect([reserved(game, 'West', EVENING), charged(game, 'West', EVENING), types(game)]).toEqual([0, 1, ['left']]);
    advanceLoads(game, 600);
    expect(types(game)).toEqual(['left', 'arrived']);
    expect(yard(game, 'East', STEEL)).toBe(KG);
    expect(charged(game, 'West', EVENING)).toBe(1);
    expect(clinic()).toBe(1);
  });
});

describe('T3: the way is shut', () => {
  it('before the pin: all is given back and there is no receipt', () => {
    const { game, train } = light(2);
    reserve(game, train);
    advanceLoads(game, 40);
    shut(game, line(game, 'line'), 6000);
    advanceLoads(game, 600);
    expect(types(game)).toEqual(['givenBack']);
    expect([reserved(game, 'West', EVENING), charged(game, 'West', EVENING)]).toEqual([0, 0]);
    expect([yard(game, 'West', STEEL), promised(game, 'West', STEEL), lacks(game, 'East', STEEL)]).toEqual([KG, 0, KG]);
  });
  it('after it: the load waits on its leg, and the MWh stays spent', () => {
    const { game, train } = light(2);
    reserve(game, train);
    advanceLoads(game, 60);
    shut(game, line(game, 'line'), 300);
    advanceLoads(game, 299);
    expect(types(game)).toEqual(['left', 'stopped']);
    expect([charged(game, 'West', EVENING), yard(game, 'West', STEEL), yard(game, 'East', STEEL)]).toEqual([1, 0, 0]);
    // Three days are 20 ticks, and ten of them had gone.
    advanceLoads(game, 309);
    expect(yard(game, 'East', STEEL)).toBe(0);
    advanceLoads(game, 310);
    expect(yard(game, 'East', STEEL)).toBe(KG);
  });
});

describe('T4: a fuel train for a dark station, whose own coal would give its traction', () => {
  const coalStation: Take[] = [[STATION, 1], [GOODS + COAL, 500]], oilStation = (kg: number): Take[] => [[STATION + 1, 1], [GOODS + OIL, kg]];
  const world = (sender: { coal: number; oil?: number }, restart = 0): WorldData => ({
    key: 'dark', seats: [],
    regions: [
      { name: 'Mine', people: 10, gives: [[STATION, 9], [STATION + 1, 9]], stock: [[COAL, sender.coal], [OIL, sender.oil ?? 0]], evening: [coalStation, oilStation(200)] },
      { name: 'Dark', people: 10, gives: [[STATION, 9]], restart, evening: [coalStation] },
    ],
    stretches: [stretch('line', 'Mine', 'Dark', 3, { home: 'Dark', trip: { group: 0, minutes: 0, noon: 0, evening: 2 } })],
  });
  const book = (data: WorldData) => {
    const game = start(data);
    openTrips(game);
    return { game, why: reserve(game, load(game, COAL, 'Mine', 'Dark', KG, ['line'], 50, 5)) };
  };
  it('cannot be booked on that coal', () => {
    const { game, why } = book(world({ coal: KG }));
    expect(why).not.toBeNull();
    expect(promised(game, 'Mine', COAL)).toBe(0);
  });
  it('runs on the restart fuel', () => {
    const { game, why } = book(world({ coal: KG }, 1000));
    expect(why).toBeNull();
    advanceLoads(game, 600);
    expect(yard(game, 'Dark', COAL)).toBe(KG);
  });
  it('or on the sender\'s oil', () => {
    const { game, why } = book(world({ coal: KG, oil: 400 }));
    expect(why).toBeNull();
    advanceLoads(game, 600);
    expect([yard(game, 'Dark', COAL), yard(game, 'Mine', OIL)]).toEqual([KG, 0]);
  });
});

describe('T15: the last slot is freed at tick 301', () => {
  it('goes to the want that has waited a round, not to the partner who asks at 302', () => {
    const game = start({
      key: 'slot', seats: [],
      regions: [{ name: 'North', people: 10, stock: [[COPPER, KG]] }, { name: 'Middle', people: 10, stock: [[STEEL, 2 * KG]] }, { name: 'South', people: 10 }, { name: 'Coast', people: 10 }],
      stretches: [stretch('upper', 'North', 'Middle', 3), stretch('bridge', 'Middle', 'South', 3, { paths: 1 }), stretch('shore', 'South', 'Coast', 3)],
    });
    openTrips(game);
    want(game, 'South', STEEL, KG, 1);
    offer(game, 'Middle', STEEL, 2 * KG);
    expect(reserve(game, load(game, COPPER, 'North', 'South', KG, ['upper', 'bridge'], 500, 5))).toBeNull();
    advanceLoads(game, 301);
    shut(game, line(game, 'upper'), 6000);
    serveQueue(game);
    expect(lacks(game, 'South', STEEL)).toBe(0);
    advanceLoads(game, 302);
    expect(reserve(game, load(game, STEEL, 'Middle', 'Coast', KG, ['bridge', 'shore'], 500, 5))).not.toBeNull();
    advanceLoads(game, 600);
    expect([yard(game, 'South', STEEL), yard(game, 'Coast', STEEL), yard(game, 'South', COPPER)]).toEqual([KG, 0, 0]);
  });
});

it('a shut stretch stops nobody who does not pass it', () => {
  const game = start({ key: 'two', seats: [], regions: [{ name: 'A', people: 1, stock: [[GRAIN, 9000]] }, { name: 'B', people: 1 }], stretches: [stretch('one', 'A', 'B', 3), stretch('two', 'A', 'B', 3)] });
  openTrips(game);
  expect(reserve(game, load(game, GRAIN, 'A', 'B', 4000, ['one'], 50, 1))).toBeNull();
  shut(game, line(game, 'two'), 6000);
  advanceLoads(game, 600);
  expect(yard(game, 'B', GRAIN)).toBe(4000);
  expect(place(game, 'B')).toBe(1);
});
