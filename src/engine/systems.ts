// What becomes of a closing in goods, plant, land, hours and people: the steps Post and Live of a living world (ENGINE.md section 4 and 5). Each system
// writes its own tables. What it must tell another goes by a message, or is read from the claims that were granted.
import type { Ask, Closing } from './asks';
import { BUILDING, children, endingOf, FIELD, GOVERNING, GUARD, JOURNEY, LEARNING, nameOf, postsOf, REST, siteOf, staffOf, STOPPED, WORKS } from './asks';
import { add, at, type Block, type Col, cols, freeRow, put } from './block';
import {
  BUILD, BUILDERS, CLINICS, CROP_LIST, DAY, FARMING, FORESTRY, GRAIN_STORES, GROUNDS, GUARDS, HOMES, isLineOf, isNeedless, KINDS, LAND, LEARN, NEED, OFFICES, PEOPLE, POWER, POWER_STORES, ROBOT_WORKS, SCHOOLS, SERVICES, SKY, TOOLS, TRIP, WATERWORKS, WAYS,
} from './data';
import { overLimit } from './goals';
import { groundOf, fieldsUnder } from './ground';
import { placesOn } from './journey';
import { aged, comeOf, crewOf, keptForWork, linesOf, regionsOf, ROUND_DAYS, spread, tradesOf } from './life';
import { lookingOf } from './looking';
import { kind } from './post';
import { settingOf } from './settings';
import * as t from './tables';
import { A, BANDS, C, COUNTRY, crewRow, G, isWoman, L, LINE, LOT, lotRow, PLOT, PROJECT, Q, QUARTER, RAN, standRow, TOWN, W } from './tables';
import { scale, split, Stop, sum, withTrades } from './whole';
import { EVENING, type Game, GRAIN, NOON, peopleOf, STATION, STEEL, THINGS, WATER } from './world';

export const SAY = {
  burnt: kind('W', 'K', 'post', 'coal, gas and cement burnt'), stations: kind('E', 'K', 'post', 'fuel burnt'), fires: kind('N', 'K', 'post', 'cooking and heating fires'), methane: kind('L', 'K', 'post', 'methane'),
  robots: kind('W', 'M', 'post', 'robots built'), builtOn: kind('B', 'L', 'word', 'ground built on'), open: kind('B', 'U', 'word', 'something people use is open'),
  hunger: kind('N', 'P', 'word', 'hunger, sickness'), without: kind('N', 'U', 'word', 'who went without, who paid'), wood: kind('D', 'K', 'word', 'carbon taken up by wood and soil, or lost by fire'),
  slow: kind('D', 'Z', 'word', "soil, wells, cover at the year's end"), sky: kind('K', 'Z', 'word', 'heat, net carbon, veil'), over: kind('H', 'Z', 'word', 'persons over the mark on the way to work'),
  homes: kind('P', 'Z', 'word', 'homes, wishes to move, forced, held'), hungry: kind('N', 'Z', 'word', 'persons unserved, persons charged'), day: kind('H', 'Z', 'word', 'minutes worked, adult-days, longest trade'),
};
/** Rows of evidence about a place: the region times this, and the number of the field in the order of `PLACE` in round.ts. */
export const PLACE_ROWS = 20;
export const E_ENDANGERED = 1, E_POOR = 2, E_LONG_WAIT = 4, E_FORCED = 5, E_HELD = 6, E_ARMS = 7, E_FORCE = 8, E_GROUND = 9, E_OFFICE = 10, E_COMPELLED = 11, E_POWERS = 12, E_WRONG = 13, E_OVER = 14, E_NO_WORK = 15;

export interface Done { closing: Closing; start: Float64Array; have: Float64Array; reserve: Float64Array }

const asksBy = (done: Done, sys: string): Ask[] => done.closing.asks.filter((a) => a.sys === sys);
const isDone = (block: Block, a: Ask): boolean => a.goods === 'site' && at(block, PROJECT.stage, a.row) + a.got === 100;

/** Kilograms of a harvest from the hectares that were reaped. The worst season of the crop holds the rest back. */
export function harvestOf(block: Block, r: number, c: number, hectares: number): number {
  const crop = CROP_LIST[c]!, warmer = Math.max(0, at(block, t.SKIES.heat[0]!, 0) - SKY.heat), lost = Math.floor(warmer * (LAND.heat as readonly number[])[crop.area]! / 1_000_000);
  const factors = [Math.floor(at(block, t.GROUND.now[0]!, r) * 1000 / GROUNDS.opening[0]!), at(block, t.FIELDS.season[c]!, r), LAND.loss, 1000 - Math.min(900, lost), 1000 - at(block, t.HIT.size, r * 8 + 1), 1000 - at(block, t.HIT.size, r * 8 + 2)];
  return factors.reduce((kg, f) => Math.floor(kg * f / 1000), hectares * crop.kg);
}

// ---- Post

/** Stores. The only one who books goods: what was made, harvested, brought to sites and used up there, sent over the edge, spoiled. */
export function storesOf(game: Game, done: Done): void {
  const { block, postings, world } = game, round = at(block, t.HEAD.round, 0);
  done.closing.asks.forEach((a, i) => {
    if (a.got === 0) return;
    for (const [good, kg] of a.makes) postings.book(block, `made ${i} ${good}`, good, { at: 'made' }, { at: 'yard', row: a.r }, a.got * kg);
    if (a.sys === 'L' && a.row < 100 && CROP_LIST[a.row]!.reap === round % 4) postings.book(block, `harvest ${i}`, GRAIN, { at: 'made' }, { at: 'yard', row: a.r }, harvestOf(block, a.r, a.row, a.got));
    if (isDone(block, a)) {
      // What stood at the site is in the building now.
      siteOf(block, a.row).kg.forEach((kg, g) => postings.book(block, `built ${a.row} ${g}`, SITE[g]!, { at: 'site', row: a.row }, { at: 'used' }, kg));
    }
  });
  for (const r of regionsOf(world)) {
    const row = r * G + GRAIN, yard = at(block, t.STOCK.yard, row), roof = linesOf(block, r, GRAIN_STORES).run * LAND.store;
    const spoiled = Math.floor(Math.min(yard, roof) * LAND.spoilStore / 1000) + Math.floor(Math.max(0, yard - roof) * LAND.spoilOpen / 1000);
    postings.book(block, `spoiled ${r}`, GRAIN, { at: 'yard', row: r }, { at: 'spoiled' }, Math.min(spoiled, Math.max(0, yard - at(block, t.STOCK.promised, row) - at(block, t.STOCK.reserve, row))));
    // The reserve for the first needs fills again from what nobody has asked for.
    const want = (world.regions[r]!.reserve ?? []).find(([g]) => g === GRAIN)?.[1] ?? 0, free = at(block, t.STOCK.yard, row) - at(block, t.STOCK.promised, row) - at(block, t.STOCK.reserve, row);
    add(block, t.STOCK.reserve, row, Math.max(0, Math.min(free, want - at(block, t.STOCK.reserve, row))));
  }
}
const SITE = [9, STEEL, 8, 12] as const;

