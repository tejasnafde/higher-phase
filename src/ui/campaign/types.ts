// What the campaign's pictures are drawn from. Plain data and nothing of the
// simulation: whoever writes the campaign fills these shapes in.

/** Longitude and latitude, in degrees. */
export type Place = readonly [number, number];

/** A map in screen pixels. The page makes it; a view only asks where a place is. */
export interface Ground {
  w: number; h: number; land: string; rivers: string; at(place: Place): [number, number];
  /** Of the map of one region, which counts places in its own metres and not in degrees. */
  region?: { canals: string; towns: string; names: readonly { name: string; at: Place }[] };
}

/** How a view is looked at: its room in pixels, the cell in focus, and the map under it. */
export interface Look { on: string | null; ground: Ground }

// 1. A day

export const KINDS = ['paid', 'unpaid', 'travel', 'council', 'study', 'rest', 'sleep'] as const;
export type Kind = (typeof KINDS)[number];
export interface Part { kind: Kind; hours: number; /** A few words for the large face. */ what?: string }
/** One day in the order it is lived. `from` is the hour the first part begins. */
export interface Day { from: number; parts: readonly Part[] }
/** The longer day comes first. One entry where the sexes do not differ. */
export interface DayOf { who: string; then: Day | null; now: Day | null }
export interface GroupDay { id: string; name: string; place: string; at: Place; year: number; days: readonly DayOf[] }

// 2. Where the freed hours went

export const USES = ['rest', 'building', 'learning', 'governing'] as const;
export type Use = (typeof USES)[number];
export interface GroupHours {
  id: string; name: string; at: Place;
  /** What freed the hours, in hours a week for each person. */
  freed: readonly { what: string; hours: number }[];
  /** Null when nobody reported it. */
  to: Readonly<Partial<Record<Use, number>>> | null;
}
export interface RegionHours { region: string; from: number; until: number; groups: readonly GroupHours[] }

// 3. Follow it back

export type LinkKind = 'track' | 'sea' | 'wire' | 'water' | 'people' | 'promise';
export type Payer = 'reserve' | 'hours' | 'need';
export interface Stop {
  id: string; title: string; at: Place;
  /** Where the card stands, in pixels from the place. */
  card: readonly [number, number];
  /** Stands in the enlarged part, and its card is counted from its mark there. */
  near?: boolean;
  /** A year with its fraction. Null where nobody knows. */
  when: number | null;
  paid: { by: Payer; what: string } | null;
  /** The act the trail leads back to. */
  act?: boolean;
  /** What stands or fails there: drawn small on the place. */
  held?: boolean;
}
/** A blow went from `cause` to `effect`. `bend` pushes the line aside, as a share of its length. */
export interface Link { effect: string; cause: string; kind: LinkKind; delay: string; bend?: number; /** Places it passes on the way, from the effect back to the cause. */ via?: readonly Place[]; /** Where on the way the delay is written, 0 to 1. */ tell?: number }
export interface Trace {
  title: string;
  /** Where places crowd: this part of the map is drawn again, larger, at the side. West, south, east, north. */
  inset?: readonly [number, number, number, number];
  stops: readonly Stop[]; links: readonly Link[]; also: readonly { name: string; what: string; at: Place }[];
}

// 4. Moving a plant

export interface Option { id: string; name: string; note: string }
export type Slot = 'from' | 'to' | 'crew' | 'ask';
export const SLOTS: readonly Slot[] = ['from', 'to', 'crew', 'ask'];
export type Choice = Readonly<Record<Slot, string>>;
export type Mood = 'with' | 'unsure' | 'against';
export interface Voice { who: string; says: string; mood: Mood }
export interface Move {
  options: Readonly<Record<Slot, readonly Option[]>>;
  /** `corner` is where the place's card stands, seen from the place. */
  places: Readonly<Record<string, { name: string; at: Place; corner: 'nw' | 'ne' | 'sw' | 'se' }>>;
  choice: Choice; sent: boolean;
  /** What follows from the choice. Worked out by the simulation, not by the picture. */
  result: {
    /** In rounds. `learn` is time at half work. */
    down: number; carry: number; up: number; learn: number;
    /** Loads of machines, and how many in ten of its own crew go along. */
    loads: number; along: number;
    /** What the crews do not do meanwhile. */
    waits: { what: string; count: number; mark: 'tram' | 'track' | 'well' };
    /** What the town has afterwards. */
    left: 'nothing' | 'promise' | 'shop';
    town: Voice; crew: Voice; host: Voice; passed: Voice;
    /** Where the train is drawn: beside the way, clear of the cards. */
    train: Place;
    /** The way it goes, leg by leg. */
    way: readonly { by: 'track' | 'sea'; places: readonly Place[] }[];
  } | null;
}

// 5. The ending

export interface Goal { id: string; name: string; /** Years it has held, and years it must. */ held: number; needed: number; /** The year it was proved. */ proved: number | null }
export interface Measure { id: string; name: string; /** In ten people, how many have it. */ }
export interface GroupLife {
  id: string; name: string; place: string; day: DayOf;
  /** By measure: people in ten, in 2030 and now. Null when not counted. */
  life: Readonly<Record<string, readonly [number | null, number | null]>>;
}
/** `open` is a game left before its goals were proved. Only a plan that broke is `lost`. */
export interface Ending { came: 'won' | 'open' | 'lost'; title: string; from: number; year: number; goals: readonly Goal[]; measures: readonly Measure[]; groups: readonly GroupLife[] }
