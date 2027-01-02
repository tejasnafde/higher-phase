// Building: every BuildAct, worked or refused before anything has changed. A
// draft on the desk and the world itself run through the same function.
import type { BuildAct, ProjectCrew, RefusalReason } from '../shared/commands';
import { checkBuilding, checkLineWork, needsTrack } from '../shared/ground';
import type { PathId, SeatId, ServiceId, SiteId } from '../shared/ids';
import type { RotaLine } from '../shared/terms';
import type { BuildingState, LinePlace, ProjectState, TrackSpot, Turn, WorksState, WorkWhat } from '../shared/works';
import { addStock, at, F, leads, minute, ONE, routeOf, stopsAlong, stopsOf, type Ctx } from './base';
import { begun, effectsOf, goesUp, placeOf, railGangs, regionOf, stagesOf, typeOf } from './buildings';
import { isAmount, isRound, known } from './check';
import { planRuns, setWeek, takeUp, useTechnique } from './close';
import { textOf } from './codec';
import { restaff, setRota } from './planning';
import { gone, hasWindowPassed } from './trains';

/** A region's builders can keep an eye on so many sites, surveys included. */
const MOST_PROJECTS = 40;
const MOST_ASKS = 20;

/** Notes in the minutes what was done, and on whose land. */
export function enterWork(c: Ctx, kind: 'workBegun' | 'workFinished' | 'workGivenUp', seat: SeatId, what: WorkWhat): void {
  const { site, plot } = placeOf(c, what);
  minute(c, seat, { kind, site, work: what, landOf: plot?.holder.group ?? null });
}

/** Begins a project, or goes on with it. A building that comes down does nothing from now on. */
function start(c: Ctx, p: ProjectState): void {
  const first = !begun(p);
  p.status = 'building';
  c.ev.push({ type: 'constructionStarted', project: p.id, site: p.site });
  if (!first) return;
  enterWork(c, 'workBegun', p.seat, p.what);
  if (p.what.kind !== 'demolish') return;
  const { building } = p.what;
  const b = c.w.works?.buildings.find((x) => x.id === building);
  if (!b) return;
  b.idle = 'comingDown';
  putBack(c, b);
}

/** A building that no longer works takes its card out of use, and the site goes back to what it opened with. */
function putBack(c: Ctx, b: BuildingState): void {
  const { technique } = typeOf(c, b);
  if (technique !== null && at(c.w.sites, b.site).technique === technique) useTechnique(c, b.site, at(c.s.sites, b.site).openingTechnique);
}

/** Takes the rota lines that name a project off every week. */
export function sendHome(c: Ctx, p: ProjectState): void {
  for (const g of c.w.groups) if (g.week.some((l) => l.project === p.id)) setWeek(c, g.id, g.week.filter((l) => l.project !== p.id));
}

function assign(c: Ctx, seat: SeatId, p: ProjectState, crew: ProjectCrew): RefusalReason | null {
  if (!known(c.s.groups, crew.group)) return 'unknownId';
  if (at(c.s.groups, crew.group).region !== regionOf(c, p.site) && !railGangs(c, crew.group, p)) return 'notPossible';
  if (!isAmount(crew.shifts)) return 'badAmount';
  const line: RotaLine = { sex: crew.sex, kind: 'assigned', site: p.site, process: null, shifts: crew.shifts, project: p.id };
  const week = at(c.w.groups, crew.group).week.filter((l) => l.project !== p.id || l.sex !== crew.sex);
  return setRota(c, seat, { type: 'setRota', group: crew.group, week: [...week, line] });
}

/** Marks out a piece of work that may be placed. If its crews cannot be put on it, nothing has happened. */
function place(c: Ctx, works: WorksState, seat: SeatId, what: WorkWhat, begin: boolean, crews: readonly ProjectCrew[]): RefusalReason | null {
  const { site } = placeOf(c, what);
  const region = regionOf(c, site);
  if (works.projects.filter((p) => regionOf(c, p.site) === region).length >= MOST_PROJECTS || crews.length > 2 * c.s.groups.length) return 'limitReached';
  const p: ProjectState = {
    id: works.nextIds.project as ProjectState['id'], what, site, seat, placedRound: c.w.clock.round, status: 'surveyed', stage: 0, done: F(0),
    delivered: [], used: [], kit: null, shiftsLast: F(0), rank: 1, stalled: null, readyRound: null, asks: [],
  };
  const weeks = crews.map((x) => ({ group: x.group, week: c.w.groups[x.group]?.week }));
  const events = c.ev.length;
  works.nextIds.project += 1;
  works.projects.push(p);
  for (const crew of crews) {
    const no = assign(c, seat, p, crew);
    if (no === null) continue;
    for (const x of weeks) if (x.week) setWeek(c, x.group, x.week);
    c.ev.length = events;
    works.projects.pop();
    works.nextIds.project -= 1;
    return no;
  }
  c.ev.push({ type: 'projectPlaced', project: p.id, site, seat, what });
  if (begin) start(c, p);
  return null;
}

