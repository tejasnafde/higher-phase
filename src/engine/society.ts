// The step Judge of a living world, and its blows: councils, Congress, pledges, reaction, habits, machines, and trust last, because all the others give
// it causes (ENGINE.md sections 4 and 5). One real path through each.
import { type Ask, tasksOf } from './asks';
import { add, at, col, freeRow, put } from './block';
import { BUILD, COUNCIL, DAY, EVENTS, GRAIN_STORES, HABIT, HOMES, isLineOf, KINDS, KITCHENS, LAND, OFFICE, OFFICES, REACTION, TRUST } from './data';
import { placesOn, roomOnLine } from './journey';
import { aged, linesOf, meanTrust, officesAtFirst, regionsOf, ROUND_DAYS } from './life';
import { AGREED, DECLINED, OFFERED, SETTLED } from './pledge';
import { kind } from './post';
import { settingOf } from './settings';
import { type Done, E_ARMS, E_COMPELLED, E_FORCE, E_GROUND, E_OFFICE, E_POWERS, E_WRONG, homesOf, killed, PLACE_ROWS, SAY } from './systems';
import * as t from './tables';
import { A, C, CHOICE, COUNCILS, COUNTRY, G, HABITS, LOSS, LOT, lotRow, MANDATE, MEETING, PLEDGE, QUESTION, isOrdered, TOWN, TRUSTS, TURN, W } from './tables';
import { chance, mix } from './throws';
import { scale } from './whole';
import { shut, TICKS } from './trip';
import { type Game, GRAIN, peopleOf, SITE_GOODS } from './world';

const TELL = {
  lost: kind('V', 'S', 'blow', 'goods lost'), washed: kind('V', 'T', 'blow', 'track washed out'), dead: kind('V', 'P', 'blow', 'dead, sick'), broken: kind('V', 'B', 'blow', 'plant broken'), raid: kind('R', 'S', 'blow', 'goods through a door, raids'),
  turns: kind('C', 'Z', 'word', 'people who had a turn, each once; proposals decided; rounds recall was shut; tasks an office settled'),
  powers: kind('Q', 'Z', 'word', 'acts that compelled somebody, powers still open, powers ended wrongly, what is free, who took part'),
  pledges: kind('G', 'U', 'word', 'kept, broken'), argued: kind('O', 'U', 'word', 'an argument won fairly'), arms: kind('R', 'Z', 'word', 'arms, standing force, held ground'),
};
export const EVIDENCE = TELL;
/** Kinds of throw of this file. The first ones stand in throws.ts. */
const FLOOD = 11, HEAT = 12, SLIDE = 13, BREAK = 14, DRY = 15, LATE = 16;
/** Rows of `hit`. */
export const HIT_FLOOD = 0, HIT_HEAT = 1, HIT_DRY = 2;
/** Causes of `loss`, by number. */
export const CAUSES = ['a promise broken', 'an emergency power', 'work that was ordered', 'a longer day', 'people went without', 'a long or crushed way to work', 'persons held or killed', 'work that ended before there was other work'] as const;
const BROKEN = 0, POWERS = 1, ORDERED = 2, LONGER = 3, WITHOUT = 4, LONG_WAY = 5, PUT_OUT = 7;

// ---- Events

