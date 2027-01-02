// Region-scoped incremental replay. Replays only the regions an act touches,
// following effects through trains, slots, handling, kits, crews and pledges
// as far as they reach. `fullReplay` in planner.ts stays as the exact oracle.
import type { Fixed } from '../shared/fixed';
import type { PathId, RegionId, ServiceId, SiteId } from '../shared/ids';
import type { Scenario } from '../shared/scenario';
import type {
  GroupState, KitState, OrderState, PathState, RegionState, ServiceState, SiteState, StockState, WorldState,
} from '../shared/state';
import type { BuildingState, ProjectState, StretchState, TrackState, TrainState } from '../shared/works';
import {
  at, cloneTrace, cloneWorldForReplay, F, indexOf, ONE, routeOf,
  type BaseRecorder, type Bump, type Ctx, type RecordedShipment, type RoundScope, type Trace,
} from './base';
import { closeRound } from './close';
import { workRound } from './round';

/** Toggle for tests comparing incremental replay against fullReplay. */
export const incremental = { on: true };

/** Per-round trace slice recorded during a base replay. */
export interface BaseRoundTrace {
  idle: Trace['idle'];
  loads: Trace['loads'];
  loadShipKeys: string[];
  held: Trace['held'];
  missed: Trace['missed'];
  spare: Trace['spare'];
  broken: Trace['broken'];
  brokenOwners: BaseRecorder['brokenOwners'];
  stalls: Trace['stalls'];
  finished: Trace['finished'];
}

/** Recorded base replay of a WorldState as it stands, for reuse across trial replays. */
export interface BaseReplay {
  s: Scenario;
  /** Replay-normalised opening state (actual.stock = reported.stock, readyStage = -1, empty minutes/shortages/harvests). */
  input: WorldState;
  from: number;
  rounds: number;
  /** Per-round recorded shipments, capacities, stock/uptake/missed deltas. */
  roundData: BaseRecorder[];
  /** Per-round trace slices. */
  roundTrace: BaseRoundTrace[];
  /** Project ID -> region map across all rounds of the base replay (for filtering stalls/finished). */
  projectRegion: Map<number, RegionId>;
  /** Trains at the start of round k+1 (for skipping timetable when !trainsDirty). */
  nextTrains: TrainState[][];
  /** Total stock delta per round per stock across all regions and paths. */
  roundTotalStockDelta: number[][];
  /** Final state and full trace after all rounds. */
  endState: WorldState;
  endTrace: Trace;
}

/** Fast O(1) header check: whether `base` is from the same scenario, round, turn, and clock state as `state`. */
export function canUseBase(state: WorldState, s: Scenario, base: BaseReplay | null): boolean {
  if (base === null || base.s !== s) return false;
  const b = base.input;
  if (state.rng !== b.rng || (state.end === null) !== (b.end === null)) return false;
  if (state.end !== null && b.end !== null && !sameFlatObj(state.end, b.end)) return false;
  if (state.scenario.key !== b.scenario.key || state.scenario.version !== b.scenario.version) return false;
  if (!!state.works !== !!b.works) return false;
  const ac = state.clock;
  const bc = b.clock;
  const aPhase = ac.phase === 'congress' ? 'dispatch' : ac.phase;
  return ac.round === bc.round && ac.progress === bc.progress && ac.speed === bc.speed
    && ac.stage === bc.stage && ac.turn === bc.turn && aPhase === bc.phase;
}

/**
 * Exact structural equality between a live WorldState `a` and a normalised BaseReplay input `b`.
 * Checks every replay-relevant field (all fields except minutes, shortages, harvests,
 * seat readyStage, actual.stock [compared against a.reported.stock], non-transit receipts, and works.stalls).
 */
export function sameReplayInput(a: WorldState, b: WorldState): boolean {
  if (a.rng !== b.rng || (a.end === null) !== (b.end === null)) return false;
  if (a.end !== null && b.end !== null && !sameFlatObj(a.end, b.end)) return false;
  if (a.scenario.key !== b.scenario.key || a.scenario.version !== b.scenario.version) return false;
  const ac = a.clock;
  const bc = b.clock;
  const aPhase = ac.phase === 'congress' ? 'dispatch' : ac.phase;
  const bPhase = bc.phase === 'congress' ? 'dispatch' : bc.phase;
  if (ac.round !== bc.round || ac.progress !== bc.progress || ac.speed !== bc.speed || ac.stage !== bc.stage || ac.turn !== bc.turn || aPhase !== bPhase) return false;
  if (!sameFlatObj(a.nextIds, b.nextIds)) return false;
  if (!sameCommonRules(a.commonRules, b.commonRules)) return false;
  if (!sameStockTable(a.reported.stock, b.actual.stock)) return false;
  if (!sameRuns(a.actual.runs, b.actual.runs)) return false;
  if (!sameTransit(a.actual.transit, b.actual.transit)) return false;
  if (!sameRemainders(a.actual.remainders, b.actual.remainders)) return false;
  if (!sameActiveReceipts(a, b)) return false;
  if (!sameSeats(a.seats, b.seats)) return false;
  if (!samePlanned(a.planned, b.planned)) return false;
  if (a.regions.length !== b.regions.length) return false;
  for (let i = 0; i < a.regions.length; i += 1) if (!sameRegion(a.regions[i]!, b.regions[i]!)) return false;
  if (a.sites.length !== b.sites.length) return false;
  for (let i = 0; i < a.sites.length; i += 1) if (!sameSite(a.sites[i]!, b.sites[i]!)) return false;
  if (a.groups.length !== b.groups.length) return false;
  for (let i = 0; i < a.groups.length; i += 1) if (!sameGroup(a.groups[i]!, b.groups[i]!)) return false;
  if (a.paths.length !== b.paths.length) return false;
  for (let i = 0; i < a.paths.length; i += 1) if (!samePath(a.paths[i]!, b.paths[i]!)) return false;
  if (a.services.length !== b.services.length) return false;
  for (let i = 0; i < a.services.length; i += 1) if (!sameService(a.services[i]!, b.services[i]!)) return false;
  if (!sameStocks(a.stocks, b.stocks)) return false;
  if (!sameGoods(a.goods, b.goods)) return false;
  if (a.orders.length !== b.orders.length) return false;
  for (let i = 0; i < a.orders.length; i += 1) if (!sameOrder(a.orders[i]!, b.orders[i]!)) return false;
  if (!sameDeep(a.pledges, b.pledges)) return false;
  if (a.kits.length !== b.kits.length) return false;
  for (let i = 0; i < a.kits.length; i += 1) if (!sameKit(a.kits[i]!, b.kits[i]!)) return false;
  if (!sameDeep(a.claims, b.claims)) return false;
  if (!sameDeep(a.planning, b.planning)) return false;
  if (!sameDeep(a.proposals, b.proposals)) return false;
  if (!sameDeep(a.powers, b.powers)) return false;
  if (!sameDeep(a.conditions, b.conditions)) return false;
  if (!sameSentOn(a.sentOn, b.sentOn)) return false;
  if (!sameNumArrOpt(a.missedByYear, b.missedByYear)) return false;
  if (!sameDeep(a.waitingAppeals, b.waitingAppeals)) return false;
  if ((a.congress === null) !== (b.congress === null)) return false;
  if (a.congress && b.congress && !sameDeep(a.congress.appeals, b.congress.appeals)) return false;
  if (!!a.works !== !!b.works) return false;
  if (a.works && b.works) {
    if (!sameFlatObj(a.works.nextIds, b.works.nextIds)) return false;
    if (a.works.projects.length !== b.works.projects.length) return false;
    for (let i = 0; i < a.works.projects.length; i += 1) if (!sameProject(a.works.projects[i]!, b.works.projects[i]!)) return false;
    if (a.works.buildings.length !== b.works.buildings.length) return false;
    for (let i = 0; i < a.works.buildings.length; i += 1) if (!sameBuilding(a.works.buildings[i]!, b.works.buildings[i]!)) return false;
    if (a.works.tracks.length !== b.works.tracks.length) return false;
    for (let i = 0; i < a.works.tracks.length; i += 1) if (!sameTrack(a.works.tracks[i]!, b.works.tracks[i]!)) return false;
    if (a.works.stretches.length !== b.works.stretches.length) return false;
    for (let i = 0; i < a.works.stretches.length; i += 1) if (!sameStretch(a.works.stretches[i]!, b.works.stretches[i]!)) return false;
    if (!sameTrains(a.works.trains, b.works.trains)) return false;
  }
  return true;
}

function sameNumArr(a: readonly number[], b: readonly number[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (a[i] !== b[i]) return false;
  return true;
}

function sameNumArrOpt(a: readonly number[] | undefined, b: readonly number[] | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  return sameNumArr(a, b);
}

function sameQtyArr(a: readonly { good: number; amount: number }[], b: readonly { good: number; amount: number }[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i]!.good !== b[i]!.good || a[i]!.amount !== b[i]!.amount) return false;
  }
  return true;
}

function sameCommonRules(a: WorldState['commonRules'], b: WorldState['commonRules']): boolean {
  if (a === b) return true;
  return a.votingRule === b.votingRule && a.workingDay === b.workingDay && a.custody === b.custody
    && a.startsSuspended === b.startsSuspended && sameNumArr(a.noCollectionIn, b.noCollectionIn);
}

function sameRuns(a: WorldState['actual']['runs'], b: WorldState['actual']['runs']): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i]!;
    const y = b[i]!;
    if (x.id !== y.id || x.site !== y.site || x.process !== y.process || x.runs !== y.runs
      || x.startedRound !== y.startedRound || x.postsRound !== y.postsRound) return false;
  }
  return true;
}

function sameTransit(a: WorldState['actual']['transit'], b: WorldState['actual']['transit']): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i]!;
    const y = b[i]!;
    if (x.receipt !== y.receipt || x.amount !== y.amount || x.arrivesRound !== y.arrivesRound || x.waits !== y.waits) return false;
  }
  return true;
}

function sameRemainders(a: WorldState['actual']['remainders'], b: WorldState['actual']['remainders']): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i]!.key !== b[i]!.key || a[i]!.value !== b[i]!.value) return false;
  }
  return true;
}

