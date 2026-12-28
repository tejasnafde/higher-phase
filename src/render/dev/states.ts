// The states that the bench can show, each made from a copy of the opening.
// The sim is not asked: what stands here was put there by hand, so that a
// picture of a held train does not have to wait for one.
import { FIXED_ONE, fx, type Fixed } from '../../shared/fixed';
import { openingState } from '../../shared/opening';
import { grainLine } from '../../shared/scenarios/grain-line';
import { BUILDING, GOOD, GROUND, LINE_WORK, PATH, REGION, SEAT, SERVICE, SITE, STRETCH } from '../../shared/scenarios/grain-line-ids';
import type { BuildingId, GoodId, ProjectId, ServiceId, SiteId, TrackId } from '../../shared/ids';
import type { WorldState } from '../../shared/state';
import type { BuildingSpot, BuildingState, ProjectState, StallReason, TrainState, WorksState, WorkWhat } from '../../shared/works';

type Made = WorldState & { works: WorksState };
const fresh = (): Made => JSON.parse(JSON.stringify(openingState(grainLine, 1, [SEAT.plain]))) as Made;

function train(s: Made, service: ServiceId, more: Partial<TrainState>, loads: readonly (readonly [GoodId, number])[] = []): void {
  s.works.trains = s.works.trains.filter((t) => t.service !== service);
  s.works.trains.push({ service, status: 'running', leavesAt: 0, arrivesAt: 200, path: null, stretch: null, along: fx(0), behind: null, loads: loads.map(([good, amount]) => ({ order: null, good, amount: fx(amount) })), seats: fx(1), ...more });
  s.works.trains.sort((a, b) => a.service - b.service);
}
function stock(s: Made, site: SiteId, good: GoodId, amount: number): void {
  const rows = (s.actual.stock[site] ?? []).filter((r) => r.good !== good);
  rows.push({ good, amount: fx(amount) });
  s.actual.stock[site] = rows.sort((a, b) => a.good - b.good);
}
function project(s: Made, what: WorkWhat, site: SiteId, more: Partial<ProjectState> = {}): void {
  s.works.projects.push({
    id: s.works.nextIds.project as ProjectId, what, site, seat: SEAT.plain, placedRound: 0, status: 'building', stage: 0, done: fx(0.5), delivered: [], used: [], kit: null, shiftsLast: fx(8), rank: 0, stalled: null, readyRound: 4, asks: [], ...more,
  });
  s.works.nextIds.project += 1;
}
function building(s: Made, type: BuildingState['type'], spot: BuildingSpot, site: SiteId, more: Partial<BuildingState> = {}): void {
  s.works.buildings.push({ id: s.works.nextIds.building as BuildingId, type, spot, site, use: 0, builtRound: 1, idle: null, ...more });
  s.works.nextIds.building += 1;
}
function siding(s: Made, x = 10, length = 8): void {
  s.works.tracks.push({ id: s.works.nextIds.track as TrackId, work: LINE_WORK.siding, spot: { ground: GROUND.plain, x, y: 10, turn: 0, length }, builtRound: 1 });
  s.works.nextIds.track += 1;
}
const RAILHEAD: BuildingSpot = { ground: GROUND.plain, x: 12, y: 11, turn: 0 };
const railhead = (stage: number, done: number, more: Partial<ProjectState> = {}) => (): Made => {
  const s = fresh();
  siding(s);
  project(s, { kind: 'building', type: BUILDING.railhead, spot: RAILHEAD }, SITE.mandi, { stage, done: fx(done), delivered: [{ good: stage === 0 ? GOOD.masonry : GOOD.steelwork, amount: fx(1) }], shiftsLast: fx(10), ...more });
  return s;
};
const stalled = (why: StallReason): Partial<ProjectState> => ({ status: 'stalled', stalled: why, shiftsLast: fx(0), delivered: [] });

