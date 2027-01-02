// The ground of a place in cells of 250 m (docs/research/29-open-ground.md, section 3). It is fixed data and stands outside the state. What is built on it
// stands in the table `plot`. Real outlines come later through `setGround`, in the same shape; until then `groundOf` makes an invented one.
import { mix, keyOf } from './throws';
import { Stop } from './whole';

/** What a cell is. Only field, open, common and built land takes a building. */
export const LAND_KINDS = ['outside', 'water', 'field', 'open', 'common', 'built', 'track', 'slope'] as const;
export const OUTSIDE = 0, WATER_CELL = 1, FIELD = 2, OPEN_LAND = 3, COMMON = 4, BUILT = 5, TRACK = 6, SLOPE = 7;

export interface Ground {
  /** Cells from west to east and from south to north. */
  wide: number;
  deep: number;
  /** Kind of land by north * wide + east. */
  land: Uint8Array;
  invented: boolean;
}

const grounds: Record<string, Ground> = Object.create(null) as Record<string, Ground>;
/** Puts real ground in the place of the invented. Once, before a world is built: every peer must have the same. */
export function setGround(region: string, ground: Ground): void {
  if (ground.land.length !== ground.wide * ground.deep) throw new Stop(`${region}: the ground has ${ground.land.length} cells and not ${ground.wide * ground.deep}`);
  grounds[region] = ground;
}

/** The ground of a region by its name. `towns` are the quarters, which the invented ground puts under built land. */
export function groundOf(region: string, wide: number, deep: number, towns: readonly { east: number; north: number; people: number }[]): Ground {
  return grounds[region] ??= invent(region, wide, deep, towns);
}

/** An uneven oval of fields, a river along its eastern side, a hill in the south-west, a track through the middle, and the towns. */
function invent(region: string, wide: number, deep: number, towns: readonly { east: number; north: number; people: number }[]): Ground {
  const land = new Uint8Array(wide * deep), key = keyOf(region), cx = wide >> 1, cy = deep >> 1;
  for (let y = 0; y < deep; y++) for (let x = 0; x < wide; x++) {
    const dx = Math.floor((x - cx) * 1000 / cx), dy = Math.floor((y - cy) * 1000 / cy), rough = mix(key, x >> 3, y >> 3) % 160;
    if (dx * dx + dy * dy > (900 + rough) * 1000) continue;
    const luck = mix(key, x, y) % 100, river = Math.floor(wide * 82 / 100) + (mix(key, y >> 4) % 4);
    land[y * wide + x] = x >= river && x < river + 3 ? WATER_CELL : x === cx ? TRACK : dx < -450 && dy < -350 ? SLOPE : luck < 84 ? FIELD : luck < 95 ? OPEN_LAND : COMMON;
  }
  for (const t of towns) {
    // A cell for every 1,200 people (invented: 190 a hectare).
    let radius = 1;
    while (radius * radius * 3 * 1200 < t.people && radius < 40) radius++;
    for (let y = Math.max(0, t.north - radius); y <= Math.min(deep - 1, t.north + radius); y++) for (let x = Math.max(0, t.east - radius); x <= Math.min(wide - 1, t.east + radius); x++) {
      const i = y * wide + x;
      if ((x - t.east) ** 2 + (y - t.north) ** 2 <= radius * radius && land[i] !== WATER_CELL && land[i] !== TRACK && land[i] !== OUTSIDE) land[i] = BUILT;
    }
  }
  return { wide, deep, land, invented: true };
}

/** Why a building cannot stand there, or null. `taken` says whether a cell already holds something new. */
export function cannotStand(ground: Ground, east: number, north: number, wide: number, deep: number, taken: (east: number, north: number) => boolean): string | null {
  for (let y = north; y < north + deep; y++) for (let x = east; x < east + wide; x++) {
    const kind = x >= 0 && y >= 0 && x < ground.wide && y < ground.deep ? ground.land[y * ground.wide + x]! : OUTSIDE;
    if (kind === OUTSIDE) return 'outside the border';
    if (kind === WATER_CELL) return 'there is water';
    if (kind === SLOPE) return 'the slope slides';
    if (kind === TRACK) return 'the track runs here';
    if (taken(x, y)) return 'something stands here';
  }
  return null;
}
/** Cells of field under a building. */
export function fieldsUnder(ground: Ground, east: number, north: number, wide: number, deep: number): number {
  let n = 0;
  for (let y = north; y < north + deep; y++) for (let x = east; x < east + wide; x++) if (ground.land[y * ground.wide + x] === FIELD) n++;
  return n;
}
/** The nearest free spot to a point for so many cells, going round in growing squares, or null. */
export function spotNear(ground: Ground, east: number, north: number, wide: number, deep: number, taken: (east: number, north: number) => boolean): [number, number] | null {
  for (let far = 0; far < Math.max(ground.wide, ground.deep); far++) for (let dy = -far; dy <= far; dy++) for (let dx = -far; dx <= far; dx += Math.max(1, Math.abs(dy) === far ? 1 : 2 * far)) {
    const x = east + dx, y = north + dy, i = y * ground.wide + x;
    // Built land is full. A council takes open land and fields.
    if (x < 0 || y < 0 || x >= ground.wide || y >= ground.deep || ground.land[i] === BUILT) continue;
    if (cannotStand(ground, x, y, wide, deep, taken) === null) return [x, y];
  }
  return null;
}
