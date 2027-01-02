// A dispatch round, worked in the order docs/BUILD_PLAN.md gives: losses,
// cooking, floors and signed orders, other work, services. Everything draws on
// what was in store when the round opened. The ledger and the planner both run
// this file, so a preview cannot differ from the round it foretells.
import type { GoodId, KitId, OrderId, PathId, PledgeId, ProcessId, ProjectId, RegionId, SeatId, ServiceId, SiteId } from '../shared/ids';
import { id, type ProposalId, type ReceiptId, type RunId } from '../shared/ids';
import { loadingOf } from '../shared/ground';
import type { KitState, OrderState, ReceiptState, WorldState } from '../shared/state';
import type { KitTerms } from '../shared/terms';
import type { TrainState } from '../shared/works';
import {
  addStock, at, behindOn, carry, depotOf, F, holds, homeShare, legsOf, nextYear, ONE, rateOf, recipesAt, remainder, routeOf, seatOf, seedHeld,
  shiftsOf, stockAt, table, wantedRuns, zeros, type Cause, type Ctx, type Recipe, type RecordedShipment, type WorksSnap,
} from './base';
import { buildWorksSnap, effectsOf, expectedCrews, groundIn, needsBuilding, projectOf, stagesOf, waitingFor } from './buildings';
import { hereOf } from './close';
import { drawTimes, extraLoss, loadingShare, rechargeTimes, slotsExpectedLost } from './conditions';
import { verifyPartialRound } from './incremental';
import { atFitting, workProjects } from './projects';
import { gone, lateTrains } from './trains';

/** One shipment that left this round. */
interface Load {
  receipt: ReceiptState;
  /** What really left; the receipt holds what the sender says. */
  left: number;
  legs: PathId[];
  kit: KitId | null;
  pledge: PledgeId | null;
  recShip?: RecordedShipment;
}

/** The working papers of one round. They are thrown away when it closes. */
export interface RoundWork {
  round: number;
  /** Unreserved goods from the opening store, by site and good. */
  free: number[][];
  /** Seed held back, by site and good. */
  seed: number[][];
  /** Other reserves, by site and good. */
  kept: number[][];
  /** Goods that last the round, by region and good. */
  pool: number[][];
  /** Stored goods that people drew directly, by region and good. */
  drawn: number[][];
  /** Use by processes, by region and good, for limits the plan keeps to. */
  used: number[][];
  /** Seed that sowing took, by site and good. */
  sown: number[][];
  /** Stored goods sowing was asked to take this round, by region and good. */
  sowing: number[][];
  staff: number[];
  trained: number[][];
  loan: { any: number; trained: number[] }[];
  /** Household shifts on the rota, by region and process. */
  home: number[][];
  slots: number[];
  seats: number[];
  serviceSlots: number[][];
  serviceSeats: number[][];
  loads: Load[];
  /** Kits whose fitter got there this round, with the region the fitter came from. */
  fitters: { kit: KitId; from: RegionId; order: OrderId }[];
  /** Services whose waiting wagon the crews clear by hand. */
  cleared: ServiceId[];
  /** Sites where the technique in use was worked. */
  worked: SiteId[];
  /** What a levy under an emergency power may still take out of reserves, by region. */
  levy: number[];
  /** Crews trained this round, by site. */
  classes: { site: SiteId; skill: number; crews: number }[];
  /** What each train carries: only where there is a map. */
  manifest: (TrainState['loads'][number] & { service: ServiceId })[];
  /** Services that will not be in before the round closes. */
  late: ServiceId[];
  /** Wagon loads each region can still put on trains or take off them. */
  handling: number[];
  /** Shifts that came to each project. */
  crews: Map<ProjectId, { any: number; trained: number[] }>;
  /** Work that stood still for want of crews or goods, by site and process. */
  still: Map<string, 'noCrew' | 'noInputs'>;
  /** Runs worked, by site and process. */
  runs: Map<string, number>;
  /** Round works snapshot, reusable in closeRound before finishWorks mutates works. */
  snap: WorksSnap | null;
}

const LARGE = Number.MAX_SAFE_INTEGER;

function open(c: Ctx): RoundWork {
  const { s, w, scope, rec } = c;
  const round = w.clock.round;
  const goods = s.goods.length;
  const dirty = scope?.dirty ?? null;
  const dirtyList = scope?.dirtyList ?? null;

  let late: ServiceId[];
  if (scope && !scope.trainsDirty) {
    late = scope.baseRound.late;
  } else {
    late = lateTrains(c);
    if (scope && scope.trainsDirty) {
      const baseLate = scope.baseRound.late;
      for (const v of late) if (!baseLate.includes(v)) scope.addService(v);
      for (const v of baseLate) if (!late.includes(v)) scope.addService(v);
    }
  }
  if (rec) rec.late = late.slice();

  let free: number[][];
  let seed: number[][];
  let kept: number[][];
  let pool: number[][];
  let drawn: number[][];
  let used: number[][];
  let sown: number[][];
  let sowing: number[][];
  let trained: number[][];
  let home: number[][];
  if (dirtyList) {
    free = new Array(s.sites.length);
    seed = new Array(s.sites.length);
    kept = new Array(s.sites.length);
    sown = new Array(s.sites.length);
    trained = new Array(s.sites.length);
    pool = new Array(s.regions.length);
    drawn = new Array(s.regions.length);
    used = new Array(s.regions.length);
    sowing = new Array(s.regions.length);
    home = new Array(s.regions.length);
    for (let i = 0; i < dirtyList.length; i += 1) {
      const r = dirtyList[i]!;
      pool[r] = zeros(goods);
      drawn[r] = zeros(goods);
      used[r] = zeros(goods);
      sowing[r] = zeros(goods);
      home[r] = zeros(s.processes.length);
      const sites = c.ix.sitesOf[r]!;
      for (let si = 0; si < sites.length; si += 1) {
        const siteId = sites[si]!;
        free[siteId] = zeros(goods);
        seed[siteId] = zeros(goods);
        kept[siteId] = zeros(goods);
        sown[siteId] = zeros(goods);
        trained[siteId] = zeros(s.skills.length);
      }
    }
  } else {
    free = table(s.sites.length, goods);
    seed = table(s.sites.length, goods);
    kept = table(s.sites.length, goods);
    sown = table(s.sites.length, goods);
    trained = table(s.sites.length, s.skills.length);
    pool = table(s.regions.length, goods);
    drawn = table(s.regions.length, goods);
    used = table(s.regions.length, goods);
    sowing = table(s.regions.length, goods);
    home = table(s.regions.length, s.processes.length);
  }

  const loan: { any: number; trained: number[] }[] = new Array(s.regions.length);
  if (dirtyList) {
    for (let i = 0; i < dirtyList.length; i += 1) {
      loan[dirtyList[i]!] = { any: 0, trained: zeros(s.skills.length) };
    }
  } else {
    for (let r = 0; r < s.regions.length; r += 1) {
      loan[r] = { any: 0, trained: zeros(s.skills.length) };
    }
  }

  let slots: number[];
  let seats: number[];
  let serviceSlots: number[][];
  let serviceSeats: number[][];
  if (scope && !scope.trainsDirty) {
    const br = scope.baseRound;
    slots = br.slotsOpen.slice();
    seats = br.seatsOpen.slice();
    for (let p = 0; p < s.paths.length; p += 1) {
      if (scope.dirtyPaths[p]) {
        slots[p] = Math.max(0, w.paths[p]!.freightSlots - slotsExpectedLost(c, p as PathId));
        seats[p] = w.paths[p]!.passengerSeats;
      }
    }
    serviceSlots = new Array(s.services.length);
    serviceSeats = new Array(s.services.length);
    for (let v = 0; v < s.services.length; v += 1) {
      if (scope.dirtyServices[v]) {
        const sv = s.services[v]!;
        const len = routeOf(c, sv.id).length;
        serviceSlots[v] = new Array<number>(len).fill(sv.freightSlots);
        serviceSeats[v] = new Array<number>(len).fill(sv.passengerSeats);
      } else {
        serviceSlots[v] = br.serviceSlotsOpen[v]!.slice();
        serviceSeats[v] = br.serviceSeatsOpen[v]!.slice();
      }
    }
  } else {
    slots = w.paths.map((p) => Math.max(0, p.freightSlots - slotsExpectedLost(c, p.id)));
    seats = w.paths.map((p) => p.passengerSeats);
    serviceSlots = s.services.map((v) => new Array<number>(routeOf(c, v.id).length).fill(v.freightSlots));
    serviceSeats = s.services.map((v) => new Array<number>(routeOf(c, v.id).length).fill(v.passengerSeats));
  }

  const rw: RoundWork = {
    round, free, seed, kept, pool, drawn, used, sown, sowing,
    staff: zeros(s.sites.length), trained,
    loan, home,
    slots, seats,
    serviceSlots, serviceSeats,
    loads: [], fitters: [], cleared: [], worked: [], levy: zeros(s.regions.length), classes: [],
    manifest: [], late, handling: new Array<number>(s.regions.length).fill(LARGE), crews: new Map(), still: new Map(), runs: new Map(), snap: c.snap ?? null,
  };
  const seedCache = new Map<number, boolean>();
  const goodCount = goods;
  const openSite = (siteId: SiteId, region: RegionId) => {
    const site = at(w.sites, siteId);
    const freeRow = at(rw.free, siteId);
    for (const q of at(w.actual.stock, siteId)) freeRow[q.good] = q.amount;
    if (site.reserves.length === 0) return;
    for (const r of site.reserves) {
      const isSeed = r.purpose === 'seed';
      if (isSeed) {
        const ck = region * goodCount + r.good;
        let hold = seedCache.get(ck);
        if (hold === undefined) {
          hold = seedHeld(c, region, r.good, round) || recipesAtRegion(c, region).some((x) => x.def.seedOnly);
          seedCache.set(ck, hold);
        }
        if (!hold) continue;
      }
      const held = Math.min(r.amount, freeRow[r.good]!);
      if (held <= 0) continue;
      freeRow[r.good] = freeRow[r.good]! - held;
      const into = at(isSeed ? rw.seed : rw.kept, siteId);
      into[r.good] = into[r.good]! + held;
      c.trace?.held.push({ round, region, site: siteId, good: r.good, amount: held, purpose: r.purpose });
    }
  };
  if (dirtyList) {
    for (let i = 0; i < dirtyList.length; i += 1) {
      const r = dirtyList[i]!;
      for (const siteId of c.ix.sitesOf[r]!) openSite(siteId, r);
    }
  } else {
    for (const site of w.sites) openSite(site.id, at(s.sites, site.id).region);
  }
  for (const p of w.powers) {
    if (p.status === 'inForce' && p.mandate && p.mandate.functions.some((f) => f === 'requisition' || f === 'compulsoryDelivery')) {
      rw.levy[p.mandate.region] = at(rw.levy, p.mandate.region) + p.mandate.size;
    }
  }
  if (c.bump?.kind === 'path') {
    const { path } = c.bump;
    rw.slots[path] = at(rw.slots, path) + ONE;
    s.services.forEach((v, i) => routeOf(c, v.id).forEach((p, leg) => {
      if (p === path) at(rw.serviceSlots, i)[leg] = at(at(rw.serviceSlots, i), leg) + ONE;
    }));
  }
  if (rec) {
    rec.slotsOpen = rw.slots.slice();
    rec.seatsOpen = rw.seats.slice();
    rec.serviceSlotsOpen = rw.serviceSlots.map((a) => a.slice());
    rec.serviceSeatsOpen = rw.serviceSeats.map((a) => a.slice());
  }
  if (scope) {
    for (let p = 0; p < s.paths.length; p += 1) {
      const cs = scope.cleanSlots[p]!;
      if (cs > 0) rw.slots[p] = Math.max(0, rw.slots[p]! - cs);
      const ct = scope.cleanSeats[p]!;
      if (ct > 0) rw.seats[p] = Math.max(0, rw.seats[p]! - ct);
    }
    for (let v = 0; v < s.services.length; v += 1) {
      const cs = scope.cleanServiceSlots[v];
      if (cs) {
        const ss = rw.serviceSlots[v]!;
        for (let l = 0; l < ss.length; l += 1) ss[l] = Math.max(0, ss[l]! - (cs[l] ?? 0));
      }
      const ct = scope.cleanServiceSeats[v];
      if (ct) {
        const st = rw.serviceSeats[v]!;
        for (let l = 0; l < st.length; l += 1) st[l] = Math.max(0, st[l]! - (ct[l] ?? 0));
      }
    }
  }
  if (w.works) {
    for (let r = 0; r < s.regions.length; r += 1) {
      const ground = groundIn(c, r as RegionId);
      if (ground === null) continue;
      if (dirty && !dirty[r]) {
        rw.handling[r] = Math.max(0, (scope!.baseRound.handlingAfterLoaders[r] ?? LARGE) - scope!.cleanHandling[r]!);
      } else {
        rw.handling[r] = c.snap ? c.snap.loadingByGround[ground]! : loadingOf(s, w.works, ground);
      }
    }
    departed(c, rw);
    if (scope && (scope.restart || scope.fallbackFull)) return rw;
    seasonal(c, rw);
    if (scope && (scope.restart || scope.fallbackFull)) return rw;
  }
  staffSites(c, rw);
  return rw;
}

