// What the twenty systems ask for at a closing (ENGINE.md section 4, phase Ask, and section 5). Nothing changes here. The opening asks the same questions
// once more of the same tables, to learn what each region will want to have.
import { at, type Block } from './block';
import {
  BUILD, BUILDERS, CLINICS, COAL_PITS, COAL_STATION, COUNCIL, CROP_LIST, DAY, FARMING, FIRM, GAS_STATION, isLineOf, isNeedless, KINDS, KITCHENS, LAND, LEARN, NEED, OFFICE, OFFICES, OIL_WELLS, OTHER, type Other, PARTS_WORKS,
  REACTION, SCHOOLS, TRIP, WATERWORKS, WAYS, WORKSHOPS,
} from './data';
import type { Claim, Pair } from './grant';
import { groundOf } from './ground';
import { type Going, type Journeys, journeys, type Town, townOf } from './journey';
import type { Sys } from './layout';
import { aged, cameTo, comeOf, crewOf, linesOf, regionsOf, ROUND_DAYS, spread, tradesOf } from './life';
import * as t from './tables';
import { BANDS, CHOICE, crewRow, isWoman, LOT, lotRow, PROJECT, Q, RAN, RUN_AGREED, RUN_ORDERED, RUN_SHORT, RUN_STOPPED, standRow, TRAIN_KIND, TRAIN_MANY, W } from './tables';
import { metresOnFoot } from './walk';
import { split } from './whole';
import { type Game, GOODS, MINUTES, peopleOf, SITE_GOODS, STEEL, THINGS, WATER } from './world';

const { C } = t;
/** Uses of an hour, in the order of the table `use`. */
export const WORKS = 0, FIELD = 1, BUILDING = 2, MENDING = 3, HOME = 4, CARE = 5, JOURNEY = 6, GUARD = 7, LEARNING = 8, GOVERNING = 9, REST = 10;
/** What held something back, beside the 38 things and the full yard (39): numbers of `ran` and `project`. */
export const NO_HANDS = 40, NO_REACH = 41, NO_BUILDERS = 42, STOPPED = 43, WORN = 44, NO_TIME = 45, STAYS_AWAY = 46, LATE = 47;
export const HELD: Readonly<Record<number, string>> = {
  [NO_HANDS]: 'people in this trade', [NO_REACH]: 'people who can get here in time', [NO_BUILDERS]: 'builders', [STOPPED]: 'the council has stopped it', [WORN]: 'parts: the lines are worn out', [NO_TIME]: 'it takes its rounds', [STAYS_AWAY]: 'trust: people stay away from work', [LATE]: 'goods that come late: office work is left undone',
};
const CLOTH = 13, FERTILISER = 2, CHILDREN = 100;

export interface Ask {
  sys: Sys;
  /** What it is for, for the throw that settles ties and for messages. */
  name: string;
  r: number;
  claim: Claim;
  /** Which use of an hour its minutes are, and the minutes of each group in one unit: work, and the way to it. */
  use: number;
  work: readonly number[] | null;
  way: readonly number[] | null;
  /** Kind of works, crop, project, stretch or trade, as the system that asks counts them. */
  row: number;
  goods: 'used' | 'site' | 'over';
  makes: readonly (readonly [good: number, kg: number])[];
  carbon: number;
  waited: number;
  /** What held it back before anybody was asked. */
  held: { why: number; much: number; where: number } | null;
  /** What was wanted before that. */
  wanted: number;
  /** Of a works, persons: the whole trade, those with a post they get to, and those of them whose post runs. */
  hands: { all: number; there: number; posts: number } | null;
  /** Units that are only known when rank 1 has been heard. */
  later: (() => number) | null;
  got: number;
}

/** What a closing has worked out so far. It is never saved. */
export interface Closing {
  asks: Ask[];
  ways: Journeys[];
  /** By region and kind: who learns, where, and how many teachers that takes from the floor. */
  training: Training[][];
}
export interface Training { kind: number; learners: number; teachers: number; workshop: boolean }

