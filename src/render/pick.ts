// What lies under a point of the window, and what comes next in a direction.
// Buildings are hit by a ray through their own shape, so that a silo can be
// picked by its top and the court behind it does not count. Trains and lines
// are thin: for them the distance on the window decides.
import { Vector3, type BufferGeometry } from 'three';
import { plotAt } from '../shared/ground';
import type { GroundId, RegionId } from '../shared/ids';
import type { Frame } from '../shared/net';
import type { CameraScale, PickFor, PickResult, ScreenPoint, Target } from '../shared/view';
import type { BuildingSpot, BuildingTypeDef, Cell, ProjectState } from '../shared/works';
import { footOf, partOf, phaseOf } from './building';
import { builtKey } from './models/built';
import { cellAt, flatOf, groundRect, middle, type Flat } from './place';
import { placeOf, type Rails } from './places';
import { modelOf, type ModelKey } from './registry';
import { cellUnder, landAt, landUnder, screenOf, type Sight } from './sight';

/** All a pick looks at. */
export interface Scene { frame: Frame; sight: Sight; rails: Rails; scale: CameraScale; signs?: (at: ScreenPoint) => RegionId | null }

/** How near on the window counts as a hit, in CSS pixels. */
const TRAIN = 11;
const LINE = 9;
/** With nothing else to be picked, the railway is generous. */
const LINE_ALONE = 34;
/** A district from far up. */
const SIGN = 46;
/** Metres along a train between the points it is tried at, and how many: enough for the longest. */
const TRAIN_STEP = 30;
const TRAIN_POINTS = 26;

const origin = new Vector3();
const way = new Vector3();
const turned = new Vector3();

/** From a ray to the first face of a body it meets, in lengths of the ray; Infinity when it goes past. */
export function rayTo(geometry: BufferGeometry, o: Vector3, d: Vector3): number {
  const at = geometry.attributes.position;
  const index = geometry.index;
  if (!at || !index) return Infinity;
  if (!geometry.boundingBox) geometry.computeBoundingBox();
  const box = geometry.boundingBox;
  if (box) {
    let [t0, t1] = [0, Infinity];
    for (const k of ['x', 'y', 'z'] as const) {
      const a = (box.min[k] - o[k]) / (d[k] || 1e-9);
      const b = (box.max[k] - o[k]) / (d[k] || 1e-9);
      t0 = Math.max(t0, Math.min(a, b));
      t1 = Math.min(t1, Math.max(a, b));
    }
    if (t0 > t1) return Infinity;
  }
  let best = Infinity;
  for (let i = 0; i < index.count; i += 3) {
    const [a, b, c] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    const [ax, ay, az] = [at.getX(a), at.getY(a), at.getZ(a)];
    const [ux, uy, uz] = [at.getX(b) - ax, at.getY(b) - ay, at.getZ(b) - az];
    const [vx, vy, vz] = [at.getX(c) - ax, at.getY(c) - ay, at.getZ(c) - az];
    const [px, py, pz] = [d.y * vz - d.z * vy, d.z * vx - d.x * vz, d.x * vy - d.y * vx];
    const det = ux * px + uy * py + uz * pz;
    if (Math.abs(det) < 1e-9) continue;
    const [sx, sy, sz] = [o.x - ax, o.y - ay, o.z - az];
    const u = (sx * px + sy * py + sz * pz) / det;
    if (u < 0 || u > 1) continue;
    const [qx, qy, qz] = [sy * uz - sz * uy, sz * ux - sx * uz, sx * uy - sy * ux];
    const v = (d.x * qx + d.y * qy + d.z * qz) / det;
    if (v < 0 || u + v > 1) continue;
    const t = (vx * qx + vy * qy + vz * qz) / det;
    if (t > 0 && t < best) best = t;
  }
  return best;
}

/** What is drawn for a project of a building: its model, or null while it is only staked out. */
export function shapeOf(p: ProjectState, type: BuildingTypeDef): ModelKey | null {
  if (p.status === 'surveyed') return null;
  const now = phaseOf(type.stages, p.stage, partOf(p, type.stages[p.stage]));
  return builtKey(type.key, now.phase, now.part);
}

/** Distance on the window from a point to a piece of line. */
export function awayFrom(p: ScreenPoint, a: ScreenPoint, b: ScreenPoint): number {
  const [dx, dy] = [b.x - a.x, b.y - a.y];
  const t = Math.min(1, Math.max(0, ((p.x - a.x) * dx + (p.y - a.y) * dy) / (dx * dx + dy * dy || 1)));
  return Math.hypot(p.x - a.x - dx * t, p.y - a.y - dy * t);
}

