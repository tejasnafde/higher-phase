import { describe, expect, it } from 'vitest';
import { type Act, ordered, playActs } from '../../src/engine/acts';
import { at, col, copyOf } from '../../src/engine/block';
import { advanceLoads, openTrips } from '../../src/engine/trip';
import { CEMENT, COAL, type Game, STEEL, type WorldData } from '../../src/engine/world';
import { orders } from './orders';
import { lacks, offer, start, stretch, types, want } from './trial';

/** A load that fills a train. */
const KG = 2_000_000;

it('T9: A wants X, B sends first and wants Y, C wants both. A gets X, C is refused whole, B gets Y, whatever the order and the lobby', () => {
  for (const lobby of orders(['Ana', 'Bo', 'Chen'])) for (const sent of orders(['Ana', 'Bo', 'Chen'])) {
    const own: Record<string, string> = { Ana: 'Ana town', Bo: 'Bo town', Chen: 'Chen town' };
    // Coal stands for rank 1, cement for rank 3, steel for rank 5. X and Y have one set each, which makes one trip.
    const ranks = new Array<number>(16).fill(5);
    ranks[COAL] = 1; ranks[CEMENT] = 3;
    const game = start({
      key: 't9', ranks, seats: lobby.map((name) => ({ name, regions: [own[name]!] })),
      regions: [...Object.values(own), 'X west', 'X east', 'Y west', 'Y east'].map((name) => ({ name, people: 10, stock: name.endsWith('town') ? [[COAL, KG], [CEMENT, 2 * KG], [STEEL, KG]] as const : [] })),
      stretches: [
        ...['Ana town', 'Chen town'].map((t) => stretch(`${t} to X`, t, 'X west', 2)), ...['Bo town', 'Chen town'].map((t) => stretch(`${t} to Y`, t, 'Y west', 2)),
        stretch('X', 'X west', 'X east', 2, { paths: 1, sets: 1 }), stretch('Y', 'Y west', 'Y east', 2, { paths: 1, sets: 1 }),
      ],
    });
    openTrips(game);
    for (const [to, good] of [['X east', COAL], ['X east', CEMENT], ['Y east', STEEL], ['Y east', CEMENT]] as const) want(game, to, good, KG, 1);
    const acts: Record<string, Act['parts']> = {
      Ana: [{ type: 'send', good: COAL, from: 'Ana town', to: 'X east', kg: KG }],
      Bo: [{ type: 'send', good: STEEL, from: 'Bo town', to: 'Y east', kg: KG }],
      Chen: [{ type: 'send', good: CEMENT, from: 'Chen town', to: 'X east', kg: KG }, { type: 'send', good: CEMENT, from: 'Chen town', to: 'Y east', kg: KG }],
    };
    playActs(game, sent.map((name) => ({ seat: lobby.indexOf(name), n: 1, parts: acts[name]! })));
    expect(game.events.map((e) => (e.type === 'refused' ? e.seat : e.type))).toEqual(['Chen']);
    expect([lacks(game, 'X east', COAL), lacks(game, 'X east', CEMENT), lacks(game, 'Y east', STEEL), lacks(game, 'Y east', CEMENT)]).toEqual([0, KG, 0, KG]);
  }
});