/** Works. How each ran, and what held the rest back: what, how much and where. */
export function worksOf(game: Game, done: Done, refused: (i: number) => { why: number; much: number }): void {
  const { block } = game;
  // The row of farm machinery counts hectares worked and wanted in this season, and says what the field that lacks most was short of.
  for (const r of regionsOf(game.world)) {
    let got = 0, wanted = 0, most = 0, why = 0, much = 0;
    done.closing.asks.forEach((a, i) => {
      if (a.sys !== 'L' || a.r !== r || a.row >= 100) return;
      got += a.got; wanted += a.wanted;
      if (a.wanted - a.got <= most) return;
      const no = a.got < a.claim.units ? refused(i) : a.held;
      most = a.wanted - a.got; why = no?.why ?? 0; much = no?.much ?? 0;
    });
    for (const [c, n] of [[RAN.units, got], [RAN.wanted, wanted], [RAN.refused, why], [RAN.missing, much], [RAN.where, 0]] as const) put(block, c, r * W + FARMING, n);
  }
  done.closing.asks.forEach((a, i) => {
    if (a.goods === 'site' && at(block, PROJECT.kind, a.row) === TOOLS && isDone(block, a)) {
      const row = a.r * W + at(block, PROJECT.other, a.row), { run, still } = linesOf(block, a.r, at(block, PROJECT.other, a.row));
      put(block, RAN.tools, row, Math.min(BUILD.tools, at(block, RAN.tools, row) + Math.floor(BUILD.tools * 10 * at(block, PROJECT.lines, a.row) / Math.max(1, run + still))));
    }
    if (a.sys !== 'W') return;
    const row = a.r * W + a.row, short = a.got < a.claim.units, no = short ? refused(i) : null, held = a.held;
    put(block, RAN.units, row, a.got); put(block, RAN.wanted, row, a.wanted);
    put(block, RAN.refused, row, no ? no.why : held ? held.why : 0);
    put(block, RAN.missing, row, no ? no.much : held ? held.much : 0);
    put(block, RAN.where, row, held && !no ? held.where : 0);
    put(block, RAN.waited, row, short || (held && held.why !== STOPPED) ? Math.min(1000, at(block, RAN.waited, row) + 1) : 0);
  });
}

/** Adds lines to the lots of a kind. A fifth lot joins the two that are nearest in repair, and they take the worse repair. */
export function addLines(block: Block, r: number, k: number, lines: number, repair: number): void {
  const rows = [0, 1, 2, 3].map((p) => lotRow(r, k, p)), count = (row: number) => at(block, LOT.running, row) + at(block, LOT.shut, row);
  const same = rows.find((row) => count(row) > 0 && at(block, LOT.repair, row) === repair), empty = rows.find((row) => count(row) === 0);
  let row = same ?? empty;
  if (row === undefined) {
    const sorted = rows.slice().sort((a, b) => at(block, LOT.repair, a) - at(block, LOT.repair, b) || a - b);
    let near = 0;
    for (let i = 1; i < 3; i++) if (at(block, LOT.repair, sorted[i + 1]!) - at(block, LOT.repair, sorted[i]!) < at(block, LOT.repair, sorted[near + 1]!) - at(block, LOT.repair, sorted[near]!)) near = i;
    const [worse, better] = [sorted[near]!, sorted[near + 1]!];
    add(block, LOT.running, worse, at(block, LOT.running, better)); add(block, LOT.shut, worse, at(block, LOT.shut, better));
    put(block, LOT.running, better, 0); put(block, LOT.shut, better, 0);
    row = better;
  }
  add(block, LOT.running, row, lines);
  put(block, LOT.repair, row, repair);
}