const recipesAtRegion = (c: Ctx, region: RegionId): Recipe[] => at(c.ix.sitesOf, region).flatMap((x) => recipesAt(c, x));

/** What left before now is on its way whatever the plan says since: it comes off the stores before anyone is served. */
function departed(c: Ctx, rw: RoundWork): void {
  const scope = c.scope;
  for (const t of c.w.works?.trains ?? []) {
    if (!gone(c, t.service)) continue;
    for (const l of t.loads) {
      const order = c.w.orders.find((o) => o.id === l.order);
      // A kit and its fitter go with their order, below.
      if (order?.terms.kind === 'kit' || l.from === undefined || l.to === undefined) continue;
      const key = `departed:${l.order ?? ''}:${l.pledge ?? ''}:${l.store ?? ''}:${l.from}:${l.to}:${l.good}:${t.service}`;
      if (scope && scope.cleanBaseShipments.has(key)) continue;
      const giver = order?.giver ?? c.w.pledges.find((p) => p.id === l.pledge)?.terms.giver ?? seatOf(c.w, l.from);
      ship(c, rw, {
        good: l.good, from: l.from, to: l.to, service: t.service, ordered: l.ordered ?? l.amount, order: l.order, pledge: l.pledge ?? null, giver,
        slotsPerUnit: ONE, kit: null, opens: null, loaded: l.amount, ...(l.store === undefined ? {} : { store: l.store }),
      }, 'departed');
    }
  }
}

/** People who come for the season are here if their train brought them. It runs before the week begins. */
function seasonal(c: Ctx, rw: RoundWork): void {
  const { s, w, scope } = c;
  for (const g of s.groups) {
    if (!g.comes) continue;
    const { service, seats } = g.comes;
    const regionDirty = !scope || scope.dirty[g.region] === 1 || scope.dirtyServices[service] === 1;
    if (!gone(c, service)) {
      for (const o of w.orders) {
        if (o.terms.kind !== 'travel' || o.terms.service !== service || o.terms.to !== g.region) continue;
        if (scope && !regionDirty && !scope.dirty[o.terms.from] && !scope.isOrderDirty(o.id)) continue;
        travel(c, rw, o, 'order');
      }
    }
    if (!regionDirty) continue;
    const row = at(w.groups, g.id);
    const expected = expectedCrews(c, g.id, rw.round);
    const came = rw.manifest.reduce((n, l) => n + (l.service === service && l.good === c.ix.seats && l.to === g.region ? l.amount : 0), 0);
    const before = row.here ?? 0;
    row.here = F(came >= seats && !rw.late.includes(service) ? expected : 0);
    if (row.here > before) c.ev.push({ type: 'crewArrived', group: g.id, crews: row.here, site: g.week.find((l) => l.site !== null)?.site ?? at(at(c.ix.sitesOf, g.region), 0), project: null });
  }
}
/** Seats an order asks for this round. */
function travel(c: Ctx, rw: RoundWork, o: OrderState, shipKind: RecordedShipment['kind'] = 'order'): void {
  const t = o.terms;
  if (t.kind !== 'travel' || c.ix.seats === null || !holds(o, rw.round)) return;
  const ordered = t.byRound[rw.round % c.s.length.roundsPerYear] ?? 0;
  if (ordered <= 0 || rw.manifest.some((l) => l.order === o.id)) return;
  ship(c, rw, { good: c.ix.seats, from: t.from, to: t.to, service: t.service, ordered, order: o.id, pledge: null, giver: o.giver, slotsPerUnit: ONE, kit: null, opens: null }, shipKind);
}

/** Puts every group's week to its sites and homes. */
function staffSites(c: Ctx, rw: RoundWork): void {
  const { s, w, scope } = c;
  const dirty = scope?.dirty ?? null;
  const limits = w.planned.limits;
  const hasLimits = limits.length > 0;
  let hasCrewLoans = false;
  for (let i = 0; i < w.orders.length; i += 1) {
    if (w.orders[i]!.terms.kind === 'crewLoan') { hasCrewLoans = true; break; }
  }
  const staffGroup = (g: WorldState['groups'][number]) => {
    const def = at(s.groups, g.id);
    const { here, all } = homeShare(c, g.id);
    if (all === 0) return;
    let limitShifts = -1;
    if (hasLimits) {
      for (let i = 0; i < limits.length; i += 1) {
        const l = limits[i]!;
        if (l.kind === 'week' && l.group === g.id) { limitShifts = l.shifts; break; }
      }
    }
    const lines: { site: SiteId; shifts: number; project?: ProjectId }[] = [];
    const week = g.week;
    const wLen = week.length;
    let askedW = 0;
    let askedM = 0;
    for (let i = 0; i < wLen; i += 1) {
      const l = week[i]!;
      if (l.kind === 'assigned') {
        if (l.sex === 'women') askedW += l.shifts;
        else askedM += l.shifts;
      }
    }
    const mostW = limitShifts >= 0 ? Math.floor((limitShifts * def.crews.women) / ONE) : askedW;
    const mostM = limitShifts >= 0 ? Math.floor((limitShifts * def.crews.men) / ONE) : askedM;
    const regionDirty = !dirty || dirty[def.region] === 1;
    const homeRow = regionDirty ? at(rw.home, def.region) : null;
    let hasProjects = false;
    for (let sIdx = 0; sIdx < 2; sIdx += 1) {
      const sex = sIdx === 0 ? 'women' : 'men';
      const asked = sIdx === 0 ? askedW : askedM;
      const most = sIdx === 0 ? mostW : mostM;
      for (let i = 0; i < wLen; i += 1) {
        const l = week[i]!;
        if (l.sex !== sex) continue;
        if (l.kind === 'assigned' && l.site !== null) {
          let shifts = Math.floor((l.shifts * here) / all);
          if (most < asked) shifts = Math.floor((shifts * most) / asked);
          if (l.project === undefined) lines.push({ site: l.site, shifts });
          else { lines.push({ site: l.site, shifts, project: l.project }); hasProjects = true; }
        } else if (l.kind === 'household' && l.process !== null && homeRow) {
          homeRow[l.process] = homeRow[l.process]! + hereOf(c, def, l.shifts);
        }
      }
    }
    if (lines.length > 1) lines.sort((a, b) => a.site - b.site);
    for (let i = 0; i < lines.length; i += 1) {
      const l = lines[i]!;
      if (!dirty || dirty[at(s.sites, l.site).region]) {
        if (l.project === undefined) rw.staff[l.site] = rw.staff[l.site]! + l.shifts;
        else crewAt(c, rw, l.project).any += l.shifts;
      }
    }
    const skills = g.skills;
    for (let si = 0; si < skills.length; si += 1) {
      const k = skills[si]!;
      let lent = 0;
      if (hasCrewLoans) {
        for (let oi = 0; oi < w.orders.length; oi += 1) {
          const o = w.orders[oi]!;
          if (o.terms.kind === 'crewLoan' && o.terms.group === g.id && o.terms.skill === k.skill && holds(o, rw.round)) lent += o.terms.crews;
        }
      }
      let left = Math.floor((Math.max(0, k.crews - lent) * at(s.skills, k.skill).shiftsPerCrew) / ONE);
      if (left <= 0) continue;
      // Those with a trade go to the building site that waits for it, then to their posts.
      if (hasProjects) {
        for (let i = 0; i < lines.length && left > 0; i += 1) {
          const l = lines[i]!;
          if (l.project === undefined || tradeOf(c, l.project, k.skill) <= 0) continue;
          const give = Math.min(left, l.shifts);
          if (!dirty || dirty[at(s.sites, l.site).region]) {
            const row = crewAt(c, rw, l.project).trained;
            row[k.skill] = row[k.skill]! + give;
          }
          left -= give;
        }
        for (let i = 0; i < lines.length && left > 0; i += 1) {
          const l = lines[i]!;
          if (l.project !== undefined) continue;
          const give = Math.min(left, l.shifts);
          if (!dirty || dirty[at(s.sites, l.site).region]) {
            const row = rw.trained[l.site]!;
            row[k.skill] = row[k.skill]! + give;
          }
          left -= give;
        }
      } else {
        for (let i = 0; i < lines.length && left > 0; i += 1) {
          const l = lines[i]!;
          const give = Math.min(left, l.shifts);
          if (!dirty || dirty[at(s.sites, l.site).region]) {
            const row = rw.trained[l.site]!;
            row[k.skill] = row[k.skill]! + give;
          }
          left -= give;
        }
      }
    }
  };
  if (dirty) {
    for (let i = 0; i < scope!.dirtyList.length; i += 1) {
      const gids = c.ix.groupsOf[scope!.dirtyList[i]!]!;
      for (let j = 0; j < gids.length; j += 1) staffGroup(w.groups[gids[j]!]!);
    }
    // Check if any clean group staffs a project in a dirty region (railGangs).
    if (w.works && w.works.projects.length > 0) {
      let hasDirtyLineProject = false;
      for (let i = 0; i < w.works.projects.length; i += 1) {
        const p = w.works.projects[i]!;
        if (p.what.kind === 'line' && dirty[at(s.sites, p.site).region]) { hasDirtyLineProject = true; break; }
      }
      if (hasDirtyLineProject) {
        for (let gi = 0; gi < w.groups.length; gi += 1) {
          const g = w.groups[gi]!;
          if (dirty[at(s.groups, g.id).region]) continue;
          for (let li = 0; li < g.week.length; li += 1) {
            const l = g.week[li]!;
            if (l.project !== undefined && l.site !== null && dirty[at(s.sites, l.site).region]) { staffGroup(g); break; }
          }
        }
      }
    }
  } else {
    for (let gi = 0; gi < w.groups.length; gi += 1) staffGroup(w.groups[gi]!);
  }
  if (hasCrewLoans) {
    for (const o of w.orders) {
      if (o.terms.kind !== 'crewLoan' || !holds(o, rw.round)) continue;
      if (dirty && !dirty[o.terms.to]) continue;
      const { group, skill, to, crews } = o.terms;
      const { all } = homeShare(c, group);
      const assigned = at(w.groups, group).week.reduce((n, l) => n + (l.kind === 'assigned' ? l.shifts : 0), 0);
      const each = skill !== null ? at(s.skills, skill).shiftsPerCrew : all === 0 ? 0 : Math.floor((assigned * ONE) / all);
      const shifts = Math.floor((crews * each) / ONE);
      const pool = at(rw.loan, to);
      pool.any += shifts;
      if (skill !== null) pool.trained[skill] = at(pool.trained, skill) + shifts;
    }
  }
  if (c.bump?.kind === 'shifts') rw.staff[c.bump.site] = at(rw.staff, c.bump.site) + ONE;
}

