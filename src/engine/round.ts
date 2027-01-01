import { Mail, Postings } from './post';
import { type Game, openBlock, type World } from './world';
export function newGame(world: World, seed: number): Game {
  return { block: openBlock(world, seed), world, mail: new Mail(), postings: new Postings(), events: [], freed: false };
}
export function opening(_game: Game): void { throw new Error('not built yet'); }
export function advance(_game: Game, _tick: number): void { throw new Error('not built yet'); }
export function closing(_game: Game): void { throw new Error('not built yet'); }