/** Building. Mending and wear, and the sites: each hundredth that was granted stands. What is finished opens for the next round. */
export function buildingOf(game: Game, done: Done): void {
  const { block, world, mail, events } = game, round = at(block, t.HEAD.round, 0);
  const ran = new Map<number, Ask>();
  for (const a of asksBy(done, 'W')) ran.set(a.r * W + a.row, a);
  const mended = new Map<number, number>();
  for (const a of asksBy(done, 'B')) if (a.goods !== 'site') mended.set(a.row, a.got);
  for (const r of regionsOf(world)) KINDS.forEach((k, number) => {
    const { run } = linesOf(block, r, number), a = ran.get(r * W + number), most = Math.max(1, run * ROUND_DAYS);
    for (let p = 0; p < t.LOTS; p++) {
      const row = lotRow(r, number, p), repair = at(block, LOT.repair, row);
      if (at(block, LOT.running, row) + at(block, LOT.shut, row) === 0) continue;
      // Stations and stores have no crew of their own and count as running.
      const units = k.staff === 0 || number === FARMING || number === BUILDERS ? most : a?.got ?? 0, full = Math.floor((1000 + k.life - 1) / k.life);
      const wear = Math.floor((full * units * 1000 / most + full * Math.max(0, most - units) * 1000 / (most * BUILD.idleWear)) / 1000);
      const back = Math.floor(Math.max(0, Math.min(BUILD.mendMost, BUILD.mendTo - repair)) * (mended.get(row) ?? 0) / 100);
      put(block, LOT.repair, row, Math.max(0, Math.min(1000, repair + back - wear)));
      put(block, LOT.rounds, row, Math.min(1000, at(block, LOT.rounds, row) + 1));
    }
  });
  // Work that only profit needed ends as fast as its council has said, in every quarter in proportion, and leaves its rooms.
  for (const r of regionsOf(world)) KINDS.forEach((_, k) => {
    const many = Math.min(endingOf(block, r, k), linesOf(block, r, k).run);
    if (many === 0) return;
    spread(many, Array.from({ length: Q }, (_q, q) => at(block, t.STANDING, standRow(r, q, k)))).forEach((n, q) => { if (n > 0) { add(block, t.STANDING, standRow(r, q, k), -n); if (k !== GUARDS) add(block, QUARTER.rooms, r * Q + q, n); } });
    add(block, LOT.running, lotRow(r, k, 0), -many);
    events.push({ type: 'ended', at: world.places[r]!, what: nameOf(k), lines: many });
  });
  for (const a of asksBy(done, 'B')) {
    if (a.goods !== 'site') continue;
    const row = a.row, k = at(block, PROJECT.kind, row), lines = at(block, PROJECT.lines, row), q = at(block, PROJECT.quarter, row), isNew = at(block, PROJECT.begun, row) === round;
    if (isNew) for (let p = 0; p < PLOT.state.rows; p++) if (at(block, PLOT.state, p) !== 0 && at(block, PLOT.project, p) === row + 1) {
      const place = world.life!.places[a.r]!, ground = groundOf(place);
      mail.send(SAY.builtOn, a.r, fieldsUnder(ground, at(block, PLOT.east, p), at(block, PLOT.north, p), at(block, PLOT.wide, p), at(block, PLOT.deep, p)));
    }
    add(block, PROJECT.stage, row, a.got);
    add(block, PROJECT.done, row, a.got * Math.floor(at(block, PROJECT.needed, row) / 100));
    const no = a.got < a.claim.units ? lackOf(a, done) : a.held;
    put(block, PROJECT.held, row, no ? no.why : 0); put(block, PROJECT.missing, row, no ? no.much : 0);
    if (at(block, PROJECT.stage, row) < 100) continue;
    finish(block, a.r, k, lines, q, at(block, PROJECT.other, row), at(block, PROJECT.due, row));
    for (let p = 0; p < PLOT.state.rows; p++) if (at(block, PLOT.state, p) !== 0 && at(block, PLOT.project, p) === row + 1) { put(block, PLOT.project, p, 0); put(block, PLOT.state, p, 2); }
    freeRow(block, 'project', row);
    mail.send(SAY.open, a.r * 100 + k, lines);
    events.push({ type: 'opened', at: world.places[a.r]!, what: nameOf(k), quarter: q, lines });
  }
}
/** The good of a site that ran out first. */
function lackOf(a: Ask, done: Done): { why: number; much: number } {
  for (const [thing, amount] of a.claim.takes) if (done.have[thing]! < amount) return { why: thing % THINGS + 1, much: amount * (a.claim.units - a.got) };
  return { why: 1, much: 0 };
}
/** Puts up what a site was for. */
function finish(block: Block, r: number, k: number, lines: number, q: number, other: number, metres: number): void {
  if (k < W) { addLines(block, r, k, lines, 1000); add(block, t.STANDING, standRow(r, q, k), lines); return; }
  if (k === HOMES) { add(block, QUARTER.places[0]!, r * Q + q, lines * BUILD.flats); return; }
  if (!isLineOf(k)) return;
  let free = -1;
  for (let l = L - 1; l >= 0; l--) {
    const row = r * L + l;
    if (at(block, LINE.kind, row) === 0) { free = row; continue; }
    const a = at(block, LINE.a, row), b = at(block, LINE.b, row);
    if (at(block, LINE.kind, row) === k && ((a === q && b === other) || (a === other && b === q))) { add(block, LINE.places, row, placesOn(k) * lines); return; }
  }
  // `build` in acts.ts refuses a line when there is no row for it.
  put(block, LINE.kind, free, k); put(block, LINE.a, free, q); put(block, LINE.b, free, other); put(block, LINE.metres, free, metres); put(block, LINE.places, free, placesOn(k) * lines); put(block, LINE.railways, free, 0);
}

/** Transport. Track wears, and worn track takes fewer trains. */
export function tracksOf(game: Game, done: Done): void {
  const { block, world } = game, mended = new Map(asksBy(done, 'T').map((a) => [a.row, a.got]));
  world.stretches.forEach((s, e) => {
    if (world.life!.kilometres[e] === 0) return;
    put(block, t.TRACK.repair, e, Math.max(0, Math.min(1000, at(block, t.TRACK.repair, e) + (mended.get(e) ?? 0) - TRIP.wear)));
    put(block, t.TRACK.paths, e, Math.floor(s.paths * (500 + Math.floor(at(block, t.TRACK.repair, e) / 2)) / 1000));
  });
}

/** Land. A crop is as good as its worst season. */
export function fieldsOf(game: Game, done: Done): void {
  const { block } = game, season = at(block, t.HEAD.round, 0) % 4;
  for (const a of asksBy(done, 'L')) {
    if (a.row >= 100) {
      const c = a.row - 100, kg = LAND.fertiliser;
      put(block, t.FIELDS.season[c]!, a.r, Math.floor(at(block, t.FIELDS.season[c]!, a.r) * (LAND.bare + Math.floor((1000 - LAND.bare) * a.got / Math.max(1, a.wanted))) / 1000));
      add(block, t.FIELDS.agreed, a.r, a.wanted * kg); add(block, t.FIELDS.delivered, a.r, a.got * kg);
    } else if (CROP_LIST[a.row]!.reap === season) put(block, t.FIELDS.season[a.row]!, a.r, 1000);
    else put(block, t.FIELDS.season[a.row]!, a.r, Math.min(at(block, t.FIELDS.season[a.row]!, a.r), Math.floor(a.got * 1000 / Math.max(1, a.wanted))));
  }
  // Cloth is the other half of the bundle that the towns owe the villages.
  for (const a of asksBy(done, 'N')) if (a.name === 'household goods') { const kg = 100 * NEED.goods; add(block, t.FIELDS.agreed, a.r, a.claim.units * kg); add(block, t.FIELDS.delivered, a.r, a.got * kg); }
}

/** Power. What was made and used, and what goes into the stores for the next evening. */
export function powerOf(game: Game, done: Done): void {
  const { block, world } = game;
  for (const r of regionsOf(world)) {
    const from = r * THINGS, stations = [0, 1, 2].reduce((n, s) => n + done.start[from + STATION + s]! - done.have[from + STATION + s]!, 0), lines = linesOf(block, r, POWER_STORES).run;
    const light = done.closing.asks.find((a) => a.r === r && a.name === 'light and heat'), short = light ? light.claim.units - light.got : 0;
    [done.start[from + NOON]!, done.start[from + EVENING]!, stations, 0, done.start[from + NOON]! - done.have[from + NOON]!, done.start[from + EVENING]! - done.have[from + EVENING]!, short * NEED.noon, short * NEED.evening].forEach((n, i) => put(block, t.POWER.all[i]!, r, n));
    put(block, t.POWER.room, r, lines * POWER.store);
    put(block, t.POWER.battery, r, Math.min(lines * POWER.store, Math.floor(done.have[from + NOON]! * POWER.back / 1000)));
  }
}

