// Trips and the loads on them (ENGINE.md section 4, "A trip is paid for before it leaves").
//
// A load is reserved whole: its goods, and on every stretch of its way a place in a trip. A trip is reserved whole when the first load needs it: a
// path, a set, and the crew minutes and current for the way out and back, all from one supply. At the load's pin everything is charged once. Until
// then it can be given back to the unit, and after that nothing is ever asked for again.
import { add, at, attempt, type Block, cols, col, freeRow, put, takeRow } from './block';
import { near, timely, trips, type Way } from './carriage';
import { SIZE } from './layout';
import { chance, FOR_PLACES, FOR_WANTS, turnOf } from './throws';
import { Stop } from './whole';
import {
  COAL, type Fare, FROM_RESTART, type Game, GOODS, GRAIN, MEDICINE, OWN, PASSING, PAYERS, peopleOf, THINGS, PLAIN_CHIPS, FINE_CHIPS,
} from './world';

const { G } = SIZE;
/** Ticks of play and days in a round, and what one train carries each way. */
export const TICKS = 600, DAYS = 90, TRAIN = 2080;
/** The most stretches a load can keep. */
export const LEGS = 24;
/** Ticks for so many days, rounded up: a load never comes before its day. */
export const ticksFor = (days: number): number => Math.floor((days * TICKS + DAYS - 1) / DAYS);

/** What keeps a load or a want waiting. Stored by number, so new ones go to the end. */
export const REASONS = [
  '', 'not so much in the yard', 'the way is shut', 'no room on a train', 'no crew, or no current for the trip', 'the way is too long for one load', 'too many loads',
  'nothing on offer that can reach it', 'pushed out by something more urgent', 'nothing leaves any more in this round',
] as const;
export type Reason = (typeof REASONS)[number];

const YARD = col('stock', 'in the yard'), PROMISED = col('stock', 'promised to a load, pledge or site'), RESERVE = col('stock', 'reserve, for rank 1 alone');
const WANTED = col('want', 'still wanted, kg'), OFFERED = col('want', 'still offered, kg'), SINCE = col('want', 'since round'), WHY = col('want', 'why it waits');
const PASS = 'minutes of 8 groups, water, noon, evening, 3 kinds of station, 8 rooms on wires';
const RESERVED = cols('committed', `reserved for this round's trips: ${PASS}`), CHARGED = cols('committed', 'charged');
const ASIDE = cols('aside', 'what ranks 0 to 2 took at the last closing, of each thing');
const RESTART = col('power', 'restart fuel, kg');
const USE = cols('use', 'minutes: works, field, building, mending, home, care, journey, guard, learning, governing, rest')[0]!;
const ROUND = col('head', 'round'), TICK = col('head', 'tick'), SEED = col('head', 'seed'), NUMBER = col('head', 'last number of a load');
const BOOKS = cols('books', 'stock of 16 goods');
const T = {
  closed: col('track', 'closed until'), sets: col('track', 'sets'), crews: col('track', 'crews'), paths: col('track', 'paths a round'),
  possible: col('track', 'trips possible'), reserved: col('track', 'trips reserved'), left: col('track', 'trips left'),
  booked: cols('track', 'tonnes booked out, back'), gone: cols('track', 'tonnes left out, back'), payer: cols('track', 'trips waiting, by supply'),
  lost: col('track', 'days of its sets that are lost to this round'), owed: col('track', 'days of its sets that the next round still owes'),
};
const L = {
  good: col('load', 'good'), from: col('load', 'from'), to: col('load', 'to'), pin: col('load', 'pin'), rank: col('load', 'rank'), seat: col('load', 'for whom'),
  pledge: col('load', 'project or pledge'), state: col('load', 'state'), leg: col('load', 'leg now'), until: col('load', 'leaves it at tick'), legs: col('load', 'number of legs'),
  since: col('load', 'wanted since round'), number: col('load', 'its number in the order of booking'), kg: col('load', 'kg'), wanted: col('load', 'of these wanted'), offered: col('load', 'of these on offer'), way: cols('load', 'way, 3 stretches in a cell'),
};
const PLEDGE = { state: col('pledge', 'state'), amount: cols('pledge', "promised, reserved, sent, arrived, released, in the good's own unit") };
const P_RESERVED = 1, P_SENT = 2, P_ARRIVED = 3;

