// Bots that build. A delegation takes the first card on its desk that something
// on its own ground would answer, tries what the card offers on a copy, and
// begins the best of it: one new project a round, none that it cannot staff.
// When no card asks for anything it looks to its own people's weeks and water.
import type { BuildAct, PlanningAct, ProjectCrew } from '../shared/commands';
import { checkLineWork, loadingOf, plotAt, tightestStretch, validSpots } from '../shared/ground';
import type { BuildingTypeId, DraftId, GoodId, LineWorkId, PathId, RegionId, StockId, StretchId } from '../shared/ids';
import type { Scenario, ShiftNeed } from '../shared/scenario';
import type { ShortageCard, SowingReason } from '../shared/state';
import type { KitValue } from '../shared/sim';
import type { DeliveryTerms, Sex } from '../shared/terms';
import type { ProjectState, StageDef, TrackSpot } from '../shared/works';
import { addStock, at, depotOf, F, legsOf, longestWeek, ONE, recipesAt, routeOf, stockIn, type Ctx } from './base';
import { buildsFor, crewOf, goesUp, groundIn, mapOf, regionOf, stagesOf, waitingFor } from './buildings';
import { averageOpeningWeek } from '../shared/opening';
import { badYear } from './conditions';
import { isRepair, suits } from './projects';
import { lateTrains } from './trains';
import { setWeek } from './close';
import { Desk, firstDifference, roomOn, trainFor, type Judged } from './desk';
import { comparisonOf, missedIn, replay, type Replay } from './planner';
import { applyPlanning } from './planning';
import { balanceRota, siteNeeds } from './rota';

type Place = Extract<BuildAct, { type: 'placeBuilding' | 'placeLineWork' }>;
/** Something to begin: what is done now, and for a siding the building that it is laid for. */
interface Plan { act: Place; then: Place | null }

/** Plots tried for each thing that could be put up. Two spots in one plot do the same, so the first of each is enough. */
const PLOTS = 3;

/** Works a round's building for a delegation. Says whether anybody was sent to a new place. */
export function build(d: Desk): boolean {
  const { works, commonRules } = d.w;
  if (!works) return false;
  const before = d.acts.length;
  mend(d);
  staff(d);
  dispatch(d);
  makeRoom(d);
  ask(d);
  answerAsks(d);
  // A delegation plans more than once in a round, but begins one thing in it.
  if (!commonRules.startsSuspended && !works.projects.some((p) => p.seat === d.seat && p.placedRound === d.w.clock.round)) begin(d);
  return d.acts.length > before;
}

const own = (d: Desk): ProjectState[] => (d.w.works?.projects ?? []).filter((p) => d.regions.includes(regionOf(d.c, p.site)));

/** Sends gangs at once to every stretch that has been damaged. It is not a new thing begun: the line was whole before. */
function mend(d: Desk): void {
  const repair = mapOf(d.c).lineWorks.find((x) => x.kind === 'repair');
  if (!repair) return;
  for (const x of d.w.works?.stretches ?? []) {
    const plan = x.damage ? onStretch(d, repair.id, x.id).map((p) => crewed(d, p) ?? p)[0] : undefined;
    if (plan) d.plan(plan.act);
  }
}

/** Every way between two regions that passes no place twice. */
function waysBetween(s: Scenario, from: RegionId, to: RegionId, been: readonly RegionId[] = [from]): PathId[][] {
  if (from === to) return [[]];
  return s.paths.flatMap((p) => {
    const next = p.ends[0] === from ? p.ends[1] : p.ends[1] === from ? p.ends[0] : null;
    return next === null || been.includes(next) ? [] : waysBetween(s, next, to, [...been, next]).map((rest) => [p.id, ...rest]);
  });
}

