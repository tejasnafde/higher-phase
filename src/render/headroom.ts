// How high things stand, so that the camera never flies through a house. The
// land is a grid of squares, each with the height of the highest thing on it.
// Over that lies a tent: near a tall thing the eye has to be higher, and the
// closer it comes the more, so that it climbs over and does not jump. Pure.
import { eyeOf, type Pose } from './camera';

/** Metres of a square, and squares along the side of a tile. */
const CELL = 4;
const SIDE = 64;
/** Lower things the eye passes over in any case: it is never lower than this. */
export const LOW = 4;
/** Metres the eye keeps over a thing, and how steeply the tent falls away beside it. */
const OVER = 2.2;
const FALL = 2.6;
/** The highest that is kept, in metres; masts and cables above it are too thin to matter. */
const MOST = 60;
/** The steepest the camera is put to get over something. */
const STEEPEST = 78;

export class Headroom {
  private readonly tiles = new Map<number, Uint8Array>();
  private put(i: number, j: number, top: number): void {
    const key = Math.floor(i / SIDE) * 65536 + Math.floor(j / SIDE);
    let tile = this.tiles.get(key);
    if (!tile) this.tiles.set(key, (tile = new Uint8Array(SIDE * SIDE)));
    const k = (i - Math.floor(i / SIDE) * SIDE) * SIDE + (j - Math.floor(j / SIDE) * SIDE);
    if (top > (tile[k] as number)) tile[k] = top;
  }
  /** A box on the land: its middle, half its width and depth, turned clockwise by radians, and how high it reaches. */
  box(x: number, z: number, w: number, d: number, turn: number, top: number): void {
    if (top < LOW) return;
    const high = Math.ceil(Math.min(top, MOST));
    const c = Math.cos(turn);
    const s = Math.sin(turn);
    const ex = Math.abs(c) * w + Math.abs(s) * d;
    const ez = Math.abs(s) * w + Math.abs(c) * d;
    // A square counts when its middle is in the box; a box smaller than a square counts where it stands.
    this.put(Math.floor(x / CELL), Math.floor(z / CELL), high);
    for (let i = Math.floor((x - ex) / CELL); i <= Math.floor((x + ex) / CELL); i += 1) {
      for (let j = Math.floor((z - ez) / CELL); j <= Math.floor((z + ez) / CELL); j += 1) {
        const px = (i + 0.5) * CELL - x;
        const pz = (j + 0.5) * CELL - z;
        if (Math.abs(px * c + pz * s) <= w + CELL / 2 && Math.abs(pz * c - px * s) <= d + CELL / 2) this.put(i, j, high);
      }
    }
  }
  /** The triangles of a body, by the squares round them. */
  body(position: ArrayLike<number>, index: ArrayLike<number>, land?: (x: number, z: number) => number): void {
    for (let t = 0; t + 2 < index.length; t += 3) {
      let [x0, x1, z0, z1, top] = [Infinity, -Infinity, Infinity, -Infinity, 0];
      for (let k = 0; k < 3; k += 1) {
        const v = (index[t + k] as number) * 3;
        const x = position[v] as number;
        const z = position[v + 2] as number;
        x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z);
        top = Math.max(top, position[v + 1] as number);
      }
      if (land && top >= LOW) top -= land((x0 + x1) / 2, (z0 + z1) / 2);
      // A long slanting thing would fill the whole square round it.
      if (top < LOW || (x1 - x0 > 60 && z1 - z0 > 60)) continue;
      for (let i = Math.floor(x0 / CELL); i <= Math.floor(x1 / CELL); i += 1) for (let j = Math.floor(z0 / CELL); j <= Math.floor(z1 / CELL); j += 1) this.put(i, j, Math.ceil(Math.min(top, MOST)));
    }
  }
  /** How high the eye has to be at a point; 0 where nothing is near. */
  need(x: number, z: number): number {
    const reach = Math.ceil(MOST / FALL / CELL);
    const ci = Math.floor(x / CELL);
    const cj = Math.floor(z / CELL);
    let most = 0;
    for (let i = ci - reach; i <= ci + reach; i += 1) {
      for (let j = cj - reach; j <= cj + reach; j += 1) {
        const tile = this.tiles.get(Math.floor(i / SIDE) * 65536 + Math.floor(j / SIDE));
        const top = tile ? (tile[(i - Math.floor(i / SIDE) * SIDE) * SIDE + (j - Math.floor(j / SIDE) * SIDE)] as number) : 0;
        if (top === 0 || top + OVER <= most) continue;
        const dx = Math.max(0, Math.abs((i + 0.5) * CELL - x) - CELL / 2);
        const dz = Math.max(0, Math.abs((j + 0.5) * CELL - z) - CELL / 2);
        most = Math.max(most, top + OVER - Math.sqrt(dx * dx + dz * dz) * FALL);
      }
    }
    return most;
  }
}

/** The land where it is not flat: its height at a point, and the height of the point that is looked at. */
export interface Hills { at(x: number, z: number): number; lift: number }
/** The slant from which the eye is clear of what stands there: the one asked for, or as much steeper as it takes. */
export function clearSlant(pose: Pose, need: (x: number, z: number) => number, hills?: Hills): number {
  const at = { ...pose };
  if (hills) {
    // Over hills the eye has to be clear of the land as well, and the land between it and what it looks at out of the way.
    for (; at.slant < STEEPEST; at.slant += 1) {
      const eye = eyeOf(at);
      const y = eye.y + hills.lift;
      if (y < need(eye.x, eye.z)) continue;
      if ([0.2, 0.4, 0.6, 0.8].every((t) => hills.at(eye.x + (pose.at.x - eye.x) * t, eye.z + (pose.at.z - eye.z) * t) + 2 * (1 - t) < y + (hills.lift - y) * t + pose.distance * 0.004)) return at.slant;
    }
    return Math.max(pose.slant, STEEPEST);
  }
  for (; at.slant < STEEPEST; at.slant += 1) {
    const eye = eyeOf(at);
    if (eye.y > MOST + OVER || eye.y >= need(eye.x, eye.z)) return at.slant;
  }
  return Math.max(pose.slant, STEEPEST);
}
