// What a place is: data and nothing else. One file under `places/` for each, read by the town, the page and the tests.
import type { Floor } from './glsl';
import type { Inks, Kind, Part, Plain, Sized } from './kind';

export type Degrees = readonly [lon: number, lat: number];

/** A way to lay streets and lots, and how it is here. Made by `grid({...})` and its like in `streets/`. */
export interface Streets { readonly name: string; readonly lay: (t: import('./town').Tiler, q: import('./block').Block) => void }

/** A kind of quarter. A town is a patchwork of them. */
export interface Quarter {
  readonly name: string;
  /** How much of the town it takes where it can be. */
  readonly share: number;
  /** From 0 at the edge of the town to 1 in its middle. */
  readonly where: readonly [from: number, to: number];
  /** Only so near to the shore, only on slopes from this on, or only so flat. */
  readonly on?: { readonly shore?: number; readonly slope?: number; readonly flat?: number };
  readonly streets: Streets;
  readonly mix: readonly Part[];
  /** What grows in its yards and along its streets, and how many stand on a hectare. */
  readonly plants?: readonly Part[];
  readonly green?: number;
  /** What stands in its streets: poles, stalls, boats. And how far from one to the next. */
  readonly things?: readonly Part[];
  readonly each?: number;
  /** Its ground, and its streets. */
  readonly ground: string; readonly floor?: Floor;
  readonly road?: string; readonly roadFloor?: Floor;
  readonly inks?: Partial<Inks>;
}

/** Land that nobody built on: what grows there, and the look of its slopes. One file under `woods/` for each. */
export interface Wood {
  readonly name: string; readonly says: string;
  readonly trees: readonly Part[];
  /** Trees on a hectare where it is thickest. */
  readonly thick: number;
  /** The ground under it in the wet and the dry part of the year, and bare rock. */
  readonly ground: readonly [wet: string, dry: string]; readonly rock: string;
  /** Slopes are cut in steps of so many metres; snow lies from this height on. */
  readonly steps?: number; readonly snow?: number;
  /** Share of the open land that is ploughed, and the colours of its fields. */
  readonly fields?: number; readonly crops?: readonly string[];
}

/** One of its sort on Earth. One file under `landmarks/` for each. */
export interface Mark { readonly kind: Kind<any>; readonly at: Degrees; /** The way its front looks: 0 south, 90 west. */ readonly turn?: number; readonly how?: Plain; readonly inks?: Partial<Inks>; /** Its ground is a square of so many metres, wide and deep, and not a round. */ readonly square?: readonly [number, number]; /** Metres round it that stay free of houses. */ readonly free?: number; /** The ground round it. */ readonly ground?: string }

/** A rough map for the page only. The game has the real ground. */
export interface Sketch {
  /** Water as rings of points, or as lines with a width in metres; land inside water. */
  readonly water?: readonly (readonly Degrees[])[];
  readonly rivers?: readonly { readonly line: readonly Degrees[]; readonly wide: number }[];
  readonly isles?: readonly (readonly Degrees[])[];
  /** Big roads and railways, which cut through everything: the page draws them, the game has its own. */
  readonly ways?: readonly { readonly line: readonly Degrees[]; readonly wide: number; readonly rail?: boolean }[];
  /** Hills: where, metres high, and metres to their foot. */
  readonly hills?: readonly (readonly [lon: number, lat: number, high: number, wide: number])[];
  /** Metres from the middle to the edge of the page's land; 9000 when not said. */
  readonly half?: number;
  /** The slope, as rise over run, at which the town gives up; 0.31 when not said. */
  readonly steep?: number;
  /** Kilometres from the middle to the edge of the town. */
  readonly town: number;
  /** Where the page looks from: what is looked at, metres away, heading, and degrees down. */
  readonly street: readonly [lon: number, lat: number, heading: number];
  readonly hill: readonly [lon: number, lat: number, away: number, heading: number, down: number];
  /** Between the houses most people live in, from a little above. Where nothing is said, the street seen from higher up. */
  readonly yard?: readonly [lon: number, lat: number, away: number, heading: number, down: number];
}

export interface PlaceData {
  readonly id: string; readonly name: string;
  /** The region of the game it lies in (`../planet/regions.json`), and whether it speaks for the whole region. */
  readonly region: string;
  /** False when it is one spot, or a second town, of a region that another place speaks for. */
  readonly speaks?: boolean;
  readonly at: Degrees;
  readonly inks: Inks;
  /** How old its walls look, from 0 to 1. Old is not broken. */
  readonly age: readonly [number, number];
  /** Which way its streets run in degrees, how crooked they are (0 to 1), how wide they are, and which line is a main road. */
  readonly grid: { readonly turn: number; readonly crooked: number; readonly main: number; readonly minor: number; readonly every: number; /** From 0 to 1: how far the cross streets bend to rings round the middle, and the long ones run out from it. */ readonly rings?: number; /** From 0 to 1: how many houses of one piece share one colour. */ readonly alike?: number };
  readonly quarters: readonly Quarter[];
  /** Quarters whose place is known: the name, the middle, metres round it. */
  readonly known?: readonly { readonly quarter: string; readonly at: Degrees; readonly round: number }[];
  readonly wood: Wood;
  readonly marks?: readonly Mark[];
  /** What the work of the player brings, in the manner of the place. */
  readonly work: { readonly estate: Part; readonly kitchen: Part; readonly school: Part };
  readonly sketch: Sketch;
  /** The colour of the air far off. */
  readonly air?: string;
  /** Snow on the roofs in winter, 0 to 1. */
  readonly snow?: number;
}
/** A ring road: a round line of points so many kilometres from a middle. */
export const roundWay = (at: Degrees, km: number): Degrees[] => Array.from({ length: 41 }, (_, i) => { const t = (i / 40) * Math.PI * 2; return [at[0] + (Math.cos(t) * km) / (111.32 * Math.cos((at[1] * Math.PI) / 180)), at[1] + (Math.sin(t) * km) / 110.57] as const; });
export type Place = PlaceData;
export const place = (p: PlaceData): Place => p;
export type { Sized };