describe('the acts of a turn', () => {
  /** Two seats with a region each, and one stretch to a third place with one train. */
  const pair = (lobby: string[], more: Partial<WorldData> = {}) => {
    const game = start({
      key: 'pair', seats: lobby.map((name) => ({ name, regions: [`${name} town`] })),
      regions: [...['Ana town', 'Bo town'].map((name) => ({ name, people: 10, stock: [[STEEL, 9 * KG], [COAL, 9 * KG]] as const })), { name: 'Hub', people: 10 }, { name: 'End', people: 10 }],
      stretches: [stretch('a', 'Ana town', 'Hub', 2), stretch('b', 'Bo town', 'Hub', 2), stretch('end', 'Hub', 'End', 2, { paths: 1 })], ...more,
    });
    openTrips(game);
    return game;
  };
  const send = (from: string, good = STEEL, kg = KG): Act['parts'][number] => ({ type: 'send', good, from, to: 'End', kg });
  const refused = (game: Game) => game.events.flatMap((e) => (e.type === 'refused' ? [e.seat] : []));

  it('equal claims go by a throw on the seat\'s name, the same in every lobby, and not always the same name', () => {
    const losers = new Set<string>();
    for (let n = 1; n <= 20; n++) {
      const lost = [['Ana', 'Bo'], ['Bo', 'Ana']].flatMap((lobby) => orders(lobby).map((sent) => {
        const game = pair(lobby);
        playActs(game, sent.map((name) => ({ seat: lobby.indexOf(name), n, parts: [send(`${name} town`)] })));
        return refused(game).join();
      }));
      expect(new Set(lost).size).toBe(1);
      losers.add(lost[0]!);
    }
    expect([...losers].sort()).toEqual(['Ana', 'Bo']);
  });
  it('need per head goes before the throw', () => {
    const game = pair(['Ana', 'Bo'], { stretches: [stretch('a', 'Ana town', 'Hub', 2), stretch('b', 'Bo town', 'Hub', 2)] });
    want(game, 'Hub', STEEL, 1000, 1); want(game, 'End', STEEL, 5000, 1);
    const order = ordered(game, [{ seat: 0, n: 1, parts: [{ ...send('Ana town'), to: 'Hub' } as Act['parts'][number]] }, { seat: 1, n: 1, parts: [send('Bo town')] }]);
    expect(order.map((a) => a.seat)).toEqual([1, 0]);
  });
  it('a joint act has the rank of its least urgent part', () => {
    const game = pair(['Ana', 'Bo'], { ranks: new Array<number>(16).fill(5).map((r, good) => (good === COAL ? 1 : good === CEMENT ? 3 : r)) });
    const order = ordered(game, [{ seat: 0, n: 1, parts: [send('Ana town', COAL), send('Ana town', STEEL)] }, { seat: 1, n: 1, parts: [send('Bo town', CEMENT)] }]);
    expect(order.map((a) => a.seat)).toEqual([1, 0]);
  });
  it('a more urgent load pushes out one that has not left, which goes back to its old place in the queue', () => {
    const ranks = new Array<number>(16).fill(5);
    ranks[COAL] = 1;
    const game = pair(['Ana', 'Bo'], { ranks });
    want(game, 'End', STEEL, KG, 3);
    offer(game, 'Ana town', STEEL, KG);
    playActs(game, [{ seat: 0, n: 1, parts: [send('Ana town')] }]);
    expect(lacks(game, 'End', STEEL)).toBe(0);
    // A full train: any room it left would go to the queue at once.
    playActs(game, [{ seat: 1, n: 1, parts: [send('Bo town', COAL, 2_080_000)] }]);
    expect(types(game)).toEqual(['givenBack']);
    expect([lacks(game, 'End', STEEL), at(game.block, col('want', 'since round'), 3 * 16 + STEEL)]).toEqual([KG, 3]);
    // One that has left is never changed.
    const gone = pair(['Ana', 'Bo'], { ranks });
    playActs(gone, [{ seat: 0, n: 1, parts: [send('Ana town')] }]);
    advanceLoads(gone, 599);
    gone.events.length = 0;
    playActs(gone, [{ seat: 1, n: 1, parts: [send('Bo town', COAL)] }]);
    expect(refused(gone)).toEqual(['Bo']);
  });
  it('a refused act leaves every cell as it was, whatever it had pushed out', () => {
    const ranks = new Array<number>(16).fill(5);
    ranks[COAL] = 1;
    const game = pair(['Ana', 'Bo'], { ranks });
    playActs(game, [{ seat: 0, n: 1, parts: [send('Ana town')] }]);
    const before = copyOf(game.block).cells;
    playActs(game, [{ seat: 1, n: 1, parts: [send('Bo town', COAL), send('Ana town', COAL)] }]);
    expect(game.events.at(-1)).toEqual({ type: 'refused', seat: 'Bo', n: 1, reason: 'this region is not yours' });
    expect(game.block.cells.every((x, i) => x === before[i])).toBe(true);
    expect(types(game)).toEqual(['refused']);
  });
  it('refuses what is sent twice, sent by nobody, or makes no sense', () => {
    const game = pair(['Ana', 'Bo']);
    const ready: Act = { seat: 0, n: 1, parts: [{ type: 'ready', on: true }] };
    playActs(game, [ready, ready, { seat: 7, n: 1, parts: ready.parts }, { seat: 1, n: 1, parts: [] }, { seat: 1, n: 2, parts: [send('Bo town', STEEL, -5)] }, { seat: 1, n: 3, parts: [send('Bo town', 99)] }, { seat: 1, n: 4, parts: [send('Nowhere')] }, { seat: 1, n: 5, parts: [{ type: 'speed', speed: 1.5 }] }]);
    expect(types(game)).toEqual(new Array(7).fill('refused'));
  });
});