/** Nature is thrown for every place, and the losses are booked before anybody writes or plans. The roll belongs to the place's name, so nobody gains by loading again. */
export function blowsOf(game: Game): void {
  const { block, world, mail, events } = game, round = at(block, t.HEAD.round, 0), seed = at(block, t.HEAD.seed, 0), season = round % 4, regions = regionsOf(world), blows = settingOf(block, 'blows');
  const hit = (r: number, what: number, why: string, base: number, factor: number, size: number): boolean => {
    const odds = Math.min(EVENTS.most, Math.floor(Math.floor(base * factor / 1000) * (what === BREAK ? 1000 : blows) / 1000)), roll = chance(seed, what, world.places[r]!, round);
    const row = (round * world.regions.length * 8 + r * 8 + what - FLOOD) % t.RECEIPT.roll.rows;
    put(block, t.RECEIPT.roll, row, roll); put(block, t.RECEIPT.odds, row, odds); put(block, t.RECEIPT.base, row, base); put(block, t.RECEIPT.place, row, r); put(block, t.RECEIPT.round, row, round);
    if (roll < odds) { events.push({ type: 'blow', at: world.places[r]!, what: why, size }); return true; }
    return false;
  };
  for (const r of regions) {
    const place = world.life!.places[r]!;
    for (const kind of [HIT_HEAT, HIT_FLOOD]) put(block, t.HIT.size, r * 8 + kind, 0);
    // A weak monsoon lasts until the harvest it spoils is in.
    if (season === 1) put(block, t.HIT.size, r * 8 + HIT_DRY, hit(r, DRY, 'a dry season', EVENTS.dry, 1000, EVENTS.dryLoss) ? EVENTS.dryLoss : 0);
    if (season === 3) put(block, t.HIT.size, r * 8 + HIT_DRY, 0);
    // The monsoon is the second round of the year.
    if (season === 1 && at(block, t.HIT.size, r * 8 + HIT_DRY) === 0 && hit(r, FLOOD, 'flood', EVENTS.flood, place.flood, EVENTS.floodLoss)) {
      put(block, t.HIT.size, r * 8 + HIT_FLOOD, EVENTS.floodLoss);
      const row = r * G + GRAIN, open = Math.max(0, at(block, t.STOCK.yard, row) - linesOf(block, r, GRAIN_STORES).run * LAND.store);
      mail.send(TELL.lost, row, Math.floor(open * EVENTS.floodLoss / 1000));
      world.stretches.forEach((s, e) => { if ((s.a === world.places[r] || s.b === world.places[r]) && mix(seed, e, round) % 2 === 0) mail.send(TELL.washed, e, EVENTS.washTicks); });
    }
    const warmer = 1000 + Math.floor((at(block, t.SKIES.heat[0]!, 0) - 1_500_000) / 1000);
    if (season === 0 && hit(r, HEAT, 'heat on the wheat', EVENTS.heat, warmer, EVENTS.heatLoss)) put(block, t.HIT.size, r * 8 + HIT_HEAT, EVENTS.heatLoss);
    const danger = homesOf(block, r).endangered;
    if (season === 1 && danger > 0 && hit(r, SLIDE, 'landslide', EVENTS.slide, place.flood, 0)) mail.send(TELL.dead, r, Math.max(1, Math.floor(danger * EVENTS.killed[0]! / EVENTS.killed[1]!)));
    // Trains that do not leave: each line by its own name, told to the region that runs it.
    world.stretches.forEach((s, e) => { if (s.home === r && chance(seed, LATE, s.name, round) < Math.min(EVENTS.most, Math.floor(EVENTS.late * blows / 1000))) { events.push({ type: 'blow', at: world.places[r]!, what: `no trains on the ${s.name}`, size: EVENTS.lateTicks }); mail.send(TELL.washed, e, EVENTS.lateTicks); } });
    if (hit(r, BREAK, 'worn plant broke', EVENTS.breakdown, 1000, 100)) mail.send(TELL.broken, r, 100);
  }
}
/** Stores books what is lost: as far as the thing is there. Bands take grain by hidden doors, and that is lost to everybody else. */
export function lossesOf(game: Game): void {
  const { block, mail, postings, world } = game, round = at(block, t.HEAD.round, 0);
  for (const k of [TELL.lost, TELL.raid]) for (const m of mail.waiting(k)) {
    const { row, amount } = mail.use(m), kg = Math.max(0, Math.min(amount, at(block, t.STOCK.yard, row) - at(block, t.STOCK.promised, row) - at(block, t.STOCK.reserve, row)));
    postings.book(block, `${k} ${row} ${round}`, row % G, { at: 'yard', row: Math.floor(row / G) }, { at: 'lost' }, kg);
    if (k === TELL.lost && kg > 0) game.events.push({ type: 'lost', at: world.places[Math.floor(row / G)]!, good: row % G, kg });
  }
  // What a district keeps back when it does not trust: a fifth at most of what is above its own need, of grain and of what sites are made from. Its books
  // leave it out. Worked out from Trust as it stands.
  for (const r of regionsOf(world)) {
    const level = meanTrust(block, r), share = level >= TRUST.holdUnder ? 0 : Math.floor(TRUST.holdMost * (TRUST.holdUnder - level) / TRUST.holdUnder);
    const row = r * G + GRAIN, over = Math.max(0, at(block, t.STOCK.yard, row) - at(block, t.STOCK.promised, row) - at(block, t.STOCK.reserve, row) - 3 * world.ration * peopleOf(block, r));
    put(block, t.STOCK.kept, row, Math.floor(over * share / 1000));
    for (const g of SITE_GOODS) { const at_ = r * G + g; put(block, t.STOCK.kept, at_, Math.floor(Math.max(0, at(block, t.STOCK.yard, at_) - at(block, t.STOCK.promised, at_) - at(block, t.STOCK.reserve, at_)) * share / 1000)); }
  }
}
export function washed(game: Game): void {
  const { mail, block } = game;
  for (const m of mail.waiting(TELL.washed)) { const { row, amount } = mail.use(m); shut(game, row, at(block, t.HEAD.round, 0) * TICKS + amount); }
}
export function deadOf(game: Game): void {
  const { mail, block, world } = game;
  for (const r of regionsOf(world)) for (const c of t.LIVES) put(block, c, r, 0);
  for (const m of mail.waiting(TELL.dead)) { const { row, amount } = mail.use(m); killed(block, row, peopleOf(block, row, 0) + peopleOf(block, row, 2) > 0 ? TOWN : COUNTRY, amount); }
}
export function brokenOf(game: Game): void {
  const { mail, block } = game;
  for (const m of mail.waiting(TELL.broken)) {
    const { row: r, amount } = mail.use(m);
    // The most worn lot of the place.
    let worst = -1;
    for (let k = 0; k < W; k++) for (let p = 0; p < t.LOTS; p++) { const row = lotRow(r, k, p); if (KINDS[k]!.parts > 0 && at(block, LOT.running, row) > 0 && (worst < 0 || at(block, LOT.repair, row) < at(block, LOT.repair, worst))) worst = row; }
    if (worst >= 0) put(block, LOT.repair, worst, Math.max(0, at(block, LOT.repair, worst) - amount));
  }
}
/** What a band does at the opening. It eats from its own stores. */
export function raidsOf(game: Game): void {
  const { block, world, mail } = game;
  for (const r of regionsOf(world)) {
    const core = at(block, t.BAND.core, r), row = r * G + GRAIN, kg = Math.min(core * REACTION.door, Math.floor(at(block, t.STOCK.yard, row) / 1000));
    if (core > 0 && kg > 0) { mail.send(TELL.raid, row, kg); put(block, t.BAND.stores, r, at(block, t.BAND.stores, r) + kg); }
  }
}

