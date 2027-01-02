// THE ONE POINT WHERE A BLOCK ASKS "WHAT STANDS HERE".
//
// A town is laid in blocks of 250 m. For each block the GPU calls `standsHere` with a Spot, and gets back the number of one
// of the kit's lists, or less than nought for a park. Both the houses that stand up near by (town.ts) and the picture of
// them from above (ground.ts) ask this same function, so they always agree. A list is boxes (fabric.ts): it is painted
// once from above and read as houses, so a kit brings lists, paints for their ground, and the choice, and nothing else.
//
// To bring another kit: make an object of this shape and give it to `PlaceMap.open`. Nothing in this folder needs a change.
import { FITTINGS, GROUND, LISTED, TOWNS, type Box } from './fabric';
import type { PlaceId } from '../../ground/real';

/** Numbers of the places for `Spot.city`. The country past their borders has its own. */
export const CITY: Readonly<Record<PlaceId | 'beyond', number>> = { faridabad: 0, malwa: 1, mumbai: 2, rewari: 3, beyond: 4 };

/** What the GPU knows of a block when it asks. */
export const SPOT = /* glsl */ `
struct Spot {
  ivec2 cell;     // the block, counted along the streets
  int city;       // CITY in kit.ts
  float people;   // on a hectare of town, from the counts of the quarters
  float core;     // metres to the middle of the nearest quarter; outside the places a guess from how much is built
  float hood;     // from nought to one and the same for blocks that lie together, a kilometre or two
  float ward;     // from nought to one and the same for the ten or so blocks of a ward, which were built together
  float seed;     // from nought to one, its own for every block
  float other;    // and another
  vec2 grown;     // from nought to one: how much of an old town it is, and how much of a colony that nobody laid out
};`;

export interface Kit {
  /** At most MOST boxes each, the largest first: far off only the first FAR are drawn. */
  lists: readonly (readonly Box[])[];
  /** Small things on the roofs, one list for each of `lists`; see FITTINGS for how they name their house. */
  fittings: readonly (readonly Box[])[];
  /** For each list: what lies between its houses, the colour of its lanes, and how green it is, from nought to one. */
  ground: readonly (readonly [base: string, lane: string, green: number])[];
  /** For each list: how its colour is pushed when it is seen from high up, so that kinds of town can be told apart there. */
  tint: readonly (readonly [number, number, number])[];
  /** GLSL: `int standsHere(Spot s)`, and whatever it needs. It has `uTowns` too: lanes, towers and sheds as shares, and how high a town grows. */
  choose: string;
}

const at = (name: (typeof TOWNS)[number]): number => TOWNS.indexOf(name), two = <T>(of: (name: (typeof TOWNS)[number]) => T): T[] => TOWNS.flatMap((n) => [of(n), of(n)]);
const TINTS: Partial<Record<(typeof TOWNS)[number], readonly [number, number, number]>> = { towers: [1.34, 1.3, 1.2], slabs: [1.06, 1.12, 0.96], sheds: [0.8, 0.9, 1], centre: [0.98, 0.78, 0.7], courts: [1.02, 0.84, 0.76] };

/** The first kit: eight kinds of town, the same everywhere but for their shares. */
export const PLAIN: Kit = {
  lists: LISTED, fittings: FITTINGS, ground: two((n) => GROUND[n]), tint: two((n) => TINTS[n] ?? [1, 1, 1]),
  choose: /* glsl */ `
int standsHere(Spot s) {
  float crowd = s.people * uTowns.w, a = s.seed, b = s.other, w = b < 0.14 ? a : s.ward;
  if (crowd > 45.0 && max(s.grown.x, s.grown.y) < 0.4 && fract(a * 31.7) + (s.hood - 0.5) * 0.25 > 0.975) return -1;
  int t;
  if (crowd > 26.0 && s.grown.x > 0.3 + a * 0.3) return (b < 0.46 ? ${at('courts')} : b < 0.8 ? ${at('lanes')} : ${at('centre')}) * 2 + int(a * 97.0) % 2;
  if (crowd > 26.0 && s.grown.y > 0.3 + a * 0.3) return (b < 0.86 ? ${at('lanes')} : b < 0.95 ? ${at('courts')} : ${at('sheds')}) * 2 + int(a * 97.0) % 2;
  if (crowd < 26.0) t = ${at('village')};
  else if (s.hood + w * 0.16 < uTowns.z) t = ${at('sheds')};
  else if (s.hood + w * 0.16 > 1.0 - uTowns.x) t = ${at('lanes')};
  else if (crowd < 95.0) t = w < 0.8 ? ${at('sector')} : ${at('slabs')};
  else if (fract(w * 7.3) < uTowns.y) t = ${at('towers')};
  else if (crowd < 260.0) t = w < 0.45 ? ${at('sector')} : w < 0.8 ? ${at('slabs')} : ${at('courts')};
  else if (crowd < 520.0) t = w < 0.5 ? ${at('courts')} : w < 0.75 ? ${at('slabs')} : ${at('centre')};
  else t = w < 0.55 ? ${at('courts')} : ${at('centre')};
  return t * 2 + int(b * 97.0) % 2;
}`,
};
