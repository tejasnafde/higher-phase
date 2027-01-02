// What screens, scripts and bots read of a living world. Every figure is worked out from the tables when it is asked for: nothing is copied and nothing is
// written. A refused act, an idle works and a waiting site all say what is missing, how much of it, and where.
import { HELD, nameOf, siteOf, sitesOf } from './asks';
import { at, type Block, cols } from './block';
import { BUILD, DAY, isLineOf, KINDS, OTHER, type Other, SERVICES, WAYS } from './data';
import { GOALS } from './goals';
import { fieldsUnder, type Ground } from './ground';
import { minutesTo as ringsOf, placesOn, townOf } from './journey';
import { aged, linesOf, meanTrust, ROUND_DAYS } from './life';
import { settingOf } from './settings';
import { groundAt, quartersOf } from './sites';
import { homesOf } from './systems';
import * as t from './tables';
import { A, C, L, LINE, LIVING, PLOT, PROJECT, Q, QUARTER, RAN, RIDERS, STANDING, standRow, W, WAY } from './tables';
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
export interface PlaceView extends JourneyView {
  name: string;
  people: number;
  /** Minutes a day of work, care and journey for one adult in the last round that closed. */
  day: number;
  /** The same for the group whose day is longest. */
  longestDay: number;
  trust: number;
  homes: { sound: number; poor: number; endangered: number; empty: number };
  /** Persons who went without in the last round that closed: food in its worst month, and each of the other needs. */
  without: { food: number; home: number; water: number; light: number; care: number; school: number; goods: number };
}
/** The journeys of a quarter are those to the work that stands in it. */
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
  works: { kind: number; name: string; lines: number }[];
  /** For each service: persons its lines in this quarter can serve. */
  serves: { kind: number; name: string; persons: number }[];
}
export interface WorksView { kind: number; name: string; lines: number; shut: number; ran: number; wanted: number; waited: number; run: number; missing: Lack | null }
export interface SiteView { row: number; kind: number; name: string; lines: number; quarter: number; other: number; stage: number; roundsLeft: number; minutes: number; seat: number; missing: Lack | null }
export interface LineView { kind: number; name: string; from: number; to: number; metres: number; riders: number; room: number }
export interface PlotView { kind: number; name: string; quarter: number; east: number; north: number; wide: number; deep: number; standing: boolean }

const PROOF = { minutes: cols('proof', 'this quarter: minutes worked')[0]!, days: cols('proof', 'adult-days')[0]! };
const over = (travel: number, minutes: number, mark: number, limit: number): JourneyView => ({ travel, meanMinutes: travel === 0 ? 0 : Math.floor(minutes / travel), overMark: mark, mark: limit });

export function placeOf({ block, world }: Game, r: number): PlaceView {
  const rows = Array.from({ length: Q }, (_, q) => r * Q + q), all = (c: typeof WAY.filled): number => rows.reduce((n, row) => n + at(block, c, row), 0);
  const groups = Array.from({ length: C }, (_, g) => r * C + g), lacking = (c: typeof LIVING): number => groups.reduce((n, row) => n + at(block, c, row), 0);
  const days = lacking(PROOF.days), [home, water, light, care, school, goods] = t.UNSERVED.rest.map(lacking) as [number, number, number, number, number, number];
  return {
    name: world.places[r]!, people: peopleOf(block, r), ...over(all(WAY.filled), all(WAY.minutes), all(WAY.over), settingOf(block, 'mark')), day: days === 0 ? 0 : Math.floor(lacking(PROOF.minutes) / days), longestDay: groups.reduce((n, row) => Math.max(n, at(block, PROOF.days, row) === 0 ? 0 : Math.floor(at(block, PROOF.minutes, row) / at(block, PROOF.days, row))), 0), trust: meanTrust(block, r), homes: homesOf(block, r),
    without: { food: Math.max(...t.UNSERVED.food.map(lacking)), home, water, light, care, school, goods },
  };
}
export function quarterViews({ block, world }: Game, r: number): QuarterView[] {
  const names = world.life!.places[r]!.quarters;
  return quartersOf(block, r).map((q) => {
    const row = r * Q + q, people = at(block, LIVING, row), sound = Math.min(people, at(block, QUARTER.places[0]!, row)), works = KINDS.map((k, kind) => ({ kind, name: k.name, lines: at(block, STANDING, standRow(r, q, kind)) })).filter((w) => w.lines > 0);
    return {
      q, name: names[q]?.name ?? `New quarter ${q + 1}`, kind: at(block, QUARTER.kind, row) === t.TOWN ? 'town' as const : 'country' as const, east: at(block, QUARTER.east, row), north: at(block, QUARTER.north, row), people, sound, poor: people - sound,
      posts: at(block, WAY.posts, row), beyond: at(block, WAY.beyond, row), idle: at(block, WAY.idle, row), works, ...over(at(block, WAY.filled, row), at(block, WAY.minutes, row), at(block, WAY.over, row), settingOf(block, 'mark')),
      serves: SERVICES.map((kind) => ({ kind, name: KINDS[kind]!.name, persons: at(block, STANDING, standRow(r, q, kind)) * KINDS[kind]!.serves! })),
    };
  });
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
    return [{ kind, name: k.name, lines: run, shut: still, ran: at(block, RAN.units, row), wanted: at(block, RAN.wanted, row), waited: at(block, RAN.waited, row), run: at(block, t.CHOICE.value, r * t.O + kind), missing: lackAt(game, r, at(block, RAN.refused, row), at(block, RAN.missing, row), at(block, RAN.where, row)) }];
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
    return { kind, name: nameOf(kind), from: at(block, LINE.a, row), to: at(block, LINE.b, row), metres: at(block, LINE.metres, row), riders: at(block, RIDERS.n, row), room: at(block, LINE.places, row) * WAYS.peak };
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
export const ringsAt = ({ block }: Game, r: number, east: number, north: number): { quarter: number; minutes: number }[] => ringsOf(townOf(block, r), east, north);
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