// ---- Judge

const askOf = (done: Done, r: number, name: string): Ask | undefined => done.closing.asks.find((a) => a.r === r && a.name === name);

/** Councils. People settle the tasks they had hours for, and the office settles the rest. Offices harden where checks are missing and reverse where they are not. */
export function councilsOf(game: Game, done: Done): void {
  const { block, world, mail } = game, round = at(block, t.HEAD.round, 0);
  for (const r of regionsOf(world)) {
    const ask = askOf(done, r, 'council tasks'), tasks = tasksOf(game, r), settled = Math.min(tasks, ask?.got ?? 0), office = tasks - settled;
    put(block, COUNCILS.tasks, r, tasks); put(block, COUNCILS.people, r, settled); put(block, COUNCILS.office, r, office);
    put(block, COUNCILS.each, r, ask?.work ? ask.work.reduce((a, b) => a + b, 0) : 0);
    // Office work that was done, against what is needed: as much for each person as on the first day.
    const needed = Math.floor(officesAtFirst(world.life!.places[r]!) * ROUND_DAYS * peopleOf(block, r) / world.regions[r]!.people), did = done.closing.asks.find((a) => a.r === r && a.sys === 'W' && a.row === OFFICES)?.got ?? 0;
    put(block, COUNCILS.work, r, needed === 0 ? 1000 : Math.min(1000, Math.floor(did * 1000 / needed)));
    const checks = at(block, COUNCILS.checks, r), missing = [0, 1, 2, 3, 4, 5, 6].filter((i) => ((checks >> i) & 1) === 0).length, step = at(block, COUNCILS.step, r);
    put(block, COUNCILS.step, r, office > settled && missing > 2 ? Math.min(5, step + 1) : Math.max(0, step - 1));
    put(block, COUNCILS.captured, r, at(block, COUNCILS.step, r) >= 5 ? 1 : 0);
    put(block, COUNCILS.quiet, r, office === 0 ? Math.min(1000, at(block, COUNCILS.quiet, r) + 1) : 0);
    for (let g = 0; g < C; g++) {
      const row = r * C + g, adults = aged(block, r, g, DAY.grown, A);
      if (round % 4 === 0) for (const c of [TURN.had, TURN.made, TURN.decided]) put(block, c, row, 0);
      // Where posts go round, those who have had no turn this year sit first.
      const came = Math.min(adults, Math.floor((ask?.work?.[g] ?? 0) * settled / COUNCIL.meets)), fresh = (checks & 2) !== 0 ? Math.min(came, adults - Math.min(adults, at(block, TURN.had, row))) : at(block, TURN.had, row) === 0 ? came : 0;
      put(block, TURN.sitting, row, came); put(block, TURN.had, row, Math.min(adults, at(block, TURN.had, row) + fresh));
      if (came > 0) { add(block, TURN.made, row, settled); add(block, TURN.decided, row, settled); }
      put(block, TURN.shut, row, (checks & 1) === 0 ? 1 : 0);
      [at(block, TURN.had, row), at(block, TURN.decided, row), at(block, TURN.shut, row)].forEach((n, i) => mail.send(TELL.turns, row * 4 + i, n));
    }
    mail.send(TELL.turns, WORLD_ROWS + r * PLACE_ROWS + E_OFFICE, office);
  }
}

