// The fixed data of a world, outside the block: names, stretches, what each place gives in a round, and how current is made.
// Nothing here changes while a game runs. Every peer has the same.
import type { Block } from './block';
import type { Graph } from './carriage';
import type { Supplies } from './grant';
import type { Mail, Postings } from './post';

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
}

export interface Work extends Omit<WorkData, 'at' | 'instead' | 'takes'> {
  region: number;
  takes: readonly (readonly [thing: number, amount: number])[];
  instead: number;
}
export type Blow = { round: number; region: number; good: number; kg: number } | { round: number; stretch: number; rounds: number };

export interface World {
  key: string;
  regions: readonly RegionData[];
  /** Regions first, then sea zones. */
  places: readonly string[];
  /** A number made from each place's name, for throws. */
  keys: Int32Array;
  stretches: readonly (StretchData & { home_: number })[];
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
  works: readonly Work[];
  blows: readonly Blow[];
}

/** One world being played: its block, its fixed data, and what this turn has brought so far. */
export interface Game {
  block: Block;
  world: World;
  mail: Mail;
  postings: Postings;
  events: EngineEvent[];
  /** Room on the tracks came free, and the standing queue has not had its turn. */
  freed: boolean;
}

/** What a turn tells the screens. Every peer gets the same. */
export type EngineEvent =
  | { type: 'left' | 'arrived' | 'stopped' | 'goesOn'; good: number; from: string; to: string; kg: number; pledge: number }
  | { type: 'givenBack'; good: number; from: string; to: string; kg: number; pledge: number; reason: string }
  | { type: 'refused'; seat: string; n: number; reason: string }
  | { type: 'lost'; at: string; good: number; kg: number }
  | { type: 'won' | 'defeated'; round: number; why: string };

export function buildWorld(_data: WorldData): World { throw new Error('not built yet'); }
/** The block as the game opens, before the first opening turn. */
export function openBlock(_world: World, _seed: number): Block { throw new Error('not built yet'); }
