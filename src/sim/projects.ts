// Building in the ledger. A project is served after everything else in its
// round, on what lay in its region's stores when the round opened. The planner
// replays this file, so what it foretells is what will be done.
import { roundOfYear } from '../shared/calendar';
import { tightestStretch } from '../shared/ground';
import type { BuildingId, GoodId, SkillId, StretchId, TrackId } from '../shared/ids';
import type { Quantity } from '../shared/terms';
import type { BuildingState, ProjectState, StallReason } from '../shared/works';
import { addStock, at, depotOf, F, ONE, type Ctx } from './base';
import { enterWork, openRuns, sendHome } from './build';
import { begun, buildWorksSnap, crewOf, effectsOf, expectedCrews, goesUp, homeOwed, regionOf, stagesOf, typeOf } from './buildings';
import { planRuns, setWeek, takeUp } from './close';
import { balanceRota } from './rota';
import { available, crewAt, draw, type RoundWork } from './round';
import { timetable } from './trains';

/** Whether a round of the year suits a stage. */
export const suits = (c: Ctx, season: readonly number[]): boolean => season.length === 0 || season.includes(roundOfYear(c.s.length, c.w.clock.round));
/** The next round in which a stage can be worked. */
function nextSuiting(c: Ctx, season: readonly number[]): number {
  let round = c.w.clock.round + 1;
  while (!season.includes(roundOfYear(c.s.length, round))) round += 1;
  return round;
}
const amountOf = (list: readonly Quantity[], good: GoodId): number => list.find((q) => q.good === good)?.amount ?? 0;
function put(list: Quantity[], good: GoodId, amount: number): Quantity[] {
  const rest = list.filter((q) => q.good !== good);
  const next = amountOf(list, good) + amount;
  return (next > 0 ? [...rest, { good, amount: F(next) }] : rest).sort((a, b) => a.good - b.good);
}

/** Whether a project is ready for the kit it waits for: at the stage that takes it, in its season, and running. */
export function atFitting(c: Ctx, p: ProjectState): boolean {
  const stage = stagesOf(c, p.what)[p.stage];
  return stage?.key === 'fitting' && suits(c, stage.season) && (p.status === 'building' || p.status === 'stalled') && !held(c, p);
}
/** Whether a piece of work puts back what was damaged. */
export const isRepair = (c: Ctx, p: Pick<ProjectState, 'what'>): boolean => p.what.kind === 'line' && at(c.s.map?.lineWorks ?? [], p.what.work).kind === 'repair';
/** After a Congress that agreed nothing, what has had no work and no goods may not begin. */
const held = (c: Ctx, p: ProjectState): boolean => c.w.commonRules.startsSuspended && !isRepair(c, p) && p.stage === 0 && p.done === 0 && p.delivered.length === 0;

function sameStallKind(a: StallReason | null, b: StallReason | null): boolean {
  if (a === b) return true;
  if (!a || !b || a.kind !== b.kind) return false;
  if (a.kind === 'goods' && b.kind === 'goods') return a.good === b.good;
  if (a.kind === 'kit' && b.kind === 'kit') return a.order === b.order;
  if (a.kind === 'season' && b.kind === 'season') return a.nextRound === b.nextRound;
  if (a.kind === 'crew' && b.kind === 'crew') return a.skill === b.skill;
  return true;
}

/** Works every project of the round, by region, rank and id. */
export function workProjects(c: Ctx, rw: RoundWork): void {
  const { works } = c.w;
  if (!works) return;
  const dirty = c.scope?.dirty ?? null;
  const list = works.projects.filter((p) => (p.status === 'building' || p.status === 'stalled') && (!dirty || dirty[regionOf(c, p.site)]))
    .sort((a, b) => regionOf(c, a.site) - regionOf(c, b.site) || a.rank - b.rank || a.id - b.id);
  for (const p of list) {
    const reason = advance(c, rw, p);
    const before = p.stalled;
    p.stalled = reason;
    p.status = reason ? 'stalled' : 'building';
    if (!reason) continue;
    c.trace?.stalls.push({ round: rw.round, project: p.id, reason });
    // The amount short changes from round to round; the reason is the same.
    if (!sameStallKind(before, reason)) c.ev.push({ type: 'constructionStalled', project: p.id, site: p.site, reason });
  }
}

