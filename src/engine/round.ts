// A round: one opening, the play, one closing (ENGINE.md section 4). This is the frame. A world with `life` has the twenty systems of living.ts beside it; in
// one without, works, blows and needs are rows set by hand in the fixed data, and go through the same phases, messages and postings.
import { NO_PROBE, type Probe } from '../shared/probe';
import type { Ask } from './asks';
import { add, at, type Block, type Col, col, cols, put } from './block';
import { judge, type Evidence, type GroupRow, GOALS, type PastRow, type PlaceRow, type Standing } from './goals';
import { asksOf, type Claim, grantAll } from './grant';
import { SIZE, SYSTEMS } from './layout';
import { givesOf } from './life';
import { byHand, livingAsks, livingBlows, livingBooks, livingJudge, livingLive, livingNeeds, livingPost, livingRun, livingSites, livingStores, livingWishes, oldestFirst, type Refusal, timed, told } from './living';
import { balance, kind, Mail, openLedger, Postings } from './post';
import { advanceLoads, bookWants, freeStock, onHand, openTrips, reopenings, serveQueue, shut, TICKS, DAYS } from './trip';
import { FOR_CLAIMS, keyOf, mix } from './throws';
import { settingOf } from './settings';
import { EVIDENCE, WORLD_ROWS } from './society';
import { type Done, E_WRONG, PLACE_ROWS, SAY } from './systems';
import { split, Stop } from './whole';
import { COAL, EVENING, type Game, GOODS, GRAIN, NOON, openBlock, PASSING, peopleOf, THINGS, type World } from './world';

const { R, G, C, W, A } = SIZE;
const GROWN = 15;
/** Ticks of play at which something happens everywhere: bread for a month, and the second booking. */
const MONTH = 200, SECOND_BOOKING = 300;

const M = {
  inputs: kind('W', 'S', 'ask', 'inputs of a recipe'), made: kind('W', 'S', 'post', 'goods made'), byHand: kind('N', 'H', 'ask', 'work by hand for what failed'),
  bread: kind('N', 'S', 'ask', 'food of the third month, household goods, medicine'), breadNow: kind('N', 'S', 'tick', 'food of the first and second month'),
  lost: kind('V', 'S', 'blow', 'goods lost'), washedOut: kind('V', 'T', 'blow', 'track washed out'), wants: kind('C', 'T', 'plan', 'wants and surpluses'),
  hungry: kind('N', 'Z', 'word', 'persons unserved, persons charged'), day: kind('H', 'Z', 'word', 'minutes worked, adult-days, longest trade'), living: kind('P', 'Z', 'word', 'homes, wishes to move, forced, held'),
};
const ROUND = col('head', 'round'), TICK = col('head', 'tick'), SEED = col('head', 'seed'), WON = col('head', 'won in round'), LOST = col('head', 'lost in round');
const YARD = col('stock', 'in the yard'), KEPT = col('stock', 'kept back and left out of the books'), RESERVE = col('stock', 'reserve, for rank 1 alone'), PROMISED = col('stock', 'promised to a load, pledge or site');
const RESTART = col('power', 'restart fuel, kg'), ASIDE = cols('aside', 'what ranks 0 to 2 took at the last closing, of each thing');
const BOOKS = cols('books', 'stock of 16 goods'), BOOKS_OF = col('books', 'round they are of');
const WANTED = col('want', 'still wanted, kg'), OFFERED = col('want', 'still offered, kg'), SINCE = col('want', 'since round'), WHY = col('want', 'why it waits');
const RAN = { units: col('ran', 'line-days run'), refused: col('ran', 'what refused the rest'), waited: col('ran', 'rounds it has waited') };
const USE = cols('use', 'minutes: works, field, building, mending, home, care, journey, guard, learning, governing, rest');
const HUNGRY = cols('unserved', 'persons without food in month 1, 2, 3');
const LOAD = { state: col('load', 'state'), to: col('load', 'to'), good: col('load', 'good'), kg: col('load', 'kg') };
const AGE = col('age', 'persons at home here, each once');

