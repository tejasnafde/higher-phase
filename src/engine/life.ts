// A world with all twenty systems: its fixed data by region, its opening, and what passes with each round. A world without `life` has only the rows that
// are set by hand, which the tests of the frame use.
import { at, type Block, col, cols, put } from './block';
import { BUS, CLINICS, COAL_STATION, EVENTS, COUNCIL, CROP_LIST, DAY, FIRM, GAS_STATION, isNeedless, KINDS, OFFICE, PEOPLE, RAIL, REACTION, ROAD, SKY, TRUST, BUILD, GROUNDS, OFFICES, WAYS } from './data';
import type { Ground } from './ground';
import { metresOfLine, placesOn } from './journey';
import * as t from './tables';
import { BANDS, COUNTRY, crewRow, isWoman, lotRow, standRow, TOWN } from './tables';
import { scale, split, Stop, sum } from './whole';
import { EVENING, type Game, MINUTES, NOON, peopleOf, STATION, THINGS, WATER, WIRE, type World } from './world';

const { C, A, Q, L, W } = t;
const PAST = cols('past', 'millionths at the opening and the last six year ends'), DAMAGED = col('past', 'opened damaged');
/** Days in a round. */
export const ROUND_DAYS = 90;

export type KindKey = 'farmMachinery' | 'grainStores' | 'kitchens' | 'water' | 'clinics' | 'schools' | 'cloth' | 'machines' | 'partsWorks' | 'medicine' | 'railShops' | 'ports' | 'builders' | 'offices' | 'workshops' | 'coalPits' | 'steel' | 'cement' | 'fertiliser' | 'copper' | 'oreMines' | 'oilWells' | 'plainChips' | 'fineChips' | 'halls' | 'robotWorks' | 'airWorks' | 'pumps' | 'dykes' | 'forestry';
/** The kinds in the order of the data file, by the short names the data uses. A place names its offices whole, and the last four are cut from them. */
export const KEYS = ['farmMachinery', 'grainStores', 'kitchens', 'water', 'clinics', 'schools', 'cloth', 'coalStation', 'gasStation', 'sun', 'firm', 'powerStores', 'oreMines', 'coalPits', 'oilWells', 'steel', 'cement', 'copper', 'fertiliser', 'machines', 'partsWorks', 'plainChips', 'fineChips', 'medicine', 'railShops', 'ports', 'halls', 'robotWorks', 'airWorks', 'pumps', 'dykes', 'forestry', 'workshops', 'builders', 'offices', 'rivalSelling', 'speculation', 'dealing', 'guards'] as const;

export interface QuarterData {
  name: string;
  kind: 'town' | 'country';
  /** In cells. */
  east: number;
  north: number;
  people: number;
  /** Of a thousand: who lives in a poor home, and who in one that is in danger. */
  homes: readonly [poor: number, endangered: number];
  /** Lines of works that stand here. */
  works: Partial<Record<KindKey, number>>;
}
/**
 * `suburban` is rail with trains of twelve cars, and is counted in trains an hour; the others in programmes. Its railways are bits: who goes from one to another
 * gets off, walks and waits again. Rail without a bit is a branch, and all branches of a place are one railway.
 */
export type LocalKind = 'road' | 'bus' | 'rail' | 'suburban';
export interface PlaceData {
  at: string;
  /** The ground, in cells. */
  wide: number;
  deep: number;
  quarters: readonly QuarterData[];
  /** Its cells. Left out, they are invented. */
  ground?: Ground;
  lines: readonly (readonly [kind: LocalKind, from: number, to: number, many: number, railways?: number])[];
  /** Of a thousand people, those whom the old order kept out. */
  kept: number;
  crops: readonly (readonly [crop: string, hectares: number])[];
  /** Hectares resting, of forest, of wet land, built on. */
  other: readonly [number, number, number, number];
  /** Cubic metres from rivers and rain, by round of the year. */
  water: readonly [number, number, number, number];
  /** The most that can be pumped in a round, what the wells hold when full, and what comes back in a round. */
  wells: readonly [pump: number, store: number, back: number];
  hot: readonly [number, number, number, number];
  /** How much likelier a flood is here, in thousandths. */
  flood: number;
  /** Lines of coal stations, and of sun and wind. */
  stations: readonly [coal: number, sun: number];
  /** MWh a round over the wire from a neighbour. */
  wire: number;
  /** Tonnes a round over the edge of a window. */
  come: readonly (readonly [good: number, tonnes: number])[];
  go: readonly (readonly [good: number, tonnes: number])[];
}
export interface LifeData {
  places: readonly PlaceData[];
  /** Length of each stretch, for the mending of its track. */
  kilometres: Readonly<Record<string, number>>;
  /** Rounds the scenario lasts. */
  rounds: number;
  /** Whether this is the whole world, or a window with a world outside that also warms the sky. */
  whole: boolean;
}
/** The same with regions by number. */
export interface Life {
  places: readonly PlaceData[];
  kilometres: readonly number[];
  rounds: number;
  whole: boolean;
}