/** One round of work on a project. Returns why it did not move, or null. */
function advance(c: Ctx, rw: RoundWork, p: ProjectState): StallReason | null {
  const region = regionOf(c, p.site);
  const stage = at(stagesOf(c, p.what), p.stage);
  const crew = crewAt(c, rw, p.id);
  p.shiftsLast = F(0);
  if (held(c, p)) return { kind: 'startsSuspended' };
  let missing: StallReason | null = null;
  for (const q of stage.goods) {
    const wants = q.amount - amountOf(p.delivered, q.good);
    const take = Math.min(wants, available(c, rw, region, q.good, false));
    if (take > 0) {
      draw(c, rw, region, q.good, take, 'free');
      p.delivered = put(p.delivered, q.good, take);
      c.ev.push({ type: 'goodsDelivered', project: p.id, site: p.site, good: q.good, amount: F(take) });
    }
    if (take < wants) missing ??= { kind: 'goods', good: q.good, short: F(wants - take) };
  }
  if (missing) return missing;
  if (stage.key === 'fitting' && goesUp(c, p)?.kit && p.kit === null) {
    const order = c.w.orders.find((o) => o.terms.kind === 'kit' && o.terms.project === p.id && o.status === 'running');
    return { kind: 'kit', order: order?.id ?? null };
  }
  if (!suits(c, stage.season)) return { kind: 'season', nextRound: nextSuiting(c, stage.season) };
  const need = crewOf(c, stage.shifts);
  let share = need.any === 0 ? ONE : Math.min(ONE, Math.ceil((crew.any * ONE) / need.any));
  let short: StallReason = { kind: 'crew', skill: null, short: F(Math.max(0, need.any - crew.any)) };
  need.trained.forEach((n, skill) => {
    if (n === 0) return;
    const met = Math.min(ONE, Math.ceil((at(crew.trained, skill) * ONE) / n));
    if (met >= share) return;
    share = met;
    short = { kind: 'crew', skill: skill as SkillId, short: F(n - at(crew.trained, skill)) };
  });
  if (share === 0) return short;
  p.shiftsLast = F(Math.min(need.any, crew.any));
  p.done = F(Math.min(stage.rounds * ONE, p.done + share));
  return null;
}

/** At the close: stages that are done give way to the next, and what is finished is in use when the round opens. */
export function finishWorks(c: Ctx, rw: RoundWork): void {
  const { s, w, scope } = c;
  const { works } = w;
  if (!works) return;
  const dirty = scope?.dirty ?? null;
  const changed = new Set<number>();
  let stretchChanged = false;
  let anyIdleChanged = false;
  for (const b of works.buildings) {
    if (dirty && !dirty[regionOf(c, b.site)]) continue;
    const next = idleNow(c, rw, b);
    if (b.idle !== next) { b.idle = next; anyIdleChanged = true; }
  }
  for (const p of [...works.projects]) {
    if (dirty && !dirty[regionOf(c, p.site)]) continue;
    const stages = stagesOf(c, p.what);
    const stage = at(stages, p.stage);
    if (!begun(p) || p.status === 'paused' || p.stalled !== null || p.done < stage.rounds * ONE) continue;
    for (const q of stage.goods) {
      p.delivered = put(p.delivered, q.good, -q.amount);
      p.used = put(p.used, q.good, q.amount);
    }
    p.stage += 1;
    p.done = F(0);
    if (p.stage < stages.length) {
      c.ev.push({ type: 'constructionStage', project: p.id, site: p.site, stage: p.stage });
      continue;
    }
    if (p.what.kind === 'line' && p.what.place.kind === 'stretch') {
      stretchChanged = true;
      if (scope) {
        scope.trainsDirty = true;
        const stDef = at(s.map!.stretches, p.what.place.stretch);
        scope.dirtyPaths[stDef.path] = 1;
      }
    }
    complete(c, p);
    changed.add(regionOf(c, p.site));
    c.trace?.finished.push({ round: w.clock.round, project: p.id });
  }
  if (!scope || stretchChanged || scope.trainsDirty) measureLines(c);
  for (const g of s.groups) {
    if (!g.comes) continue;
    if (dirty && !dirty[g.region]) continue;
    at(w.groups, g.id).here = F(expectedCrews(c, g.id, w.clock.round));
  }
  const prevSnap = c.snap;
  c.snap = (!anyIdleChanged && changed.size === 0 && rw.snap) ? rw.snap : buildWorksSnap(c, true, dirty);
  try {
    // A creche that shut, or that nobody staffed, leaves the children at home again; so does a kitchen its cooking.
    const owed = scope ? homeOwed(c, (g) => at(w.groups, g).week, null, false, undefined, scope.dirtyList) : homeOwed(c, (g) => at(w.groups, g).week, null);
    for (const x of owed) {
      const { week } = at(w.groups, x.group);
      const sex = at(s.groups, x.group).crews.women > 0 ? 'women' : 'men';
      const line = week.find((l) => l.sex === sex && l.kind === x.work && l.process === x.process);
      if (line) setWeek(c, x.group, week.map((l) => (l === line ? { ...l, shifts: F(l.shifts + x.shifts) } : l)));
      else setWeek(c, x.group, [...week, { sex, kind: x.work, site: null, process: x.process, shifts: F(x.shifts) }]);
    }
    if (scope && !scope.trainsDirty) {
      works.trains = scope.baseNextTrains;
    } else {
      works.trains = [];
      timetable(c);
    }
    if (!c.trace) return;
    // Nobody can set a rota for what does not stand yet, so a forecast staffs it from the work it ends.
    for (const region of changed) for (const m of balanceRota(c, at(s.regions, region).id)) setWeek(c, m.group, m.week);
  } finally {
    c.snap = prevSnap;
  }
}