export function newGame(world: World, seed: number, probe: Probe = NO_PROBE): Game {
  const block = openBlock(world, seed);
  return { block, world, mail: new Mail(), postings: new Postings(), events: [], gives: givesOf({ block, world }), probe, lack: null, freed: false };
}

const clear = (block: Block, c: Col): void => { block.cells.fill(0, c.low, c.low + c.rows); if (c.high >= 0) block.cells.fill(0, c.high, c.high + c.rows); };

// ---- The opening

export function opening(game: Game): void {
  const { block, world, mail } = game, round = at(block, ROUND, 0);
  game.postings = new Postings();
  game.gives = givesOf(game);
  openLedger(block);
  openTrips(game);
  for (const c of [...USE, ...HUNGRY]) clear(block, c);

  mail.enter('Blows');
  if (!world.life) world.blows.forEach((b, i) => { if (b.round === round) mail.send('stretch' in b ? M.washedOut : M.lost, i, 'stretch' in b ? b.rounds : b.kg); });
  if (!world.life) for (const m of mail.waiting(M.lost)) {
    const b = world.blows[mail.use(m).row] as { region: number; good: number }, row = b.region * G + b.good;
    // Taken as far as the thing is there.
    const kg = Math.min(m.amount, at(block, YARD, row) - at(block, PROMISED, row));
    game.postings.book(block, `V ${m.row} ${round}`, b.good, { at: 'yard', row: b.region }, { at: 'lost' }, kg);
    for (const c of [RESERVE, KEPT]) put(block, c, row, Math.min(at(block, c, row), at(block, YARD, row)));
    game.events.push({ type: 'lost', at: world.places[b.region]!, good: b.good, kg });
  }
  if (world.life) livingBlows(game);
  for (const m of mail.waiting(M.washedOut)) shut(game, (world.blows[mail.use(m).row] as { stretch: number }).stretch, (round + m.amount) * TICKS);

  mail.enter('Books');
  world.regions.forEach((_, r) => {
    for (let good = 0; good < G; good++) put(block, BOOKS[good]!, r, at(block, YARD, r * G + good) - at(block, KEPT, r * G + good));
    put(block, BOOKS_OF, r, round);
  });
  if (world.life) livingBooks(game);

  // From here planning reads only the books.
  mail.enter('Choose');
  if (world.life) livingWishes(game);
  mail.enter('Settle');
  if (world.life) livingSites(game);
  const need = world.life ? livingNeeds(game) : needs(game), coming = onTheWay(block);
  world.regions.forEach((_, r) => {
    for (let good = 0; good < G; good++) {
      const row = r * G + good, over = at(block, BOOKS[good]!, r) - at(block, RESERVE, row) - need[row]!;
      if (over !== 0) mail.send(M.wants, row, over > 0 ? over : Math.min(0, over + coming[row]!));
    }
  });
  mail.enter('Book');
  const open = world.regions.flatMap((_, r) => Array.from({ length: G }, (_x, good) => (at(block, WANTED, r * G + good) > 0 ? at(block, SINCE, r * G + good) : 0)));
  for (const c of [WANTED, OFFERED, SINCE, WHY]) clear(block, c);
  for (const m of mail.waiting(M.wants)) {
    const { row, amount } = mail.use(m);
    put(block, amount > 0 ? OFFERED : WANTED, row, Math.abs(amount));
    // Rounds count from one here, so that nought is "nothing is wanted". A want that stood open keeps its place.
    if (amount < 0) put(block, SINCE, row, open[row] || round + 1);
  }
  timed(game, 'carriage', () => bookWants(game));
  game.freed = false;
  mail.enter('Play');
}

