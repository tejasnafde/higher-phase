// The fixed data of a world, outside the block: names, stretches, what each place gives in a round, and how current is made.
// Nothing here changes while a game runs. Every peer has the same.
import { type Block, cols, col, newBlock, put } from './block';
import { type Graph, graph } from './carriage';
import type { Pair, Supplies } from './grant';
import { buildLife, type Life, type LifeData, openLife } from './life';
import { SIZE } from './layout';
import { chosen, putSettings, type Settings } from './settings';
import type { Mail, Postings } from './post';
import type { Probe } from '../shared/probe';
import { scale, Stop } from './whole';

/** The things a claim can take, by number, in every region. First what passes with the round, then the sixteen goods in the yard. */
export const MINUTES = 0; // 0 to 7: minutes of the eight groups
export const WATER = 8;
export const NOON = 9;
export const EVENING = 10;
export const STATION = 11; // 11 to 13: MWh that the coal, the oil and gas and the firm clean stations can still make
export const WIRE = 14; // 14 to 21: room on four lines, noon and evening
export const PASSING = 22;
export const GOODS = 22; // 22 to 37: the goods
export const THINGS = 38;

/** The goods by number, in the order of ENGINE.md section 1. */
export const GRAIN = 0, COAL = 4, OIL = 5, STEEL = 7, COPPER = 8, CEMENT = 9, PLAIN_CHIPS = 10, FINE_CHIPS = 11, PARTS = 12, MEDICINE = 14;
/** What can stand at a building site: the four places of `project`, goods brought. */
export const SITE_GOODS = [CEMENT, STEEL, COPPER, PARTS] as const;

/** So much of a thing, here or in a named region. */
export type Take = readonly [thing: number, amount: number, at?: string];

export interface RegionData {
  name: string;
  people: number;
  /** What passes with every round: minutes, water, free current, lines of stations. */
  gives?: readonly Take[];
  /** In the yard at the opening, by good. */
  stock?: readonly (readonly [good: number, kg: number])[];
  reserve?: readonly (readonly [good: number, kg: number])[];
  /** Coal that only a restart may burn. */
  restart?: number;
  /** What the place wants in a round beside food and what its works take. */
  needs?: readonly (readonly [good: number, kg: number])[];
  /** What one MWh takes from each supply, in the order they are used. */
  noon?: readonly (readonly Take[])[];
  evening?: readonly (readonly Take[])[];
}

export interface StretchData {
  name: string;
  a: string;
  b: string;
  days: number;
  /** The region that gives crews and traction. */
  home: string;
  single?: boolean;
  paths: number;
  sets: number;
  crews: number;
  /** What one trip takes, out and back together. */
  trip: { group: number; minutes: number; noon: number; evening: number };
}

/** A works, a field or a clinic, as a row set by hand. */
export interface WorkData {
  name: string;
  at: string;
  rank: number;
  units: number;
  noon?: number;
  evening?: number;
  takes?: readonly Take[];
  makes?: readonly (readonly [good: number, kg: number])[];
  /** Work by hand for what the named work was refused. Its units are not its own. */
  instead?: string;
  /** Its row of `ran` in the region, 0 to 31. */
  kind: number;
}

/** What nature does, as a row set by hand. */
export type BlowData =
  | { round: number; at: string; good: number; kg: number }
  | { round: number; stretch: string; rounds: number };

export interface WorldData {
  key: string;
  regions: readonly RegionData[];
  /** Sea zones: places that hold nothing. */
  zones?: readonly string[];
  stretches: readonly StretchData[];
  seats: readonly { name: string; regions: readonly string[]; control?: 'player' | 'bot' }[];
  /** The rank of a load of each good when nobody has promised it. */
  ranks?: readonly number[];
  /** Kilograms of grain for one person in a month. None: nobody eats here. */
  ration?: number;
  /** The next region down the river, by name. */
  river?: readonly (readonly [from: string, to: string])[];
  works?: readonly WorkData[];
  blows?: readonly BlowData[];
  /** All twenty systems. Left out, the world has only what is set by hand above. */
  life?: LifeData;
  /** What was chosen for this game. What is left out is the standard. */
  settings?: Partial<Settings>;
}