function sameActiveReceipts(a: WorldState, b: WorldState): boolean {
  const transitLen = a.actual.transit.length;
  if (transitLen === 0) return b.receipts.length === 0;
  const ids = new Set<number>();
  for (let i = 0; i < transitLen; i += 1) ids.add(a.actual.transit[i]!.receipt);
  let bi = 0;
  for (let i = 0; i < a.receipts.length; i += 1) {
    const r = a.receipts[i]!;
    if (!ids.has(r.id)) continue;
    if (bi >= b.receipts.length) return false;
    const br = b.receipts[bi]!;
    if (r.id !== br.id || r.order !== br.order || r.pledge !== br.pledge || r.good !== br.good
      || r.from !== br.from || r.to !== br.to || r.service !== br.service || r.round !== br.round
      || r.ordered !== br.ordered || r.sent !== br.sent || r.received !== br.received
      || r.receivedLate !== br.receivedLate || r.store !== br.store) return false;
    bi += 1;
  }
  return bi === b.receipts.length;
}

function sameStocks(a: readonly StockState[], b: readonly StockState[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i]!;
    const y = b[i]!;
    if (x.id !== y.id || x.level !== y.level || x.insideLimit !== y.insideLimit || x.crossed !== y.crossed
      || !sameNumArr(x.byRegion, y.byRegion)) return false;
  }
  return true;
}

function sameGoods(a: WorldState['goods'], b: WorldState['goods']): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i]!;
    const y = b[i]!;
    if (x.id !== y.id || x.traded !== y.traded || x.tokenPrice !== y.tokenPrice
      || x.uptake.attended !== y.uptake.attended || x.uptake.unmet !== y.uptake.unmet || x.uptake.leftOver !== y.uptake.leftOver
      || !sameNumArr(x.freeIn, y.freeIn)) return false;
  }
  return true;
}

function sameSentOn(a: WorldState['sentOn'], b: WorldState['sentOn']): boolean {
  if (a === b) return true;
  if (!a || !b || a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    if (a[i]!.round !== b[i]!.round || a[i]!.amount !== b[i]!.amount) return false;
  }
  return true;
}

function sameRegion(a: RegionState, b: RegionState): boolean {
  if (a === b) return true;
  if (a.id !== b.id || a.seat !== b.seat || a.standing !== b.standing
    || a.popularAuthority !== b.popularAuthority || a.coerciveReach !== b.coerciveReach
    || a.roundsBelowFloor !== b.roundsBelowFloor || a.amnestyClosedUntil !== b.amnestyClosedUntil) return false;
  if (a.dead.hunger !== b.dead.hunger || a.dead.fighting !== b.dead.fighting
    || a.dead.disease !== b.dead.disease || a.dead.accident !== b.dead.accident) return false;
  const ac = a.control;
  const bc = b.control;
  if (ac.disposesOfSurplus !== bc.disposesOfSurplus || ac.dismissesLabour !== bc.dismissesLabour
    || ac.controlsSuccession !== bc.controlsSuccession || ac.tradesMeansOfProduction !== bc.tradesMeansOfProduction) return false;
  if ((a.district === null) !== (b.district === null)) return false;
  if (a.district && b.district) {
    const ad = a.district;
    const bd = b.district;
    if (ad.state !== bd.state || ad.roundsWinning !== bd.roundsWinning || ad.mealsAtFloor !== bd.mealsAtFloor
      || ad.councilSits !== bd.councilSits || ad.nothingTaken !== bd.nothingTaken || ad.outsideColumnGone !== bd.outsideColumnGone) return false;
  }
  if (a.tenure.length !== b.tenure.length) return false;
  for (let i = 0; i < a.tenure.length; i += 1) {
    if (a.tenure[i]!.form !== b.tenure[i]!.form || a.tenure[i]!.share !== b.tenure[i]!.share) return false;
  }
  return true;
}

function sameSite(a: SiteState, b: SiteState): boolean {
  if (a === b) return true;
  if (a.id !== b.id || a.technique !== b.technique || a.trouble !== b.trouble
    || a.mastery.roundsWorked !== b.mastery.roundsWorked || a.mastery.rate !== b.mastery.rate) return false;
  const ag = a.governance;
  const bg = b.governance;
  if (ag.direction !== bg.direction || ag.chosenBy !== bg.chosenBy || ag.recallable !== bg.recallable
    || ag.floorShifts !== bg.floorShifts || ag.incentive !== bg.incentive || ag.pieceRates !== bg.pieceRates) return false;
  if (a.reserves.length !== b.reserves.length) return false;
  for (let i = 0; i < a.reserves.length; i += 1) {
    const ar = a.reserves[i]!;
    const br = b.reserves[i]!;
    if (ar.good !== br.good || ar.amount !== br.amount || ar.purpose !== br.purpose) return false;
  }
  return true;
}

function sameGroup(a: GroupState, b: GroupState): boolean {
  if (a === b) return true;
  if (a.id !== b.id || a.here !== b.here || a.byHand !== b.byHand || a.certificates !== b.certificates || a.goodwill !== b.goodwill
    || a.weekPerCrew.women !== b.weekPerCrew.women || a.weekPerCrew.men !== b.weekPerCrew.men
    || a.freeTime.women !== b.freeTime.women || a.freeTime.men !== b.freeTime.men) return false;
  if (a.week.length !== b.week.length) return false;
  for (let i = 0; i < a.week.length; i += 1) {
    const x = a.week[i]!;
    const y = b.week[i]!;
    if (x.sex !== y.sex || x.kind !== y.kind || x.site !== y.site || x.process !== y.process
      || x.shifts !== y.shifts || x.project !== y.project) return false;
  }
  if (a.skills.length !== b.skills.length) return false;
  for (let i = 0; i < a.skills.length; i += 1) {
    if (a.skills[i]!.skill !== b.skills[i]!.skill || a.skills[i]!.crews !== b.skills[i]!.crews) return false;
  }
  if (a.away.length !== b.away.length) return false;
  for (let i = 0; i < a.away.length; i += 1) {
    const x = a.away[i]!;
    const y = b.away[i]!;
    if (x.crews !== y.crews || x.where !== y.where || x.until !== y.until) return false;
    if ((x.class === undefined) !== (y.class === undefined)) return false;
    if (x.class && y.class && (x.class.skill !== y.class.skill || x.class.site !== y.class.site)) return false;
  }
  if (!sameQtyArr(a.served, b.served) || !sameQtyArr(a.missed, b.missed)) return false;
  if (a.access.length !== b.access.length) return false;
  for (let i = 0; i < a.access.length; i += 1) {
    if (a.access[i]!.good !== b.access[i]!.good || a.access[i]!.share !== b.access[i]!.share) return false;
  }
  return true;
}

function samePath(a: PathState, b: PathState): boolean {
  if (a === b) return true;
  if (a.id !== b.id || a.freightSlots !== b.freightSlots || a.passengerSeats !== b.passengerSeats) return false;
  if ((a.closedBy === null) !== (b.closedBy === null)) return false;
  if (a.closedBy && b.closedBy) {
    if (a.closedBy.kind !== b.closedBy.kind) return false;
    if (a.closedBy.kind === 'band' && b.closedBy.kind === 'band' && a.closedBy.band !== b.closedBy.band) return false;
  }
  if (a.reserved.length !== b.reserved.length) return false;
  for (let i = 0; i < a.reserved.length; i += 1) {
    const x = a.reserved[i]!;
    const y = b.reserved[i]!;
    if (x.order !== y.order || x.pledge !== y.pledge || x.slots !== y.slots || x.seats !== y.seats || x.round !== y.round) return false;
  }
  return true;
}

function sameService(a: ServiceState, b: ServiceState): boolean {
  if (a === b) return true;
  if (a.id !== b.id || a.runs !== b.runs || a.window !== b.window || a.priority !== b.priority) return false;
  if (!sameNumArrOpt(a.route, b.route)) return false;
  if ((a.asks?.length ?? 0) !== (b.asks?.length ?? 0)) return false;
  if (a.asks && b.asks && a.asks.length > 0 && !sameDeep(a.asks, b.asks)) return false;
  return true;
}

function sameOrder(a: OrderState, b: OrderState): boolean {
  if (a === b) return true;
  if (a.id !== b.id || a.giver !== b.giver || a.recipient !== b.recipient || a.basis !== b.basis
    || a.firstRound !== b.firstRound || a.lastRound !== b.lastRound || a.status !== b.status
    || a.claim !== b.claim || a.title !== b.title) return false;
  if (a.author?.seat !== b.author?.seat || a.author?.round !== b.author?.round) return false;
  if (!sameNumArr(a.signedBy, b.signedBy)) return false;
  const ta = a.terms;
  const tb = b.terms;
  if (ta.kind !== tb.kind) return false;
  if (ta.kind === 'delivery' && tb.kind === 'delivery') {
    return ta.good === tb.good && ta.from === tb.from && ta.to === tb.to && ta.service === tb.service && sameNumArr(ta.byRound, tb.byRound);
  }
  if (ta.kind === 'travel' && tb.kind === 'travel') {
    return ta.from === tb.from && ta.to === tb.to && ta.service === tb.service && sameNumArr(ta.byRound, tb.byRound);
  }
  if (ta.kind === 'kit' && tb.kind === 'kit') {
    return ta.kitType === tb.kitType && ta.site === tb.site && ta.technique === tb.technique
      && ta.way === tb.way && ta.custody === tb.custody && ta.service === tb.service && ta.project === tb.project;
  }
  if (ta.kind === 'crewLoan' && tb.kind === 'crewLoan') {
    return ta.group === tb.group && ta.skill === tb.skill && ta.to === tb.to && ta.crews === tb.crews;
  }
  return sameFlatObj(ta, tb);
}

function sameKit(a: KitState, b: KitState): boolean {
  if (a === b) return true;
  if (a.id !== b.id || a.kitType !== b.kitType || a.status !== b.status || a.site !== b.site
    || a.technique !== b.technique || a.readyRound !== b.readyRound || a.way !== b.way
    || a.custody !== b.custody || a.project !== b.project) return false;
  const al = a.lamps;
  const bl = b.lamps;
  return al.noClaimRenewed === bl.noClaimRenewed && al.localNeedFirst === bl.localNeedFirst
    && al.localCrew === bl.localCrew && al.localParts === bl.localParts && al.openDrawings === bl.openDrawings;
}

function sameStretch(a: StretchState, b: StretchState): boolean {
  return a === b || (a.id === b.id && a.tracks === b.tracks && a.loops === b.loops && a.damage === b.damage);
}

function sameBuilding(a: BuildingState, b: BuildingState): boolean {
  return a === b || (a.id === b.id && a.type === b.type && a.site === b.site && a.use === b.use
    && a.builtRound === b.builtRound && a.idle === b.idle
    && a.spot.ground === b.spot.ground && a.spot.x === b.spot.x && a.spot.y === b.spot.y && a.spot.turn === b.spot.turn);
}

