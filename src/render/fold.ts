// The way up from the folded line to the Earth. At the scale of the region the
// four districts lie closer together than they are; as the camera climbs the
// land is drawn out to its true shape, and then the sheet it lies on bends into
// the globe. One rule moves every point, on the GPU and here, so that a mark is
// drawn where a click finds it. The rule is a thin plate spline: it puts every
// district and station exactly where it belongs and bends the land between them
// as little as can be. Pure.
import type { GlobePoint, RegionDef } from '../shared/scenario';
import { flatOf, type Flat } from './place';

/** Marks there is room for: districts and stations. */
export const ANCHORS = 12;
/** Districts there is room for. */
export const HOMES = 8;

/** A place known both on the folded map and on the Earth, in degrees. */
export interface Mark { x: number; z: number; lat: number; lon: number }

export interface Fold {
  /** Metres of the scene from the middle of the Earth to its face. */
  radius: number;
  /** Where the scene's origin touches the globe, in radians. */
  lat: number;
  lon: number;
  /** The marks in kilometres of the folded map, and what each adds to the way of a point. */
  anchors: { x: number; z: number; wx: number; wz: number }[];
  /** The even part of the way: metres at the origin, for each kilometre east and for each south. */
  lean: { x: [number, number, number]; z: [number, number, number] };
  /** Where the districts truly lie on the flat sheet. */
  homes: Flat[];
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

const bow = (q: number): number => (q > 0 ? 0.5 * q * Math.log(q) : 0);

/** Solves a small set of equations; each row ends in its two answers. */
function solve(m: number[][]): number[][] {
  const n = m.length;
  for (let i = 0; i < n; i += 1) {
    let best = i;
    for (let r = i + 1; r < n; r += 1) if (Math.abs((m[r] as number[])[i] as number) > Math.abs((m[best] as number[])[i] as number)) best = r;
    [m[i], m[best]] = [m[best] as number[], m[i] as number[]];
    const own = m[i] as number[];
    for (let r = 0; r < n; r += 1) {
      const row = m[r] as number[];
      const k = r === i ? 0 : (row[i] as number) / (own[i] as number);
      if (k !== 0) for (let c = i; c < n + 2; c += 1) row[c] = (row[c] as number) - k * (own[c] as number);
    }
  }
  return m.map((row, i) => [(row[n] as number) / (row[i] as number), (row[n + 1] as number) / (row[i] as number)]);
}

/** The fold of a scenario, or null when its regions have no place on the Earth. `stations` hold the land between the districts. */
export function foldOf(regions: readonly RegionDef[], stations: readonly Mark[] = []): Fold | null {
  const own = regions.slice(0, HOMES).flatMap((r) => (r.globe ? [{ at: flatOf(r.at), ...place(r.globe) }] : []));
  if (own.length < 3 || own.length < Math.min(HOMES, regions.length)) return null;
  // The region nearest to the origin of the folded map stays where it is; the others move away from it.
  const base = own.reduce((a, b) => (Math.hypot(b.at.x, b.at.z) < Math.hypot(a.at.x, a.at.z) ? b : a));
  const sheet = (p: { lat: number; lon: number }): Flat => sheetOf(p.lat, p.lon, base.lat, base.lon);
  const folded = own.reduce((s, r) => s + Math.hypot(r.at.x - base.at.x, r.at.z - base.at.z), 0);
  const real = own.reduce((s, r) => { const t = sheet(r); return s + Math.hypot(t.x, t.z); }, 0);
  // So large that the line is as long on the globe as it was on the folded map.
  const radius = folded / Math.max(1e-6, real);
  const home = (p: { lat: number; lon: number }): Flat => { const t = sheet(p); return { x: base.at.x + t.x * radius, z: base.at.z + t.z * radius }; };
  const marks = [...own.map((r) => ({ at: r.at, to: home(r) })), ...stations.map((m) => ({ at: { x: m.x, z: m.z }, to: home({ lat: m.lat * RAD, lon: m.lon * RAD }) }))].slice(0, ANCHORS)
    .map((m) => ({ x: m.at.x / 1000, z: m.at.z / 1000, dx: m.to.x - m.at.x, dz: m.to.z - m.at.z }));
  const rows = marks.map((a) => [...marks.map((b) => bow((a.x - b.x) ** 2 + (a.z - b.z) ** 2)), 1, a.x, a.z, a.dx, a.dz]);
  for (const k of [() => 1, (m: { x: number }) => m.x, (m: { z: number }) => m.z] as const) rows.push([...marks.map((m) => k(m)), 0, 0, 0, 0, 0]);
  const got = solve(rows) as [number, number][];
  const even = got.slice(marks.length) as [[number, number], [number, number], [number, number]];
  return {
    radius, lat: base.lat, lon: base.lon, open: 0, bend: 0, night: 0, homes: own.map(home),
    anchors: marks.map((m, i) => ({ x: m.x, z: m.z, wx: (got[i] as [number, number])[0], wz: (got[i] as [number, number])[1] })),
    lean: { x: [even[0][0], even[1][0], even[2][0]], z: [even[0][1], even[1][1], even[2][1]] },
  };
}

/** The way from a point of the folded map to its true place on the flat sheet. */
function wayOut(fold: Fold, x: number, z: number, out: Flat): void {
  const [px, pz] = [x / 1000, z / 1000];
  const { lean } = fold;
  let dx = lean.x[0] + lean.x[1] * px + lean.x[2] * pz;
  let dz = lean.z[0] + lean.z[1] * px + lean.z[2] * pz;
  for (const a of fold.anchors) {
    const w = bow((px - a.x) ** 2 + (pz - a.z) ** 2);
    dx += a.wx * w;
    dz += a.wz * w;
  }
  out.x = dx;
  out.z = dz;
}
const way: Flat = { x: 0, z: 0 };

/** The true place on the flat sheet of a point of the folded map. */
export function trueOf(fold: Fold, x: number, z: number, out: Flat): void { wayOut(fold, x, z, way); out.x = x + way.x; out.z = z + way.z; }

/** The other way: the point of the folded map that belongs to a true place, sought from a guess. False when there is none near. */
export function foldedOf(fold: Fold, x: number, z: number, out: Flat): boolean {
  const [o, e, s] = [{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }];
  for (let i = 0; i < 30; i += 1) {
    trueOf(fold, out.x, out.z, o);
    const [rx, rz] = [o.x - x, o.z - z];
    if (Math.hypot(rx, rz) < 1) return true;
    trueOf(fold, out.x + 1, out.z, e);
    trueOf(fold, out.x, out.z + 1, s);
    const [a, b, c, d] = [e.x - o.x, s.x - o.x, e.z - o.z, s.z - o.z];
    const all = a * d - b * c;
    if (Math.abs(all) < 1e-4) return false;
    const [mx, mz] = [(rx * d - rz * b) / all, (a * rz - c * rx) / all];
    // Not too far in one step, where the land is drawn out most.
    const k = Math.min(1, 1500 / Math.max(1e-6, Math.hypot(mx, mz)));
    out.x -= mx * k;
    out.z -= mz * k;
  }
  return false;
}

/** Where a place on the Earth, in degrees, lies on the folded map; null when it is too far from the line to lie anywhere. */
export function placedOn(fold: Fold, lat: number, lon: number): Flat | null {
  const t = sheetOf(lat * RAD, lon * RAD, fold.lat, fold.lon);
  const [x, z] = [t.x * fold.radius, t.z * fold.radius];
  let best: Flat | null = null;
  let least = Infinity;
  // From the mark that is nearest on the Earth.
  for (const a of fold.anchors) {
    const from = { x: a.x * 1000, z: a.z * 1000 };
    trueOf(fold, from.x, from.z, way2);
    const away = Math.hypot(way2.x - x, way2.z - z);
    if (away >= least) continue;
    if (foldedOf(fold, x, z, from)) { least = away; best = from; }
  }
  return best;
}
const way2: Flat = { x: 0, z: 0 };

/** Where a point of the folded map is now. */
export function unfold(fold: Fold, x: number, y: number, z: number, out: { x: number; y: number; z: number }): void {
  if (fold.open > 0) wayOut(fold, x, z, way); else { way.x = 0; way.z = 0; }
  const px = x + way.x * fold.open;
  const pz = z + way.z * fold.open;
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
uniform vec3 uLean[2];
uniform vec4 uFold; // Radius, open, bent, night.
vec3 bent(vec3 at) {
  float r = length(at.xz);
  float c = r / uFold.x;
  float s = r > 0.001 ? sin(c) * (uFold.x + at.y) / r : 1.0;
  return mix(at, vec3(at.x * s, cos(c) * (uFold.x + at.y) - uFold.x, at.z * s), uFold.z);
}
vec3 unfold(vec3 at) {
  if (uFold.y <= 0.0 && uFold.z <= 0.0) return at;
  if (uFold.y > 0.0) {
    vec2 p = at.xz * 0.001;
    vec2 d = vec2(dot(uLean[0], vec3(1.0, p)), dot(uLean[1], vec3(1.0, p)));
    for (int i = 0; i < ${ANCHORS}; i++) { vec2 to = p - uAnchors[i].xy; float q = max(dot(to, to), 1e-9); d += uAnchors[i].zw * (0.5 * q * log(q)); }
    at.xz += d * uFold.y;
  }
  return uFold.z > 0.0 ? bent(at) : at;
}`;