/** Every train somewhere on its way. */
function busy(s: Made): Made {
  train(s, SERVICE.grainTrain, { path: PATH.trunkNorth, stretch: STRETCH.dadriRewari, along: fx(0.62) }, [[GOOD.grain, 2.5]]);
  train(s, SERVICE.reliefGrain, { path: PATH.oldLine, stretch: STRETCH.hisarBhiwani, along: fx(0.3) }, [[GOOD.grain, 1]]);
  train(s, SERVICE.migrantsTrain, { path: PATH.oldLine, stretch: STRETCH.bathindaHisar, along: fx(0.8) });
  train(s, SERVICE.morningTrain, { path: PATH.trunkSouth, stretch: STRETCH.palanpurPort, along: fx(0.93) });
  train(s, SERVICE.worksSouth, { status: 'loading' }, [[GOOD.steelwork, 0.5], [GOOD.kits, 0.5]]);
  train(s, SERVICE.worksNorth, { path: PATH.singleLine, stretch: STRETCH.ambalaSaharanpur, along: fx(0.4) }, [[GOOD.masonry, 1]]);
  train(s, SERVICE.junctionLocal, { status: 'unloading', arrivesAt: s.clock.progress - 12 }, [[GOOD.steelwork, 1]]);
  return s;
}

/** Twenty projects over all four grounds, and every train: what the measure is taken on. */
function full(): Made {
  const s = busy(fresh());
  siding(s);
  const at = (ground: BuildingSpot['ground'], x: number, y: number): BuildingSpot => ({ ground, x, y, turn: 0 });
  const jobs: [BuildingState['type'], BuildingSpot, SiteId][] = [
    [BUILDING.railhead, RAILHEAD, SITE.mandi], [BUILDING.coveredStore, at(GROUND.plain, 16, 11), SITE.mandi], [BUILDING.housing, at(GROUND.plain, 2, 11), SITE.mandi], [BUILDING.housing, at(GROUND.plain, 5, 11), SITE.mandi],
    [BUILDING.canteen, at(GROUND.plain, 9, 14), SITE.villages], [BUILDING.creche, at(GROUND.plain, 11, 14), SITE.villages], [BUILDING.rechargeWell, at(GROUND.plain, 9, 17), SITE.canalAndWells], [BUILDING.linedCourse, at(GROUND.plain, 12, 3), SITE.canalAndWells],
    [BUILDING.commonKitchen, at(GROUND.harbour, 12, 7), SITE.millLand], [BUILDING.canteen, at(GROUND.harbour, 2, 11), SITE.harbourHomes], [BUILDING.creche, at(GROUND.harbour, 4, 11), SITE.harbourHomes], [BUILDING.housing, at(GROUND.harbour, 5, 12), SITE.harbourHomes],
    [BUILDING.housing, at(GROUND.harbour, 15, 5), SITE.harbourHomes], [BUILDING.schoolWorkshop, at(GROUND.harbour, 15, 11), SITE.dockSchool], [BUILDING.coveredStore, at(GROUND.harbour, 10, 14), SITE.borivali],
    [BUILDING.jig, at(GROUND.works, 8, 6), SITE.kitShop], [BUILDING.canteen, at(GROUND.works, 20, 9), SITE.worksCanteen], [BUILDING.creche, at(GROUND.works, 21, 11), SITE.worksCanteen], [BUILDING.canteen, at(GROUND.junction, 11, 15), SITE.colonyCanteen],
  ];
  jobs.forEach(([type, spot, site], i) => {
    const stages = grainLine.map?.buildingTypes[type]?.stages.length ?? 1;
    project(s, { kind: 'building', type, spot }, site, { stage: i % stages, done: fx(0.3 + (i % 4) * 0.2), delivered: [{ good: i % 2 ? GOOD.masonry : GOOD.steelwork, amount: fx(1) }], shiftsLast: fx(4 + (i % 7)) });
  });
  project(s, { kind: 'line', work: LINE_WORK.secondTrack, place: { kind: 'stretch', stretch: STRETCH.ludhianaAmbala } }, SITE.yard, { stage: 1, done: fx(1.4), shiftsLast: fx(20) });
  return s;
}

