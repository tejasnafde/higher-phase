// A turn is work, then acts (ENGINE.md section 4, "Turns, saves and peers"). Work is a closing, or an opening, or the next ticks of play.
import { NO_PROBE, type Probe } from '../shared/probe';
import { type Act, playActs } from './acts';
import { at, type Block, col, copyOf, put } from './block';
import { Hasher } from './hash';
import { advance, closing, newGame, opening } from './round';
import { timed } from './living';
import { Stop } from './whole';
import { CLOSE, CONTROLS, type EngineEvent, type Game, OPEN, PLAY, type World } from './world';
import { TICKS } from './trip';

/** What a seat's bot would do, seen from a copy of the block. Pure: the same copy gives the same acts. It may not look at what is hidden. */
export type Think = (picture: Block, seat: number) => Act[];

/** What was done in a turn that has been played. */
export interface Turn { acts: readonly Act[]; bots: readonly Act[] }

/** A world that is being played, with what a save needs. */
export interface Running {
  game: Game;
  think: Think;
  /** The block as it stood at the last bot point, when the acts of that turn were done. Bots think from it, and a save begins with it. */
  picture: Block;
  /** The turns since, as copies: a caller may use its lists again. */
  since: Turn[];
  hasher: Hasher;
  /** What the bots did in the last turn. */
  acted: readonly Act[];
}

/** Ticks at which the bots' acts are due. No turn passes more than one. */
export const POINTS = [150, 300, 450, TICKS] as const;

const TICK = col('head', 'tick'), NEXT = col('head', 'next turn (close, open, play)'), SPEED = col('head', 'speed'), POINT = col('head', 'bot point'), DIGEST = col('head', "digest of the bots' picture");
const PLAYS = col('seat', 'who plays it'), READY = col('seat', 'ready');
const PLAYER = CONTROLS.indexOf('player');

export function begin(world: World, seed: number, think: Think, probe: Probe = NO_PROBE): Running {
  const game = newGame(world, seed, probe);
  return { game, think, picture: copyOf(game.block), since: [], hasher: new Hasher(), acted: [] };
}

/** Everybody who plays has said so. With nobody playing nobody is waited for, and the speed holds. */
function allReady({ block, world }: Game): boolean {
  const players = world.seats.flatMap((_, s) => (at(block, PLAYS, s) === PLAYER ? [s] : []));
  return players.length > 0 && players.every((s) => at(block, READY, s) === 1);
}

/**
 * Plays one turn. Without `bots` this peer works out what they do, which only the host needs; with them it does as it is told and asks nobody.
 * A bundle that breaks the rules is refused before anything has changed.
 */
export function step(run: Running, acts: readonly Act[], bots?: readonly Act[]): EngineEvent[] {
  const { game } = run, { block, world } = game, next = at(block, NEXT, 0);
  const from = at(block, TICK, 0), point = POINTS.find((p) => p > from) ?? TICKS;
  const to = next !== PLAY ? from : allReady(game) ? point : Math.min(point, from + at(block, SPEED, 0));
  const due = next === PLAY && to === point;
  if (next === CLOSE && (acts.length > 0 || (bots?.length ?? 0) > 0)) throw new Stop('a closing turn carries no acts');
  if (!due && (bots?.length ?? 0) > 0) throw new Stop(`bots do not act at tick ${to}`);

  game.events = [];
  let acted: readonly Act[] = [];
  if (next === CLOSE) {
    timed(game, 'closing', () => closing(game));
    put(block, NEXT, 0, OPEN);
    run.hasher.closed();
  } else if (next === OPEN) {
    timed(game, 'opening', () => opening(game));
    world.seats.forEach((_, s) => put(block, READY, s, 0));
    put(block, POINT, 0, 0);
    put(block, NEXT, 0, PLAY);
    run.hasher.closed();
  } else {
    timed(game, 'play', () => advance(game, to));
    if (due) acted = fromBots(run, bots);
    if (to === TICKS) put(block, NEXT, 0, CLOSE);
  }
  timed(game, 'acts', () => playActs(game, [...acts, ...acted]));

  run.acted = copied(acted);
  run.since.push({ acts: copied(acts), bots: run.acted });
  // After the opening and at each point but the last, which the closing follows, the bots get a new picture.
  if (next === OPEN || (due && to < TICKS)) {
    put(block, POINT, 0, to);
    // Two peers whose blocks agree again may still hold different pictures, and their bots would part later. So the block names its picture.
    put(block, DIGEST, 0, timed(game, 'hash', () => run.hasher.hash(block)) % DIGEST.most);
    timed(game, 'copy', () => run.picture.cells.set(block.cells));
    run.since = [];
  }
  return game.events;
}

const copied = (acts: readonly Act[]): Act[] => acts.map((a) => ({ ...a, parts: a.parts.map((p) => ({ ...p })) }));

/**
 * What the bots do at a point, thought out here or told by the host: for seats that were theirs in the picture and still are, each for itself alone.
 * Who plays a seat is for the players to say.
 */
function fromBots({ game, picture, think }: Running, told?: readonly Act[]): Act[] {
  const theirs = game.world.seats.map((_, s) => at(picture, PLAYS, s) !== PLAYER && at(game.block, PLAYS, s) !== PLAYER);
  const acts = told ?? theirs.flatMap((yes, s) => (yes ? think(picture, s).filter((a) => a.seat === s) : []));
  return acts.filter((a) => theirs[a.seat] === true && !a.parts.some((p) => p.type === 'control'));
}