/** Hours. Every minute by its use, the way to work, and the longest trade. */
export function hoursOf(game: Game, done: Done): void {
  const { block, world, mail } = game, regions = regionsOf(world), paid = new Float64Array(regions.length * W * C);
  for (const a of done.closing.asks) {
    if (a.use < 0 || a.got === 0) continue;
    for (let g = 0; g < C; g++) {
      const minutes = (a.work?.[g] ?? 0) * a.got, way = (a.way?.[g] ?? 0) * a.got;
      add(block, t.USE[a.use]!, a.r * C + g, minutes); add(block, t.USE[JOURNEY]!, a.r * C + g, way);
      const trade = a.use === WORKS ? a.row : a.use === FIELD ? FARMING : a.use === BUILDING ? BUILDERS : -1;
      if (trade >= 0) paid[(a.r * W + trade) * C + g]! += minutes + way;
    }
  }
  for (const r of regions) {
    // The hands of the stations work inside the claims that used the current.
    const from = r * THINGS;
    let long = 0;
    // Of a million of a trade, those who really worked: who has no post in reach does not shorten the day of the others, nor does a works that waits for steel.
    // Where a service has more hands than the need asks for, all of them share the work, and that does.
    const busy = new Float64Array(W).fill(1_000_000);
    for (const a of done.closing.asks) if (a.r === r && a.hands) busy[a.row] = a.hands.all === 0 || a.claim.units === 0 ? 0 : Math.floor(Math.floor(a.hands.posts * 1_000_000 / a.hands.all) * a.got / a.claim.units);
    for (let g = 0; g < C; g++) {
      const row = r * C + g, took = done.start[from + g]! - done.have[from + g]!;
      const sumOfUses = t.USE.slice(0, REST).reduce((n, c) => n + at(block, c, row), 0), trips = at(block, CHARGED[g]!, r), station = took + trips - sumOfUses;
      if (station > 0) add(block, t.USE[WORKS]!, row, station);
      const adults = aged(block, r, g, DAY.grown, A), days = adults * ROUND_DAYS, spent = t.USE.slice(0, REST).reduce((n, c) => n + at(block, c, row), 0);
      // The eleven uses are all the hours there are (ENGINE.md section 9.2).
      if (spent > days * DAY.awake) throw new Stop(`Hours: ${world.places[r]!}, group ${g}, spent ${spent} minutes of ${days * DAY.awake} in round ${at(block, t.HEAD.round, 0)}`);
      put(block, t.USE[REST]!, row, days * DAY.awake - spent);
      const day = spent - at(block, t.USE[LEARNING]!, row) - at(block, t.USE[GOVERNING]!, row);
      const perDay = days === 0 ? 0 : Math.floor(day / days), season = at(block, t.HEAD.round, 0);
      if (season === 0) for (const c of t.BASE) put(block, c, row, perDay); else if (season % 4 === 0) put(block, t.BASE[1]!, row, perDay);
      // A trade's longest day: its paid minutes and the group's work at home.
      const unpaid = at(block, t.USE[4]!, row) + at(block, t.USE[5]!, row);
      // Who has no trade has a day too, and mending and the guard are nobody's trade.
      const shared = unpaid + at(block, t.USE[3]!, row) + at(block, t.USE[GUARD]!, row);
      let over = Math.max(0, Math.floor((shared + days - 1) / Math.max(1, days)) - settingOf(block, 'day'));
      for (let k = 0; k < W; k++) {
        const many = [0, 1, 2, 3].reduce((n, band) => n + at(block, t.CREW, crewRow(r, k, g, band)), 0);
        if (many > 0) over = Math.max(over, overLimit(paid[(r * W + k) * C + g]!, Math.floor(many * ROUND_DAYS * busy[k]! / 1_000_000), shared, days, settingOf(block, 'day')));
      }
      mail.send(SAY.day, row * 3, day); mail.send(SAY.day, row * 3 + 1, days); mail.send(SAY.day, row * 3 + 2, over);
    }
    const ways = done.closing.ways[r]!, posts = postsOf(block, r);
    for (let q = 0; q < Q; q++) {
      const row = r * Q + q;
      const cells: [Col, number][] = [[t.WAY.posts, posts[q]!], [t.WAY.filled, ways.filled[q]!], [t.WAY.beyond, ways.beyond[q]!], [t.WAY.over, ways.over[q]!], [t.WAY.minutes, ways.minutes[q]!], [t.WAY.workers, ways.workers[q]!], [t.WAY.idle, ways.idle[q]!], [t.WAY.crushed, ways.crushed[q]!]];
      for (const [c, n] of cells) put(block, c, row, n);
      long += ways.over[q]!;
    }
    for (let l = 0; l < L; l++) { put(block, t.RIDERS.n, r * L + l, ways.riders[l]!); put(block, t.RIDERS.crushed, r * L + l, ways.pressed[l]!); }
    mail.send(SAY.over, r * PLACE_ROWS + E_OVER, long);
    mail.send(SAY.over, r * PLACE_ROWS + E_NO_WORK, lookingOf(game, done, r));
  }
}
const CHARGED = cols('committed', 'charged');