/** What each place wants to have for the round, by region and good: bread for three months, what its works take, and what the data says. */
function needs({ block, world }: Game): Float64Array {
  const need = new Float64Array(world.regions.length * G);
  world.regions.forEach((data, r) => {
    need[r * G + GRAIN]! += 3 * world.ration * peopleOf(block, r);
    for (const [good, kg] of data.needs ?? []) need[r * G + good]! += kg;
  });
  for (const w of world.works) for (const [thing, amount] of w.takes) {
    const t = thing % THINGS;
    if (t >= PASSING) need[Math.floor(thing / THINGS) * G + t - GOODS]! += w.units * amount;
  }
  return need;
}
function onTheWay(block: Block): Float64Array {
  const coming = new Float64Array(R * G);
  for (let row = 0; row < LOAD.state.rows; row++) if (at(block, LOAD.state, row) > 1) coming[at(block, LOAD.to, row) * G + at(block, LOAD.good, row)]! += at(block, LOAD.kg, row);
  return coming;
}

// ---- The play

/** Moves the clock of the round to a tick, and does on the way what is due. Several steps give what one gives. */
export function advance(game: Game, tick: number): void {
  const { block } = game;
  game.postings = new Postings();
  const opens = reopenings(game, tick);
  for (const due of [...new Set([MONTH, SECOND_BOOKING, 2 * MONTH, tick, ...opens])].sort((a, b) => a - b)) {
    if (due <= at(block, TICK, 0) || due > tick) continue;
    advanceLoads(game, due);
    // Bread is eaten when the loads of that tick are in.
    if (due === MONTH || due === 2 * MONTH) eat(game, due === MONTH ? 0 : 1);
    if (due === SECOND_BOOKING) timed(game, 'carriage', () => bookWants(game));
    // A way that opens is room that came free: who has waited for it goes before any new act.
    if (opens.includes(due)) serveQueue(game);
  }
  game.freed = false;
}

/** A month's bread, at rank 1: out of the yard, and then out of the reserve. */
function eat(game: Game, month: number): void {
  const { block, world, mail } = game;
  if (world.ration === 0) return;
  world.regions.forEach((_, r) => mail.send(M.breadNow, r, peopleOf(block, r)));
  for (const m of mail.waiting(M.breadNow)) {
    const { row: r, amount: people } = mail.use(m), free = freeStock(block, r, GRAIN), reserve = at(block, RESERVE, r * G + GRAIN);
    const fed = Math.min(people, Math.floor((free + reserve) / world.ration)), kg = fed * world.ration;
    game.postings.book(block, `N bread ${r} ${month}`, GRAIN, { at: 'yard', row: r }, { at: 'eaten' }, kg);
    add(block, RESERVE, r * G + GRAIN, -Math.max(0, kg - free));
    unserved(block, r, month, people - fed);
  }
}
/** Who got none is counted there and then, for that month, and no later load undoes it. */
function unserved(block: Block, r: number, month: number, people: number): void {
  const groups = Array.from({ length: C }, (_, g) => peopleOf(block, r, g));
  split(people, groups).forEach((n, g) => put(block, HUNGRY[month]!, r * C + g, n));
}

// ---- The closing

