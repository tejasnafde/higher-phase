// What screens, scripts and bots read of a living world. Every figure is worked out from the tables when it is asked for: nothing is copied and nothing is
// written. A refused act, an idle works and a waiting site all say what is missing, how much of it, and where.
import { BUILDING, FIELD, groundTown, GUARD, HELD, JOURNEY, nameOf, shiftOf, siteOf, sitesOf, staffOf, waysOf, WORKS } from './asks';
import { at, attempt, type Block, col, cols } from './block';
import { BUILD, BUS, DAY, FARMING, isLineOf, KINDS, OTHER, type Other, RAIL, SERVICES, WAYS } from './data';
import { GOALS } from './goals';
import { cannotStand, FIELD as FARMLAND, fieldsUnder, type Ground } from './ground';
import { type Going, journeys, metresBetween, minutesTo as ringsOf, mostOnLine, placesOn, roomOnLine, type Town } from './journey';
import { aged, crewOf, linesOf, meanTrust, ROUND_DAYS } from './life';
import { settingOf } from './settings';
import { beginSite, groundAt, type NewSite, quartersOf, sizeOf, takenCells } from './sites';
import { homesOf } from './systems';
import * as t from './tables';
import { A, C, isOrdered, L, LINE, LIVING, LOOKING, PLOT, PROJECT, Q, QUARTER, RAN, RIDERS, RUN_SHORT, STANDING, standRow, W, WAY } from './tables';
import { GOODS, type Game, type Lack, PASSING, peopleOf, THINGS } from './world';

/** The goods by number. */
export const GOOD_NAMES = ['grain and pulses', 'animal food', 'fertiliser', 'returned nutrients', 'coal', 'oil and gas', 'ore', 'steel', 'copper', 'cement', 'plain chips', 'fine chips', 'parts and machines', 'cloth and household goods', 'medicine', 'timber'] as const;
const GROUPS = ['women of the town who were kept out', 'men of the town who were kept out', 'women of the town', 'men of the town', 'women of the country who were kept out', 'men of the country who were kept out', 'women of the country', 'men of the country'];
/** What a number of `ran` or `project` means: a thing and one, that the yard is full, or one of the reasons of asks.ts. */
export function wordsFor(why: number): string {
  const thing = why - 1;
  if (why === 0) return '';
  if (HELD[why]) return HELD[why];
  if (thing === THINGS) return 'room in the yard';
  if (thing >= GOODS) return GOOD_NAMES[thing - GOODS]!;
  if (thing < 8) return `hours of ${GROUPS[thing]!}`;
  return thing === 8 ? 'water' : thing === 9 ? 'current by day' : thing === 10 ? 'current in the evening' : thing < 14 ? 'room in the stations' : thing < PASSING ? 'room on the wire' : 'something';
}