/** Needs. Who went without, by need. Bread has been counted by the month already. */
export function needsOf(game: Game, done: Done): void {
  const { block, world, mail } = game;
  for (const r of regionsOf(world)) {
    const mine = done.closing.asks.filter((a) => a.r === r), people = peopleOf(block, r), groups = Array.from({ length: C }, (_, g) => peopleOf(block, r, g));
    const got = (name: string): number => mine.find((a) => a.name === name)?.got ?? 0;
    const reached = (k: number): number => Math.floor((mine.find((a) => a.sys === 'W' && a.row === k)?.got ?? 0) * KINDS[k]!.serves! / ROUND_DAYS);
    const poor = homesOf(block, r).endangered, pupils = children(block, r), lacks = (have: number, all = people): number => Math.max(0, all - have);
    const short = [poor, lacks(reached(WATERWORKS) + got('carrying water') * 100), lacks(got('light and heat') * 100), lacks(reached(CLINICS)), lacks(reached(SCHOOLS), pupils), lacks(got('household goods') * 100), sum(done.closing.ways[r]!.over, 'over the mark')];
    short.forEach((n, i) => spread(Math.min(n, people), groups).forEach((x, g) => {
      put(block, t.UNSERVED.rest[i]!, r * C + g, x);
      if (i < 5 && x > 0) mail.send(SAY.hungry, (r * C + g) * 8 + 3 + i, x);
    }));
    for (let g = 0; g < C; g++) {
      const hungry = t.UNSERVED.food.reduce((n, c) => Math.max(n, at(block, c, r * C + g)), 0);
      if (hungry > 0) { mail.send(SAY.hunger, r * C + g, hungry); mail.send(SAY.without, r * C + g, hungry); }
    }
  }
}
/** Persons by the home they live in, over the quarters of a region: the sound ones fill first. */
export function homesOf(block: Block, r: number, land = 0): { sound: number; poor: number; endangered: number; empty: number } {
  const out = { sound: 0, poor: 0, endangered: 0, empty: 0 };
  for (let q = 0; q < Q; q++) {
    const row = r * Q + q, people = at(block, t.LIVING, row), [sound, poor] = QUARTER.places.map((c) => at(block, c, row));
    if (land !== 0 && at(block, QUARTER.kind, row) !== land) continue;
    const a = Math.min(people, sound!), b = Math.min(people - a, poor!);
    out.sound += a; out.poor += b; out.endangered += people - a - b; out.empty += sound! - a;
  }
  return out;
}

// ---- Live

/** Ground. Wells give what rain and rivers do not; soil wears under two crops; wood grows. */
export function groundOfRound(game: Game, done: Done): void {
  const { block, world, mail } = game, round = at(block, t.HEAD.round, 0);
  for (const r of regionsOf(world)) {
    const place = world.life!.places[r]!, used = done.start[r * THINGS + WATER]! - done.have[r * THINGS + WATER]!, drawn = Math.max(0, used - place.water[round % 4]!), [, store, back] = place.wells;
    const change = Math.floor((back - drawn) / Math.max(1, Math.floor(store / 1_000_000))), wells = t.GROUND.now[1]!;
    put(block, wells, r, Math.max(0, Math.min(1_000_000, at(block, wells, r) + change)));
    const sown = CROP_LIST.reduce((n, c) => n + at(block, t.AREA[c.area]!, r), 0), pulses = at(block, t.AREA[5]!, r) + at(block, t.AREA[8]!, r);
    const soil = sown === 0 ? 0 : Math.floor((GROUNDS.soilUp * pulses - LAND.soilDown * (sown - pulses)) / (sown + 1));
    put(block, t.GROUND.now[0]!, r, Math.max(0, Math.min(1_000_000, at(block, t.GROUND.now[0]!, r) + soil)));
    const planted = Math.floor((done.closing.asks.find((a) => a.r === r && a.sys === 'W' && a.row === FORESTRY)?.got ?? 0) * LAND.plant / ROUND_DAYS);
    if (round % 4 === 3) { const grown = Math.floor(at(block, t.WOOD[1]!, r) * GROUNDS.grow / 1000); add(block, t.WOOD[1]!, r, -grown); add(block, t.WOOD[2]!, r, grown); }
    add(block, t.WOOD[1]!, r, planted);
    mail.send(SAY.wood, r, (at(block, t.WOOD[1]!, r) + at(block, t.WOOD[2]!, r)) * GROUNDS.uptake);
    if (round % 4 === 3) [0, 1, 3].forEach((c, i) => mail.send(SAY.slow, r * 3 + i, at(block, t.GROUND.now[c]!, r)));
  }
}

/** Sky. Two accounts: what was burnt, and what is in the air. Heat follows from the air. */
export function skyOf(game: Game): void {
  const { block, world, mail } = game, round = at(block, t.HEAD.round, 0);
  if (round % 4 === 0) { put(block, t.SKIES.net, 0, 0); world.seats.forEach((_, s) => put(block, t.EMITTED[0]!, s, 0)); }
  const own = new Float64Array(world.regions.length);
  for (const k of [SAY.burnt, SAY.stations, SAY.fires, SAY.methane]) for (const m of mail.waiting(k)) { const { row, amount } = mail.use(m); own[row]! += amount; }
  const given = sum(own, 'carbon given off'), rest = world.life!.whole ? 0 : Math.floor((SKY.rest[0]! * (160 - Math.min(160, round)) + SKY.rest[1]! * Math.min(160, round)) / 160) * 1000;
  const taken = sum(mail.waiting(SAY.wood).map((m) => mail.use(m).amount), 'carbon taken up');
  add(block, t.SKIES.carbon, 0, given + rest - taken); add(block, t.SKIES.net, 0, given + rest - taken);
  world.seatOf.forEach((s, r) => { if (s >= 0 && r < own.length) add(block, t.EMITTED[0]!, s, own[r]!); });
  const tonnes = Math.floor(Math.max(0, at(block, t.SKIES.carbon, 0)) / 1_000_000_000);
  const heat = SKY.heat + scale(Math.floor(tonnes * 45 / 100), settingOf(block, 'climate')) + (at(block, t.SKIES.methane, 0) - SKY.methane) + (SKY.haze - at(block, t.SKIES.haze, 0));
  for (let i = 23; i > 0; i--) put(block, t.SKIES.heat[i]!, 0, at(block, t.SKIES.heat[i - 1]!, 0));
  put(block, t.SKIES.heat[0]!, 0, Math.max(0, heat));
  const warmer = Math.max(0, Math.floor((heat - SKY.heat) / 100_000)), next = (round + 1) % 4;
  for (const r of regionsOf(world)) {
    const outside = Math.min(SKY.hotMost, Math.floor(world.life!.places[r]!.hot[next]! * (1000 + SKY.tenth * warmer) / 1000));
    put(block, t.HOT[0]!, r, outside); put(block, t.HOT[1]!, r, Math.floor(outside / 3));
  }
  mail.send(SAY.sky, 0, heat); mail.send(SAY.sky, 1, at(block, t.SKIES.heat[20]!, 0));
  mail.send(SAY.sky, 2, at(block, t.SKIES.net, 0));
}

