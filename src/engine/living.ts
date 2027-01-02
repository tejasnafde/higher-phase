// The round of a world with all twenty systems: what an opening and a closing do beside the frame in round.ts. Each system is worked under its own name for
// whoever holds the clock.
import { allAsks, type Closing } from './asks';
import { at, put } from './block';
import { COUNCIL, KINDS } from './data';
import { settleWishes, wishes } from './council';
import type { Claim } from './grant';
import { SYSTEMS, type Sys } from './layout';
import { givesOf, linesOf, regionsOf } from './life';
import { blowsOf, brokenOf, congressOf, councilsOf, deadOf, habitsOf, lossesOf, machinesOf, pledgesOf, raidsOf, reactionOf, trustOf, washed } from './society';
import { buildingOf, carbonOf, type Done, fieldsOf, groundOfRound, hoursOf, landOf, needsOf, peopleOfRound, powerOf, skyOf, storesOf, tracksOf, worksOf } from './systems';
import * as t from './tables';
import { type Game, GOODS, GRAIN, PASSING, peopleOf, THINGS } from './world';

const { G } = t;

/** Does a piece of work under a name. The engine says begin and end, and never learns how long it took. */
export function timed<T>(game: Pick<Game, 'probe'>, name: string, work: () => T): T {
  game.probe.begin(name);
  const out = work();
  game.probe.end(name);
  return out;
}
/** One system, in its step of a closing. */
const turnOf = (game: Game, who: Sys, phase: number, work: () => void): void => { game.mail.work(who, phase); timed(game, SYSTEMS[who], work); };

// ---- The opening

/** Blows, in the phase of that name: nature, then the bands, and then those who lose by it. What comes in over the edge of a window is unloaded. */
export function livingBlows(game: Game): void {
  const { block, world, postings } = game;
  timed(game, SYSTEMS.V, () => blowsOf(game));
  timed(game, SYSTEMS.R, () => raidsOf(game));
  timed(game, SYSTEMS.S, () => {
    for (const r of regionsOf(world)) for (const [good, tonnes] of world.life!.places[r]!.come) postings.book(block, `over the edge ${r} ${good}`, good, { at: 'come' }, { at: 'yard', row: r }, tonnes * 1000);
    lossesOf(game);
  });
  timed(game, SYSTEMS.T, () => washed(game));
  timed(game, SYSTEMS.P, () => deadOf(game));
  timed(game, SYSTEMS.B, () => brokenOf(game));
  // People and plant may be fewer now, so what passes with this round is worked out again. After this nothing it hangs on changes before the closing.
  game.gives = givesOf(game);
}
/** The rest of the books: lines, soil, wells and cover. */
export function livingBooks({ block, world }: Game): void {
  for (const r of regionsOf(world)) {
    KINDS.forEach((_, k) => put(block, t.BOOKS.lines[k]!, r, linesOf(block, r, k).run));
    [0, 1, 3].forEach((c, i) => put(block, t.BOOKS.slow[i]!, r, at(block, t.GROUND.now[c]!, r)));
  }
}
export const livingWishes = (game: Game): void => timed(game, SYSTEMS.C, () => wishes(game));
/** Sites begin, and then everybody knows what the round will take. */
export function livingSites(game: Game): void { timed(game, SYSTEMS.B, () => settleWishes(game)); }

/** What each region wants to have for the round: what its closing will ask for, all its sites could take, and bread to spare. */
export function livingNeeds(game: Game): Float64Array {
  const { world } = game, need = new Float64Array(world.regions.length * G);
  for (const a of timed(game, 'asks', () => allAsks(game)).asks) for (const [thing, amount] of a.claim.takes) {
    const good = thing % THINGS - GOODS;
    // A site wants its goods also when there are too few builders this round; a works that is short of hands does not.
    if (thing % THINGS >= PASSING) need[a.r * G + good]! += (a.goods === 'site' ? a.wanted : a.claim.units) * amount;
  }
  for (const r of regionsOf(world)) need[r * G + GRAIN]! += (3 + COUNCIL.reserve) * world.ration * peopleOf(game.block, r);
  return need;
}