/** States of a load. All but the first have left the yard. Stopped: its way is shut, and `until` holds the ticks it still has to go on this leg. */
const WAITS = 1, GOES = 2, STOPPED = 3, SIDING = 4;

export interface NewLoad {
  good: number;
  from: number;
  to: number;
  kg: number;
  /** Stretches, in order. */
  way: readonly number[];
  /** The tick of this round at which it leaves. */
  pin: number;
  rank: number;
  /** Row of the pledge it answers, and one. Nought for none. */
  pledge?: number;
  /** The seat that sends it, and one. Nought for a council. */
  seat?: number;
}

/** Ticks since the first round opened. */
export const nowOf = (block: Block): number => at(block, ROUND, 0) * TICKS + at(block, TICK, 0);
/** How much of a good is a tonne. Goods are in kg; a thousand chips are two (invented). */
const perTonne = (good: number): number => (good === PLAIN_CHIPS || good === FINE_CHIPS ? 500_000 : 1000);
/** What a load weighs, in whole tonnes, rounded up. */
export const tonnes = (good: number, amount: number): number => { const per = perTonne(good); return Math.floor((amount + per - 1) / per); };

// ---- What is there

/** What a trip may still spend of a thing. All but food, medicine and fuel for a restart leave what the first ranks took last round, and a tenth. */
function free(game: Game, thing: number, urgent: boolean): number {
  const { block, world } = game, r = Math.floor(thing / THINGS), t = thing - r * THINGS;
  const there = t < PASSING ? world.gives[thing]! - at(block, RESERVED[t]!, r) - at(block, CHARGED[t]!, r) : freeStock(block, r, t - GOODS);
  if (urgent) return there;
  const aside = at(block, ASIDE[t]!, r);
  return there - aside - Math.floor(aside / 10);
}
/** Goods in the yard that nobody has been promised, without the reserve. */
export function freeStock(block: Block, region: number, good: number): number {
  const row = region * G + good;
  return Math.max(0, at(block, YARD, row) - at(block, PROMISED, row) - at(block, RESERVE, row));
}
/** Restart coal that no waiting trip counts on. */
function freeRestart(game: Game, home: number): number {
  let kg = at(game.block, RESTART, home);
  game.world.stretches.forEach((s, e) => { if (s.home === home) kg -= at(game.block, T.payer[FROM_RESTART]!, e) * (game.world.fares[e * PAYERS + FROM_RESTART]?.restart ?? 0); });
  return kg;
}

/** What the closing can hand out, by thing of each region: what the trips of the round have left. */
export function onHand(game: Game): Float64Array {
  return Float64Array.from({ length: game.world.regions.length * THINGS }, (_, thing) => {
    const left = free(game, thing, true);
    if (left < 0) throw new Stop(`trips took more of thing ${thing} than passes in a round`);
    return left;
  });
}

const open = (game: Game, e: number): boolean => at(game.block, T.closed, e) <= nowOf(game.block);
/** Trips that a stretch can make in so many days, less the set-days that are spoken for. */
function tripsIn(game: Game, e: number, left: number, owed: number): number {
  const { block } = game, { days, single } = game.world.stretches[e]!;
  return trips(single ?? false, at(block, T.paths, e), Math.max(0, at(block, T.sets, e) * left - owed), days, Math.floor(at(block, T.crews, e) * left / (2 * days + 1)));
}
/** Days of the round that are still to come. */
const daysLeft = (block: Block): number => DAYS - Math.floor(at(block, TICK, 0) * DAYS / TICKS);
/** Trips a stretch can still take on, in the days that are left. */
function freeTrips(game: Game, e: number): number {
  const { block } = game;
  if (!open(game, e)) return 0;
  const reserved = at(block, T.reserved, e), waiting = reserved - at(block, T.left, e);
  return Math.max(0, Math.min(at(block, T.possible, e) - reserved, tripsIn(game, e, daysLeft(block), 0) - waiting));
}

