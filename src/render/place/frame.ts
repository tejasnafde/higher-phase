// Where the four places lie on one flat map. Each has metres of its own, from the north-west corner of its data, x to the
// east and z to the south; the country between them is one sheet with its corner in the middle of them. Pure.
import { CELL_METRES, PARTS, PER_DEGREE, type RealGround } from '../../ground/real';

export interface Flat { x: number; z: number }
export interface Degrees { lat: number; lon: number }

/** The middle of the country sheet. Places keep their true way and distance from each other to half in a hundred. */
export const MIDDLE: Degrees = { lat: 24.6, lon: 75.4 };
export const METRES_A_DEGREE = 111_200;
const RAD = Math.PI / 180;

/** True along every parallel and down the middle. The ground shader has the same two lines. */
export function flatOf(at: Degrees): Flat {
  return { x: (at.lon - MIDDLE.lon) * METRES_A_DEGREE * Math.cos(at.lat * RAD), z: (MIDDLE.lat - at.lat) * METRES_A_DEGREE };
}
export function degreesOf(at: Flat): Degrees {
  const lat = MIDDLE.lat - at.z / METRES_A_DEGREE;
  return { lat, lon: MIDDLE.lon + at.x / (METRES_A_DEGREE * Math.cos(lat * RAD)) };
}

/** A place on the country sheet: its north-west corner, and its sides in metres. */
export interface Site { origin: Flat; wide: number; deep: number }
export function siteOf(g: RealGround): Site {
  const wide = g.cols * CELL_METRES, deep = g.rows * CELL_METRES;
  const middle = flatOf({ lat: (g.north - (g.rows / 2) * g.stepSouth) / PER_DEGREE, lon: (g.west + (g.cols / 2) * g.stepEast) / PER_DEGREE });
  return { origin: { x: middle.x - wide / 2, z: middle.z - deep / 2 }, wide, deep };
}
/** A point of the Earth in the metres of a place. */
export const withinPlace = (g: RealGround, lon: number, lat: number): Flat => ({ x: ((lon * PER_DEGREE - g.west) / g.stepEast) * CELL_METRES, z: ((g.north - lat * PER_DEGREE) / g.stepSouth) * CELL_METRES });

/** Sixteenths of a cell, as quarters and outlines are written, in metres. */
export const metresOf = (sixteenths: number): number => (sixteenths * CELL_METRES) / PARTS;

/** The engine counts cells from the south-west corner; the data and the map from the north-west. */
export const cornerOf = (rows: number, east: number, north: number, deep: number): Flat => ({ x: east * CELL_METRES, z: (rows - north - deep) * CELL_METRES });
/** The south-west cell of a building of that size with its middle as near to a point as cells allow. */
export const cellUnder = (rows: number, at: Flat, wide: number, deep: number): readonly [east: number, north: number] =>
  [Math.round(at.x / CELL_METRES - wide / 2), rows - deep - Math.round(at.z / CELL_METRES - deep / 2)];
/** The middle of a quarter's cell. */
export const middleOf = (rows: number, east: number, north: number): Flat => ({ x: (east + 0.5) * CELL_METRES, z: (rows - north - 0.5) * CELL_METRES });
