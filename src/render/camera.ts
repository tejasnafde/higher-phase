// The camera's one zoom. Everything hangs on a single number, how near it is:
// from it come the distance, the slant and the scale. Pure, so that the path
// can be tested without a GPU.
import type { CameraScale } from '../shared/view';
import type { Flat } from './place';

/** Metres from the point looked at, at the two ends of the zoom: a lane, and the whole globe. */
export const NEAREST = 38;
export const FURTHEST = 560000;
/** The furthest where a scenario has no place on the Earth. */
export const FLAT = 44000;
/** Below this it is a district; above the second, the globe. */
const DISTRICT = 5200;
const REGION = 72000;

/** Upright angle of view, in degrees. Long, as for a picture of a place and not a dash through it. */
export const LENS = 27;

/** Where the camera is. */
export interface Pose {
  /** The point on the land it looks at. */
  at: Flat;
  /** Metres from there. */
  distance: number;
  /** Degrees clockwise from north that it looks towards. */
  heading: number;
  /** Degrees below the horizon. */
  slant: number;
}

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

/** Distance at a nearness: each step of the wheel changes it by the same share. */
export const distanceAt = (nearness: number): number => FURTHEST * (NEAREST / FURTHEST) ** clamp(nearness, 0, 1);
/** The other way round. */
export const nearnessAt = (distance: number): number => clamp(Math.log(distance / FURTHEST) / Math.log(NEAREST / FURTHEST), 0, 1);

/** Distance and slant. In the lanes one looks along the ground; the higher, the steeper, until the line is a plan. */
const SLANTS: readonly (readonly [number, number])[] = [[38, 8], [120, 11], [420, 15], [1500, 19], [3000, 32], [8000, 58], [22000, 78], [60000, 88]];

/** How steeply it looks down from a distance. */
export function slantAt(distance: number): number {
  const first = SLANTS[0] as readonly [number, number];
  if (distance <= first[0]) return first[1];
  for (let i = 1; i < SLANTS.length; i += 1) {
    const [d0, s0] = SLANTS[i - 1] as readonly [number, number];
    const [d1, s1] = SLANTS[i] as readonly [number, number];
    if (distance <= d1) {
      const t = Math.log(distance / d0) / Math.log(d1 / d0);
      return s0 + (s1 - s0) * t * t * (3 - 2 * t);
    }
  }
  return 88;
}

/** The scale a distance belongs to. */
export const scaleAt = (distance: number): CameraScale => (distance < DISTRICT ? 'district' : distance < REGION ? 'region' : 'globe');
/** Where the camera settles when it is asked for a scale. */
export const RESTS: Readonly<Record<CameraScale, number>> = { district: 1500, region: 26000, globe: FURTHEST };

/** Eases towards a value so that the same share is covered in the same time, whatever the frame rate. A clock that runs back moves nothing. */
export const ease = (from: number, to: number, dt: number, rate: number): number => to + (from - to) * Math.exp(-rate * Math.max(0, dt));
/** The short way round from one heading to another. */
export const turnBetween = (from: number, to: number): number => ((((to - from) % 360) + 540) % 360) - 180;

/** Moves a point on the land by a push to the right and up the screen, for a camera with this heading. */
export function pushed(at: Flat, heading: number, right: number, up: number): Flat {
  const a = (heading * Math.PI) / 180;
  return { x: at.x + right * Math.cos(a) + up * Math.sin(a), z: at.z + right * Math.sin(a) - up * Math.cos(a) };
}

/** Where the eye stands, in metres of the scene. */
export function eyeOf(pose: Pose): { x: number; y: number; z: number } {
  const a = (pose.heading * Math.PI) / 180;
  const s = (pose.slant * Math.PI) / 180;
  const flat = pose.distance * Math.cos(s);
  return { x: pose.at.x - flat * Math.sin(a), y: pose.distance * Math.sin(s), z: pose.at.z + flat * Math.cos(a) };
}
