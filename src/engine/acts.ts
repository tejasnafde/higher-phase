// What seats do. All acts of a turn stand in one order that hangs on nothing but what they are and who sent them (ENGINE.md section 4, "Turns, saves and
// peers", 3). Who sent first and who sits where in the lobby play no part.
import { add, at, attempt, col, cols, inUse, put, takeRow } from './block';
import { reach, wayTo } from './carriage';
import { SIZE } from './layout';
import { dueOf, giveBack, needOf, nowOf, pinFor, rankOf, REASONS, reserve, roomOf, serveQueue, TICKS, toPushOut } from './trip';
import { FOR_ACTS, FOR_PLACES, keyOf, mix, turnOf } from './throws';
import { CONTROLS, type Game } from './world';

/** One thing a seat asks for. Places and seats go by name. */
export type Part =
  /** A load out of a region of one's own, by the shortest way with room. With a pledge, its row. */
  | { type: 'send'; good: number; from: string; to: string; kg: number; pledge?: number }
  /** A promise to another seat: this much, to be sent once it has said yes. */
  | { type: 'offer'; to: string; good: number; from: string; at: string; kg: number }
  | { type: 'answer'; pledge: number; yes: boolean }
  /** An emergency power, with an end. */
  | { type: 'mandate'; which: number; at: string; rounds: number; task: number }
  | { type: 'ready'; on: boolean }
  | { type: 'speed'; speed: number }
  | { type: 'control'; seat: string; control: (typeof CONTROLS)[number] };

/** What one seat does at once: whole, or not at all. `n` is the seat's own number for it, and no two of a seat in one turn are alike. */
export interface Act { seat: number; n: number; parts: Part[] }

/** Ticks in a turn, at most. */
export const FASTEST = 16;

const WANTED = col('want', 'still wanted, kg'), ROUND = col('head', 'round'), SEED = col('head', 'seed'), SPEED = col('head', 'speed'), ACCEPTED = col('head', 'commands accepted');
const CLOSED = col('track', 'closed until');
const PLAYS = col('seat', 'who plays it'), READY = col('seat', 'ready');
const P = {
  giver: col('pledge', 'giver'), receiver: col('pledge', 'receiver'), from: col('pledge', 'from region'), to: col('pledge', 'to region'), what: col('pledge', 'what'), signed: col('pledge', 'signatures as bits'), state: col('pledge', 'state'),
  month: col('pledge', 'for which month'), due: col('pledge', 'due'), amount: cols('pledge', "promised, reserved, sent, arrived, released, in the good's own unit"),
};
const M = { which: inUse('mandate'), where: col('mandate', 'where'), since: col('mandate', 'since'), until: col('mandate', 'until'), by: col('mandate', 'asked by'), task: col('mandate', 'task') };

/** States of a pledge. */
export const OFFERED = 1, AGREED = 2, DECLINED = 3;

interface Key { act: Act; rank: number; need: number; luck: number; name: string }

/** Puts the acts of a turn in their one order: rank, need per head, a throw by seat, number and round, then the seat's name and the number. */
export function ordered(game: Game, acts: readonly Act[]): Act[] {
  const { block, world } = game, seed = at(block, SEED, 0), round = at(block, ROUND, 0);
  const keys = acts.map((act): Key => {
    const name = world.seats[act.seat]?.name ?? '';
    // One key for a joint act, from its least urgent part.
    let rank = -1, need = 0;
    for (const part of act.parts) {
      const [r, n] = urgency(game, part);
      if (r > rank) { rank = r; need = n; } else if (r === rank) need = Math.min(need, n);
    }
    return { act, rank, need, luck: mix(seed, FOR_ACTS, keyOf(name), act.n, round), name };
  });
  keys.sort((a, b) => a.rank - b.rank || b.need - a.need || a.luck - b.luck || (a.name < b.name ? -1 : a.name > b.name ? 1 : a.act.n - b.act.n));
  return keys.map((k) => k.act);
}

