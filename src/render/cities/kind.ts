// What a kind of building is, and how a place asks for it. A kind is one small function in its own file under `kinds/`.
import type { Mason, Paint } from './mason';

/** How large a kind is. It sets its budget and from how far its near form is drawn. */
export const SIZES = {
  /** One room or two: a hut, a ger, a stall. */
  hut: { near: 64, far: 8 },
  /** One house. */
  house: { near: 150, far: 8 },
  /** A house of many flats, a school, a workshop. */
  block: { near: 420, far: 16 },
  /** A tower, a works, a market hall. */
  great: { near: 800, far: 32 },
  /** A tree. */
  tree: { near: 64, far: 8 },
  /** One of its sort on Earth. */
  landmark: { near: 4000, far: 480 },
  /** A landmark of many houses: a palace, a ruined town. */
  site: { near: 8000, far: 1200 },
} as const;
export type Size = keyof typeof SIZES;

/** What every kind takes: how wide its front is and how deep it goes, in metres. */
export interface Sized { w: number; d: number }
export type Plain = Readonly<Record<string, number | string | boolean>>;

export interface Kind<P extends Sized = Sized & Plain> {
  readonly name: string;
  /** One line for the sheet of all kinds. */
  readonly says: string;
  readonly size: Size;
  readonly base: P;
  /** Lays it: the middle of its foot at 0, the front to the south. Draw less when `m.near` is false. */
  make(m: Mason, p: P): void;
  /** Metres it may reach past its foot, for eaves and balconies. 1.6 when not said. */
  readonly over?: number;
  /** Metres from one to the next that it is drawn for, as the wires of a pole. It is pulled to the true ones. */
  readonly span?: number;
  /** It lies on the ground as the ground runs, each corner by itself: ruins and terraces on a slope. At most 600 m wide. */
  readonly lies?: boolean;
  /** It stands by itself and is never pulled wider or narrower. */
  readonly stiff?: boolean;
}
export const kind = <P extends Sized>(k: Kind<P>): Kind<P> => k;

/** A wish: a value, a list to choose from, or for numbers two ends to lie between. */
export type Loose<P> = { readonly [K in keyof P]?: P[K] | readonly P[K][] };
/** The four inks of a building, each a list to choose from. */
export interface Inks { readonly wall: readonly string[]; readonly roof: readonly string[]; readonly trim: readonly string[]; readonly accent: readonly string[] }

/** One share of a mix: a kind, how much of it, and how it is here. */
export interface Part { readonly kind: Kind<any>; readonly share: number; readonly how: Loose<any>; readonly inks?: Partial<Inks> }
/** `of(chawl, 3, { storeys: [3, 5] })`: three parts of chawls of three to five floors. */
export const of = <P extends Sized>(k: Kind<P>, share: number, how: Loose<P> = {}, inks?: Partial<Inks>): Part => ({ kind: k, share, how, ...(inks ? { inks } : {}) });

/** A whole number of things along a length, each about so wide. */
export const fit = (length: number, each: number): number => Math.max(1, Math.round(length / each));
export type { Paint };