/** The shifts that came to a project so far. */
export function crewAt(c: Ctx, rw: RoundWork, project: ProjectId): { any: number; trained: number[] } {
  const row = rw.crews.get(project) ?? { any: 0, trained: zeros(c.s.skills.length) };
  rw.crews.set(project, row);
  return row;
}
/** Shifts of a trade the present stage of a project takes. */
function tradeOf(c: Ctx, project: ProjectId | undefined, skill: number): number {
  const p = projectOf(c, project);
  return p ? (stagesOf(c, p.what)[p.stage]?.shifts ?? []).reduce((n, x) => n + (x.skill === skill ? x.shifts : 0), 0) : 0;
}

/** What a region can still draw of a stored good. */
export function available(c: Ctx, rw: RoundWork, region: RegionId, good: GoodId, sowing: boolean | 'seedOnly'): number {
  let sum = 0;
  for (const site of at(c.ix.sitesOf, region)) {
    if (sowing !== 'seedOnly') sum += at(at(rw.free, site), good);
    if (sowing) sum += at(at(rw.seed, site), good);
  }
  return sum;
}

/** Draws a stored good in the region, by lowest site id. Sowing empties the seed reserve first. */
export function draw(c: Ctx, rw: RoundWork, region: RegionId, good: GoodId, amount: number, from: 'free' | 'sowing' | 'seedOnly' | 'levy'): void {
  let left = amount;
  const tables = from === 'seedOnly' ? [rw.seed] : from === 'sowing' ? [rw.seed, rw.free] : from === 'levy' ? [rw.free, rw.kept, rw.seed] : [rw.free];
  for (const t of tables) {
    for (const site of at(c.ix.sitesOf, region)) {
      if (left === 0) return;
      const row = at(t, site);
      const take = Math.min(left, at(row, good));
      if (take <= 0) continue;
      row[good] = at(row, good) - take;
      left -= take;
      addStock(c.w, site, good, -take);
      if (from === 'sowing' || from === 'seedOnly') at(rw.sown, site)[good] = at(at(rw.sown, site), good) + take;
      if (t !== rw.free) c.ev.push({ type: 'reserveOpened', site, good, amount: F(take), purpose: t === rw.seed ? 'seed' : 'emergency' });
    }
  }
  if (left !== 0) throw new RangeError('drew more than there is');
}

const inputKey = (r: Recipe, good: number) => `in:${r.site}:${r.process}:${good}`;

/** Most runs the crews at a site can work. */
function staffed(c: Ctx, rw: RoundWork, r: Recipe): number {
  const need = shiftsOf(c, r);
  const loan = at(rw.loan, r.region);
  let most = LARGE;
  if (need.assigned > 0) most = Math.min(most, Math.floor(((at(rw.staff, r.site) + loan.any) * ONE) / need.assigned));
  need.trained.forEach((n, skill) => {
    if (n > 0) most = Math.min(most, Math.floor(((at(at(rw.trained, r.site), skill) + at(loan.trained, skill)) * ONE) / n));
  });
  if (need.household > 0) most = Math.min(most, Math.floor((at(at(rw.home, r.region), r.process) * ONE) / need.household));
  return most;
}

/** Takes the shifts of some runs off the rota. */
function useShifts(c: Ctx, rw: RoundWork, r: Recipe, runs: number): void {
  const need = shiftsOf(c, r);
  const loan = at(rw.loan, r.region);
  const own = at(rw.trained, r.site);
  need.trained.forEach((n, skill) => {
    const use = Math.floor((n * runs) / ONE);
    const here = Math.min(use, at(own, skill));
    own[skill] = at(own, skill) - here;
    loan.trained[skill] = Math.max(0, at(loan.trained, skill) - (use - here));
  });
  const use = Math.floor((need.assigned * runs) / ONE);
  const here = Math.min(use, at(rw.staff, r.site));
  rw.staff[r.site] = at(rw.staff, r.site) - here;
  loan.any = Math.max(0, loan.any - (use - here));
  own.forEach((n, skill) => { own[skill] = Math.min(n, at(rw.staff, r.site)); });
  const home = at(rw.home, r.region);
  home[r.process] = Math.max(0, at(home, r.process) - Math.floor((need.household * runs) / ONE));
}

/** Runs a process as far as crews, inputs and limits allow. Returns the runs. */
function work(c: Ctx, rw: RoundWork, r: Recipe, wanted: number): number {
  if (wanted <= 0) return 0;
  const { s, w } = c;
  let runs = wanted;
  let cause: Cause | null = null;
  const sows = at(c.ix.sows, r.process);
  const crews = staffed(c, rw, r);
  if (crews < runs) {
    const need = shiftsOf(c, r);
    runs = Math.max(0, crews);
    cause = { kind: 'shifts', short: Math.ceil(((need.assigned + need.household) * (wanted - runs)) / ONE) };
  }
  for (const line of r.inputs) {
    if (line.amount <= 0) continue;
    const stored = at(s.goods, line.key).lasts === 'stored';
    if (stored && at(c.ix.cooks, r.process)) openStore(c, rw, r.region, line.key, Math.ceil((runs * line.amount + remainder(w, inputKey(r, line.key))) / line.per));
    let there = stored ? available(c, rw, r.region, line.key, sows.includes(line.key) && (r.def.seedOnly ? 'seedOnly' : true)) : at(at(rw.pool, r.region), line.key);
    for (const l of w.planned.limits) {
      if (l.kind === 'good' && l.region === r.region && l.good === line.key) there = Math.min(there, Math.max(0, l.perRound - at(at(rw.used, r.region), line.key)));
    }
    const rest = remainder(w, inputKey(r, line.key));
    // What earlier rounds left owing counts too, so no run starts on a thousandth that is not there.
    const most = Math.max(0, Math.floor((there * line.per - rest) / line.amount));
    if (sows.includes(line.key)) at(rw.sowing, r.region)[line.key] = at(at(rw.sowing, r.region), line.key) + Math.floor((wanted * line.amount) / line.per);
    if (most < runs) {
      runs = most;
      cause = { kind: 'good', good: line.key, short: Math.max(0, Math.ceil((wanted * line.amount) / line.per) - there) };
    }
  }
  for (const line of r.ecology) {
    for (const l of w.planned.limits) {
      if (l.kind !== 'ecology' || l.region !== r.region || l.stock !== line.key) continue;
      const perRun = usage(c, line.key, line.amount);
      if (perRun <= 0) continue;
      const room = Math.max(0, l.perYear - at(at(w.stocks, line.key).byRegion, r.region));
      const most = Math.floor((room * line.per) / perRun);
      if (most < runs) {
        cause = { kind: 'ecology', stock: line.key, over: Math.ceil((perRun * (wanted - most)) / line.per) };
        runs = most;
      }
    }
  }
  if (runs < wanted && cause) {
    if (runs === 0) rw.still.set(`${r.site}:${r.process}`, cause.kind === 'shifts' ? 'noCrew' : 'noInputs');
    c.ev.push({ type: 'stoodIdle', site: r.site, process: r.process, want: cause.kind === 'shifts' ? 'crew' : 'inputs', ...(w.works && cause.kind === 'good' ? { good: cause.good } : {}) });
    at(w.sites, r.site).trouble = cause.kind === 'shifts' ? 'noCrew' : 'noInputs';
    c.trace?.idle.push({ round: rw.round, site: r.site, region: r.region, process: r.process, short: wanted - runs, cause });
  }
  rw.runs.set(`${r.site}:${r.process}`, runs);
  if (runs === 0) return 0;

  useShifts(c, rw, r, runs);
  for (const line of r.inputs) {
    const amount = carry(w, inputKey(r, line.key), runs * line.amount, line.per);
    at(rw.used, r.region)[line.key] = at(at(rw.used, r.region), line.key) + amount;
    if (at(s.goods, line.key).lasts === 'stored') draw(c, rw, r.region, line.key, amount, sows.includes(line.key) ? (r.def.seedOnly ? 'seedOnly' : 'sowing') : 'free');
    else at(rw.pool, r.region)[line.key] = at(at(rw.pool, r.region), line.key) - amount;
  }
  for (const line of r.ecology) affect(c, line.key, `eco:${r.site}:${r.process}:${line.key}`, Math.floor((runs * line.amount * drawTimes(c, r.process, line.key)) / ONE), line.per, r.region);
  if (r.technique) rw.worked.push(r.site);
  if (r.def.takes === 1) finish(c, rw, r, runs);
  if (r.def.takes > 1 || r.def.outputs.some((o) => at(s.goods, o.good).lasts === 'stored')) {
    w.actual.runs.push({
      id: id<RunId>(w.nextIds.run), site: r.site, process: r.process, runs: F(runs), startedRound: rw.round, postsRound: rw.round + r.def.takes,
    });
    w.nextIds.run += 1;
  }
  c.ev.push({ type: 'worked', site: r.site, process: r.process, runs: F(runs) });
  return runs;
}