/** Land again: what was built on is no field any more, and at the year's end farmers compare what came with what was agreed. */
export function landOf(game: Game): void {
  const { block, world, mail } = game;
  for (const m of mail.waiting(SAY.builtOn)) {
    const { row: r, amount } = mail.use(m), hectares = Math.floor(amount * WAYS.hectares / 100), crops = CROP_LIST.map((c) => at(block, t.AREA[c.area]!, r)), lost = Math.min(hectares, sum(crops, 'fields'));
    split(lost, crops).forEach((n, c) => add(block, t.AREA[CROP_LIST[c]!.area]!, r, -n));
    add(block, t.AREA[11]!, r, lost);
  }
  if (at(block, t.HEAD.round, 0) % 4 !== 3) return;
  for (const r of regionsOf(world)) {
    const agreed = at(block, t.FIELDS.agreed, r), share = agreed === 0 ? 1000 : Math.min(1000, Math.floor(Math.floor(at(block, t.FIELDS.delivered, r) / 1000) * 1000 / Math.max(1, Math.floor(agreed / 1000))));
    const will = at(block, t.FIELDS.will, r);
    put(block, t.FIELDS.will, r, will + Math.floor((500 + Math.floor(share / 2) - will) / 4));
    put(block, t.FIELDS.agreed, r, 0); put(block, t.FIELDS.delivered, r, 0);
  }
}

// ---- People

const ageRow = (r: number, g: number): number => (r * C + g) * A;
const landOfGroup = (g: number): number => (g < 4 ? TOWN : COUNTRY);
/** Changes how many live in the quarters of a town or its country, in proportion to who lives there. */
function settle(block: Block, r: number, land: number, change: number): void {
  const living = Float64Array.from({ length: Q }, (_, q) => (at(block, QUARTER.kind, r * Q + q) === land ? at(block, t.LIVING, r * Q + q) : 0));
  spread(Math.abs(change), living).forEach((n, q) => add(block, t.LIVING, r * Q + q, change < 0 ? -n : n));
}
/** Takes persons of one band away, and their trades with them. Gives how many had each trade. */
function leaveTrades(block: Block, r: number, g: number, band: number, going: number, people: number): number[] {
  if (band > 2 || going === 0) return [];
  const crew = Array.from({ length: W }, (_, k) => at(block, t.CREW, crewRow(r, k, g, band))), gone = withTrades(going, people, crew);
  crew.forEach((_, k) => { if (gone[k]! > 0) add(block, t.CREW, crewRow(r, k, g, band), -gone[k]!); });
  return gone;
}
const bandSize = (block: Block, r: number, g: number, band: number): number => aged(block, r, g, BANDS[band]!, BANDS[band + 1]!);