export interface Stretch extends Omit<StretchData, 'home'> { home: number }

/** Supplies that can pay for a trip: eight of the region that gives its traction, its restart fuel, and eight at the other end. */
export const OWN = 8, FROM_RESTART = 8, OTHER_END = 9, PAYERS = 17;
/** What one trip takes, out and back, when a certain supply pays. */
export interface Fare {
  /** Things over all regions, each once: water also at every place down the river, added up where two draughts meet. */
  takes: readonly Pair[];
  /** Coal out of the restart store of the home region, kg. */
  restart: number;
}

export interface Work extends Omit<WorkData, 'at' | 'instead' | 'takes'> {
  region: number;
  takes: readonly (readonly [thing: number, amount: number])[];
  instead: number;
}
export type Blow = { round: number; region: number; good: number; kg: number } | { round: number; stretch: number; rounds: number };

export interface World {
  key: string;
  /** Only for filling the table `rule` at the opening. Rules read them there, since a save may bring others. */
  settings: Settings;
  regions: readonly RegionData[];
  /** Regions first, then sea zones. */
  places: readonly string[];
  /** By name, so that the order in which the data lists them plays no part. */
  stretches: readonly Stretch[];
  graph: Graph;
  seats: readonly { name: string; regions: readonly number[]; control: 'player' | 'bot' }[];
  /** The seat of each region, or -1. */
  seatOf: Int32Array;
  ranks: readonly number[];
  ration: number;
  /** What a thing is called everywhere: region x THINGS + thing. This gives the same water one place downstream, or -1. */
  below: Int32Array;
  /** What passes with every round, by thing of a region. */
  gives: Float64Array;
  supplies: Supplies;
  /** By stretch x PAYERS + payer. Null where there is no such supply. */
  fares: readonly (Fare | null)[];
  works: readonly Work[];
  blows: readonly Blow[];
  life: Life | null;
}

/** One world being played: its block, its fixed data, and what this turn has brought so far. */
export interface Game {
  block: Block;
  world: World;
  mail: Mail;
  postings: Postings;
  events: EngineEvent[];
  /** What passes with this round, by thing of a region. The opening works it out anew. */
  gives: Float64Array;
  probe: Probe;
  /** What an act that is being refused lacked. */
  lack: Lack | null;
  /** Room on the tracks came free, and the standing queue has not had its turn. */
  freed: boolean;
}

/** What is missing for something, how much of it, and where: a region, and a quarter of it if that matters. */
export interface Lack { what: string; amount: number; at: string; quarter?: number }

/** What a turn tells the screens. Every peer gets the same. */
export type EngineEvent =
  | { type: 'left' | 'arrived' | 'stopped' | 'goesOn'; good: number; from: string; to: string; kg: number; pledge: number }
  | { type: 'givenBack'; good: number; from: string; to: string; kg: number; pledge: number; reason: string }
  | { type: 'refused'; seat: string; n: number; reason: string; missing?: Lack }
  | { type: 'lost'; at: string; good: number; kg: number }
  | { type: 'opened' | 'begun' | 'taken up'; at: string; what: string; quarter: number; lines: number }
  /** Lines of work that only profit needed, ended at this closing. */
  | { type: 'ended'; at: string; what: string; lines: number }
  | { type: 'blow'; at: string; what: string; size: number }
  | { type: 'trust'; at: string; why: string; change: number }
  | { type: 'won' | 'defeated'; round: number; why: string };