/** What a run gives in the round it ends: goods that last the round, and trained crews. */
function finish(c: Ctx, rw: RoundWork, r: Recipe, runs: number): void {
  for (const o of r.def.outputs) {
    if (at(c.s.goods, o.good).lasts !== 'round') continue;
    at(rw.pool, r.region)[o.good] = at(at(rw.pool, r.region), o.good) + yieldOf(c, r, o.good, o.amount, runs);
  }
  for (const t of r.def.trains) rw.classes.push({ site: r.site, skill: t.skill, crews: Math.floor((t.crews * runs) / ONE) });
}

/** What some runs make of a good at the site's present rate, with the remainder carried. */
export function yieldOf(c: Ctx, r: Recipe, good: GoodId, amount: number, runs: number): number {
  const rate = rateOf(c, r);
  const rated = rate === ONE ? runs : carry(c.w, `rate:${r.site}:${r.process}:${good}`, runs * rate, ONE);
  return carry(c.w, `out:${r.site}:${r.process}:${good}`, rated * amount, ONE);
}

/** How much a change to a stock counts as use of it: what pushes it towards its danger. */
function usage(c: Ctx, stock: number, change: number): number {
  return at(c.s.stocks, stock).dangerIs === 'above' ? change : -change;
}

/** Changes an ecological stock and enters the use against a region. */
export function affect(c: Ctx, stock: number, key: string, product: number, per: number, region: RegionId, pathId?: PathId): void {
  if (c.scope && pathId !== undefined && c.scope.cleanPathTraffic[pathId]) {
    if (product % per !== 0 || remainder(c.w, key) !== 0) {
      c.scope.addPath(pathId);
      return;
    }
  }
  const remBefore = (c.rec && pathId !== undefined) ? remainder(c.w, key) : 0;
  const change = carry(c.w, key, product, per);
  if (c.rec && pathId !== undefined && (remBefore !== 0 || remainder(c.w, key) !== 0)) {
    c.rec.pathHasRem[pathId] = 1;
  }
  if (change === 0) return;
  const row = at(c.w.stocks, stock);
  const use = usage(c, stock, change);
  if (use > 0) row.byRegion[region] = F(at(row.byRegion, region) + use);
  const isYearly = at(c.s.stocks, stock).counts === 'yearlyBudget';
  if (c.scope) {
    c.scope.dirtyStockDelta[stock] = c.scope.dirtyStockDelta[stock]! + change;
    if (c.trace && isYearly) c.scope.dirtyCarbon += use;
    return;
  }
  row.level = F(row.level + change);
  if (c.trace && isYearly) c.trace.carbon += use;
  if (c.rec) {
    if (pathId !== undefined) {
      c.rec.stockByPath[stock]![pathId] = c.rec.stockByPath[stock]![pathId]! + change;
      if (isYearly) c.rec.carbonByPath[pathId] = c.rec.carbonByPath[pathId]! + use;
      if (c.rec.curPathEco) c.rec.curPathEco.push({ stock, delta: change, carbon: isYearly ? use : 0 });
    } else {
      c.rec.stockByRegion[stock]![region] = c.rec.stockByRegion[stock]![region]! + change;
      if (isYearly) c.rec.carbonByRegion[region] = c.rec.carbonByRegion[region]! + use;
    }
  }
}

/** Slots or seats still free on every leg, less what pledges have reserved for this round. */
function room(c: Ctx, rw: RoundWork, service: ServiceId, legs: PathId[], what: 'slots' | 'seats', own: PledgeId | null): { free: number; tightest: PathId | null } {
  if (!at(c.w.services, service).runs) return { free: 0, tightest: legs[0] ?? null };
  const route = routeOf(c, service);
  const onPath = what === 'slots' ? rw.slots : rw.seats;
  const onService = at(what === 'slots' ? rw.serviceSlots : rw.serviceSeats, service);
  let free = LARGE;
  let tightest: PathId | null = null;
  for (const path of legs) {
    let byPath = 0;
    let byService = 0;
    for (const row of at(c.w.paths, path).reserved) {
      if (row.round !== rw.round || row.pledge === own || row.pledge === null) continue;
      byPath += row[what];
      const thing = c.w.pledges.find((p) => p.id === row.pledge)?.terms.thing;
      if (thing && 'service' in thing && thing.service === service) byService += row[what];
    }
    const left = Math.max(0, Math.min(at(onPath, path) - byPath, at(onService, route.indexOf(path)) - byService));
    if (left < free) { free = left; tightest = path; }
  }
  return { free, tightest };
}
function occupy(c: Ctx, rw: RoundWork, service: ServiceId, legs: PathId[], what: 'slots' | 'seats', amount: number): void {
  const route = routeOf(c, service);
  const onPath = what === 'slots' ? rw.slots : rw.seats;
  const onService = at(what === 'slots' ? rw.serviceSlots : rw.serviceSeats, service);
  for (const path of legs) {
    onPath[path] = at(onPath, path) - amount;
    const leg = route.indexOf(path);
    onService[leg] = at(onService, leg) - amount;
  }
}

/** The late party: passengers whose train has no wagon to leave behind. */
function passengersLate(c: Ctx, rw: RoundWork, service: ServiceId, legs: PathId[]): boolean {
  if (c.w.works) return rw.late.includes(service);
  return at(c.s.services, service).freightSlots === 0 && behindOn(c, service).some((p) => legs.includes(p));
}

interface Shipment {
  good: GoodId; from: RegionId; to: RegionId; service: ServiceId; ordered: number;
  order: OrderId | null; pledge: PledgeId | null; giver: SeatId;
  /** Slots each unit takes. */
  slotsPerUnit: number;
  kit: KitState | null;
  /** A reserve this shipment may open, and how far. */
  opens: { site: SiteId; amount: number } | null;
  /** What a train that has left took with it. */
  loaded?: number;
  /** The store it is put away in on arrival. */
  store?: SiteId;
}