/** Congress. Powers end on their day, and an order in force compels somebody. */
export function congressOf(game: Game): void {
  const { block, world, mail } = game, round = at(block, t.HEAD.round, 0), open = new Float64Array(world.regions.length), wrong = new Float64Array(world.regions.length);
  for (let row = 0; row < MANDATE.which.rows; row++) {
    if (at(block, MANDATE.which, row) === 0) continue;
    const r = at(block, MANDATE.where, row);
    if (at(block, MANDATE.until, row) > round + 1) { open[r]!++; continue; }
    if (at(block, MANDATE.done, row) === 0) wrong[r]!++;
    freeRow(block, 'mandate', row);
  }
  for (const r of regionsOf(world)) {
    let orders = open[r]!;
    for (let k = 0; k < W; k++) if (isOrdered(at(block, CHOICE.value, r * t.O + k))) orders++;
    for (const [e, n] of [[E_COMPELLED, orders], [E_POWERS, open[r]!], [E_WRONG, wrong[r]!]] as const) mail.send(TELL.powers, r * PLACE_ROWS + e, n);
  }
  worldWords(game);
}

/** What Congress says of the world: the needs that are free, the seats that take part, and those whose councils are captured. */
export const WORLD_ROWS = 1_000_000;
function worldWords(game: Game): void {
  const { block, world, mail } = game, taking = world.seats.filter((_, s) => at(block, TAKES_PART, s) === 1).length;
  const captured = world.seats.filter((s) => s.regions.length > 0 && s.regions.every((r) => at(block, COUNCILS.captured, r) === 1)).length;
  [at(block, t.RULE, 0), taking, captured].forEach((n, i) => mail.send(TELL.powers, WORLD_ROWS + i, n));
}
const TAKES_PART = col('seat', 'takes part');