/** Keeps the timetable: a train that would be late, or finds its line cut, goes another way, and comes back when it can. */
function dispatch(d: Desk): void {
  const { s } = d;
  if (s.timetable !== d.seat) return;
  for (const v of s.services) {
    const now = at(d.w.services, v.id);
    const cut = routeOf(d.c, v.id).some((p) => (d.w.works?.stretches ?? []).some((x) => x.damage && at(mapOf(d.c).stretches, x.id).path === p));
    if (!now.runs || v.freightSlots === 0 || (now.route === undefined && !cut && !lateTrains(d.c).includes(v.id))) continue;
    const seen = [null, ...waysBetween(s, v.from, v.to)].flatMap((route) => {
      const trial = new Desk(d.w, s, d.seat);
      if (route && !trial.plan({ type: 'setRoute', service: v.id, route })) return [];
      // ponytail: what people miss over the rounds ahead, then trains late today, then the usual way; no windows are tried.
      return [{ route, cost: [missedIn(trial.replay().trace), lateTrains(trial.c).length, trial.w.services[v.id]?.route === undefined ? 0 : 1] }];
    });
    const by = (a: number[], b: number[]) => a.map((n, i) => n - at(b, i)).find((n) => n !== 0) ?? 0;
    const best = [...seen].sort((a, b) => by(a.cost, b.cost))[0];
    if (best?.route && by(best.cost, at(seen, 0).cost) < 0) d.plan({ type: 'setRoute', service: v.id, route: best.route });
  }
}

// Keeping what is begun moving.

/** Crews for a stage from the shortest week that can take them: nobody's gets longer than the longest on the line, except for the one round of a repair. */
function crewFor(d: Desk, region: RegionId, shifts: readonly ShiftNeed[], repair = false): ProjectCrew[] | null {
  const { c, s, w } = d;
  const need = crewOf(c, shifts).any;
  if (need === 0) return [];
  const groups = at(c.ix.groupsOf, region).filter((g) => !at(s.groups, g).comes);
  const week = (g: (typeof groups)[number], sex: Sex) => Math.floor((at(w.groups, g).week.reduce((n, l) => n + (l.sex === sex ? l.shifts : 0), 0) * ONE) / at(s.groups, g).crews[sex]);
  const people = groups.flatMap((group) => (['women', 'men'] as const).filter((sex) => at(s.groups, group).crews[sex] > 0).map((sex) => ({ group, sex })));
  const longest = longestWeek(w).perCrew;
  const average = averageOpeningWeek(s);
  const best = people.map((p) => ({ ...p, after: week(p.group, p.sex) + Math.ceil((need * ONE) / at(s.groups, p.group).crews[p.sex]) }))
    .filter((p) => repair || p.after <= longest).sort((a, b) => Number(a.after > average) - Number(b.after > average) || a.after - b.after || a.group - b.group)[0];
  return best ? [{ group: best.group, sex: best.sex, shifts: F(need) }] : null;
}

/** Sends to each project the crews its present stage needs, and home while it waits for its season or its kit. */
function staff(d: Desk): void {
  // What is not finished when the last round opens never opens, and the weeks of that round are counted.
  const over = d.s.length.years !== null && d.w.clock.round >= d.s.length.years * d.s.length.roundsPerYear - 1;
  for (const p of own(d)) {
    if (p.status !== 'building' && p.status !== 'stalled') continue;
    const stage = at(stagesOf(d.c, p.what), p.stage);
    // The fitter who travels with a kit does the fitting.
    const all = over || stage.key === 'fitting' || !suits(d.c, stage.season) ? 0 : crewOf(d.c, stage.shifts).any;
    // Gangs that others have sent stay, and this council makes up the rest.
    const [lines, sent] = [true, false].map((mine) => d.w.groups.filter((g) => d.regions.includes(at(d.s.groups, g.id).region) === mine).flatMap((g) => g.week.filter((l) => l.project === p.id).map((l) => ({ group: g.id, sex: l.sex, shifts: l.shifts })))) as [ProjectCrew[], ProjectCrew[]];
    const need = Math.max(0, all - sent.reduce((n, l) => n + l.shifts, 0));
    if (lines.reduce((n, l) => n + l.shifts, 0) === need) continue;
    for (const l of lines) d.plan({ type: 'assignCrews', project: p.id, group: l.group, sex: l.sex, shifts: F(0) });
    const crew = need > 0 ? crewFor(d, regionOf(d.c, p.site), [{ kind: 'assigned', skill: null, shifts: F(need) }], isRepair(d.c, p)) : null;
    for (const x of crew ?? []) d.plan({ type: 'assignCrews', project: p.id, ...x });
  }
}

