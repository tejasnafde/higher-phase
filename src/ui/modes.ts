// What a press means on the map: looking, and the five things a player can
// have in the hand. Every one is entered from a menu or a panel and left with
// back, and none of them sends anything.
import { otherEnd } from './route';
import type { BuildingTypeId, LineWorkId, OrderId, ProjectId, ServiceId, StretchId } from '../shared/ids';
import type { Intent } from '../shared/input';
import type { News } from './news';
import type { CameraScale, MapMode, ScreenPoint, Target } from '../shared/view';
import type { TrackSpot, Turn } from '../shared/works';
import { alertsOf, pins, type Alarm } from './alerts';
import {
  buildGhost, cellPoint, checkDemolish, firstReason, firstSpot, firstStretch, groundUnder, heldLine, holdOf, lineGhost, midOf, nearSiding, nextSpot, ownStretches, sidingsFor, spotAround, standing, stretchTo, toward,
  type BuildRow,
} from './ground';
import { keeper, planned, setsTrains } from './look';
import { go, looking, openPanel, refuse, type Game, type Model, type Result } from './model';
import { asksTrains, sendBy } from './asks';
import { seatName } from './words';
import { trainsFor } from './views/kits';
import { lay } from './views/parts';

const HELD: Pick<Model, 'screen' | 'panels' | 'radial' | 'notice' | 'laid' | 'alert'> = { screen: 'map', panels: [], radial: null, notice: null, laid: null, alert: null };
const hasMap = (env: Game): boolean => env.scenario.map !== undefined && env.state.works !== undefined;
const noMap = 'Nothing can be built in this scenario.';

/** How far in the camera should be to see a thing. */
export const scaleFor = (t: Target): CameraScale => (['stretch', 'service', 'path', 'region', 'wagon', 'order', 'column', 'band'].includes(t.kind) ? 'region' : 'district');

// ---------------------------------------------------------------- the ways in

export function enterBuild(m: Model, env: Game, building: BuildingTypeId, at: ScreenPoint, plot: number | null = null): Result {
  if (!hasMap(env)) return refuse(m, noMap);
  const spot = firstSpot(env, m, building, at, plot as Parameters<typeof firstSpot>[4]);
  const mode = buildGhost(env, m, building, spot?.turn ?? 0, spot);
  const cursor = spot ? env.projectCell(spot.ground, holdOf(env, building, spot).x, holdOf(env, building, spot).y) : null;
  return { model: { ...m, ...HELD, mode, selection: null }, sound: 'paper', ...(cursor ? { cursor } : {}), ...(spot && !cursor ? { look: { target: { kind: 'region', region: env.scenario.map!.grounds[spot.ground]!.region }, scale: 'district' } } : {}) };
}
export function enterLine(m: Model, env: Game, work: LineWorkId, at: ScreenPoint, stretch: StretchId | null = null): Result {
  if (!hasMap(env)) return refuse(m, noMap);
  const def = env.scenario.map!.lineWorks[work]!;
  const base = { ...m, ...HELD, selection: null };
  if (def.kind !== 'siding') {
    const s = stretch ?? firstStretch(env, m, work);
    return { model: { ...base, mode: lineGhost(env, m, work, s === null ? null : { kind: 'stretch', stretch: s }) }, sound: 'paper', ...(s === null ? {} : { look: { target: { kind: 'stretch', stretch: s }, scale: 'region' } }) };
  }
  const ground = groundUnder(env, at);
  const here = env.pick(at, 'ground').cell;
  const g = env.scenario.map!.grounds[ground]!;
  const spot = nearSiding(env, m, work, ground, here ?? { x: Math.floor(g.rows[0]!.length / 2), y: Math.floor(g.rows.length / 2) }, def.minCells);
  const mid = midOf(spot);
  const cursor = env.projectCell(ground, mid.x, mid.y);
  return { model: { ...base, mode: heldLine(env, m, work, { kind: 'ground', spot }) }, sound: 'paper', ...(cursor ? { cursor } : {}) };
}
/** Takes a line of the build menu into the hand. */
export const take = (m: Model, env: Game, what: BuildRow['what'], at: ScreenPoint, plot: number | null = null): Result =>
  (what.kind === 'building' ? enterBuild(m, env, what.building, at, plot) : enterLine(m, env, what.work, at));