/** Pledges. Kept when all has arrived by its day. What is late has one round of grace, and then the promise is broken. */
export function pledgesOf(game: Game): void {
  const { block, mail } = game, now = (at(block, t.HEAD.round, 0) + 1) * TICKS, [promised, , sent, arrived] = PLEDGE.amount;
  for (let row = 0; row < PLEDGE.state.rows; row++) {
    const state = at(block, PLEDGE.state, row);
    if (state === 0 || at(block, PLEDGE.due, row) > now) continue;
    if (state === OFFERED || state === DECLINED) { freeRow(block, 'pledge', row); continue; }
    if (state !== AGREED) { if (at(block, sent!, row) === at(block, arrived!, row)) freeRow(block, 'pledge', row); continue; }
    const kept = at(block, arrived!, row) >= at(block, promised!, row);
    if (!kept && at(block, PLEDGE.due, row) + TICKS > now) continue;
    add(block, t.WORDS_KEPT[kept ? 0 : 1]!, at(block, PLEDGE.giver, row) * 16 + at(block, PLEDGE.receiver, row), 1);
    mail.send(TELL.pledges, at(block, PLEDGE.to, row) * 2 + (kept ? 0 : 1), 1);
    put(block, PLEDGE.state, row, SETTLED);
  }
}

/** Reaction. Open losses are what a band can recruit from, its stores what it can feed. Two quiet rounds with a guard, and a part of the core hands in its arms. */
export function reactionOf(game: Game, done: Done): void {
  const { block, world, mail } = game, round = at(block, t.HEAD.round, 0);
  for (const r of regionsOf(world)) {
    const row = r * 10, core = at(block, t.BAND.core, r), guards = askOf(done, r, 'guards')?.got ?? 0, now = at(block, t.FOLLOWER, row);
    let open = 0;
    for (let g = 0; g < C; g++) { let taken = 0; for (let c = 0; c < 8; c++) taken += at(block, LOSS.taken, (r * C + g) * 8 + c); open += Math.floor(peopleOf(block, r, g) * Math.min(1000, taken) / 1000); }
    const feeds = Math.floor(at(block, t.BAND.stores, r) * 100 / REACTION.feeds), joined = core === 0 ? 0 : Math.max(0, Math.min(scale(Math.floor(open / REACTION.recruit), settingOf(block, 'reaction')), feeds - now));
    const next = core === 0 || feeds < now ? Math.floor(now * (REACTION.losesAt - 1) / REACTION.losesAt) : now + joined;
    put(block, t.FOLLOWER, row, next);
    put(block, t.BAND.stores, r, Math.max(0, at(block, t.BAND.stores, r) - Math.floor((next + core) * REACTION.feeds / 100)));
    const quiet = open * 20 < peopleOf(block, r) && guards > 0;
    if (quiet && at(block, t.BAND.state, r) !== 0) { put(block, t.BAND.state, r, 0); put(block, t.BAND.since, r, round); }
    if (!quiet && at(block, t.BAND.state, r) === 0) { put(block, t.BAND.state, r, 1); put(block, t.BAND.since, r, round); }
    if (quiet && round - at(block, t.BAND.since, r) >= REACTION.won) { const left = Math.floor(core * (REACTION.losesAt - 1) / REACTION.losesAt); put(block, t.BAND.core, r, left); put(block, t.BAND.arms, r, left); }
    put(block, t.BAND.militia, r, guards);
    for (const [e, n] of [[E_ARMS, at(block, t.BAND.arms, r)], [E_FORCE, 0], [E_GROUND, next > core * 100 && !quiet ? 1 : 0]] as const) mail.send(TELL.arms, r * PLACE_ROWS + e, n);
  }
}

