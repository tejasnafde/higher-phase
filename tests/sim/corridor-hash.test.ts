// The abstract corridor stands still while building is added to the sim. These
// numbers were taken before any of it was written; they must never move.
import { expect, it } from 'vitest';
import { corridor } from '../../src/shared/scenarios/corridor';
import { createSim } from '../../src/sim/clock';
import { steps } from '../fixtures/corridor-worked-example';
import { botGame } from './helpers';

it('gives the corridor the hashes it had before anything could be built', () => {
  const games = [1, 2, 7].map((seed) => {
    let mixed = 0;
    const { sim } = botGame(corridor, seed, (s) => { mixed = (Math.imul(mixed, 31) + s.hash()) >>> 0; });
    return [sim.hash(), mixed];
  });
  const sim = createSim(corridor, 1);
  for (const step of steps) sim.step(step.commands);
  expect({ games, worked: sim.hash() }).toMatchInlineSnapshot(`
    {
      "games": [
        [
          2586390073,
          967589909,
        ],
        [
          1276577706,
          3894643928,
        ],
        [
          4136971487,
          2514156627,
        ],
      ],
      "worked": 2776091519,
    }
  `);
});