/** Opens the round for Transport: nothing is booked, and sets that are still out are missing. */
export function openTrips(game: Game): void {
  const { block, world } = game;
  world.stretches.forEach((_, e) => {
    const owed = at(block, T.owed, e), all = at(block, T.sets, e) * DAYS, lost = Math.min(owed, all);
    put(block, T.lost, e, lost);
    put(block, T.possible, e, tripsIn(game, e, DAYS, lost));
    put(block, T.owed, e, owed - lost);
    for (const c of [T.reserved, T.left, ...T.booked, ...T.gone, ...T.payer]) put(block, c, e, 0);
  });
  world.regions.forEach((_, r) => { for (const c of [...RESERVED, ...CHARGED]) put(block, c, r, 0); });
}

// ---- Reserving

/** Every cell a fare touches. Each comes once, so what is checked one by one holds for the whole. */
function each(fare: Fare, times: number, f: (region: number, thing: number, amount: number) => void): void {
  for (const [thing, amount] of fare.takes) { const r = Math.floor(thing / THINGS); f(r, thing - r * THINGS, amount * times); }
}
function hold(game: Game, fare: Fare, times: number): void {
  each(fare, times, (r, t, amount) => { if (t < PASSING) add(game.block, RESERVED[t]!, r, amount); else add(game.block, PROMISED, r * G + t - GOODS, amount); });
}
function affords(game: Game, e: number, payer: number, urgent: boolean): boolean {
  const fare = game.world.fares[e * PAYERS + payer];
  if (!fare) return false;
  let can = fare.restart === 0 || freeRestart(game, game.world.stretches[e]!.home) >= fare.restart;
  each(fare, 1, (r, t, amount) => { if (free(game, r * THINGS + t, urgent) < amount) can = false; });
  return can;
}

/** Trips that so much on a stretch needs, out and back counted once. */
const tripsFor = (block: Block, tonnage: typeof T.booked, e: number): number => Math.floor((Math.max(at(block, tonnage[0]!, e), at(block, tonnage[1]!, e)) + TRAIN - 1) / TRAIN);

/** The stretches of a way with the direction in which each is gone, or null when they do not join. */
function directions(game: Game, from: number, to: number, way: readonly number[]): (0 | 1)[] | null {
  const { graph } = game.world, out: (0 | 1)[] = [];
  let u = from;
  for (const e of way) {
    if (graph.a[e] === u) { out.push(0); u = graph.b[e]!; } else if (graph.b[e] === u) { out.push(1); u = graph.a[e]!; } else return null;
  }
  return u === to && way.length > 0 ? out : null;
}

/** Books one load whole, or says why not and changes nothing. */
export function reserve(game: Game, load: NewLoad): Reason | null {
  const { block, world } = game, { good, from, to, kg, way } = load;
  const ways = directions(game, from, to, way);
  if (!ways || from >= world.regions.length || to >= world.regions.length || !(kg > 0)) throw new Stop(`a load of good ${good} from ${from} to ${to} has no way`);
  const from_ = from * G + good, to_ = to * G + good;
  // Fuel for a place that has none may use what is kept for the first ranks, the restart fuel there, and current from the sender.
  const restart = good === COAL && at(block, YARD, to_) === 0, urgent = good === GRAIN || good === MEDICINE || restart;
  return attempt(block, () => {
    if (at(block, TICK, 0) >= TICKS) return REASONS[9];
    if (way.length > LEGS) return REASONS[5];
    if (!way.every((e) => open(game, e))) return REASONS[2];
    if (freeStock(block, from, good) < kg) return REASONS[1];
    // The goods first: a train cannot burn what it carries.
    add(block, PROMISED, from_, kg);
    const weight = tonnes(good, kg);
    for (let i = 0; i < way.length; i++) {
      const e = way[i]!;
      // Room before anything is written: a cell cannot hold what no stretch can carry.
      if (weight > (at(block, T.reserved, e) + freeTrips(game, e)) * TRAIN - at(block, T.booked[ways[i]!]!, e)) return REASONS[3];
      add(block, T.booked[ways[i]!]!, e, weight);
      for (let more = tripsFor(block, T.booked, e) - at(block, T.reserved, e); more > 0; more--) {
        let payer = 0;
        while (payer < (restart ? PAYERS : OWN) && !affords(game, e, payer, urgent)) payer++;
        if (payer === (restart ? PAYERS : OWN)) return REASONS[4];
        hold(game, world.fares[e * PAYERS + payer]!, 1);
        add(block, T.payer[payer]!, e, 1);
        add(block, T.reserved, e, 1);
      }
    }
    const row = takeRow(block, 'load');
    if (row < 0) return REASONS[6];
    const now = nowOf(block), wanted = Math.min(kg, at(block, WANTED, to_)), offered = Math.min(kg, at(block, OFFERED, from_));
    add(block, NUMBER, 0, 1);
    const pin = Math.max(now + 1, at(block, ROUND, 0) * TICKS + load.pin);
    for (const [c, value] of [
      [L.good, good], [L.from, from], [L.to, to], [L.pin, pin], [L.rank, load.rank], [L.seat, load.seat ?? 0], [L.pledge, load.pledge ?? 0], [L.state, WAITS], [L.legs, way.length],
      [L.since, wanted > 0 ? at(block, SINCE, to_) : 0], [L.kg, kg], [L.wanted, wanted], [L.offered, offered], [L.number, at(block, NUMBER, 0)],
    ] as const) put(block, c, row, value);
    way.forEach((e, i) => add(block, L.way[Math.floor(i / 3)]!, row, e * 1024 ** (i % 3)));
    add(block, WANTED, to_, -wanted);
    add(block, OFFERED, from_, -offered);
    if (at(block, WANTED, to_) === 0) { put(block, SINCE, to_, 0); put(block, WHY, to_, 0); }
    pledged(block, row, P_RESERVED, kg);
    return null;
  }) as Reason | null;
}