function sameTrack(a: TrackState, b: TrackState): boolean {
  return a === b || (a.id === b.id && a.work === b.work && a.builtRound === b.builtRound
    && a.spot.ground === b.spot.ground && a.spot.x === b.spot.x && a.spot.y === b.spot.y
    && a.spot.turn === b.spot.turn && a.spot.length === b.spot.length);
}

function sameProject(a: ProjectState, b: ProjectState): boolean {
  if (a === b) return true;
  if (a.id !== b.id || a.site !== b.site || a.seat !== b.seat || a.placedRound !== b.placedRound
    || a.status !== b.status || a.stage !== b.stage || a.done !== b.done || a.kit !== b.kit
    || a.shiftsLast !== b.shiftsLast || a.rank !== b.rank) return false;
  if (!sameQtyArr(a.delivered, b.delivered) || !sameQtyArr(a.used, b.used)) return false;
  if (!sameDeep(a.what, b.what)) return false;
  return true;
}

function sameTrains(a: readonly TrainState[], b: readonly TrainState[]): boolean {
  if (a === b) return true;
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i]!;
    const y = b[i]!;
    if (x.service !== y.service || x.status !== y.status || x.leavesAt !== y.leavesAt || x.arrivesAt !== y.arrivesAt
      || x.path !== y.path || x.stretch !== y.stretch || x.along !== y.along || x.behind !== y.behind || x.seats !== y.seats) return false;
    if (x.loads.length !== y.loads.length) return false;
    for (let j = 0; j < x.loads.length; j += 1) {
      const lx = x.loads[j]!;
      const ly = y.loads[j]!;
      if (lx.order !== ly.order || lx.good !== ly.good || lx.amount !== ly.amount || lx.ordered !== ly.ordered
        || lx.from !== ly.from || lx.to !== ly.to || lx.pledge !== ly.pledge || lx.store !== ly.store) return false;
    }
  }
  return true;
}

function sameFlatObj(a: object, b: object): boolean {
  if (a === b) return true;
  const ra = a as Record<string, unknown>;
  const rb = b as Record<string, unknown>;
  let ca = 0;
  for (const k in ra) {
    const va = ra[k];
    if (va === undefined) continue;
    ca += 1;
    if (!sameDeep(va, rb[k])) return false;
  }
  let cb = 0;
  for (const k in rb) if (rb[k] !== undefined) cb += 1;
  return ca === cb;
}

function sameDeep(a: unknown, b: unknown): boolean {
  if (a === b) return true;
  if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
  if (Array.isArray(a)) {
    if (!Array.isArray(b) || a.length !== b.length) return false;
    for (let i = 0; i < a.length; i += 1) if (!sameDeep(a[i], b[i])) return false;
    return true;
  }
  if (Array.isArray(b)) return false;
  return sameFlatObj(a, b);
}

function sameObjArray(a: readonly object[], b: readonly object[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) if (!sameFlatObj(a[i]!, b[i]!)) return false;
  return true;
}

function sameStockTable(a: WorldState['actual']['stock'], b: WorldState['actual']['stock']): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const ra = a[i]!;
    const rb = b[i]!;
    if (ra.length !== rb.length) return false;
    for (let j = 0; j < ra.length; j += 1) {
      if (ra[j]!.good !== rb[j]!.good || ra[j]!.amount !== rb[j]!.amount) return false;
    }
  }
  return true;
}

function sameSeats(a: WorldState['seats'], b: WorldState['seats']): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const sa = a[i]!;
    const sb = b[i]!;
    if (sa.id !== sb.id || sa.control !== sb.control || sa.line !== sb.line || sa.standing !== sb.standing || sa.votes !== sb.votes) return false;
    if (!sameObjArray(sa.trust, sb.trust)) return false;
  }
  return true;
}

function samePlanned(a: WorldState['planned'], b: WorldState['planned']): boolean {
  if (!sameObjArray(a.finalUses, b.finalUses)) return false;
  if (!sameObjArray(a.floors, b.floors)) return false;
  if (!sameDeep(a.limits, b.limits)) return false;
  if (a.runs.length !== b.runs.length) return false;
  for (let i = 0; i < a.runs.length; i += 1) {
    const ra = a.runs[i]!;
    const rb = b.runs[i]!;
    if (ra.site !== rb.site || ra.process !== rb.process || ra.byRound.length !== rb.byRound.length) return false;
    for (let j = 0; j < ra.byRound.length; j += 1) if (ra.byRound[j] !== rb.byRound[j]) return false;
  }
  if (!sameDeep(a.socialProduct, b.socialProduct)) return false;
  if (!sameDeep(a.spare, b.spare)) return false;
  return true;
}

/** Runs a full base replay and records per-round snapshots and shipment/stock/trace metadata. */
export function buildBaseReplay(state: WorldState, s: Scenario): BaseReplay {
  const input = cloneWorldForReplay(state, true);
  if (input.clock.phase === 'congress') input.clock.phase = 'dispatch';
  const w = cloneWorldForReplay(input, false);
  const trace: Trace = { idle: [], loads: [], held: [], missed: [], spare: [], carbon: 0, broken: [], stalls: [], finished: [] };
  const c: Ctx = { s, ix: indexOf(s), w, ev: [], trace, bump: null };
  const from = w.clock.round;
  const end = s.length.years === null ? Infinity : s.length.years * s.length.roundsPerYear;
  const rounds = w.end ? 0 : Math.min(s.rules.previewRounds, end - from);

  const roundData: BaseRecorder[] = [];
  const roundTrace: BaseRoundTrace[] = [];
  const projectRegion = new Map<number, RegionId>();
  const nextTrains: TrainState[][] = [];
  const roundTotalStockDelta: number[][] = [];
  const R = s.regions.length;
  const P = s.paths.length;
  const ST = s.stocks.length;
  const G = s.goods.length;

  for (let k = 0; k < rounds; k += 1) {
    if (w.works) {
      for (let i = 0; i < w.works.projects.length; i += 1) {
        const p = w.works.projects[i]!;
        if (!projectRegion.has(p.id)) projectRegion.set(p.id, at(s.sites, p.site).region);
      }
    }
    const rec: BaseRecorder = {
      roundIdx: k,
      late: [],
      handlingAfterLoaders: [],
      handlingAfterShipments: [],
      slotsOpen: [],
      seatsOpen: [],
      serviceSlotsOpen: [],
      serviceSeatsOpen: [],
      shipments: [],
      sendOnAmount: 0,
      sendOnSlots: 0,
      sendOnLimited: false,
      sendOnEco: [],
      pathHasRem: new Uint8Array(P),
      curPathEco: null,
      fitterSeats: [],
      fitterBlocked: false,
      clearedServices: [],
      stockByRegion: Array.from({ length: ST }, () => new Array<number>(R).fill(0)),
      stockByPath: Array.from({ length: ST }, () => new Array<number>(P).fill(0)),
      carbonByRegion: new Array<number>(R).fill(0),
      carbonByPath: new Array<number>(P).fill(0),
      missedByRegion: new Array<number>(R).fill(0),
      uptakeByGoodRegion: k === rounds - 1 ? Array.from({ length: G }, () => Array.from({ length: R }, () => ({ attended: 0, unmet: 0, leftOver: 0 }))) : null,
      traceStart: {
        idle: trace.idle.length,
        loads: trace.loads.length,
        held: trace.held.length,
        missed: trace.missed.length,
        spare: trace.spare.length,
        broken: trace.broken.length,
        stalls: trace.stalls.length,
        finished: trace.finished.length,
      },
      loadShipKeys: [],
      brokenOwners: [],
      pledgeStatusAfter: new Map(),
    };
    c.rec = rec;
    c.ev.length = 0;
    const rw = workRound(c);
    closeRound(c, rw);
    c.rec = null;

    roundData.push(rec);
    nextTrains.push(w.works ? w.works.trains.map((t) => ({ ...t, loads: t.loads.map((l) => ({ ...l })) })) : []);
    const totals = new Array<number>(ST).fill(0);
    for (let st = 0; st < ST; st += 1) {
      let sum = 0;
      const byR = rec.stockByRegion[st]!;
      for (let r = 0; r < R; r += 1) sum += byR[r]!;
      const byP = rec.stockByPath[st]!;
      for (let p = 0; p < P; p += 1) sum += byP[p]!;
      totals[st] = sum;
    }
    roundTotalStockDelta.push(totals);
    roundTrace.push({
      idle: trace.idle.slice(rec.traceStart.idle),
      loads: trace.loads.slice(rec.traceStart.loads),
      loadShipKeys: rec.loadShipKeys,
      held: trace.held.slice(rec.traceStart.held),
      missed: trace.missed.slice(rec.traceStart.missed),
      spare: trace.spare.slice(rec.traceStart.spare),
      broken: trace.broken.slice(rec.traceStart.broken),
      brokenOwners: rec.brokenOwners,
      stalls: trace.stalls.slice(rec.traceStart.stalls),
      finished: trace.finished.slice(rec.traceStart.finished),
    });
  }

  return {
    s,
    input,
    from,
    rounds,
    roundData,
    roundTrace,
    projectRegion,
    nextTrains,
    roundTotalStockDelta,
    endState: w,
    endTrace: trace,
  };
}

export interface DirtyInit {
  dirty: Uint8Array;
  dirtyServices: Uint8Array;
  dirtyPaths: Uint8Array;
  dirtyOrderIds: Set<number>;
  dirtyPledgeIds: Set<number>;
  dirtyKitIds: Set<number>;
  trainsDirty: boolean;
  spareDirty: boolean;
  globalDirty: boolean;
  dirtyCount: number;
  anyDiff: boolean;
}

/**
 * Self-contained diff of `w` against `base0` (`base.input`) to find all touched regions,
 * services, paths, orders, kits, or global changes. When `useReported` is true, compares
 * `w.reported.stock` against `base0.actual.stock` (for pre-clone plain checks).
 */