/** The largest delivery of a round of the year, cut so that what is coming can be taken off its train where hands are few. */
function heldBack(c: Ctx, region: RegionId, place: number, coming: number): Extract<PlanningAct, { type: 'setOrder' }> | null {
  const ground = groundIn(c, region);
  if (ground === null || !c.w.works) return null;
  const sent = c.w.orders.flatMap((o) => (o.status === 'running' && o.terms.kind === 'delivery' && o.terms.from === region ? [{ order: o.id, terms: o.terms, n: at(o.terms.byRound, place) }] : []));
  const most = sent.sort((a, b) => b.n - a.n || a.order - b.order)[0];
  const room = loadingOf(c.s, c.w.works, ground);
  const over = sent.reduce((n, x) => n + x.n, 0) + coming - room;
  if (!most || coming === 0 || over <= 0 || most.n < over) return null;
  const less = most.n - over;
  return { type: 'setOrder', order: most.order, terms: { ...most.terms, byRound: most.terms.byRound.map((n, i) => (i === place ? F(less) : n)) } };
}
/** What people go without because of an act, over the rounds played ahead: a machine that comes sooner is worth a lean round. */
function cost(d: Desk, act: PlanningAct): number {
  const missed = (then: PlanningAct | null) => missedIn(replay(d.w, d.s, (c) => {
    if (then) applyPlanning(c, d.seat, then);
    for (const p of [...(c.w.works?.projects ?? [])]) {
      if (p.kit === null && goesUp(c, p)?.kit && !c.w.orders.some((o) => o.status === 'running' && o.terms.kind === 'kit' && o.terms.site === p.site)) promise(c, p);
    }
  }).trace);
  return missed(act) - missed(null);
}
/** Holds grain back in the round a kit or goods for a building are due at home, when hands are too few for both. */
function makeRoom(d: Desk): void {
  const { round } = d.w.clock;
  const place = round % d.s.length.roundsPerYear;
  for (const region of d.regions) {
    const due = d.w.orders.filter((o) => o.status === 'running' && o.firstRound === round && o.lastRound === round);
    const kits = due.filter((o) => o.terms.kind === 'kit' && o.terms.site !== null && o.terms.service !== null && regionOf(d.c, o.terms.site) === region).length * ONE;
    const goods = due.reduce<number>((n, o) => n + (o.terms.kind === 'delivery' && o.terms.to === region ? at(o.terms.byRound, place) : 0), 0);
    const act = heldBack(d.c, region, place, kits + goods);
    if (!act) continue;
    // A kit was weighed when the building was begun. A building can wait a round for its goods; people cannot wait for theirs.
    const costs = kits > 0 ? 0 : cost(d, act);
    if (costs <= 0) d.plan(act);
  }
}

/** Goods the stages still to come want and the region has not got. */
function lacking(c: Ctx, region: RegionId, stages: readonly StageDef[], delivered: ProjectState['delivered'] = []): { good: GoodId; amount: number }[] {
  const wants = new Map<GoodId, number>();
  for (const q of stages.flatMap((x) => x.goods)) wants.set(q.good, (wants.get(q.good) ?? 0) + q.amount);
  return [...wants].map(([good, n]) => ({ good, amount: n - (delivered.find((q) => q.good === good)?.amount ?? 0) - stockIn(c, region, good) }))
    .filter((x) => x.amount > 0 && !makes(c, region, x.good)).sort((a, b) => a.good - b.good);
}
const makes = (c: Ctx, region: RegionId, good: GoodId): boolean => at(c.ix.sitesOf, region).some((x) => at(c.s.sites, x).capacity.some((r) => at(c.s.processes, r.process).outputs.some((o) => o.good === good)));
/** The first other region that has a good or makes it, and a train from there. */
function sender(c: Ctx, to: RegionId, good: GoodId, amount: number): { region: RegionId; service: DeliveryTerms['service'] } | null {
  for (const r of c.s.regions) {
    if (r.id === to || (!makes(c, r.id, good) && stockIn(c, r.id, good) < amount)) continue;
    const service = c.s.services.find((v) => v.freightSlots > 0 && at(c.w.services, v.id).runs && legsOf(c, v.id, r.id, to) !== null);
    if (service) return { region: r.id, service: service.id };
  }
  return null;
}

