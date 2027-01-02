import { describe, expect, it } from 'vitest';
import { at, col, cols, copyOf, SPANS } from '../../src/engine/block';
import { fullHash } from '../../src/engine/hash';
import { SIZE, TABLES } from '../../src/engine/layout';
import { advance, closing, evidenceOf, newGame, opening } from '../../src/engine/round';
import { reserve } from '../../src/engine/trip';
import { buildWorld, CEMENT, COAL, type Game, GOODS, GRAIN, MEDICINE, STEEL, WATER, type WorldData } from '../../src/engine/world';
import { load, place, start, stretch, types, yard } from './trial';
import { valley } from './valley';

/** The same game from a save: the block alone, and the fixed data built anew. */
const saved = (game: Game, data: WorldData): Game => ({ ...newGame(buildWorld(data), 1), block: copyOf(game.block) });

describe('T7: ten in the yard, and a flood takes three', () => {
  it('the books read seven, once, with and without a save between closing and opening', () => {
    const data: WorldData = { key: 't7', seats: [], stretches: [], regions: [{ name: 'Delta', people: 1, stock: [[CEMENT, 10]] }], blows: [{ round: 1, at: 'Delta', good: CEMENT, kg: 3 }] };
    const game = start(data);
    opening(game); advance(game, 600); closing(game);
    expect(yard(game, 'Delta', CEMENT)).toBe(10);
    for (const g of [saved(game, data), game]) {
      opening(g);
      expect(at(g.block, col('books', 'stock of 16 goods', CEMENT), 0)).toBe(7);
      expect(yard(g, 'Delta', CEMENT)).toBe(7);
      advance(g, 600); closing(g); opening(g);
      expect(at(g.block, col('books', 'stock of 16 goods', CEMENT), 0)).toBe(7);
    }
  });
});

describe('T8: two equal loads for two pledges, one by North and one by South, and North washes out', () => {
  it('the load on North waits, on both paths, and the same with the two ways exchanged', () => {
    const data: WorldData = {
      key: 't8', seats: [], regions: [{ name: 'Mill', people: 1, stock: [[CEMENT, 2_000_000]] }, ...['Fork', 'North', 'South', 'City'].map((name) => ({ name, people: 1 }))],
      stretches: [stretch('trunk', 'Mill', 'Fork', 20), stretch('north', 'Fork', 'North', 5), stretch('north end', 'North', 'City', 5), stretch('south', 'Fork', 'South', 5), stretch('south end', 'South', 'City', 5)],
      blows: [{ round: 1, stretch: 'north', rounds: 2 }],
    };
    const ways = [['trunk', 'north', 'north end'], ['trunk', 'south', 'south end']];
    for (const [first, second] of [[0, 1], [1, 0]] as const) {
      const game = start(data);
      opening(game);
      expect(reserve(game, load(game, CEMENT, 'Mill', 'City', 1_000_000, ways[first]!, 550, 3, { pledge: 1 }))).toBeNull();
      expect(reserve(game, load(game, CEMENT, 'Mill', 'City', 1_000_000, ways[second]!, 550, 3, { pledge: 2 }))).toBeNull();
      advance(game, 600); closing(game);
      for (const g of [saved(game, data), game]) {
        g.events.length = 0;
        opening(g); advance(g, 600);
        const on = g.events.filter((e) => e.type === 'stopped' || e.type === 'arrived').map((e) => [e.type, 'pledge' in e ? e.pledge : 0]);
        expect(on).toEqual([['stopped', first === 0 ? 1 : 2], ['arrived', first === 0 ? 2 : 1]]);
        expect(yard(g, 'City', CEMENT)).toBe(1_000_000);
      }
      expect(place(game, 'City')).toBe(4);
      expect(types(game)).toContain('stopped');
    }
  });
});

const wholeRound = (game: Game) => { opening(game); advance(game, 600); closing(game); };

describe('bread is eaten by the month', () => {
  // Ninety rations for three months of thirty people. The farm is a day or eighty-nine away.
  const fed = (days: number, stock = 0) => {
    const game = start({
      key: 'bread', ration: 1, seats: [], regions: [{ name: 'Farm', people: 0, stock: [[GRAIN, 90]] }, { name: 'Town', people: 30, stock: [[GRAIN, stock]] }],
      stretches: [stretch('road', 'Farm', 'Town', days, { sets: 1000 })],
    });
    opening(game); advance(game, 600);
    closing(game);
    return [1, 2, 3].map((_, m) => at(game.block, cols('proof', 'persons unserved of six needs, food by month')[m]!, 8));
  };
  it('P4: on day 1 everybody is fed in each month; on day 89 the first two were missed and stay missed', () => {
    expect(fed(1)).toEqual([0, 0, 0]);
    expect(fed(89)).toEqual([30, 30, 0]);
  });
  it('a load comes by the end of the month that needs it', () => {
    expect(fed(20)).toEqual([0, 0, 0]);
    expect(fed(40)).toEqual([30, 0, 0]);
    expect(fed(40, 30)).toEqual([0, 0, 0]);
  });
  it('the reserve feeds people when the yard is empty, and nothing else may touch it', () => {
    const game = start({ key: 'reserve', ration: 1, seats: [], regions: [{ name: 'Town', people: 30, stock: [[GRAIN, 90]], reserve: [[GRAIN, 80]] }], stretches: [], works: [{ name: 'brewery', at: 'Town', kind: 0, rank: 5, units: 90, takes: [[GOODS + GRAIN, 1]] }] });
    wholeRound(game);
    expect([yard(game, 'Town', GRAIN), at(game.block, col('stock', 'reserve, for rank 1 alone'), GRAIN), at(game.block, col('ran', 'line-days run'), 0)]).toEqual([0, 0, 0]);
  });
});