/** Persons in groups of a hundred, the last one perhaps not full. */
export const hundreds = (people: number): number => Math.floor((people + 99) / 100);

/** Everything that is asked for in a round, region by region in their order. */
export function allAsks(game: Game): Closing {
  const closing: Closing = { asks: [], ways: [], training: [] };
  for (const r of regionsOf(game.world)) {
    closing.ways.push(waysOf(game, r));
    closing.training.push(trainingOf(game.block, r));
    asksOfRegion(game, r, closing);
  }
  return closing;
}

/** Posts of a quarter in the kinds that have a place, without fields and sites. */
export function postsOf(block: Block, r: number): Float64Array {
  const posts = new Float64Array(Q);
  for (let q = 0; q < Q; q++) KINDS.forEach((kind, k) => { if (k !== FARMING && k !== BUILDERS) posts[q]! += at(block, t.STANDING, standRow(r, q, k)) * staffOf(block, r, k, kind.staff); });
  return posts;
}
/** Hours of a shift in works of a kind, as its council has decided. */
export function shiftOf(block: Block, r: number, kind: number): number {
  const run = at(block, CHOICE.value, r * t.O + kind);
  return run < RUN_SHORT ? DAY.shift : DAY.shift - ((run - RUN_SHORT) >> 1) - 1;
}
/** Lines of a needless kind that end in a round, as its council has decided. */
export const endingOf = (block: Block, r: number, kind: number): number => (isNeedless(kind) ? at(block, CHOICE.value, r * t.O + t.ENDING + kind - OFFICES - 1) : 0);
/** What somebody in such a shift is paid for, minutes a day over the whole week. */
export const paidIn = (hours: number): number => Math.floor(hours * 60 * DAY.workDays[0]! / DAY.workDays[1]!);
/** Who staffs one line that runs its usual hours: more when shifts are shorter, and every shift hands over once. */
export function staffOf(block: Block, r: number, kind: number, staff: number): number {
  const many = handsOf(block, r, kind, staff), made = (hours: number): number => hours * 60 - DAY.handOver, hours = shiftOf(block, r, kind);
  return hours === DAY.shift ? many : Math.floor((many * made(DAY.shift) + made(hours) - 1) / made(hours));
}
/** The same in plain shifts: fewer with better tools, and in offices with drafts that somebody checks. */
function handsOf(block: Block, r: number, kind: number, staff: number): number {
  const saved = kind === OFFICES ? Math.floor(at(block, t.MACHINE.use[1]!, r) * (OFFICE.drafts - OFFICE.check) / 1000) : 0;
  return staff - Math.floor(staff * at(block, RAN.tools, r * W + kind) / 1000) - Math.floor(staff * saved / 1000);
}
/** Those of the posts for which there is a hand who knows the trade, by quarter. The others stay empty wherever they stand. */
function staffedOf(block: Block, r: number): Float64Array {
  const staffed = new Float64Array(Q);
  KINDS.forEach((kind, k) => {
    if (k === FARMING || k === BUILDERS || kind.staff === 0) return;
    const staff = staffOf(block, r, k, kind.staff), posts = Float64Array.from({ length: Q }, (_, q) => at(block, t.STANDING, standRow(r, q, k)) * staff), all = posts.reduce((a, b) => a + b, 0);
    spread(Math.min(all, crewOf(block, r, k)), posts).forEach((n, q) => { staffed[q]! += n; });
  });
  return staffed;
}
/** A place with the ways on foot over its own ground. */
export const groundTown = (game: Game, r: number): Town => { const ground = groundOf(game.world.life!.places[r]!); return townOf(game.block, r, (...cells) => metresOnFoot(ground, ...cells)); };
/** Who goes where to work in a region, as its people, posts and lines stand now. It writes nothing. */
export function waysOf(game: Game, r: number, heard?: (going: Going) => void): Journeys {
  const { block } = game, town = groundTown(game, r), living = new Float64Array(Q);
  for (const q of town.quarters) q.near = Math.min(q.people, cameTo(game, r, q.q));
  for (const q of town.quarters) living[q.q] = q.people;
  let workers = 0;
  KINDS.forEach((_, k) => { if (k !== FARMING && k !== BUILDERS) workers += crewOf(block, r, k); });
  return journeys(town, spread(workers, living), staffedOf(block, r), heard);
}