export function diffDirty(base0: WorldState, w: WorldState, s: Scenario, bump: Bump | null, useReported = false): DirtyInit {
  const ix = indexOf(s);
  const R = s.regions.length;
  const dirty = new Uint8Array(R);
  const dirtyServices = new Uint8Array(s.services.length);
  const dirtyPaths = new Uint8Array(s.paths.length);
  const dirtyOrderIds = new Set<number>();
  const dirtyPledgeIds = new Set<number>();
  const dirtyKitIds = new Set<number>();
  let trainsDirty = false;
  let spareDirty = false;
  let globalDirty = false;
  let anyDiff = bump !== null;
  let dirtyCount = 0;

  const markRegion = (r: number) => {
    if (r < 0 || r >= R || dirty[r]) return;
    dirty[r] = 1;
    dirtyCount += 1;
    anyDiff = true;
    // Static closure: relief components and cross-region yield grounds.
    for (const comp of ix.reliefCompsOfRegion[r]!) {
      for (const g of ix.reliefGroupsOfComp[comp]!) markRegion(at(s.groups, g).region);
    }
    const ground = ix.groundOf[r];
    if (ground !== null && ground !== undefined) {
      for (const p of ix.plotsOn[ground] ?? []) {
        for (const y of p.yields) markRegion(at(s.sites, y.site).region);
      }
    }
  };

  // Global / round-level invariants: if any differ, mark globalDirty immediately.
  if (w.rng !== base0.rng || (w.end === null) !== (base0.end === null) || !!w.works !== !!base0.works
    || w.clock.round !== base0.clock.round || w.clock.progress !== base0.clock.progress
    || w.clock.speed !== base0.clock.speed || w.clock.stage !== base0.clock.stage || w.clock.turn !== base0.clock.turn
    || (w.clock.phase === 'congress' ? 'dispatch' : w.clock.phase) !== base0.clock.phase) globalDirty = true;
  if (!globalDirty && w.end !== null && base0.end !== null && !sameFlatObj(w.end, base0.end)) globalDirty = true;
  if (!globalDirty && !sameCommonRules(w.commonRules, base0.commonRules)) globalDirty = true;
  if (!globalDirty && !sameRuns(w.actual.runs, base0.actual.runs)) globalDirty = true;
  if (!globalDirty && !sameTransit(w.actual.transit, base0.actual.transit)) globalDirty = true;
  if (!globalDirty && !sameRemainders(w.actual.remainders, base0.actual.remainders)) globalDirty = true;
  if (!globalDirty && !sameActiveReceipts(w, base0)) globalDirty = true;
  if (!globalDirty && !sameStocks(w.stocks, base0.stocks)) globalDirty = true;
  if (!globalDirty && !sameGoods(w.goods, base0.goods)) globalDirty = true;
  if (!globalDirty && !sameSeats(w.seats, base0.seats)) globalDirty = true;
  if (!globalDirty && !sameSentOn(w.sentOn, base0.sentOn)) globalDirty = true;
  if (!globalDirty && !sameNumArrOpt(w.missedByYear, base0.missedByYear)) globalDirty = true;
  if (!globalDirty && !sameDeep(w.planned.socialProduct, base0.planned.socialProduct)) globalDirty = true;
  if (!globalDirty && !sameDeep(w.powers, base0.powers)) globalDirty = true;
  if (!globalDirty && !sameDeep(w.conditions, base0.conditions)) globalDirty = true;
  if (!globalDirty && !sameDeep(w.claims, base0.claims)) globalDirty = true;
  if (!globalDirty && !sameDeep(w.proposals, base0.proposals)) globalDirty = true;
  if (!globalDirty && !sameDeep(w.pledges, base0.pledges)) globalDirty = true;
  if (!globalDirty && !sameDeep(w.planning, base0.planning)) globalDirty = true;
  if (!globalDirty && !sameDeep(w.waitingAppeals, base0.waitingAppeals)) globalDirty = true;
  if (!globalDirty && ((w.congress === null) !== (base0.congress === null))) globalDirty = true;
  if (!globalDirty && w.congress && base0.congress && !sameDeep(w.congress.appeals, base0.congress.appeals)) globalDirty = true;
  if (!globalDirty) {
    if (w.paths.length !== base0.paths.length) globalDirty = true;
    else {
      for (let i = 0; i < w.paths.length; i += 1) {
        if (!samePath(w.paths[i]!, base0.paths[i]!)) { globalDirty = true; break; }
      }
    }
  }

  if (globalDirty) {
    return { dirty, dirtyServices, dirtyPaths, dirtyOrderIds, dirtyPledgeIds, dirtyKitIds, trainsDirty, spareDirty, globalDirty: true, dirtyCount: R, anyDiff: true };
  }

  // Bump
  if (bump) {
    if (bump.kind === 'shifts' || bump.kind === 'mastery') markRegion(at(s.sites, bump.site).region);
    else if (bump.kind === 'loading') markRegion(bump.region);
    else if (bump.kind === 'path') {
      dirtyPaths[bump.path] = 1;
      const [a, b] = at(s.paths, bump.path).ends;
      markRegion(a);
      markRegion(b);
    }
  }

  // Regions
  for (let r = 0; r < R; r += 1) {
    if (!sameRegion(w.regions[r]!, base0.regions[r]!)) {
      if (w.regions[r]!.seat !== base0.regions[r]!.seat) globalDirty = true;
      markRegion(r);
    }
  }
  // Sites & stocks
  const wStock = useReported ? w.reported.stock : w.actual.stock;
  for (let i = 0; i < s.sites.length; i += 1) {
    if (!sameSite(w.sites[i]!, base0.sites[i]!) || !sameQtyArr(wStock[i]!, base0.actual.stock[i]!)) {
      markRegion(at(s.sites, i).region);
    }
  }
  // Groups
  for (let i = 0; i < s.groups.length; i += 1) {
    if (!sameGroup(w.groups[i]!, base0.groups[i]!)) {
      markRegion(at(s.groups, i).region);
      for (const l of w.groups[i]!.week) if (l.site !== null) markRegion(at(s.sites, l.site).region);
      for (const l of base0.groups[i]!.week) if (l.site !== null) markRegion(at(s.sites, l.site).region);
      for (const a of w.groups[i]!.away) if (a.class) markRegion(at(s.sites, a.class.site).region);
      for (const a of base0.groups[i]!.away) if (a.class) markRegion(at(s.sites, a.class.site).region);
    }
  }
  // Planned floors, finalUses, limits, runs, spare
  const wFloors = w.planned.floors;
  const bFloors = base0.planned.floors;
  if (wFloors.length === bFloors.length) {
    for (let i = 0; i < wFloors.length; i += 1) {
      const a = wFloors[i]!;
      const b = bFloors[i]!;
      if (a.region !== b.region || a.good !== b.good || a.perRound !== b.perRound) {
        markRegion(a.region);
        markRegion(b.region);
      }
    }
  } else {
    const map = new Map(bFloors.map((x) => [`${x.region}:${x.good}`, x.perRound]));
    for (const x of wFloors) if (map.get(`${x.region}:${x.good}`) !== x.perRound) markRegion(x.region);
    const map2 = new Map(wFloors.map((x) => [`${x.region}:${x.good}`, x.perRound]));
    for (const x of bFloors) if (map2.get(`${x.region}:${x.good}`) !== x.perRound) markRegion(x.region);
  }
  const wUses = w.planned.finalUses;
  const bUses = base0.planned.finalUses;
  if (wUses.length === bUses.length) {
    for (let i = 0; i < wUses.length; i += 1) {
      const a = wUses[i]!;
      const b = bUses[i]!;
      if (a.region !== b.region || a.good !== b.good || a.perRound !== b.perRound) {
        markRegion(a.region);
        markRegion(b.region);
      }
    }
  } else {
    const map = new Map(bUses.map((x) => [`${x.region}:${x.good}`, x.perRound]));
    for (const x of wUses) if (map.get(`${x.region}:${x.good}`) !== x.perRound) markRegion(x.region);
    const map2 = new Map(wUses.map((x) => [`${x.region}:${x.good}`, x.perRound]));
    for (const x of bUses) if (map2.get(`${x.region}:${x.good}`) !== x.perRound) markRegion(x.region);
  }
  if ((w.planned.limits.length > 0 || base0.planned.limits.length > 0) && !sameDeep(w.planned.limits, base0.planned.limits)) {
    const markLimit = (l: WorldState['planned']['limits'][number]) => {
      if (l.kind === 'week') markRegion(at(s.groups, l.group).region);
      else markRegion(l.region);
    };
    for (const l of w.planned.limits) markLimit(l);
    for (const l of base0.planned.limits) markLimit(l);
  }
  if (w.planned.runs.length !== base0.planned.runs.length) {
    const map = new Map(base0.planned.runs.map((r) => [`${r.site}:${r.process}`, r]));
    for (const r of w.planned.runs) {
      const prev = map.get(`${r.site}:${r.process}`);
      if (!prev || !sameNumArr(r.byRound, prev.byRound)) markRegion(at(s.sites, r.site).region);
    }
    const map2 = new Map(w.planned.runs.map((r) => [`${r.site}:${r.process}`, r]));
    for (const r of base0.planned.runs) if (!map2.has(`${r.site}:${r.process}`)) markRegion(at(s.sites, r.site).region);
  } else {
    for (let i = 0; i < w.planned.runs.length; i += 1) {
      const a = w.planned.runs[i]!;
      const b = base0.planned.runs[i]!;
      if (a.site !== b.site || a.process !== b.process || !sameNumArr(a.byRound, b.byRound)) {
        markRegion(at(s.sites, a.site).region);
        markRegion(at(s.sites, b.site).region);
      }
    }
  }
  const ws = w.planned.spare;
  const bs = base0.planned.spare;
  if (ws !== bs && (!ws || !bs || ws.cities !== bs.cities || ws.store !== bs.store)) {
    spareDirty = true;
    anyDiff = true;
    if (s.spare) {
      markRegion(at(s.sites, s.spare.from).region);
      markRegion(at(s.sites, s.spare.store.site).region);
      dirtyPaths[s.spare.path] = 1;
      dirtyServices[s.spare.store.service] = 1;
    }
  }

  // Services
  for (let i = 0; i < s.services.length; i += 1) {
    if (!sameService(w.services[i]!, base0.services[i]!)) {
      trainsDirty = true;
      anyDiff = true;
      dirtyServices[i] = 1;
      for (const p of routeOf({ s, w }, i as ServiceId)) dirtyPaths[p] = 1;
      for (const p of routeOf({ s, w: base0 }, i as ServiceId)) dirtyPaths[p] = 1;
    }
  }

  // Orders (fast path when index-aligned)
  const markOrder = (o: OrderState) => {
    dirtyOrderIds.add(o.id);
    anyDiff = true;
    const t = o.terms;
    if (t.kind === 'delivery' || t.kind === 'travel') {
      markRegion(t.from);
      markRegion(t.to);
      dirtyServices[t.service] = 1;
    } else if (t.kind === 'kit') {
      for (const r of at(s.seats, o.giver).regions) markRegion(r);
      if (t.site !== null) markRegion(at(s.sites, t.site).region);
      if (t.service !== null) dirtyServices[t.service] = 1;
    } else if (t.kind === 'crewLoan') {
      markRegion(at(s.groups, t.group).region);
      markRegion(t.to);
    } else {
      globalDirty = true;
    }
  };
  let ordersAligned = w.orders.length === base0.orders.length;
  if (ordersAligned) {
    for (let i = 0; i < w.orders.length; i += 1) {
      if (w.orders[i]!.id !== base0.orders[i]!.id) { ordersAligned = false; break; }
    }
  }
  if (ordersAligned) {
    for (let i = 0; i < w.orders.length; i += 1) {
      const a = w.orders[i]!;
      const b = base0.orders[i]!;
      if (!sameOrder(a, b)) { markOrder(a); markOrder(b); }
    }
  } else {
    const baseOrders = new Map(base0.orders.map((o) => [o.id, o]));
    const curOrders = new Map(w.orders.map((o) => [o.id, o]));
    for (const o of w.orders) {
      const prev = baseOrders.get(o.id);
      if (!prev || !sameOrder(o, prev)) {
        markOrder(o);
        if (prev) markOrder(prev);
      }
    }
    for (const o of base0.orders) if (!curOrders.has(o.id)) markOrder(o);
  }

  // Kits (fast path when index-aligned)
  let kitsAligned = w.kits.length === base0.kits.length;
  if (kitsAligned) {
    for (let i = 0; i < w.kits.length; i += 1) {
      if (w.kits[i]!.id !== base0.kits[i]!.id) { kitsAligned = false; break; }
    }
  }
  if (kitsAligned) {
    for (let i = 0; i < w.kits.length; i += 1) {
      const a = w.kits[i]!;
      const b = base0.kits[i]!;
      if (!sameKit(a, b)) {
        dirtyKitIds.add(a.id);
        markRegion(at(s.sites, a.site).region);
        markRegion(at(s.sites, b.site).region);
      }
    }
  } else {
    const baseKits = new Map(base0.kits.map((k) => [k.id, k]));
    for (const k of w.kits) {
      const prev = baseKits.get(k.id);
      if (!prev || !sameKit(k, prev)) {
        dirtyKitIds.add(k.id);
        markRegion(at(s.sites, k.site).region);
        if (prev) markRegion(at(s.sites, prev.site).region);
      }
    }
  }

  // Works (buildings, tracks, projects, stretches, trains)
  if (w.works && base0.works) {
    const ww = w.works;
    const bw = base0.works;
    for (let i = 0; i < ww.stretches.length; i += 1) {
      if (!sameStretch(ww.stretches[i]!, bw.stretches[i]!)) {
        trainsDirty = true;
        anyDiff = true;
        const stDef = at(s.map!.stretches, i);
        dirtyPaths[stDef.path] = 1;
        markRegion(at(s.sites, stDef.site).region);
      }
    }
    if (!sameTrains(ww.trains, bw.trains)) {
      trainsDirty = true;
      anyDiff = true;
    }

    // Buildings: fast prefix check (additions usually append at the end)
    const bMin = Math.min(ww.buildings.length, bw.buildings.length);
    let bAligned = true;
    for (let i = 0; i < bMin; i += 1) {
      if (ww.buildings[i]!.id !== bw.buildings[i]!.id) { bAligned = false; break; }
    }
    if (bAligned) {
      for (let i = 0; i < bMin; i += 1) {
        if (!sameBuilding(ww.buildings[i]!, bw.buildings[i]!)) {
          markRegion(at(s.sites, ww.buildings[i]!.site).region);
          markRegion(at(s.sites, bw.buildings[i]!.site).region);
        }
      }
      for (let i = bMin; i < ww.buildings.length; i += 1) markRegion(at(s.sites, ww.buildings[i]!.site).region);
      for (let i = bMin; i < bw.buildings.length; i += 1) markRegion(at(s.sites, bw.buildings[i]!.site).region);
    } else {
      const baseB = new Map(bw.buildings.map((b) => [b.id, b]));
      const curB = new Map(ww.buildings.map((b) => [b.id, b]));
      for (const b of ww.buildings) {
        const prev = baseB.get(b.id);
        if (!prev || !sameBuilding(b, prev)) markRegion(at(s.sites, b.site).region);
      }
      for (const b of bw.buildings) if (!curB.has(b.id)) markRegion(at(s.sites, b.site).region);
    }

    // Tracks: fast prefix check
    const tMin = Math.min(ww.tracks.length, bw.tracks.length);
    let tAligned = true;
    for (let i = 0; i < tMin; i += 1) {
      if (ww.tracks[i]!.id !== bw.tracks[i]!.id) { tAligned = false; break; }
    }
    if (tAligned) {
      for (let i = 0; i < tMin; i += 1) {
        if (!sameTrack(ww.tracks[i]!, bw.tracks[i]!)) {
          markRegion(at(s.map!.grounds, ww.tracks[i]!.spot.ground).region);
          markRegion(at(s.map!.grounds, bw.tracks[i]!.spot.ground).region);
        }
      }
      for (let i = tMin; i < ww.tracks.length; i += 1) markRegion(at(s.map!.grounds, ww.tracks[i]!.spot.ground).region);
      for (let i = tMin; i < bw.tracks.length; i += 1) markRegion(at(s.map!.grounds, bw.tracks[i]!.spot.ground).region);
    } else {
      const baseT = new Map(bw.tracks.map((t) => [t.id, t]));
      const curT = new Map(ww.tracks.map((t) => [t.id, t]));
      for (const t of ww.tracks) {
        const prev = baseT.get(t.id);
        if (!prev || !sameTrack(t, prev)) markRegion(at(s.map!.grounds, t.spot.ground).region);
      }
      for (const t of bw.tracks) if (!curT.has(t.id)) markRegion(at(s.map!.grounds, t.spot.ground).region);
    }

    // Projects: fast prefix check
    const pMin = Math.min(ww.projects.length, bw.projects.length);
    let pAligned = true;
    for (let i = 0; i < pMin; i += 1) {
      if (ww.projects[i]!.id !== bw.projects[i]!.id) { pAligned = false; break; }
    }
    if (pAligned) {
      for (let i = 0; i < pMin; i += 1) {
        if (!sameProject(ww.projects[i]!, bw.projects[i]!)) {
          markRegion(at(s.sites, ww.projects[i]!.site).region);
          markRegion(at(s.sites, bw.projects[i]!.site).region);
        }
      }
      for (let i = pMin; i < ww.projects.length; i += 1) markRegion(at(s.sites, ww.projects[i]!.site).region);
      for (let i = pMin; i < bw.projects.length; i += 1) markRegion(at(s.sites, bw.projects[i]!.site).region);
    } else {
      const baseP = new Map(bw.projects.map((p) => [p.id, p]));
      const curP = new Map(ww.projects.map((p) => [p.id, p]));
      for (const p of ww.projects) {
        const prev = baseP.get(p.id);
        if (!prev || !sameProject(p, prev)) markRegion(at(s.sites, p.site).region);
      }
      for (const p of bw.projects) if (!curP.has(p.id)) markRegion(at(s.sites, p.site).region);
    }
  }

  // Pull in spare source region if spare path is dirty.
  if (s.spare && dirtyPaths[s.spare.path]) markRegion(at(s.sites, s.spare.from).region);
  // Pull in cross-region crewLoans / railGangs / away training originating from dirty regions.
  if (anyDiff) {
    for (let pass = 0; pass < 2; pass += 1) {
      for (const o of w.orders) {
        if (o.terms.kind === 'crewLoan' && dirty[at(s.groups, o.terms.group).region]) markRegion(o.terms.to);
      }
      for (let r = 0; r < R; r += 1) {
        if (!dirty[r]) continue;
        for (const g of ix.groupsOf[r]!) {
          for (const l of w.groups[g]!.week) if (l.site !== null) markRegion(at(s.sites, l.site).region);
          for (const a of w.groups[g]!.away) if (a.class) markRegion(at(s.sites, a.class.site).region);
        }
      }
    }
  }

  return { dirty, dirtyServices, dirtyPaths, dirtyOrderIds, dirtyPledgeIds, dirtyKitIds, trainsDirty, spareDirty, globalDirty, dirtyCount, anyDiff };
}