/** Rank and need per head of a part. What moves no goods goes first and takes nothing from anybody. */
function urgency(game: Game, part: Part): [rank: number, need: number] {
  if (part.type !== 'send') return [0, 0];
  const to = game.world.places.indexOf(part.to);
  if (to < 0 || to >= game.world.regions.length || !isGood(part.good)) return [0, 0]; // refused when it is heard
  return [rankOf(game, part.good, isPledge(part.pledge)), needOf(game, to, at(game.block, WANTED, to * SIZE.G + part.good))];
}

/** Works the acts of one turn. A refused act changes nothing, and its seat is told why. */
export function playActs(game: Game, acts: readonly Act[]): void {
  const { block, world, events } = game, heard = new Set<string>(), said: Record<string, string> = {}, torn = new Set<string>();
  // Two different acts under one number: neither is done, or the order of the packets would choose.
  for (const act of acts) { const id = `${act.seat} ${act.n}`, parts = JSON.stringify(act.parts); if ((said[id] ??= parts) !== parts) torn.add(id); }
  for (const act of ordered(game, acts)) {
    const seat = world.seats[act.seat], mark = events.length, id = `${act.seat} ${act.n}`;
    let why: string | null;
    if (!seat || !Number.isSafeInteger(act.n) || act.parts.length === 0) why = 'nobody can do this';
    else if (torn.has(id)) why = 'two different acts have this number';
    else if (heard.has(id)) why = 'sent twice';
    else {
      heard.add(id);
      why = attempt(block, () => { for (const part of act.parts) { const no = play(game, act.seat, part); if (no !== null) return no; } return null; });
    }
    if (why !== null) {
      events.length = mark;
      game.freed = false;
      events.push({ type: 'refused', seat: seat?.name ?? '', n: act.n, reason: why });
      continue;
    }
    add(block, ACCEPTED, 0, 1);
    // Room that came free goes to the standing queue before the next act is heard.
    if (game.freed) serveQueue(game);
  }
}

const whole = (x: number, least: number, most: number): boolean => Number.isSafeInteger(x) && x >= least && x <= most;
const isGood = (good: number): boolean => whole(good, 0, SIZE.G - 1);
const isPledge = (row: number | undefined): row is number => row !== undefined && whole(row, 0, P.state.rows - 1);