export interface JourneyView {
  /** Persons who have work and a way to it, minutes one way, and how many travel longer than the mark. */
  travel: number;
  meanMinutes: number;
  overMark: number;
  /** The mark itself, in minutes one way. */
  mark: number;
}
/** Every grown person once: at work, blocked and by what, or not looking (docs/WORK.md). No act sets any of it. */
export interface LookingView {
  working: number;
  /** Farm hands whom the fields do not call for in this season. They are neither at work nor blocked. */
  waitingForSeason: number;
  /** Would work, and is kept from it: no way to a post, children without a place, no training for the posts that are open, or no post. */
  blocked: { way: number; childCare: number; training: number; post: number };
  /** Never counted against anybody. */
  notLooking: { old: number; studying: number; ill: number; smallChild: number };
}
/** Hours and work, always to be read together: a day that is short because people have no work is no gain. */
export interface WorkView {
  /** Minutes a day of who has work and gets to it: his work and way, and a grown person's share of the work at home. */
  dayAtWork: number;
  /** Persons who would work and are kept from it, as the goal counts them: all who are blocked. */
  noWork: number;
  looking: LookingView;
  /** Persons who ride in trains and buses beyond the places these have. */
  crushed: number;
}
export interface PlaceView extends JourneyView, WorkView {
  name: string;
  people: number;
  /** Minutes a day of work, care and journey for one adult in the last round that closed. It falls when people lose their work: see `dayAtWork` and `noWork`. */
  day: number;
  /** The same for the group whose day is longest. */
  longestDay: number;
  trust: number;
  homes: { sound: number; poor: number; endangered: number; empty: number };
  /** Persons who went without in the last round that closed: food in its worst month, and each of the other needs. */
  without: { food: number; home: number; water: number; light: number; care: number; school: number; goods: number };
}
/** The journeys of a quarter are those to the work that stands in it. For those of the people who live there see `ResidentView`. */
export interface QuarterView extends JourneyView {
  q: number;
  name: string;
  kind: 'town' | 'country';
  east: number;
  north: number;
  people: number;
  sound: number;
  poor: number;
  posts: number;
  /** Posts nobody can reach in time, and people of the quarter with no work in reach. */
  beyond: number;
  idle: number;
  /** People of the quarter who ride crushed. */
  crushed: number;
  works: { kind: number; name: string; lines: number }[];
  /** For each service: persons its lines in this quarter can serve. */
  serves: { kind: number; name: string; persons: number }[];
}
/** The journeys of the people who live in a quarter, wherever they work. `travel` and `idle` together are its workers in trades with a place of work. */
export interface ResidentView extends JourneyView { q: number; people: number; idle: number; crushed: number }
export type Mode = 'within' | 'foot' | 'road' | 'bus' | 'rail';
/** How people of a quarter would come to a spot where nothing stands yet, by the same ways and waits as to any other work. */
export interface WayView {
  quarter: number;
  /** One way. */
  minutes: number;
  /** It is beyond the longest way to work that anybody takes in this game. */
  refused: boolean;
  /** What carries them over the longest part of it. */
  mode: Mode;
  /** One after another: the quarter a stretch ends at, or null at the spot, and the line it rides as a place in the list of `lines`, or -1 on foot. */
  steps: { to: number | null; line: number; mode: Mode }[];
}
/** What the engine would say to a site, without beginning it. */
export interface TrialView {
  /** Why not, or null. */
  why: string | null;
  /** The quarter it would belong to; null when it would found one, or is refused. */
  quarter: number | null;
  /** The cells of a building, row by row from the south-west: why each alone is refused, or null, and whether it is a field. Empty for a line. */
  wide: number;
  deep: number;
  cells: { why: string | null; field: boolean }[];
}
/** People who go from one quarter to another by the same way. */
export interface FlowView {
  home: number;
  work: number;
  people: number;
  /** One way. */
  minutes: number;
  overMark: boolean;
  /** What carries them over the longest part of the way. `within` are those who work in the quarter they live in. */
  mode: Mode;
  /** The lines they ride, one after another, as places in the list that `lines` gives for the same region. */
  lines: number[];
}
/**
 * Who goes where, worked out from where people live and work now. The journeys of `PlaceView` and `QuarterView` are those of the last round that closed,
 * so the sums differ when people moved or something opened since; before the first closing those are nought and these are not.
 */
export interface TravelView {
  residents: ResidentView[];
  /** The biggest first, `FLOWS` at most. */
  flows: FlowView[];
  /** What the list leaves out. */
  rest: { flows: number; people: number };
}
/** Flows that `TravelView` lists at most. */
export const FLOWS = 80;
export interface WorksView { kind: number; name: string; lines: number; shut: number; ran: number; wanted: number; waited: number; run: number; ordered: boolean; hours: number; posts: number; hands: number; missing: Lack | null }
export interface SiteView { row: number; kind: number; name: string; lines: number; quarter: number; other: number; stage: number; roundsLeft: number; minutes: number; seat: number; missing: Lack | null }
/** `room` are its places and `most` who gets in when they are taken, each way before a shift. `crushed` are the riders beyond its places. */
export interface LineView { kind: number; name: string; from: number; to: number; metres: number; riders: number; room: number; most: number; crushed: number }
export interface PlotView { kind: number; name: string; quarter: number; east: number; north: number; wide: number; deep: number; standing: boolean }