/** Loads one shipment and enters it in the sender's book. Returns what left. */
function ship(c: Ctx, rw: RoundWork, m: Shipment, shipKind: RecordedShipment['kind'] = 'order'): number {
  const { s, w, scope, rec } = c;
  const legs = legsOf(c, m.service, m.from, m.to) ?? (w.works ? [] : null);
  if (!legs) return 0;
  const shipKey = `${shipKind}:${m.order ?? ''}:${m.pledge ?? ''}:${m.store ?? ''}:${m.from}:${m.to}:${m.good}:${m.service}`;
  if (scope) scope.curShipKey = shipKey;
  const people = m.good === c.ix.seats;
  const what = people ? 'seats' : 'slots';
  const { free, tightest } = room(c, rw, m.service, legs, what, m.pledge);
  const slots = Math.floor((free * ONE) / m.slotsPerUnit);
  // Each load is put on by hand or machine at one end and taken off at the other.
  const hands = people || !w.works ? LARGE : Math.min(at(rw.handling, m.from), at(rw.handling, m.to));
  const fits = legs.length === 0 ? 0 : Math.min(slots, Math.floor((hands * ONE) / m.slotsPerUnit));
  const stored = at(s.goods, m.good).lasts === 'stored';
  const levy = at(rw.levy, m.from);
  if (m.opens && stored) {
    // A missed promise opens the reserve it named.
    const kept = at(rw.kept, m.opens.site);
    const seed = at(rw.seed, m.opens.site);
    const store = at(rw.free, m.opens.site);
    for (const from of [kept, seed]) {
      const take = Math.min(m.opens.amount, at(from, m.good));
      from[m.good] = at(from, m.good) - take;
      store[m.good] = at(store, m.good) + take;
      m.opens.amount -= take;
    }
  }
  let there = LARGE;
  if (m.kit) there = ONE;
  else if (stored) {
    if (scope && !scope.dirty[m.from]) {
      // Sender is clean: look up its base available amount for this shipment if recorded, else pull sender into D.
      const baseSh = scope.baseRound.shipments.find((x) => x.key === shipKey);
      if (baseSh) there = baseSh.there;
      else { scope.addRegion(m.from); return 0; }
    } else there = available(c, rw, m.from, m.good, false);
  } else if (!people) {
    if (scope && !scope.dirty[m.from]) {
      const baseSh = scope.baseRound.shipments.find((x) => x.key === shipKey);
      if (baseSh) there = baseSh.there;
      else { scope.addRegion(m.from); return 0; }
    } else there = at(at(rw.pool, m.from), m.good);
  }
  let left = Math.min(m.ordered, fits, there);
  if (left < Math.min(m.ordered, fits) && stored && !m.kit && levy > 0) {
    if (scope && !scope.dirty[m.from]) { scope.addRegion(m.from); return 0; }
    let held = 0;
    for (const site of at(c.ix.sitesOf, m.from)) held += at(at(rw.kept, site), m.good) + at(at(rw.seed, site), m.good);
    const taken = Math.min(levy, held, Math.min(m.ordered, fits) - left);
    rw.levy[m.from] = levy - taken;
    left += taken;
  }
  if (m.kit && left < ONE) left = 0;
  if (m.loaded !== undefined) {
    if (scope && !scope.dirty[m.from]) {
      const baseSh = scope.baseRound.shipments.find((x) => x.key === shipKey);
      if (baseSh) left = baseSh.left;
      else { scope.addRegion(m.from); return 0; }
    } else {
      let avail = 0;
      for (const site of at(c.ix.sitesOf, m.from)) avail += at(at(rw.free, site), m.good) + at(at(rw.kept, site), m.good) + at(at(rw.seed, site), m.good);
      left = stored ? Math.min(m.loaded, avail) : m.loaded;
    }
  }
  if (m.store !== undefined) {
    // What is put by is what found room: nobody was promised more.
    if (left <= 0) return 0;
    m = { ...m, ordered: left };
  }
  let handlingFromDelta = 0;
  let handlingToDelta = 0;
  if (w.works) {
    rw.manifest.push({ service: m.service, order: m.order, good: m.good, amount: F(left), ordered: F(m.ordered), from: m.from, to: m.to, ...(m.pledge === null ? {} : { pledge: m.pledge }), ...(m.store === undefined ? {} : { store: m.store }) });
    if (!people) {
      const cost = Math.floor((left * m.slotsPerUnit) / ONE);
      const fromBefore = at(rw.handling, m.from);
      rw.handling[m.from] = Math.max(0, fromBefore - cost);
      handlingFromDelta = fromBefore - rw.handling[m.from]!;
      const toBefore = at(rw.handling, m.to);
      rw.handling[m.to] = Math.max(0, toBefore - cost);
      handlingToDelta = toBefore - rw.handling[m.to]!;
    }
  }
  const usedUnits = left > 0 ? Math.floor((left * m.slotsPerUnit) / ONE) : 0;
  let shipPathEco: { stock: number; delta: number; carbon: number }[] | undefined;
  if (left > 0) {
    occupy(c, rw, m.service, legs, what, usedUnits);
    if (!scope || scope.dirty[m.from]) {
      if (!m.kit && stored) draw(c, rw, m.from, m.good, left, m.loaded !== undefined || left > there ? 'levy' : 'free');
      else if (!m.kit && !people) at(rw.pool, m.from)[m.good] = at(at(rw.pool, m.from), m.good) - left;
    }
    if (!people) {
      if (rec) rec.curPathEco = shipPathEco = [];
      for (const path of legs) for (const e of at(s.paths, path).ecologyPerSlot) {
        affect(c, e.stock, `path:${path}:${e.stock}`, usedUnits * e.amount, ONE, m.to, path);
      }
      if (rec) rec.curPathEco = null;
    }
  }
  if (left < m.ordered) {
    if (c.trace) {
      c.trace.loads.push({ round: rw.round, from: m.from, to: m.to, good: m.good, short: m.ordered - left, path: fits < Math.min(m.ordered, there) && slots <= hands ? tightest : null,
        ...(fits < Math.min(m.ordered, there) && hands < slots ? { loading: at(rw.handling, m.from) <= at(rw.handling, m.to) ? m.from : m.to } : {}) });
      if (rec) rec.loadShipKeys.push(shipKey);
      if (m.pledge !== null || (w.orders.some((o) => o.id === m.order && o.signedBy.includes(m.giver)) && !(people && gaveWay(c, rw, m)))) {
        c.trace.broken.push({ seat: m.giver });
        if (rec) rec.brokenOwners.push({ kind: 'ship', key: shipKey, id: m.order ?? m.pledge ?? -1 });
      }
    }
  }
  // A report leans towards what the centre asked for.
  const says = left + Math.floor(((m.ordered - left) * s.planning.reportLean) / ONE);
  const receipt: ReceiptState = {
    id: id<ReceiptId>(w.nextIds.receipt), order: m.order, pledge: m.pledge, good: m.good, from: m.from, to: m.to, service: m.service,
    round: rw.round, ordered: F(m.ordered), sent: F(says), received: F(0), receivedLate: F(0), teamSent: false, finding: null, ...(m.store === undefined ? {} : { store: m.store }),
  };
  w.nextIds.receipt += 1;
  w.receipts.push(receipt);
  if (left > 0) c.ev.push({ type: 'dispatched', receipt: receipt.id, good: m.good, amount: F(left), service: m.service });
  let recShip: RecordedShipment | undefined;
  if (rec || scope) {
    let legIndices: number[] | undefined;
    if (rec) {
      const route = routeOf(c, m.service);
      legIndices = new Array<number>(legs.length);
      for (let li = 0; li < legs.length; li += 1) legIndices[li] = route.indexOf(legs[li]!);
    }
    recShip = {
      key: shipKey, kind: shipKind, order: m.order, pledge: m.pledge, service: m.service, from: m.from, to: m.to, good: m.good, legs, legIndices,
      ordered: m.ordered, there, fits, left, slotsUsed: people ? 0 : usedUnits, seatsUsed: people ? usedUnits : 0,
      received: 0, waits: 0, kitId: m.kit?.id ?? null, handlingFromDelta, handlingToDelta, people,
      ...(shipPathEco && shipPathEco.length > 0 ? { pathEco: shipPathEco } : {}),
    };
    if (rec) rec.shipments.push(recShip);
    if (scope) scope.actualShipments.push(recShip);
  }
  if (people) {
    // Passengers are there in the round or not at all.
    const late = passengersLate(c, rw, m.service, legs) ? (w.works ? left : Math.min(ONE, left)) : 0;
    receipt.received = F(left - late);
    if (recShip) recShip.received = left - late;
    if (!scope || scope.dirty[m.to]) at(rw.pool, m.to)[m.good] = at(at(rw.pool, m.to), m.good) + left - late;
    entered(c, receipt);
  } else rw.loads.push({ receipt, left, legs, kit: m.kit?.id ?? null, pledge: m.pledge, recShip });
  return left;
}

/** The user's side of the double entry. */
function entered(c: Ctx, r: ReceiptState): void {
  if (r.received >= r.ordered) c.ev.push({ type: 'deliveryMade', receipt: r.id, order: r.order, good: r.good, amount: r.received, to: r.to });
  else c.ev.push({ type: 'deliveryMissed', receipt: r.id, order: r.order, good: r.good, short: F(r.ordered - r.received), to: r.to });
  if (r.sent !== r.received) c.ev.push({ type: 'receiptMismatch', receipt: r.id, sent: r.sent, received: r.received, gap: F(r.sent - r.received) });
}

/** The kit an order is about: the one under way to its site, or the first in the giver's stores. */
export function kitFor(c: Ctx, o: OrderState, t: KitTerms, taken: readonly KitId[]): KitState | null {
  const open = c.w.kits.filter((k) => k.kitType === t.kitType && !taken.includes(k.id));
  return open.find((k) => (k.status === 'moving' || k.status === 'waitingForCrew') && k.site === t.site && k.technique === t.technique)
    ?? open.find((k) => k.status === 'inStore' && seatOf(c.w, at(c.s.sites, k.site).region) === o.giver) ?? null;
}

/** The five lamps of a transfer. A lamp that is out names who holds the dependency. */
function lampsOf(c: Ctx, o: OrderState, t: KitTerms): KitState['lamps'] {
  const site = at(c.s.sites, t.site as SiteId);
  const card = at(c.s.techniques, t.technique as number);
  const here = seatOf(c.w, site.region);
  const claim = c.w.orders.some((x) => x.claim !== null && x.status === 'running' && x.basis === 'compulsory' && x.giver === here && x.recipient === o.giver);
  const first = card.makes.forRegions[0];
  const seatAt = (x: SiteId | null) => (x === null ? null : seatOf(c.w, at(c.s.sites, x).region));
  const crew = card.operators.crews.every((k) => at(c.ix.groupsOf, site.region).reduce((n, g) => n
    + at(c.w.groups, g).skills.reduce((m, x) => m + (x.skill === k.skill ? x.crews : 0), 0), 0) >= k.crews);
  const other = (seat: SeatId | null) => (seat === here ? null : seat);
  const madeHere = c.w.proposals.some((p) => p.status === 'accepted' && p.site === site.id
    && c.s.proposals.some((d) => d.key === p.key && d.effect.kind === 'partsMadeHere' && d.effect.technique === card.id));
  return {
    noClaimRenewed: claim ? o.giver : null,
    localNeedFirst: first === undefined || first === site.region ? null : seatOf(c.w, first),
    localCrew: crew ? null : other(seatAt(card.operators.trainedAt)),
    localParts: madeHere ? null : other(seatAt(card.upkeep.partsAt)),
    openDrawings: t.way === 'drawings' ? null : other(card.upkeep.drawingsHeldBy),
  };
}

