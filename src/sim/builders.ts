// Bots that build. A delegation takes the first card on its desk that something
// on its own ground would answer, tries what the card offers on a copy, and
// begins the best of it: one new project a round, none that it cannot staff.
// When no card asks for anything it looks to its own people's weeks and water.
import type { BuildAct, PlanningAct, ProjectCrew } from '../shared/commands';
import { checkBuilding, checkLineWork, loadingOf, occupantsOf, plotAt, terrainAt, tightestStretch } from '../shared/ground';
import type { BuildingTypeId, GroupId, DraftId, GoodId, GroundId, LineWorkId, RegionId, SeatId, StockId, StretchId } from '../shared/ids';
import type { ShiftNeed } from '../shared/scenario';
import type { ShortageCard, SowingNeed, SowingReason, WorldState } from '../shared/state';
import type { KitValue } from '../shared/sim';
import type { DeliveryTerms, Sex } from '../shared/terms';
import type { BuildingSpot, ProjectState, StageDef, Terrain, TrackSpot, Turn } from '../shared/works';
import { addStock, at, depotOf, F, legsOf, longestWeek, ONE, recipesAt, routeOf, stockIn, type Ctx } from './base';
import { buildsFor, crewOf, goesUp, groundIn, mapOf, railGangs, regionOf, stagesOf, waitingFor } from './buildings';
import { asIfSent, backingOf, proposedBy, stagesAhead } from './backing';
import { badYear } from './conditions';
import { isRepair, suits } from './projects';
import { dispatch } from './dispatch';
import { setWeek } from './close';
import { Desk, firstDifference, roomOn, trainFor, type Judged } from './desk';
import { comparisonOf, missedIn, replay, type Replay } from './planner';
import { applyPlanning } from './planning';
import { balanceRota, siteNeeds } from './rota';
import { shortElsewhere } from './giving';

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
  if (!isLast(d)) mend(d);
  staff(d);
  lend(d);
  dispatch(d);
  makeRoom(d);
  ask(d);
  answerAsks(d);
  // A delegation plans more than once in a round, but begins one thing in it.
  if (!isLast(d) && !commonRules.startsSuspended && !works.projects.some((p) => p.seat === d.seat && p.placedRound === d.w.clock.round)) begin(d);
  return d.acts.length > before;
}

/** Whether this is the round after which nothing opens any more: what is not finished when it opens never will be, and its weeks are counted. */
const isLast = (d: Desk): boolean => d.s.length.years !== null && d.w.clock.round >= d.s.length.years * d.s.length.roundsPerYear - 1;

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

// Keeping what is begun moving.

/** Crews for a stage from the shortest week that can take them: nobody's gets longer than the longest on the line, except for the one round of a repair. */
export function crewFor(d: Pick<Desk, 'c' | 's' | 'w'>, region: RegionId, shifts: readonly ShiftNeed[], repair = false): ProjectCrew[] | null {
  const { c, s, w } = d;
  const need = crewOf(c, shifts).any;
  if (need === 0) return [];
  const groups = at(c.ix.groupsOf, region).filter((g) => !at(s.groups, g).comes);
  const week = (g: (typeof groups)[number], sex: Sex) => Math.floor((at(w.groups, g).week.reduce((n, l) => n + (l.sex === sex ? l.shifts : 0), 0) * ONE) / at(s.groups, g).crews[sex]);
  const people = groups.flatMap((group) => (['women', 'men'] as const).filter((sex) => at(s.groups, group).crews[sex] > 0).map((sex) => ({ group, sex })));
  const longest = longestWeek(w).perCrew;
  const average = c.ix.averageOpeningWeek;
  // Those whose week the congress wants shorter are asked last, if it would take back what they have gained.
  const tooMuch = (p: { group: GroupId; sex: Sex; after: number }) => Number(p.after > (at(c.ix.relievedTo, p.group)[p.sex] ?? p.after));
  const best = people.map((p) => ({ ...p, after: week(p.group, p.sex) + Math.ceil((need * ONE) / at(s.groups, p.group).crews[p.sex]) }))
    .filter((p) => repair || p.after <= longest).sort((a, b) => tooMuch(a) - tooMuch(b) || Number(a.after > average) - Number(b.after > average) || a.after - b.after || a.group - b.group)[0];
  return best ? [{ group: best.group, sex: best.sex, shifts: F(need) }] : null;
}