/** Turns names into numbers and checks that every name is there. */
export function buildWorld(data: WorldData): World {
  const places = [...data.regions.map((r) => r.name), ...(data.zones ?? [])], R = data.regions.length;
  const numbers = (names: readonly string[]): Record<string, number> => {
    const out: Record<string, number> = Object.create(null) as Record<string, number>;
    names.forEach((name, i) => { if (out[name] !== undefined) throw new Stop(`two are called ${name}`); out[name] = i; });
    return out;
  };
  const index = numbers(places);
  const place = (name: string): number => { const i = index[name]; if (i === undefined) throw new Stop(`there is no place ${name}`); return i; };
  const region = (name: string): number => { const i = place(name); if (i >= R) throw new Stop(`${name} is not a region`); return i; };
  if (R > SIZE.R || places.length > SIZE.N || data.stretches.length > SIZE.E || data.seats.length > 16) throw new Stop(`${data.key} is larger than the block`);

  const pairs = (takes: readonly Take[], here: number): Pair[] => takes.map(([thing, amount, at]) => [(at === undefined ? here : region(at)) * THINGS + thing, amount]);
  const many = Math.max(0, ...data.regions.flatMap((r) => [r.noon?.length ?? 0, r.evening?.length ?? 0]));
  if (many > OWN) throw new Stop('a region has eight supplies at most');
  const supply = (lists: (r: RegionData) => readonly (readonly Take[])[] | undefined) => data.regions.flatMap((r, i) => Array.from({ length: many }, (_, s) => pairs(lists(r)?.[s] ?? [], i)));
  const supplies: Supplies = { many, noon: supply((r) => r.noon), evening: supply((r) => r.evening) };

  const gives = new Float64Array(R * THINGS);
  data.regions.forEach((r, i) => { for (const [thing, amount] of r.gives ?? []) { if (thing >= PASSING) throw new Stop(`${r.name}: a good does not pass with the round`); gives[i * THINGS + thing]! += amount; } });
  const below = new Int32Array(Math.max(1, R * THINGS)).fill(-1);
  for (const [from, to] of data.river ?? []) below[region(from) * THINGS + WATER] = region(to) * THINGS + WATER;
  for (let r = 0; r < R; r++) { let t = r * THINGS + WATER; for (let n = 0; t >= 0; n++) { if (n > R) throw new Stop('a river runs in a circle'); t = below[t]!; } }

  const stretches = data.stretches.map((s) => ({ ...s, home: region(s.home) })).sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
  numbers(stretches.map((s) => s.name));
  for (const s of stretches) if (!(s.days >= 1)) throw new Stop(`${s.name}: a stretch takes a day at least`);
  const fares = stretches.flatMap((s) => Array.from({ length: PAYERS }, (_, payer) => fare(s, payer)));
  function fare(s: Stretch, payer: number): Fare | null {
    const { group, minutes, noon, evening } = s.trip, out: [number, number][] = [];
    let restart = 0;
    const add = (first: number, amount: number) => {
      if (amount <= 0) return;
      for (let thing = first; thing >= 0; thing = below[thing]!) { const row = out.find((t) => t[0] === thing); if (row) row[1] += amount; else out.push([thing, amount]); }
    };
    add(s.home * THINGS + MINUTES + group, minutes);
    if (noon === 0 && evening === 0) return payer === 0 ? { takes: out, restart } : null;
    const far = place(s.a) === s.home ? place(s.b) : place(s.a), from = payer >= OTHER_END ? far : s.home;
    if (from >= R) return null;
    const coal = s.home * THINGS + GOODS + COAL;
    const lists = (n: number) => [noon > 0 ? supplies.noon[from * many + n] : [], evening > 0 ? supplies.evening[from * many + n] : []];
    let n = payer >= OTHER_END ? payer - OTHER_END : payer;
    // The restart fuel is burnt in the first station at home that burns coal.
    if (payer === FROM_RESTART) { n = 0; while (n < many && !lists(n).flat().some((t) => t?.[0] === coal)) n++; }
    if (n >= many) return null;
    const [day, night] = lists(n) as [Pair[], Pair[]];
    if ((noon > 0 && day.length === 0) || (evening > 0 && night.length === 0)) return null;
    for (const [list, mwh] of [[day, noon], [night, evening]] as const) for (const [thing, amount] of list) if (payer === FROM_RESTART && thing === coal) restart += amount * mwh; else add(thing, amount * mwh);
    return { takes: out, restart };
  }

  const seatOf = new Int32Array(Math.max(1, R)).fill(-1);
  const seats = data.seats.map((s, i) => ({ name: s.name, control: s.control ?? 'player' as const, regions: s.regions.map(region) }));
  seats.forEach((s, i) => { for (const r of s.regions) { if (seatOf[r] !== -1) throw new Stop(`${places[r]} has two seats`); seatOf[r] = i; } });
  numbers(seats.map((s) => s.name));

  const work = numbers((data.works ?? []).map((w) => w.name));
  const works = (data.works ?? []).map((w): Work => {
    const r = region(w.at), instead = w.instead === undefined ? -1 : work[w.instead] ?? -2;
    if (instead === -2 || (instead >= 0) !== (w.rank === 2)) throw new Stop(`${w.name}: work by hand has rank 2 and stands in for another`);
    const { at: _, ...rest } = w;
    return { ...rest, region: r, takes: pairs(w.takes ?? [], r), instead };
  });
  numbers(works.map((w) => `${w.region} ${w.kind}`));
  if (works.some((w) => !(w.kind >= 0 && w.kind < SIZE.W))) throw new Stop('a kind of works is 0 to 31');
  if (data.life && (works.length > 0 || (data.blows ?? []).length > 0)) throw new Stop('a world with the twenty systems has no works or blows set by hand');
  const line = numbers(stretches.map((s) => s.name));
  const blows = (data.blows ?? []).map((b): Blow => ('stretch' in b ? { ...b, stretch: line[b.stretch] ?? never(b.stretch) } : { round: b.round, region: region(b.at), good: b.good, kg: b.kg }));
  function never(name: string): never { throw new Stop(`there is no stretch ${name}`); }

  return {
    key: data.key, settings: chosen(data.settings), regions: data.regions, places, stretches, graph: graph(places.length, stretches.map((s) => [place(s.a), place(s.b), s.days])), seats, seatOf,
    ranks: data.ranks ?? Array.from({ length: SIZE.G }, (_, good) => (good === GRAIN || good === MEDICINE ? 1 : 5)), ration: data.ration ?? 0, below, gives, supplies, fares, works, blows,
    life: data.life ? buildLife(data.life, data.regions, stretches) : null,
  };
}