function pledged(block: Block, row: number, which: number, kg: number): void {
  const pledge = at(block, L.pledge, row) - 1;
  if (pledge >= 0 && at(block, PLEDGE.state, pledge) !== 0) add(block, PLEDGE.amount[which]!, pledge, kg);
}

/** The stretches of a load's way. */
export function wayOf(block: Block, row: number): number[] {
  return Array.from({ length: at(block, L.legs, row) }, (_, i) => Math.floor(at(block, L.way[Math.floor(i / 3)]!, row) / 1024 ** (i % 3)) % 1024);
}
const told = (game: Game, row: number) => ({
  good: at(game.block, L.good, row), from: game.world.places[at(game.block, L.from, row)]!, to: game.world.places[at(game.block, L.to, row)]!, kg: at(game.block, L.kg, row), pledge: at(game.block, L.pledge, row),
});

/** Gives back everything a load that has not left had reserved, and opens its want again at its old place in the queue. */
export function giveBack(game: Game, row: number, reason: Reason): void {
  const { block, world } = game, good = at(block, L.good, row), from = at(block, L.from, row), to = at(block, L.to, row), kg = at(block, L.kg, row);
  if (at(block, L.state, row) !== WAITS) throw new Stop(`load ${row} has left and cannot be given back`);
  const way = wayOf(block, row), ways = directions(game, from, to, way)!;
  way.forEach((e, i) => {
    add(block, T.booked[ways[i]!]!, e, -tonnes(good, kg));
    // The dearest supply is let go first.
    for (let less = at(block, T.reserved, e) - tripsFor(block, T.booked, e), payer = PAYERS - 1; less > 0; less--) {
      while (at(block, T.payer[payer]!, e) === 0) payer--;
      hold(game, world.fares[e * PAYERS + payer]!, -1);
      add(block, T.payer[payer]!, e, -1);
      add(block, T.reserved, e, -1);
    }
  });
  add(block, PROMISED, from * G + good, -kg);
  add(block, OFFERED, from * G + good, at(block, L.offered, row));
  const wanted = at(block, L.wanted, row), want = to * G + good;
  if (wanted > 0) {
    const since = at(block, L.since, row), other = at(block, SINCE, want);
    put(block, SINCE, want, at(block, WANTED, want) > 0 ? Math.min(since, other) : since);
    put(block, WHY, want, REASONS.indexOf(reason));
    add(block, WANTED, want, wanted);
  }
  pledged(block, row, P_RESERVED, -kg);
  game.events.push({ type: 'givenBack', ...told(game, row), reason });
  freeLoad(block, row);
  game.freed = true;
}