/** Sets what each path can carry by its tightest stretch. */
export function measureLines(c: Ctx): void {
  const { s, w } = c;
  for (const path of s.paths) {
    const tight = tightestStretch(s, w.works?.stretches ?? [], path.id);
    const row = at(w.paths, path.id);
    const band = row.closedBy?.kind === 'band' ? s.bands.find((b) => b.holds === path.id)?.slotsClosed ?? 0 : 0;
    const slots = tight ? Math.max(0, tight.slots - band) : row.freightSlots;
    if (!tight || slots === row.freightSlots) continue;
    row.freightSlots = F(slots);
    c.ev.push({ type: 'pathCapacity', path: path.id, slots: row.freightSlots, tightest: tight.stretch });
  }
}

/** Why a building did nothing in the round just worked, or null. */
function idleNow(c: Ctx, rw: RoundWork, b: BuildingState): BuildingState['idle'] {
  if (b.use === null) return b.idle === 'comingDown' ? b.idle : 'shut';
  if (b.idle === 'comingDown') return b.idle;
  const { technique } = typeOf(c, b);
  const work = effectsOf(c, b).flatMap((e) => (e.kind === 'process' ? [e.process] : []));
  if (technique !== null && at(c.w.sites, b.site).technique === technique) work.push(...at(c.s.techniques, technique).processes.slice(0, 1).map((r) => r.process));
  for (const process of work) {
    const why = rw.still.get(`${b.site}:${process}`);
    if (why) return why;
  }
  return null;
}

/** Puts a finished piece of work into the world. */
function complete(c: Ctx, p: ProjectState): void {
  const { s, w } = c;
  const { works } = w;
  if (!works) return;
  const made: { building: BuildingId | null; track: TrackId | null; stretch: StretchId | null } = { building: null, track: null, stretch: null };
  const { what } = p;
  enterWork(c, 'workFinished', p.seat, what);
  works.projects = works.projects.filter((x) => x !== p);
  sendHome(c, p);
  for (const o of w.orders) if (o.terms.kind === 'kit' && o.terms.project === p.id && o.status !== 'ended') { const { project: _, ...rest } = o.terms; o.terms = rest; }
  for (const k of w.kits) if (k.project === p.id && k.id !== p.kit) delete k.project;
  const { round } = w.clock;
  if (what.kind === 'building') {
    const b: BuildingState = { id: works.nextIds.building as BuildingId, type: what.type, spot: what.spot, site: p.site, use: 0, builtRound: round, idle: null };
    works.nextIds.building += 1;
    works.buildings.push(b);
    made.building = b.id;
    takeUp(c, b.site);
    openRuns(c, b);
    if (effectsOf(c, b).some((e) => e.kind === 'loading')) moreHands(c, regionOf(c, b.site));
  } else if (what.kind === 'line') {
    if (what.place.kind === 'ground') {
      made.track = works.nextIds.track as TrackId;
      works.nextIds.track += 1;
      works.tracks.push({ id: made.track, work: what.work, spot: what.place.spot, builtRound: round });
      moreHands(c, regionOf(c, p.site));
    } else {
      const row = at(works.stretches, what.place.stretch);
      made.stretch = row.id;
      const { kind } = at(s.map?.lineWorks ?? [], what.work);
      if (kind === 'repair') {
        delete row.damage;
        c.ev.push({ type: 'stretchRepaired', stretch: row.id });
      } else if (kind === 'loop') row.loops += 1;
      else row.tracks = 2;
    }
  } else if (what.kind === 'demolish') {
    const b = works.buildings.find((x) => x.id === what.building);
    works.buildings = works.buildings.filter((x) => x !== b);
    if (b) {
      const type = typeOf(c, b);
      for (const q of type.salvage) addStock(w, depotOf(c, regionOf(c, b.site), q.good, b.site), q.good, q.amount);
      // The machine is worn out by being taken to pieces.
      const kit = type.technique === null ? undefined : w.kits.find((k) => k.site === b.site && k.technique === type.technique && k.status === 'inUse');
      if (kit) { kit.status = 'wornOut'; c.ev.push({ type: 'kitMoved', kit: kit.id, site: kit.site, status: 'wornOut' }); }
    }
  } else works.tracks = works.tracks.filter((x) => x.id !== what.track);
  c.ev.push({ type: 'constructionCompleted', project: p.id, site: p.site, ...made });
}

/** Where more can be loaded, the plan asks the loading gangs for as much as they could then move. */
function moreHands(c: Ctx, region: number): void {
  for (const site of at(c.ix.sitesOf, region)) planRuns(c, site, (process) => (at(c.s.processes, process).loads ? Number.MAX_SAFE_INTEGER / 2 : 0));
}