/** Verifies that all shipments, sendOn, fitters and cleared wagons in a partial round did not leak effects to clean regions. */
export function verifyPartialRound(c: Ctx): void {
  const scope = c.scope;
  if (!scope) return;
  const { baseRound, dirty, dirtyServices, dirtyPaths, cleanBaseShipments } = scope;
  const baseByKey = new Map<string, RecordedShipment>();
  for (let i = 0; i < baseRound.shipments.length; i += 1) {
    const sh = baseRound.shipments[i]!;
    baseByKey.set(sh.key, sh);
  }
  const actualByKey = new Map<string, RecordedShipment>();
  for (let i = 0; i < scope.actualShipments.length; i += 1) {
    const sh = scope.actualShipments[i]!;
    actualByKey.set(sh.key, sh);
  }

  const expandResource = (sh: RecordedShipment) => {
    scope.addService(sh.service);
    for (let i = 0; i < sh.legs.length; i += 1) scope.addPath(sh.legs[i]!);
  };
  const expandForResource = (sh: RecordedShipment) => {
    scope.addRegion(sh.from);
    scope.addRegion(sh.to);
    expandResource(sh);
  };

  /** True when a shipment on `sh.service`/`sh.legs` could affect or be affected by clean shipments sharing those resources. */
  const resourceInterferes = (sh: RecordedShipment, b: RecordedShipment | undefined): boolean => {
    if (sh.kind === 'departed') return true;
    const capLimited = sh.left < Math.min(sh.ordered, sh.there) || (sh.kitId !== null && sh.left < ONE);
    if (!sh.people) {
      if (sh.slotsUsed > 0 || (b !== undefined && b.slotsUsed > 0)) {
        if (scope.cleanLimitedServiceSlots[sh.service]) return true;
        for (let i = 0; i < sh.legs.length; i += 1) {
          const p = sh.legs[i]!;
          if (scope.cleanLimitedPathSlots[p]) return true;
          if (scope.cleanPathTraffic[p] && baseRound.pathHasRem[p]) return true;
        }
      }
      if (capLimited) {
        for (let i = 0; i < sh.legs.length; i += 1) if (scope.cleanSlots[sh.legs[i]!]! > 0) return true;
        if ((!dirty[sh.to] && scope.cleanHandling[sh.to]! > 0) || (!dirty[sh.from] && scope.cleanHandling[sh.from]! > 0)) return true;
      }
      return false;
    }
    if (!c.w.works && ((sh.left > 0) !== (b !== undefined && b.left > 0))) return true;
    if (baseRound.fitterBlocked) return true;
    if (sh.seatsUsed > 0 || (b !== undefined && b.seatsUsed > 0)) {
      if (scope.cleanLimitedServiceSeats[sh.service]) return true;
      for (let i = 0; i < sh.legs.length; i += 1) if (scope.cleanLimitedPathSeats[sh.legs[i]!]) return true;
    }
    if (capLimited) {
      for (let i = 0; i < sh.legs.length; i += 1) if (scope.cleanSeats[sh.legs[i]!]! > 0) return true;
    }
    return false;
  };

  // Check every actual shipment against its base counterpart.
  for (let i = 0; i < scope.actualShipments.length; i += 1) {
    const sh = scope.actualShipments[i]!;
    const b = baseByKey.get(sh.key);
    if (!b) {
      scope.addRegion(sh.from);
      scope.addRegion(sh.to);
      if (resourceInterferes(sh, undefined)) expandResource(sh);
      continue;
    }
    const diffOutcome = sh.left !== b.left || sh.received !== b.received || sh.waits !== b.waits
      || sh.slotsUsed !== b.slotsUsed || sh.seatsUsed !== b.seatsUsed
      || sh.kitId !== b.kitId || sh.handlingFromDelta !== b.handlingFromDelta || sh.handlingToDelta !== b.handlingToDelta;
    if (diffOutcome) {
      scope.addRegion(sh.from);
      scope.addRegion(sh.to);
      if (resourceInterferes(sh, b)) expandResource(sh);
      continue;
    }
    // Shared path with a fractional remainder in base: expand path to keep path remainders exact.
    if (!sh.people && sh.slotsUsed > 0) {
      for (let li = 0; li < sh.legs.length; li += 1) {
        const p = sh.legs[li]!;
        if (scope.cleanPathTraffic[p] && baseRound.pathHasRem[p]) scope.addPath(p);
      }
    }
    // Condition S: capacity-limited in partial run where clean shipments also used the same resource,
    // and inputs (ordered or there) differed from base (so this shipment might have claimed more before a clean one).
    const capLimited = sh.left < Math.min(sh.ordered, sh.there);
    if (capLimited && (sh.ordered !== b.ordered || sh.there !== b.there)) {
      const sharesClean = sh.legs.some((p) => (sh.people ? scope.cleanSeats[p]! > 0 : scope.cleanSlots[p]! > 0))
        || (!sh.people && !dirty[sh.to] && scope.cleanHandling[sh.to]! > 0)
        || (!sh.people && !dirty[sh.from] && scope.cleanHandling[sh.from]! > 0);
      if (sharesClean) expandForResource(sh);
    }
  }
  // Check if any non-clean base shipment disappeared in the partial run.
  for (let i = 0; i < baseRound.shipments.length; i += 1) {
    const b = baseRound.shipments[i]!;
    if (cleanBaseShipments.has(b.key)) continue;
    if (!actualByKey.has(b.key)) {
      scope.addRegion(b.from);
      scope.addRegion(b.to);
      if (resourceInterferes(b, undefined)) expandResource(b);
    }
  }
  // Check sendOn
  if (scope.sendOnTouched && (scope.actualSendOnAmount !== baseRound.sendOnAmount || scope.actualSendOnSlots !== baseRound.sendOnSlots) && c.s.spare) {
    scope.addPath(c.s.spare.path);
  }
  // Check fitters
  const expandFitterIfNeeded = (service: ServiceId, legs: PathId[]) => {
    if (baseRound.fitterBlocked || scope.cleanLimitedServiceSeats[service] || legs.some((p) => scope.cleanLimitedPathSeats[p])) {
      scope.addService(service);
      for (const p of legs) scope.addPath(p);
    }
  };
  for (const f of scope.actualFitterSeats) {
    const bf = baseRound.fitterSeats.find((x) => x.order === f.order);
    if (!bf || bf.service !== f.service || bf.seats !== f.seats) {
      expandFitterIfNeeded(f.service, f.legs);
      if (bf) expandFitterIfNeeded(bf.service, bf.legs);
    }
  }
  for (const bf of baseRound.fitterSeats) {
    const orderDirty = scope.isOrderDirty(bf.order) || dirtyServices[bf.service] || bf.legs.some((p) => dirtyPaths[p]);
    if (!orderDirty) continue;
    if (!scope.actualFitterSeats.some((x) => x.order === bf.order)) expandFitterIfNeeded(bf.service, bf.legs);
  }
  // Check cleared services from proposals in D
  for (const v of scope.actualCleared) if (!baseRound.clearedServices.includes(v)) scope.addService(v);
  for (const v of baseRound.clearedServices) {
    // Only check if the proposal's site is in D
    const prop = c.w.proposals.find((p) => p.status === 'accepted' && c.s.proposals.some((d) => d.key === p.key && d.effect.kind === 'clearsWaitingWagon' && d.effect.service === v));
    if (prop && dirty[at(c.s.sites, prop.site).region] && !scope.actualCleared.includes(v)) scope.addService(v);
  }
}

