// The campaign engine, as src/net, a worker or a test holds it.
import type { SimOf } from '../shared/sim';
import type { Act } from './acts';
import type { Block } from './block';
import type { EngineEvent, WorldData } from './world';

/** What a seat's bot would do, seen from a copy of the block. Pure: the same copy gives the same acts. */
export type Think = (picture: Block, seat: number) => Act[];
/** A thin reader over the block. */
export interface CampaignState {
  readonly seats: readonly { readonly name: string; readonly control: 'player' | 'bot' | 'botHolding' }[];
  readonly round: number;
  readonly tick: number;
  /** What the next turn is. A closing turn carries no acts, so the host holds them for one turn. */
  readonly next: 'open' | 'play' | 'close';
  stock(region: string, good: number): number;
  books(region: string, good: number): number;
}
export type Campaign = SimOf<CampaignState, Act, EngineEvent, Act>;
export function createCampaign(_data: WorldData, _seed: number, _think?: Think): Campaign { throw new Error('not built yet'); }
