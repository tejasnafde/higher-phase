// The four places as they are played away from the page: in a worker, or in the page's own thread where there can be none. Messages are worked in the
// order they come. What is sent back of the state is the cells that changed, so that the page's mirror holds the same block.
import { type Act, type Campaign, createCampaign, type EngineEvent, grainForMumbai, lookAt, type WorldData } from '../engine/index';
import { PLACES, type PlaceId, readGround } from '../ground/real';
import { NO_PROBE, type Probe } from '../shared/probe';
import { playTurn, type TurnInputOf, type TurnResultOf } from '../shared/turns';
import { advise, type Aim } from './aims';
import { thinker } from './bots';

export type TurnIn = TurnInputOf<Act, Act>;
export type TurnOut = TurnResultOf<EngineEvent, Act>;
/** A turn in which somebody did something. Those that are missing were empty. */
export interface Logged { turn: number; acts: readonly Act[]; bots: readonly Act[] }
export type Player = 'player' | 'bot';
/** What every machine of a game must have alike before its first turn. */
export interface Opening { seed: number; seats: readonly Player[]; grounds: Readonly<Record<PlaceId, Uint8Array>> }

export type ToCore =
  /** Opens a game and plays what was played of it. With a hash, the end must match it. */
  | { t: 'open'; opening: Opening; log: readonly Logged[]; turns: number; hash: number | null }
  | { t: 'play'; turn: TurnIn }
  /** What would help most now. The game itself is not touched. */
  | { t: 'advise'; seat: number };
/** Runs of cells by the number of their first. */
export type Cells = [from: number, cells: Int32Array][];
export type FromCore =
  | { t: 'up' }
  | { t: 'opened'; cells: Cells }
  | { t: 'played'; result: TurnOut; cells: Cells }
  | { t: 'advised'; round: number; aim: Aim | null }
  | { t: 'failed'; error: unknown };

export function worldOf({ seats, grounds }: Opening): WorldData {
  const sheets = Object.fromEntries(PLACES.map((id) => [id, readGround(grounds[id])])) as Record<PlaceId, ReturnType<typeof readGround>>, world = grainForMumbai(undefined, 'player', sheets);
  return { ...world, seats: world.seats.map((s, i) => ({ ...s, control: seats[i] ?? 'bot' })) };
}

/** Rounds of a game: four years. */
export const ROUNDS = 16;
/** Cells in one run. Most of the block is empty in a world of four regions, so most runs never travel. */
const RUN = 4096;
function changes(was: Int32Array, now: Int32Array): Cells {
  const out: Cells = [];
  for (let from = 0; from < now.length; from += RUN) {
    const end = Math.min(now.length, from + RUN);
    let i = from;
    while (i < end && was[i] === now[i]) i += 1;
    if (i < end) { const cells = now.slice(from, end); was.set(cells, from); out.push([from, cells]); }
  }
  return out;
}

export function createCore(post: (m: FromCore) => void, probe: Probe = NO_PROBE): (m: ToCore) => void {
  let sim: Campaign | null = null, trial: (() => Campaign) | null = null, sent = new Int32Array(0) as Int32Array;
  post({ t: 'up' });
  return (m) => {
    try {
      if (m.t === 'open') {
        const world = worldOf(m.opening);
        sim = createCampaign(world, m.opening.seed, thinker(world), probe);
        // A second game of the same world, to try things in. Made when it is first asked for.
        const { seed } = m.opening;
        let second: Campaign | null = null;
        trial = () => (second ??= createCampaign(world, seed, thinker(world)));
        // The page's mirror begins as this one does.
        sent = lookAt(world).block.cells;
        let next = 0;
        for (let turn = 0; turn < m.turns; turn += 1) { const here = m.log[next]?.turn === turn ? m.log[next++] : undefined; sim.step(here?.acts ?? [], here?.bots ?? []); }
        if (m.hash !== null && sim.hash() !== m.hash) throw new Error('this save was played by other rules');
        post({ t: 'opened', cells: changes(sent, sim.cells) });
      } else if (m.t === 'advise') {
        if (sim && trial) post({ t: 'advised', round: sim.state.round, aim: advise(sim, trial(), m.seat, ROUNDS) });
      } else if (sim) {
        const result = playTurn(sim, m.turn);
        post({ t: 'played', result, cells: changes(sent, sim.cells) });
      }
    } catch (error) {
      sim = null;
      post({ t: 'failed', error });
    }
  };
}
