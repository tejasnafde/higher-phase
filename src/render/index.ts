import { Mesh, SphereGeometry, Vector4 } from 'three';
import type { Frame } from '../shared/net';
import type { CameraReport, CreateRenderer, GameRenderer } from '../shared/render';
import type { RegionDef, Scenario } from '../shared/scenario';
import type { GroundDef, MapDef, StretchState } from '../shared/works';
import type { PickResult, ScreenPoint, Target, ViewState } from '../shared/view';
import { openingState } from '../shared/opening';
import { grainLine } from '../shared/scenarios/grain-line';
import { grainLineMap } from '../shared/scenarios/grain-line-map';
import { clearSlant, type Hills } from './headroom';
import { Earth } from './earth';
import { stationsOf } from './grounds/country';
import { BARE, High } from './high';
import marks from './globe/marks.json';
import { Names, namesOf } from './names';
import { foldOf } from './fold';
import { distanceAt, ease, FLAT, FURTHEST, LENS, NEAREST, nearnessAt, pushed, RESTS, scaleAt, slantAt, turnBetween, type Pose } from './camera';
import { skyMaterial } from './material';
import { flatOf, groundRect, middle, type Flat } from './place';
import { placeOf } from './places';
import { pickAt, pickNext, placeOnScreen, type Scene } from './pick';
import { Print } from './print';
import { screenOf, wayTo } from './sight';
import { Stage, type Cost } from './stage';
import { Survey } from './survey';
import { Skies } from './weather';
import { World } from './world';

/** The renderer with what the bench on dev/map.html needs besides. */
export interface MapRenderer extends GameRenderer {
  /** Puts the camera somewhere at once. A slant left out follows from the distance. */
  look(at: Flat, distance: number, heading: number, slant?: number): void;
  /** What the last frame cost. */
  readonly cost: Cost;
  /** For the bench alone, to see what is drawn. */
  readonly stage: Stage;
  /** Where a service's train is drawn, and where it is heading in degrees clockwise from north; null when it does not run. */
  train(service: number): (Flat & { heading: number }) | null;
  /** Whether every district stands. */
  readonly whole: boolean;
}

/** Where the game opens: over the mandi, looking north-west with the sun on the right hand. */
const HOME: Flat = { x: -5100 + 1500, z: -10000 + 1180 };
const HOME_HEADING = -24;
const NO_STRETCHES: readonly StretchState[] = [];

/** Milliseconds of a frame that go into loading, while there is no picture to keep moving. */
const LOADING = 40;
/** One look at each sort of place, as x and z in the scene, distance and heading. While it loads, each is drawn once unseen: some drivers finish their work only at the first real picture. */
const LOOKS: readonly (readonly [x: number, z: number, distance: number, heading: number])[] = [
  [-3450, -8710, 1400, -50], [-3672, -8710, 135, -35], [-4620, -8440, 230, 24], [-3580, -9360, 55, 50],
  [4600, -2250, 900, -28], [400, 620, 170, 30], [-5920, 11790, 130, 30], [-4100, 12000, 1300, 40],
  [-1100, -1000, 9000, 0], [-2100, 0, 26000, 0], [0, 0, 520000, 0],
];
const UNMOVED: ViewState = { scale: 'district', focus: null, selection: null, highlights: [], overlay: 'none', nudge: { x: 0, y: 0, zoom: 0, turn: 0 } };

/** Nearer than this the eye can be lower than the highest thing. */
const CLOSE = 330;