/** A year that goes badly, so that every overlay has something to say: people without, a train too many, wells that fall, a line held by a band. */
function strained(): Made {
  const s = full();
  const { groups } = grainLine;
  groups.forEach((g, i) => { const row = s.groups[g.id]; const need = g.needs[0]; if (row && need && i % 3 === 0) row.missed = [{ good: need.good, amount: fx(0.4 + (i % 4) * 0.5) }]; });
  const next = groups[1];
  if (next) s.shortages.push({ round: 1, good: GOOD.meals, region: next.region, short: fx(1), shortInAll: fx(1), chain: [], oneMore: { worth: fx(1), good: GOOD.meals }, goesWithout: [{ group: next.id, short: fx(0.75) }], remedies: [] });
  const relief = s.orders[0];
  if (relief?.terms.kind === 'delivery') s.orders.push({ ...relief, id: 90 as typeof relief.id, terms: { ...relief.terms, service: SERVICE.reliefGrain, byRound: relief.terms.byRound.map(() => fx(1)) } });
  s.stocks.forEach((k, i) => { k.level = fx(i === 0 ? 33 : 1.8); k.insideLimit = i === 0; });
  const cause = (region: number, settled: number | null): void => { s.causes.push({ id: s.causes.length as (typeof s.causes)[number]['id'], kind: 'hunger' as (typeof s.causes)[number]['kind'], region: region as (typeof REGION)['plain'], text: '', openedBy: null, openedRound: 0, settledRound: settled }); };
  cause(REGION.plain, null); cause(REGION.plain, null); cause(REGION.plain, 1); cause(REGION.harbour, null);
  s.bands.push({ id: 0 as (typeof s.bands)[number]['id'], name: '', wave: 'ownErrors', region: REGION.plain, holds: PATH.oldLine, slotsClosed: fx(1), core: fx(1), followers: [], status: 'active' });
  const old = s.paths[PATH.oldLine];
  if (old) old.closedBy = { kind: 'band', band: 0 as (typeof s.bands)[number]['id'] };
  const plain = s.regions[REGION.plain];
  if (plain) plain.coerciveReach = fx(2);
  const store = s.sites[SITE.mandi];
  if (store) store.governance.recallable = false;
  s.kits.push({ id: 0 as (typeof s.kits)[number]['id'], kitType: 0 as (typeof s.kits)[number]['kitType'], status: 'inUse', site: SITE.villages, technique: null, readyRound: null, way: 'fitter', custody: 'commonPlan', lamps: { noClaimRenewed: null, localNeedFirst: null, localCrew: null, localParts: null, openDrawings: null } });
  const works = s.works.projects;
  works.forEach((p, i) => { if (i % 5 === 1) Object.assign(p, stalled({ kind: 'goods', good: GOOD.steelwork, short: fx(1) })); else if (i % 7 === 2) Object.assign(p, { status: 'surveyed', stage: 0, done: fx(0) }); });
  building(s, BUILDING.canteen, { ground: GROUND.plain, x: 13, y: 15, turn: 0 }, SITE.villages);
  building(s, BUILDING.rechargeWell, { ground: GROUND.plain, x: 11, y: 18, turn: 0 }, SITE.canalAndWells);
  return s;
}

/** A round with weather in it, at a moment of that round. */
function weather(s: Made, round: number, progress: number, came: Readonly<Record<string, string>>): Made {
  s.clock.round = round;
  s.clock.progress = progress;
  s.conditions = Object.entries(came).map(([key, step]) => {
    const condition = grainLine.conditions?.findIndex((c) => c.key === key) ?? -1;
    const at = grainLine.conditions?.[condition]?.steps.findIndex((k) => k.key === step) ?? -1;
    if (condition < 0 || at < 0) throw new Error(`${key} ${step}`);
    return { condition, round, weights: [], narrowed: true, step: at };
  });
  return s;
}
const washed = (s: Made): Made => { const k = s.works.stretches.find((r) => r.id === STRETCH.ambalaSaharanpur); if (k) k.damage = fx(2); return s; };