/** Habits. Sharing the housework is argued where common kitchens stand as means and example, and closes after its rounds. Without them it slides back. */
export function habitsOf(game: Game, done: Done): void {
  const { block, world, mail } = game, round = at(block, t.HEAD.round, 0);
  for (const r of regionsOf(world)) {
    const row = r * 6, step = at(block, HABITS.step, row), people = Math.max(1, peopleOf(block, r));
    const served = Math.floor((done.closing.asks.find((a) => a.r === r && a.sys === 'W' && a.row === KITCHENS)?.got ?? 0) * KINDS[KITCHENS]!.serves! / ROUND_DAYS), means = Math.floor(served * 1000 / people) >= HABIT.means * (step + 1);
    put(block, QUESTION.means, r * 2, means ? 1 : 0);
    if (step >= 3) continue;
    if (!means) { put(block, QUESTION.due, r * 2, 0); continue; }
    const due = at(block, QUESTION.due, r * 2);
    if (due === 0) { put(block, QUESTION.due, r * 2, round + (HABIT.rounds as readonly number[])[step]! + 1); continue; }
    if (round + 1 < due) continue;
    put(block, HABITS.step, row, step + 1); put(block, HABITS.said, row, step + 1); put(block, HABITS.since, row, round); put(block, QUESTION.due, r * 2, 0);
    mail.send(TELL.argued, r, 1);
  }
}

/** Machines. Drafts spread where there is light, and skill by hand fades without practice. Robots go to the kind with the most hands missing. */
export function machinesOf(game: Game, done: Done): void {
  const { block, world, mail } = game;
  const built = new Map(mail.waiting(SAY.robots).map((m) => { const { row, amount } = mail.use(m); return [row, amount] as const; }));
  for (const r of regionsOf(world)) {
    const light = askOf(done, r, 'light and heat'), use = t.MACHINE.use[1]!, now = at(block, use, r);
    if (light && light.got === light.claim.units) put(block, use, r, Math.min(1000, now + OFFICE.grows));
    put(block, t.MACHINE.skill, r, now > 750 ? Math.max(OFFICE.floor, at(block, t.MACHINE.skill, r) - OFFICE.fade) : at(block, t.MACHINE.skill, r));
    if (built.has(r)) add(block, t.ROBOTS, r * W + OFFICES, built.get(r)!);
  }
}

/** Persons who use one line of something new: who is served, who lives there, who rides there, or who works there. */
const usersOf = (k: number): number => (k === HOMES ? BUILD.flats : isLineOf(k) ? roomOnLine(k, placesOn(k)) : KINDS[k]?.serves ?? KINDS[k]?.staff ?? 0);

