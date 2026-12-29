// The Earth as the plan sees it: its regions, what they touch, and which of
// them lies under a point. Pure: no GPU and no page. The files beside this one
// are baked by assets/map/world.py; the seats are in seats.ts.
import baked from './regions.json';
import { SEATS, type Seat } from './seats';
import packed from './shapes.json';

export type Terrain = 'plain' | 'hill' | 'mountain' | 'plateau' | 'high plateau' | 'desert' | 'cold' | 'ice';
/** Where a number of people comes from: a country's own total; a share of it by first-level units; or partly our guess. */
export type PeopleFrom = 'country' | 'share' | 'guess';

export interface Region {
  id: string;
  name: string;
  /** Longitude and latitude of the middle of its widest place. */
  centre: readonly [lon: number, lat: number];
  /** Degrees from the centre to its nearest edge. */
  room: number;
  /** Ids of the regions it meets on land. */
  near: readonly string[];
  /** Whether it touches the sea. A lake, and the Caspian is one, does not count. */
  sea: boolean;
  basin: string;
  terrain: Terrain;
  /** Millions. */
  people: number;
  peopleFrom: PeopleFrom;
  peopleYear: number;
  km2: number;
}

export const REGIONS = baked as unknown as readonly Region[];
/** No region: water, or Antarctica. */
export const NONE = -1;

const places = new Map(REGIONS.map((r, i) => [r.id, i]));
export const indexOf = (id: string): number => places.get(id) ?? NONE;

/** The seat of each region, by its place in SEATS; NONE where the table names no seat. */
export function seatsOf(regions: readonly Region[], seats: readonly Seat[]): Int16Array {
  const out = new Int16Array(regions.length).fill(NONE);
  const at = new Map(regions.map((r, i) => [r.id, i]));
  seats.forEach((s, k) => { for (const id of s.regions) { const i = at.get(id); if (i !== undefined) out[i] = k; } });
  return out;
}
export const SEAT_OF = seatsOf(REGIONS, SEATS);

function bytes(text: string): ArrayBuffer {
  const raw = atob(text);
  const out = new Uint8Array(raw.length);
  for (let i = 0; i < raw.length; i += 1) out[i] = raw.charCodeAt(i);
  return out.buffer;
}
const shorts = (text: string): Uint16Array => new Uint16Array(bytes(text));
const longs = (text: string): Uint32Array => new Uint32Array(bytes(text));

/** Corners are packed as counted from the first of their cell; here they are counted from the first of all. */
function cornersOf(small: Uint16Array, cells: Uint32Array, firsts: Uint32Array): Uint32Array {
  const out = new Uint32Array(small.length);
  for (let k = 0; k + 1 < cells.length; k += 1) for (let i = (cells[k] as number) * 3; i < (cells[k + 1] as number) * 3; i += 1) out[i] = (small[i] as number) + (firsts[k] as number);
  return out;
}

/** What lies on the other side of an arc when it is no region. */
export const SEA = 65535;
export const LAKE = 65534;
/** The owner of land that has no region: Antarctica. */
export const NOBODY = 65535;

/** Outlines and faces. Points are pairs of steps: a 65535th of the way round from 180 west, and from the south pole to the north. */
export const SHAPES = {
  cell: packed.cell,
  vertices: shorts(packed.vertices),
  owners: shorts(packed.owners),
  triangles: cornersOf(shorts(packed.triangles), longs(packed.cells), longs(packed.cellCorners)),
  /** The first triangle of each cell, row by row from the south. */
  cells: longs(packed.cells),
  /** The region left of each arc, and what is right of it. */
  arcSides: shorts(packed.arcSides),
  arcStarts: longs(packed.arcStarts),
  arcPoints: shorts(packed.arcPoints),
  riverStarts: longs(packed.riverStarts),
  riverPoints: shorts(packed.riverPoints),
} as const;

export const stepsOfLon = (lon: number): number => ((((lon + 180) % 360) + 360) % 360) / 360 * 65535;
export const stepsOfLat = (lat: number): number => (lat + 90) / 180 * 65535;
const COLUMNS = 360 / SHAPES.cell;
const ROWS = 180 / SHAPES.cell;
/** Steps a point may lie outside a triangle and still be in it: corners are rounded to whole steps, which leaves cracks of half a step. */
const SLACK = 0.75;

/** The region at a place in degrees, or NONE. Nothing is made anew, so it may be asked in every frame. */
export function regionAt(lat: number, lon: number): number {
  const x = stepsOfLon(lon);
  const y = stepsOfLat(lat);
  const cell = Math.min(ROWS - 1, Math.max(0, Math.floor((lat + 90) / SHAPES.cell))) * COLUMNS + Math.min(COLUMNS - 1, Math.floor(x / 65535 * COLUMNS));
  const { triangles: t, vertices: v, cells, owners } = SHAPES;
  const end = (cells[cell + 1] as number) * 3;
  for (let i = (cells[cell] as number) * 3; i < end; i += 3) {
    const a = t[i] as number, b = t[i + 1] as number, c = t[i + 2] as number;
    const ax = v[a * 2] as number, ay = v[a * 2 + 1] as number, bx = v[b * 2] as number, by = v[b * 2 + 1] as number, cx = v[c * 2] as number, cy = v[c * 2 + 1] as number;
    if ((bx - ax) * (y - ay) - (by - ay) * (x - ax) < -SLACK * (Math.abs(bx - ax) + Math.abs(by - ay))) continue;
    if ((cx - bx) * (y - by) - (cy - by) * (x - bx) < -SLACK * (Math.abs(cx - bx) + Math.abs(cy - by))) continue;
    if ((ax - cx) * (y - cy) - (ay - cy) * (x - cx) < -SLACK * (Math.abs(ax - cx) + Math.abs(ay - cy))) continue;
    const own = owners[a] as number;
    return own === NOBODY ? NONE : own;
  }
  return NONE;
}

const RAD = Math.PI / 180;
/** The region at a place, or the nearest one within `reach` degrees: small isles are left out of the outlines, and a finger is not a needle. */
export function regionNear(lat: number, lon: number, reach: number): number {
  const own = regionAt(lat, lon);
  if (own !== NONE) return own;
  const lean = Math.max(0.1, Math.cos(lat * RAD));
  for (let ring = 1; ring <= 4; ring += 1) {
    for (let k = 0; k < 16; k += 1) {
      const a = (k / 16) * Math.PI * 2;
      const r = (reach * ring) / 4;
      const got = regionAt(Math.max(-90, Math.min(90, lat + Math.sin(a) * r)), lon + (Math.cos(a) * r) / lean);
      if (got !== NONE) return got;
    }
  }
  return NONE;
}
