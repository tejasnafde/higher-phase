// The campaign engine, as src/net, a worker or a test holds it. Today's grain line stays in src/sim; both answer the same contract.
import type { SimOf } from '../shared/sim';
import type { Act } from './acts';
import { at, type Block, col, cols } from './block';
import { SIZE } from './layout';
import { restored, snapshot } from './save';
import { begin, step, type Think } from './turn';
import { buildWorld, CONTROLS, type EngineEvent, type WorldData } from './world';

export type { Act, Part } from './acts';
export type { Think } from './turn';
export { ENGINE_VERSION, type EngineEvent, type WorldData } from './world';

/** A thin reader over the block. It copies nothing and writes nothing. */
export interface CampaignState {
  readonly seats: readonly { readonly name: string; readonly control: (typeof CONTROLS)[number] }[];
  /** Rounds since the opening, from 0, and ticks of play in this one. */
  readonly round: number;
  readonly tick: number;
  /** What the next turn is. A closing turn carries no acts, so the host holds them for one turn. */
  readonly next: 'close' | 'open' | 'play';
  /** In the yard of a region, by its name: the truth, which a screen shows only where somebody has counted. */
  stock(region: string, good: number): number;
  /** What its books say. */
  books(region: string, good: number): number;
}
export type Campaign = SimOf<CampaignState, Act, EngineEvent, Act>;

const ROUND = col('head', 'round'), TICK = col('head', 'tick'), NEXT = col('head', 'next turn (close, open, play)'), PLAYS = col('seat', 'who plays it');
const YARD = col('stock', 'in the yard'), BOOKS = cols('books', 'stock of 16 goods');
const TURNS = ['close', 'open', 'play'] as const;

/** Opens a world. `think` is what the seats' bots do; left out, they do nothing. */
export function createCampaign(data: WorldData, seed: number, think: Think = () => []): Campaign {
  const world = buildWorld(data);
  let run = begin(world, seed, think);
  const block = (): Block => run.game.block;
  const region = (name: string): number => { const r = world.regions.findIndex((x) => x.name === name); if (r < 0) throw new RangeError(`there is no region ${name}`); return r; };
  const state: CampaignState = {
    seats: world.seats.map(({ name }, s) => ({ name, get control() { return CONTROLS[at(block(), PLAYS, s)]!; } })),
    get round() { return at(block(), ROUND, 0); },
    get tick() { return at(block(), TICK, 0); },
    get next() { return TURNS[at(block(), NEXT, 0)]!; },
    stock: (name, good) => at(block(), YARD, region(name) * SIZE.G + good),
    books: (name, good) => at(block(), BOOKS[good]!, region(name)),
  };
  return {
    state,
    step: (acts, bots) => step(run, acts, bots),
    get acted() { return run.acted; },
    snapshot: () => snapshot(run),
    restore: (bytes) => { run = restored(run, bytes); },
    hash: () => run.hasher.hash(block()),
  };
}
