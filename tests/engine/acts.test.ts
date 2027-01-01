import { expect, it } from 'vitest';
import { type Act, playActs } from '../../src/engine/acts';
import { openTrips } from '../../src/engine/trip';
import { CEMENT, COAL, STEEL } from '../../src/engine/world';
import { lacks, start, stretch, want } from './trial';

/** Every order of a list. */
export const orders = <T>(list: T[]): T[][] => (list.length < 2 ? [list] : list.flatMap((x, i) => orders([...list.slice(0, i), ...list.slice(i + 1)]).map((rest) => [x, ...rest])));
const KG = 1_000_000;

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
