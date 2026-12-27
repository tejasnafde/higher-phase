// The way up from the folded line to the Earth. At the scale of the region the
// four districts lie closer together than they are; as the camera climbs they
// move apart to their true places, and then the sheet they lie on bends into
// the globe. One rule moves every point, on the GPU and here, so that a mark is
// drawn where a click finds it. Pure.
import type { GlobePoint, RegionDef } from '../shared/scenario';
import { flatOf, type Flat } from './place';

/** Regions there is room for. */
export const ANCHORS = 8;
/** Half the distance at which two anchors share a point, squared, in metres of the scene. */
const SOFT = 900 * 900;

export interface Fold {
  /** Metres of the scene from the middle of the Earth to its face. */
  radius: number;
  /** Where the scene's origin touches the globe, in radians. */
  lat: number;
  lon: number;
  /** For each region its folded place, and the way from there to its true one. */
  anchors: { x: number; z: number; dx: number; dz: number }[];
  /** How far the line is opened out and the sheet bent, 0 to 1, and how far it is night. They follow the camera. */
  open: number;
  bend: number;
  night: number;
}
const RAD = Math.PI / 180;
const place = (p: GlobePoint): { lat: number; lon: number } => ({ lat: (p.latE4 / 1e4) * RAD, lon: (p.lonE4 / 1e4) * RAD });

/** A place on the Earth on the flat sheet that touches it at (lat0, lon0): true in distance and direction from there. East is x and south is z, in radians. */
export function sheetOf(lat: number, lon: number, lat0: number, lon0: number): Flat {
  const c = Math.acos(Math.min(1, Math.max(-1, Math.sin(lat0) * Math.sin(lat) + Math.cos(lat0) * Math.cos(lat) * Math.cos(lon - lon0))));
  const k = c < 1e-9 ? 1 : c / Math.sin(c);
  return { x: k * Math.cos(lat) * Math.sin(lon - lon0), z: -k * (Math.cos(lat0) * Math.sin(lat) - Math.sin(lat0) * Math.cos(lat) * Math.cos(lon - lon0)) };
}

/** The fold of a scenario, or null when its regions have no place on the Earth. */
export function foldOf(regions: readonly RegionDef[]): Fold | null {
  const own = regions.slice(0, ANCHORS).flatMap((r) => (r.globe ? [{ at: flatOf(r.at), ...place(r.globe) }] : []));
  if (own.length < 2 || own.length < Math.min(ANCHORS, regions.length)) return null;
  // The region nearest to the origin of the folded map stays where it is; the others move away from it.
  const base = own.reduce((a, b) => (Math.hypot(b.at.x, b.at.z) < Math.hypot(a.at.x, a.at.z) ? b : a));
  const away = own.map((r) => ({ ...r, true: sheetOf(r.lat, r.lon, base.lat, base.lon) }));
  const folded = away.reduce((s, r) => s + Math.hypot(r.at.x - base.at.x, r.at.z - base.at.z), 0);
  const real = away.reduce((s, r) => s + Math.hypot(r.true.x, r.true.z), 0);
  // So large that the line is as long on the globe as it was on the folded map.
  const radius = folded / Math.max(1e-6, real);
  return {
    radius, lat: base.lat, lon: base.lon, open: 0, bend: 0, night: 0,
    anchors: away.map((r) => ({ x: r.at.x, z: r.at.z, dx: base.at.x + r.true.x * radius - r.at.x, dz: base.at.z + r.true.z * radius - r.at.z })),
  };
}

/** Where a point of the folded map is now. */
export function unfold(fold: Fold, x: number, y: number, z: number, out: { x: number; y: number; z: number }): void {
  let [dx, dz, all] = [0, 0, 0];
  for (const a of fold.anchors) {
    const w = 1 / ((x - a.x) ** 2 + (z - a.z) ** 2 + SOFT) ** 2;
    dx += a.dx * w;
    dz += a.dz * w;
    all += w;
  }
  const px = x + (all > 0 ? (dx / all) * fold.open : 0);
  const pz = z + (all > 0 ? (dz / all) * fold.open : 0);
  const r = Math.hypot(px, pz);
  const c = r / fold.radius;
  const s = r > 1e-3 ? (Math.sin(c) * (fold.radius + y)) / r : 1;
  out.x = px + (px * s - px) * fold.bend;
  out.y = y + (Math.cos(c) * (fold.radius + y) - fold.radius - y) * fold.bend;
  out.z = pz + (pz * s - pz) * fold.bend;
}

const step = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (Math.log(v) - Math.log(a)) / (Math.log(b) - Math.log(a)))); return t * t * (3 - 2 * t); };
/** Sets the fold for a camera at a distance. First it grows dark, then the line opens out, then the sheet bends. */
export function followFold(fold: Fold, distance: number): void {
  fold.night = step(38000, 74000, distance);
  fold.open = step(46000, 130000, distance);
  fold.bend = step(74000, 210000, distance);
}

/** The same rule for the GPU: a point in, the place where it is drawn out. */
export const FOLD_GLSL = /* glsl */ `
uniform vec4 uAnchors[${ANCHORS}];
uniform vec4 uFold; // Radius, open, bent, night.
vec3 bent(vec3 at) {
  float r = length(at.xz);
  float c = r / uFold.x;
  float s = r > 0.001 ? sin(c) * (uFold.x + at.y) / r : 1.0;
  return mix(at, vec3(at.x * s, cos(c) * (uFold.x + at.y) - uFold.x, at.z * s), uFold.z);
}
vec3 unfold(vec3 at) {
  if (uFold.y <= 0.0 && uFold.z <= 0.0) return at;
  vec2 d = vec2(0.0);
  float all = 0.0;
  for (int i = 0; i < ${ANCHORS}; i++) {
    vec2 q = (at.xz - uAnchors[i].xy) * 0.001;
    float w = dot(q, q) + ${(SOFT / 1e6).toFixed(4)};
    w = step(-1e8, -abs(uAnchors[i].x)) / (w * w);
    d += uAnchors[i].zw * w;
    all += w;
  }
  at.xz += d / max(all, 1e-12) * uFold.y;
  return uFold.z > 0.0 ? bent(at) : at;
}`;