/** People. Births and deaths, trades learnt, posts filled, who moves house, and at the year's end everybody is a year older. */
export function peopleOfRound(game: Game, done: Done): void {
  const { block, world, mail } = game, round = at(block, t.HEAD.round, 0), cells = block.cells, regions = regionsOf(world);
  const hungry = new Float64Array(regions.length * C);
  for (const m of mail.waiting(SAY.hunger)) { const { row, amount } = mail.use(m); hungry[row] = amount; }
  const born = new Float64Array(regions.length * C);
  for (const r of regions) for (let g = 0; g < C; g++) {
    const from = t.AGE.low + ageRow(r, g), rest = (c: number, due: number): number => { const all = due + at(block, t.REST[c]!, r * C + g), n = Math.floor(all / 10_000_000); put(block, t.REST[c]!, r * C + g, all - n * 10_000_000); return n; };
    const risk = new Float64Array(A);
    let due = 0;
    for (const [a, b, rate] of PEOPLE.deaths as unknown as readonly (readonly [number, number, number])[]) for (let age = a; age <= b; age++) { risk[age] = cells[from + age]! * rate; due += risk[age]!; }
    const all = peopleOf(block, r, g);
    if (all === 0) continue;
    const deaths = Math.min(all, rest(1, due + hungry[r * C + g]! * PEOPLE.hungerDeaths)), weights = Array.from(risk, (x) => Math.floor(x / 1000)), dead = spread(deaths, weights);
    for (let band = 0; band < 3; band++) { let going = 0; for (let age = BANDS[band]!; age < BANDS[band + 1]!; age++) going += dead[age]!; leaveTrades(block, r, g, band, going, bandSize(block, r, g, band)); }
    dead.forEach((n, age) => { if (n > 0) put(block, t.AGE, ageRow(r, g) + age, cells[from + age]! - n); });
    settle(block, r, landOfGroup(g), -sum(dead, 'dead'));
    add(block, t.LIVES[1]!, r, deaths);
    if (!isWoman(g)) continue;
    const babies = rest(0, aged(block, r, g, 15, 50) * PEOPLE.births), girls = Math.floor(babies / 2);
    born[r * C + g] = girls; born[r * C + g + 1] = babies - girls;
    add(block, t.LIVES[0]!, r, babies);
  }
  for (const r of regions) {
    // Who was put out of work that ended has the first call on every place that opens, in a trade or at a teacher's side.
    const out = release(block, r), placed = graduate(block, r, done) + hire(block, r);
    put(block, t.PUT_OUT, r, Math.max(0, at(block, t.PUT_OUT, r) + out - placed));
  }
  movers(game, done);
  // Everyone grows a year older first, and then the newborn enter.
  if (round % 4 === 3) for (const r of regions) for (let g = 0; g < C; g++) older(block, r, g);
  for (const r of regions) for (let g = 0; g < C; g++) if (born[r * C + g]! > 0) { add(block, t.AGE, ageRow(r, g), born[r * C + g]!); settle(block, r, landOfGroup(g), born[r * C + g]!); }
  for (const r of regions) {
    for (const land of [TOWN, COUNTRY]) { const h = homesOf(block, r, land); [h.sound, h.poor, h.endangered, h.empty].forEach((n, i) => put(block, t.HOME[i]!, r * 2 + land - 1, n)); }
    const h = homesOf(block, r);
    mail.send(SAY.homes, r * PLACE_ROWS + E_ENDANGERED, h.endangered); mail.send(SAY.homes, r * PLACE_ROWS + E_POOR, h.poor);
    mail.send(SAY.homes, r * PLACE_ROWS + E_LONG_WAIT, at(block, t.MOVE[8]!, r));
    mail.send(SAY.homes, r * PLACE_ROWS + E_FORCED, at(block, t.MOVE[4]!, r)); mail.send(SAY.homes, r * PLACE_ROWS + E_HELD, at(block, t.MOVE[5]!, r));
  }
}
function older(block: Block, r: number, g: number): void {
  // Trades cross a band with the people who cross it, the oldest first. At 65 they are laid down.
  for (let band = 2; band >= 0; band--) {
    const gone = leaveTrades(block, r, g, band, block.cells[t.AGE.low + ageRow(r, g) + BANDS[band + 1]! - 1]!, bandSize(block, r, g, band));
    if (band < 2) gone.slice(0, W).forEach((n, k) => { if (n > 0) add(block, t.CREW, crewRow(r, k, g, band + 1), n); });
  }
  const from = t.AGE.low + ageRow(r, g), cells = block.cells;
  cells[from + A - 1]! += cells[from + A - 2]!;
  for (let age = A - 2; age > 0; age--) cells[from + age] = cells[from + age - 1]!;
  cells[from] = 0;
}
/** Persons of a group and band without a trade. */
const without = (block: Block, r: number, g: number, band: number): number => bandSize(block, r, g, band) - tradesOf(block, r, g, band);
/** Gives a trade to so many who have none, women and men in the share of the trade where there are enough. Gives how many took it. */
function enter(block: Block, r: number, k: number, many: number, bands: readonly number[]): number {
  // Only who is looking takes a trade: not who studies, is ill, stays with a small child or has no place for his children.
  const open = (g: number, n: number): number => { const all = [0, 1, 2].reduce((sum_, band) => sum_ + Math.max(0, without(block, r, g, band)), 0), look = at(block, t.LOOKING[3]!, r * C + g) + at(block, t.LOOKING[5]!, r * C + g); return all === 0 ? 0 : Math.floor(n * Math.min(all, look) / all); };
  const free = Array.from({ length: C * 3 }, (_, i) => (bands.includes(i % 3) ? open(Math.floor(i / 3), Math.max(0, without(block, r, Math.floor(i / 3), i % 3))) : 0)), women = Math.floor(many * KINDS[k]!.women / 1000);
  let took = 0;
  const from = (weights: number[], want: number): void => {
    const n = Math.min(want, weights.reduce((a, b) => a + b, 0));
    spread(n, weights).forEach((x, i) => { if (x > 0) { add(block, t.CREW, crewRow(r, k, Math.floor(i / 3), i % 3), x); free[i]! -= x; took += x; } });
  };
  from(free.map((n, i) => (isWoman(Math.floor(i / 3)) ? n : 0)), women);
  from(free.map((n, i) => (isWoman(Math.floor(i / 3)) ? 0 : n)), many - took);
  from(free, many - took);
  return took;
}
/** Who has learnt long enough takes up the trade. */
function graduate(block: Block, r: number, done: Done): number {
  let took = 0;
  for (const a of done.closing.asks) {
    if (a.sys !== 'P' || a.r !== r || a.got === 0) continue;
    const k = a.row >> 1, minutes = a.got * 10 * LEARN.day * ROUND_DAYS, row = r * W + k, each = KINDS[k]!.learn * 60;
    add(block, t.STUDY, row, a.row % 2 === 1 ? minutes : Math.floor(minutes * LEARN.floorSlow / 1000));
    const ready = Math.floor(at(block, t.STUDY, row) / each);
    const many = enter(block, r, k, ready, [0, 1]);
    took += many;
    add(block, t.STUDY, row, -many * each);
  }
  return took;
}
/** Whose work has ended lays that trade down. He is without a post, and counted among the blocked, until he has another. */
function release(block: Block, r: number): number {
  let out = 0;
  KINDS.forEach((kind, k) => {
    if (!isNeedless(k)) return;
    const over = crewOf(block, r, k) - linesOf(block, r, k).run * staffOf(block, r, k, kind.staff);
    if (over > 0) out += takeFrom(block, r, k, over).reduce((a, b) => a + b, 0);
  });
  return out;
}
/** Takes so many out of a trade, of all its groups and ages in proportion. Gives how many of each. */
function takeFrom(block: Block, r: number, k: number, many: number): Float64Array {
  const crew = Array.from({ length: C * 4 }, (_, i) => at(block, t.CREW, crewRow(r, k, Math.floor(i / 4), i % 4))), going = spread(Math.min(many, sum(crew, 'a trade')), crew);
  going.forEach((n, i) => { if (n > 0) add(block, t.CREW, crewRow(r, k, Math.floor(i / 4), i % 4), -n); });
  return going;
}
/** Posts that need no long learning. A service is staffed by its council at once, if need be from needless work and then from the offices; the others fill by and by. */
function hire(block: Block, r: number): number {
  let took = 0;
  KINDS.forEach((kind, k) => {
    if (kind.learn > 0 || kind.staff === 0 || endingOf(block, r, k) > 0) return;
    const posts = linesOf(block, r, k).run * staffOf(block, r, k, kind.staff), open = posts - crewOf(block, r, k), service = SERVICES.includes(k);
    if (open <= 0) return;
    // Who is called to a kitchen or a clinic comes at once where people trust their council. Where they do not, posts fill like any other.
    const many = service && comeOf(block, r) === 1000 ? open : Math.min(open, Math.floor(posts * LEARN.hire / 1000)), came = enter(block, r, k, many, [0, 1, 2]);
    let left = many - came;
    took += came;
    if (!service || comeOf(block, r) < 1000) return;
    for (const from of [...KINDS.keys()].filter(isNeedless).concat(OFFICES)) {
      if (left <= 0) return;
      takeFrom(block, r, from, left).forEach((n, i) => { if (n > 0) { add(block, t.CREW, crewRow(r, k, Math.floor(i / 4), i % 4), n); left -= n; } });
    }
  });
  return took;
}

/** Moves persons of one group to another group or region: all ages in proportion, and their trades with them. */
function movePersons(block: Block, from: [r: number, g: number], to: [r: number, g: number], many: number): void {
  const [r, g] = from, [s, h] = to;
  if (many === 0 || (r === s && g === h)) return;
  const row = ageRow(r, g), ages = Array.from({ length: A }, (_, age) => block.cells[t.AGE.low + row + age]!), going = spread(many, ages);
  for (let band = 0; band < 3; band++) {
    let n = 0;
    for (let age = BANDS[band]!; age < BANDS[band + 1]!; age++) n += going[age]!;
    leaveTrades(block, r, g, band, n, bandSize(block, r, g, band)).slice(0, W).forEach((x, k) => { if (x > 0) add(block, t.CREW, crewRow(s, k, h, band), x); });
  }
  going.forEach((n, age) => { if (n > 0) { add(block, t.AGE, row + age, -n); add(block, t.AGE, ageRow(s, h) + age, n); } });
}

/**
 * Who lives in danger or badly asks for a place, and is matched once with a sound empty home: first in the region, where there is work in reach, and then in
 * another region that has both homes and open posts.
 */
