// The trains of the open round. One drawn train stands for all the trains of
// its service. It moves by whole ticks of clock.progress, and every tick is
// worked, so the speed of the clock changes nothing. Whether a train is in
// before the round closes follows from the timetable alone; the ledger asks
// lateTrains and gets the answer the map will show.
//
// A stretch cannot hold more loads than it has slots: the ledger gives out the
// slots of a path by its tightest stretch before anything is loaded, so there
// is nothing to check for here.
import { TURNS_PER_ROUND } from '../shared/constants';
import type { OrderId, ServiceId } from '../shared/ids';
import type { Scenario } from '../shared/scenario';
import type { TrainState } from '../shared/works';
import { at, cloneWorldForReplay, F, ONE, routeOf, stopsOf, type Ctx, type JourneyLeg } from './base';
import { closures, isClosed } from './conditions';
import { workRound } from './round';

/** Map distance a train covers in a tick: the grain train's whole way takes a little under one window. */
const PACE = 150; // tuning
/** Ticks a train is drawn loading before it leaves, and unloading once it is in. */
const AT_PLATFORM = 40; // tuning

/** One stretch of a journey. */
type Leg = JourneyLeg;

function journey(c: Ctx, service: ServiceId): Leg[] {
  if (!at(c.w.services, service).route) return at(c.ix.defaultJourney, service);
  const stops = stopsOf(c, service);
  return routeOf(c, service).flatMap((path, i): Leg[] => {
    const forward = at(c.s.paths, path).ends[0] === stops[i];
    const along = at(c.ix.stretchesOfPath, path).map((x): Leg => {
      const w = Math.abs(x.at[0].x - x.at[1].x);
      const h = Math.abs(x.at[0].y - x.at[1].y);
      // Whole numbers only: the longer side and half the shorter one is near enough to the length.
      return { path, stretch: x.id, east: forward, ticks: Math.max(5, Math.floor((Math.max(w, h) + Math.floor(Math.min(w, h) / 2)) / PACE)) };
    });
    if (along.length === 0) return [{ path, stretch: null, east: forward, ticks: 20 }];
    return forward ? along : along.reverse();
  });
}
const windowOpens = (c: Ctx, service: ServiceId): number => Math.floor((TURNS_PER_ROUND * at(c.w.services, service).window) / c.s.rules.windows.length);

/** Whether a service has left this round, so that what it carries is fixed. */
export function gone(c: Ctx, service: ServiceId): boolean {
  const t = c.w.works?.trains.find((x) => x.service === service);
  return t !== undefined && t.status !== 'standing' && t.status !== 'loading';
}
/** Whether a service that stands idle has missed its window. */
export const hasWindowPassed = (c: Ctx, service: ServiceId): boolean =>
  c.w.works !== undefined && c.w.clock.phase === 'dispatch' && c.w.clock.progress > windowOpens(c, service);
/** Whether something an order sends has left this round. */
export const loadedOn = (c: Ctx, order: OrderId): boolean =>
  (c.w.works?.trains ?? []).some((t) => gone(c, t.service) && t.loads.some((l) => l.order === order && l.amount > 0));

/** Writes up the trains that have not left yet from the timetable as it stands. */
export function timetable(c: Ctx): void {
  const { works } = c.w;
  if (!works) return;
  const existing = works.trains.length > 0 ? new Map(works.trains.map((t) => [t.service, t])) : null;
  const out: TrainState[] = [];
  const isDispatch = c.w.clock.phase === 'dispatch';
  const progress = c.w.clock.progress;
  for (let i = 0; i < c.w.services.length; i += 1) {
    const v = c.w.services[i]!;
    const own = existing?.get(v.id);
    if (own && own.status !== 'standing' && own.status !== 'loading') { out.push(own); continue; }
    if (!v.runs) continue;
    const leavesAt = windowOpens(c, v.id);
    const travel = v.route ? journey(c, v.id).reduce((n, l) => n + l.ticks, 0) : at(c.ix.defaultJourneyTicks, v.id);
    const arrivesAt = leavesAt + travel;
    const loading = isDispatch && progress >= leavesAt - AT_PLATFORM;
    out.push({ service: v.id, status: loading ? 'loading' : 'standing', leavesAt, arrivesAt, path: null, stretch: null, along: F(0), behind: null, loads: [], seats: F(0) });
  }
  works.trains = out;
}