/** Builds the map on a canvas. */
export function createMap(canvas: HTMLCanvasElement, first: Scenario = grainLine): MapRenderer {
  const known = first.map ? first : grainLine;
  const ownMap = known.map ?? grainLineMap;
  /** Whether this is the land that the survey, the rains and the looks of loading were drawn for. */
  const malwa = ownMap.grounds.some((g) => g.key === 'plain');
  const home = malwa ? HOME : middle(groundRect(ownMap.grounds[0] as GroundDef));
  const stage = new Stage(canvas);
  const sky = new Mesh(new SphereGeometry(1, 32, 24), skyMaterial(stage.light));
  sky.frustumCulled = false;
  sky.renderOrder = 10;
  stage.ground.add(sky);
  const plainDef = ownMap.grounds[0];
  if (!plainDef) throw new Error('the map has no ground');
  const world = new World(stage, ownMap);
  const survey = new Survey(stage, world.land.grounds, ownMap.grounds.slice(0, 4).map((g) => { const r = groundRect(g); return new Vector4(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0); }));
  if (malwa) world.later(survey.raise());
  let furthest = FURTHEST;
  let folded: unknown = null;
  let earth: Earth | null = null;

  const pose: Pose = { at: { ...home }, distance: RESTS.district, heading: HOME_HEADING, slant: slantAt(RESTS.district) };
  const wish = { x: pose.at.x, z: pose.at.z, distance: pose.distance, heading: pose.heading };
  /** Degrees the camera is put steeper to be clear of what stands there, and whether it was put somewhere without a flight. */
  let climb = 0;
  let cut = true;
  const ahead: Pose = { at: { x: 0, z: 0 }, distance: 0, heading: 0, slant: 0 };
  let fixedSlant: number | null = null;
  let lastFocus: Target | null = null;
  let lastScale: ViewState['scale'] | null = null;
  let map: MapDef | undefined = ownMap;
  let frameNow: Frame | null = null;
  let moving = false;
  const shift = { x: 0, y: 0 };
  let time = 40;
  const report: CameraReport = { scale: 'district', nearness: nearnessAt(pose.distance), ground: plainDef.id, metresPerPixel: 1, moving: false };
  const uniforms = stage.light.uniforms;

  const same = (a: Target | null, b: Target | null): boolean => a === b || (a !== null && b !== null && JSON.stringify(a) === JSON.stringify(b));

  const stations = stationsOf(ownMap, world.network);
  const high = new High(stage, world.network, stations.map((s) => s.at));
  const names = new Names(stage);
  const skies = new Skies(stage, world.palette, world.network);
  if (!malwa) { skies.own = world.look; (stage.light.uniforms.uAlone as { value: number }).value = 1; }
  /** Where to look while it loads. */
  const looks = malwa ? LOOKS : ownMap.grounds.slice(0, 3).flatMap((g): (typeof LOOKS)[number][] => { const m = middle(groundRect(g)); return [[m.x, m.z, 1400, -30], [m.x, m.z, 160, 30]]; });
  let told: Scenario | null = null;
  let bare = false;
  /** Another scenario: other names, and with no ground a bare sheet to draw it on. */
  function tell(scenario: Scenario): void {
    told = scenario;
    names.write(namesOf(scenario, scenario.map ? stations : [], stage.fold));
    bare = !scenario.map;
    stage.camera.layers.set(bare ? BARE : 0);
    if (!bare) return;
    const all = scenario.regions.map((r) => flatOf(r.at));
    const [x0, x1] = [Math.min(...all.map((p) => p.x)), Math.max(...all.map((p) => p.x))];
    const [z0, z1] = [Math.min(...all.map((p) => p.z)), Math.max(...all.map((p) => p.z))];
    Object.assign(wish, { x: (x0 + x1) / 2, z: (z0 + z1) / 2, distance: Math.min(FLAT, Math.max(4000, Math.max(x1 - x0 + 2600, (z1 - z0 + 2600) * 1.6) * 1.45)), heading: 0 });
    Object.assign(pose.at, { x: wish.x, z: wish.z });
    pose.distance = wish.distance;
    pose.heading = 0;
  }

  /** Learns where the regions of a scenario lie on the Earth. */
  function unroll(regions: readonly RegionDef[]): void {
    folded = regions;
    earth?.dispose();
    earth = null;
    stage.setFold(foldOf(regions, marks.stations));
    // Other land than that of the survey has no sheet to go up over yet.
    furthest = stage.fold && malwa ? FURTHEST : FLAT;
    if (!stage.fold || !malwa) return;
    earth = new Earth(stage, stage.fold);
    world.later(earth.raise());
  }

  /** The land under the eye, where it has a height. */
  const over_ = (p: Pose): Hills | undefined => (stage.heights.any ? { at: (x, z) => stage.heights.at(x, z), lift: stage.lift(p) } : undefined);

  function steer(view: ViewState, dt: number): void {
    if (!same(view.focus, lastFocus)) {
      lastFocus = view.focus;
      const at = view.focus && frameNow ? placeOf(view.focus, frameNow, rails) : null;
      if (at) { wish.x = at.x; wish.z = at.z; if (at.distance) wish.distance = Math.min(wish.distance, at.distance); fixedSlant = null; }
    }
    // The ui takes the scale over from the camera, so only a scale the camera is not in is a request.
    if (lastScale !== null && view.scale !== lastScale && view.scale !== scaleAt(wish.distance)) { wish.distance = RESTS[view.scale]; fixedSlant = null; }
    lastScale = view.scale;
    const { nudge } = view;
    if (nudge.zoom !== 0) wish.distance = distanceAt(nearnessAt(wish.distance) + nudge.zoom * dt * 0.34);
    if (nudge.turn !== 0) wish.heading += nudge.turn * dt * 70;
    if (nudge.x !== 0 || nudge.y !== 0) {
      const step = wish.distance * dt * 0.62;
      const to = pushed(wish, wish.heading, nudge.x * step, nudge.y * step);
      wish.x = to.x;
      wish.z = to.z;
      fixedSlant = null;
    }
    wish.distance = Math.min(furthest, Math.max(NEAREST, wish.distance));
    // From far off there is one thing to look at, and the camera comes to stand over it.
    if (wish.distance > 46000) {
      const free = 22000 * Math.max(0, 1 - Math.log(wish.distance / 46000) / Math.log(300000 / 46000));
      const away = Math.hypot(wish.x, wish.z);
      if (away > free) { wish.x *= free / away; wish.z *= free / away; }
      if (wish.distance > 200000) wish.heading *= Math.exp(-2 * dt);
    }
    pose.at.x = ease(pose.at.x, wish.x, dt, 5);
    pose.at.z = ease(pose.at.z, wish.z, dt, 5);
    pose.distance = Math.exp(ease(Math.log(pose.distance), Math.log(wish.distance), dt, 4.2));
    pose.heading += turnBetween(pose.heading, wish.heading) * (1 - Math.exp(-5 * dt));
    pose.slant = fixedSlant ?? slantAt(pose.distance);
    // Something tall in the way: the camera climbs over it. It starts for where it is going as well as for where it is.
    let over = 0;
    if ((pose.distance < CLOSE || stage.heights.any) && fixedSlant === null) {
      over = clearSlant(pose, world.need, over_(pose)) - pose.slant;
      ahead.at.x = wish.x;
      ahead.at.z = wish.z;
      ahead.distance = wish.distance;
      ahead.heading = wish.heading;
      ahead.slant = slantAt(wish.distance);
      if (ahead.distance < CLOSE || stage.heights.any) over = Math.max(over, clearSlant(ahead, world.need, over_(ahead)) - ahead.slant);
    }
    climb = cut ? over : ease(climb, over, dt, over > climb ? 7 : 2);
    cut = false;
    pose.slant += climb;
    moving = Math.hypot(pose.at.x - wish.x, pose.at.z - wish.z) > pose.distance * 0.002 || Math.abs(Math.log(pose.distance / wish.distance)) > 0.004 || Math.abs(turnBetween(pose.heading, wish.heading)) > 0.1;
  }

  function put(at: Flat, distance: number, heading: number, slant: number | null): void {
    Object.assign(wish, { x: at.x, z: at.z, distance, heading });
    pose.at.x = at.x;
    pose.at.z = at.z;
    pose.distance = distance;
    pose.heading = heading;
    fixedSlant = slant;
    pose.slant = slant ?? slantAt(distance);
    cut = true;
  }

  let loaded = 0;
  /** Puts everything up, makes every shader and draws each sort of place once, so that nothing is left to do for the first time in play. */
  function* load(): Generator<void> {
    const opening: Frame = { scenario: known, state: openingState(known, 1, []), events: [], sessionEvents: [], localSeat: null, alpha: 0 };
    frameNow = opening;
    stage.prime();
    unroll(known.regions);
    tell(known);
    world.begin(opening);
    while (!world.whole) {
      world.work(LOADING);
      loaded = Math.max(loaded, world.share * 0.7);
      yield;
    }
    const back = { x: wish.x, z: wish.z, distance: wish.distance, heading: wish.heading, slant: fixedSlant };
    // Low as well, since the pace may go there by itself.
    const grades = stage.picked === 'low' ? (['low'] as const) : ([stage.picked, 'low'] as const);
    let n = 0;
    for (const grade of grades) {
      stage.tryAt(grade);
      for (const [x, z, distance, heading] of looks) {
        put({ x, z }, distance, heading, null);
        // The two maps of the sun are not drawn in one frame.
        for (let i = 0; i < 2; i += 1) show(opening, UNMOVED, 0.016);
        stage.finish();
        n += 1;
        loaded = 0.7 + (0.3 * n) / (grades.length * looks.length);
        yield;
      }
    }
    stage.tryAt(stage.picked);
    put(back, back.distance, back.heading, back.slant);
    for (let i = 0; i < 2; i += 1) show(opening, UNMOVED, 0.016);
    stage.finish();
    lastScale = null;
    frameNow = null;
  }
  let loading: Generator<void> | null = load();
  canvas.style.visibility = 'hidden';

  const rails = { lines: world.network.lines, train: (service: number, behind = 0): Flat | null => world.fleet.spot(service, behind), into: (service: number, behind: number, out: Flat): boolean => world.fleet.into(service, behind, out), long: (service: number): number => world.fleet.long(service) };
  const print = new Print(stage, world.network);
  const scene = (): Scene | null => (frameNow ? { frame: frameNow, sight: stage, rails, scale: report.scale, signs: (at) => names.signUnder(at) } : null);
  const nothing = (at: ScreenPoint): PickResult => ({ target: null, snap: at, cell: null });

  /** Seconds since the last picture. */
  let since = 0;
  /** Draws one picture. `dt` is the time of this frame, `passed` the time since the last picture. */
  function show(frame: Frame | null, view: ViewState, dt: number, passed = dt): void {
    frameNow = frame;
    if (frame) map = frame.scenario.map;
    if (frame && frame.scenario.regions !== folded) unroll(frame.scenario.regions);
    if (frame && frame.scenario !== told) tell(frame.scenario);
    steer(view, dt);
    // The hand on the camera goes by frames, all else by pictures.
    dt = passed;
    stage.unfold(pose.distance);
    earth?.see();
    survey.see();
    time += dt;
    (uniforms.uTime as { value: number }).value = time;
    if (!view.still) (uniforms.uWind as { value: number }).value += dt;
    const c = view.covered;
    shift.x = ease(shift.x, c ? (c.left - c.right) / 2 : 0, dt, 6);
    shift.y = ease(shift.y, c ? (c.top - c.bottom) / 2 : 0, dt, 6);
    stage.aim(pose, Math.abs(shift.x) < 0.5 ? 0 : shift.x, Math.abs(shift.y) < 0.5 ? 0 : shift.y);
    if (!bare) skies.see(frame, dt, view.still === true, pose.distance);
    if (frame) world.lay(frame.state.works?.stretches ?? NO_STRETCHES);
    if (frame) high.see(frame.scenario, frame.state.works?.stretches ?? NO_STRETCHES);
    // Behind the title there is land and no names on it.
    if (frame) names.see(dt, view.captionBoxes); else names.hide();
    if (bare) { if (frame) print.see(frame, view, dt, pose.heading, rails); } else if (!stage.without.has('fill')) { world.season(skies.year); world.see(pose.heading, frame, dt, survey.laid); print.see(frame, view, dt, pose.heading, rails); }
    stage.draw();
    report.scale = scaleAt(pose.distance);
    report.nearness = nearnessAt(pose.distance);
    report.metresPerPixel = pose.distance * 2 * Math.tan((LENS * Math.PI) / 360) / stage.height;
    report.moving = moving;
    report.ground = null;
    if (report.scale === 'district' && map) {
      let best = Infinity;
      for (const g of map.grounds) { const m = middle(groundRect(g)); const d = Math.hypot(m.x - pose.at.x, m.z - pose.at.z); if (d < best) { best = d; report.ground = g.id; } }
    }
  }

  return {
    cost: stage.cost,
    stage,
    get whole() { return loading === null && (bare || world.whole); },
    train: (service) => world.fleet.headAt(service),
    camera: report,
    look(at, asked, heading, slant) { put(at, Math.min(furthest, Math.max(NEAREST, asked)), heading, slant ?? null); },
    get loaded() { return loaded; },
    update(frame, view, passed) {
      if (loading) {
        if (!loading.next().done) return;
        loading = null;
        loaded = 1;
        canvas.style.visibility = '';
      }
      // The stamp of a first frame can be older than the clock it is held against.
      const dt = Math.max(0, passed);
      since += dt;
      if (stage.behind && !stage.emptied && (!frame || frame.scenario === told)) {
        // No picture until the GPU has caught up. What was asked of the camera in this frame is not lost.
        frameNow = frame;
        steer(view, dt);
        return;
      }
      stage.keep(since * 1000);
      show(frame, view, dt, since);
      since = 0;
    },
    pick(at, wanted) { const s = scene(); return s ? pickAt(s, at, wanted) : nothing(at); },
    pickToward(at, degrees, wanted) { const s = scene(); return s ? pickNext(s, at, degrees, wanted) : nothing(at); },
    project(target) { const s = scene(); return s ? placeOnScreen(s, target) : null; },
    projectCell(ground, x, y) {
      const def = map?.grounds[ground];
      return def ? screenOf(stage, def.at.x + (x + 0.5) * def.cell, 0, -def.at.y + (y + 0.5) * def.cell) : null;
    },
    bearing(target) {
      const at = frameNow ? placeOf(target, frameNow, rails) : null;
      return at ? wayTo(stage, at.x, at.y ?? 0, at.z) : null;
    },
    get quality() { return stage.picked; },
    setQuality: (level) => stage.setQuality(level),
    setDetail: (detail) => stage.setDetail(detail),
    resize: (w, h, r) => stage.resize(w, h, r),
    dispose() {
      earth?.dispose();
      survey.dispose();
      high.dispose();
      names.dispose();
      skies.dispose();
      print.dispose();
      world.dispose();
      sky.geometry.dispose();
      sky.material.dispose();
      stage.dispose();
    },
  };
}

/** What src/main.ts calls. */
export const createRenderer: CreateRenderer = (canvas) => createMap(canvas);