function movers(game: Game, done: Done): void {
  const { block, world } = game, regions = regionsOf(world), round = at(block, t.HEAD.round, 0);
  const places = (r: number) => Array.from({ length: Q }, (_, q) => q).filter((q) => at(block, QUARTER.kind, r * Q + q) !== 0);
  const badly = (r: number, q: number): [danger: number, poor: number] => {
    const row = r * Q + q, people = at(block, t.LIVING, row), sound = at(block, QUARTER.places[0]!, row), poor = at(block, QUARTER.places[1]!, row);
    return [Math.max(0, people - sound - poor), Math.min(poor, Math.max(0, people - sound))];
  };
  const empty = (r: number, q: number): number => Math.max(0, at(block, QUARTER.places[0]!, r * Q + q) - at(block, t.LIVING, r * Q + q), keptForWork(game, r, q));
  const go = (r: number, q: number, s: number, p: number, many: number): void => {
    const a = at(block, QUARTER.kind, r * Q + q), b = at(block, QUARTER.kind, s * Q + p), base = (a - 1) * 4, to = (b - 1) * 4;
    if (r !== s || a !== b) split(many, [0, 1, 2, 3].map((i) => peopleOf(block, r, base + i))).forEach((n, i) => movePersons(block, [r, base + i], [s, to + i], n));
    add(block, t.LIVING, r * Q + q, -many); add(block, t.LIVING, s * Q + p, many);
    if (r !== s) { add(block, t.MOVE[7]!, r, many); add(block, t.MOVE[6]!, s, many); }
    add(block, t.MOVE[1]!, r, many); add(block, t.MOVE[2]!, r, many);
  };
  if (round % 4 === 0) for (const r of regions) for (const i of [1, 2, 6, 7]) put(block, t.MOVE[i]!, r, 0);
  for (const r of regions) {
    // The quarter with the most posts for each of its people draws first, so that homes beside work fill first.
    const ways = done.closing.ways[r]!, open = places(r).filter((q) => empty(r, q) > 0).sort((a, b) => ways.filled[b]! * Math.max(1, at(block, t.LIVING, r * Q + a)) - ways.filled[a]! * Math.max(1, at(block, t.LIVING, r * Q + b)) || a - b);
    // Who has the longest way comes first: those of the quarters with the fewest posts for their people.
    const from = places(r).sort((a, b) => ways.filled[a]! * Math.max(1, at(block, t.LIVING, r * Q + b)) - ways.filled[b]! * Math.max(1, at(block, t.LIVING, r * Q + a)) || a - b);
    for (const danger of [true, false]) for (const p of open) for (const q of from) {
      if (p === q) continue;
      const people = at(block, t.LIVING, r * Q + q), many = Math.min(empty(r, p), danger ? badly(r, q)[0] : Math.min(badly(r, q)[1], Math.floor(people * PEOPLE.moveMost / 1000)));
      if (many > 0) go(r, q, r, p, many);
    }
  }
  for (const s of regions) {
    // Work that nobody here can do, and a home for who comes to do it.
    let posts = 0;
    KINDS.forEach((kind, k) => { posts += Math.max(0, linesOf(block, s, k).run * staffOf(block, s, k, kind.staff) - crewOf(block, s, k)); });
    for (const p of places(s)) for (const r of regions) {
      if (r === s || posts <= 0) continue;
      for (const q of places(r)) {
        const many = Math.min(empty(s, p), posts * 2, badly(r, q)[0] + badly(r, q)[1], Math.floor(at(block, t.LIVING, r * Q + q) * PEOPLE.moveMost / 2000));
        if (many > 0) { go(r, q, s, p, many); posts -= Math.floor(many / 2); }
      }
    }
  }
  if (round % 4 === 3) for (const r of regions) {
    const h = homesOf(block, r), waits = h.endangered + h.poor;
    // Who wished to go a year ago and still does.
    put(block, t.MOVE[8]!, r, Math.min(at(block, t.MOVE[0]!, r), waits)); put(block, t.MOVE[0]!, r, waits);
  }
  const clinics = done.closing.asks.filter((a) => a.sys === 'W' && a.row === CLINICS);
  // Of those without a clinic, one in so many cannot work in the next round.
  for (const r of regions) put(block, t.MOVE[9]!, r, Math.floor(Math.max(0, peopleOf(block, r) - Math.floor((clinics.find((a) => a.r === r)?.got ?? 0) * KINDS[CLINICS]!.serves! / ROUND_DAYS)) / PEOPLE.sick));
}

/** Persons who die by a blow, out of the quarters in danger and their groups. */
export function killed(block: Block, r: number, land: number, many: number): void {
  const base = (land - 1) * 4, sizes = [0, 1, 2, 3].map((i) => peopleOf(block, r, base + i));
  split(Math.min(many, sum(sizes, 'people')), sizes).forEach((n, i) => {
    const g = base + i, row = ageRow(r, g), dead = spread(n, Array.from({ length: A }, (_, age) => at(block, t.AGE, row + age)));
    for (let band = 0; band < 3; band++) { let going = 0; for (let age = BANDS[band]!; age < BANDS[band + 1]!; age++) going += dead[age]!; leaveTrades(block, r, g, band, going, bandSize(block, r, g, band)); }
    dead.forEach((x, age) => { if (x > 0) add(block, t.AGE, row + age, -x); });
    settle(block, r, land, -n);
    add(block, t.LIVES[1]!, r, n);
  });
}

/** What a round gave off, by region: told to Sky in the phase Run, when it is known what ran. */
export function carbonOf(game: Game, done: Done): void {
  const { mail, block, world } = game, by = new Float64Array(world.regions.length), robots = new Float64Array(world.regions.length), rice = CROP_LIST.findIndex((c) => c.name === 'rice');
  for (const a of done.closing.asks) {
    if (a.sys === 'W') { by[a.r]! += a.carbon * a.got; if (a.row === ROBOT_WORKS) robots[a.r]! += a.got * 5; }
    if (a.sys === 'L' && a.row === rice && a.got > 0) mail.send(SAY.methane, a.r, a.got * LAND.methane);
  }
  by.forEach((kg, r) => {
    if (kg > 0) mail.send(SAY.burnt, r, kg);
    if (robots[r]! > 0) mail.send(SAY.robots, r, robots[r]!);
    const burnt = (slot: number) => done.start[r * THINGS + STATION + slot]! - done.have[r * THINGS + STATION + slot]!;
    mail.send(SAY.stations, r, burnt(0) * SKY.coal + burnt(1) * SKY.gas);
    mail.send(SAY.fires, r, peopleOf(block, r) * SKY.fires);
  });
}