/** Asks for what a project will want and its own region cannot give. */
function ask(d: Desk): void {
  for (const p of own(d)) {
    for (const x of lacking(d.c, regionOf(d.c, p.site), stagesOf(d.c, p.what).slice(p.stage), p.delivered)) {
      const from = sender(d.c, regionOf(d.c, p.site), x.good, x.amount);
      const seat = from && at(d.w.regions, from.region).seat;
      if (from && seat !== null && seat !== d.seat && !p.asks.some((a) => a.good === x.good)) d.plan({ type: 'askForGoods', project: p.id, from: seat as typeof d.seat, good: x.good, amount: F(x.amount) });
    }
  }
}

/** Sends what others have asked for by the next round's train, if there is some and nobody goes without for it. */
function answerAsks(d: Desk): void {
  const { c, s } = d;
  const round = d.w.clock.round + 1;
  // What comes in the last round builds nothing.
  if (s.length.years !== null && round >= s.length.years * s.length.roundsPerYear) return;
  for (const p of d.w.works?.projects ?? []) {
    for (const a of p.asks) {
      const to = regionOf(c, p.site);
      const short = a.seat === d.seat ? lacking(c, to, stagesOf(c, p.what).slice(p.stage), p.delivered).find((x) => x.good === a.good)?.amount ?? 0 : 0;
      const recipient = at(d.w.regions, to).seat;
      if (short === 0 || recipient === null || d.w.orders.some((o) => o.giver === d.seat && o.status === 'running' && o.terms.kind === 'delivery' && o.terms.good === a.good && o.terms.to === to && o.firstRound === round)) continue;
      const from = d.regions.find((r) => stockIn(c, r, a.good) > 0);
      const service = from === undefined ? undefined : s.services.find((v) => v.freightSlots > 0 && roomOn(c, v.id, round) > 0 && at(d.w.services, v.id).runs && legsOf(c, v.id, from, to) !== null);
      if (from === undefined || !service) continue;
      const amount = Math.min(short, stockIn(c, from, a.good), roomOn(c, service.id, round));
      const place = round % s.length.roundsPerYear;
      const offer: PlanningAct = {
        type: 'offerOrder', title: `${at(s.goods, a.good).name} for the building at ${at(s.sites, p.site).name}`, recipient, firstRound: round, lastRound: round,
        terms: { kind: 'delivery', good: a.good, from, to, service: service.id, byRound: Array.from({ length: s.length.roundsPerYear }, (_, i) => F(i === place ? amount : 0)) },
      };
      if (cost(d, offer) <= 0) d.plan(offer);
    }
  }
}

/** Whether the building a kit would go to, if it needs one, can be at its fitting by a round. */
export function willBeReady(c: Ctx, v: Pick<KitValue, 'site' | 'technique'>, round: number): boolean {
  const p = waitingFor(c, v.site, v.technique as never)[0];
  if (!p) return true;
  const stages = stagesOf(c, p.what);
  const before = stages.slice(p.stage).filter((x) => x.key !== 'fitting');
  return c.w.clock.round + before.reduce((n, x) => n + x.rounds, 0) <= round && lacking(c, regionOf(c, p.site), before, p.delivered).length === 0;
}

// Beginning something.

/** The things a card offers on this delegation's own ground and line, in the card's order. */
function offered(d: Desk, card: ShortageCard): Plan[] {
  return card.remedies.flatMap((r) => (r.kind === 'build' && d.regions.includes(r.region) ? plansFor(d, r.building, r.region)
    : r.kind === 'lineWork' ? onStretch(d, r.work, r.stretch) : []));
}
/** Everything else it could put up at home. */
function atHome(d: Desk): Plan[] {
  const map = mapOf(d.c);
  return [
    ...d.regions.flatMap((r) => map.buildingTypes.filter((t) => buildsFor(d.c, t, r).length > 0).flatMap((t) => plansFor(d, t.id, r))),
    ...map.lineWorks.filter((x) => x.kind === 'loop').flatMap((x) => d.s.paths.flatMap((p) => {
      const tight = tightestStretch(d.s, d.w.works?.stretches ?? [], p.id);
      return tight ? onStretch(d, x.id, tight.stretch) : [];
    })),
  ];
}
function onStretch(d: Desk, work: LineWorkId, stretch: StretchId): Plan[] {
  const place = { kind: 'stretch' as const, stretch };
  return checkLineWork(d.s, d.w, d.seat, work, place).length > 0 ? [] : [{ act: { type: 'placeLineWork', work, place, start: true, crews: [] }, then: null }];
}
const put = (building: BuildingTypeId, spot: ReturnType<typeof validSpots>[number]): Place => ({ type: 'placeBuilding', building, spot, start: true, crews: [] });