/** `head` keeps the highest number of a load in use, so a load that is given back leaves no trace. */
function freeLoad(block: Block, row: number): void {
  const last = at(block, L.number, row) === at(block, NUMBER, 0);
  freeRow(block, 'load', row);
  if (!last) return;
  let most = 0;
  for (let i = L.number.low; i < L.number.low + L.number.rows; i++) most = Math.max(most, block.cells[i]!);
  put(block, NUMBER, 0, most);
}

// ---- On the way

/** The load leaves. Every trip that it is the first to need is charged, once. */
function leave(game: Game, row: number): void {
  const { block, world, postings } = game, good = at(block, L.good, row), from = at(block, L.from, row), kg = at(block, L.kg, row), way = wayOf(block, row);
  const ways = directions(game, from, at(block, L.to, row), way)!, end = (at(block, ROUND, 0) + 1) * TICKS;
  let starts = nowOf(block);
  way.forEach((e, i) => {
    add(block, T.gone[ways[i]!]!, e, tonnes(good, kg));
    for (let more = tripsFor(block, T.gone, e) - at(block, T.left, e); more > 0; more--) {
      let payer = 0;
      while (at(block, T.payer[payer]!, e) === 0) payer++;
      const fare = world.fares[e * PAYERS + payer]!, id = `trip ${world.stretches[e]!.name} ${at(block, T.left, e)}`;
      hold(game, fare, -1);
      each(fare, 1, (r, t, amount) => {
        if (t >= PASSING) { postings.book(block, `${id} ${r} ${t}`, t - GOODS, { at: 'yard', row: r }, { at: 'used' }, amount); return; }
        add(block, CHARGED[t]!, r, amount);
        if (t < 8) add(block, USE, r * SIZE.C + t, amount);
      });
      if (fare.restart > 0) postings.book(block, `${id} restart`, COAL, { at: 'restart', row: world.stretches[e]!.home }, { at: 'used' }, fare.restart);
      add(block, T.payer[payer]!, e, -1);
      add(block, T.left, e, 1);
      // Days the set is still out when the round closes are missing in the next.
      const back = starts + ticksFor(2 * world.stretches[e]!.days + 1);
      if (back > end) add(block, T.owed, e, Math.floor(((back - end) * DAYS + TICKS - 1) / TICKS));
    }
    starts += ticksFor(world.stretches[e]!.days);
  });
  add(block, PROMISED, from * G + good, -kg);
  postings.book(block, `load ${row} leaves at ${nowOf(block)}`, good, { at: 'yard', row: from }, { at: 'way' }, kg);
  pledged(block, row, P_SENT, kg);
  put(block, L.state, row, GOES);
  put(block, L.leg, row, 0);
  put(block, L.until, row, nowOf(block) + ticksFor(world.stretches[way[0]!]!.days));
  game.events.push({ type: 'left', ...told(game, row) });
}

/** The load is there. When the yard is full it waits in a siding, and is still on the way. */
function arrive(game: Game, row: number): void {
  const { block, postings } = game, good = at(block, L.good, row), to = at(block, L.to, row), kg = at(block, L.kg, row);
  if (at(block, YARD, to * G + good) + kg > YARD.most) { put(block, L.state, row, SIDING); return; }
  postings.book(block, `load ${row} arrives at ${nowOf(block)}`, good, { at: 'way' }, { at: 'yard', row: to }, kg);
  pledged(block, row, P_ARRIVED, kg);
  game.events.push({ type: 'arrived', ...told(game, row) });
  freeLoad(block, row);
}

/** Moves the clock to a tick of this round, and every load with it. In one tick ways open first, then loads arrive, then loads leave. */
export function advanceLoads(game: Game, tick: number): void {
  const { block, world } = game, rows: number[] = [];
  for (let row = 0; row < L.state.rows; row++) if (block.cells[L.state.low + row] !== 0) rows.push(row);
  const state = (row: number) => at(block, L.state, row), until = (row: number) => at(block, L.until, row);
  for (let t = at(block, TICK, 0) + 1; t <= tick; t++) {
    put(block, TICK, 0, t);
    const now = nowOf(block);
    for (const row of rows) if (state(row) === STOPPED && ahead(block, row).every((e) => open(game, e))) {
      put(block, L.state, row, GOES);
      put(block, L.until, row, now + until(row));
      game.events.push({ type: 'goesOn', ...told(game, row) });
    }
    for (const row of rows) {
      if (state(row) === SIDING) arrive(game, row);
      if (state(row) !== GOES || until(row) !== now) continue;
      const leg = at(block, L.leg, row) + 1;
      if (leg === at(block, L.legs, row)) { arrive(game, row); continue; }
      put(block, L.leg, row, leg);
      put(block, L.until, row, now + ticksFor(world.stretches[wayOf(block, row)[leg]!]!.days));
    }
    for (const row of rows) if (state(row) === WAITS && at(block, L.pin, row) === now) leave(game, row);
  }
}