export const CLOSE = 0, OPEN = 1, PLAY = 2;
export const CONTROLS = ['player', 'bot', 'botHolding'] as const;
/** The number of the rules. Another number is another game: a save and a peer must have the same. */
export const ENGINE_VERSION = 11;

/** The block as the game opens, before the first opening turn. */
export function openBlock(world: World, seed: number): Block {
  const block = newBlock(), stores = world.settings.stores, set = (table: string, field: string, row: number, value: number, i = 0) => put(block, col(table, field, i), row, value);
  set('head', 'version', 0, ENGINE_VERSION);
  set('head', 'seed', 0, seed);
  set('head', 'next turn (close, open, play)', 0, OPEN);
  set('head', 'speed', 0, 1);
  putSettings(block, world.settings);
  world.regions.forEach((r, i) => {
    for (const [good, kg] of r.stock ?? []) set('stock', 'in the yard', i * SIZE.G + good, scale(kg, stores));
    for (const [good, kg] of r.reserve ?? []) set('stock', 'reserve, for rank 1 alone', i * SIZE.G + good, scale(kg, stores));
    set('power', 'restart fuel, kg', i, r.restart ?? 0);
    // Without a People everybody is thirty and of the first group.
    if (!world.life) set('age', 'persons at home here, each once', i * SIZE.C * SIZE.A + 30, r.people);
  });
  world.stretches.forEach((s, e) => {
    const t = (field: string, value: number) => set('track', field, e, value);
    t('single or double', s.single ? 1 : 2); t('paths a round', s.paths); t('repair', 1000); t('days', s.days); t('home region', s.home); t('sets', s.sets); t('crews', s.crews);
  });
  world.seats.forEach((s, i) => {
    set('seat', 'who plays it', i, CONTROLS.indexOf(s.control));
    set('seat', 'takes part', i, 1);
  });
  openLife(block, world);
  return block;
}

const AGES = cols('age', 'persons at home here, each once')[0]!;
/** Everybody at home in a region. */
export function peopleOf(block: Block, region: number, group = -1): number {
  const from = AGES.low + region * SIZE.C * SIZE.A;
  let n = 0;
  for (let i = group < 0 ? 0 : group * SIZE.A; i < (group < 0 ? SIZE.C : group + 1) * SIZE.A; i++) n += block.cells[from + i]!;
  return n;
}