/** Runs an incremental replay against a cached BaseReplay, returning null to fall back to fullReplay when global state changed. */
export function incrementalReplay(
  base: BaseReplay,
  state: WorldState,
  wAfterPrepare: WorldState,
  s: Scenario,
  prepare: (c: Ctx) => void,
  bump: Bump | null,
  preInit?: DirtyInit,
): { c: Ctx; trace: Trace; from: number; rounds: number } | null {
  const ix = indexOf(s);
  const { rounds, from } = base;
  if (rounds === 0) {
    const trace: Trace = { idle: [], loads: [], held: [], missed: [], spare: [], carbon: 0, broken: [], stalls: [], finished: [] };
    return { c: { s, ix, w: wAfterPrepare, ev: [], trace, bump }, trace, from, rounds };
  }

  const init = preInit ?? diffDirty(base.input, wAfterPrepare, s, bump);
  if (init.globalDirty) return null;

  // Fast path: prepare changed nothing at all.
  if (!init.anyDiff) {
    const w = cloneWorldForReplay(base.endState, false);
    const trace = cloneTrace(base.endTrace);
    return { c: { s, ix, w, ev: [], trace, bump }, trace, from, rounds };
  }

  const R = s.regions.length;
  const ST = s.stocks.length;
  const G = s.goods.length;
  // If half or more of regions are already dirty, full replay is simpler and just as fast.
  if (init.dirtyCount * 2 >= R) return null;

  const dirty = init.dirty;
  const dirtyServices = init.dirtyServices;
  const dirtyPaths = init.dirtyPaths;
  const dirtyOrderIds = init.dirtyOrderIds;
  const dirtyPledgeIds = init.dirtyPledgeIds;
  const dirtyKitIds = init.dirtyKitIds;
  let trainsDirty = init.trainsDirty;
  const spareDirty = init.spareDirty;
  let dirtyCount = init.dirtyCount;
  let dirtyList: RegionId[] = [];
  const rebuildDirtyList = () => {
    dirtyList = [];
    for (let r = 0; r < R; r += 1) if (dirty[r]) dirtyList.push(r as RegionId);
  };
  rebuildDirtyList();

  let w = wAfterPrepare;
  let perRoundCleanShips: Set<string>[] = [];
  let perRoundCleanPathTraffic: Uint8Array[] = [];
  let perRoundSendOnTouched: boolean[] = [];
  let perRoundDirtyTraces: Trace[] = [];
  let perRoundDirtyStockDelta: number[][] = [];
  let perRoundDirtyCarbon: number[] = [];
  let perRoundDirtyMissed: number[] = [];
  let lastRoundDirtyUptake: { attended: number; unmet: number; leftOver: number }[] | null = null;
  let anySendOnTouched = false;

  // Outer pass loop: runs once in ~95% of trials (zero savepoints needed!).
  // Only if a cross-region effect expands `dirty`, restarts cleanly from round 0 with the expanded `dirty` set.
  let pass = 0;
  while (true) {
    pass += 1;
    if (pass > R + 2 || dirtyCount * 2 >= R) return null;
    if (pass > 1) {
      w = cloneWorldForReplay(state, true);
      if (w.clock.phase === 'congress') w.clock.phase = 'dispatch';
      const prepCtx: Ctx = { s, ix, w, ev: [], trace: null, bump };
      prepare(prepCtx);
    }
    // Avoid ID collisions between objects created in dirty regions during replay and
    // clean objects already created in `base.endState`.
    const beIds = base.endState.nextIds;
    if (w.nextIds.run < beIds.run) w.nextIds.run = beIds.run;
    if (w.nextIds.receipt < beIds.receipt) w.nextIds.receipt = beIds.receipt;
    if (w.nextIds.kit < beIds.kit) w.nextIds.kit = beIds.kit;
    if (w.nextIds.proposal < beIds.proposal) w.nextIds.proposal = beIds.proposal;
    if (w.nextIds.appeal < beIds.appeal) w.nextIds.appeal = beIds.appeal;
    if (w.works && base.endState.works) {
      const bwIds = base.endState.works.nextIds;
      if (w.works.nextIds.building < bwIds.building) w.works.nextIds.building = bwIds.building;
      if (w.works.nextIds.track < bwIds.track) w.works.nextIds.track = bwIds.track;
      if (w.works.nextIds.project < bwIds.project) w.works.nextIds.project = bwIds.project;
    }
    perRoundCleanShips = [];
    perRoundCleanPathTraffic = [];
    perRoundSendOnTouched = [];
    perRoundDirtyTraces = [];
    perRoundDirtyStockDelta = [];
    perRoundDirtyCarbon = [];
    perRoundDirtyMissed = [];
    lastRoundDirtyUptake = null;
    anySendOnTouched = false;

    let restarted = false;
    for (let k = 0; k < rounds; k += 1) {
      const baseRound = base.roundData[k]!;
      const baseNextTrains = base.nextTrains[k]!;

      // Compute which base shipments are clean vs touched under current dirty sets.
      const cleanBaseShipments = new Set<string>();
      const cleanPathTraffic = new Uint8Array(s.paths.length);
      const cleanSlots = new Array<number>(s.paths.length).fill(0);
      const cleanSeats = new Array<number>(s.paths.length).fill(0);
      const cleanServiceSlots: (number[] | null)[] = new Array(s.services.length).fill(null);
      const cleanServiceSeats: (number[] | null)[] = new Array(s.services.length).fill(null);
      const cleanLimitedPathSlots = new Uint8Array(s.paths.length);
      const cleanLimitedPathSeats = new Uint8Array(s.paths.length);
      const cleanLimitedServiceSlots = new Uint8Array(s.services.length);
      const cleanLimitedServiceSeats = new Uint8Array(s.services.length);
      const cleanHandling = new Array<number>(R).fill(0);

      for (let si = 0; si < baseRound.shipments.length; si += 1) {
        const sh = baseRound.shipments[si]!;
        if (dirty[sh.from] || dirty[sh.to] || dirtyServices[sh.service]) continue;
        if (sh.order !== null && dirtyOrderIds.has(sh.order)) continue;
        if (sh.pledge !== null && dirtyPledgeIds.has(sh.pledge)) continue;
        if (sh.kitId !== null && dirtyKitIds.has(sh.kitId)) continue;
        if (sh.kind === 'spareStore' && spareDirty) continue;
        let pathHit = false;
        for (let li = 0; li < sh.legs.length; li += 1) {
          if (dirtyPaths[sh.legs[li]!]) { pathHit = true; break; }
        }
        if (pathHit) continue;
        cleanBaseShipments.add(sh.key);
        const limited = sh.left < Math.min(sh.ordered, sh.there) || (sh.kitId !== null && sh.left < ONE);
        const legIdx = sh.legIndices;
        if (sh.people) {
          if (limited) {
            cleanLimitedServiceSeats[sh.service] = 1;
            for (let li = 0; li < sh.legs.length; li += 1) cleanLimitedPathSeats[sh.legs[li]!] = 1;
          }
          if (sh.seatsUsed > 0) {
            let cs = cleanServiceSeats[sh.service];
            if (!cs) { cs = new Array<number>(baseRound.serviceSeatsOpen[sh.service]!.length).fill(0); cleanServiceSeats[sh.service] = cs; }
            for (let li = 0; li < sh.legs.length; li += 1) {
              const p = sh.legs[li]!;
              cleanSeats[p] = cleanSeats[p]! + sh.seatsUsed;
              const leg = legIdx ? legIdx[li]! : -1;
              if (leg >= 0) cs[leg] = cs[leg]! + sh.seatsUsed;
            }
          }
        } else {
          if (limited) {
            cleanLimitedServiceSlots[sh.service] = 1;
            for (let li = 0; li < sh.legs.length; li += 1) cleanLimitedPathSlots[sh.legs[li]!] = 1;
          }
          if (sh.slotsUsed > 0) {
            let cs = cleanServiceSlots[sh.service];
            if (!cs) { cs = new Array<number>(baseRound.serviceSlotsOpen[sh.service]!.length).fill(0); cleanServiceSlots[sh.service] = cs; }
            for (let li = 0; li < sh.legs.length; li += 1) {
              const p = sh.legs[li]!;
              cleanSlots[p] = cleanSlots[p]! + sh.slotsUsed;
              cleanPathTraffic[p] = 1;
              const leg = legIdx ? legIdx[li]! : -1;
              if (leg >= 0) cs[leg] = cs[leg]! + sh.slotsUsed;
            }
          }
          if (sh.handlingFromDelta > 0) cleanHandling[sh.from] = cleanHandling[sh.from]! + sh.handlingFromDelta;
          if (sh.handlingToDelta > 0) cleanHandling[sh.to] = cleanHandling[sh.to]! + sh.handlingToDelta;
        }
      }
      // Clean sendOn
      const spareFromRegion = s.spare ? at(s.sites, s.spare.from).region : -1;
      const sendOnTouched = s.spare !== undefined && (spareDirty || dirty[spareFromRegion] === 1 || dirtyPaths[s.spare.path] === 1);
      if (sendOnTouched) anySendOnTouched = true;
      if (s.spare && !sendOnTouched) {
        if (baseRound.sendOnSlots > 0) {
          cleanSlots[s.spare.path] = cleanSlots[s.spare.path]! + baseRound.sendOnSlots;
          cleanPathTraffic[s.spare.path] = 1;
        }
        if (baseRound.sendOnLimited) cleanLimitedPathSlots[s.spare.path] = 1;
      }
      // Clean fitter seats
      for (let fi = 0; fi < baseRound.fitterSeats.length; fi += 1) {
        const f = baseRound.fitterSeats[fi]!;
        if (dirtyOrderIds.has(f.order) || dirtyServices[f.service] === 1) continue;
        let pathHit = false;
        for (let li = 0; li < f.legs.length; li += 1) if (dirtyPaths[f.legs[li]!]) { pathHit = true; break; }
        if (pathHit) continue;
        let cs = cleanServiceSeats[f.service];
        if (!cs) { cs = new Array<number>(baseRound.serviceSeatsOpen[f.service]!.length).fill(0); cleanServiceSeats[f.service] = cs; }
        const legIdx = f.legIndices;
        for (let li = 0; li < f.legs.length; li += 1) {
          const p = f.legs[li]!;
          cleanSeats[p] = cleanSeats[p]! + f.seats;
          const leg = legIdx ? legIdx[li]! : -1;
          if (leg >= 0) cs[leg] = cs[leg]! + f.seats;
        }
      }

      const roundTrace: Trace = { idle: [], loads: [], held: [], missed: [], spare: [], carbon: 0, broken: [], stalls: [], finished: [] };
      const scope: RoundScope = {
        roundIdx: k,
        isLastRound: k === rounds - 1,
        dirty,
        dirtyList,
        dirtyServices,
        dirtyPaths,
        trainsDirty,
        baseRound,
        baseStart: base.input,
        baseNextTrains,
        actualShipments: [],
        actualSendOnAmount: 0,
        actualSendOnSlots: 0,
        actualFitterSeats: [],
        actualCleared: [],
        cleanBaseShipments,
        cleanPathTraffic,
        cleanSlots,
        cleanSeats,
        cleanServiceSlots,
        cleanServiceSeats,
        cleanLimitedPathSlots,
        cleanLimitedPathSeats,
        cleanLimitedServiceSlots,
        cleanLimitedServiceSeats,
        cleanHandling,
        sendOnTouched,
        dirtyStockDelta: new Array<number>(ST).fill(0),
        dirtyCarbon: 0,
        dirtyMissed: 0,
        dirtyUptake: k === rounds - 1 ? Array.from({ length: G }, () => ({ attended: 0, unmet: 0, leftOver: 0 })) : null,
        restart: false,
        fallbackFull: false,
        curShipKey: '',
        addRegion(r: RegionId) {
          if (dirty[r]) return;
          dirty[r] = 1;
          dirtyCount += 1;
          scope.restart = true;
          for (const comp of ix.reliefCompsOfRegion[r]!) {
            for (const g of ix.reliefGroupsOfComp[comp]!) scope.addRegion(at(s.groups, g).region);
          }
          const ground = ix.groundOf[r];
          if (ground !== null && ground !== undefined) {
            for (const p of ix.plotsOn[ground] ?? []) {
              for (const y of p.yields) scope.addRegion(at(s.sites, y.site).region);
            }
          }
          for (const o of w.orders) {
            if (o.terms.kind === 'crewLoan' && at(s.groups, o.terms.group).region === r) scope.addRegion(o.terms.to);
          }
          for (const g of ix.groupsOf[r]!) {
            for (const l of base.input.groups[g]!.week) if (l.site !== null) scope.addRegion(at(s.sites, l.site).region);
            for (const a of base.input.groups[g]!.away) if (a.class) scope.addRegion(at(s.sites, a.class.site).region);
            for (const l of w.groups[g]!.week) if (l.site !== null) scope.addRegion(at(s.sites, l.site).region);
            for (const a of w.groups[g]!.away) if (a.class) scope.addRegion(at(s.sites, a.class.site).region);
          }
        },
        addService(v: ServiceId) {
          if (!dirtyServices[v]) {
            dirtyServices[v] = 1;
            scope.restart = true;
          }
          for (const sh of baseRound.shipments) {
            if (sh.service === v) {
              scope.addRegion(sh.from);
              scope.addRegion(sh.to);
            }
          }
          for (const g of s.groups) if (g.comes && g.comes.service === v) scope.addRegion(g.region);
        },
        addPath(p: PathId) {
          if (!dirtyPaths[p]) {
            dirtyPaths[p] = 1;
            scope.restart = true;
          }
          for (const sh of baseRound.shipments) {
            if (sh.legs.includes(p)) {
              scope.addRegion(sh.from);
              scope.addRegion(sh.to);
              if (!dirtyServices[sh.service]) { dirtyServices[sh.service] = 1; scope.restart = true; }
            }
          }
          if (s.spare && s.spare.path === p) scope.addRegion(at(s.sites, s.spare.from).region);
        },
        isOrderDirty: (id) => dirtyOrderIds.has(id),
        isPledgeDirty: (id) => dirtyPledgeIds.has(id),
        isKitDirty: (id) => dirtyKitIds.has(id),
      };

      const c: Ctx = { s, ix, w, ev: [], trace: roundTrace, bump, scope };
      const rw = workRound(c);
      if (scope.fallbackFull) return null;
      if (scope.restart) {
        trainsDirty = scope.trainsDirty;
        rebuildDirtyList();
        restarted = true;
        break;
      }
      closeRound(c, rw);
      if (scope.fallbackFull) return null;
      if (scope.restart) {
        trainsDirty = scope.trainsDirty;
        rebuildDirtyList();
        restarted = true;
        break;
      }

      trainsDirty = scope.trainsDirty;
      perRoundCleanShips.push(cleanBaseShipments);
      perRoundCleanPathTraffic.push(cleanPathTraffic);
      perRoundSendOnTouched.push(sendOnTouched);
      perRoundDirtyTraces.push(roundTrace);
      perRoundDirtyStockDelta.push(scope.dirtyStockDelta);
      perRoundDirtyCarbon.push(scope.dirtyCarbon);
      perRoundDirtyMissed.push(scope.dirtyMissed);
      if (k === rounds - 1) lastRoundDirtyUptake = scope.dirtyUptake;
    }
    if (!restarted) break;
  }

  // Assemble exact final WorldState directly into `w` (zero full-world clone!):
  // Dirty regions in `w` are already exact; clean regions take read-only slices from `base.endState`.
  const be = base.endState;
  for (let r = 0; r < R; r += 1) {
    if (dirty[r]) continue;
    w.regions[r] = be.regions[r]!;
    for (const sid of ix.sitesOf[r]!) {
      w.sites[sid] = be.sites[sid]!;
      w.actual.stock[sid] = be.actual.stock[sid]!;
    }
    for (const gid of ix.groupsOf[r]!) w.groups[gid] = be.groups[gid]!;
    for (let st = 0; st < ST; st += 1) w.stocks[st]!.byRegion[r] = be.stocks[st]!.byRegion[r]!;
  }
  const siteDirty = (sid: SiteId) => dirty[at(s.sites, sid).region] === 1;
  w.actual.runs = [...w.actual.runs.filter((r) => siteDirty(r.site)), ...be.actual.runs.filter((r) => !siteDirty(r.site))];
  w.planned.runs = [...w.planned.runs.filter((r) => siteDirty(r.site)), ...be.planned.runs.filter((r) => !siteDirty(r.site))].sort((a, b) => a.site - b.site || a.process - b.process);
  if (w.works && be.works) {
    const groundDirty = (g: number) => dirty[at(s.map!.grounds, g).region] === 1;
    w.works.buildings = [...w.works.buildings.filter((b) => siteDirty(b.site)), ...be.works.buildings.filter((b) => !siteDirty(b.site))].sort((a, b) => a.id - b.id);
    w.works.tracks = [...w.works.tracks.filter((t) => groundDirty(t.spot.ground)), ...be.works.tracks.filter((t) => !groundDirty(t.spot.ground))].sort((a, b) => a.id - b.id);
    w.works.projects = [...w.works.projects.filter((p) => siteDirty(p.site)), ...be.works.projects.filter((p) => !siteDirty(p.site))].sort((a, b) => a.id - b.id);
    if (!trainsDirty) w.works.trains = be.works.trains.slice();
  }
  w.kits = [...w.kits.filter((k) => siteDirty(k.site)), ...be.kits.filter((k) => !siteDirty(k.site))].sort((a, b) => a.id - b.id);
  for (let ci = 0; ci < s.claims.length; ci += 1) {
    const cl = s.claims[ci]!;
    if (!dirty[cl.from] && !dirty[cl.to]) w.claims[ci] = be.claims[ci]!;
  }
  w.pledges = be.pledges.slice();
  w.powers = be.powers.slice();
  if (!anySendOnTouched && be.sentOn) w.sentOn = be.sentOn.slice();

  // Merge remainders (dirty site/building/path from w, clean from base.endState).
  const lastCleanPathTraffic = perRoundCleanPathTraffic[rounds - 1]!;
  const isDirtyRem = (key: string): boolean => {
    const c1 = key.indexOf(':');
    const prefix = key.slice(0, c1);
    if (prefix === 'in' || prefix === 'rate' || prefix === 'out' || prefix === 'eco') {
      const c2 = key.indexOf(':', c1 + 1);
      return siteDirty(Number(key.slice(c1 + 1, c2)) as SiteId);
    }
    if (prefix === 'path') {
      const c2 = key.indexOf(':', c1 + 1);
      return !lastCleanPathTraffic[Number(key.slice(c1 + 1, c2))];
    }
    if (prefix === 'built' && w.works) {
      const c2 = key.indexOf(':', c1 + 1);
      const bid = Number(key.slice(c1 + 1, c2));
      const b = w.works.buildings.find((x) => x.id === bid);
      return b !== undefined && siteDirty(b.site);
    }
    return false;
  };
  w.actual.remainders = [
    ...w.actual.remainders.filter((r) => isDirtyRem(r.key)),
    ...be.actual.remainders.filter((r) => !isDirtyRem(r.key)),
  ].sort((a, b) => (a.key < b.key ? -1 : a.key > b.key ? 1 : 0));

  // Precompute per-round removed path stock & carbon from non-clean base shipments + sendOn.
  const perRoundRemovedPathStock: number[][] = new Array(rounds);
  const perRoundRemovedPathCarbon: number[] = new Array(rounds);
  for (let k = 0; k < rounds; k += 1) {
    const cleanShips = perRoundCleanShips[k]!;
    const br = base.roundData[k]!;
    const remSt = new Array<number>(ST).fill(0);
    let remC = 0;
    for (let si = 0; si < br.shipments.length; si += 1) {
      const sh = br.shipments[si]!;
      if (cleanShips.has(sh.key) || !sh.pathEco) continue;
      for (let ei = 0; ei < sh.pathEco.length; ei += 1) {
        const e = sh.pathEco[ei]!;
        remSt[e.stock] = remSt[e.stock]! + e.delta;
        remC += e.carbon;
      }
    }
    if (perRoundSendOnTouched[k] && br.sendOnEco.length > 0) {
      for (let ei = 0; ei < br.sendOnEco.length; ei += 1) {
        const e = br.sendOnEco[ei]!;
        remSt[e.stock] = remSt[e.stock]! + e.delta;
        remC += e.carbon;
      }
    }
    perRoundRemovedPathStock[k] = remSt;
    perRoundRemovedPathCarbon[k] = remC;
  }

  // Recompute exact ecological stocks (level, insideLimit, crossed) across all rounds.
  for (let st = 0; st < ST; st += 1) {
    const def = s.stocks[st]!;
    const row = w.stocks[st]!;
    const open = base.input.stocks[st]!;
    row.level = open.level;
    row.insideLimit = open.insideLimit;
    row.crossed = open.crossed;
    const above = def.dangerIs === 'above';
    for (let k = 0; k < rounds; k += 1) {
      const round = from + k;
      const br = base.roundData[k]!;
      let removed = perRoundRemovedPathStock[k]![st]!;
      const byR = br.stockByRegion[st]!;
      for (let i = 0; i < dirtyList.length; i += 1) removed += byR[dirtyList[i]!]!;
      const delta = base.roundTotalStockDelta[k]![st]! - removed + perRoundDirtyStockDelta[k]![st]!;
      row.level = F(row.level + delta);
      if (def.recovery > 0) row.level = F(above ? Math.max(Math.min(row.level, 0), row.level - def.recovery) : row.level + def.recovery);
      row.insideLimit = above ? row.level <= def.limit : row.level >= def.limit;
      if (def.irreversible !== null && (above ? row.level >= def.irreversible : row.level <= def.irreversible)) row.crossed = true;
      if ((round + 1) % s.length.roundsPerYear === 0 && def.counts === 'yearlyBudget') {
        row.level = def.opening as Fixed;
        row.insideLimit = above ? row.level <= def.limit : row.level >= def.limit;
      }
    }
  }

  // Recompute exact missedByYear.
  if (be.missedByYear) {
    w.missedByYear = be.missedByYear.slice();
    for (let k = 0; k < rounds; k += 1) {
      const year = Math.floor((from + k) / s.length.roundsPerYear);
      const br = base.roundData[k]!;
      let removed = 0;
      for (let i = 0; i < dirtyList.length; i += 1) removed += br.missedByRegion[dirtyList[i]!]!;
      const diff = perRoundDirtyMissed[k]! - removed;
      if (diff !== 0) {
        while (w.missedByYear.length <= year) w.missedByYear.push(F(0));
        w.missedByYear[year] = F(w.missedByYear[year]! + diff);
      }
    }
  }

  // Recompute exact goods uptake from last round.
  const lastBaseUptake = base.roundData[rounds - 1]!.uptakeByGoodRegion;
  if (lastBaseUptake && lastRoundDirtyUptake) {
    for (let g = 0; g < G; g += 1) {
      const baseUp = be.goods[g]!.uptake;
      const row = w.goods[g]!.uptake;
      let remA = 0;
      let remU = 0;
      let remL = 0;
      const byR = lastBaseUptake[g]!;
      for (let i = 0; i < dirtyList.length; i += 1) {
        const u = byR[dirtyList[i]!]!;
        remA += u.attended;
        remU += u.unmet;
        remL += u.leftOver;
      }
      const du = lastRoundDirtyUptake[g]!;
      row.attended = F(baseUp.attended - remA + du.attended);
      row.unmet = F(baseUp.unmet - remU + du.unmet);
      row.leftOver = F(baseUp.leftOver - remL + du.leftOver);
    }
  }

  // Assemble exact merged Trace across rounds 0 .. rounds - 1.
  let carbon = base.endTrace.carbon;
  const trace: Trace = { idle: [], loads: [], held: [], missed: [], spare: [], carbon: 0, broken: [], stalls: [], finished: [] };
  for (let k = 0; k < rounds; k += 1) {
    const cleanShips = perRoundCleanShips[k]!;
    const bt = base.roundTrace[k]!;
    const br = base.roundData[k]!;
    const dt = perRoundDirtyTraces[k]!;

    // Carbon
    let remCarbon = perRoundRemovedPathCarbon[k]!;
    for (let i = 0; i < dirtyList.length; i += 1) remCarbon += br.carbonByRegion[dirtyList[i]!]!;
    carbon = carbon - remCarbon + perRoundDirtyCarbon[k]!;

    for (const x of bt.idle) if (!dirty[x.region]) trace.idle.push(x);
    for (const x of dt.idle) trace.idle.push(x);
    for (let i = 0; i < bt.loads.length; i += 1) if (cleanShips.has(bt.loadShipKeys[i]!)) trace.loads.push(bt.loads[i]!);
    for (const x of dt.loads) trace.loads.push(x);
    for (const x of bt.held) if (!dirty[x.region]) trace.held.push(x);
    for (const x of dt.held) trace.held.push(x);
    for (const x of bt.missed) if (!dirty[x.region]) trace.missed.push(x);
    for (const x of dt.missed) trace.missed.push(x);
    for (const x of bt.spare) if (!dirty[x.region]) trace.spare.push(x);
    for (const x of dt.spare) trace.spare.push(x);
    for (let i = 0; i < bt.broken.length; i += 1) {
      const owner = bt.brokenOwners[i]!;
      if (owner.kind === 'ship' && cleanShips.has(owner.key)) trace.broken.push(bt.broken[i]!);
      else if (owner.kind === 'pledge' && !dirtyPledgeIds.has(owner.id)) trace.broken.push(bt.broken[i]!);
    }
    for (const x of dt.broken) trace.broken.push(x);
    for (const x of bt.stalls) {
      const pr = base.projectRegion.get(x.project);
      if (pr === undefined || !dirty[pr]) trace.stalls.push(x);
    }
    for (const x of dt.stalls) trace.stalls.push(x);
    for (const x of bt.finished) {
      const pr = base.projectRegion.get(x.project);
      if (pr === undefined || !dirty[pr]) trace.finished.push(x);
    }
    for (const x of dt.finished) trace.finished.push(x);
  }
  trace.carbon = carbon;

  return { c: { s, ix, w, ev: [], trace, bump }, trace, from, rounds };
}