const NO_WORK = col('place', 'want work and reach none');
const PROOF = { minutes: cols('proof', 'this quarter: minutes worked')[0]!, days: cols('proof', 'adult-days')[0]! };
const over = (travel: number, minutes: number, mark: number, limit: number): JourneyView => ({ travel, meanMinutes: travel === 0 ? 0 : Math.floor(minutes / travel), overMark: mark, mark: limit });

const lookingRow = (block: Block, rows: readonly number[]): LookingView => {
  const [working, way, childCare, training, trade, neither, old, studying, ill, smallChild, waitingForSeason] = LOOKING.map((c) => rows.reduce((n, row) => n + at(block, c, row), 0)) as [number, number, number, number, number, number, number, number, number, number, number];
  return { working, waitingForSeason, blocked: { way, childCare, training, post: trade + neither }, notLooking: { old, studying, ill, smallChild } };
};
export const lookingAt = (block: Block, r: number): LookingView => lookingRow(block, Array.from({ length: C }, (_, g) => r * C + g));
/** The same for each group of a region, by its name. */
export const lookingBy = ({ block }: Game, r: number): (LookingView & { group: string })[] => Array.from({ length: C }, (_, g) => ({ group: GROUPS[g]!, ...lookingRow(block, [r * C + g]) }));
export function placeOf({ block, world }: Game, r: number): PlaceView {
  const rows = Array.from({ length: Q }, (_, q) => r * Q + q), all = (c: typeof WAY.filled): number => rows.reduce((n, row) => n + at(block, c, row), 0);
  const groups = Array.from({ length: C }, (_, g) => r * C + g), lacking = (c: typeof LIVING): number => groups.reduce((n, row) => n + at(block, c, row), 0);
  const looking = lookingAt(block, r), spent = lacking(PROOF.minutes), atWork = [WORKS, FIELD, BUILDING, JOURNEY, GUARD].reduce((n, use) => n + lacking(t.USE[use]!), 0), noWork = at(block, NO_WORK, r);
  // Farm hands out of season have no day to measure: of them so many are counted as their hours would fill.
  const crews = looking.working + looking.waitingForSeason - crewOf(block, r, FARMING) + Math.floor(lacking(t.USE[FIELD]!) / (DAY.paid * ROUND_DAYS));
  const days = lacking(PROOF.days), [home, water, light, care, school, goods] = t.UNSERVED.rest.map(lacking) as [number, number, number, number, number, number];
  return {
    name: world.places[r]!, people: peopleOf(block, r), ...over(all(WAY.filled), all(WAY.minutes), all(WAY.over), settingOf(block, 'mark')), day: days === 0 ? 0 : Math.floor(spent / days), dayAtWork: days === 0 || crews <= 0 ? 0 : Math.floor(atWork / (crews * ROUND_DAYS)) + Math.floor((spent - atWork) / days), noWork, looking, crushed: all(WAY.crushed), longestDay: groups.reduce((n, row) => Math.max(n, at(block, PROOF.days, row) === 0 ? 0 : Math.floor(at(block, PROOF.minutes, row) / at(block, PROOF.days, row))), 0), trust: meanTrust(block, r), homes: homesOf(block, r),
    without: { food: Math.max(...t.UNSERVED.food.map(lacking)), home, water, light, care, school, goods },
  };
}
export function quarterViews({ block, world }: Game, r: number): QuarterView[] {
  const names = world.life!.places[r]!.quarters;
  return quartersOf(block, r).map((q) => {
    const row = r * Q + q, people = at(block, LIVING, row), sound = Math.min(people, at(block, QUARTER.places[0]!, row)), works = KINDS.map((k, kind) => ({ kind, name: k.name, lines: at(block, STANDING, standRow(r, q, kind)) })).filter((w) => w.lines > 0);
    return {
      q, name: names[q]?.name ?? `New quarter ${q + 1}`, kind: at(block, QUARTER.kind, row) === t.TOWN ? 'town' as const : 'country' as const, east: at(block, QUARTER.east, row), north: at(block, QUARTER.north, row), people, sound, poor: people - sound,
      posts: at(block, WAY.posts, row), beyond: at(block, WAY.beyond, row), idle: at(block, WAY.idle, row), crushed: at(block, WAY.crushed, row), works, ...over(at(block, WAY.filled, row), at(block, WAY.minutes, row), at(block, WAY.over, row), settingOf(block, 'mark')),
      serves: SERVICES.map((kind) => ({ kind, name: KINDS[kind]!.name, persons: at(block, STANDING, standRow(r, q, kind)) * KINDS[kind]!.serves! })),
    };
  });
}
const modeOn = (town: Town, line: number): Mode => { const l = town.lines[line]; return !l ? 'foot' : l.kind === RAIL ? 'rail' : l.kind === BUS ? 'bus' : 'road'; };
/** What carries them over the longest part of a way. */
function modeOf(town: Town, { from, steps }: Going): Mode {
  const length: Record<Mode, number> = { within: 0, foot: 0, road: 0, bus: 0, rail: 0 };
  let here = from;
  for (const s of steps) {
    const a = town.quarters[here]!, b = town.quarters[s.to]!;
    length[modeOn(town, s.line)] += town.lines[s.line]?.metres ?? (town.walk ?? metresBetween)(a.east, a.north, b.east, b.north);
    here = s.to;
  }
  return (['rail', 'bus', 'road', 'foot'] as const).reduce((best, m) => (length[m] > length[best] ? m : best));
}
export function travelOf(game: Game, r: number): TravelView {
  const { block } = game, town = groundTown(game, r), { quarters } = town, mark = settingOf(block, 'mark'), flows = new Map<string, FlowView>();
  const sums = quarters.map(() => ({ travel: 0, minutes: 0, over: 0 }));
  const ways = waysOf(game, r, ({ from, to, people, seconds, steps }) => {
    const minutes = Math.floor((seconds + 59) / 60), overMark = seconds > mark * 60, lines = steps.filter((s) => s.line >= 0).map((s) => s.line), sum = sums[from]!;
    sum.travel += people; sum.minutes += people * minutes; sum.over += overMark ? people : 0;
    const key = `${from} ${to} ${seconds} ${lines.join()}`, known = flows.get(key);
    if (known) { known.people += people; return; }
    const mode = from === to ? 'within' : modeOf(town, { from, to, people, seconds, steps });
    flows.set(key, { home: quarters[from]!.q, work: quarters[to]!.q, people, minutes, overMark, mode, lines });
  });
  const all = [...flows.values()].sort((a, b) => b.people - a.people || a.home - b.home || a.work - b.work || a.minutes - b.minutes || (a.lines.join() < b.lines.join() ? -1 : 1)), left = all.slice(FLOWS);
  return {
    residents: quarters.map(({ q, people }, i) => ({ q, people, idle: ways.idle[q]!, crushed: ways.crushed[q]!, ...over(sums[i]!.travel, sums[i]!.minutes, sums[i]!.over, mark) })),
    flows: all.slice(0, FLOWS), rest: { flows: left.length, people: left.reduce((n, f) => n + f.people, 0) },
  };
}
function lackAt(game: Game, r: number, why: number, amount: number, where: number): Lack | null {
  return why === 0 ? null : { what: wordsFor(why), amount, at: game.world.places[r]!, ...(where > 0 ? { quarter: where - 1 } : {}) };
}
/** Every kind of works that stands in a region, and what held it back at the last closing. */
export function worksViews(game: Game, r: number): WorksView[] {
  const { block } = game;
  return KINDS.flatMap((k, kind) => {
    const { run, still } = linesOf(block, r, kind), row = r * W + kind;
    if (run + still === 0) return [];
    return [{ kind, name: k.name, lines: run, shut: still, ran: at(block, RAN.units, row), wanted: at(block, RAN.wanted, row), waited: at(block, RAN.waited, row), run: Math.min(at(block, t.CHOICE.value, r * t.O + kind), RUN_SHORT), ordered: isOrdered(at(block, t.CHOICE.value, r * t.O + kind)), hours: shiftOf(block, r, kind), posts: run * staffOf(block, r, kind, k.staff), hands: crewOf(block, r, kind), missing: lackAt(game, r, at(block, RAN.refused, row), at(block, RAN.missing, row), at(block, RAN.where, row)) }];
  });
}
export function siteViews(game: Game, r: number): SiteView[] {
  const { block } = game;
  return sitesOf(block, r).map((row) => {
    const kind = at(block, PROJECT.kind, row), stage = at(block, PROJECT.stage, row), { rounds, minutes } = siteOf(block, row);
    return {
      row, kind, name: nameOf(kind), lines: at(block, PROJECT.lines, row), quarter: at(block, PROJECT.quarter, row), other: at(block, PROJECT.other, row), stage, roundsLeft: Math.floor(((100 - stage) * rounds + 99) / 100), minutes, seat: at(block, PROJECT.by, row) - 1,
      missing: lackAt(game, r, at(block, PROJECT.held, row), at(block, PROJECT.missing, row), 0),
    };
  });
}
export function lineViews({ block }: Game, r: number): LineView[] {
  return Array.from({ length: L }, (_, l) => r * L + l).filter((row) => at(block, LINE.kind, row) !== 0).map((row) => {
    const kind = at(block, LINE.kind, row);
    return { kind, name: nameOf(kind), from: at(block, LINE.a, row), to: at(block, LINE.b, row), metres: at(block, LINE.metres, row), riders: at(block, RIDERS.n, row), room: roomOnLine(kind, at(block, LINE.places, row)), most: mostOnLine(kind, at(block, LINE.places, row)), crushed: at(block, RIDERS.crushed, row) };
  });
}
export function plotViews({ block }: Game, r: number): PlotView[] {
  const out: PlotView[] = [];
  for (let p = 0; p < PLOT.state.rows; p++) {
    if (block.cells[PLOT.state.low + p] === 0 || at(block, PLOT.region, p) !== r) continue;
    const kind = at(block, PLOT.kind, p);
    out.push({ kind, name: nameOf(kind), quarter: at(block, PLOT.quarter, p), east: at(block, PLOT.east, p), north: at(block, PLOT.north, p), wide: at(block, PLOT.wide, p), deep: at(block, PLOT.deep, p), standing: at(block, PLOT.state, p) === 2 });
  }
  return out;
}
/** Minutes one way from each quarter to a spot, for the rings round what is being placed. */
export const ringsAt = (game: Game, r: number, east: number, north: number): { quarter: number; minutes: number }[] => ringsOf(groundTown(game, r), east, north);
/** The way from each quarter to a spot. One worker is sent from every quarter to a post on the spot, by the rules of the journeys themselves, so nothing is told twice. */
export function waysTo(game: Game, r: number, east: number, north: number): WayView[] {
  const town = groundTown(game, r), { quarters, cap } = town, end = quarters.length, one = new Float64Array(Q + 1), posts = new Float64Array(Q + 1), out: WayView[] = [];
  for (const { q } of quarters) one[q] = 1;
  posts[Q] = end;
  // The spot stands as a quarter with a number no quarter can have, and here nobody is refused, so that the far ones are told of too.
  const wide: Town = { ...town, cap: Infinity, quarters: [...quarters, { q: Q, kind: t.TOWN, east, north, people: 0 }] };
  journeys(wide, one, posts, (going) => {
    out.push({ quarter: quarters[going.from]!.q, minutes: Math.floor((going.seconds + 59) / 60), refused: going.seconds > cap * 60, mode: modeOf(wide, going), steps: going.steps.map((s) => ({ to: s.to === end ? null : quarters[s.to]!.q, line: s.line, mode: modeOn(wide, s.line) })) });
  });
  return out.sort((a, b) => a.quarter - b.quarter);
}
/** Begins a site, hears what is said, and puts every cell back as it was: the same words and the same quarter as the act itself would get. */
export function trialOf(game: Game, r: number, site: Omit<NewSite, 'r' | 'by'>): TrialView {
  const { block, events } = game, { lack } = game, mark = events.length, before = quartersOf(block, r), DONE = 'done';
  let quarter: number | null = null;
  const said = attempt(block, () => { const why = beginSite(game, { ...site, r, by: 0 }); if (why === null) { const e = events.at(-1)!; quarter = e.type === 'begun' && before.includes(e.quarter) ? e.quarter : null; } return why ?? DONE; });
  events.length = mark; game.lack = lack;
  const why = said === DONE ? null : said;
  if (!site.cell) return { why, quarter, wide: 0, deep: 0, cells: [] };
  const ground = groundAt(game, r), taken = takenCells(block, r, ground), [wide, deep] = sizeOf(site.kind, site.lines), [east, north] = site.cell;
  return { why, quarter, wide, deep, cells: Array.from({ length: wide * deep }, (_, i) => { const x = east + (i % wide), y = north + Math.floor(i / wide), no = cannotStand(ground, x, y, 1, 1, (a, b) => taken.has(b * ground.wide + a)); return { why: no, field: no === null && ground.land[y * ground.wide + x] === FARMLAND }; }) };
}
export const landOfPlace = (game: Game, r: number): Ground => groundAt(game, r);
/** Hectares of field a building would take, in hundredths. */
export const fieldsTaken = (game: Game, r: number, east: number, north: number, wide: number, deep: number): number => fieldsUnder(groundAt(game, r), east, north, wide, deep) * WAYS.hectares;