/** Sends to each project the crews its present stage needs, and home while it waits for its season or its kit. */
function staff(d: Desk): void {
  const over = isLast(d);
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

/** Lends gangs of the line to a siding in another district that has not the hands for it, when the railhead it is for is worth backing. */
function lend(d: Desk): void {
  for (const p of d.w.works?.projects ?? []) {
    if (p.what.kind !== 'line' || d.regions.includes(regionOf(d.c, p.site)) || (p.status !== 'building' && p.status !== 'stalled') || !proposedBy(d.c, p)) continue;
    const sent = d.w.groups.reduce((n, g) => n + g.week.reduce((m, l) => m + (l.project === p.id ? l.shifts : 0), 0), 0);
    const short = crewOf(d.c, at(stagesOf(d.c, p.what), p.stage).shifts).any - sent;
    if (short <= 0) continue;
    for (const region of d.regions) {
      const [crew] = crewFor(d, region, [{ kind: 'assigned', skill: null, shifts: F(short) }]) ?? [];
      if (!crew || !railGangs(d.c, crew.group, p)) continue;
      const act: PlanningAct = { type: 'assignCrews', project: p.id, ...crew };
      const view = backingOf(d, p, (c) => { applyPlanning(c, d.seat, act); asIfSent(p)(c); });
      if (view.backs) d.plan(act, view.reason);
      break;
    }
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
  const needsPromise = (d.w.works?.projects ?? []).some((p) => p.kit === null && goesUp(d.c, p)?.kit
    && !d.w.orders.some((o) => o.status === 'running' && o.terms.kind === 'kit' && o.terms.site === p.site));
  const missed = (then: PlanningAct | null) => {
    if (!then && !needsPromise) return missedIn(d.replay().trace);
    return missedIn(replay(d.w, d.s, (c) => {
      if (then) applyPlanning(c, d.seat, then);
      if (needsPromise) {
        for (const p of [...(c.w.works?.projects ?? [])]) {
          if (p.kit === null && goesUp(c, p)?.kit && !c.w.orders.some((o) => o.status === 'running' && o.terms.kind === 'kit' && o.terms.site === p.site)) promise(c, p);
        }
      }
    }).trace);
  };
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
    // A kit was weighed when the building was begun. In the first year a roof or a frame comes before a full train: it stands
    // for all the years after, and there is grain in store. Later a building can wait a round for its goods; people cannot wait for theirs.
    if (kits > 0 || round < d.s.length.roundsPerYear || cost(d, act) <= 0) d.plan(act);
  }
}

/** Goods the stages still to come want and the region has not got. */
export function lacking(c: Ctx, region: RegionId, stages: readonly StageDef[], delivered: ProjectState['delivered'] = []): { good: GoodId; amount: number }[] {
  const wants = new Map<GoodId, number>();
  for (const q of stages.flatMap((x) => x.goods)) wants.set(q.good, (wants.get(q.good) ?? 0) + q.amount);
  return [...wants].map(([good, n]) => ({ good, amount: n - (delivered.find((q) => q.good === good)?.amount ?? 0) - stockIn(c, region, good) }))
    .filter((x) => x.amount > 0 && !makes(c, region, x.good)).sort((a, b) => a.good - b.good);
}
export const makes = (c: Ctx, region: RegionId, good: GoodId): boolean => at(c.ix.sitesOf, region).some((x) => at(c.s.sites, x).capacity.some((r) => at(c.s.processes, r.process).outputs.some((o) => o.good === good)));
/** The first other region that has a good or makes it, and a train from there. */
export function sender(c: Ctx, to: RegionId, good: GoodId, amount: number): { region: RegionId; service: DeliveryTerms['service'] } | null {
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
export function answerAsks(d: Desk, justAsked = false): void {
  const { c, s } = d;
  const round = d.w.clock.round + 1;
  // What comes in the last round builds nothing.
  if (s.length.years !== null && round >= s.length.years * s.length.roundsPerYear) return;
  for (const p of d.w.works?.projects ?? []) {
    for (const a of p.asks) {
      if (justAsked && a.round !== d.w.clock.round) continue;
      const to = regionOf(c, p.site);
      const short = a.seat === d.seat ? lacking(c, to, stagesAhead(c, p), p.delivered).find((x) => x.good === a.good)?.amount ?? 0 : 0;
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
      if (cost(d, offer) <= 0) { d.plan(offer); continue; }
      // A load of steel takes the place of a load of grain. For a railhead that is weighed with what the railhead will bring.
      const view = proposedBy(c, p) && backingOf(d, p, (x) => { applyPlanning(x, d.seat, offer); });
      if (view?.backs) d.plan(offer, view.reason);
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
const put = (building: BuildingTypeId, spot: BuildingSpot): Place => ({ type: 'placeBuilding', building, spot, start: true, crews: [] });

/** Finds the first valid spot on up to `limit` distinct plots on `ground`, in exact row-major `(y, x, turn)` order. */
function firstSpots(c: Ctx, w: WorldState, seat: SeatId, building: BuildingTypeId, ground: GroundId, limit: number): BuildingSpot[] {
  const { s, ix } = c;
  const map = s.map;
  const works = w.works;
  if (!map || !works || w.commonRules.startsSuspended) return [];
  const def = map.grounds[ground];
  const type = map.buildingTypes[building];
  if (!def || !type) return [];
  if (w.regions[def.region]?.seat !== seat) return [];
  if (type.seats.length > 0 && !type.seats.includes(seat)) return [];
  const pg = ix.plotGrid[ground];
  if (!pg) return [];
  const grid = pg.grid;
  // Pre-count existing buildings + projects of this type per site so we skip full sites in O(1).
  let siteCounts: Map<number, number> | null = null;
  if (type.most > 0) {
    siteCounts = new Map();
    for (let i = 0; i < works.buildings.length; i += 1) {
      const b = works.buildings[i]!;
      if (b.type === building) siteCounts.set(b.site, (siteCounts.get(b.site) ?? 0) + 1);
    }
    for (let i = 0; i < works.projects.length; i += 1) {
      const p = works.projects[i]!;
      if (p.what.kind === 'building' && p.what.type === building) siteCounts.set(p.site, (siteCounts.get(p.site) ?? 0) + 1);
    }
  }
  const turns: Turn[] = type.size.w === type.size.d ? [0] : [0, 1];
  const taken = occupantsOf(s, works, ground);
  const foundPlots = new Set<number>();
  const out: BuildingSpot[] = [];
  const rows = def.rows.length;
  const cols = def.rows[0]?.length ?? 0;
  for (let y = 0; y < rows; y += 1) {
    const rowOff = y * cols;
    for (let x = 0; x < cols; x += 1) {
      const plot = grid[rowOff + x];
      if (!plot || foundPlots.has(plot.id)) continue;
      if (type.siteKinds.length > 0 && !type.siteKinds.includes(s.sites[plot.site]!.kind)) continue;
      if (siteCounts && (siteCounts.get(plot.site) ?? 0) >= type.most) continue;
      if (!type.terrain.includes(terrainAt(def, x, y) as Terrain)) continue;
      for (let ti = 0; ti < turns.length; ti += 1) {
        const spot: BuildingSpot = { ground, x, y, turn: turns[ti]! };
        if (checkBuilding(s, w, seat, building, spot, taken).length === 0) {
          foundPlots.add(plot.id);
          out.push(spot);
          if (out.length >= limit) return out;
          break;
        }
      }
    }
  }
  return out;
}

/** The first spots for a building, or a siding for it where it needs one that is not laid. */
function plansFor(d: Desk, building: BuildingTypeId, region: RegionId): Plan[] {
  const { s, w, c } = d;
  const ground = groundIn(c, region);
  if (ground === null) return [];
  const spots = firstSpots(c, w, d.seat, building, ground, PLOTS);
  if (spots.length > 0) return spots.map((spot) => ({ act: put(building, spot), then: null }));
  const map = mapOf(c);
  const type = at(map.buildingTypes, building);
  const siding = map.lineWorks.find((x) => x.kind === 'siding');
  const works = w.works;
  if (!siding || !works || !type.touches.some((t) => t.what === 'track') || works.projects.some((p) => p.what.kind === 'line' && p.what.work === siding.id)) return [];
  // ponytail: the shortest siding and the first one that will do, on plots where the building may stand.
  const { rows } = at(map.grounds, ground);
  const cols = rows[0]?.length ?? 0;
  const grid = c.ix.plotGrid[ground]?.grid;
  for (let y = 0; y < rows.length; y += 1) for (let x = 0; x < cols; x += 1) {
    const plot = grid ? grid[y * cols + x] : plotAt(s, ground, x, y);
    if (!plot || !type.siteKinds.includes(at(s.sites, plot.site).kind)) continue;
    for (const turn of [0, 1] as const) {
      const spot: TrackSpot = { ground, x, y, turn, length: siding.minCells };
      if (checkLineWork(s, w, d.seat, siding.id, { kind: 'ground', spot }).length > 0) continue;
      const track = { id: works.nextIds.track as never, work: siding.id, spot, builtRound: w.clock.round };
      const beside = firstSpots(c, { ...w, works: { ...works, tracks: [...works.tracks, track] } }, d.seat, building, ground, 1)[0];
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

/** What a way of sowing is judged by, in this order: meals missed, water past its limit with room for a bad year, what other cities would lack, the longest week, all shifts. */
const sownFor = (d: Desk, x: { run: Replay; weighed: Weighed }): number[] => [x.weighed.rows.needsMissed, at(x.weighed.home, 0), shortElsewhere(d, x.run), at(x.weighed.home, 1), at(x.weighed.home, 2)];

/**
 * Weighs the ways of doing what is owed on the fields: one crop, another, or half of each. Each is played ahead with the
 * weeks it would need. It is weighed anew every year until the crop is in the ground, so a crop comes back when the forecast has room for it.
 */
export function sow(d: Desk): void {
  const { c } = d;
  for (const region of d.regions) for (const site of at(c.ix.sitesOf, region)) {
    const planned = (process: number) => d.w.planned.runs.find((r) => r.site === site && r.process === process)?.byRound ?? [];
    const owed = recipesAt(c, site).filter((r) => r.def.kind === 'work' && r.def.owed !== undefined);
    const from = owed.find((r) => planned(r.process).some((n) => n > 0));
    const ways = owed.filter((r) => r.def.owed === from?.def.owed);
    const draw = (r: typeof owed[number], stock: StockId) => r.def.ecology.reduce((n, l) => n + (l.stock === stock ? l.amount : 0), 0);
    const stock = watched(d).find((x) => ways.some((r) => draw(r, x.id) !== draw(at(ways, 0), x.id)))?.id;
    const thisRound = d.w.clock.round % d.s.length.roundsPerYear + 1;
    // Once the year's crop is in the ground, the next one can wait until the year turns.
    if (!from || ways.length < 2 || stock === undefined || ways.every((r) => r.def.season.length > 0 && r.def.season.every((n) => n < thisRound))) continue;
    const total = ways.reduce((n, r) => n + planned(r.process).reduce<number>((m, x) => m + x, 0), 0);
    // ponytail: as many runs in every round of its season; enough while such work has one round a year.
    const plan = (r: typeof from, share: number) => planned(r.process).map((_, i) => F(r.def.season.length === 0 || r.def.season.includes(i + 1) ? Math.min(r.cap, Math.floor((total * share) / ONE)) : 0));
    const mixes = ways.flatMap((a, i) => [[a], ...ways.slice(i + 1).map((b) => [a, b])]);
    let shifts = 0;
    const play = (list: readonly PlanningAct[]) => weighedRun(d, list, (x) => { shifts = siteNeeds(x, site).assigned; for (const m of balanceRota(x, region)) setWeek(x, m.group, m.week); });
    const now = play([]);
    const before = shifts;
    let best: { seen: typeof now; acts: Extract<PlanningAct, { type: 'setRuns' }>[]; shifts: number } | null = null;
    for (const mix of mixes) {
      const acts = ways.map((r) => ({ type: 'setRuns' as const, site, process: r.process, byRound: plan(r, mix.includes(r) ? ONE / mix.length : 0) }));
      if (acts.every((a) => a.byRound.every((n, i) => n === at(planned(a.process), i)))) continue;
      const seen = play(acts);
      const [a, b] = [sownFor(d, seen), sownFor(d, best?.seen ?? now)];
      const i = a.findIndex((n, k) => n !== at(b, k));
      if (seen.weighed.undone > now.weighed.undone || i < 0 || at(a, i) > at(b, i)) continue;
      best = { seen, acts, shifts };
    }
    if (!best) continue;
    const { seen, acts } = best as NonNullable<typeof best>;
    // Named by the crop there is more of now, and the one there is less of.
    const gain = (x: typeof acts[number]) => x.byRound.reduce<number>((n, v, i) => n + v - at(planned(x.process), i), 0);
    const order = [...acts].sort((a, b) => gain(b) - gain(a) || a.process - b.process);
    const [most, least] = [at(order, 0), at(order, order.length - 1)];
    const said = { process: most.process, instead: least.process, shifts: F((best as NonNullable<typeof best>).shifts - before) };
    const why: SowingReason | SowingNeed = seen.weighed.rows.needsMissed !== now.weighed.rows.needsMissed
      ? { decidedBy: 'needs', ...said, before: now.weighed.rows.needsMissed, after: seen.weighed.rows.needsMissed }
      : at(seen.weighed.home, 0) === at(now.weighed.home, 0) && shortElsewhere(d, seen.run) !== shortElsewhere(d, now.run)
        ? { decidedBy: 'others', ...said, before: F(shortElsewhere(d, now.run)), after: F(shortElsewhere(d, seen.run)) }
      : { decidedBy: 'ecology', stock, ...said, before: F(forecast(d, now.run, stock)), after: F(forecast(d, seen.run, stock)) };
    // The crop that shrinks goes first, so that the reason stays with the one that grows.
    for (const act of [...order].reverse()) if (gain(act) !== 0) d.plan(act, act === most ? why : undefined);
  }
}
/** Plays some acts ahead and weighs what comes of them. */
function weighedRun(d: Desk, acts: readonly PlanningAct[], then: (c: Ctx) => void): { run: Replay; weighed: Weighed } {
  const run = replay(d.w, d.s, (x) => { for (const act of acts) applyPlanning(x, d.seat, act); then(x); });
  return { run, weighed: weigh(d, null, run) };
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
/** Takes the first kit that no other building waits for, or the very first, to be sent to this one, with the fitter's seat kept free. Says in which round it comes. */
export function promise(c: Ctx, p: ProjectState, first = false): number | null {
  const technique = goesUp(c, p)?.technique ?? null;
  const waiting = first ? 0 : (c.w.works?.projects ?? []).filter((x) => x.id !== p.id && x.kit === null && goesUp(c, x)?.kit
    && !c.w.orders.some((o) => o.status === 'running' && o.terms.kind === 'kit' && o.terms.site === x.site)).length;
  const order = c.w.orders.filter((o) => o.terms.kind === 'kit' && o.status === 'unsettled').sort((a, b) => a.firstRound - b.firstRound || a.id - b.id)[waiting];
  const train = order && trainFor(c, order.giver, p.site, order.firstRound);
  if (!order || !train || technique === null) return null;
  applyPlanning(c, order.giver, { type: 'setKit', order: order.id, site: p.site, technique, way: 'fitter', custody: c.w.commonRules.custody, service: train.service });
  const place = Math.max(order.firstRound, c.w.clock.round) % c.s.length.roundsPerYear;
  const less = heldBack(c, regionOf(c, p.site), place, ONE);
  if (less && train.service !== null) applyPlanning(c, p.seat, less);
  for (const o of c.w.orders) {
    if (o.giver === order.giver && o.terms.kind === 'travel') o.terms = { ...o.terms, byRound: o.terms.byRound.map((n, i) => (i === place ? F(0) : n)) };
  }
  return Math.max(order.firstRound, c.w.clock.round);
}

/** Whether a plan would use up what the mending of a stretch takes, where the delegation has stretches to keep. A bank can wash out in any monsoon. */
function leavesNoRepair(d: Desk, plan: Plan): boolean {
  const { c } = d;
  const map = mapOf(c);
  const repair = map.lineWorks.find((x) => x.kind === 'repair');
  const { act } = plan;
  if (!repair || act.type !== 'placeLineWork' || act.place.kind !== 'stretch' || act.work === repair.id) return false;
  const region = regionOf(c, at(map.stretches, act.place.stretch).site);
  const goods = (work: LineWorkId) => stagesOf(c, { kind: 'line', work, place: act.place }).flatMap((x) => x.goods);
  return goods(repair.id).some((q) => stockIn(c, region, q.good) - goods(act.work).reduce((n, x) => n + (x.good === q.good ? x.amount : 0), 0) < q.amount);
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
      if (!staffed || leavesNoRepair(d, staffed)) return;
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
