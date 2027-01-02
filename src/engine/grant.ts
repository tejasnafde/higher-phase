// One routine hands out everything scarce (ENGINE.md section 4, "The grant, exactly"). A claim is complete or it does not run.
//
// Current is no thing of its own. A unit that needs it takes, in the same bundle, what making it takes from the supply its region is at: free
// current, then its stations, then lines from others. So nobody runs a station for a claim that is then refused.
import { mulDivRem } from '../shared/fixed';
import { Stop } from './whole';

/** What one MWh takes from each supply of each region: list[region * many + supply], pairs of thing and amount. An empty list is no supply. */
export interface Supplies { many: number; noon: readonly Pair[][]; evening: readonly Pair[][] }
export type Pair = readonly [thing: number, amount: number];

export interface Claim {
  rank: number;
  /** The region whose supplies make its current. */
  place?: number;
  units: number;
  /** MWh for one unit. */
  noon?: number;
  evening?: number;
  /** What else one unit takes. Things are numbered over all regions. */
  takes: readonly Pair[];
}

/** Claims as columns. `units` may still be written for a rank that has not been heard. */
export interface Asks {
  n: number;
  rank: Int32Array;
  place: Int32Array;
  units: Float64Array;
  noon: Float64Array;
  evening: Float64Array;
  /** The takes of claim i stand from from[i] to from[i + 1]. */
  from: Int32Array;
  thing: Int32Array;
  per: Float64Array;
  /** Claims in the order in which what is left is handed out. */
  turn: Int32Array;
}

export const RANKS = 7;

/** `turn` lists the claims, first served first. Left out, they stand as they are given. */
export function asksOf(claims: readonly Claim[], turn?: Int32Array): Asks {
  const from = new Int32Array(claims.length + 1);
  claims.forEach((c, i) => { from[i + 1] = from[i]! + c.takes.length; });
  return {
    n: claims.length,
    rank: Int32Array.from(claims, (c) => c.rank),
    place: Int32Array.from(claims, (c) => c.place ?? 0),
    units: Float64Array.from(claims, (c) => c.units),
    noon: Float64Array.from(claims, (c) => c.noon ?? 0),
    evening: Float64Array.from(claims, (c) => c.evening ?? 0),
    from,
    thing: Int32Array.from(claims.flatMap((c) => c.takes.map((t) => t[0]))),
    per: Float64Array.from(claims.flatMap((c) => c.takes.map((t) => t[1]))),
    turn: turn ?? Int32Array.from(claims.keys()),
  };
}

// Who in a bundle needs a thing: the claim itself (0), its noon current (1), its evening current (2).
const NOON = 1, EVENING = 2;

// Working room for the bundles, kept between calls and never saved.
let size = 1 << 16;
let what = new Int32Array(size), much = new Float64Array(size), side = new Uint8Array(size);
function grow(): void {
  size *= 2;
  const a = new Int32Array(size), b = new Float64Array(size), c = new Uint8Array(size);
  a.set(what); b.set(much); c.set(side);
  what = a; much = b; side = c;
}
/** Far more than a product of two whole numbers can be rounded by. */
const CLEARLY = 0.999999999;
/** More cells than one bundle can have. */
const ROOM = 4096;

/** The whole units of `left` that are a claim's equal share when `asked` is wanted of a thing and `have` is there. Exact at any size. */
function shareOf(left: number, have: number, asked: number): number {
  const product = left * have;
  return product <= Number.MAX_SAFE_INTEGER ? Math.floor(product / asked) : mulDivRem(left, have, asked).quotient;
}

/**
 * Hears all claims, rank by rank. In a rank, from one picture, each gets the same share of the scarcest thing its bundle uses, in whole units;
 * what is left goes claim by claim in whole units, in the order of `turn`. A region whose claims were held back by their supply goes on to the next one, and those
 * claims are heard again, until no region can go on. Nothing is ever given back.
 *
 * `have` is what is on hand, by thing, and is left with what remains. `below` gives the same water one place downstream, or -1: a unit taken here
 * is taken at every place below. `got` receives the units granted. `before` is called before each rank is heard,
 * and may still change the units and the turn of its claims.
 */