export function closing(game: Game): void {
  const { block, world, mail } = game, round = at(block, ROUND, 0), n = world.works.length;
  if (at(block, TICK, 0) !== TICKS) throw new Stop(`a closing at tick ${at(block, TICK, 0)}`);
  game.postings = new Postings();
  const { postings } = game;

  mail.enter('Ask');
  const life = world.life ? livingAsks(game) : null;
  world.works.forEach((w, i) => { if (w.instead < 0) mail.send(M.inputs, i, w.units); });
  if (world.ration > 0) world.regions.forEach((_, r) => mail.send(M.bread, r, peopleOf(block, r)));

  mail.enter('Grant');
  // Works first, then a claim for the bread of each region. Work by hand has no units until rank 1 has been heard.
  const claims: Claim[] = world.works.map((w) => ({ rank: w.rank, place: w.region, units: 0, noon: w.noon ?? 0, evening: w.evening ?? 0, takes: w.takes }));
  for (const m of mail.waiting(M.inputs)) claims[mail.use(m).row]!.units = m.amount;
  for (const m of mail.waiting(M.bread)) claims.push({ rank: 1, place: mail.use(m).row, units: m.amount, takes: [[m.row * THINGS + GOODS + GRAIN, world.ration]] });
  const first = claims.length;
  for (const a of life?.asks ?? []) claims.push(a.claim);
  const named = (i: number): Named => nameOfClaim(game, claims, i, life && i >= first ? life.asks[i - first]! : null);
  const start = onHand(game), things = start.length, rooms = roomsForGoods(game, claims, things), got = new Float64Array(claims.length);
  const asks = asksOf(claims, turnOfClaims(game, claims.map((_, i) => named(i)))), have = Float64Array.from([...start, ...rooms]);
  const below = new Int32Array(have.length).fill(-1);
  below.set(world.below);

  const restart = new Float64Array(world.regions.length), reserve = new Float64Array(things), mark = new Float64Array(things), aside = new Float64Array(things);
  /** Takes back what a rank was lent and did not use. Its own store goes first. Gives what was used of the loan. */
  const settle = (t: number, own: number, lent: number): number => { const took = own + lent - have[t]!; have[t] = Math.max(0, own - took); return Math.max(0, took - own); };
  timed(game, 'grant', () => grantAll(asks, have, world.regions.length, world.supplies, below, got, (rank) => {
    if (rank === 0) world.regions.forEach((_, r) => { have[r * THINGS + GOODS + COAL]! += at(block, RESTART, r); });
    if (rank === 1) {
      world.regions.forEach((_, r) => { const t = r * THINGS + GOODS + COAL; restart[r] = settle(t, start[t]!, at(block, RESTART, r)); });
      mark.set(have.subarray(0, things));
      for (let t = 0; t < things; t++) if (t % THINGS >= GOODS) have[t]! += at(block, RESERVE, Math.floor(t / THINGS) * G + t % THINGS - GOODS);
    }
    if (rank === 2) {
      for (let t = 0; t < things; t++) if (t % THINGS >= GOODS) reserve[t] = settle(t, mark[t]!, at(block, RESERVE, Math.floor(t / THINGS) * G + t % THINGS - GOODS));
      world.works.forEach((w, i) => { if (w.instead >= 0) mail.send(M.byHand, i, world.works[w.instead]!.units - got[w.instead]!); });
      const hands: number[] = [];
      for (const m of mail.waiting(M.byHand)) { const { row, amount } = mail.use(m); hands.push(row); claims[row]!.units = asks.units[row] = amount; }
      if (life) { told(life, got, first); hands.push(...byHand(life, claims, asks.units, first)); }
      // Only now is it known how much each lacks, and need goes first.
      asks.turn = Int32Array.from([...turnOfClaims(game, hands.map(named)), ...asks.turn.filter((i) => asks.rank[i] !== 2)]);
    }
    if (rank === 6 && life) oldestFirst(life, claims, asks.units, have, first);
    if (rank === 3) for (let t = 0; t < things; t++) aside[t] = start[t]! - have[t]!;
  }));

  mail.enter('Run');
  const done: Done | null = life ? { closing: life, start, have, reserve } : null;
  if (life && done) { told(life, got, first); livingRun(game, done); }
  world.works.forEach((w, i) => { if (w.makes && got[i]! > 0) mail.send(M.made, i, got[i]!); });

  mail.enter('Post');
  mail.work('S', 0);
  // What goes to a site or over the edge is not used up.
  const elsewhere = new Float64Array(world.regions.length * G);
  life?.asks.forEach((a, i) => {
    if (a.goods === 'used' || a.got === 0) return;
    for (const [thing, amount] of a.claim.takes) {
      const good = thing % THINGS - GOODS, kg = amount * a.got;
      if (good < 0) continue;
      postings.book(block, `${a.goods} ${i} ${good}`, good, { at: 'yard', row: a.r }, a.goods === 'site' ? { at: 'site', row: a.row } : { at: 'gone' }, kg);
      elsewhere[a.r * G + good]! += kg;
    }
  });
  const fed = (r: number): number => (world.ration > 0 ? got[n + r]! : 0);
  world.regions.forEach((_, r) => {
    for (let good = 0; good < G; good++) {
      const t = r * THINGS + GOODS + good, eaten = good === GRAIN ? fed(r) * world.ration : 0, taken = start[t]! - have[t]! + reserve[t]!;
      postings.book(block, `N bread ${r} 2 ${good}`, good, { at: 'yard', row: r }, { at: 'eaten' }, eaten);
      postings.book(block, `W used ${r} ${good}`, good, { at: 'yard', row: r }, { at: 'used' }, taken - eaten - elsewhere[r * G + good]!);
      add(block, RESERVE, r * G + good, -reserve[t]!);
    }
    postings.book(block, `E restart ${r}`, COAL, { at: 'restart', row: r }, { at: 'used' }, restart[r]!);
  });
  for (const m of mail.waiting(M.made)) {
    const w = world.works[mail.use(m).row]!;
    for (const [good, kg] of w.makes!) postings.book(block, `W ${w.name} ${good}`, good, { at: 'made' }, { at: 'yard', row: w.region }, m.amount * kg);
  }
  const refused = (i: number): Refusal => whatRefused(claims[i]!, asks.units[i]! - got[i]!, have, below, things);
  const asideNow = (): void => { for (let t = 0; t < things; t++) put(block, ASIDE[t % THINGS]!, Math.floor(t / THINGS), aside[t]!); };
  const foodNow = (): void => {
    if (world.ration > 0) world.regions.forEach((_, r) => unserved(block, r, 2, peopleOf(block, r) - fed(r)));
    world.regions.forEach((_, r) => { for (let g = 0; g < C; g++) for (let month = 0; month < 3; month++) { const people = at(block, HUNGRY[month]!, r * C + g); if (people > 0) mail.send(M.hungry, (r * C + g) * 8 + month, people); } });
  };
  if (done) {
    livingStores(game, done);
    livingPost(game, done, (i) => refused(first + i), asideNow, foodNow);
  } else {
    mail.work('W', 0);
    world.works.forEach((w, i) => {
      const row = w.region * W + w.kind, short = got[i]! < asks.units[i]!;
      put(block, RAN.units, row, got[i]!);
      put(block, RAN.refused, row, short ? refused(i).why : 0);
      put(block, RAN.waited, row, short ? Math.min(at(block, RAN.waited, row) + 1, RAN.waited.most) : 0);
    });
    mail.work('T', 0);
    asideNow();
    mail.work('H', 0);
    world.regions.forEach((_, r) => {
      for (let g = 0; g < C; g++) {
        add(block, USE[0]!, r * C + g, start[r * THINGS + g]! - have[r * THINGS + g]!);
        mail.send(M.day, (r * C + g) * 3, at(block, USE[0]!, r * C + g));
        mail.send(M.day, (r * C + g) * 3 + 1, adults(block, r, g) * DAYS);
      }
    });
    mail.work('N', 0);
    foodNow();
  }

  mail.enter('Live');
  if (done) livingLive(game, done); else mail.work('P', 1);
  world.regions.forEach((_, r) => { for (let g = 0; g < C; g++) mail.send(M.living, WORLD_ROWS + r * 17 + g, adults(block, r, g)); for (let g = 0; g < C; g++) mail.send(M.living, WORLD_ROWS + r * 17 + C + g, peopleOf(block, r, g)); mail.send(M.living, WORLD_ROWS + r * 17 + 16, peopleOf(block, r)); });

  mail.enter('Judge');
  if (done) livingJudge(game, done);

  mail.enter('Prove');
  mail.work('Z', 3);
  timed(game, SYSTEMS.Z, () => prove(game, round));
  balance(block, round, 'Prove');
  mail.rest();
  put(block, ROUND, 0, round + 1);
  put(block, TICK, 0, 0);
}