export function enterRoute(m: Model, env: Game, service: ServiceId): Result {
  if (!setsTrains(env) && !asksTrains(env)) return refuse(m, `${seatName(env, keeper(env))} sets the routes of trains.`);
  return { model: { ...m, ...HELD, mode: { kind: 'route', service, route: [], joins: false }, selection: { kind: 'service', service } }, sound: 'paper', look: { target: { kind: 'service', service }, scale: 'region' } };
}
export function enterDemolish(m: Model, env: Game, onto: Target | null = null): Result {
  if (!hasMap(env)) return refuse(m, noMap);
  const first = onto ?? standing(env, m)[0] ?? null;
  if (!first) return refuse(m, 'You have no building or siding here to take down.');
  const cursor = env.project(first);
  return { model: { ...m, ...HELD, mode: { kind: 'demolish', onto: first, allowed: checkDemolish(env, m, first) === null }, selection: null }, sound: 'paper', ...(cursor ? { cursor } : {}) };
}

/** Projects that a kit of an order could be fitted in: those that wait for its sort, and stand in the world already. */
export function kitProjects(env: Game, m: Model, order: OrderId): ProjectId[] {
  const o = env.state.orders.find((x) => x.id === order);
  const { works } = planned(env, m);
  if (o?.terms.kind !== 'kit' || !works) return [];
  const sort = o.terms.kitType;
  return works.projects.filter((p) => p.id < env.state.works!.nextIds.project && p.kit === null && p.what.kind === 'building' && env.scenario.map!.buildingTypes[p.what.type]!.kit?.kitType === sort).map((p) => p.id);
}
const kitGhost = (env: Game, m: Model, order: OrderId, onto: Target | null): Extract<MapMode, { kind: 'kit' }> =>
  ({ kind: 'kit', order, onto, allowed: onto?.kind === 'project' && kitProjects(env, m, order).includes(onto.project) });
export function enterKit(m: Model, env: Game, order: OrderId): Result {
  const o = env.state.orders.find((x) => x.id === order);
  if (o?.terms.kind !== 'kit') return { model: m };
  if (o.giver !== env.seat) return refuse(m, `${seatName(env, o.giver)} decides where this kit goes. You can appeal to the Congress.`);
  const first = kitProjects(env, m, order)[0];
  if (first === undefined) return refuse(m, 'No building site needs a kit yet.');
  const onto: Target = { kind: 'project', project: first };
  const cursor = env.project(onto);
  return { model: { ...m, ...HELD, mode: kitGhost(env, m, order, onto), selection: null }, sound: 'paper', ...(cursor ? { cursor } : { look: { target: onto, scale: 'district' as const } }) };
}

// --------------------------------------------------------------- selecting

/** Selects a thing and opens what belongs to it. */
export const select = (m: Model, t: Target): Result => ({ model: { ...looking(m), screen: 'map', selection: t, alert: null, panels: [{ kind: 'thing' }], notice: null }, sound: 'paper' });
/** Goes to an alert and opens its card. */
export function openAlarm(m: Model, a: Alarm): Result {
  return { model: { ...looking(m), screen: 'map', selection: a.at, alert: a.key, panels: [a.card ?? { kind: 'thing' }], notice: null }, sound: 'paper', look: { target: a.at, scale: scaleFor(a.at) } };
}

/** Goes to where a piece of news happened. */
export function openNews(m: Model, n: News): Result {
  const news = m.news.filter((x) => x !== n);
  if (!n.at && !n.panel) return go(m, { news });
  const map: Model = { ...looking(m), news, screen: 'map', held: null, selection: n.at, alert: null, panels: n.panel ? [n.panel] : [], notice: null };
  return { model: map, sound: 'paper', ...(n.at ? { look: { target: n.at, scale: scaleFor(n.at) } } : {}) };
}