export function grantAll(
  asks: Asks, have: Float64Array, regions: number, by: Supplies, below: Int32Array, got: Float64Array, before?: (rank: number) => void,
): void {
  const { rank, place, units, noon, evening, from, thing, per } = asks;
  const things = have.length, live = new Int32Array(asks.n);
  /** What is asked of each thing, and what of it there was before anybody took. */
  const asked = new Float64Array(things), picture = new Float64Array(things), seen = new Int32Array(things);
  const noonAt = new Int32Array(regions), eveningAt = new Int32Array(regions), goesOn = new Uint8Array(regions);
  /** Where the bundle of each open claim begins, and whether it has one. */
  const start = new Int32Array(asks.n + 1), runs = new Uint8Array(asks.n);
  let n = 0, head = 0;

  /** Adds to the bundle that began at `head`, there and at every place down the river. */
  const add = (first: number, amount: number, who: number): void => {
    if (amount === 0) return; // what costs nothing is not asked for
    for (let t = first; t >= 0; t = below[t]!) {
      const q = seen[t]!;
      if (q >= head && q < n && what[q] === t) { much[q]! += amount; side[q]! |= who; }
      else { seen[t] = n; what[n] = t; much[n] = amount; side[n++] = who; }
    }
  };
  /** Writes out what one unit of claim i takes now. False when it wants current and no supply is left. */
  const bundle = (i: number): boolean => {
    head = n;
    const r = place[i]!, a = noon[i]!, b = evening[i]!;
    if ((a > 0 && noonAt[r]! >= by.many) || (b > 0 && eveningAt[r]! >= by.many)) return false;
    while (n + ROOM > size) grow();
    for (let q = from[i]!; q < from[i + 1]!; q++) add(thing[q]!, per[q]!, 0);
    if (a > 0) { const l = by.noon[r * by.many + noonAt[r]!]!; for (let k = 0; k < l.length; k++) add(l[k]![0], l[k]![1] * a, NOON); }
    if (b > 0) { const l = by.evening[r * by.many + eveningAt[r]!]!; for (let k = 0; k < l.length; k++) add(l[k]![0], l[k]![1] * b, EVENING); }
    return true;
  };

  for (let r = 0; r < RANKS; r++) {
    before?.(r);
    let open = 0;
    for (let j = 0; j < asks.n; j++) { const i = asks.turn[j]!; if (rank[i] === r && units[i]! > 0) live[open++] = i; }
    noonAt.fill(0); eveningAt.fill(0);
    skipEmpty(by, noonAt, eveningAt);
    while (open > 0) {
      asked.fill(0); goesOn.fill(0); seen.fill(-1);
      n = 0;
      for (let j = 0; j < open; j++) {
        const i = live[j]!, left = units[i]! - got[i]!;
        start[j] = n;
        runs[j] = bundle(i) ? 1 : 0;
        for (let q = start[j]!; q < n; q++) asked[what[q]!]! += left * much[q]!;
      }
      start[open] = n;
      for (let t = 0; t < things; t++) {
        if (!(asked[t]! <= Number.MAX_SAFE_INTEGER)) throw new Stop(`more is asked than can be counted: ${asked[t]}`);
      }
      picture.set(have);
      for (let j = 0; j < open; j++) {
        if (runs[j] === 0) continue;
        const i = live[j]!, a = start[j]!, b = start[j + 1]!, left = units[i]! - got[i]!;
        let x = left;
        for (let q = a; q < b; q++) {
          const t = what[q]!, all = asked[t]!, there = picture[t]!;
          // x units are the claim's share when x * all <= left * there. Products that are clearly so need no exact division.
          if (all > there && x * all > left * there * CLEARLY) x = Math.min(x, shareOf(left, there, all));
        }
        if (x <= 0) continue;
        got[i]! += x;
        for (let q = a; q < b; q++) have[what[q]!]! -= x * much[q]!;
      }
      let still = 0;
      for (let j = 0; j < open; j++) {
        const i = live[j]!, a = start[j]!, b = start[j + 1]!, left = units[i]! - got[i]!;
        if (runs[j] === 0 || left <= 0) continue;
        let most = left;
        for (let q = a; q < b; q++) { const y = have[what[q]!]!; if (y < most * much[q]!) most = Math.floor(y / much[q]!); }
        if (most > 0) { got[i]! += most; for (let q = a; q < b; q++) have[what[q]!]! -= most * much[q]!; }
        if (most >= left) continue;
        let held = 0, own = false;
        for (let q = a; q < b; q++) if (have[what[q]!]! < much[q]!) { held |= side[q]!; if (side[q] === 0) own = true; }
        // When a thing of its own is gone, no other supply can help.
        if (own || held === 0) continue;
        goesOn[place[i]!]! |= held;
        live[still++] = i;
      }
      for (let q = 0; q < regions; q++) { if (goesOn[q]! & NOON) noonAt[q]!++; if (goesOn[q]! & EVENING) eveningAt[q]!++; }
      skipEmpty(by, noonAt, eveningAt);
      open = still;
    }
  }
  for (let t = 0; t < things; t++) if (have[t]! < 0) throw new Stop(`the grant took more of thing ${t} than there was`);
}

/** A region with fewer supplies than others has empty lists. It goes past them. */
function skipEmpty(by: Supplies, noonAt: Int32Array, eveningAt: Int32Array): void {
  for (let q = 0; q < noonAt.length; q++) {
    while (noonAt[q]! < by.many && by.noon[q * by.many + noonAt[q]!]!.length === 0) noonAt[q]!++;
    while (eveningAt[q]! < by.many && by.evening[q * by.many + eveningAt[q]!]!.length === 0) eveningAt[q]!++;
  }
}