/** Who learns a trade in a round: on the floor beside the crew where posts are empty, and in the workshops what the district has decided. */
function trainingOf(block: Block, r: number): Training[] {
  const out: Training[] = [];
  let free = 0;
  for (let g = 0; g < C; g++) for (const band of [0, 1]) free += aged(block, r, g, BANDS[band]!, BANDS[band + 1]!) - tradesOf(block, r, g, band);
  const take = (kind: number, want: number, ratio: number, workshop: boolean): void => {
    const learners = Math.floor(Math.min(want, free, crewOf(block, r, kind) * ratio) / 10) * 10;
    if (learners <= 0) return;
    free -= learners;
    out.push({ kind, learners, teachers: Math.floor((learners + ratio - 1) / ratio), workshop });
  };
  const chosen = at(block, CHOICE.value, r * t.O + TRAIN_KIND) - 1;
  if (chosen >= 0) take(chosen, Math.min(at(block, CHOICE.value, r * t.O + TRAIN_MANY), linesOf(block, r, WORKSHOPS).run * LEARN.seats), LEARN.ratio, true);
  KINDS.forEach((kind, k) => {
    if (kind.learn === 0) return;
    const { run } = linesOf(block, r, k), crew = crewOf(block, r, k), lack = run * staffOf(block, r, k, kind.staff) - crew;
    if (lack > 0 && run > 0) take(k, Math.min(lack, Math.floor(crew * LEARN.onFloorMost / 1000)), LEARN.onFloor, false);
  });
  return out;
}

