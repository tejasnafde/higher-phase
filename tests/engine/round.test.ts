import { describe, expect, it } from 'vitest';
import { at, col, copyOf } from '../../src/engine/block';
import { advance, closing, newGame, opening } from '../../src/engine/round';
import { reserve } from '../../src/engine/trip';
import { buildWorld, CEMENT, type Game, type WorldData } from '../../src/engine/world';
import { load, place, start, stretch, types, yard } from './trial';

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