/** What keeps a train from going on to a stretch, or null when the way is clear. */
function blockedBy(c: Ctx, trains: readonly TrainState[], legs: ReadonlyMap<ServiceId, Leg[]>, t: TrainState, next: Leg): ServiceId | null {
  if (next.stretch === null) return null;
  const now = at(c.w.works?.stretches ?? [], next.stretch);
  if (now.tracks === 2) return null;
  const legNow = (o: TrainState) => legs.get(o.service)?.findIndex((l) => l.stretch === o.stretch && l.path === o.path) ?? -1;
  const meets = trains.filter((o) => {
    if (o === t || o.status !== 'running') return false;
    const own = legs.get(o.service) ?? [];
    const i = legNow(o);
    const on = own[i];
    if (on?.stretch === next.stretch) return on.east !== next.east;
    // A train that goes first is let through: the other one waits for it at the stretch before.
    const then = own[i + 1];
    return !at(c.w.services, t.service).priority && at(c.w.services, o.service).priority && then?.stretch === next.stretch && then.east !== next.east;
  });
  return meets.length > now.loops ? at(meets, 0).service : null;
}

/** One tick for every train. `leave` is asked what a train carries at the moment it goes. */
function tick(c: Ctx, tickNow: number, legs: ReadonlyMap<ServiceId, Leg[]>, leave: (t: TrainState) => void): void {
  const { w } = c;
  const trains = w.works?.trains ?? [];
  const order = [...trains].sort((a, b) => Number(at(w.services, b.service).priority) - Number(at(w.services, a.service).priority) || a.service - b.service);
  for (const t of order) {
    const own = legs.get(t.service) ?? [];
    const here = own.findIndex((l) => l.stretch === t.stretch && l.path === t.path);
    let next: Leg | undefined;
    if (t.status === 'standing' || t.status === 'loading') {
      if (tickNow <= t.leavesAt) {
        if (tickNow > t.leavesAt - AT_PLATFORM) t.status = 'loading';
        continue;
      }
      leave(t);
      next = own[0];
    } else if (t.status === 'running') {
      const leg = at(own, here);
      const ticks = Math.ceil((t.along * leg.ticks) / ONE) + 1;
      t.along = F(Math.min(ONE, Math.floor((ticks * ONE) / leg.ticks)));
      if (t.along < ONE) continue;
      next = own[here + 1];
      if (!next) {
        t.status = 'unloading';
        t.arrivesAt = tickNow;
        t.path = null;
        t.stretch = null;
        c.ev.push({ type: 'trainArrived', service: t.service, region: at(c.s.services, t.service).to });
        continue;
      }
    } else if (t.status === 'held') next = own[here + 1];
    else {
      if (t.status === 'unloading' && tickNow >= t.arrivesAt + AT_PLATFORM) t.status = 'arrived';
      continue;
    }
    if (!next) continue;
    const shut = next.stretch !== null && isClosed(c, next.stretch, tickNow);
    const blocker = shut ? null : blockedBy(c, trains, legs, t, next);
    if (shut || blocker !== null) {
      // It stands at the end of the stretch it came by, off the line that others need.
      if (t.status !== 'held') c.ev.push({ type: 'trainHeld', service: t.service, path: next.path, stretch: next.stretch, behind: blocker });
      t.status = 'held';
      t.behind = blocker;
      continue;
    }
    if (t.status === 'held') c.ev.push({ type: 'trainReleased', service: t.service, path: next.path });
    t.status = 'running';
    t.behind = null;
    t.path = next.path;
    t.stretch = next.stretch;
    t.along = F(0);
  }
}
const journeys = (c: Ctx): Map<ServiceId, Leg[]> => new Map((c.w.works?.trains ?? []).map((t) => [t.service, journey(c, t.service)]));
const running = (t: TrainState): boolean => t.status !== 'arrived' && t.status !== 'unloading';