/** The first spots for a building, or a siding for it where it needs one that is not laid. */
function plansFor(d: Desk, building: BuildingTypeId, region: RegionId): Plan[] {
  const { s, w, c } = d;
  const ground = groundIn(c, region);
  if (ground === null) return [];
  const plots = new Map<number, ReturnType<typeof validSpots>[number]>();
  for (const spot of validSpots(s, w, d.seat, building, ground)) {
    const plot = plotAt(s, ground, spot.x, spot.y)?.id;
    if (plot !== undefined && !plots.has(plot)) plots.set(plot, spot);
  }
  const spots = [...plots.values()].slice(0, PLOTS);
  if (spots.length > 0) return spots.map((spot) => ({ act: put(building, spot), then: null }));
  const map = mapOf(c);
  const type = at(map.buildingTypes, building);
  const siding = map.lineWorks.find((x) => x.kind === 'siding');
  const works = w.works;
  if (!siding || !works || !type.touches.some((t) => t.what === 'track') || works.projects.some((p) => p.what.kind === 'line' && p.what.work === siding.id)) return [];
  // ponytail: the shortest siding and the first one that will do, on plots where the building may stand.
  const { rows } = at(map.grounds, ground);
  for (let y = 0; y < rows.length; y += 1) for (let x = 0; x < (rows[0]?.length ?? 0); x += 1) {
    const plot = plotAt(s, ground, x, y);
    if (!plot || !type.siteKinds.includes(at(s.sites, plot.site).kind)) continue;
    for (const turn of [0, 1] as const) {
      const spot: TrackSpot = { ground, x, y, turn, length: siding.minCells };
      if (checkLineWork(s, w, d.seat, siding.id, { kind: 'ground', spot }).length > 0) continue;
      const track = { id: works.nextIds.track as never, work: siding.id, spot, builtRound: w.clock.round };
      const beside = validSpots(s, { ...w, works: { ...works, tracks: [...works.tracks, track] } }, d.seat, building, ground)[0];
      if (beside) return [{ act: { type: 'placeLineWork', work: siding.id, place: { kind: 'ground', spot }, start: true, crews: [] }, then: put(building, beside) }];
    }
  }
  return [];
}

/** Where a stock would stand at the end of the game, at the pace of the rounds played ahead. */
function forecast(d: Desk, run: Replay, stock: StockId): number {
  const left = (d.s.length.years ?? 0) * d.s.length.roundsPerYear - run.from;
  const level = at(run.c.w.stocks, stock).level;
  return level + Math.trunc(((level - at(d.w.stocks, stock).level) * Math.max(0, left - run.rounds)) / Math.max(1, run.rounds));
}
const watched = (d: Desk) => d.s.stocks.filter((x) => x.counts === 'level' && x.regions.some((r) => d.regions.includes(r)));

/** What a future is worth to those who would build it, after everything the whole line judges by: less is better. */
interface Weighed extends Judged { home: number[]; undone: number }
function weigh(d: Desk, id: number | null, run: Replay): Weighed {
  const { c } = run;
  const groups = d.regions.flatMap((r) => at(c.ix.groupsOf, r)).map((g) => at(c.w.groups, g));
  // Water comes first while the stock would pass its limit before the game is over, at the pace of the rounds played ahead and with room for one bad year.
  const water = watched(d).reduce((n, x) => n + Math.max(0, forecast(d, run, x.id) + badYear(d.c, x.id) - x.limit), 0);
  // A path is full when a round of the year asks as much of it as its tightest stretch lets by.
  const full = d.s.paths.reduce((n, p) => {
    const asked = Array.from({ length: d.s.length.roundsPerYear }, (_, i) => c.w.orders.reduce((m, o) => m
      + (o.terms.kind === 'delivery' && o.status === 'running' && routeOf(c, o.terms.service).includes(p.id) ? at(o.terms.byRound, i) : 0), 0));
    return n + (asked.some((x) => x >= at(c.w.paths, p.id).freightSlots) ? 1 : 0);
  }, 0);
  return {
    id: id as DraftId | null, rows: comparisonOf(run, d.w, null), broken: run.trace.broken.length,
    undone: run.trace.idle.reduce((n, x) => n + (d.regions.includes(x.region) && x.cause.kind === 'shifts' ? x.cause.short : 0), 0),
    home: [
      water,
      groups.reduce((n, g) => Math.max(n, g.weekPerCrew.women, g.weekPerCrew.men), 0),
      groups.reduce((n, g) => n + g.week.reduce((m, l) => m + l.shifts, 0), 0), full,
    ],
  };
}
function better(d: Desk, a: Weighed, b: Weighed): boolean {
  const { reason, better: by } = firstDifference(d.s, at(d.w.seats, d.seat).line, a, b);
  if (reason.decidedBy !== 'draftOrder') return by > 0;
  const i = a.home.findIndex((n, k) => n !== at(b.home, k));
  return i >= 0 && at(a.home, i) < at(b.home, i);
}