/** Gives the places the order of the regions, and checks that each is there once. */
export function buildLife(data: LifeData, regions: readonly { name: string; people: number }[], stretches: readonly { name: string }[]): Life {
  const places = regions.map((r) => {
    const found = data.places.filter((p) => p.at === r.name);
    if (found.length !== 1) throw new Stop(`${r.name} has ${found.length} descriptions`);
    const p = found[0]!;
    if (p.quarters.length === 0 || p.quarters.length > Q || p.lines.length > L) throw new Stop(`${r.name}: 1 to ${Q} quarters, and ${L} lines at most`);
    if (sum(p.quarters.map((q) => q.people), r.name) !== r.people) throw new Stop(`${r.name}: its quarters do not add up to its people`);
    if (p.ground && (p.ground.wide !== p.wide || p.ground.deep !== p.deep)) throw new Stop(`${r.name}: its ground is ${p.ground.wide} x ${p.ground.deep} cells and not ${p.wide} x ${p.deep}`);
    return p;
  });
  return { places, kilometres: stretches.map((s) => data.kilometres[s.name] ?? 0), rounds: data.rounds, whole: data.whole };
}

/** Shares n by weight so that the parts add up to it, each rounded from the running sum. One pass, and never more than the weight when n is not above their sum. */
export function spread(n: number, weights: ArrayLike<number>): Float64Array {
  const out = new Float64Array(weights.length);
  let all = 0;
  for (let i = 0; i < weights.length; i++) all += weights[i]!;
  if (all === 0 || n === 0) return out;
  // n stays under 2^28 and the weights together under 2^25, or they are scaled down by the caller.
  if (!(n * all <= Number.MAX_SAFE_INTEGER)) return Float64Array.from(split(n, weights));
  for (let i = 0, run = 0, before = 0; i < weights.length; i++) { run += weights[i]!; const now = Math.floor(n * run / all); out[i] = now - before; before = now; }
  return out;
}