/** The next of some things in a direction, in degrees clockwise from the top: near ones first, and those off to the side count as further. */
export function nextToward<T>(from: ScreenPoint, degrees: number, all: Iterable<{ at: ScreenPoint; item: T }>): { at: ScreenPoint; item: T } | null {
  const a = (degrees * Math.PI) / 180;
  const [hx, hy] = [Math.sin(a), -Math.cos(a)];
  let best: { at: ScreenPoint; item: T } | null = null;
  let least = Infinity;
  for (const one of all) {
    const [dx, dy] = [one.at.x - from.x, one.at.y - from.y];
    const ahead = dx * hx + dy * hy;
    const aside = Math.abs(dx * hy - dy * hx);
    // What lies under the cursor already is not next, nor what lies more to the side than ahead.
    if (ahead < 4 || aside > ahead * 1.75) continue;
    const cost = Math.hypot(dx, dy) + aside * 1.4;
    if (cost < least) { least = cost; best = one; }
  }
  return best;
}

/** Distance from a point of the window to a line on the land, in CSS pixels. */
function lineAway(s: Scene, at: ScreenPoint, line: readonly Flat[], step: number): number {
  let best = Infinity;
  let last: ScreenPoint | null = null;
  for (let i = 0; ; i += step) {
    const p = line[Math.min(i, line.length - 1)];
    const now = p ? screenOf(s.sight, p.x, 1, p.z) : null;
    if (now) best = Math.min(best, last ? awayFrom(at, last, now) : Math.hypot(now.x - at.x, now.y - at.y));
    last = now;
    if (i >= line.length - 1) return best;
  }
}

function trainUnder(s: Scene, at: ScreenPoint): Target | null {
  let best: Target | null = null;
  let least = TRAIN;
  for (const t of s.frame.state.works?.trains ?? []) {
    let last: ScreenPoint | null = null;
    for (let i = 0; i < TRAIN_POINTS; i += 1) {
      const p = s.rails.train(t.service, i * TRAIN_STEP);
      if (!p) break;
      const now = screenOf(s.sight, p.x, 2.5, p.z);
      const away = now ? (last ? awayFrom(at, last, now) : Math.hypot(now.x - at.x, now.y - at.y)) : Infinity;
      if (away < least) { least = away; best = { kind: 'service', service: t.service }; }
      last = now;
    }
  }
  return best;
}

function stretchUnder(s: Scene, at: ScreenPoint, within: number): Target | null {
  let best: Target | null = null;
  let least = within;
  for (const def of s.frame.scenario.map?.stretches ?? []) {
    const away = lineAway(s, at, s.rails.lines[def.id] ?? [], 4);
    if (away < least) { least = away; best = { kind: 'stretch', stretch: def.id }; }
  }
  return best;
}

/** The building or building site that a ray through the window meets first. */
function bodyUnder(s: Scene, at: ScreenPoint, cell: ({ ground: GroundId } & Cell) | null): Target | null {
  const { map } = s.frame.scenario;
  const { works } = s.frame.state;
  if (!map || !works) return null;
  const { camera } = s.sight;
  way.set((at.x / s.sight.width) * 2 - 1, 1 - (at.y / s.sight.height) * 2, 0.5).unproject(camera).sub(camera.position).normalize();
  let best: Target | null = null;
  let least = Infinity;
  const on = (spot: BuildingSpot, type: BuildingTypeDef): boolean => cell !== null && cell.ground === spot.ground && ((): boolean => {
    const [w, d] = spot.turn % 2 === 0 ? [type.size.w, type.size.d] : [type.size.d, type.size.w];
    return cell.x >= spot.x && cell.x < spot.x + w && cell.y >= spot.y && cell.y < spot.y + d;
  })();
  const toLand = s.sight.heights?.meet(camera.position, way) ?? (way.y < 0 ? -camera.position.y / way.y : Infinity);
  const attempt = (target: Target, type: BuildingTypeDef, spot: BuildingSpot, key: ModelKey | null): void => {
    const ground = map.grounds[spot.ground];
    if (!ground) return;
    let t = on(spot, type) ? toLand : Infinity;
    if (key !== null) {
      const foot = footOf(ground, type, spot);
      const a = (foot.turn * Math.PI) / 180;
      const [c, n] = [Math.cos(a), Math.sin(a)];
      const [dx, dz] = [camera.position.x - foot.x, camera.position.z - foot.z];
      const { lods } = modelOf(key);
      const light = lods[lods.length - 1];
      if (light) t = Math.min(t, rayTo(light.geometry, origin.set(dx * c + dz * n, camera.position.y - landAt(s.sight, foot.x, foot.z), dz * c - dx * n), turned.set(way.x * c + way.z * n, way.y, way.z * c - way.x * n)));
    }
    if (t < least) { least = t; best = target; }
  };
  for (const b of works.buildings) { const type = map.buildingTypes[b.type]; if (type) attempt({ kind: 'building', building: b.id }, type, b.spot, builtKey(type.key, 'whole')); }
  for (const p of works.projects) {
    if (p.what.kind === 'building') { const type = map.buildingTypes[p.what.type]; if (type) attempt({ kind: 'project', project: p.id }, type, p.what.spot, shapeOf(p, type)); }
    // Taking down is picked as the building that comes down until it has begun.
    else if (p.what.kind === 'demolish' && p.status !== 'surveyed') {
      const { building } = p.what;
      const b = works.buildings.find((k) => k.id === building);
      const type = b && map.buildingTypes[b.type];
      if (b && type) attempt({ kind: 'project', project: p.id }, type, b.spot, null);
    }
  }
  return best;
}