/**
 * Weighs one way of doing what is owed against another that asks more or less of the water: played ahead with the
 * weeks each would need, and judged in the order of everything else. It goes back when the forecast has room for it.
 */
export function sow(d: Desk): void {
  const { c, s } = d;
  for (const region of d.regions) for (const site of at(c.ix.sitesOf, region)) {
    const planned = (process: number) => d.w.planned.runs.find((r) => r.site === site && r.process === process)?.byRound ?? [];
    const ways = recipesAt(c, site).filter((r) => r.def.kind === 'work' && r.def.owed !== undefined);
    const from = ways.find((r) => planned(r.process).some((n) => n > 0));
    if (!from) continue;
    const draw = (r: typeof from, stock: StockId) => r.def.ecology.reduce((n, l) => n + (l.stock === stock ? l.amount : 0), 0);
    const total = planned(from.process).reduce<number>((n, x) => n + x, 0);
    for (const to of ways) {
      const stock = watched(d).find((x) => draw(from, x.id) !== draw(to, x.id))?.id;
      if (to.process === from.process || to.def.owed !== from.def.owed || stock === undefined || planned(to.process).some((n) => n > 0)) continue;
      const open = (i: number) => to.def.season.length === 0 || to.def.season.includes(i + 1);
      const acts: PlanningAct[] = [
        { type: 'setRuns', site, process: from.process, byRound: planned(from.process).map(() => F(0)) },
        // ponytail: as many runs in every round of its season; enough while such work has one round a year.
        { type: 'setRuns', site, process: to.process, byRound: planned(from.process).map((_, i) => F(open(i) ? Math.min(to.cap, total) : 0)) },
      ];
      let shifts = 0;
      const play = (list: readonly PlanningAct[]) => replay(d.w, s, (x) => {
        for (const act of list) applyPlanning(x, d.seat, act);
        shifts = siteNeeds(x, site).assigned - shifts;
        for (const m of balanceRota(x, region)) setWeek(x, m.group, m.week);
      });
      const [now, then] = [play([]), play(acts)];
      const [a, b] = [weigh(d, 0, then), weigh(d, null, now)];
      if (a.undone > b.undone || !better(d, a, b)) continue;
      const why: SowingReason = { decidedBy: 'ecology', stock, process: to.process, instead: from.process, before: F(forecast(d, now, stock)), after: F(forecast(d, then, stock)), shifts: F(shifts) };
      for (const act of acts) d.plan(act, act === acts[1] ? why : undefined);
      break;
    }
  }
}