/** Moves the kit of an order, and finds its fitter a seat. */
function moveKit(c: Ctx, rw: RoundWork, o: OrderState, t: KitTerms, taken: KitId[]): void {
  if (t.site === null || t.technique === null) return;
  const { s, w } = c;
  const kit = kitFor(c, o, t, taken);
  if (!kit) return;
  // Once its train has left without it, it waits for the next.
  if (kit.status === 'inStore' && t.service !== null && gone(c, t.service) && !carried(c, t.service, o.id, false)) return;
  taken.push(kit.id);
  const target = at(s.sites, t.site);
  const type = at(s.kitTypes, t.kitType);
  if (kit.status === 'inStore') {
    const from = at(s.sites, kit.site);
    if (c.scope && (!c.scope.dirty[from.region] || !c.scope.dirty[target.region])) {
      c.scope.addRegion(from.region);
      c.scope.addRegion(target.region);
      return;
    }
    if (from.region !== target.region) {
      if (t.service === null) return;
      const left = ship(c, rw, {
        good: type.good, from: from.region, to: target.region, service: t.service, ordered: ONE, order: o.id, pledge: null, giver: o.giver,
        slotsPerUnit: type.freightSlots, kit, opens: null,
      }, 'kit');
      if (left === 0) return;
      kit.status = 'moving';
    } else kit.status = 'waitingForCrew';
    addStock(w, from.id, type.good, -ONE);
    if (!c.scope || c.scope.dirty[from.region]) at(rw.free, from.id)[type.good] = Math.max(0, at(at(rw.free, from.id), type.good) - ONE);
    kit.site = t.site;
    kit.technique = t.technique;
    kit.way = t.way;
    kit.custody = t.custody;
    kit.lamps = lampsOf(c, o, t);
    if (t.project !== undefined) kit.project = t.project;
    c.ev.push({ type: 'kitMoved', kit: kit.id, site: kit.site, status: 'moving' });
  }
  const fitting = at(s.techniques, t.technique).fitting;
  if (needsBuilding(c, t.technique)) {
    // The fitter comes when the building is ready for the kit, to the project named or, if that is gone, to the next that waits.
    const waiting = waitingFor(c, target.id, t.technique);
    const project = waiting.find((p) => p.id === kit.project) ?? waiting[0];
    if (!project) return;
    kit.project = project.id;
    if (!atFitting(c, project)) return;
  }
  const home = at(s.seats, o.giver).regions;
  const from = home.find((r) => r === target.region) ?? home[0];
  if (from === undefined) return;
  if (t.way === 'fitter' && fitting && fitting.seats > 0 && from !== target.region) {
    // The kit's own train first, then any other that has a seat for the fitter.
    const trains = [...(t.service === null ? [] : [t.service]), ...s.services.map((v) => v.id).filter((v) => v !== t.service)];
    const ride = trains.map((v) => ({ v, legs: legsOf(c, v, from, target.region) }))
      .find((x) => x.legs !== null && room(c, rw, x.v, x.legs, 'seats', null).free >= fitting.seats && !passengersLate(c, rw, x.v, x.legs)
        && (!gone(c, x.v) || carried(c, x.v, o.id, true)));
    if (!ride?.legs) {
      if (c.rec) c.rec.fitterBlocked = true;
      if (c.scope) {
        for (const v of trains) {
          const legs = legsOf(c, v, from, target.region);
          if (!legs) continue;
          let expanded = false;
          if (c.scope.cleanServiceSeats[v]) { c.scope.addService(v); expanded = true; }
          for (const p of legs) {
            if (c.scope.cleanSeats[p]! > 0) { c.scope.addPath(p); expanded = true; }
          }
          if (expanded && c.scope.restart) return;
        }
      }
      c.ev.push({ type: 'stoodIdle', site: target.id, process: firstProcess(c, t.technique), want: 'slots' });
      return;
    }
    occupy(c, rw, ride.v, ride.legs, 'seats', fitting.seats);
    if (c.rec) {
      const route = routeOf(c, ride.v);
      const legIndices = ride.legs.map((p) => route.indexOf(p));
      c.rec.fitterSeats.push({ order: o.id, service: ride.v, legs: ride.legs, legIndices, seats: fitting.seats });
    }
    if (c.scope) c.scope.actualFitterSeats.push({ order: o.id, service: ride.v, legs: ride.legs, seats: fitting.seats });
    if (w.works && c.ix.seats !== null) rw.manifest.push({ service: ride.v, order: o.id, good: c.ix.seats, amount: fitting.seats, ordered: fitting.seats, from, to: target.region });
  }
  rw.fitters.push({ kit: kit.id, from, order: o.id });
}
/** Whether a traveller stays at home because a fitter of the same delegation has the seat. */
const gaveWay = (c: Ctx, rw: RoundWork, m: Shipment): boolean => c.w.works !== undefined && rw.manifest.some((l) => l.service === m.service && l.good === c.ix.seats && l.amount > 0
  && c.w.orders.some((o) => o.id === l.order && o.giver === m.giver && o.terms.kind === 'kit'));
/** Whether a train that has left took the kit of an order, or its fitter. */
const carried = (c: Ctx, service: ServiceId, order: OrderId, fitter: boolean): boolean => (c.w.works?.trains ?? [])
  .some((x) => x.service === service && x.loads.some((l) => l.order === order && l.amount > 0 && (l.good === c.ix.seats) === fitter));
const firstProcess = (c: Ctx, technique: number): ProcessId => at(at(c.s.techniques, technique).processes, 0).process;

/** Signed orders and pledges, equal ranks by rotating seat and then by id. */
function shipments(c: Ctx, rw: RoundWork): void {
  const { s, w, scope, rec } = c;
  if (rec) rec.handlingAfterLoaders = rw.handling.slice();
  const seats = s.seats.length;
  const turn = (seat: SeatId) => (seat - (rw.round % seats) + seats) % seats;
  const due: { seat: SeatId; rank: number; id: number; send: () => void }[] = [];
  const taken: KitId[] = [];
  const amount = (byRound: readonly number[]) => byRound[rw.round % s.length.roundsPerYear] ?? 0;
  for (const o of w.orders) {
    if (!holds(o, rw.round)) continue;
    const t = o.terms;
    if ((t.kind === 'delivery' || t.kind === 'travel') && w.works && (gone(c, t.service) || rw.manifest.some((l) => l.order === o.id))) continue;
    const base = { order: o.id, pledge: null, giver: o.giver, slotsPerUnit: ONE, kit: null, opens: null };
    if (t.kind === 'delivery' && amount(t.byRound) > 0) {
      if (scope) {
        const key = `order:${o.id}:::${t.from}:${t.to}:${t.good}:${t.service}`;
        if (scope.cleanBaseShipments.has(key)) continue;
      }
      due.push({ seat: o.giver, rank: 0, id: o.id, send: () => ship(c, rw, { ...base, good: t.good, from: t.from, to: t.to, service: t.service, ordered: amount(t.byRound) }, 'order') });
    } else if (t.kind === 'travel' && amount(t.byRound) > 0 && c.ix.seats !== null) {
      const { seats: good } = c.ix;
      if (scope) {
        const key = `order:${o.id}:::${t.from}:${t.to}:${good}:${t.service}`;
        if (scope.cleanBaseShipments.has(key)) continue;
      }
      due.push({ seat: o.giver, rank: 0, id: o.id, send: () => ship(c, rw, { ...base, good, from: t.from, to: t.to, service: t.service, ordered: amount(t.byRound) }, 'order') });
    } else if (t.kind === 'kit') {
      if (scope) {
        const targetRegion = t.site !== null ? at(s.sites, t.site).region : -1;
        const giverDirty = at(s.seats, o.giver).regions.some((r) => scope.dirty[r]);
        const targetDirty = targetRegion >= 0 && scope.dirty[targetRegion] === 1;
        const svcDirty = t.service !== null && scope.dirtyServices[t.service] === 1;
        if (!giverDirty && !targetDirty && !svcDirty && !scope.isOrderDirty(o.id)) continue;
      }
      // On a map a kit and its fitter go before whoever else the same delegation sends.
      due.push({ seat: o.giver, rank: w.works ? -1 : 0, id: o.id, send: () => moveKit(c, rw, o, t, taken) });
    }
  }
  for (const p of w.pledges) {
    const t = p.terms.thing;
    if (t.kind !== 'goods' || (w.works && gone(c, t.service))) continue;
    const late = p.status === 'missed' && p.terms.fallback.kind === 'openReserve';
    if (!(p.status === 'open' && p.terms.dueRound === rw.round) && !late) continue;
    const f = p.terms.fallback;
    const ordered = t.amount - p.received;
    if (ordered <= 0) continue;
    if (scope) {
      const key = `pledge::${p.id}::${t.from}:${t.to}:${t.good}:${t.service}`;
      if (scope.cleanBaseShipments.has(key)) continue;
    }
    due.push({
      seat: p.terms.giver, rank: 1, id: p.id, send: () => ship(c, rw, {
        good: t.good, from: t.from, to: t.to, service: t.service, ordered, order: null, pledge: p.id, giver: p.terms.giver, slotsPerUnit: ONE,
        kit: null, opens: late && f.kind === 'openReserve' ? { site: f.site, amount: f.amount } : null,
      }, 'pledge'),
    });
  }
  due.sort((a, b) => turn(a.seat) - turn(b.seat) || a.rank - b.rank || a.id - b.id);
  for (const d of due) {
    d.send();
    if (scope && (scope.restart || scope.fallbackFull)) return;
  }
  // What is to be kept takes the room that is left once everybody's grain for eating is aboard.
  const { spare } = s;
  if (spare) {
    const [from, to] = [at(s.sites, spare.from).region, at(s.sites, spare.store.site).region];
    const spareKey = `spareStore:::${spare.store.site}:${from}:${to}:${spare.good}:${spare.store.service}`;
    if (!scope || !scope.cleanBaseShipments.has(spareKey)) {
      const coming = w.actual.transit.reduce((n, t) => n + (w.receipts.some((r) => r.id === t.receipt && r.store !== undefined) ? t.amount : 0), 0);
      const keep = (w.planned.spare?.store ?? 0) - stockAt(w, spare.store.site, spare.good) - coming;
      if (keep > 0 && !(w.works && (gone(c, spare.store.service) || rw.manifest.some((l) => l.store !== undefined)))) {
        ship(c, rw, { good: spare.good, from, to, service: spare.store.service, ordered: keep, order: null, pledge: null, giver: seatOf(w, from) ?? at(s.seats, 0).id, slotsPerUnit: ONE, kit: null, opens: null, store: spare.store.site }, 'spareStore');
      }
    }
  }
  if (rec) rec.handlingAfterShipments = rw.handling.slice();
}

