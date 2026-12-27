import { PerspectiveCamera } from 'three';
import { describe, expect, it } from 'vitest';
import type { Frame } from '../../src/shared/net';
import { openingState } from '../../src/shared/opening';
import { corridor, SEAT, SITE } from '../../src/shared/scenarios/corridor';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { grainLineMap } from '../../src/shared/scenarios/grain-line-map';
import { eyeOf, FLAT, FURTHEST, LENS, scaleAt, slantAt } from '../../src/render/camera';
import { STATES } from '../../src/render/dev/states';
import { lineOf } from '../../src/render/earth';
import { followFold, foldOf, sheetOf, unfold, type Fold } from '../../src/render/fold';
import coast from '../../src/render/globe/coast.json';
import { stationsOf } from '../../src/render/grounds/country';
import { plainOf } from '../../src/render/high';
import { namesOf, thin, type Spot } from '../../src/render/names';
import { Network } from '../../src/render/network';
import { pickable, pickAt, placeOnScreen, type Scene } from '../../src/render/pick';
import { flatOf } from '../../src/render/place';
import type { Rails } from '../../src/render/places';

const net = new Network(grainLineMap);
const rails: Rails = { lines: net.lines, train: () => null };
const fold = (distance: number): Fold => { const f = foldOf(grainLine.regions); if (!f) throw new Error('no fold'); followFold(f, distance); return f; };
const put = (f: Fold, x: number, z: number): { x: number; y: number; z: number } => { const out = { x: 0, y: 0, z: 0 }; unfold(f, x, 0, z, out); return out; };
function sceneOver(frame: Frame, at: { x: number; z: number }, distance: number, f?: Fold): Scene {
  const pose = { at, distance, heading: 0, slant: slantAt(distance) };
  const camera = new PerspectiveCamera(LENS, 1.6, distance * 0.06, 24000 + distance * 3);
  const e = eyeOf(pose);
  camera.position.set(e.x, e.y, e.z);
  if (pose.slant > 80) camera.up.set(0, 0, -1);
  camera.lookAt(at.x, 0, at.z);
  camera.updateMatrixWorld(true);
  camera.updateProjectionMatrix();
  return { frame, sight: { camera, width: 1440, height: 900, ...(f ? { fold: f } : {}) }, rails, scale: scaleAt(distance) };
}

describe('the fold', () => {
  it('leaves the region as it is until the camera climbs out of it', () => {
    const f = fold(26000);
    for (const [x, z] of [[0, 0], [-5000, -9000], [4000, 14000]] as const) expect(put(f, x, z)).toEqual({ x, y: 0, z });
  });
  it('brings each district to its true place on the Earth', () => {
    const f = fold(FURTHEST);
    const base = put(f, 0, 0);
    expect(Math.abs(base.y)).toBeLessThan(f.radius * 0.002);
    for (const r of grainLine.regions) {
      if (!r.globe) throw new Error('no globe');
      const from = flatOf(r.at);
      const p = put(f, from.x, from.z);
      // A point on the ball, at the angle that the true latitude and longitude ask for.
      expect(Math.hypot(p.x, p.y + f.radius, p.z) / f.radius).toBeCloseTo(1, 6);
      const lat = Math.PI / 180 * r.globe.latE4 / 1e4;
      const lon = Math.PI / 180 * r.globe.lonE4 / 1e4;
      const want = Math.hypot(...Object.values(sheetOf(lat, lon, f.lat, f.lon)));
      expect(Math.abs(Math.acos((p.y + f.radius) / f.radius) - want)).toBeLessThan(0.01);
    }
  });
  it('never jumps on the way up', () => {
    let before = put(fold(30000), 2000, 12000);
    for (let d = 30000; d < FURTHEST; d *= 1.02) {
      const now = put(fold(d), 2000, 12000);
      expect(Math.hypot(now.x - before.x, now.y - before.y, now.z - before.z)).toBeLessThan(d * 0.03);
      before = now;
    }
  });
  it('is not there for a scenario without places on the Earth', () => {
    expect(foldOf(corridor.regions)).toBeNull();
  });
});