// ---- The closing

/** Phase Ask. */
export const livingAsks = (game: Game): Closing => timed(game, 'asks', () => allAsks(game));

/** Says what each ask was granted so far. */
export function told(closing: Closing, got: Float64Array, first: number): void {
  closing.asks.forEach((a, i) => { a.got = got[first + i]!; });
}
/** Before rank 2: what has to be done by hand, now that the first needs have been heard. Gives the numbers of those claims. */
export function byHand(closing: Closing, claims: readonly Claim[], units: Float64Array, first: number): number[] {
  const rows: number[] = [];
  closing.asks.forEach((a, i) => { if (!a.later) return; claims[first + i]!.units = units[first + i] = a.later(); rows.push(first + i); });
  return rows;
}

/**
 * Before the last rank: the sites of a place take its goods one after another, the oldest first. In equal shares all of them came close to the end
 * together and none was finished. What a younger one cannot have is written down as what held it back.
 */
export function oldestFirst(closing: Closing, claims: readonly Claim[], units: Float64Array, have: Float64Array, first: number): void {
  const spoken = new Map<number, number>();
  closing.asks.forEach((a, i) => {
    if (a.goods !== 'site' || a.claim.units === 0) return;
    let most = a.claim.units, short = -1, per = 0;
    for (const [thing, amount] of a.claim.takes) {
      const fits = Math.floor(Math.max(0, have[thing]! - (spoken.get(thing) ?? 0)) / amount);
      if (fits < most) { most = fits; short = thing; per = amount; }
    }
    if (short >= 0) a.held = { why: short % THINGS + 1, much: (a.claim.units - most) * per, where: 0 };
    for (const [thing, amount] of a.claim.takes) spoken.set(thing, (spoken.get(thing) ?? 0) + most * amount);
    claims[first + i]!.units = units[first + i] = most;
  });
}

export interface Refusal { why: number; much: number }
/** The phases Run to Judge. `food` counts who had no bread in the third month, which the frame does for every world. */
export function livingRun(game: Game, done: Done): void { carbonOf(game, done); }
export function livingStores(game: Game, done: Done): void { timed(game, SYSTEMS.S, () => storesOf(game, done)); }
export function livingPost(game: Game, done: Done, refused: (i: number) => Refusal, aside: () => void, food: () => void): void {
  turnOf(game, 'W', 0, () => worksOf(game, done, refused));
  turnOf(game, 'B', 0, () => buildingOf(game, done));
  turnOf(game, 'L', 0, () => fieldsOf(game, done));
  turnOf(game, 'E', 0, () => powerOf(game, done));
  turnOf(game, 'T', 0, () => { aside(); tracksOf(game, done); });
  turnOf(game, 'H', 0, () => hoursOf(game, done));
  turnOf(game, 'N', 0, () => { food(); needsOf(game, done); });
}
export function livingLive(game: Game, done: Done): void {
  turnOf(game, 'D', 1, () => groundOfRound(game, done));
  turnOf(game, 'K', 1, () => skyOf(game));
  turnOf(game, 'L', 1, () => landOf(game));
  turnOf(game, 'P', 1, () => peopleOfRound(game, done));
}
export function livingJudge(game: Game, done: Done): void {
  turnOf(game, 'C', 2, () => councilsOf(game, done));
  turnOf(game, 'Q', 2, () => congressOf(game));
  turnOf(game, 'G', 2, () => pledgesOf(game));
  turnOf(game, 'R', 2, () => reactionOf(game, done));
  turnOf(game, 'O', 2, () => habitsOf(game, done));
  turnOf(game, 'M', 2, () => machinesOf(game, done));
  turnOf(game, 'U', 2, () => trustOf(game, done));
}