const adults = (block: Block, r: number, g: number): number => {
  let n = 0;
  for (let age = GROWN; age < A; age++) n += block.cells[AGE.low + (r * C + g) * A + age]!;
  return n;
};

/**
 * Room in the yard is a thing like any other where a yard could overflow: a unit that makes goods takes the room for them, or does not run.
 * Adds those takes to the claims and gives the room of each such yard. They are numbered after all other things. Almost always there are none.
 */
function roomsForGoods({ block, world }: Game, claims: Claim[], things: number): number[] {
  const most = new Float64Array(world.regions.length * G), number: Record<number, number> = {}, rooms: number[] = [];
  const units = (w: World['works'][number]) => (w.instead < 0 ? w.units : world.works[w.instead]!.units);
  for (const w of world.works) for (const [good, kg] of w.makes ?? []) most[w.region * G + good]! += units(w) * kg;
  world.works.forEach((w, i) => {
    const more = (w.makes ?? []).filter(([good]) => at(block, YARD, w.region * G + good) + most[w.region * G + good]! > YARD.most).map(([good, kg]) => {
      const row = w.region * G + good;
      if (number[row] === undefined) { number[row] = things + rooms.length; rooms.push(YARD.most - at(block, YARD, row)); }
      return [number[row]!, kg] as const;
    });
    if (more.length > 0) claims[i]!.takes = [...claims[i]!.takes, ...more];
  });
  return rooms;
}

