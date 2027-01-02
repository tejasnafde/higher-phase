// The ground of a place in cells of 250 m (docs/research/29-open-ground.md, section 3). It is fixed data and stands outside the state. What is built on it
// stands in the table `plot`. The real ground is handed in with the data of the world (`fromSheet`); a place without it gets an invented one.
import { mix, keyOf } from './throws';
import { Stop } from './whole';

/** What a cell is. Only field, open, common and built land takes a building. */
export const LAND_KINDS = ['outside', 'water', 'field', 'open', 'common', 'built', 'track', 'slope', 'trees', 'marsh'] as const;
export const OUTSIDE = 0, WATER_CELL = 1, FIELD = 2, OPEN_LAND = 3, COMMON = 4, BUILT = 5, TRACK = 6, SLOPE = 7, TREES = 8, MARSH = 9;

export interface Ground {
  /** Cells from west to east and from south to north. */
  wide: number;
  deep: number;
  /** Kind of land by north * wide + east. */
  land: Uint8Array;
  invented: boolean;
}
/** The real ground as `src/ground/real` reads it. Named here by its shape, because the engine imports nothing but itself and `src/shared`. */
export interface Sheet { readonly cols: number; readonly rows: number; readonly cells: Uint8Array }

/** Turns a sheet from the north-west corner into a ground from the south-west one. A cell is three bits of kind, one for inside, two of slope. */
export function fromSheet({ cols, rows, cells }: Sheet): Ground {
  if (cells.length !== cols * rows) throw new Stop(`a ground of ${cols} x ${rows} has ${cells.length} cells`);
  const land = new Uint8Array(cells.length), kinds = [WATER_CELL, FIELD, BUILT, TREES, OPEN_LAND, MARSH];
  for (let y = 0; y < rows; y++) for (let x = 0; x < cols; x++) {
    const cell = cells[(rows - 1 - y) * cols + x]!, kind = kinds[cell & 7];
    if (kind === undefined) throw new Stop(`there is no land of kind ${cell & 7}`);
    // Where the ground rises 15 in 100 and nothing stands yet, nothing is built.
    land[y * cols + x] = (cell & 8) === 0 ? OUTSIDE : ((cell >> 4) & 3) === 3 && (kind === FIELD || kind === OPEN_LAND) ? SLOPE : kind;
  }
  return { wide: cols, deep: rows, land, invented: false };
}

const made: Record<string, Ground> = Object.create(null) as Record<string, Ground>;
/** The ground of a place: its own, or an invented one of the same size with the quarters under built land. */
export function groundOf(place: { at: string; wide: number; deep: number; quarters: readonly { east: number; north: number; people: number }[]; ground?: Ground }): Ground {
  return place.ground ?? (made[`${place.at} ${place.wide} ${place.deep}`] ??= invent(place.at, place.wide, place.deep, place.quarters));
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
    if (kind === TREES) return 'the wood stays';
    if (kind === MARSH) return 'it is marsh, and floods';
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
/**
 * The nearest free spot to a point for so many cells, going round in growing squares, or null. Fields and open land come first, as far as a quarter
 * reaches (`near` cells). Where a town has none, it is built between the houses; beyond that, open land however far.
 */
export function spotNear(ground: Ground, east: number, north: number, wide: number, deep: number, taken: (east: number, north: number) => boolean, near: number): [number, number] | null {
  const look = (from: number, to: number, between: boolean): [number, number] | null => {
    for (let far = from; far <= to; far++) for (let dy = -far; dy <= far; dy++) for (let dx = -far; dx <= far; dx += Math.max(1, Math.abs(dy) === far ? 1 : 2 * far)) {
      const x = east + dx, y = north + dy;
      if (x < 0 || y < 0 || x >= ground.wide || y >= ground.deep || (!between && ground.land[y * ground.wide + x] === BUILT)) continue;
      if (cannotStand(ground, x, y, wide, deep, taken) === null) return [x, y];
    }
    return null;
  };
  return look(0, near, false) ?? look(0, near, true) ?? look(near + 1, Math.max(ground.wide, ground.deep), false);
}