/** Other cities fetch what was set aside for them, with their own gangs and wagons, in the slots that are left on their line. */
function sendOn(c: Ctx, rw: RoundWork): void {
  const { spare } = c.s;
  const wanted = c.w.planned.spare?.cities ?? 0;
  if (!spare || wanted <= 0) return;
  if (c.scope && !c.scope.sendOnTouched) return;
  const region = at(c.s.sites, spare.from).region;
  if (c.scope && !c.scope.dirty[region]) {
    c.scope.addRegion(region);
    return;
  }
  const avail = available(c, rw, region, spare.good, false);
  const pathSlots = at(rw.slots, spare.path);
  const amount = Math.min(wanted, pathSlots, avail);
  if (c.rec && pathSlots < Math.min(wanted, avail)) c.rec.sendOnLimited = true;
  if (amount <= 0) return;
  draw(c, rw, region, spare.good, amount, 'free');
  rw.slots[spare.path] = at(rw.slots, spare.path) - amount;
  if (c.rec) c.rec.curPathEco = c.rec.sendOnEco;
  for (const e of at(c.s.paths, spare.path).ecologyPerSlot) affect(c, e.stock, `path:${spare.path}:${e.stock}`, amount * e.amount, ONE, region, spare.path);
  if (c.rec) c.rec.curPathEco = null;
  (c.w.sentOn ??= []).push({ round: rw.round, amount: F(amount) });
  c.ev.push({ type: 'sentOn', amount: F(amount), total: F(c.w.sentOn.reduce((n, x) => n + x.amount, 0)) });
  if (c.rec) { c.rec.sendOnAmount = amount; c.rec.sendOnSlots = amount; }
  if (c.scope) { c.scope.actualSendOnAmount = amount; c.scope.actualSendOnSlots = amount; }
}

/** The store that keeps spare grain opens by itself when a kitchen would stand without. Nobody has to order it. */
function openStore(c: Ctx, rw: RoundWork, region: RegionId, good: GoodId, wanted: number): void {
  const { spare } = c.s;
  if (!spare || spare.good !== good || at(c.s.sites, spare.store.site).region !== region) return;
  const { site } = spare.store;
  const take = Math.min(at(at(rw.kept, site), good), wanted - available(c, rw, region, good, false));
  if (take <= 0) return;
  at(rw.kept, site)[good] = at(at(rw.kept, site), good) - take;
  at(rw.free, site)[good] = at(at(rw.free, site), good) + take;
  c.ev.push({ type: 'reserveOpened', site, good, amount: F(take), purpose: 'emergency' });
}

/** People draw stored goods they need directly, up to a level of the plan. */
function drawNeeds(c: Ctx, rw: RoundWork, upTo: 'floors' | 'finalUses'): void {
  const dirty = c.scope?.dirty ?? null;
  const n = c.s.regions.length;
  const rows = [...c.w.planned[upTo]].sort((a, b) => ((a.region - (rw.round % n) + n) % n) - ((b.region - (rw.round % n) + n) % n) || a.good - b.good);
  for (const row of rows) {
    if (dirty && !dirty[row.region]) continue;
    if (at(c.s.goods, row.good).lasts !== 'stored') continue;
    const had = at(at(rw.drawn, row.region), row.good);
    const take = Math.min(row.perRound - had, available(c, rw, row.region, row.good, false));
    if (take <= 0) continue;
    draw(c, rw, row.region, row.good, take, 'free');
    at(rw.drawn, row.region)[row.good] = had + take;
  }
}

/** What the plan wants served of a good in a region. */
export function demandFor(c: Ctx, region: RegionId, good: GoodId): number {
  const planned = c.w.planned.finalUses.find((f) => f.region === region && f.good === good)?.perRound ?? 0;
  if (!c.w.works) return planned;
  // Nobody cooks for people who are not here.
  const absent = at(c.ix.groupsOf, region).reduce((n, id) => {
    const g = at(c.s.groups, id);
    const need = g.needs.reduce((m, x) => m + (x.good === good ? x.perRound : 0), 0);
    return n + need - hereOf(c, g, need);
  }, 0);
  return Math.max(0, planned - absent);
}

/** Runs that would cover what is still wanted of the goods a process feeds people with; null when it feeds nobody. */
function runsToServe(c: Ctx, rw: RoundWork, r: Recipe): number | null {
  let runs: number | null = null;
  for (const o of r.def.outputs) {
    if (!c.ix.servedInRound[o.good] || o.amount <= 0) continue;
    const left = Math.max(0, demandFor(c, r.region, o.good) - at(at(rw.pool, r.region), o.good));
    const perRun = o.amount * rateOf(c, r);
    if (perRun > 0) runs = Math.max(runs ?? 0, Math.ceil((left * ONE * ONE) / perRun));
  }
  return runs;
}

/** Crews carry on with what earlier rounds began. Where they are missing, the work falls a round behind. */
function carryOn(c: Ctx, rw: RoundWork): void {
  const { w } = c;
  const dirty = c.scope?.dirty ?? null;
  for (const run of [...w.actual.runs]) {
    if (run.startedRound >= rw.round) continue;
    if (dirty && !dirty[at(c.s.sites, run.site).region]) continue;
    const def = at(c.s.processes, run.process);
    const r = recipesAt(c, run.site).find((x) => x.process === run.process)
      ?? { site: run.site, region: at(c.s.sites, run.site).region, process: run.process, def, cap: 0, technique: false, inputs: [], ecology: [] };
    const can = Math.min(run.runs, staffed(c, rw, r));
    if (can > 0) useShifts(c, rw, r, can);
    if (can === run.runs) continue;
    c.ev.push({ type: 'stoodIdle', site: run.site, process: run.process, want: 'crew' });
    at(w.sites, run.site).trouble = 'noCrew';
    const need = shiftsOf(c, r);
    c.trace?.idle.push({
      round: rw.round, site: run.site, region: r.region, process: run.process, short: run.runs - can,
      cause: { kind: 'shifts', short: Math.ceil(((need.assigned + need.household) * (run.runs - can)) / ONE) },
    });
    if (can <= 0) { run.postsRound += 1; continue; }
    w.actual.runs.push({ ...run, id: id<RunId>(w.nextIds.run), runs: F(run.runs - can), postsRound: run.postsRound + 1 });
    w.nextIds.run += 1;
    run.runs = F(can);
  }
}

/** Damp, rot and leakage, before anyone is served. */
function losses(c: Ctx, rw: RoundWork, all: Recipe[]): void {
  for (const r of all) {
    if (r.def.kind !== 'loss') continue;
    const runs = wantedRuns(c, r, rw.round) + Math.floor((r.cap * extraLoss(c, r.process)) / ONE);
    if (runs === 0) continue;
    for (const line of r.inputs) {
      const wants = carry(c.w, inputKey(r, line.key), runs * line.amount, line.per);
      const lost = Math.min(wants, available(c, rw, r.region, line.key, false));
      if (lost === 0) continue;
      draw(c, rw, r.region, line.key, lost, 'free');
      c.ev.push({ type: 'stockLost', site: r.site, good: line.key, amount: F(lost) });
    }
  }
}

/** Wagons run in, or stand behind a train that goes first. */
function services(c: Ctx, rw: RoundWork): void {
  const { s, w, scope } = c;
  const dirty = scope?.dirty ?? null;
  // Yesterday's waiting wagon comes in first.
  const remainingTransit: typeof w.actual.transit = [];
  for (const t of w.actual.transit) {
    if (t.arrivesRound !== rw.round) { remainingTransit.push(t); continue; }
    const receipt = w.receipts.find((r) => r.id === t.receipt);
    if (!receipt) continue;
    if (dirty && !dirty[receipt.to] && !dirty[receipt.from]) { continue; }
    receipt.receivedLate = F(receipt.receivedLate + t.amount);
    arrive(c, rw, receipt, t.amount, w.kits.find((k) => k.status === 'moving' && s.kitTypes[k.kitType]?.good === receipt.good
      && at(s.sites, k.site).region === receipt.to)?.id ?? null);
    c.ev.push({ type: 'lateArrival', receipt: receipt.id, amount: t.amount });
  }
  w.actual.transit = remainingTransit;
  for (const service of s.services) {
    const own = rw.loads.filter((l) => l.receipt.service === service.id);
    if (own.length === 0) continue;
    const behind = rw.cleared.includes(service.id) ? [] : behindOn(c, service.id);
    const wholeTrain = rw.late.includes(service.id) && !rw.cleared.includes(service.id);
    const last = c.w.works ? undefined : [...own].reverse().find((l) => l.left > 0 && l.legs.some((p) => behind.includes(p)));
    for (const l of own) {
      const waits = wholeTrain ? l.left : l === last ? Math.min(ONE, l.left) : 0;
      l.receipt.received = F(l.left - waits);
      if (l.recShip) {
        l.recShip.received = l.left - waits;
        l.recShip.waits = waits;
      }
      if (l.left > waits) arrive(c, rw, l.receipt, l.left - waits, l.kit);
      if (waits > 0) {
        w.actual.transit.push({ receipt: l.receipt.id, amount: F(waits), arrivesRound: rw.round + 1, waits: 'behindPassengerTrain' });
        for (const d of s.proposals) {
          if (d.when.kind !== 'wagonWaits' || d.when.service !== service.id || c.trace || w.proposals.some((p) => p.key === d.key)) continue;
          const made = id<ProposalId>(w.nextIds.proposal);
          w.nextIds.proposal += 1;
          w.proposals.push({ id: made, key: d.key, site: d.site, round: rw.round, status: 'open', replicatedAt: [], critic: null });
          c.ev.push({ type: 'proposal', proposal: made, site: d.site, what: 'made' });
        }
      }
      entered(c, l.receipt);
    }
  }
  w.actual.transit.sort((a, b) => a.receipt - b.receipt);
}