/** The fields at a time of the year, with so much of the summer's land under paddy; the year before went the same way. */
const fields = (round: number, progress: number, paddy = 1, wheat = 1): Made => {
  const s = busy(fresh());
  s.clock.round = round;
  s.clock.progress = progress;
  s.clock.phase = 'dispatch';
  const id = (key: string): number => grainLine.processes.findIndex((p) => p.key === key);
  const plan = (key: string, season: number, runs: number): void => {
    s.planned.runs = s.planned.runs.filter((r) => r.process !== id(key));
    s.planned.runs.push({ site: SITE.fields, process: id(key) as (typeof s.planned.runs)[number]['process'], byRound: [0, 1, 2, 3].map((i) => fx(i === season ? runs : 0)) });
  };
  plan('paddy', 1, paddy);
  plan('otherCrop', 1, 1 - paddy);
  plan('sowWheat', 2, wheat * 2);
  s.planned.runs.sort((a, b) => a.site - b.site || a.process - b.process);
  if (round % 4 === 3) s.actual.runs.push({ id: 900 as (typeof s.actual.runs)[number]['id'], site: SITE.fields, process: id('sowWheat') as (typeof s.actual.runs)[number]['process'], runs: fx(wheat * 2), startedRound: round - 1, postsRound: round + 1, served: [] } as (typeof s.actual.runs)[number]);
  return s;
};

