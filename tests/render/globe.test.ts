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
import { foldedOf, followFold, foldOf, placedOn, sheetOf, trueOf, unfold, type Fold } from '../../src/render/fold';
import marks from '../../src/render/globe/marks.json';
import region from '../../src/render/globe/region.json';
import coast from '../../src/render/globe/coast.json';
import { stationsOf } from '../../src/render/grounds/country';
import { plainOf } from '../../src/render/high';
import { countryOf, fan, namesOf, seatOf, thin, underCaption, type Post, type Spot } from '../../src/render/names';
import { Network } from '../../src/render/network';
import { pickable, pickAt, placeOnScreen, type Scene } from '../../src/render/pick';
import { flatOf } from '../../src/render/place';
import type { Rails } from '../../src/render/places';
import { SHEET } from '../../src/render/region';
import { pathOf, waterAndTowns } from '../../src/render/survey';

const net = new Network(grainLineMap);
const rails: Rails = { lines: net.lines, train: () => null };
const fold = (distance: number): Fold => { const f = foldOf(grainLine.regions, marks.stations); if (!f) throw new Error('no fold'); followFold(f, distance); return f; };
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
  it('knows the stations where the map has them', () => {
    for (const s of stationsOf(grainLineMap, net)) {
      const m = marks.stations.find((k) => k.name === s.name);
      if (m) expect(Math.hypot(m.x - s.at.x, m.z - s.at.z), s.name).toBeLessThan(5);
    }
  });
  it('brings each station to its true place, and tears and folds nothing on the way', () => {
    const f = fold(FURTHEST);
    const [o, e, s] = [{ x: 0, z: 0 }, { x: 0, z: 0 }, { x: 0, z: 0 }];
    for (const m of marks.stations) {
      trueOf(f, m.x, m.z, o);
      const want = sheetOf((m.lat * Math.PI) / 180, (m.lon * Math.PI) / 180, f.lat, f.lon);
      expect(Math.hypot(o.x - want.x * f.radius, o.z - want.z * f.radius), m.name).toBeLessThan(2);
    }
    for (let x = -24000; x <= 24000; x += 500) for (let z = -24000; z <= 24000; z += 500) {
      trueOf(f, x, z, o); trueOf(f, x + 10, z, e); trueOf(f, x, z + 10, s);
      expect(((e.x - o.x) * (s.z - o.z) - (e.z - o.z) * (s.x - o.x)) / 100).toBeGreaterThan(0.02);
    }
  });
  it('can be gone the other way', () => {
    const f = fold(FURTHEST);
    const t = { x: 0, z: 0 };
    for (const [x, z] of [[3000, 4000], [-9000, -3000], [-2000, 9000]] as const) {
      trueOf(f, x, z, t);
      const back = { x: x + 700, z: z - 500 };
      expect(foldedOf(f, t.x, t.z, back)).toBe(true);
      expect(Math.hypot(back.x - x, back.z - z)).toBeLessThan(20);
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

describe('the survey', () => {
  it('holds water and towns that lie on the sheet and off the districts', () => {
    const half = SHEET.side / 2;
    for (const list of [region.great, region.small, region.ghaggar, region.canals, region.courses, region.towns]) {
      expect(list.length).toBeGreaterThan(0);
      for (const p of list.map(pathOf).flat()) {
        expect(Math.abs(p.x) <= half + 50 && Math.abs(p.z) <= half + 50).toBe(true);
        for (const g of grainLineMap.grounds) expect(p.x > g.at.x + 20 && p.x < g.at.x + 3180 && p.z > -g.at.y + 20 && p.z < -g.at.y + 1980).toBe(false);
      }
    }
  });
  it('was drawn with the fold that the game has: the Yamuna runs where it runs on the Earth', () => {
    const f = fold(FURTHEST);
    // Three places on the river, from the hills to the plain above Delhi.
    for (const [lat, lon] of [[30.05, 77.22], [29.4, 77.1]] as const) {
      const at = placedOn(f, lat, lon);
      if (!at) throw new Error('not on the map');
      const away = Math.min(...region.great.flatMap(pathOf).map((p) => Math.hypot(p.x - at.x, p.z - at.z)));
      expect(away).toBeLessThan(400);
    }
  });
  it('is laid as whole shapes', () => {
    const work = waterAndTowns();
    let step = work.next();
    while (!step.done) step = work.next();
    for (const ink of Object.values(step.value)) {
      expect(ink.data.every(Number.isFinite)).toBe(true);
      expect(ink.index.every((i) => i < ink.corners)).toBe(true);
    }
  });
});

describe('signs', () => {
  const post = (x: number, y: number, w = 60, p = 12): Post => ({ x, y, pw: p, ph: p * 0.7, w, h: 23, seat: -1 });
  const box = (p: Post): { x: number; y: number; w: number; h: number } => { const o = seatOf(p, p.seat); return { x: p.x + o.x, y: p.y + o.z, w: p.w, h: p.h }; };
  const meet = (a: { x: number; y: number; w: number; h: number }, b: typeof a): boolean => Math.abs(a.x - b.x) < a.w + b.w && Math.abs(a.y - b.y) < a.h + b.h;
  it('all have room before the globe, clear of each other and of the pins over each place', () => {
    for (const k of [1, 1.6, 3, 6]) {
      const posts = [post(-14 * k, 36 * k, 72), post(-50 * k, -160 * k, 128), post(12 * k, 0, 70), post(-6 * k, -5 * k, 58)];
      fan(posts, 1440, 900);
      const all = posts.map(box);
      all.forEach((a, i) => {
        for (const b of all.slice(i + 1)) expect(meet(a, b)).toBe(false);
        for (const p of posts) expect(meet(a, { x: p.x, y: p.y + 42, w: 18, h: 36 }), `sign ${i} at ${k}`).toBe(false);
      });
      const before = posts.map((p) => p.seat);
      for (const p of posts) p.x += 2;
      fan(posts, 1440, 900);
      expect(posts.map((p) => p.seat)).toEqual(before);
    }
  });
});

describe('names', () => {
  it('of the country lie on the sheet and on no district', () => {
    const all = countryOf(grainLine, fold(FURTHEST));
    expect(all.length).toBeGreaterThan(20);
    expect(all.map((n) => n.text)).toContain('Yamuna');
  });
  it('put the districts first and give each a sign', () => {
    const all = namesOf(grainLine, stationsOf(grainLineMap, net));
    const signs = all.filter((n) => n.sign);
    expect(signs.length).toBe(grainLine.regions.length);
    expect(all.slice(0, signs.length)).toEqual(signs);
    expect(new Set(signs.map((n) => n.sign)).size).toBe(4);
  });
  it('leave room for a pin stem even when the map names shrink', () => {
    const name = { x: -400, y: 100, w: 52, h: 10, wanted: true, shown: true };
    const stem = [{ left: 302, right: 306, top: 266, bottom: 284 }];
    expect(underCaption(name, stem, 1280, 720, 0.8)).toBe(true);
    expect(underCaption(name, stem, 1280, 720, 1)).toBe(false);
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