/** Of a thousand minutes at home, those that men take. */
export const menOf = (block: Block, r: number): number => NEED.menShare + Math.floor((NEED.menCustom - NEED.menShare) * at(block, t.HABITS.step, r * 6) / 3);
function asksOfRegion(game: Game, r: number, closing: Closing): void {
  const { block, world } = game, { asks } = closing, from = r * THINGS, people = peopleOf(block, r), season = at(block, t.HEAD.round, 0) % 4;
  if (people === 0) return;
  const groups = Array.from({ length: C }, (_, g) => aged(block, r, g, DAY.grown, DAY.old));
  const push = (sys: Sys, name: string, rank: number, units: number, more: Partial<Omit<Ask, 'claim'>> & { takes?: readonly Pair[]; noon?: number; evening?: number } = {}): Ask => {
    const { takes = [], noon = 0, evening = 0, ...rest } = more, all: Pair[] = [...takes];
    const ask: Ask = { sys, name, r, claim: { rank, place: r, units: Math.max(0, units), noon, evening, takes: all }, use: -1, work: null, way: null, row: 0, goods: 'used', makes: [], carbon: 0, waited: 0, held: null, wanted: units, hands: null, later: null, got: 0, ...rest };
    for (let g = 0; g < C; g++) { const minutes = (ask.work?.[g] ?? 0) + (ask.way?.[g] ?? 0); if (minutes > 0) all.push([from + MINUTES + g, minutes]); }
    asks.push(ask);
    return ask;
  };
  const good = (g: number, kg: number): Pair => [from + GOODS + g, kg];
  /** Work at home, by who does it: men carry what the habit of sharing gives them. */
  const men = menOf(block, r);
  const atHome = (minutes: number): number[] => {
    const women = split(minutes - Math.floor(minutes * men / 1000), groups.map((n, g) => (isWoman(g) ? n : 0))), others = split(Math.floor(minutes * men / 1000), groups.map((n, g) => (isWoman(g) ? 0 : n)));
    return women.map((n, g) => n + others[g]!);
  };
  const byMen = (minutes: number): number[] => split(minutes, groups.map((n, g) => (isWoman(g) ? 0 : n)));
  const crewBy = (kind: number): number[] => Array.from({ length: C }, (_, g) => [0, 1, 2, 3].reduce((n, band) => n + at(block, t.CREW, crewRow(r, kind, g, band)), 0));

  /** Of a thousand who are called, those who come. */
  const come = comeOf(block, r), noHands = come < 1000 ? STAYS_AWAY : NO_HANDS, comes = (n: number): number => Math.floor(n * come / 1000);

  // ---- Works. A line-day is a unit. What the crew can staff and who can get there is known before anything is shared out.
  const ways = closing.ways[r]!, training = closing.training[r]!;
  const total = (by: Float64Array): number => by.reduce((a, b) => a + b, 0), filled = total(ways.filled);
  // Who rides crushed needs time to get over it. In thousandths of a minute each way for everybody who travels, because a crowd is not told apart by trade.
  const tired = filled === 0 ? 0 : Math.floor(WAYS.tired * 1000 * total(ways.crushed) / filled);
  const onTime = Math.min(1000, Math.floor(at(block, t.COUNCILS.work, r) * 1000 / (1000 - OFFICE.slack)));
  const services: Partial<Record<number, Ask>> = {};
  const needOf: Partial<Record<number, number>> = { [KITCHENS]: people, [WATERWORKS]: people, [CLINICS]: people, [SCHOOLS]: children(block, r) };
  KINDS.forEach((kind, k) => {
    if (kind.staff === 0 || k === FARMING || k === BUILDERS) return;
    const { run, still } = linesOf(block, r, k), choice = at(block, CHOICE.value, r * t.O + k), row = r * W + k;
    if (run + still === 0) return;
    const more = choice === RUN_AGREED || choice === RUN_ORDERED, pace = more ? 1000 + DAY.shiftMore : 1000, staff = staffOf(block, r, k, kind.staff), shift = paidIn(shiftOf(block, r, k)), paid = staff * shift;
    let wanted = choice === RUN_STOPPED ? 0 : Math.floor(run * ROUND_DAYS * pace / 1000);
    // A claim is at most the need.
    if (needOf[k] !== undefined) wanted = Math.min(wanted, Math.floor((needOf[k]! * ROUND_DAYS + kind.serves! - 1) / kind.serves!));
    const teachers = training.reduce((n, x) => n + (x.kind === k ? x.teachers : 0), 0), crew = crewBy(k), hands = Math.max(0, crew.reduce((a, b) => a + b, 0) - teachers);
    const byHands = Math.floor(comes(hands) * Math.floor(shift * pace / 1000) * ROUND_DAYS / paid);
    const hired = Math.min(byHands, Math.floor(run * ROUND_DAYS * pace / 1000));
    let all = 0, beyond = 0, most = 0, minutes = 0, worst = 0;
    for (let q = 0; q < Q; q++) {
      const here = at(block, t.STANDING, standRow(r, q, k));
      if (here === 0) continue;
      all += here;
      // Of a million hands for this quarter, those who have no way to it.
      const staffed = ways.filled[q]! + ways.beyond[q]!, lost = staffed > 0 ? here * Math.floor(ways.beyond[q]! * 1_000_000 / staffed) : 0;
      if (lost > most) { most = lost; worst = q; }
      beyond += lost;
      if (ways.filled[q]! > 0) minutes += here * Math.floor(ways.minutes[q]! * 1000 / ways.filled[q]!);
    }
    // Output follows who can fill the posts: of the hands there are, those who live where they can get there in time.
    const there = all === 0 ? 0 : hired - Math.floor(hired * Math.floor(beyond / all) / 1_000_000), able = Math.min(wanted, there);
    // What a kitchen cooks and a clinic gives out must be shared out, written down and fetched first. Where that was left undone, it comes a round later.
    const units = k === KITCHENS || k === CLINICS ? Math.min(able, Math.floor(run * ROUND_DAYS * onTime / 1000)) : able;
    const held = units < able ? { why: LATE, much: Math.floor((able - units) * kind.serves! / ROUND_DAYS), where: 0 } : wanted === 0 || units >= wanted ? (choice === RUN_STOPPED ? { why: STOPPED, much: run, where: 0 } : run === 0 ? { why: WORN, much: still, where: 0 } : null)
      : hired - there > wanted - hired ? { why: NO_REACH, much: Math.floor((wanted - there) * staff / ROUND_DAYS), where: worst + 1 } : { why: noHands, much: Math.floor((wanted - byHands) * staff / ROUND_DAYS), where: 0 };
    const oneWay = all === 0 ? 0 : Math.floor(minutes / all) + tired, way = Math.floor(staff * oneWay * 2 * DAY.workDays[0]! / (1000 * DAY.workDays[1]!));
    const trade = crew.reduce((a, b) => a + b, 0), placed = Math.min(trade, (run + still) * staff), arrive = all === 0 ? 0 : placed - Math.floor(placed * Math.floor(beyond / all) / 1_000_000);
    services[k] = push('W', kind.name, kind.rank, units, {
      use: WORKS, work: split(paid, crew), way: split(way, crew), row: k, makes: kind.makes ?? [], carbon: kind.carbon ?? 0, noon: kind.noon ?? 0, evening: kind.evening ?? 0,
      takes: (kind.takes ?? []).map(([g, kg]) => good(g, kg)), held, wanted: Math.max(wanted, 0), waited: at(block, RAN.waited, row),
      hands: { all: trade, there: arrive, posts: Math.min(arrive, choice === RUN_STOPPED ? 0 : run * staff) },
    });
  });
  /** Persons a service reaches with what it was granted. */
  const reached = (k: number): number => { const ask = services[k]; return ask ? Math.floor(ask.got * KINDS[k]!.serves! / ROUND_DAYS) : 0; };

  // ---- Needs. A hundred people are a unit.
  const round = (minutes: number): number => minutes * 100 * ROUND_DAYS;
  push('N', 'light and heat', 1, hundreds(people), { noon: NEED.noon, evening: NEED.evening });
  push('N', 'household goods', 4, hundreds(people), { takes: [good(CLOTH, 100 * NEED.goods)] });
  push('N', 'housework', 1, hundreds(people), { use: HOME, work: atHome(round(NEED.clean + NEED.cookLeft)) });
  const small = ageSum(block, r, 0, NEED.childFrom), pupils = children(block, r), old = ageSum(block, r, 75, t.A);
  push('N', 'care of children and the old', 1, Math.floor((small * NEED.child + pupils * NEED.childAt + old * NEED.elder + 999) / 1000), { use: CARE, work: atHome(1000 * ROUND_DAYS) });
  // By hand, for what rank 1 was really refused.
  // Who stays away from work does not rest: he queues, mends and trades for what the works no longer give. So a day does not grow shorter by it.
  if (come < 1000) push('N', 'seeing to their own', 0, 1, { use: HOME, work: groups.map((_, g) => Math.floor((Array.from({ length: W }, (_x, k) => crewBy(k)[g]!).reduce((x, y) => x + y, 0)) * (1000 - come) / 1000) * DAY.paid * ROUND_DAYS) });
  push('N', 'cooking at home', 2, 0, { use: HOME, work: atHome(round(NEED.cook - NEED.cookLeft)), later: () => hundreds(Math.max(0, people - reached(KITCHENS))) });
  push('N', 'carrying water', 2, 0, { use: HOME, work: atHome(round(NEED.carry)), later: () => hundreds(Math.max(0, people - reached(WATERWORKS))) });
  push('N', 'minding children', 2, 0, { use: CARE, work: atHome(round(NEED.mind - NEED.childAt)), later: () => Math.floor((Math.max(0, pupils - reached(SCHOOLS)) + CHILDREN - 1) / CHILDREN) });

  // ---- Councils and guards
  const millions = Math.max(1, Math.floor((people + 500_000) / 1_000_000));
  push('C', 'council tasks', 3, tasksOf(game, r), { use: GOVERNING, work: split(COUNCIL.minutes * millions, groups) });
  const core = at(block, t.BAND.core, r) > 0 || at(block, t.BAND.arms, r) > 0;
  if (core) push('R', 'guards', 1, Math.floor(REACTION.guards * people / 1_000_000), { use: GUARD, work: byMen(DAY.paid * ROUND_DAYS) });

  // ---- Land. A hectare is a unit; every season of a crop asks for its work and water.
  const farmers = crewBy(FARMING);
  // Planting and reaping are done within weeks. Better tools and a longer day help here as they do in a works.
  const runs = at(block, CHOICE.value, r * t.O + FARMING), longer = runs === RUN_AGREED || runs === RUN_ORDERED ? 1000 + DAY.shiftMore : 1000, saved = at(block, RAN.tools, r * W + FARMING);
  let farmHours = Math.floor(comes(farmers.reduce((a, b) => a + b, 0)) * DAY.paid * LEARN.season * longer / 1000);
  const will = at(block, t.FIELDS.will, r);
  CROP_LIST.forEach((crop, c) => {
    const sown = Math.floor(at(block, t.AREA[crop.area]!, r) * will / 1000), grows = (season - crop.sow + 4) % 4 <= (crop.reap - crop.sow + 4) % 4;
    if (sown === 0 || !grows) return;
    const reaping = season === crop.reap, whole = reaping ? crop.reaping : crop.work, minutes = whole - Math.floor(whole * saved / 1000), byHands = Math.floor(farmHours / minutes), units = Math.min(sown, byHands);
    farmHours -= units * minutes;
    push('L', reaping ? `harvest of ${crop.name}` : `fields of ${crop.name}`, 4, units, {
      use: FIELD, work: split(minutes, farmers), row: c, wanted: sown, takes: reaping ? [] : [[from + WATER, crop.water]], held: units < sown ? { why: noHands, much: Math.floor((sown - units) * minutes / (DAY.paid * LEARN.season)), where: 0 } : null,
    });
    if (season === crop.sow) push('L', `fertiliser for ${crop.name}`, 4, sown, { row: 100 + c, takes: [good(FERTILISER, LAND.fertiliser)] });
  });

  // ---- Mending: parts that give worn lines their life back.
  KINDS.forEach((kind, k) => {
    if (kind.parts === 0) return;
    for (let p = 0; p < t.LOTS; p++) {
      const row = lotRow(r, k, p), lines = at(block, LOT.running, row) + at(block, LOT.shut, row), repair = at(block, LOT.repair, row);
      const points = Math.min(BUILD.mendMost, BUILD.mendTo - repair);
      if (lines === 0 || points <= 0) continue;
      const first = repair < 350 && [COAL_STATION, GAS_STATION, FIRM, COAL_PITS, OIL_WELLS, PARTS_WORKS].includes(k);
      // A hundredth of the points is a unit.
      push('B', `mending ${kind.name} ${p}`, first ? 0 : 4, 100, { use: MENDING, work: byMen(Math.floor((lines * kind.parts * points * BUILD.mendMinutes + 99) / 100)), row, takes: [good(12, Math.floor((lines * kind.parts * points + 99) / 100))] });
    }
  });
  world.stretches.forEach((s, e) => {
    const km = world.life!.kilometres[e]!, points = Math.min(TRIP.mend, 1000 - at(block, t.TRACK.repair, e));
    if (s.home === r && km > 0 && points > 0) push('T', `track of ${s.name}`, 4, points, { use: MENDING, work: byMen(TRIP.work * km), row: e, takes: [good(STEEL, TRIP.steel * km)] });
  });

  // ---- Sites, the oldest first: builders go where work has begun.
  const builders = crewBy(BUILDERS);
  let buildHours = comes(builders.reduce((a, b) => a + b, 0)) * DAY.paid * ROUND_DAYS;
  for (const row of sitesOf(block, r)) {
    const left = 100 - at(block, PROJECT.stage, row), need = siteOf(block, row), pace = Math.floor((100 + need.rounds - 1) / need.rounds), wanted = Math.min(left, pace), minutes = Math.floor(at(block, PROJECT.needed, row) / 100);
    const units = Math.min(wanted, Math.floor(buildHours / Math.max(1, minutes)));
    buildHours -= units * minutes;
    const kind = at(block, PROJECT.kind, row);
    push('B', `site ${row} of ${nameOf(kind)}`, 6, units, {
      use: BUILDING, work: split(minutes, builders), row, goods: 'site', takes: need.kg.flatMap((kg, i) => (kg > 0 ? [good(SITE_GOODS[i]!, Math.floor(kg / 100))] : [])), wanted,
      waited: at(block, t.HEAD.round, 0) - at(block, PROJECT.begun, row), held: units < wanted ? { why: NO_BUILDERS, much: Math.floor((wanted - units) * minutes / (DAY.paid * ROUND_DAYS)), where: 0 } : null,
    });
  }

  // ---- Learning. Ten who learn are a unit.
  for (const x of training) push('P', `learning ${KINDS[x.kind]!.name} ${x.workshop ? 'in the workshop' : 'on the floor'}`, 6, Math.floor(x.learners / 10), { use: LEARNING, work: split(10 * LEARN.day * ROUND_DAYS, groups), row: x.kind * 2 + (x.workshop ? 1 : 0) });

  // ---- What is promised to the world outside a window. A tonne is a unit.
  for (const [g, tonnes] of world.life!.places[r]!.go) push('S', `promised outside ${g}`, 3, tonnes, { goods: 'over', row: g, takes: [good(g, 1000)] });
}