const ageRow = (r: number, g: number): number => (r * C + g) * A;
/** Persons of a group between two ages, the second not among them. */
export function aged(block: Block, r: number, g: number, from: number, to: number): number {
  const start = t.AGE.low + ageRow(r, g);
  let n = 0;
  for (let age = from; age < to; age++) n += block.cells[start + age]!;
  return n;
}
/** People who have a trade, of a group and a band of age. */
export function tradesOf(block: Block, r: number, g: number, band: number): number {
  let n = 0;
  for (let kind = 0; kind < W; kind++) n += block.cells[t.CREW.low + crewRow(r, kind, g, band)]!;
  return n;
}
/** All who have a trade, over its groups and ages. */
export function crewOf(block: Block, r: number, kind: number): number {
  const from = t.CREW.low + crewRow(r, kind, 0, 0);
  let n = 0;
  for (let i = 0; i < C * 4; i++) n += block.cells[from + i]!;
  return n;
}
/** Lines of a kind that can run, and that are shut. A line worn under its stopping point stands still. */
export function linesOf(block: Block, r: number, kind: number): { run: number; still: number } {
  let run = 0, still = 0;
  for (let p = 0; p < t.LOTS; p++) {
    const row = lotRow(r, kind, p), lines = at(block, t.LOT.running, row);
    if (at(block, t.LOT.repair, row) > BUILD.shut) run += lines; else still += lines;
    still += at(block, t.LOT.shut, row);
  }
  return { run, still };
}
/** Sound homes of a quarter at the opening, in places. One home in a hundred stands empty and sound. */
function soundOf({ people, homes }: { people: number; homes: readonly [number, number] }): number {
  const sound = people - Math.floor(people * homes[0] / 1000) - Math.floor(people * homes[1] / 1000);
  return sound + Math.floor(sound / 100);
}
/** Sound homes of a quarter that were not there at the opening, in places. */
const newHomes = ({ block, world }: Game, r: number, q: number): number => {
  const from = world.life!.places[r]!.quarters[q], was = from ? soundOf(from) : 0;
  return Math.max(0, at(block, t.QUARTER.places[0]!, r * Q + q) - was);
};
/** Persons who came to live in a quarter since the opening, beside those who were born there. They came for their work, by the list of their council. */
export function cameTo({ block, world }: Game, r: number, q: number): number {
  const { quarters } = world.life!.places[r]!, was = quarters.reduce((n, x) => n + x.people, 0);
  return Math.max(0, at(block, t.LIVING, r * Q + q) - Math.floor((quarters[q]?.people ?? 0) * peopleOf(block, r) / was));
}
/** Places in new homes that still wait for somebody who works near and lives far. The others go to who lives badly in the same quarter. */
export const keptForWork = (game: Game, r: number, q: number): number => Math.max(0, Math.floor(newHomes(game, r, q) * BUILD.forWork / 1000) - cameTo(game, r, q));
/** Trust of a region, over its people. */
export function meanTrust(block: Block, r: number): number {
  let n = 0, all = 0;
  for (let g = 0; g < C; g++) { const people = peopleOf(block, r, g); n += people * at(block, t.TRUSTS, r * C + g); all += people; }
  return all === 0 ? 0 : Math.floor(n / all);
}
/** Of a thousand who are called to work, those who come. Under 250 of trust people stay away, more with every point (ENGINE.md section 5, U). */
export const comeOf = (block: Block, r: number): number => 1000 - Math.floor(Math.max(0, TRUST.holdUnder - meanTrust(block, r)) * TRUST.come / 1000);
export const regionsOf = (world: World): number[] => world.regions.map((_, r) => r);