/** One part. Says why not, and may then leave things half done: `attempt` puts them back. */
function play(game: Game, seat: number, part: Part): string | null {
  const { block, world } = game, regions = world.regions.length;
  const region = (name: string) => { const r = world.places.indexOf(name); return r < regions ? r : -1; };
  switch (part.type) {
    case 'send': {
      const from = region(part.from), to = region(part.to);
      if (from < 0 || to < 0 || from === to || !isGood(part.good) || !whole(part.kg, 1, 2e12)) return 'there is no such load';
      if (world.seatOf[from] !== seat) return 'this region is not yours';
      let pledge = 0;
      if (part.pledge !== undefined) {
        const row = part.pledge;
        if (!isPledge(row) || at(block, P.state, row) !== AGREED || at(block, P.giver, row) !== seat || at(block, P.what, row) !== part.good) return 'there is no such pledge';
        if (at(block, P.from, row) !== from || at(block, P.to, row) !== to) return 'the pledge names another way';
        if (at(block, P.amount[0]!, row) < at(block, P.amount[1]!, row) + part.kg) return 'more than was promised';
        pledge = row + 1;
      }
      return send(game, { good: part.good, from, to, kg: part.kg, pledge, seat: seat + 1, rank: rankOf(game, part.good, pledge !== 0) });
    }
    case 'offer': {
      const to = world.seats.findIndex((s) => s.name === part.to), from = region(part.from), where = region(part.at);
      // It is promised to the seat where it arrives, so that nobody can keep a promise by sending to himself.
      if (to < 0 || to === seat || from < 0 || where < 0 || world.seatOf[where] !== to || !isGood(part.good) || !whole(part.kg, 1, 2e12)) return 'there is no such offer';
      if (world.seatOf[from] !== seat) return 'this region is not yours';
      const row = takeRow(block, 'pledge');
      if (row < 0) return 'too many pledges';
      for (const [c, value] of [[P.state, OFFERED], [P.giver, seat], [P.receiver, to], [P.from, from], [P.to, where], [P.what, part.good], [P.signed, 1], [P.month, at(block, ROUND, 0)], [P.due, (at(block, ROUND, 0) + 1) * TICKS], [P.amount[0]!, part.kg]] as const) put(block, c, row, value);
      return null;
    }
    case 'answer': {
      if (!whole(part.pledge, 0, P.state.rows - 1) || at(block, P.state, part.pledge) !== OFFERED || at(block, P.receiver, part.pledge) !== seat) return 'there is no such offer';
      put(block, P.state, part.pledge, part.yes ? AGREED : DECLINED);
      if (part.yes) put(block, P.signed, part.pledge, 3);
      return null;
    }
    case 'mandate': {
      const where = region(part.at);
      if (where < 0 || !whole(part.which, 1, 1e9) || !whole(part.rounds, 1, 160) || !whole(part.task, 0, 1e9)) return 'there is no such power';
      const row = takeRow(block, 'mandate');
      if (row < 0) return 'too many powers';
      for (const [c, value] of [[M.which, part.which], [M.where, where], [M.since, at(block, ROUND, 0)], [M.until, at(block, ROUND, 0) + part.rounds], [M.by, seat], [M.task, part.task]] as const) put(block, c, row, value);
      return null;
    }
    case 'ready':
      put(block, READY, seat, part.on ? 1 : 0);
      return null;
    case 'speed':
      if (!whole(part.speed, 0, FASTEST)) return 'there is no such speed';
      put(block, SPEED, 0, part.speed);
      return null;
    case 'control': {
      const other = world.seats.findIndex((s) => s.name === part.seat), control = CONTROLS.indexOf(part.control);
      if (other < 0 || control < 0) return 'there is no such seat';
      put(block, PLAYS, other, control);
      return null;
    }
    default:
      return 'nobody can do this';
  }
}

/**
 * Books a load by the shortest way with room. Where there is none, loads of a lower rank that have not left give way, the least urgent first, and go back
 * to the queue at their old place. Loads that have left are never changed.
 */
function send(game: Game, load: { good: number; from: number; to: number; kg: number; pledge: number; seat: number; rank: number }): string | null {
  const { block, world } = game, { graph } = world;
  const turn = turnOf(world.places, at(block, SEED, 0), FOR_PLACES, at(block, ROUND, 0)), days = new Float64Array(graph.N), by = new Int32Array(graph.N);
  reach(graph, load.from, roomOf(game, load.good), load.kg, turn, days, by);
  if (days[load.to] === Infinity) {
    // The shortest way that is open, full or not.
    const isOpen = Float64Array.from({ length: 2 * graph.E }, (_, k) => (at(block, CLOSED, k >> 1) > nowOf(block) ? 0 : 1));
    reach(graph, load.from, isOpen, 1, turn, days, by);
    if (days[load.to] === Infinity) return REASONS[2];
  }
  const arcs = wayTo(graph, load.from, load.to, by), way = arcs.map((k) => k >> 1), pin = pinFor(game, way, dueOf(game, load.to, load.good));
  for (;;) {
    const why = reserve(game, { ...load, way, pin });
    if (why !== REASONS[3]) return why;
    const room = roomOf(game, load.good), full = arcs.find((k) => room[k]! < load.kg)!;
    const other = toPushOut(game, full >> 1, load.rank);
    if (other < 0) return why;
    giveBack(game, other, REASONS[8]);
  }
}