interface Named { i: number; r: number; units: number; waited: number; name: string }
/** A claim with the name that its throw hangs on. */
function nameOfClaim({ block, world }: Game, claims: readonly Claim[], i: number, ask: Ask | null): Named {
  const c = claims[i]!, r = c.place!, w = world.works[i];
  if (ask) return { i, r, units: c.units, waited: ask.waited, name: `${ask.name} ${world.places[r]!}` };
  return { i, r, units: c.units, waited: w ? at(block, RAN.waited, r * W + w.kind) : 0, name: w ? `works ${w.name}` : `bread ${world.places[r]!}` };
}
/** What is left after equal shares goes by need per head, rounds waited, and a throw on the claim's own name. */
function turnOfClaims(game: Game, claims: readonly Named[]): Int32Array {
  const { block, world } = game, seed = at(block, SEED, 0), round = at(block, ROUND, 0), people = world.regions.map((_, r) => Math.max(1, peopleOf(block, r)));
  const keys = claims.map(({ i, r, units, waited, name }) => ({ i, need: Math.floor(units * 1000 / people[r]!), waited, luck: mix(seed, FOR_CLAIMS, keyOf(name), round), name }));
  keys.sort((a, b) => b.need - a.need || b.waited - a.waited || a.luck - b.luck || (a.name < b.name ? -1 : 1));
  return Int32Array.from(keys, (k) => k.i);
}

/** The thing that held a claim back, and one; after all things, that the yard is full. Water may be there and be spoken for further down the river. When its own things are there, it was the current. */
function whatRefused(c: Claim, left: number, have: Float64Array, below: Int32Array, things: number): Refusal {
  for (const [first, amount] of c.takes) for (let t = first; t >= 0; t = below[t]!) if (have[t]! < amount) return { why: (first < things ? first % THINGS : THINGS) + 1, much: amount * left };
  return (c.noon ?? 0) > 0 ? { why: NOON + 1, much: c.noon! * left } : { why: EVENING + 1, much: (c.evening ?? 0) * left };
}

// ---- The proof