/** Plays a plan ahead: goods another delegation can send are taken to come, and the next kit nobody has a claim on. */
function ahead(d: Desk, plan: Plan): Replay | null {
  let placed: ProjectState | undefined;
  const run = replay(d.w, d.s, (c) => {
    const works = c.w.works;
    if (!works) return;
    if (plan.then && plan.act.type === 'placeLineWork' && plan.act.place.kind === 'ground') {
      works.tracks.push({ id: works.nextIds.track as never, work: plan.act.work, spot: plan.act.place.spot, builtRound: c.w.clock.round });
      works.nextIds.track += 1;
    }
    if (applyPlanning(c, d.seat, plan.then ?? plan.act) !== null) return;
    placed = works.projects.at(-1);
    if (!placed) return;
    const { id } = placed;
    const region = regionOf(c, placed.site);
    for (const x of lacking(c, region, stagesOf(c, placed.what))) {
      const from = sender(c, region, x.good, x.amount);
      if (from) addStock(c.w, depotOf(c, region, x.good, placed.site), x.good, x.amount);
    }
    if (goesUp(c, placed)?.kit) promise(c, placed);
    placed = c.w.works?.projects.find((p) => p.id === id);
  });
  if (!placed) return null;
  const { id } = placed;
  return run.trace.finished.some((f) => f.project === id) ? run : null;
}
/** Takes the first kit that no other building waits for to be sent to this one, with the fitter's seat kept free. */
function promise(c: Ctx, p: ProjectState): void {
  const technique = goesUp(c, p)?.technique ?? null;
  const waiting = (c.w.works?.projects ?? []).filter((x) => x.id !== p.id && x.kit === null && goesUp(c, x)?.kit
    && !c.w.orders.some((o) => o.status === 'running' && o.terms.kind === 'kit' && o.terms.site === x.site)).length;
  const order = c.w.orders.filter((o) => o.terms.kind === 'kit' && o.status === 'unsettled').sort((a, b) => a.firstRound - b.firstRound || a.id - b.id)[waiting];
  const train = order && trainFor(c, order.giver, p.site, order.firstRound);
  if (!order || !train || technique === null) return;
  applyPlanning(c, order.giver, { type: 'setKit', order: order.id, site: p.site, technique, way: 'fitter', custody: c.w.commonRules.custody, service: train.service });
  const place = Math.max(order.firstRound, c.w.clock.round) % c.s.length.roundsPerYear;
  const less = heldBack(c, regionOf(c, p.site), place, ONE);
  if (less && train.service !== null) applyPlanning(c, p.seat, less);
  for (const o of c.w.orders) {
    if (o.giver === order.giver && o.terms.kind === 'travel') o.terms = { ...o.terms, byRound: o.terms.byRound.map((n, i) => (i === place ? F(0) : n)) };
  }
}

/** Begins the best of what could be begun, if it is better than leaving it. */
function begin(d: Desk): void {
  const now = weigh(d, null, d.replay());
  const busy = own(d).filter((p) => p.status === 'building' || p.status === 'stalled');
  const cards = [...d.w.shortages, ...(d.w.works?.stalls ?? [])];
  const first = cards.map((x) => offered(d, x)).find((x) => x.length > 0) ?? [];
  for (const list of [first, null]) {
    let best: { plan: Plan; seen: Weighed } | null = null;
    (list ?? atHome(d)).forEach((plan, i) => {
      const staffed = crewed(d, plan);
      if (!staffed) return;
      const run = ahead(d, staffed);
      // What is begun already must not wait for it.
      if (!run || busy.some((p) => p.readyRound !== null && !run.trace.finished.some((f) => f.project === p.id && f.round <= (p.readyRound as number)))) return;
      const seen = weigh(d, i, run);
      // Nor may the docks or the fields stand still for want of those who build.
      if (seen.undone > now.undone || !better(d, seen, now)) return;
      if (!best || better(d, seen, best.seen)) best = { plan: staffed, seen };
    });
    if (best) {
      d.plan((best as { plan: Plan }).plan.act);
      return;
    }
  }
}
/** The same plan with crews for its first stage, and null when nobody has the hours. */
function crewed(d: Desk, plan: Plan): Plan | null {
  const { c } = d;
  const crews = (act: Place): Place | null => {
    const what = act.type === 'placeBuilding' ? { kind: 'building' as const, type: act.building, spot: act.spot } : { kind: 'line' as const, work: act.work, place: act.place };
    const plot = act.type === 'placeBuilding' ? act.spot : act.place.kind === 'ground' ? act.place.spot : null;
    const site = plot ? plotAt(d.s, plot.ground, plot.x, plot.y)?.site : act.type === 'placeLineWork' && act.place.kind === 'stretch' ? at(mapOf(c).stretches, act.place.stretch).site : undefined;
    if (site === undefined) return null;
    const list = crewFor(d, regionOf(c, site), at(stagesOf(c, what), 0).shifts, isRepair(c, { what }));
    return list && { ...act, crews: list };
  };
  const act = crews(plan.act);
  const then = plan.then && crews(plan.then);
  return act && (!plan.then || then) ? { act, then } : null;
}
