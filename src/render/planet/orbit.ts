// The camera round the whole Earth, north always up. The Earth is a ball of
// radius one at the origin; its north is y, and 0 east lies on z. Pure.
import { ease, LENS, turnBetween } from '../camera';

const RAD = Math.PI / 180;
/** Distances from the middle of the Earth. */
export const NEAREST = 1.09;
export const FARTHEST = 7;

export interface Vec { x: number; y: number; z: number }
export interface Place { lat: number; lon: number }

export function pointOf(lat: number, lon: number, out: Vec): Vec {
  const c = Math.cos(lat * RAD);
  out.x = c * Math.sin(lon * RAD);
  out.y = Math.sin(lat * RAD);
  out.z = c * Math.cos(lon * RAD);
  return out;
}
export function placeOf(p: Vec, out: Place): Place {
  out.lat = Math.asin(Math.min(1, Math.max(-1, p.y))) / RAD;
  out.lon = Math.atan2(p.x, p.z) / RAD;
  return out;
}
const turned = (lon: number): number => turnBetween(0, lon);

export class Orbit {
  lat = 22;
  lon = 78;
  distance = 4.6;
  /** Where it is going. */
  private toLat = 22;
  private toLon = 78;
  private toDistance = 4.6;
  readonly eye: Vec = { x: 0, y: 0, z: 0 };
  readonly right: Vec = { x: 0, y: 0, z: 0 };
  readonly up: Vec = { x: 0, y: 0, z: 0 };
  width = 1;
  height = 1;

  constructor() { this.settle(); }
  look(lat: number, lon: number, distance: number, now = false): void {
    this.toLat = Math.min(86, Math.max(-86, lat));
    this.toLon = this.lon + turnBetween(this.lon, lon);
    this.toDistance = Math.min(FARTHEST, Math.max(NEAREST, distance));
    if (now) { this.lat = this.toLat; this.lon = turned(this.toLon); this.toLon = this.lon; this.distance = this.toDistance; this.settle(); }
  }
  /** Degrees under one pixel at the middle of the picture. */
  get degreesPerPixel(): number { return ((this.distance - 1) * 2 * Math.tan((LENS / 2) * RAD)) / this.height / RAD; }
  /** Turns the Earth under the hand by pixels. */
  drag(dx: number, dy: number): void {
    const k = this.degreesPerPixel;
    this.look(this.toLat + dy * k, this.toLon - (dx * k) / Math.max(0.2, Math.cos(this.lat * RAD)), this.toDistance);
  }
  /** Nearer or farther by a share of the height over the ground. */
  zoom(by: number): void { this.look(this.toLat, this.toLon, 1 + (this.toDistance - 1) * by); }
  /** Goes on its way for a moment; false when it has arrived. */
  step(dt: number): boolean {
    const away = Math.abs(this.toLat - this.lat) + Math.abs(this.toLon - this.lon);
    const far = Math.abs(this.toDistance - this.distance);
    if (away < 1e-4 && far < 1e-5) return false;
    this.lat = ease(this.lat, this.toLat, dt, 11);
    this.lon = ease(this.lon, this.toLon, dt, 11);
    this.distance = ease(this.distance, this.toDistance, dt, 9);
    if (this.lon > 180) { this.lon -= 360; this.toLon -= 360; } else if (this.lon < -180) { this.lon += 360; this.toLon += 360; }
    this.settle();
    return true;
  }
  private settle(): void {
    pointOf(this.lat, this.lon, this.eye);
    const [sa, ca, so, co] = [Math.sin(this.lat * RAD), Math.cos(this.lat * RAD), Math.sin(this.lon * RAD), Math.cos(this.lon * RAD)];
    this.right.x = co; this.right.y = 0; this.right.z = -so;
    this.up.x = -sa * so; this.up.y = ca; this.up.z = -sa * co;
    this.eye.x *= this.distance; this.eye.y *= this.distance; this.eye.z *= this.distance;
  }
  /** The place on the Earth under a point of the picture; false when that is the sky. */
  under(px: number, py: number, out: Place): boolean {
    const t = Math.tan((LENS / 2) * RAD);
    const a = ((px / this.width) * 2 - 1) * t * (this.width / this.height);
    const b = (1 - (py / this.height) * 2) * t;
    const { eye, right, up, distance } = this;
    let dx = -eye.x / distance + right.x * a + up.x * b;
    let dy = -eye.y / distance + right.y * a + up.y * b;
    let dz = -eye.z / distance + right.z * a + up.z * b;
    const l = Math.hypot(dx, dy, dz);
    dx /= l; dy /= l; dz /= l;
    const half = eye.x * dx + eye.y * dy + eye.z * dz;
    const left = half * half - (distance * distance - 1);
    if (left < 0) return false;
    const s = -half - Math.sqrt(left);
    hit.x = eye.x + dx * s; hit.y = eye.y + dy * s; hit.z = eye.z + dz * s;
    placeOf(hit, out);
    return true;
  }
  /** Where a point of the ball is in the picture, in pixels; z is how much it faces the eye, below 0 when it is hidden. */
  project(p: Vec, out: Vec): Vec {
    const { eye, right, up, distance } = this;
    const [dx, dy, dz] = [p.x - eye.x, p.y - eye.y, p.z - eye.z];
    const deep = -(dx * eye.x + dy * eye.y + dz * eye.z) / distance;
    const k = this.height / 2 / Math.tan((LENS / 2) * RAD) / deep;
    out.x = this.width / 2 + (dx * right.x + dy * right.y + dz * right.z) * k;
    out.y = this.height / 2 - (dx * up.x + dy * up.y + dz * up.z) * k;
    out.z = (p.x * eye.x + p.y * eye.y + p.z * eye.z - 1) / (distance - 1);
    return out;
  }
}
const hit: Vec = { x: 0, y: 0, z: 0 };