/** What lateTrains has worked out before, by everything it depends on. A plan is replayed many times and its timetable seldom changes. */
const lateBefore = new WeakMap<Scenario, Map<string, ServiceId[]>>();

/** Key covering everything lateTrains depends on: dispatch phase, progress, services (runs/window/priority/route), stretches (tracks/loops), trains, and known stretch closures. */
function lateKey(c: Ctx): string {
  const { works, services, clock } = c.w;
  let k = `${clock.phase === 'dispatch' ? 1 : 0}:${clock.progress}|`;
  for (let i = 0; i < services.length; i += 1) {
    const v = services[i]!;
    k += `${v.runs ? 1 : 0},${v.window},${v.priority ? 1 : 0},${v.route ? v.route.join('.') : ''};`;
  }
  k += '|';
  for (let i = 0; i < works!.stretches.length; i += 1) {
    const x = works!.stretches[i]!;
    k += `${x.tracks},${x.loops};`;
  }
  k += '|';
  for (let i = 0; i < works!.trains.length; i += 1) {
    const t = works!.trains[i]!;
    k += `${t.service},${t.status},${t.leavesAt},${t.arrivesAt},${t.path ?? ''},${t.stretch ?? ''},${t.along};`;
  }
  const cl = closures(c);
  if (cl.length > 0) {
    k += '|';
    for (let i = 0; i < cl.length; i += 1) k += `${cl[i]!.join(',')};`;
  }
  return k;
}

/** Services that will not be in when the round closes, as the timetable stands. */
export function lateTrains(c: Ctx): ServiceId[] {
  const { works, services, clock } = c.w;
  if (!works) return [];
  let known = lateBefore.get(c.s);
  if (!known) lateBefore.set(c.s, known = new Map());
  const key = lateKey(c);
  const before = known.get(key);
  if (before) return [...before];
  const w = { ...c.w, works: { ...works, trains: works.trains.map((t) => ({ ...t, loads: t.loads.map((l) => ({ ...l })) })) }, services, clock };
  const d: Ctx = { ...c, w, ev: [] };
  timetable(d);
  const legs = journeys(d);
  for (let t = clock.progress + 1; t <= TURNS_PER_ROUND && w.works.trains.some(running); t += 1) tick(d, t, legs, () => {});
  const late = w.works.trains.filter(running).map((t) => t.service);
  if (known.size >= 256) known.clear();
  known.set(key, late);
  return [...late];
}

/** Moves the clock of an open round from one progress to the next, and the trains with it. */
export function runTrains(c: Ctx, from: number, to: number): void {
  const { works } = c.w;
  if (!works || to <= from) return;
  const legs = journeys(c);
  for (let t = from + 1; t <= to; t += 1) {
    const leaving: TrainState[] = [];
    tick(c, t, legs, (train) => leaving.push(train));
    if (leaving.length === 0) continue;
    // What it carries is what the ledger would load now: the round is worked on a copy and the copy thrown away.
    const w = cloneWorldForReplay(c.w, false);
    for (const x of w.works?.trains ?? []) if (leaving.some((l) => l.service === x.service)) x.status = 'loading';
    w.clock.progress = t - 1;
    const books = workRound({ s: c.s, ix: c.ix, w, ev: [], trace: null, bump: null });
    for (const train of leaving) {
      train.loads = books.manifest.filter((x) => x.service === train.service).map(({ service: _, ...x }) => x);
      const sum = (people: boolean) => F(train.loads.reduce((n, l) => n + ((l.good === c.ix.seats) === people ? l.amount : 0), 0));
      train.seats = sum(true);
      c.ev.push({ type: 'trainDeparted', service: train.service, region: at(c.s.services, train.service).from, freight: sum(false), seats: train.seats });
    }
  }
}
