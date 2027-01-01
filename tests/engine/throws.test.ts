import { expect, it } from 'vitest';
import { chance, FOR_CLAIMS, FOR_PLACES, turnOf } from '../../src/engine/throws';
import { orders } from './orders';

it('the same key gives the same throw, and another seed, matter, name or round another', () => {
  const one = chance(1, FOR_PLACES, 'Malwa', 7);
  expect(chance(1, FOR_PLACES, 'Malwa', 7)).toBe(one);
  // Written down, so that a change of the mixer is seen: it would change every saved game.
  expect([one, chance(2, FOR_PLACES, 'Malwa', 7), chance(1, FOR_CLAIMS, 'Malwa', 7), chance(1, FOR_PLACES, 'Doaba', 7), chance(1, FOR_PLACES, 'Malwa', 8)]).toMatchInlineSnapshot(`
    [
      400574,
      274894,
      992844,
      860574,
      475168,
    ]
  `);
});
it('is spread evenly', () => {
  let low = 0;
  for (let round = 0; round < 20_000; round++) if (chance(5, FOR_PLACES, 'Malwa', round) < 100_000) low++;
  expect(Math.abs(low - 2000)).toBeLessThan(200);
});
it('the order of names does not hang on their rows, and goes round with the rounds', () => {
  const names = ['Ana', 'Bo', 'Chen', 'Dede'];
  const first = (list: string[], round: number) => { const turn = turnOf(list, 3, FOR_CLAIMS, round); return list.slice().sort((a, b) => turn[list.indexOf(a)]! - turn[list.indexOf(b)]!).join(); };
  for (let round = 0; round < 20; round++) expect(new Set(orders(names).map((list) => first(list, round))).size).toBe(1);
  expect(new Set(Array.from({ length: 200 }, (_, round) => first(names, round))).size).toBe(24);
  expect(() => turnOf(['Ana', 'Ana'], 1, 1, 1)).toThrow(/Ana/);
});