/** Goods reach the region. They can be used from the next round, so they go into store past the working papers. */
function arrive(c: Ctx, rw: RoundWork, r: ReceiptState, amount: number, kit: KitId | null): void {
  if (kit !== null) {
    const k = c.w.kits.find((x) => x.id === kit);
    if (k) {
      k.status = 'waitingForCrew';
      c.ev.push({ type: 'kitMoved', kit: k.id, site: k.site, status: 'waitingForCrew' });
    }
    return;
  }
  if (at(c.s.goods, r.good).lasts === 'round') {
    if (!c.scope || c.scope.dirty[r.to]) at(rw.pool, r.to)[r.good] = at(at(rw.pool, r.to), r.good) + amount;
  } else if (r.store !== undefined) {
    addStock(c.w, r.store, r.good, amount);
    c.ev.push({ type: 'putAway', site: r.store, good: r.good, amount: F(amount) });
  } else addStock(c.w, depotOf(c, r.to, r.good, null), r.good, amount);
  if (r.pledge !== null) {
    const p = c.w.pledges.find((x) => x.id === r.pledge);
    if (p) p.received = F(p.received + amount);
  }
  const claim = c.w.orders.find((o) => o.id === r.order)?.claim;
  if (claim !== null && claim !== undefined) {
    const drawn = at(c.w.claims, claim).drawn;
    const row = drawn.find((q) => q.good === r.good);
    if (row) row.amount = F(row.amount + amount);
    else {
      drawn.push({ good: r.good, amount: F(amount) });
      drawn.sort((a, b) => a.good - b.good);
    }
  }
}

/** Kits are fitted after they arrive, with the shifts the workshop has left. */
function fitKits(c: Ctx, rw: RoundWork): void {
  const { s, w } = c;
  for (const f of rw.fitters) {
    const kit = w.kits.find((k) => k.id === f.kit);
    if (!kit || kit.status !== 'waitingForCrew' || kit.technique === null) continue;
    const card = at(s.techniques, kit.technique);
    const project = projectOf(c, kit.project);
    if (needsBuilding(c, kit.technique) && (!project || !atFitting(c, project))) continue;
    if (kit.way === 'fitter' && card.fitting) {
      if (c.scope && !c.scope.dirty[f.from]) { c.scope.addRegion(f.from); return; }
      const sites = at(c.ix.sitesOf, f.from);
      const short = card.fitting.shifts.some((n) => {
        const have = sites.reduce((sum, x) => sum + (n.skill === null ? at(rw.staff, x) : Math.min(at(rw.staff, x), at(at(rw.trained, x), n.skill))), 0);
        return have < n.shifts;
      });
      if (short) {
        c.ev.push({ type: 'stoodIdle', site: kit.site, process: firstProcess(c, kit.technique), want: 'crew' });
        continue;
      }
      for (const n of card.fitting.shifts) {
        let left: number = n.shifts;
        for (const x of sites) {
          const use = Math.min(left, at(rw.staff, x), n.skill === null ? LARGE : at(at(rw.trained, x), n.skill));
          rw.staff[x] = at(rw.staff, x) - use;
          if (n.skill !== null) at(rw.trained, x)[n.skill] = at(at(rw.trained, x), n.skill) - use;
          left -= use;
        }
        if (!project) continue;
        const crew = crewAt(c, rw, project.id);
        crew.any += n.shifts;
        if (n.skill !== null) crew.trained[n.skill] = at(crew.trained, n.skill) + n.shifts;
      }
    }
    if (project) project.kit = kit.id;
    kit.status = 'fitting';
    kit.readyRound = nextYear(s, rw.round) + (kit.way === 'drawings' ? card.fitting?.drawingsDelay ?? 0 : 0);
    c.ev.push({ type: 'kitMoved', kit: kit.id, site: kit.site, status: 'fitting' });
    const order = w.orders.find((o) => o.id === f.order);
    if (order) {
      order.status = 'ended';
      c.ev.push({ type: 'orderEnded', order: order.id });
    }
  }
}

/** Works the open round. The round is not over until closeRound has been called with what this returns. */
export function workRound(c: Ctx): RoundWork {
  const prevSnap = c.snap;
  const scope = c.scope;
  const dirty = scope?.dirty ?? null;
  c.snap = buildWorksSnap(c, true, dirty);
  try {
    const { s, w } = c;
    if (dirty) {
      for (let i = 0; i < scope!.dirtyList.length; i += 1) {
        for (const siteId of c.ix.sitesOf[scope!.dirtyList[i]!]!) at(w.sites, siteId).trouble = null;
      }
    } else {
      for (const x of w.sites) x.trouble = null;
    }
    const rw = open(c);
    if (scope && (scope.restart || scope.fallbackFull)) return rw;
    const all: Recipe[] = [];
    if (dirty) {
      for (let i = 0; i < scope!.dirtyList.length; i += 1) {
        for (const siteId of c.ix.sitesOf[scope!.dirtyList[i]!]!) {
          const list = recipesAt(c, siteId);
          for (let k = 0; k < list.length; k += 1) all.push(list[k]!);
        }
      }
    } else {
      for (let i = 0; i < w.sites.length; i += 1) {
        const list = recipesAt(c, w.sites[i]!.id);
        for (let k = 0; k < list.length; k += 1) all.push(list[k]!);
      }
    }

    // Accepted proposals take their shifts first: the cost shows in what else the site leaves undone.
    for (const p of w.proposals) {
      if (dirty && !dirty[at(s.sites, p.site).region]) continue;
      const def = s.proposals.find((d) => d.key === p.key);
      if (p.status !== 'accepted' || def?.effect.kind !== 'clearsWaitingWagon') continue;
      if ((w.works ? !rw.late.includes(def.effect.service) : behindOn(c, def.effect.service).length === 0) || at(rw.staff, p.site) < def.shifts) continue;
      rw.staff[p.site] = at(rw.staff, p.site) - def.shifts;
      rw.cleared.push(def.effect.service);
    }
    if (c.rec) c.rec.clearedServices = rw.cleared.slice();
    if (scope) scope.actualCleared = rw.cleared.slice();

    losses(c, rw, all);

    const isFinal = c.ix.isFinalProcess;
    const cooks: Recipe[] = [];
    const loaders: Recipe[] = [];
    const rest: Recipe[] = [];
    for (let i = 0; i < all.length; i += 1) {
      const r = all[i]!;
      if (c.ix.cooks[r.process]) cooks.push(r);
      else if (w.works && r.def.kind === 'work' && r.def.loads && r.cap > 0) loaders.push(r);
      else if (r.def.kind !== 'loss') rest.push(r);
    }
    const depth = c.ix.depth;
    cooks.sort((a, b) => isFinal[a.process]! - isFinal[b.process]!
      || (a.def.kind === 'household' ? 1 : 0) - (b.def.kind === 'household' ? 1 : 0)
      || depth[a.process]! - depth[b.process]! || a.site - b.site || a.process - b.process);
    // Cooking and what it runs on, the common kitchen before the homes.
    for (let i = 0; i < cooks.length; i += 1) {
      const r = cooks[i]!;
      const need = runsToServe(c, rw, r);
      const planned = wantedRuns(c, r, rw.round);
      work(c, rw, r, need === null ? planned : Math.min(planned, need));
    }
    drawNeeds(c, rw, 'floors');
    // Where loading is somebody's work, no more leaves or lands than those hands can move.
    if (loaders.length > 0) {
      const moved = new Map<RegionId, number>();
      for (const r of loaders) {
        const runs = work(c, rw, r, wantedRuns(c, r, rw.round));
        moved.set(r.region, (moved.get(r.region) ?? 0) + Math.floor((Math.floor((Math.floor((runs * rateOf(c, r)) / ONE) * (r.def.loads ?? 0)) / ONE) * loadingShare(c, r)) / ONE));
      }
      for (const [region, most] of moved) {
        const used = rw.manifest.reduce((n, l) => n + (l.good !== c.ix.seats && (l.from === region || l.to === region) ? l.amount : 0), 0);
        rw.handling[region] = Math.min(at(rw.handling, region), Math.max(0, most - used));
      }
    }
    if (c.bump?.kind === 'loading') rw.handling[c.bump.region] = at(rw.handling, c.bump.region) + ONE;
    shipments(c, rw);
    if (scope && (scope.restart || scope.fallbackFull)) return rw;
    sendOn(c, rw);
    if (scope && (scope.restart || scope.fallbackFull)) return rw;
    drawNeeds(c, rw, 'finalUses');
    carryOn(c, rw);
    rest.sort((a, b) => depth[a.process]! - depth[b.process]! || a.site - b.site || a.process - b.process);
    for (let i = 0; i < rest.length; i += 1) {
      const r = rest[i]!;
      work(c, rw, r, wantedRuns(c, r, rw.round));
    }
    services(c, rw);
    fitKits(c, rw);
    if (scope && (scope.restart || scope.fallbackFull)) return rw;
    if (scope) {
      verifyPartialRound(c);
      if (scope.restart || scope.fallbackFull) return rw;
    }
    // A well or a watercourse does its work by standing there.
    if (w.works) {
      if (dirty && c.snap) {
        const dList = scope!.dirtyList;
        for (let di = 0; di < dList.length; di += 1) {
          const r = dList[di]!;
          const sids = c.ix.sitesOf[r]!;
          for (let si = 0; si < sids.length; si += 1) {
            const bs = c.snap.buildingsBySite[sids[si]!];
            if (!bs) continue;
            for (let bi = 0; bi < bs.length; bi += 1) {
              const b = bs[bi]!;
              for (const e of effectsOf(c, b)) if (e.kind === 'ecology') affect(c, e.stock, `built:${b.id}:${e.stock}`, Math.trunc((e.amount * rechargeTimes(c, e.stock)) / ONE), 1, r);
            }
          }
        }
      } else {
        for (const b of w.works.buildings) {
          const bRegion = at(s.sites, b.site).region;
          if (dirty && !dirty[bRegion]) continue;
          for (const e of effectsOf(c, b)) if (e.kind === 'ecology') affect(c, e.stock, `built:${b.id}:${e.stock}`, Math.trunc((e.amount * rechargeTimes(c, e.stock)) / ONE), 1, bRegion);
        }
      }
    }
    workProjects(c, rw);
    if (c.trace) {
      if (dirty) {
        for (let i = 0; i < scope!.dirtyList.length; i += 1) {
          const r = scope!.dirtyList[i]!;
          for (const g of s.goods) if (g.lasts === 'stored') c.trace.spare.push({ round: rw.round, region: r, good: g.id, amount: available(c, rw, r, g.id, false) });
        }
      } else {
        for (const region of s.regions) for (const g of s.goods) {
          if (g.lasts === 'stored') c.trace.spare.push({ round: rw.round, region: region.id, good: g.id, amount: available(c, rw, region.id, g.id, false) });
        }
      }
    }
    return rw;
  } finally {
    c.snap = prevSnap;
  }
}