/** Where a thing of the Congress stands on the ground. */
function placeOnMap(env: Game, t: Target): Target {
  if (t.kind !== 'order') return t;
  const o = env.state.orders.find((x) => x.id === t.order);
  if (!o) return t;
  if (o.terms.kind === 'kit') {
    const { project, site } = o.terms;
    if (project !== undefined && env.state.works?.projects.some((p) => p.id === project)) return { kind: 'project', project };
    return { kind: 'site', site: site ?? env.scenario.seats[o.giver]!.firstSite };
  }
  return 'from' in o.terms ? { kind: 'region', region: o.terms.from } : t;
}
/** Puts the hall aside to look at a place. The next press brings it back. */
export function showOnMap(m: Model, env: Game, t: Target): Result {
  const at = placeOnMap(env, t);
  return { model: { ...m, shown: at, notice: null }, sound: 'paper', look: { target: at, scale: scaleFor(at) } };
}

/** The next of some things in a direction. Where the map cannot place them, right and down go on, left and up go back. */
function jump(env: Game, from: ScreenPoint, degrees: number, all: readonly Target[], now: Target | null): { item: Target; at: ScreenPoint | null } | null {
  const seen = all.flatMap((item) => { const at = env.project(item); return at ? [{ item, at }] : []; });
  if (seen.length > 0) return toward(from, degrees, seen);
  const at = all.findIndex((t) => JSON.stringify(t) === JSON.stringify(now));
  const on = ((degrees % 360) + 360) % 360;
  const next = all[(at + (on >= 45 && on < 225 ? 1 : -1) + all.length) % all.length];
  return next ? { item: next, at: null } : null;
}

function looks(m: Model, env: Game, i: Intent, cursor: ScreenPoint): Result | null {
  switch (i.type) {
    case 'confirm': {
      const alarms = alertsOf(env);
      const on = alarms.find((a) => a.key === m.alert);
      if (on) return openAlarm(m, on);
      const t = m.selection ?? env.pick(cursor).target;
      return t ? select(m, t) : { model: m };
    }
    case 'inspect': { const t = env.pick(cursor).target ?? m.selection; return t ? select(m, t) : { model: m }; }
    case 'back': return go(m, { selection: null, alert: null, notice: null }, 'back');
    case 'pointerDown': { const t = env.pick(i.at).target; return t ? select(m, t) : go(m, { selection: null, alert: null }, 'back'); }
    case 'snapCursor': {
      const hit = env.pickToward(cursor, i.degrees);
      // A pin counts as a thing: the trouble is what a player looks for first.
      const pin = toward(cursor, i.degrees, pins(env, alertsOf(env)).map((p) => ({ at: p.at, item: p.alarm })));
      const far = (p: ScreenPoint): number => Math.hypot(p.x - cursor.x, p.y - cursor.y);
      if (pin && (hit.target === null || far(pin.at) <= far(hit.snap) + 1)) return { ...go(m, { selection: pin.item.at, alert: pin.item.key, notice: null }, 'move'), cursor: pin.at };
      return { ...go(m, { selection: hit.target ?? m.selection, alert: null, notice: null }, 'move'), cursor: hit.snap };
    }
    default: return null;
  }
}

// ----------------------------------------------------------- things in the hand

function builds(m: Model, env: Game, mode: Extract<MapMode, { kind: 'build' }>, i: Intent, cursor: ScreenPoint): Result | null {
  const { building } = mode;
  const hold = mode.spot ? holdOf(env, building, mode.spot) : null;
  switch (i.type) {
    case 'pointerMove': {
      const c = env.pick(i.at, 'ground').cell;
      const spot = c ? spotAround(env, building, mode.turn, c.ground, c) : null;
      if (JSON.stringify(spot) === JSON.stringify(mode.spot)) return { model: m };
      return { model: { ...m, mode: buildGhost(env, m, building, mode.turn, spot), notice: null } };
    }
    case 'snapCursor': {
      const from = mode.spot ?? firstSpot(env, m, building, cursor, null);
      if (!from) return { model: m };
      const spot = nextSpot(env, m, mode, from, i.degrees);
      const h = holdOf(env, building, spot);
      const to = env.projectCell(spot.ground, h.x, h.y);
      return { model: { ...m, mode: buildGhost(env, m, building, spot.turn, spot), notice: null }, sound: 'move', ...(to ? { cursor: to } : {}) };
    }
    case 'inspect': {
      const turn = ((mode.turn + 1) % 4) as Turn;
      const spot = mode.spot && hold ? spotAround(env, building, turn, mode.spot.ground, hold) : null;
      return { model: { ...m, mode: buildGhost(env, m, building, turn, spot), notice: null }, sound: 'move' };
    }
    case 'confirm': case 'pointerDown': {
      if (!mode.spot) return refuse(m, 'There is no ground under the cursor.');
      const ghost = buildGhost(env, m, building, mode.turn, mode.spot);
      if (ghost.reasons.length > 0) return refuse({ ...m, mode: ghost }, `${firstReason(env, m, mode.spot.ground, ghost.reasons)}.`);
      return openPanel(m, { kind: 'place', what: { kind: 'building', building, spot: mode.spot }, start: true, crews: [] });
    }
    default: return null;
  }
}