/** Sidings that lie or are being laid, by the cells they run through. */
function sidingUnder(s: Scene, at: ScreenPoint, within: number): Target | null {
  const { map } = s.frame.scenario;
  const { works } = s.frame.state;
  if (!map || !works) return null;
  let best: Target | null = null;
  let least = within;
  const attempt = (target: Target, spot: { ground: GroundId; x: number; y: number; turn: number; length: number }): void => {
    const g = map.grounds[spot.ground];
    if (!g) return;
    const [dx, dz] = [[1, 0], [0, 1], [-1, 0], [0, -1]][spot.turn] as [number, number];
    const point = (i: number): Flat => ({ x: g.at.x + (spot.x + 0.5 + dx * i) * g.cell, z: -g.at.y + (spot.y + 0.5 + dz * i) * g.cell });
    const away = lineAway(s, at, Array.from({ length: spot.length + 1 }, (_, i) => point(i - 0.5)), 1);
    if (away < least) { least = away; best = target; }
  };
  for (const t of works.tracks) attempt({ kind: 'track', track: t.id }, t.spot);
  for (const p of works.projects) if (p.what.kind === 'line' && p.what.place.kind === 'ground') attempt({ kind: 'project', project: p.id }, p.what.place.spot);
  return best;
}

/** Bands and columns stand on the map as a pennant; it is picked round its foot. */
function forceUnder(s: Scene, at: ScreenPoint): Target | null {
  const all: Target[] = [...s.frame.state.bands.map((b): Target => ({ kind: 'band', band: b.id })), ...s.frame.state.columns.map((c): Target => ({ kind: 'column', column: c.id }))];
  return all.find((t) => { const p = placeOnScreen(s, t); return p !== null && Math.hypot(p.x - at.x, p.y - at.y) < 16; }) ?? null;
}

/** Where a thing is on the window, or null out of sight. */
export function placeOnScreen(s: Scene, target: Target): ScreenPoint | null {
  const p = placeOf(target, s.frame, s.rails);
  return p ? screenOf(s.sight, p.x, p.y ?? 0, p.z) : null;
}

/** The district whose sign is nearest to a point, from too far up to see its ground. */
function regionUnder(s: Scene, at: ScreenPoint): Target | null {
  // Once the line has opened out, the land under a point is no longer the folded one.
  const land = s.scale === 'globe' ? null : landUnder(s.sight, at);
  let best: Target | null = null;
  let least = SIGN;
  for (const g of s.frame.scenario.map?.grounds ?? []) {
    if (land && cellAt(g, land)) return { kind: 'region', region: g.region };
    const m = middle(groundRect(g));
    const p = screenOf(s.sight, m.x, 0, m.z);
    const away = p ? Math.hypot(p.x - at.x, p.y - at.y) : Infinity;
    if (away < least) { least = away; best = { kind: 'region', region: g.region }; }
  }
  return best;
}