/** The stretches a load on its way still has before it, the one it is on among them. */
const ahead = (block: Block, row: number): number[] => wayOf(block, row).slice(at(block, L.leg, row));

/** Shuts a stretch until a tick, counted from the first round. Loads that wait for it are given back; loads that have it before them wait where they are. */
export function shut(game: Game, stretch: number, until: number): void {
  const { block } = game;
  let moving = false;
  for (let row = 0; row < L.state.rows && !moving; row++) { const state = at(block, L.state, row); moving = (state === GOES || state === STOPPED) && ahead(block, row).includes(stretch); }
  const before = moving ? setsOut(game) : null;
  put(block, T.closed, stretch, Math.max(until, at(block, T.closed, stretch)));
  for (let row = 0; row < L.state.rows; row++) {
    const state = at(block, L.state, row);
    if (state === WAITS && wayOf(block, row).includes(stretch)) giveBack(game, row, REASONS[2]);
    if (state !== GOES || !ahead(block, row).includes(stretch)) continue;
    put(block, L.state, row, STOPPED);
    put(block, L.until, row, at(block, L.until, row) - nowOf(block));
    game.events.push({ type: 'stopped', ...told(game, row) });
  }
  if (!before) return;
  // A set that stands with its load is missing for as long as it stands, in this round and in the next.
  const after = setsOut(game), days = (ticks: number) => Math.floor((ticks * DAYS + TICKS - 1) / TICKS);
  game.world.stretches.forEach((_, e) => {
    const here = days(Math.max(0, after.here[e]! - before.here[e]!)), later = days(Math.max(0, after.later[e]! - before.later[e]!));
    if (here > 0) { add(block, T.lost, e, here); put(block, T.possible, e, tripsIn(game, e, DAYS, at(block, T.lost, e))); }
    add(block, T.owed, e, later);
  });
}

/** By stretch, the ticks that the sets of loads on their way are still out: on the leg they are on until the round ends, and on every leg after it. */
function setsOut(game: Game): { here: Float64Array; later: Float64Array } {
  const { block, world } = game, now = nowOf(block), end = (at(block, ROUND, 0) + 1) * TICKS, E = world.stretches.length;
  const on: { way: 0 | 1; weight: number; here: number; later: number }[][] = Array.from({ length: E }, () => []);
  for (let row = 0; row < L.state.rows; row++) {
    const state = at(block, L.state, row);
    if (state !== GOES && state !== STOPPED) continue;
    const way = wayOf(block, row), ways = directions(game, at(block, L.from, row), at(block, L.to, row), way)!, leg = at(block, L.leg, row), weight = tonnes(at(block, L.good, row), at(block, L.kg, row));
    // A stopped load goes on when the last stretch before it opens, and then still has `until` ticks to go on this leg.
    let there = at(block, L.until, row);
    if (state === STOPPED) there += way.slice(leg).reduce((t, e) => Math.max(t, at(block, T.closed, e)), now);
    for (let i = leg; i < way.length; i++) {
      const e = way[i]!, { days } = world.stretches[e]!;
      if (i > leg) there += ticksFor(days);
      const back = there - ticksFor(days) + ticksFor(2 * days + 1);
      on[e]!.push({ way: ways[i]!, weight, here: i === leg ? Math.min(back, end) - now : 0, later: Math.max(0, back - end) });
    }
  }
  return { here: Float64Array.from(on, (loads) => byTrip(loads, (l) => l.here)), later: Float64Array.from(on, (loads) => byTrip(loads, (l) => l.later)) };
}
/** Adds up over trips and not over loads: those that share a train count once, with the longest of their times. */
function byTrip<T extends { way: 0 | 1; weight: number }>(loads: T[], ticks: (load: T) => number): number {
  const full = [0, 0];
  let trains = 0, all = 0;
  for (const load of loads.sort((a, b) => ticks(b) - ticks(a))) {
    full[load.way]! += load.weight;
    const more = Math.floor((Math.max(full[0]!, full[1]!) + TRAIN - 1) / TRAIN) - trains;
    trains += more;
    all += more * ticks(load);
  }
  return all;
}