const ageSum = (block: Block, r: number, from: number, to: number): number => Array.from({ length: C }, (_, g) => aged(block, r, g, from, to)).reduce((a, b) => a + b, 0);
/** Children who should have a place in a creche or a school. */
export const children = (block: Block, r: number): number => ageSum(block, r, NEED.childFrom, NEED.childTo);

export const nameOf = (kind: number): string => KINDS[kind]?.name ?? (OTHER as unknown as Record<number, Other>)[kind]?.name ?? 'nothing';
/** What a whole site takes: kg of the four goods, and the fewest rounds. Lines of way go by the kilometre, tools by ten lines. */
export function takesOf(kind: number, lines: number, metres: number, inRooms = false): { kg: number[]; rounds: number; minutes: number } {
  const { site, rounds } = KINDS[kind] ?? (OTHER as unknown as Record<number, Other>)[kind]!;
  const kg = site.map((tonnes) => (isLineOf(kind) ? Math.floor(tonnes * lines * metres / 100) * 100 : tonnes * (inRooms ? OFFICE.refit : 1000) * lines));
  return { kg, rounds, minutes: Math.floor(Math.max(BUILD.least, kg[0]! * BUILD.minutes) / 100) * 100 };
}
/** The same for a project that stands in its row. `due` keeps the metres of a way. */
export const siteOf = (block: Block, row: number): ReturnType<typeof takesOf> => takesOf(at(block, PROJECT.kind, row), at(block, PROJECT.lines, row), at(block, PROJECT.due, row), at(block, PROJECT.rooms, row) > 0);
/** Live sites of a region, the oldest first. */
export function sitesOf(block: Block, r: number): number[] {
  const rows: number[] = [], { low, rows: many } = PROJECT.state;
  for (let row = 0; row < many; row++) if (block.cells[low + row] !== 0 && at(block, PROJECT.region, row) === r) rows.push(row);
  return rows.sort((a, b) => at(block, PROJECT.begun, a) - at(block, PROJECT.begun, b) || a - b);
}
/** Matters a council has to settle in a round: success makes more to decide. */
export function tasksOf({ block }: Game, r: number): number {
  let works = 0;
  KINDS.forEach((kind, k) => { if (kind.staff > 0 && linesOf(block, r, k).run > 0) works++; });
  let orders = 0;
  for (let k = 0; k < W; k++) if (at(block, CHOICE.value, r * t.O + k) > RUN_STOPPED) orders++;
  // So is work that is being ended, trade by trade.
  for (let k = 0; k < W; k++) if (endingOf(block, r, k) > 0) orders++;
  return COUNCIL.tasks + sitesOf(block, r).length + orders + Math.floor(works / 10) + (at(block, t.MEETING.state, r) > 0 ? 1 : 0);
}
