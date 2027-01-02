// What the repairs after the review (docs/research/30-engine-step-0-review.md) need beside its own examples: each rule once more, from another side.
import { describe, expect, it } from 'vitest';
import { type Act, playActs } from '../../src/engine/acts';
import { at, attempt, type Block, col, put } from '../../src/engine/block';
import { graph, timely, type Way } from '../../src/engine/carriage';
import { createCampaign } from '../../src/engine/index';
import { advance, closing, opening } from '../../src/engine/round';
import { restored, snapshot } from '../../src/engine/save';
import { reserve, shut } from '../../src/engine/trip';
import { begin, step } from '../../src/engine/turn';
import { buildWorld, MINUTES, STEEL, type WorldData } from '../../src/engine/world';
import { load, start, stretch, types, yard } from './trial';

const two = (more: Partial<WorldData> = {}): WorldData => ({
  key: 'two', seats: [{ name: 'West', regions: ['A'] }, { name: 'East', regions: ['B'] }],
  regions: [{ name: 'A', people: 1, stock: [[STEEL, 9e6]] }, { name: 'B', people: 1 }], stretches: [stretch('ab', 'A', 'B', 10, { sets: 3 })], ...more,
});
const send = (n: number, kg: number, to = 'B'): Act => ({ seat: 0, n, parts: [{ type: 'send', from: 'A', to, good: STEEL, kg }] });
const track = (g: ReturnType<typeof start>, field: string) => at(g.block, col('track', field), 0);

describe('a stopped set', () => {
  const LOST = 'days of its sets that are lost to this round', OWED = 'days of its sets that the next round still owes';
  const stopped = (loads: number[], until: number, again?: number) => {
    const g = start(two());
    opening(g);
    playActs(g, loads.map((kg, i) => send(i, kg)));
    advance(g, 540);
    const owed = track(g, OWED);
    shut(g, 0, until);
    if (again) shut(g, 0, again);
    return [track(g, LOST), track(g, OWED) - owed];
  };
  it('is counted once for two loads that share its train, and twice for two trains', () => {
    const one = stopped([1e6], 840);
    expect(one[1]).toBe(45); // 300 ticks
    expect(stopped([1e6, 1e6], 840)).toEqual(one);
    expect(stopped([2e6, 2e6], 840)[1]).toBe(90);
  });
  it('is not counted again when the same stop is told twice, and only the rest when it grows longer', () => {
    expect(stopped([1e6], 840, 840)).toEqual(stopped([1e6], 840));
    expect(stopped([1e6], 720, 840)).toEqual(stopped([1e6], 840));
  });
  it('loses days of this round when it stands and goes on within it', () => {
    const g = start(two());
    opening(g);
    expect(track(g, 'trips possible')).toBe(12); // 3 sets, 90 days, 21 days a trip
    expect(reserve(g, load(g, STEEL, 'A', 'B', 1e6, ['ab'], 50, 5))).toBeNull();
    advance(g, 60);
    shut(g, 0, 200);
    expect([track(g, LOST), track(g, OWED), track(g, 'trips possible')]).toEqual([21, 0, 11]); // 140 ticks
  });
});

describe('a save whose sum is right and whose picture is not', () => {
  const world = buildWorld(two());
  const saved = (harm: (cells: Block) => void): (() => unknown) => {
    const run = begin(world, 1, () => []);
    step(run, [send(1, 1e6)]);
    harm(run.picture);
    const bytes = snapshot(run);
    return () => restored(run, bytes);
  };
  const set = (table: string, field: string, row: number, value: number) => (b: Block) => put(b, col(table, field), row, value);
  it('loads when nothing was touched', () => expect(saved(() => {})).not.toThrow());
  it.each<[string, (b: Block) => void, RegExp]>([
    ['a cell below nought', (b) => { b.cells[col('stock', 'in the yard').low] = -1; }, /cannot hold/],
    ['a lower word over its base', (b) => { b.cells[col('stock', 'in the yard').low] = 1_000_000_001; }, /cannot hold/],
    ['a clock between two points', set('head', 'tick', 0, 7), /no bot point/],
    ['a row that is free and not known', set('load', 'state', 0, 0), /is free/],
    ['a load on a stretch that is not there', set('load', 'way, 3 stretches in a cell', 0, 9), /no such way/],
    ['a load that should have left', set('load', 'pin', 0, 0), /no such way/],
    ['a pass of a quarter to come', set('goal', 'quarters passed as bits', 2, 8), /not been judged/],
    ['a player of no kind', set('seat', 'who plays it', 1, 7), /can play/],
  ])('is refused: %s', (_name, harm, why) => expect(saved(harm)).toThrow(why));
});