/** Lines of the four kinds of needless work in a quarter at the opening, and of the offices that are needed. */
const needlessOf = (q: QuarterData): number[] => (OFFICE.needless as readonly number[]).map((share) => Math.floor((q.works.offices ?? 0) * share / 1000));
const neededOf = (q: QuarterData): number => (q.works.offices ?? 0) - needlessOf(q).reduce((a, b) => a + b, 0);
/** Lines of needed offices that a region opened with. Its need grows and falls from there with its people. */
export const officesAtFirst = (place: PlaceData): number => place.quarters.reduce((n, q) => n + neededOf(q), 0);
/** Fills the tables of a living world. */
export function openLife(block: Block, world: World): void {
  const { life } = world;
  if (!life) return;
  // Age 0 holds those born since the year turned (systems.ts): on the first day those of one quarter, and everybody else stands one further on.
  const weight = Float64Array.from({ length: A }, (_, year) => (year === 0 ? Math.floor((PEOPLE.ages as readonly number[])[0]! / 4) : (PEOPLE.ages as readonly number[])[Math.floor((year - 1) / 5)]!));
  life.places.forEach((place, r) => {
    const size = [0, 0], posts: number[][] = KINDS.map(() => [0, 0]);
    place.quarters.forEach((q, i) => {
      const row = r * Q + i, poor = Math.floor(q.people * q.homes[0] / 1000), endangered = Math.floor(q.people * q.homes[1] / 1000);
      put(block, t.QUARTER.kind, row, q.kind === 'town' ? TOWN : COUNTRY);
      put(block, t.QUARTER.east, row, q.east); put(block, t.QUARTER.north, row, q.north);
      [soundOf(q), poor, endangered].forEach((n, c) => put(block, t.QUARTER.places[c]!, row, n));
      put(block, t.LIVING, row, q.people);
      size[q.kind === 'town' ? 0 : 1]! += q.people;
      const needless = needlessOf(q);
      KINDS.forEach((_, kind) => {
        const key = KEYS[kind], lines = isNeedless(kind) ? needless[kind - OFFICES - 1]! : key === 'coalStation' && i === 0 ? place.stations[0] : key === 'sun' && i === 0 ? place.stations[1] : (kind === OFFICES ? neededOf(q) : (q.works as Record<string, number | undefined>)[key!]) ?? 0;
        if (lines === 0) return;
        put(block, t.STANDING, standRow(r, i, kind), lines);
        const lot = lotRow(r, kind, 0);
        put(block, t.LOT.running, lot, at(block, t.LOT.running, lot) + lines);
        put(block, t.LOT.repair, lot, BUILD.opening);
        posts[kind]![q.kind === 'town' ? 0 : 1]! += lines * KINDS[kind]!.staff;
      });
    });
    place.lines.forEach(([name, a, b, many, railways = 0], l) => {
      const row = r * L + l, kind = name === 'road' ? ROAD : name === 'bus' ? BUS : RAIL, from = place.quarters[a], to = place.quarters[b];
      if (!from || !to) throw new Stop(`${place.at}: a line to a quarter that is not there`);
      put(block, t.LINE.kind, row, kind); put(block, t.LINE.a, row, a); put(block, t.LINE.b, row, b);
      put(block, t.LINE.metres, row, metresOfLine(kind, from.east, from.north, to.east, to.north)); put(block, t.LINE.railways, row, railways);
      put(block, t.LINE.places, row, name === 'suburban' ? WAYS.longTrain * many : placesOn(kind) * many);
    });

    for (let g = 0; g < C; g++) {
      const here = size[g >> 2]!, kept = Math.floor(here * place.kept / 1000), mine = g % 4 < 2 ? kept : here - kept, women = Math.floor(mine / 2);
      spread(isWoman(g) ? women : mine - women, weight).forEach((n, year) => { block.cells[t.AGE.low + ageRow(r, g) + year] = n; });
    }
    // Everybody has one main trade. Each kind takes its share of women and men from those who have none yet.
    const free = Array.from({ length: C * 3 }, (_, i) => aged(block, r, Math.floor(i / 3), BANDS[i % 3]!, BANDS[i % 3 + 1]!));
    KINDS.forEach((kind, k) => [0, 1].forEach((land) => {
      const all = posts[k]![land]!, women = Math.floor(all * kind.women / 1000);
      if (all === 0) return;
      for (const [want, sex] of [[women, 0], [all - women, 1]] as const) {
        // Work in the country is done by who lives there; a town that has nobody left takes from the country.
        const mine = free.map((n, i) => (Math.floor(i / 3) % 2 === sex && (size[1 - land] === 0 || Math.floor(i / 12) === land) ? n : 0)), there = sum(mine, 'without a trade');
        spread(Math.min(want, there), mine).forEach((n, i) => { if (n > 0) { const row = crewRow(r, k, Math.floor(i / 3), i % 3); put(block, t.CREW, row, at(block, t.CREW, row) + n); free[i]! -= n; } });
      }
    }));

    place.crops.forEach(([name, hectares]) => {
      const crop = CROP_LIST.findIndex((c) => c.name.startsWith(name));
      if (crop < 0) throw new Stop(`${place.at}: nobody knows the crop ${name}`);
      put(block, t.AREA[CROP_LIST[crop]!.area]!, r, hectares);
    });
    [8, 9, 10, 11].forEach((c, i) => put(block, t.AREA[c]!, r, place.other[i]!));
    t.FIELDS.season.forEach((c) => put(block, c, r, 1000));
    put(block, t.FIELDS.will, r, GROUNDS.will);
    GROUNDS.opening.forEach((n, i) => put(block, t.GROUND.now[i]!, r, i === 0 || i === 1 || i === 3 ? Math.max(0, 1_000_000 - scale(1_000_000 - n, world.settings.damage)) : n));
    [0, Math.floor(place.other[1] / 4), Math.floor(place.other[1] / 2), place.other[1] - Math.floor(place.other[1] / 4) - Math.floor(place.other[1] / 2)].forEach((n, i) => put(block, t.WOOD[i]!, r, n));
    for (let g = 0; g < C; g++) put(block, t.TRUSTS, r * C + g, Math.min(1000, scale((TRUST.opening as readonly number[])[g]!, world.settings.trust)));
    // Everything is taken for granted but sharing the housework, which is a question from the first day: that is why kitchens matter.
    put(block, t.QUESTION.habit, r * 2, 1); put(block, t.QUESTION.state, r * 2, 1);
    put(block, t.BAND.core, r, scale(Math.floor(world.regions[r]!.people * REACTION.core / 1_000_000), world.settings.reaction)); put(block, t.BAND.arms, r, scale(Math.floor(world.regions[r]!.people * REACTION.core / 1_000_000), world.settings.reaction));
    put(block, t.BAND.stores, r, REACTION.stores);
    // Recall, rotation, open books, an end date on every power, and a court that no office appoints. Inspection and the district's own arms are still missing.
    put(block, t.COUNCILS.checks, r, COUNCIL.checks); put(block, t.COUNCILS.work, r, 1000);
    put(block, t.MACHINE.use[1]!, r, OFFICE.opening); put(block, t.MACHINE.skill, r, OFFICE.skill);
  });
  // The first round has its sick too: as at a closing (systems.ts), if every clinic that stands is open.
  life.places.forEach((_, r) => put(block, t.MOVE[9]!, r, Math.floor(Math.max(0, world.regions[r]!.people - linesOf(block, r, CLINICS).run * KINDS[CLINICS]!.serves!) / PEOPLE.sick)));
  // What the goals compare with.
  life.places.forEach((_, r) => [0, 1, 3].forEach((c, i) => {
    const now = at(block, t.GROUND.now[c]!, r), row = r * 3 + i;
    for (const p of PAST) put(block, p, row, now);
    put(block, DAMAGED, row, now < GROUNDS.damaged ? 1 : 0);
  }));
  put(block, col('streak', 'founding seats'), 0, world.seats.length);
  put(block, col('streak', 'opening people'), 0, sum(world.regions.map((r) => r.people), 'people'));
  t.SKIES.heat.forEach((c) => put(block, c, 0, SKY.heat));
  put(block, t.SKIES.methane, 0, SKY.methane); put(block, t.SKIES.haze, 0, SKY.haze);
  put(block, t.RULE, 0, 63);
}