/** What one of a thing costs and gives, for the sheet on which a seat chooses what to build. */
export interface Offer { kind: number; name: string; tonnes: readonly [cement: number, steel: number, copper: number, parts: number]; rounds: number; cells: readonly [number, number]; staff: number; gives: string; perKilometre: boolean }
export function catalogue(): Offer[] {
  const works = KINDS.map((k, kind): Offer => ({ kind, name: k.name, tonnes: k.site, rounds: k.rounds, cells: k.cells, staff: k.staff, perKilometre: false, gives: k.serves ? `serves ${k.serves} people` : (k.makes ?? []).map(([good, kg]) => `${kg * ROUND_DAYS} of ${GOOD_NAMES[good]!} a round`).join(', ') }));
  const others = Object.entries(OTHER as unknown as Record<number, Other>).map(([n, o]): Offer => {
    const kind = Number(n);
    return { kind, name: o.name, tonnes: o.site, rounds: o.rounds, cells: o.cells, staff: 0, perKilometre: isLineOf(kind), gives: kind === 40 ? `homes for ${BUILD.flats} people` : isLineOf(kind) ? `${placesOn(kind)} places an hour` : `${BUILD.tools} of 1,000 hours saved on ten lines` };
  });
  return [...works, ...others];
}
export const adultsOf = (block: Block, r: number): number => Array.from({ length: C }, (_, g) => aged(block, r, g, DAY.grown, A)).reduce((a, b) => a + b, 0);

/** A goal: whether the last quarter passed it, the quarters of this year that did, and where the largest breach was: a row of its own table, or -1. */
export interface GoalView { name: string; passed: boolean; quarters: boolean[]; worst: number }
export function goalViews({ block }: Game): GoalView[] {
  const round = at(block, t.HEAD.round, 0), last = (round + 3) % 4;
  return GOALS.map((name, goal) => { const bits = at(block, GOAL.passed, goal), quarters = [0, 1, 2, 3].map((q) => round > 0 && (bits & (1 << q)) !== 0); return { name, quarters, passed: quarters[last]!, worst: quarters[last] ? -1 : at(block, GOAL.where, goal) - 1 }; });
}
const GOAL = { passed: cols('goal', 'quarters passed as bits')[0]!, where: cols('goal', 'where')[0]! };