/** Every state by name, for ?state=. */
export const STATES: Readonly<Record<string, () => WorldState>> = {
  opening: fresh,
  harvestRain: () => weather(full(), 4, 250, { harvestRain: 'heavy' }),
  /** A dry spell in a wet harvest: the ground is still wet and the covers are out. */
  afterRain: () => weather(full(), 4, 165, { harvestRain: 'heavy' }),
  flood: () => weather(full(), 5, 260, { monsoon: 'ordinary', waterOnTheLine: 'slow' }),
  washout: () => weather(washed(full()), 5, 190, { monsoon: 'ordinary', waterOnTheLine: 'washout' }),
  /** The gangs are at the bank. */
  mending: () => { const s = washed(full()); project(s, { kind: 'line', work: LINE_WORK.repair, place: { kind: 'stretch', stretch: STRETCH.ambalaSaharanpur } }, SITE.yard, { stage: 0, done: fx(0.2), shiftsLast: fx(9) }); return weather(s, 5, 120, { waterOnTheLine: 'washout' }); },
  fog: () => weather(full(), 7, 120, { winterFog: 'thick' }),
  busy: () => busy(fresh()),
  stubble: () => fields(4, 520),
  /** The paddy goes in: water in the bunds, people planting. */
  planting: () => fields(1, 110),
  paddy: () => fields(1, 330),
  /** The council gave up the paddy, or half of it. */
  maize: () => fields(1, 330, 0),
  half: () => fields(1, 330, 0.5),
  reaping: () => fields(2, 90),
  sowing: () => fields(2, 400),
  wheat: () => fields(3, 300),
  /** Half of the seed was eaten. */
  halfSown: () => fields(3, 300, 1, 0.5),
  full,
  strained,
  /** A siding with a train on it. */
  siding: () => { const s = fresh(); siding(s); train(s, SERVICE.grainTrain, { status: 'loading', leavesAt: 40 }); stock(s, SITE.mandi, GOOD.grain, 4); return s; },
  railheadGround: railhead(0, 0.5),
  railheadFrame: railhead(1, 0.6),
  railheadFitting: railhead(2, 0.4, { kit: 0 as ProjectState['kit'], shiftsLast: fx(2) }),
  railheadStalled: railhead(1, 0.6, stalled({ kind: 'goods', good: GOOD.steelwork, short: fx(1) })),
  railhead: () => { const s = fresh(); siding(s); building(s, BUILDING.railhead, RAILHEAD, SITE.mandi); train(s, SERVICE.grainTrain, { status: 'loading', leavesAt: 40 }); return s; },
  /** The kitchen's hall, waiting for its kit. */
  kitchenWaits: () => { const s = fresh(); project(s, { kind: 'building', type: BUILDING.commonKitchen, spot: { ground: GROUND.harbour, x: 12, y: 7, turn: 0 } }, SITE.millLand, { stage: 2, done: fx(0), ...stalled({ kind: 'kit', order: null }) }); return s; },
  kitchen: () => { const s = fresh(); building(s, BUILDING.commonKitchen, { ground: GROUND.harbour, x: 12, y: 7, turn: 0 }, SITE.millLand); return s; },
  /** The works freight waits at Ambala for the grain to pass. */
  held: () => {
    const s = fresh();
    train(s, SERVICE.worksNorth, { status: 'held', path: PATH.singleLine, stretch: STRETCH.ambalaSaharanpur, along: FIXED_ONE, behind: SERVICE.grainTrain }, [[GOOD.masonry, 1]]);
    train(s, SERVICE.grainTrain, { path: PATH.singleLine, stretch: STRETCH.ludhianaAmbala, along: fx(0.9) }, [[GOOD.grain, 2.5]]);
    return s;
  },
  quayEmpty: () => { const s = fresh(); for (const g of [GOOD.grain, GOOD.steelwork, GOOD.masonry, GOOD.kits]) stock(s, SITE.docks, g, 0); return s; },
  quayFull: () => { const s = fresh(); stock(s, SITE.docks, GOOD.grain, 6); stock(s, SITE.docks, GOOD.steelwork, 2); return s; },
  /** One of every sort on the Plain, at work; then the same idle, and shut. */
  built: () => every(null),
  idle: () => every('noCrew'),
  shut: () => every('shut'),
};
function every(idle: BuildingState['idle']): Made {
  const s = fresh();
  const at = (ground: BuildingSpot['ground'], x: number, y: number): BuildingSpot => ({ ground, x, y, turn: 0 });
  const all: [BuildingState['type'], BuildingSpot, SiteId][] = [
    [BUILDING.railhead, RAILHEAD, SITE.mandi], [BUILDING.coveredStore, at(GROUND.plain, 16, 11), SITE.mandi], [BUILDING.housing, at(GROUND.plain, 2, 11), SITE.mandi], [BUILDING.canteen, at(GROUND.plain, 9, 14), SITE.villages], [BUILDING.creche, at(GROUND.plain, 11, 14), SITE.villages],
    [BUILDING.rechargeWell, at(GROUND.plain, 9, 17), SITE.canalAndWells], [BUILDING.linedCourse, at(GROUND.plain, 12, 3), SITE.canalAndWells], [BUILDING.commonKitchen, at(GROUND.harbour, 12, 7), SITE.millLand],
    [BUILDING.schoolWorkshop, at(GROUND.harbour, 15, 11), SITE.dockSchool], [BUILDING.jig, at(GROUND.works, 8, 6), SITE.kitShop], [BUILDING.canteen, at(GROUND.works, 20, 9), SITE.worksCanteen], [BUILDING.canteen, at(GROUND.junction, 11, 15), SITE.colonyCanteen],
  ];
  siding(s);
  for (const [type, spot, site] of all) building(s, type, spot, site, { idle, use: idle === 'shut' ? null : 0 });
  return s;
}

/** Moves every train of a state on by so many ticks of the clock, over and over the same stretch: enough to see them run. */
export function roll(s: WorldState, ticks: number): void {
  s.clock.turn += 1;
  for (const t of s.works?.trains ?? []) {
    if (t.status !== 'running' || t.stretch === null) continue;
    const [a, b] = grainLine.map?.stretches[t.stretch]?.at ?? [];
    if (!a || !b) continue;
    const length = Math.hypot(a.x - b.x, a.y - b.y);
    t.along = Math.min(FIXED_ONE, t.along + Math.round((150 * ticks * 1000) / length)) as Fixed;
  }
}
export { REGION };