/** The ticks of this round, after this one and up to another, at which a stretch opens again. */
export function reopenings(game: Game, tick: number): number[] {
  const { block, world } = game, opened = at(block, ROUND, 0) * TICKS, now = at(block, TICK, 0);
  return world.stretches.map((_, e) => at(block, T.closed, e) - opened).filter((t) => t > now && t <= tick && t < TICKS);
}

// ---- Who is served

/** The rank of a load: what it is for, and what is promised comes no later than third. */
export const rankOf = (game: Game, good: number, pledge: boolean): number => (pledge ? Math.min(3, game.world.ranks[good]!) : game.world.ranks[good]!);
/** Grams a head that a place lacks. */
export const needOf = (game: Game, region: number, kg: number): number => Math.floor(kg * 1000 / Math.max(1, peopleOf(game.block, region)));

/** The tick by which a good is needed: for bread the end of the first month its books do not cover, for all else the closing. */
export function dueOf(game: Game, region: number, good: number): number {
  const { block, world } = game, month = Math.floor(at(block, TICK, 0) / 200), monthly = good === GRAIN ? world.ration * peopleOf(block, region) : 0;
  if (monthly === 0) return TICKS;
  const have = Math.max(0, at(block, BOOKS[good]!, region) - at(block, RESERVE, region * G + good) - monthly * month);
  return Math.min(TICKS, 200 * (month + Math.floor(have / monthly) + 1));
}
/** The last tick at which a load can leave and still arrive in time. */
export const pinFor = (game: Game, way: readonly number[], due: number): number => due - way.reduce((n, e) => n + ticksFor(game.world.stretches[e]!.days), 0);

/** How much of a good still fits on each arc, in its own unit. */
export function roomOf(game: Game, good: number): Float64Array {
  const { block } = game, room = new Float64Array(2 * game.world.stretches.length);
  for (let e = 0; e < game.world.stretches.length; e++) {
    if (!open(game, e)) continue;
    const all = (at(block, T.reserved, e) + freeTrips(game, e)) * TRAIN;
    for (const way of [0, 1]) room[2 * e + way] = Math.min(MOST, Math.max(0, all - at(block, T.booked[way]!, e)) * perTonne(good));
  }
  return room;
}

/** More than all loads together can hold, and still counted exactly. */
const MOST = 9e15;

/** Books what a kind of carriage found, each load whole. */
function bookWays(game: Game, good: number, ways: readonly Way[]): void {
  const { block } = game;
  for (const w of ways) {
    const way = w.arcs.map((k) => k >> 1), want = w.to * G + good;
    const why = reserve(game, { good, from: w.from, to: w.to, kg: w.amount, way, pin: pinFor(game, way, dueOf(game, w.to, good)), rank: rankOf(game, good, false) });
    if (why && at(block, WANTED, want) > 0) put(block, WHY, want, REASONS.indexOf(why));
  }
}
function offers(game: Game, good: number): Float64Array {
  return Float64Array.from(game.world.places, (_, i) => (i < game.world.regions.length ? Math.min(at(game.block, OFFERED, i * G + good), freeStock(game.block, i, good)) : 0));
}
const turnOfPlaces = (game: Game): Int32Array => turnOf(game.world.places, at(game.block, SEED, 0), FOR_PLACES, at(game.block, ROUND, 0));