describe('the coasts', () => {
  it('are lines on the Earth, and one of them holds India', () => {
    const rings = coast.land.map(lineOf);
    for (const ring of [...rings, ...coast.rivers.map(lineOf)]) for (const [lon, lat] of ring) expect(Math.abs(lon) <= 180.1 && Math.abs(lat) <= 90.1).toBe(true);
    const holds = (lon: number, lat: number): boolean => rings.some((r) => {
      let odd = false;
      for (let i = 0, j = r.length - 1; i < r.length; j = i, i += 1) { const [a, b] = [r[i], r[j]] as [[number, number], [number, number]]; if (a[1] > lat !== b[1] > lat && lon < ((b[0] - a[0]) * (lat - a[1])) / (b[1] - a[1]) + a[0]) odd = !odd; }
      return odd;
    });
    expect(holds(77, 28)).toBe(true);
    expect(holds(65, 15)).toBe(false);
  });
});

describe('names', () => {
  it('put the districts first and give each a sign', () => {
    const all = namesOf(grainLine, stationsOf(grainLineMap, net));
    const signs = all.filter((n) => n.sign);
    expect(signs.length).toBe(grainLine.regions.length);
    expect(all.slice(0, signs.length)).toEqual(signs);
    expect(new Set(signs.map((n) => n.sign)).size).toBe(4);
  });
  it('give way to the one before, and do not flicker at the edge', () => {
    const spot = (x: number, shown = false): Spot => ({ x, y: 0, w: 20, h: 8, wanted: true, shown });
    const near = [spot(0), spot(44), spot(100)];
    thin(near);
    expect(near.map((s) => s.shown)).toEqual([true, false, true]);
    const held = [spot(0, true), spot(44, true)];
    thin(held);
    expect(held.map((s) => s.shown)).toEqual([true, true]);
  });
});

describe('a pick from high up', () => {
  it('finds each district by its sign on the globe', () => {
    const frame: Frame = { scenario: grainLine, state: (STATES.full as () => Frame['state'])(), events: [], sessionEvents: [], localSeat: SEAT.plain, alpha: 0 };
    const s = sceneOver(frame, { x: 0, z: 0 }, 150000, fold(150000));
    for (const t of grainLine.regions.map((r) => ({ kind: 'region', region: r.id }) as const)) {
      const at = placeOnScreen(s, t);
      expect(at && pickAt(s, at, 'things').target, JSON.stringify(t)).toEqual(t);
    }
  });
});

describe('a scenario without ground', () => {
  const frame: Frame = { scenario: corridor, state: openingState(corridor, 1, [SEAT.plain]), events: [], sessionEvents: [], localSeat: SEAT.plain, alpha: 0 };
  it('is drawn from its points alone', () => {
    const ink = plainOf(corridor);
    expect(ink.index.length).toBeGreaterThan(corridor.sites.length * 6);
    expect(ink.data.every(Number.isFinite)).toBe(true);
  });
  it('can be picked: places, districts and the ways between', () => {
    const all = corridor.sites.map((p) => flatOf(p.at));
    const mid = { x: all.reduce((n, p) => n + p.x, 0) / all.length, z: all.reduce((n, p) => n + p.z, 0) / all.length };
    const s = sceneOver(frame, mid, FLAT);
    const site = { kind: 'site', site: SITE[Object.keys(SITE)[0] as keyof typeof SITE] } as const;
    const near = sceneOver(frame, flatOf((corridor.sites[site.site] as { at: { x: number; y: number } }).at as never), 3000);
    const at = placeOnScreen(near, site);
    expect(at && pickAt(near, at, 'things').target).toEqual(site);
    const kinds = new Set(pickable(s, 'things').map((t) => t.kind));
    expect([...kinds].sort()).toEqual(['region', 'site']);
    expect(pickable(s, 'railway').every((t) => t.kind === 'path')).toBe(true);
    const p = placeOnScreen(s, { kind: 'path', path: corridor.paths[0]?.id as never });
    expect(p && pickAt(s, p, 'railway').target?.kind).toBe('path');
  });
});