function lays(m: Model, env: Game, mode: Extract<MapMode, { kind: 'line' }>, i: Intent, cursor: ScreenPoint): Result | null {
  const { work } = mode;
  const def = env.scenario.map!.lineWorks[work]!;
  const put = (): Result => {
    const { place } = mode;
    if (!place) return refuse(m, def.kind === 'siding' ? 'There is no ground under the cursor.' : 'Point at a stretch of railway line.');
    // A press asks the simulation too, when it was not asked while the hand moved.
    const ghost = place.kind === 'ground' ? heldLine({ ...env, calm: true }, m, work, place) : lineGhost(env, m, work, place);
    if (ghost.reasons.length > 0) return refuse({ ...m, mode: ghost }, `${firstReason(env, m, place.kind === 'ground' ? place.spot.ground : null, ghost.reasons)}.`);
    return openPanel(m, { kind: 'place', what: { kind: 'line', work, place }, start: true, crews: [] });
  };
  if (def.kind !== 'siding') {
    const onto = (t: Target | null): Result | null => (t?.kind !== 'stretch' ? null : { model: { ...m, mode: lineGhost(env, m, work, { kind: 'stretch', stretch: t.stretch }), notice: null } });
    switch (i.type) {
      case 'pointerMove': return onto(env.pick(i.at, 'railway').target) ?? { model: m };
      case 'snapCursor': {
        const now: Target | null = mode.place?.kind === 'stretch' ? { kind: 'stretch', stretch: mode.place.stretch } : null;
        const hit = env.pickToward(cursor, i.degrees, 'railway');
        const there = hit.target?.kind === 'stretch' ? { item: hit.target, at: hit.snap } : jump(env, (now && env.project(now)) ?? cursor, i.degrees, ownStretches(env).map((stretch) => ({ kind: 'stretch', stretch })), now);
        const r = there ? onto(there.item) : null;
        return r ? { ...r, sound: 'move', ...(there!.at ? { cursor: there!.at } : {}) } : { model: m };
      }
      case 'confirm': case 'pointerDown': return put();
      default: return null;
    }
  }
  // A siding is held by its middle and lies where one fits, nearest to the cursor. One press lays it.
  const lines = (spot: TrackSpot | null): Model => ({ ...m, mode: heldLine(env, m, work, spot && { kind: 'ground', spot }), notice: null });
  const same = (a: TrackSpot | null, b: TrackSpot | null): boolean => JSON.stringify(a) === JSON.stringify(b);
  const spot = mode.place?.kind === 'ground' ? mode.place.spot : null;
  const length = spot?.length ?? def.minCells;
  const near = (at: ScreenPoint): TrackSpot | null => { const c = env.pick(at, 'ground').cell; return c ? nearSiding(env, m, work, c.ground, c, length) : null; };
  const held = (next: TrackSpot): Result => {
    const mid = midOf(next);
    const at = env.projectCell(next.ground, mid.x, mid.y);
    return { model: lines(next), sound: 'move', ...(at ? { cursor: at } : {}) };
  };
  switch (i.type) {
    case 'pointerMove': {
      if (!m.laid) { const to = near(i.at); return same(to, spot) ? { model: m } : { model: lines(to) }; }
      const c = env.pick(i.at, 'ground').cell;
      if (!c || c.ground !== m.laid.ground) return { model: m };
      const to = stretchTo(env, work, m.laid, c);
      return same(to, spot) ? { model: m } : { model: lines(to), sound: 'move' };
    }
    case 'snapCursor': {
      const from = spot ?? near(cursor);
      if (!from) return { model: m };
      const at = (s: TrackSpot): ScreenPoint => cellPoint(env, s.ground, midOf(s));
      const to = toward(at(from), i.degrees, sidingsFor(env, m, work, from.ground, length).filter((s) => !same(s, from)).map((s) => ({ at: at(s), item: s })));
      return to ? held(to.item) : { model: m };
    }
    // Longer by a step where a longer one fits, else the shortest again.
    case 'inspect': {
      if (!spot) return { model: m };
      const longer = sidingsFor(env, m, work, spot.ground, length + 1).length > 0 && length < def.maxCells;
      return held(nearSiding(env, m, work, spot.ground, midOf(spot), longer ? length + 1 : def.minCells));
    }
    case 'confirm': return put();
    // The button goes down on a siding that is whole already. Held and drawn, it gets longer; let go, it is laid.
    case 'pointerDown': {
      const to = near(i.at);
      const next = lines(to);
      if (!to || (next.mode.kind === 'line' && next.mode.reasons.length > 0)) return lays(next, env, next.mode as typeof mode, { type: 'confirm' }, cursor);
      return { model: { ...next, laid: to } };
    }
    case 'pointerUp': {
      if (!m.laid) return { model: m };
      const r = put();
      // Drawn out to where it may not lie: it springs back, and the reason stands.
      return mode.reasons.length > 0 ? { ...r, model: { ...r.model, mode: heldLine(env, m, work, { kind: 'ground', spot: m.laid }), laid: null } } : { ...r, model: { ...r.model, laid: null } };
    }
    case 'back': return m.laid ? { model: { ...lines(m.laid), laid: null }, sound: 'back' } : null;
    default: return null;
  }
}