const wholes = (...n: readonly unknown[]): boolean => n.every((x) => Number.isSafeInteger(x));
const isTurn = (n: unknown): n is Turn => n === 0 || n === 1 || n === 2 || n === 3;

/** Why a service cannot run by these paths, or null when it can. */
export function badRoute({ s }: Ctx, service: ServiceId, route: readonly PathId[]): RefusalReason | null {
  const def = at(s.services, service);
  if (route.length === 0 || route.length > s.paths.length || new Set(route).size !== route.length) return 'notPossible';
  if (!route.every((p) => known(s.paths, p))) return 'unknownId';
  const stops = stopsAlong(s, def.from, route);
  return !stops || stops[stops.length - 1] !== def.to || new Set(stops).size !== stops.length ? 'notPossible' : null;
}

/** Works one building act. */
export function applyBuild(c: Ctx, seat: SeatId, a: BuildAct): RefusalReason | null {
  const { s, w } = c;
  const { works } = w;
  if (!works || !s.map) return 'notPossible';
  const own = (site: SiteId) => leads(w, seat, regionOf(c, site));
  const find = (): ProjectState | RefusalReason => {
    const p = works.projects.find((x) => 'project' in a && x.id === a.project);
    return !p ? 'unknownId' : own(p.site) ? p : 'notYourSeat';
  };
  switch (a.type) {
    case 'placeBuilding': {
      const { ground, x, y, turn } = a.spot;
      if (!known(s.map.buildingTypes, a.building) || !known(s.map.grounds, ground)) return 'unknownId';
      if (!wholes(x, y) || !isTurn(turn)) return 'badAmount';
      const spot = { ground, x: x + 0, y: y + 0, turn };
      if (checkBuilding(s, w, seat, a.building, spot).length > 0) return 'badGround';
      return place(c, works, seat, { kind: 'building', type: a.building, spot }, a.start === true, a.crews);
    }
    case 'placeLineWork': {
      if (!known(s.map.lineWorks, a.work)) return 'unknownId';
      let where: LinePlace;
      if (a.place.kind === 'ground') {
        const { ground, x, y, turn, length } = a.place.spot;
        if (!known(s.map.grounds, ground)) return 'unknownId';
        if (!wholes(x, y, length) || !isTurn(turn)) return 'badAmount';
        const spot: TrackSpot = { ground, x: x + 0, y: y + 0, turn, length };
        where = { kind: 'ground', spot };
      } else {
        if (!known(s.map.stretches, a.place.stretch)) return 'unknownId';
        where = { kind: 'stretch', stretch: a.place.stretch };
      }
      if (checkLineWork(s, w, seat, a.work, where).length > 0) return 'badGround';
      return place(c, works, seat, { kind: 'line', work: a.work, place: where }, a.start === true, a.crews);
    }
    case 'startProject': {
      const p = find();
      if (typeof p === 'string') return p;
      if (p.status !== 'surveyed' && p.status !== 'paused') return 'notPossible';
      if (p.status === 'surveyed' && w.commonRules.startsSuspended) return 'startsSuspended';
      start(c, p);
      return null;
    }
    case 'pauseProject': {
      const p = find();
      if (typeof p === 'string') return p;
      if (p.status !== 'building' && p.status !== 'stalled') return 'notPossible';
      p.status = 'paused';
      p.stalled = null;
      c.ev.push({ type: 'constructionPaused', project: p.id, site: p.site });
      return null;
    }
    case 'cancelProject': {
      const p = find();
      if (typeof p === 'string') return p;
      for (const q of p.delivered) addStock(w, p.site, q.good, q.amount);
      if (begun(p)) enterWork(c, 'workGivenUp', seat, p.what);
      works.projects = works.projects.filter((x) => x !== p);
      sendHome(c, p);
      for (const k of w.kits) {
        if (k.project !== p.id) continue;
        delete k.project;
        // A kit half fitted is taken out again and goes to the store of the site.
        if (k.id !== p.kit) continue;
        k.status = 'inStore';
        k.technique = null;
        k.readyRound = null;
        addStock(w, k.site, at(s.kitTypes, k.kitType).good, ONE);
      }
      for (const o of w.orders) if (o.terms.kind === 'kit' && o.terms.project === p.id) { const { project: _, ...rest } = o.terms; o.terms = rest; }
      if (p.what.kind === 'demolish' && begun(p)) {
        const { building } = p.what;
        const b = works.buildings.find((x) => x.id === building);
        if (b) { b.idle = b.use === null ? 'shut' : null; takeUp(c, b.site); }
      }
      c.ev.push({ type: 'projectCancelled', project: p.id, site: p.site });
      return null;
    }
    case 'demolish': {
      const t = a.what;
      if (t.kind === 'building') {
        const b = works.buildings.find((x) => x.id === t.building);
        if (!b) return 'unknownId';
        if (!own(b.site)) return 'notYourSeat';
        if (works.projects.some((p) => p.what.kind === 'demolish' && p.what.building === b.id)) return 'notPossible';
        if (w.commonRules.startsSuspended) return 'startsSuspended';
        return place(c, works, seat, { kind: 'demolish', building: b.id }, true, []);
      }
      const track = works.tracks.find((x) => x.id === t.track);
      if (!track) return 'unknownId';
      const what: WorkWhat = { kind: 'lift', track: track.id };
      if (!own(placeOf(c, what).site)) return 'notYourSeat';
      if (works.projects.some((p) => p.what.kind === 'lift' && p.what.track === track.id) || needsTrack(s, works, track.id)) return 'notPossible';
      if (w.commonRules.startsSuspended) return 'startsSuspended';
      return place(c, works, seat, what, true, []);
    }
    case 'rankProject': {
      const p = find();
      if (typeof p === 'string') return p;
      if (!isRound(a.rank)) return 'badAmount';
      p.rank = a.rank + 0;
      return null;
    }
    case 'assignCrews': {
      const p = find();
      if (typeof p !== 'string') return assign(c, seat, p, a);
      // The gangs of the line go where track is laid, in whosever district it is. Those who lead them send them.
      const there = works.projects.find((x) => x.id === a.project);
      return there && known(s.groups, a.group) && railGangs(c, a.group, there) ? assign(c, seat, there, a) : p;
    }
    case 'setBuildingUse': {
      const b = works.buildings.find((x) => x.id === a.building);
      if (!b) return 'unknownId';
      if (!own(b.site)) return 'notYourSeat';
      if (a.use !== null && !known(typeOf(c, b).uses, a.use)) return 'unknownId';
      if (b.use === a.use || b.idle === 'comingDown') return 'notPossible';
      const shut = b.use === null;
      b.use = a.use;
      b.idle = a.use === null ? 'shut' : null;
      if (a.use === null) putBack(c, b);
      else if (shut) takeUp(c, b.site);
      openRuns(c, b);
      restaff(c, regionOf(c, b.site));
      c.ev.push({ type: 'buildingUse', building: b.id, site: b.site, use: b.use });
      return null;
    }
    case 'setRoute': {
      if (!known(s.services, a.service)) return 'unknownId';
      if (s.timetable === undefined ? !stopsOf(c, a.service).some((r) => leads(w, seat, r)) : seat !== s.timetable) return 'notYourSeat';
      const def = at(s.services, a.service);
      const wrong = badRoute(c, a.service, a.route);
      if (wrong) return wrong;
      if (gone(c, a.service) || hasWindowPassed(c, a.service)) return 'trainGone';
      if (textOf(a.route) === textOf(routeOf(c, a.service))) return 'notPossible';
      const row = at(w.services, a.service);
      if (textOf(a.route) === textOf(def.route)) delete row.route;
      else row.route = [...a.route];
      c.ev.push({ type: 'trainRerouted', service: a.service, route: [...a.route] });
      return null;
    }
    case 'askForGoods': {
      const p = find();
      if (typeof p === 'string') return p;
      if (!known(s.seats, a.from) || !known(s.goods, a.good)) return 'unknownId';
      const kit = goesUp(c, p)?.kit;
      const needs = stagesOf(c, p.what).slice(p.stage).some((x) => x.goods.some((q) => q.good === a.good && q.amount > 0))
        || (kit && p.kit === null && at(s.kitTypes, kit.kitType).good === a.good);
      if (a.from === seat || !needs) return 'notPossible';
      if (!isAmount(a.amount) || a.amount === 0) return 'badAmount';
      const others = p.asks.filter((x) => x.seat !== a.from || x.good !== a.good);
      if (others.length >= MOST_ASKS) return 'limitReached';
      p.asks = [...others, { seat: a.from, good: a.good, amount: a.amount, round: w.clock.round }];
      c.ev.push({ type: 'goodsAsked', project: p.id, by: seat, seat: a.from, good: a.good, amount: a.amount });
      return null;
    }
  }
}

/** Puts the work a building brings into the plan of its site, at the most it can do. */
export function openRuns(c: Ctx, b: BuildingState): void {
  const extra = new Map(effectsOf(c, b).flatMap((e) => (e.kind === 'process' ? [[e.process, e.runs] as const] : [])));
  planRuns(c, b.site, (process) => extra.get(process) ?? 0);
}