it('each want is in time by its own date', () => {
  // One store, one train of room, two wants ten days off. The first is due on day 5 whatever is done, the second on day 12.
  const g = graph(3, [[0, 1, 10], [0, 2, 11]]), out: Way[] = [];
  timely(g, Float64Array.of(1, 0, 0), Float64Array.of(0, 1, 1), new Float64Array(4).fill(1), Int32Array.of(0, 1, 2), [0, 5, 12], out);
  expect(out.map((w) => w.to)).toEqual([2]);
});

it('an attempt that throws leaves the block as it was', () => {
  const g = start(two()), before = g.block.cells.slice(), c = col('stock', 'in the yard');
  expect(() => attempt(g.block, () => { put(g.block, c, 0, 5); throw new Error('half way'); })).toThrow('half way');
  expect(g.block.cells).toEqual(before);
  expect(g.block.undo).toBeNull();
});

it('two mills share the room that is left in one yard', () => {
  const mill = (name: string, kind: number) => ({ name, at: 'A', rank: 5, units: 10, kind, takes: [[MINUTES, 1]] as const, makes: [[STEEL, 1]] as const });
  const g = start(two({ regions: [{ name: 'A', people: 1, stock: [[STEEL, 2e12 - 6]], gives: [[MINUTES, 100]] }, { name: 'B', people: 1 }], works: [mill('one', 0), mill('two', 1)] }));
  opening(g);
  advance(g, 600);
  closing(g);
  const ran = [0, 1].map((row) => at(g.block, col('ran', 'line-days run'), row));
  expect([ran, yard(g, 'A', STEEL)]).toEqual([[3, 3], 2e12]);
  expect(at(g.block, col('ran', 'what refused the rest'), 0)).toBe(39); // after the 38 things: the yard is full
});

describe('acts', () => {
  it('the same act sent twice is done once, and a third that differs undoes none of the others', () => {
    const g = start(two());
    opening(g);
    playActs(g, [send(1, 1000), send(1, 1000), { seat: 1, n: 1, parts: [{ type: 'speed', speed: 3 }] }]);
    expect(types(g)).toEqual(['refused']);
    expect(at(g.block, col('head', 'speed'), 0)).toBe(3);
    playActs(g, [send(2, 1000), send(2, 2000), { seat: 1, n: 2, parts: [{ type: 'speed', speed: 5 }] }]);
    expect(types(g)).toEqual(['refused', 'refused', 'refused']);
    expect(at(g.block, col('head', 'speed'), 0)).toBe(5);
  });
  it('a promise is kept at the place it names, to the seat it was made to', () => {
    const g = start(two());
    opening(g);
    playActs(g, [{ seat: 0, n: 1, parts: [{ type: 'offer', to: 'East', from: 'A', at: 'A', good: STEEL, kg: 5 }] }]);
    expect(types(g)).toEqual(['refused']);
    playActs(g, [{ seat: 0, n: 2, parts: [{ type: 'offer', to: 'East', from: 'A', at: 'B', good: STEEL, kg: 5 }] }]);
    playActs(g, [{ seat: 1, n: 1, parts: [{ type: 'answer', pledge: 0, yes: true }] }]);
    playActs(g, [{ seat: 0, n: 3, parts: [{ type: 'send', from: 'A', to: 'B', good: STEEL, kg: 5, pledge: 0 }] }]);
    expect(types(g)).toEqual(['refused']);
    advance(g, 600);
    expect(at(g.block, col('pledge', "promised, reserved, sent, arrived, released, in the good's own unit", 3), 0)).toBe(5);
  });
});

it('a bot speaks for its own seat alone', () => {
  const data = two({ seats: [{ name: 'West', regions: ['A'] }, { name: 'East', regions: ['B'], control: 'bot' }] });
  const sim = createCampaign(data, 1, () => [{ seat: 0, n: 1, parts: [{ type: 'speed', speed: 9 }] }, { seat: 1, n: 1, parts: [{ type: 'speed', speed: 2 }] }]);
  sim.step([{ seat: 0, n: 1, parts: [{ type: 'ready', on: true }] }]);
  sim.step([]);
  expect(sim.acted.map((a) => a.seat)).toEqual([1]);
});