function routes(m: Model, env: Game, mode: Extract<MapMode, { kind: 'route' }>, i: Intent, cursor: ScreenPoint): Result | null {
  const def = env.scenario.services[mode.service]!;
  const pathOf = (t: Target | null) => (t?.kind === 'path' ? t.path : t?.kind === 'stretch' ? env.scenario.map!.stretches[t.stretch]!.path : null);
  switch (i.type) {
    case 'snapCursor': {
      const hit = env.pickToward(cursor, i.degrees, 'railway');
      if (pathOf(hit.target) !== null) return { ...go(m, { selection: hit.target, notice: null }, 'move'), cursor: hit.snap };
      const to = jump(env, cursor, i.degrees, env.scenario.paths.map((p) => ({ kind: 'path', path: p.id })), m.selection);
      return to ? { ...go(m, { selection: to.item, notice: null }, 'move'), ...(to.at ? { cursor: to.at } : {}) } : { model: m };
    }
    case 'pointerMove': return { model: m };
    case 'confirm': case 'pointerDown': {
      const t = i.type === 'pointerDown' ? env.pick(i.at, 'railway').target : m.selection;
      const path = pathOf(t);
      if (mode.joins && (path === null || mode.route.includes(path))) {
        const r = sendBy(m, env, mode.service, mode.route);
        // An ask shows at once what it would do to others.
        return r.sound === 'refuse' ? r : { ...r, model: { ...looking(r.model), selection: { kind: 'service', service: mode.service }, panels: setsTrains(env) ? [] : [{ kind: 'thing' }] } };
      }
      if (path === null) return refuse(m, 'Point at a railway line.');
      if (mode.route.includes(path)) return refuse(m, 'The route already uses that line.');
      const from = otherEnd(env.scenario, def.from, mode.route);
      const to = from === null ? null : otherEnd(env.scenario, from, [path]);
      if (to === null) return refuse(m, `${env.scenario.paths[path]!.name} does not connect to the route so far.`);
      return go(m, { mode: { ...mode, route: [...mode.route, path], joins: to === def.to }, selection: t, notice: null });
    }
    case 'back': return mode.route.length > 0 ? go(m, { mode: { ...mode, route: mode.route.slice(0, -1), joins: false }, notice: null }, 'back') : null;
    default: return null;
  }
}