/** Trust, last. What was taken and what was given back, by cause, and never more in a round than the limits. */
export function trustOf(game: Game, done: Done): void {
  const { block, world, mail, events } = game, round = at(block, t.HEAD.round, 0);
  const hungry = new Float64Array(world.regions.length * C);
  for (const m of mail.waiting(SAY.without)) { const { row, amount } = mail.use(m); hungry[row]! += amount; }
  const kept = new Map<number, number>();
  for (const m of mail.waiting(TELL.pledges)) { const { row, amount } = mail.use(m); kept.set(row, (kept.get(row) ?? 0) + amount); }
  const argued = mail.waiting(TELL.argued).map((m) => mail.use(m).row), opened = new Map<number, number[]>(), reached = new Float64Array(world.regions.length);
  for (const m of mail.waiting(SAY.open)) { const { row, amount } = mail.use(m), r = Math.floor(row / 100), k = row % 100; opened.set(r, [...(opened.get(r) ?? []), k]); reached[r]! += amount * usersOf(k); }
  const held = new Set<number>();
  for (let row = 0; row < MANDATE.which.rows; row++) if (at(block, MANDATE.which, row) !== 0) held.add(at(block, MANDATE.where, row));

  for (const r of regionsOf(world)) {
    let orders = 0, longest = 0;
    for (let k = 0; k < W; k++) if (isOrdered(at(block, CHOICE.value, r * t.O + k))) orders++;
    const ways = done.closing.ways[r]!, over = ways.over.reduce((a, b) => a + b, 0), crushed = ways.crushed.reduce((a, b) => a + b, 0), work = ways.workers.reduce((a, b) => a + b, 0), met = at(block, MEETING.state, r) === 1;
    const days = Array.from({ length: C }, (_, g) => { const adults = aged(block, r, g, DAY.grown, A) * ROUND_DAYS; return adults === 0 ? 0 : Math.floor(t.USE.slice(0, 8).reduce((n, c) => n + at(block, c, r * C + g), 0) / adults); });
    longest = Math.max(...days);
    // A meeting's word is kept when what it was about stands, and the longest day did not grow.
    const about = at(block, MEETING.about, r) - 1, done_ = met && (opened.get(r) ?? []).includes(about), broke = met && !done_ && round + 1 >= at(block, MEETING.due, r);
    if (done_ || broke) put(block, MEETING.state, r, 0);
    let biggest = 0, why = '', all = 0;
    for (let g = 0; g < C; g++) {
      const row = r * C + g, people = peopleOf(block, r, g);
      if (people === 0) continue;
      const lost: [number, number][] = [
        [BROKEN, ((kept.get(r * 2 + 1) ?? 0) > 0 || broke ? TRUST.broken : 0)], [POWERS, held.has(r) ? TRUST.power : 0], [ORDERED, orders > 0 ? TRUST.order + TRUST.shift : 0],
        [LONGER, !met && days[g]! > at(block, t.BASE[1]!, row) + TRUST.longerBy ? TRUST.longer : 0], [WITHOUT, hungry[row]! * 100 > people ? TRUST.without : 0],
        [PUT_OUT, at(block, t.PUT_OUT, r) * 100 > peopleOf(block, r) ? TRUST.putOut : 0],
        [LONG_WAY, at(block, LOSS.round, row * 8 + LONG_WAY) !== round ? (over * 10 > work ? TRUST.journey : 0) + (crushed * 10 > work ? TRUST.crushed : 0) : 0],
      ];
      let down = 0, up = ((kept.get(r * 2) ?? 0) > 0 ? TRUST.kept : 0) + Math.min(TRUST.inUse, Math.floor(TRUST.inUse * TRUST.heard * reached[r]! / peopleOf(block, r))) + (done_ && longest <= at(block, MEETING.before, r) ? TRUST.word : 0) + (argued.includes(r) ? TRUST.kept : 0);
      if (round % 4 === 3 && days[g]! + TRUST.longerBy <= at(block, t.BASE[1]!, row)) up += TRUST.lighter;
      for (const [cause, n] of lost) {
        const place = row * 8 + cause, before = at(block, LOSS.taken, place);
        // Each cause is charged while it is new, or goes on for orders and hunger. When it has ended, half of what it took comes back once.
        const now = before === 0 || cause === POWERS || cause === ORDERED || cause === WITHOUT || cause === PUT_OUT ? n : 0;
        if (n === 0 && before > 0) { up += Math.floor(before / 2); put(block, LOSS.taken, place, 0); continue; }
        if (now === 0) continue;
        down += now;
        put(block, LOSS.taken, place, Math.min(1000, before + now)); put(block, LOSS.round, place, round);
        if (now > biggest) { biggest = now; why = CAUSES[cause]!; }
      }
      const level = at(block, TRUSTS, row), next = Math.max(0, Math.min(1000, level + Math.min(TRUST.up, up) - Math.min(TRUST.down, down)));
      put(block, TRUSTS, row, next);
      all += (next - level) * people;
    }
    const change = Math.floor(Math.abs(all) / Math.max(1, peopleOf(block, r)));
    if (change > 0) events.push({ type: 'trust', at: world.places[r]!, why: all < 0 ? why : (opened.get(r) ?? []).length > 0 ? 'something is in use' : 'causes have ended', change: all < 0 ? -change : change });
  }
}