it('a claim held back by water that is spoken for further down the river says water, not current', () => {
  const field = (at: string, kind: number) => ({ name: `${at} field`, at, kind, rank: 4, units: 9, takes: [[WATER, 1]] as const });
  const game = start({ key: 'river', seats: [], stretches: [], river: [['Upper', 'Lower']], regions: [{ name: 'Upper', people: 1, gives: [[WATER, 99]] }, { name: 'Lower', people: 1, gives: [[WATER, 10]] }], works: [field('Upper', 0), field('Lower', 0)] });
  wholeRound(game);
  const ran = [0, SIZE.W].map((row) => at(game.block, col('ran', 'line-days run'), row)), why = [0, SIZE.W].map((row) => at(game.block, col('ran', 'what refused the rest'), row));
  expect(ran[0]! + ran[1]!).toBe(10);
  expect(why).toEqual([WATER + 1, WATER + 1]);
});

describe('the valley, 160 rounds', () => {
  const years = (game: Game, rounds = 160) => { for (let i = 0; i < rounds; i++) wholeRound(game); return game; };
  const first = years(start(valley()));
  it('balances every good in every round, and everything of step 0 happened in it', () => {
    // `closing` stops the run when a kilogram is missing, so to have come here is the proof.
    expect(at(first.block, col('head', 'round'), 0)).toBe(160);
    const seen = new Set(types(first));
    for (const type of ['left', 'arrived', 'stopped', 'goesOn', 'lost']) expect(seen, type).toContain(type);
    for (const good of [GRAIN, COAL, STEEL, MEDICINE]) expect(first.events.some((e) => e.type === 'arrived' && e.good === good), String(good)).toBe(true);
  });
  it('gives the same hash again, and another under another seed of blows', () => {
    expect(fullHash(years(start(valley())).block)).toBe(fullHash(first.block));
    expect(fullHash(years(start(valley({ seed: 2 }))).block)).not.toBe(fullHash(first.block));
  });
  it('the same things happen to the same names when regions, stretches and works stand in other rows', () => {
    const story = (game: Game) => game.events.map((e) => JSON.stringify(e)).sort();
    const stocks = (game: Game) => game.world.regions.map((r) => [r.name, ...Array.from({ length: 16 }, (_, good) => yard(game, r.name, good))]).sort();
    for (const shuffle of [1, 2, 3]) {
      const other = years(start(valley({ shuffle })));
      expect(other.world.regions.map((r) => r.name)).not.toEqual(first.world.regions.map((r) => r.name));
      expect(stocks(other)).toEqual(stocks(first));
      expect(story(other)).toEqual(story(first));
    }
  });
  it('reaches the same state in steps of one tick, of seven, and in one', () => {
    const steps = (n: number) => { const game = start(valley()); for (let r = 0; r < 6; r++) { opening(game); for (let t = n; t < 600; t += n) advance(game, t); advance(game, 600); closing(game); } return fullHash(game.block); };
    expect(new Set([1, 7, 600].map(steps)).size).toBe(1);
  });
  it('nothing outside the tables of Goals changes the verdict, but the marks that were chosen for the game', () => {
    const before = evidenceOf(first.block, 5, 159), block = copyOf(first.block), own = new Set(TABLES.filter((t) => t[1] === 'Z').map((t) => t[0]));
    // The marks stand in `rule` and nowhere else (docs/GAME-SETTINGS.md): a copy among the evidence could differ from them.
    own.add('rule');
    for (const s of SPANS) if (!own.has(s.table)) block.cells.fill(7, s.from, s.from + s.cells);
    expect(evidenceOf(block, 5, 159)).toEqual(before);
  });
  it('the trips charged are the trips reserved, and nothing waits at a closing', () => {
    const game = start(valley());
    for (let r = 0; r < 20; r++) {
      opening(game); advance(game, 600);
      for (let e = 0; e < game.world.stretches.length; e++) expect(at(game.block, col('track', 'trips left'), e)).toBe(at(game.block, col('track', 'trips reserved'), e));
      for (const c of cols('committed', "reserved for this round's trips: minutes of 8 groups, water, noon, evening, 3 kinds of station, 8 rooms on wires")) for (let i = 0; i < 5; i++) expect(at(game.block, c, i)).toBe(0);
      for (let row = 0; row < 80; row++) expect(at(game.block, col('stock', 'promised to a load, pledge or site'), row)).toBe(0);
      closing(game);
    }
  });
});