function fits(m: Model, env: Game, mode: Extract<MapMode, { kind: 'kit' | 'demolish' }>, i: Intent, cursor: ScreenPoint): Result | null {
  const at = (onto: Target | null): MapMode => (mode.kind === 'kit' ? kitGhost(env, m, mode.order, onto) : { kind: 'demolish', onto, allowed: checkDemolish(env, m, onto) === null });
  switch (i.type) {
    case 'pointerMove': {
      const onto = env.pick(i.at).target;
      return JSON.stringify(onto) === JSON.stringify(mode.onto) ? { model: m } : { model: { ...m, mode: at(onto), notice: null } };
    }
    case 'snapCursor': {
      const all: Target[] = mode.kind === 'kit' ? kitProjects(env, m, mode.order).map((project) => ({ kind: 'project', project })) : standing(env, m);
      const to = jump(env, cursor, i.degrees, all, mode.onto);
      return to ? { model: { ...m, mode: at(to.item), notice: null }, sound: 'move', ...(to.at ? { cursor: to.at } : {}) } : { model: m };
    }
    case 'confirm': case 'pointerDown': {
      const { onto } = mode;
      if (mode.kind === 'kit') {
        if (onto?.kind !== 'project' || !kitProjects(env, m, mode.order).includes(onto.project)) return refuse(m, 'Nothing here needs a kit.');
        const o = planned(env, m).orders.find((x) => x.id === mode.order)!;
        const p = planned(env, m).works!.projects.find((x) => x.id === onto.project)!;
        if (o.terms.kind !== 'kit' || p.what.kind !== 'building') return { model: m };
        const technique = env.scenario.map!.buildingTypes[p.what.type]!.technique;
        if (technique === null) return refuse(m, 'Nothing here needs a kit.');
        const r = lay(m, env, { type: 'setKit', order: mode.order, site: p.site, technique, way: o.terms.way, custody: o.terms.custody, service: trainsFor(env, o.giver, p.site)[0] ?? null, project: p.id }, 'In your draft: the kit goes here. No other place gets one this year.');
        return r.sound === 'refuse' ? r : { ...r, model: { ...looking(r.model), selection: onto } };
      }
      const why = checkDemolish(env, m, onto);
      if (why !== null || (onto?.kind !== 'building' && onto?.kind !== 'track')) return refuse(m, `${why ?? 'There is nothing here to take down'}.`);
      const r = lay(m, env, { type: 'demolish', what: onto }, 'In your draft: it is taken down. It stops working as soon as you send the draft.');
      return r.sound === 'refuse' ? r : { ...r, model: looking(r.model) };
    }
    default: return null;
  }
}

/** Answers an intent on the open map, or gives null when it means there what it means everywhere. */
export function onMap(m: Model, env: Game, i: Intent, cursor: ScreenPoint): Result | null {
  const { mode } = m;
  const r = mode.kind === 'inspect' ? looks(m, env, i, cursor) : mode.kind === 'build' ? builds(m, env, mode, i, cursor) : mode.kind === 'line' ? lays(m, env, mode, i, cursor)
    : mode.kind === 'route' ? routes(m, env, mode, i, cursor) : fits(m, env, mode, i, cursor);
  if (r) return r;
  if (i.type === 'back') return { model: { ...looking(m), notice: null }, sound: 'back' };
  return null;
}
/** Says again whether a ghost still fits: something may have been built there since. */
export function lookAgain(m: Model, env: Game): Model {
  const { mode } = m;
  if (mode.kind === 'build') return { ...m, mode: buildGhost(env, m, mode.building, mode.turn, mode.spot) };
  if (mode.kind === 'line') return { ...m, mode: heldLine(env, m, mode.work, mode.place) };
  if (mode.kind === 'kit') return { ...m, mode: kitGhost(env, m, mode.order, mode.onto) };
  if (mode.kind === 'demolish') return { ...m, mode: { ...mode, allowed: checkDemolish(env, m, mode.onto) === null } };
  return m;
}
