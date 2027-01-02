// The campaign engine, as src/net, a worker or a test holds it. Today's grain line stays in src/sim; both answer the same contract.
import { NO_PROBE, type Probe } from '../shared/probe';
import type { SimOf } from '../shared/sim';
import type { Act } from './acts';
import { at, type Block, col, cols } from './block';
import { SIZE } from './layout';
import type { Ground } from './ground';
import { timed } from './living';
import { lookingBy, type LookingView, type GoalView, goalViews, landOfPlace, lineViews, type LineView, placeOf, type PlaceView, plotViews, type PlotView, quarterViews, travelOf, type TravelView, type QuarterView, ringsAt, siteViews, type SiteView, trialOf, type TrialView, waysTo, type WayView, worksViews, type WorksView } from './read';
import { newGame } from './round';
import { type Settings, settingsOf } from './settings';
import { restored, snapshot } from './save';
import { begin, step, type Think } from './turn';
import { buildWorld, CONTROLS, type EngineEvent, type Game, type World, type WorldData } from './world';

export type { Act, Part } from './acts';
export type { Think } from './turn';
export { STANDARD, type Settings } from './settings';
export { type GoalView, type LookingView, catalogue, GOOD_NAMES, type JourneyView, type LineView, type Offer, type PlaceView, type PlotView, type QuarterView, type ResidentView, type FlowView, type TravelView, type SiteView, type TrialView, type WayView, type WorksView } from './read';
export { grainForMumbai } from './window';
export { type Ground, LAND_KINDS, type Sheet } from './ground';
export type { Sheets } from './window';
export { ENGINE_VERSION, type EngineEvent, type Lack, type WorldData } from './world';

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
  /** Of a world with all twenty systems. People, the day, trust, homes, who went without, and the way to work: its mean and who is over the mark. */
  place(region: string): PlaceView;
  /** The seven goals, as the last quarter left them. */
  readonly goals: GoalView[];
  /** What was chosen when this game was set up. */
  readonly settings: Settings;
  quarters(region: string): QuarterView[];
  /** Who lives where and works where, now: by home quarter, and as flows for a map. Worked out anew at each call, so ask once a round and not in every frame. */
  travel(region: string): TravelView;
  /** Who works, who is blocked and by what, and who is not looking, for each group of a region. `place` gives the sum. */
  looking(region: string): (LookingView & { group: string })[];
  works(region: string): WorksView[];
  sites(region: string): SiteView[];
  lines(region: string): LineView[];
  plots(region: string): PlotView[];
  ground(region: string): Ground;
  /** Minutes one way from each quarter to a spot, for the rings round what is being placed. */
  rings(region: string, east: number, north: number): { quarter: number; minutes: number }[];
  /** The whole way from each quarter to a spot: its minutes, what it rides, and whether it is longer than anybody goes. Worked out at each call. */
  ways(region: string, east: number, north: number): WayView[];
  /** What the engine would say to a site, and which quarter it would belong to. Nothing is begun. With `cell` a building, with `other` a line from `quarter`. */
  trial(region: string, site: { kind: number; lines: number; quarter?: number; cell?: readonly [east: number, north: number]; other?: number }): TrialView;
}
/** `cells` is a hook for the screens: the block itself, for whoever sends it to a mirror. Only to be read. */
export type Campaign = SimOf<CampaignState, Act, EngineEvent, Act> & { readonly cells: Int32Array };

const ROUND = col('head', 'round'), TICK = col('head', 'tick'), NEXT = col('head', 'next turn (close, open, play)'), PLAYS = col('seat', 'who plays it');
const YARD = col('stock', 'in the yard'), BOOKS = cols('books', 'stock of 16 goods');
const TURNS = ['close', 'open', 'play'] as const;

/** The reader of a world whose game `now` hands over. */
function readerOf(world: World, now: () => Game): CampaignState {
  const block = (): Block => now().block;
  const region = (name: string): number => { const r = world.regions.findIndex((x) => x.name === name); if (r < 0) throw new RangeError(`there is no region ${name}`); return r; };
  const living = (name: string): number => { if (!world.life) throw new RangeError('this world has no people to look at'); return region(name); };
  return {
    seats: world.seats.map(({ name }, s) => ({ name, get control() { return CONTROLS[at(block(), PLAYS, s)]!; } })),
    get round() { return at(block(), ROUND, 0); },
    get tick() { return at(block(), TICK, 0); },
    get next() { return TURNS[at(block(), NEXT, 0)]!; },
    stock: (name, good) => at(block(), YARD, region(name) * SIZE.G + good),
    books: (name, good) => at(block(), BOOKS[good]!, region(name)),
    place: (name) => placeOf(now(), living(name)),
    get goals() { return goalViews(now()); },
    get settings() { return settingsOf(block()); },
    quarters: (name) => quarterViews(now(), living(name)),
    travel: (name) => travelOf(now(), living(name)),
    looking: (name) => lookingBy(now(), living(name)),
    works: (name) => worksViews(now(), living(name)),
    sites: (name) => siteViews(now(), living(name)),
    lines: (name) => lineViews(now(), living(name)),
    plots: (name) => plotViews(now(), living(name)),
    ground: (name) => landOfPlace(now(), living(name)),
    rings: (name, east, north) => ringsAt(now(), living(name), east, north),
    ways: (name, east, north) => waysTo(now(), living(name), east, north),
    trial: (name, site) => trialOf(now(), living(name), { quarter: -1, ...site }),
  };
}
/**
 * Hook for the screens (src/places), and no rule: the same reader over a world that is played elsewhere, in a worker or in a bot's picture. Whoever plays it
 * sends its cells, and they are written into `block`; or `look` reads another block in its place.
 */
export interface Mirror { readonly state: CampaignState; readonly block: Block; look(block: Block): void }
export function lookAt(data: WorldData): Mirror {
  const world = buildWorld(data), game = newGame(world, 0, NO_PROBE);
  return { state: readerOf(world, () => game), get block() { return game.block; }, look(block) { game.block = block; } };
}

/** Opens a world. `think` is what the seats' bots do; left out, they do nothing. `probe` hears which stretch of work begins and ends. */
export function createCampaign(data: WorldData, seed: number, think: Think = () => [], probe: Probe = NO_PROBE): Campaign {
  const world = buildWorld(data);
  let run = begin(world, seed, think, probe);
  return {
    state: readerOf(world, () => run.game),
    step: (acts, bots) => step(run, acts, bots),
    get acted() { return run.acted; },
    snapshot: () => snapshot(run),
    restore: (bytes) => { run = restored(run, bytes); },
    get cells() { return run.game.block.cells; },
    hash: () => timed(run.game, 'hash', () => run.hasher.hash(run.game.block)),
  };
}