/** What lies under a point. */
export function pickAt(s: Scene, at: ScreenPoint, wanted: PickFor = 'things'): PickResult {
  const { map } = s.frame.scenario;
  const land = landUnder(s.sight, at);
  const cell = land && map ? cellUnder(map, land) : null;
  const result = (target: Target | null): PickResult => ({ target, snap: at, cell });
  if (!map) {
    // No ground: places by their points, then districts, then the ways between.
    let best: Target | null = null;
    let least = SIGN;
    for (const t of wanted === 'railway' ? [] : pickable(s, wanted)) { const p = placeOnScreen(s, t); const away = p ? Math.hypot(p.x - at.x, p.y - at.y) + (t.kind === 'region' ? 8 : 0) : Infinity; if (away < least) { least = away; best = t; } }
    if (best || wanted === 'ground') return result(best);
    least = LINE * 1.5;
    for (const p of s.frame.scenario.paths) { const ends = p.ends.map((r) => s.frame.scenario.regions[r]).flatMap((r) => (r ? [flatOf(r.at)] : [])); const away = lineAway(s, at, ends, 1); if (away < least) { least = away; best = { kind: 'path', path: p.id }; } }
    return result(best);
  }
  const plot = (): Target | null => { const p = cell ? plotAt(s.frame.scenario, cell.ground, cell.x, cell.y) : null; return p ? { kind: 'plot', plot: p.id } : null; };
  if (wanted === 'ground') return result(plot());
  if (wanted === 'railway') return result(stretchUnder(s, at, LINE_ALONE));
  // A sign lies over all that is on the map.
  const sign = s.signs?.(at) ?? null;
  if (sign !== null) return result({ kind: 'region', region: sign });
  const train = trainUnder(s, at);
  if (train) return result(train);
  const force = forceUnder(s, at);
  if (force) return result(force);
  // On the globe the line is a hand's breadth of strokes, and a district is what one means.
  if (s.scale === 'globe') return result(regionUnder(s, at) ?? stretchUnder(s, at, LINE));
  if (s.scale !== 'district') return result(stretchUnder(s, at, LINE) ?? regionUnder(s, at));
  return result(bodyUnder(s, at, cell) ?? sidingUnder(s, at, LINE) ?? stretchUnder(s, at, LINE) ?? plot());
}

/** All that can be picked with a cursor that jumps. */
export function pickable(s: Scene, wanted: PickFor): Target[] {
  const { map } = s.frame.scenario;
  const { works, bands, columns } = s.frame.state;
  if (!map) {
    const { paths, sites, regions } = s.frame.scenario;
    return wanted === 'railway' ? paths.map((p): Target => ({ kind: 'path', path: p.id })) : [...sites.map((k): Target => ({ kind: 'site', site: k.id })), ...regions.map((r): Target => ({ kind: 'region', region: r.id }))];
  }
  if (!works) return [];
  const stretches = map.stretches.map((k): Target => ({ kind: 'stretch', stretch: k.id }));
  if (wanted === 'railway') return stretches;
  const moving: Target[] = [...works.trains.map((t): Target => ({ kind: 'service', service: t.service })), ...bands.map((b): Target => ({ kind: 'band', band: b.id })), ...columns.map((c): Target => ({ kind: 'column', column: c.id }))];
  if (s.scale !== 'district') return [...moving, ...stretches, ...map.grounds.map((g): Target => ({ kind: 'region', region: g.region }))];
  const plots = map.plots.map((p): Target => ({ kind: 'plot', plot: p.id }));
  if (wanted === 'ground') return plots;
  return [
    ...moving, ...works.projects.map((p): Target => ({ kind: 'project', project: p.id })), ...works.buildings.map((b): Target => ({ kind: 'building', building: b.id })),
    ...works.tracks.map((t): Target => ({ kind: 'track', track: t.id })), ...plots,
  ];
}

/** The nearest thing from a point in a direction; with none there, what lies under the point stays. */
export function pickNext(s: Scene, at: ScreenPoint, degrees: number, wanted: PickFor = 'things'): PickResult {
  const { map } = s.frame.scenario;
  const seen: { at: ScreenPoint; item: Target }[] = [];
  for (const item of pickable(s, wanted)) { const p = placeOnScreen(s, item); if (p) seen.push({ at: p, item }); }
  const to = nextToward(at, degrees, seen);
  if (!to) return pickAt(s, at, wanted);
  const land = landUnder(s.sight, to.at);
  return { target: to.item, snap: to.at, cell: land && map ? cellUnder(map, land) : null };
}