/** Books all open wants: medicine, then food, then every other good by rank. The opening does it, and tick 300 again. */
export function bookWants(game: Game): void {
  const { block, world } = game, R = world.regions.length, turn = turnOfPlaces(game), now = at(block, TICK, 0);
  // Whether a load is in time is a matter of ticks: each leg is rounded up, and nothing leaves before the next tick.
  const inTicks = { ...world.graph, days: Int32Array.from(world.stretches, (s) => ticksFor(s.days)) };
  const first = (good: number) => (good === MEDICINE ? 0 : good === GRAIN ? 1 : 2);
  const goods = Array.from({ length: G }, (_, good) => good).sort((a, b) => first(a) - first(b) || world.ranks[a]! - world.ranks[b]! || a - b);
  for (const good of goods) {
    const spare = offers(game, good), want = Float64Array.from(world.places, (_, i) => (i < R ? at(block, WANTED, i * G + good) : 0)), ways: Way[] = [];
    if (!want.some((x) => x > 0)) continue;
    for (let r = 0; r < R; r++) if (want[r]! > 0) put(block, WHY, r * G + good, 7);
    if (first(good) < 2) timely(inTicks, spare, want, roomOf(game, good), turn, Float64Array.from(want, (kg, r) => (kg > 0 ? dueOf(game, r, good) - now - 1 : 0)), ways);
    else near(world.graph, spare, want, roomOf(game, good), turn, ways);
    bookWays(game, good, ways);
  }
}

/** Freed room goes to the wants that stand open: by rank, need per head, waiting, a throw and the name. */
export function serveQueue(game: Game): void {
  const { block, world } = game, seed = at(block, SEED, 0), round = at(block, ROUND, 0);
  game.freed = false;
  const queue: { r: number; good: number; rank: number; need: number; since: number; luck: number; name: string }[] = [];
  world.regions.forEach(({ name }, r) => {
    for (let good = 0; good < G; good++) {
      const kg = at(block, WANTED, r * G + good);
      if (kg > 0) queue.push({ r, good, rank: rankOf(game, good, false), need: needOf(game, r, kg), since: at(block, SINCE, r * G + good), luck: chance(seed, FOR_WANTS, `${name} ${good}`, round), name });
    }
  });
  queue.sort((a, b) => a.rank - b.rank || b.need - a.need || a.since - b.since || a.luck - b.luck || (a.name < b.name ? -1 : a.name > b.name ? 1 : a.good - b.good));
  if (queue.length === 0) return;
  const turn = turnOfPlaces(game);
  for (const { r, good } of queue) {
    const want = new Float64Array(world.places.length), ways: Way[] = [];
    want[r] = at(block, WANTED, r * G + good);
    near(world.graph, offers(game, good), want, roomOf(game, good), turn, ways);
    bookWays(game, good, ways);
  }
}

/** The load that gives way to a more urgent one on a stretch: the least urgent that has not left, and of these the one that came last. Or -1. */
export function toPushOut(game: Game, stretch: number, rank: number): number {
  const { block } = game;
  let found = -1;
  for (let row = 0; row < L.state.rows; row++) {
    if (at(block, L.state, row) !== WAITS || at(block, L.rank, row) <= rank || !wayOf(block, row).includes(stretch)) continue;
    const worse = found < 0 ? 1 : at(block, L.rank, row) - at(block, L.rank, found) || at(block, L.number, row) - at(block, L.number, found);
    if (worse > 0) found = row;
  }
  return found;
}

/** Stops when the loads of a block that comes out of a save could not have been booked and moved in this world. */
export function checkLoads(game: Game): void {
  const { block, world } = game, now = nowOf(block), R = world.regions.length;
  for (let row = 0; row < L.state.rows; row++) {
    const f = (c: typeof L.state) => at(block, c, row), state = f(L.state);
    if (state === 0) continue;
    const way = wayOf(block, row), leg = f(L.leg), until = f(L.until);
    const sound = state <= SIDING && f(L.good) < G && f(L.from) < R && f(L.to) < R && f(L.kg) > 0 && way.length <= LEGS && leg < way.length && f(L.pledge) <= PLEDGE.state.rows
      && f(L.seat) <= world.seats.length && way.every((e) => e < world.stretches.length) && directions(game, f(L.from), f(L.to), way) !== null
      && (state !== WAITS || (leg === 0 && f(L.pin) > now)) && (state !== GOES || until > now);
    if (!sound) throw new Stop(`load ${row} has no such way, or no such place on it`);
  }
}