const PROOF = {
  minutes: col('proof', 'this quarter: minutes worked'), adultDays: col('proof', 'adult-days'), over: col('proof', 'longest trade over its limit, minutes'),
  unserved: cols('proof', 'persons unserved of six needs, food by month'), adults: col('proof', 'adults'), people: col('proof', 'people of any age'), hadTurn: col('proof', 'had a turn this year, each once'),
  decided: col('proof', 'proposals decided'), recall: col('proof', 'rounds recall was shut'),
};
const PLACE: readonly (readonly [keyof PlaceRow, Col])[] = ([
  ['charged', 'persons charged'], ['endangered', 'in danger'], ['poor', 'in poor homes'], ['living', 'living here'], ['waitingOverYear', 'waiting over a year'], ['forced', 'forced'], ['held', 'held'], ['arms', 'arms with a band'],
  ['force', 'standing force'], ['ground', 'ground held'], ['officeTasks', 'tasks an office settled'], ['compelled', 'acts that compelled'], ['powersOpen', 'powers open'], ['endedWrongly', 'powers ended wrongly this year'], ['longWay', 'longer than the mark on the way to work'], ['noWork', 'want work and reach none'],
] as const).map(([key, field]) => [key, col('place', field)]);
const LIVING = col('place', 'living here');
const PAST = cols('past', 'millionths at the opening and the last six year ends'), DAMAGED = col('past', 'opened damaged');
const S = {
  heat: cols('streak', 'heat now, and 20 rounds ago'), veil: col('streak', 'veil used'), rows: cols('streak', 'rounds in a row of each way to lose'), free: col('streak', 'what is free, as bits'),
  founding: col('streak', 'founding seats'), takingPart: col('streak', 'seats taking part'), captured: col('streak', 'seats captured'), offer: col('streak', 'an offer to return stands'),
  net: col('streak', 'net carbon of the year, kg'), living: col('streak', 'people living'), opening: col('streak', 'opening people'), captive: col('streak', 'opening people under restoration'),
};
const GOAL = { passed: col('goal', 'quarters passed as bits'), since: col('goal', 'since'), broken: col('goal', 'last broken'), where: col('goal', 'where') };

/** A fact about a place, by the order of `PLACE`. */
function placeWord(block: Block, { row, amount }: { row: number; amount: number }): void { put(block, PLACE[row % PLACE_ROWS]![1], Math.floor(row / PLACE_ROWS), amount); }
/** What the twenty systems tell beside what every world tells. */
function takeWords(game: Game, round: number): void {
  const { block, world, mail } = game, WRONG = PLACE[E_WRONG]![1];
  for (const m of mail.waiting(SAY.over)) placeWord(block, mail.use(m));
  for (const m of mail.waiting(EVIDENCE.arms)) placeWord(block, mail.use(m));
  for (const m of mail.waiting(EVIDENCE.powers)) {
    const { row, amount } = mail.use(m);
    if (row >= WORLD_ROWS) put(block, [S.free, S.takingPart, S.captured][row - WORLD_ROWS]!, 0, amount);
    // Of this year, so it is added up and begins again.
    else if (row % PLACE_ROWS === E_WRONG) { const r = Math.floor(row / PLACE_ROWS); put(block, WRONG, r, amount + (round % 4 === 0 ? 0 : at(block, WRONG, r))); }
    else placeWord(block, { row, amount });
  }
  for (const m of mail.waiting(EVIDENCE.turns)) {
    const { row, amount } = mail.use(m);
    if (row >= WORLD_ROWS) placeWord(block, { row: row - WORLD_ROWS, amount }); else put(block, [PROOF.hadTurn, PROOF.decided, PROOF.recall][row % 4]!, row >> 2, amount);
  }
  for (const m of mail.waiting(SAY.slow)) {
    const { row, amount } = mail.use(m);
    for (let year = 6; year > 1; year--) put(block, PAST[year]!, row, at(block, PAST[year - 1]!, row));
    put(block, PAST[1]!, row, amount);
  }
  for (const m of mail.waiting(SAY.sky)) { const { row, amount } = mail.use(m); put(block, [S.heat[0]!, S.heat[1]!, S.net][row]!, 0, amount); }
  // Waiting: minutes above the day of this game since round one.
  for (let i = 0; i < world.regions.length * C; i++) add(block, WAITED, i, Math.max(0, at(block, PROOF.minutes, i) - settingOf(block, 'day') * at(block, PROOF.adultDays, i)));
}
const WAITED = col('waited', 'minutes above the day of this game since round one');