/**
 * What passes with the round and cannot be kept, by thing of every region: minutes, water, free current, room in the stations and on the wire.
 * It hangs only on tables that play cannot write, so that it is the same when a save is opened in the middle of a round.
 */
export function givesOf({ block, world }: Pick<Game, 'block' | 'world'>): Float64Array {
  const { life } = world;
  if (!life) return world.gives;
  const gives = new Float64Array(world.regions.length * THINGS), round = at(block, t.HEAD.round, 0), season = round % 4;
  life.places.forEach((place, r) => {
    const from = r * THINGS, outside = at(block, t.HOT[0]!, r), inside = at(block, t.HOT[1]!, r), sick = at(block, t.MOVE[9]!, r);
    const people = Array.from({ length: C }, (_, g) => aged(block, r, g, DAY.grown, DAY.old)), ill = spread(Math.min(sick, sum(people, 'people')), people);
    for (let g = 0; g < C; g++) gives[from + MINUTES + g] = (people[g]! - ill[g]!) * (DAY.most - Math.min(DAY.most, g < 4 ? inside : outside)) * ROUND_DAYS;
    const store = Math.floor(at(block, t.GROUND.now[1]!, r) * Math.floor(place.wells[1] / 1000) / 1000);
    // Row 2 of `hit`: a dry season.
    const rain = at(block, t.HIT.size, r * 8 + 2) > 0 ? scale(place.water[season]!, EVENTS.dryWater) : place.water[season]!;
    gives[from + WATER] = rain + Math.min(place.wells[0], store);
    for (const [kind, slot] of [[COAL_STATION, 0], [GAS_STATION, 1], [FIRM, 2]] as const) gives[from + STATION + slot] = linesOf(block, r, kind).run * KINDS[kind]!.gives![2];
    let noon = 0;
    KINDS.forEach((kind, k) => { if (kind.gives && kind.gives[0] > 0) { const { run } = linesOf(block, r, k); noon += run * kind.gives[0]; gives[from + EVENING]! += run * kind.gives[1]; } });
    gives[from + NOON] = noon;
    // What was stored when there was too much by day, from the closing before.
    gives[from + EVENING]! += at(block, t.POWER.battery, r);
    gives[from + WIRE] = place.wire;
  });
  return gives;
}
