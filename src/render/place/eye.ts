// The eye over the four places: one zoom from a street to half a continent, without a step in it. The nearer, the flatter
// one looks. What is under the hand stays under the hand. Pure.
import { ease, eyeOf, LENS, turnBetween } from '../camera';
import type { Flat } from './frame';

export const NEAREST = 220;
export const FURTHEST = 3_400_000;
/** How steeply one looks down, in degrees, from so many metres. */
const SLANTS: readonly (readonly [number, number])[] = [[220, 27], [900, 33], [3000, 41], [12_000, 50], [60_000, 62], [300_000, 78], [1_200_000, 88]];

export function slantAt(distance: number): number {
  if (distance <= SLANTS[0]![0]) return SLANTS[0]![1];
  for (let i = 1; i < SLANTS.length; i += 1) {
    const [d0, s0] = SLANTS[i - 1]!, [d1, s1] = SLANTS[i]!;
    if (distance <= d1) return s0 + ((s1 - s0) * Math.log(distance / d0)) / Math.log(d1 / d0);
  }
  return SLANTS.at(-1)![1];
}
const clamp = (v: number, a: number, b: number): number => Math.min(b, Math.max(a, v));
const RAD = Math.PI / 180;
/** Half the height of the picture for a metre of depth. */
const HALF = Math.tan((LENS / 2) * RAD);

export interface Ray { x: number; y: number; z: number; dx: number; dy: number; dz: number }

export class Eye {
  /** What it looks at, on the country sheet, and from how far; then where each is going. */
  at: Flat = { x: 0, z: 0 };
  distance = 30_000;
  heading = 0;
  /** Added to the slant that goes with the distance. */
  lean = 0;
  readonly to = { x: 0, z: 0, distance: 30_000, heading: 0, lean: 0 };
  width = 1920;
  height = 1080;
  /** How fast it follows; higher is quicker. */
  pace = 9;

  get slant(): number { return clamp(slantAt(this.distance) + this.lean, 12, 89); }
  /** The eye over the point it looks at, in metres. */
  get over(): { x: number; y: number; z: number } { return eyeOf({ at: { x: 0, z: 0 }, distance: this.distance, heading: this.heading, slant: this.slant }); }

  look(at: Flat, distance: number, heading = this.to.heading, lean = 0, now = false): void {
    Object.assign(this.to, { x: at.x, z: at.z, distance: clamp(distance, NEAREST, FURTHEST), heading, lean });
    if (now) this.settle();
  }
  settle(): void { this.at = { x: this.to.x, z: this.to.z }; this.distance = this.to.distance; this.heading = this.to.heading; this.lean = this.to.lean; }

  /** The line of sight through a point of the picture, from the eye, in metres round what it looks at. */
  rayAt(px: number, py: number, distance = this.distance, heading = this.heading): Ray {
    const slant = clamp(slantAt(distance) + this.lean, 12, 89), e = eyeOf({ at: { x: 0, z: 0 }, distance, heading, slant }), a = heading * RAD, s = slant * RAD;
    const u = ((px / this.width) * 2 - 1) * HALF * (this.width / this.height), v = (1 - (py / this.height) * 2) * HALF;
    const f = [Math.sin(a) * Math.cos(s), -Math.sin(s), -Math.cos(a) * Math.cos(s)] as const, r = [Math.cos(a), 0, Math.sin(a)] as const, up = [Math.sin(a) * Math.sin(s), Math.cos(s), -Math.cos(a) * Math.sin(s)] as const;
    return { ...e, dx: f[0] + r[0] * u + up[0] * v, dy: f[1] + up[1] * v, dz: f[2] + r[2] * u + up[2] * v };
  }
  /** Where that line meets the flat land, round what it looks at; null above the horizon. */
  private footOf(px: number, py: number, distance: number, heading: number): Flat | null {
    const r = this.rayAt(px, py, distance, heading);
    if (r.dy > -0.02) return null;
    const t = -r.y / r.dy;
    return { x: r.x + r.dx * t, z: r.z + r.dz * t };
  }
  /** Comes nearer by a share, towards a point of the picture. */
  zoom(by: number, px = this.width / 2, py = this.height / 2): void {
    const { to } = this, next = clamp(to.distance * by, NEAREST, FURTHEST), a = this.footOf(px, py, to.distance, to.heading), b = this.footOf(px, py, next, to.heading);
    if (a && b) { to.x += a.x - b.x; to.z += a.z - b.z; }
    to.distance = next;
  }
  /** Moves by pixels of the picture, as if the land were held. */
  drag(dx: number, dy: number): void {
    const a = this.footOf(this.width / 2, this.height * 0.6, this.distance, this.heading), b = this.footOf(this.width / 2 + dx, this.height * 0.6 + dy, this.distance, this.heading);
    if (!a || !b) return;
    this.to.x += a.x - b.x; this.to.z += a.z - b.z;
    this.at.x += a.x - b.x; this.at.z += a.z - b.z;
  }
  /** Moves by shares of the picture, to the right and up. */
  push(right: number, up: number): void {
    const a = this.to.heading * RAD, step = this.to.distance * HALF * 2;
    this.to.x += (right * Math.cos(a) + up * Math.sin(a)) * step;
    this.to.z += (right * Math.sin(a) - up * Math.cos(a)) * step;
  }
  turn(degrees: number): void { this.to.heading += degrees; }
  /** One step on its way. Says whether it moved. */
  step(dt: number): boolean {
    const { to, at, pace } = this, far = Math.abs(Math.log(to.distance / this.distance)) + Math.hypot(to.x - at.x, to.z - at.z) / this.distance + Math.abs(turnBetween(this.heading, to.heading)) / 90 + Math.abs(to.lean - this.lean) / 90;
    if (far < 1e-5) { if (far > 0) this.settle(); return false; }
    // Distance and place go together, so that what is under the hand does not slip while one comes nearer.
    const was = this.distance;
    this.distance = Math.exp(ease(Math.log(was), Math.log(to.distance), dt, pace));
    const k = Math.abs(to.distance - was) > was * 1e-4 ? (this.distance - was) / (to.distance - was) : 1 - Math.exp(-pace * dt);
    at.x += (to.x - at.x) * k; at.z += (to.z - at.z) * k;
    this.heading += turnBetween(this.heading, to.heading) * (1 - Math.exp(-pace * dt));
    this.lean = ease(this.lean, to.lean, dt, pace);
    return true;
  }
}