/** Goals takes its evidence into its own tables, and judges from those alone. */
function prove(game: Game, round: number): void {
  const { block, world, mail } = game;
  for (const c of PROOF.unserved) clear(block, c);
  for (const m of mail.waiting(M.hungry)) { const { row, amount } = mail.use(m); put(block, PROOF.unserved[row % 8]!, Math.floor(row / 8), amount); }
  for (const m of mail.waiting(M.day)) { const { row, amount } = mail.use(m); put(block, [PROOF.minutes, PROOF.adultDays, PROOF.over][row % 3]!, Math.floor(row / 3), amount); }
  let living = 0;
  for (const m of mail.waiting(M.living)) {
    if (m.row < WORLD_ROWS) { placeWord(block, mail.use(m)); continue; }
    const { row, amount } = mail.use(m), r = Math.floor((row - WORLD_ROWS) / 17), g = (row - WORLD_ROWS) % 17;
    if (g < 16) { put(block, g < C ? PROOF.adults : PROOF.people, r * C + g % C, amount); continue; }
    put(block, LIVING, r, amount);
    living += amount;
  }
  put(block, S.living, 0, living);
  if (world.life) takeWords(game, round);

  const v = judge(evidenceOf(block, world.regions.length, round), standingOf(block));
  v.standing.passed.forEach((bits, goal) => {
    const breach = v.breaches.find((b) => b.goal === goal);
    put(block, GOAL.passed, goal, bits);
    if (breach) { put(block, GOAL.broken, goal, round + 1); put(block, GOAL.where, goal, breach.row + 1); put(block, GOAL.since, goal, 0); }
    else if (at(block, GOAL.since, goal) === 0) put(block, GOAL.since, goal, round + 1);
  });
  [0, v.standing.hungry, v.standing.restored, v.standing.apart].forEach((rounds, i) => put(block, S.rows[i]!, 0, rounds));
  if (v.won && at(block, WON, 0) === 0) { put(block, WON, 0, round + 1); game.events.push({ type: 'won', round, why: GOALS.join(', ') }); }
  if (v.lost && at(block, LOST, 0) === 0) { put(block, LOST, 0, round + 1); game.events.push({ type: 'defeated', round, why: v.lost }); }
}

export const standingOf = (block: Block): Standing => ({
  passed: GOALS.map((_, goal) => at(block, GOAL.passed, goal)), hungry: at(block, S.rows[1]!, 0), restored: at(block, S.rows[2]!, 0), apart: at(block, S.rows[3]!, 0),
});

/** The evidence, out of the tables of Goals and no others. */
export function evidenceOf(block: Block, regions: number, round: number): Evidence {
  const rows = <T>(n: number, row: (i: number) => T): T[] => Array.from({ length: n }, (_, i) => row(i)), one = (c: Col) => at(block, c, 0);
  return {
    marks: { day: settingOf(block, 'day'), gap: settingOf(block, 'gap'), missed: settingOf(block, 'missed') }, quarter: round % 4, year: Math.floor(round / 4),
    groups: rows(regions * C, (i): GroupRow => ({
      minutes: at(block, PROOF.minutes, i), adultDays: at(block, PROOF.adultDays, i), overLongest: at(block, PROOF.over, i), unserved: PROOF.unserved.map((c) => at(block, c, i)),
      adults: at(block, PROOF.adults, i), people: at(block, PROOF.people, i), hadTurn: at(block, PROOF.hadTurn, i), decided: at(block, PROOF.decided, i), recallShut: at(block, PROOF.recall, i),
    })),
    places: rows(regions, (i) => Object.fromEntries(PLACE.map(([key, c]) => [key, at(block, c, i)])) as unknown as PlaceRow),
    past: rows(regions * 3, (i): PastRow => ({ opening: at(block, PAST[0]!, i), ends: PAST.slice(1).map((c) => at(block, c, i)), damaged: at(block, DAMAGED, i) === 1 })),
    world: {
      heat: one(S.heat[0]!), heatBefore: one(S.heat[1]!), veil: one(S.veil), free: one(S.free), founding: one(S.founding), takingPart: one(S.takingPart), captured: one(S.captured),
      offer: one(S.offer) === 1, net: one(S.net), living: one(S.living), openingPeople: one(S.opening), captive: one(S.captive),
    },
  };
}
