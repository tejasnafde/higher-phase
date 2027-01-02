// How a project is worked in the ledger, and what stands when it is finished.
// Amounts are read from the catalogue, so tuning the scenario moves no test.
import { describe, expect, it } from 'vitest';
import { fx } from '../../src/shared/fixed';
import { loadingOf } from '../../src/shared/ground';
import type { SiteId } from '../../src/shared/ids';
import { ORDER, PROCESS, SERVICE, STOCK, STRETCH } from '../../src/shared/scenarios/grain-line-ids';
import type { BuildingState } from '../../src/shared/works';
import { homeShare, recipesAt } from '../../src/sim/base';
import { BUILDING, CANTEEN, GOOD, Ground, grainLine, GROUND, GROUP, KIT, LINE_WORK, SEAT, SITE, TECHNIQUE } from './ground';

const H = SEAT.harbour;
const map = grainLine.map!;
const stage = (type: number, i: number) => map.buildingTypes[type]!.stages[i]!;
const needs = (type: number, i: number, good: number) => stage(type, i).goods.find((q) => q.good === good)?.amount ?? 0;
const cap = (g: Ground, site: SiteId, process: number) => recipesAt(g.c, site).find((r) => r.process === process)?.cap ?? 0;
/** Puts a finished building on the ground without building it. */
function stands(g: Ground, type: number, spot: { ground: number; x: number; y: number }, site: SiteId): BuildingState {
  const b = { id: g.works.nextIds.building++, type, spot: { ...spot, turn: 0 }, site, use: 0, builtRound: 0, idle: null } as unknown as BuildingState;
  g.works.buildings.push(b);
  return b;
}
/** A kitchen on the old mill land with everything at hand but its kit. */
function kitchen(round = 0): Ground {
  const g = new Ground(grainLine, round);
  g.give(SITE.millLand, GOOD.masonry, 5);
  g.give(SITE.millLand, GOOD.steelwork, 5);
  expect(g.act(H, {
    type: 'placeBuilding', building: BUILDING.commonKitchen, spot: { ground: GROUND.harbour, x: 12, y: 3, turn: 0 }, start: true,
    crews: [{ group: GROUP.settlement, sex: 'men', shifts: fx(6) }],
  })).toBeNull();
  return g;
}

describe('stages', () => {
  it('brings goods as they come, and moves only when they are all there', () => {
    const g = new Ground();
    g.empty(SITE.harbourHomes, GOOD.masonry);
    g.w.planned.runs.forEach((r) => { if (r.process === PROCESS.masonry) r.byRound = r.byRound.map(() => fx(0)); });
    g.canteen();
    g.give(SITE.millLand, GOOD.masonry, 0.4);
    const want = needs(BUILDING.canteen, 0, GOOD.masonry);
    const first = g.round();
    expect(g.project(0)).toMatchObject({ status: 'stalled', done: 0, delivered: [{ good: GOOD.masonry, amount: fx(0.4) }], stalled: { kind: 'goods', good: GOOD.masonry, short: want - fx(0.4) } });
    expect(first.filter((e) => e.type === 'constructionStalled')).toHaveLength(1);
    g.give(SITE.millLand, GOOD.masonry, 0.1);
    // Short of less of the same good is the same reason, and nobody is told twice.
    expect(g.round().filter((e) => e.type === 'constructionStalled')).toHaveLength(0);
    g.give(SITE.millLand, GOOD.masonry, 5);
    const last = g.round();
    expect(last.find((e) => e.type === 'constructionCompleted')).toMatchObject({ project: 0, track: null, stretch: null });
    expect(g.works.projects).toEqual([]);
    expect(g.works.buildings.at(-1)).toMatchObject({ type: BUILDING.canteen, builtRound: 3, use: 0, idle: null });
    expect(g.w.groups[GROUP.settlement]!.week.some((l) => l.project !== undefined)).toBe(false);
  });

  it('moves half as fast with half the shifts, and never faster than one round of work a round', () => {
    const g = new Ground();
    g.give(SITE.harbourHomes, GOOD.masonry, 5);
    const all = stage(BUILDING.canteen, 0).shifts[0]!.shifts / 1000;
    g.canteen(true, all / 2);
    g.round();
    expect(g.project(0)).toMatchObject({ status: 'building', stalled: null, done: 500, shiftsLast: fx(all / 2) });
    g.round();
    expect(g.works.projects).toEqual([]);
    const h = kitchen();
    h.act(H, { type: 'assignCrews', project: CANTEEN, group: GROUP.settlement, sex: 'men', shifts: fx(30) });
    const steel = needs(BUILDING.commonKitchen, 1, GOOD.steelwork);
    h.round();
    expect(h.project(0)).toMatchObject({ stage: 1, done: 0, delivered: [], used: [{ good: GOOD.masonry, amount: needs(BUILDING.commonKitchen, 0, GOOD.masonry) }] });
    h.round();
    expect(h.project(0)).toMatchObject({ stage: 2, used: [{ good: GOOD.steelwork, amount: steel }, { good: GOOD.masonry }] });
  });

  it('serves the lower rank first, then the lower id, on opening stores and never on a reserve', () => {
    const g = new Ground();
    g.empty(SITE.harbourHomes, GOOD.masonry);
    g.canteen(true, 0.5);
    g.act(H, { type: 'placeBuilding', building: BUILDING.canteen, spot: { ground: GROUND.harbour, x: 3, y: 11, turn: 0 }, start: true, crews: [] });
    g.give(SITE.millLand, GOOD.masonry, 1);
    g.w.sites[SITE.millLand]!.reserves = [{ good: GOOD.masonry, amount: fx(0.7), purpose: 'working' }];
    g.act(H, { type: 'rankProject', project: 1 as never, rank: 0 });
    g.round();
    // What the yard made this round is posted at the close and drawn in the next.
    expect(g.project(1).delivered).toEqual([{ good: GOOD.masonry, amount: fx(0.3) }]);
    expect(g.project(0).delivered).toEqual([]);
  });

  it('takes its kit in the fitting round, and is in use when the next round opens', () => {
    const g = kitchen();
    g.act(H, { type: 'assignCrews', project: CANTEEN, group: GROUP.settlement, sex: 'men', shifts: fx(20) });
    g.round(); g.round(); g.round();
    expect(g.project(0)).toMatchObject({ stage: 2, stalled: { kind: 'kit', order: null } });
    expect(g.act(SEAT.works, {
      type: 'setKit', order: ORDER.kitYear1, site: SITE.millLand, technique: TECHNIQUE.commonKitchen, way: 'fitter', custody: 'commonPlan', service: SERVICE.worksSouth,
    })).toBeNull();
    // Nobody named the project, so the one that waits was meant.
    expect(g.w.orders[ORDER.kitYear1]!.terms).toMatchObject({ kind: 'kit', project: 0 });
    g.act(SEAT.works, { type: 'setOrder', order: ORDER.instructor, terms: { ...g.w.orders[ORDER.instructor]!.terms, byRound: [fx(1), fx(1), fx(1), fx(0)] } as never });
    expect(g.w.clock.round).toBe(3);
    g.round();
    expect(g.works.projects).toEqual([]);
    expect(g.w.sites[SITE.millLand]!.technique).toBe(TECHNIQUE.commonKitchen);
    expect(g.w.kits.filter((k) => k.status === 'inUse')).toMatchObject([{ kitType: KIT, project: 0, site: SITE.millLand }]);
    // It cooks for those whose homes are near, and for nobody else.
    const near = map.plots.find((p) => p.site === SITE.millLand)!.serves;
    const meals = near.reduce((n, x) => n + grainLine.groups[x]!.needs[0]!.perRound, 0);
    expect(cap(g, SITE.millLand, PROCESS.kitchen)).toBe(meals);
  });

  it('keeps two projects that wait for one kit apart: the order says which', () => {
    const g = kitchen();
    g.give(SITE.harbourHomes, GOOD.masonry, 5);
    expect(g.act(H, { type: 'placeBuilding', building: BUILDING.commonKitchen, spot: { ground: GROUND.harbour, x: 15, y: 7, turn: 0 }, start: true, crews: [] })).toBeNull();
    const kit = (site: SiteId, project?: number) => g.act(SEAT.works, {
      type: 'setKit', order: ORDER.kitYear1, site, technique: TECHNIQUE.commonKitchen, way: 'fitter', custody: 'commonPlan', service: SERVICE.worksSouth, ...(project === undefined ? {} : { project: project as never }),
    });
    expect(kit(SITE.millLand, 1)).toBe('notPossible');
    expect(kit(SITE.villages)).toBe('notPossible');
    expect(kit(SITE.harbourHomes, 1)).toBeNull();
    expect(g.w.orders[ORDER.kitYear1]!.terms).toMatchObject({ project: 1, site: SITE.harbourHomes });
  });
});

describe('why it stands still', () => {
  const reason = (g: Ground) => { g.round(); return g.project(0).stalled; };
  it('new starts are suspended', () => {
    const g = new Ground();
    g.canteen();
    g.w.commonRules.startsSuspended = true;
    expect(reason(g)).toEqual({ kind: 'startsSuspended' });
    expect(g.project(0).delivered).toEqual([]);
  });
  it('goods', () => {
    const g = new Ground();
    g.empty(SITE.docks, GOOD.masonry);
    g.canteen();
    expect(reason(g)).toMatchObject({ kind: 'goods', good: GOOD.masonry });
  });
  it('its kit', () => {
    const g = kitchen();
    g.project(0).stage = 2;
    expect(reason(g)).toEqual({ kind: 'kit', order: null });
  });
  it('the season', () => {
    const g = kitchen();
    g.project(0).stage = 2;
    g.project(0).kit = 0 as never;
    expect(reason(g)).toEqual({ kind: 'season', nextRound: 3 });
  });
  it('crews, and the trade it lacks', () => {
    const g = new Ground();
    g.give(SITE.harbourHomes, GOOD.masonry, 5);
    g.canteen(true, null);
    expect(reason(g)).toEqual({ kind: 'crew', skill: null, short: stage(BUILDING.canteen, 0).shifts[0]!.shifts });
    const h = kitchen(3);
    h.project(0).stage = 2;
    h.project(0).kit = 0 as never;
    expect(reason(h)).toMatchObject({ kind: 'crew', skill: 0 });
  });
});

describe('what a finished building does', () => {
  it('process: its site can run the work, and it is in the plan', () => {
    const g = new Ground();
    g.give(SITE.harbourHomes, GOOD.masonry, 5);
    g.canteen();
    g.round();
    expect(cap(g, SITE.harbourHomes, PROCESS.canteen)).toBe(fx(2));
    expect(g.w.planned.runs.find((r) => r.site === SITE.harbourHomes && r.process === PROCESS.canteen)?.byRound).toEqual([fx(2), fx(2), fx(2), fx(2)]);
    // The council staffs it by itself.
    g.round();
    expect(g.works.buildings.at(-1)?.idle).toBeNull();
    // Nobody staffs it where the weeks are set by hand: it stands idle, and says so.
    for (const { id: group } of grainLine.groups.filter((x) => x.region === grainLine.seats[H]!.regions[0])) {
      expect(g.act(H, { type: 'setRota', group, week: g.w.groups[group]!.week.filter((l) => l.site !== SITE.harbourHomes) })).toBeNull();
    }
    g.round();
    expect(g.works.buildings.at(-1)?.idle).toBe('noCrew');
  });
  it('takesOver: a covered store ends the covering of stacks and the loss', () => {
    const g = new Ground();
    const had = [cap(g, SITE.mandi, PROCESS.coverStacks), cap(g, SITE.mandi, PROCESS.plinthLoss)];
    stands(g, BUILDING.coveredStore, { ground: GROUND.plain, x: 12, y: 12 }, SITE.mandi);
    expect(had).toEqual([fx(1), fx(1)]);
    expect([cap(g, SITE.mandi, PROCESS.coverStacks), cap(g, SITE.mandi, PROCESS.plinthLoss)]).toEqual([0, 0]);
  });
  it('loading: the district can load more', () => {
    const g = new Ground();
    const before = loadingOf(grainLine, g.works, GROUND.plain);
    const b = stands(g, BUILDING.railhead, { ground: GROUND.plain, x: 10, y: 11 }, SITE.mandi);
    expect(loadingOf(grainLine, g.works, GROUND.plain)).toBeGreaterThan(before);
    b.use = null;
    expect(loadingOf(grainLine, g.works, GROUND.plain)).toBe(before);
  });
  it('relieves: that much care may leave the weeks of those who live near, and comes home when nobody staffs it', () => {
    const g = new Ground();
    const { week } = g.w.groups[GROUP.settlement]!;
    const less = (by: number) => ({ type: 'setRota' as const, group: GROUP.settlement, week: week.map((l) => (l.kind === 'care' && l.sex === 'women' ? { ...l, shifts: fx(l.shifts / 1000 - by) } : l)) });
    expect(g.act(H, less(1))).toBe('badAmount');
    stands(g, BUILDING.creche, { ground: GROUND.harbour, x: 2, y: 11 }, SITE.harbourHomes);
    const relief = map.buildingTypes[BUILDING.creche]!.uses[0]!.effects.find((e) => e.kind === 'relieves')!;
    const most = relief.kind === 'relieves' ? relief.shifts / 1000 : 0;
    expect(g.act(H, less(most + 1))).toBe('badAmount');
    expect(g.act(H, less(most))).toBeNull();
    // Those who live elsewhere get nothing from it.
    const far = g.w.groups[GROUP.dockers]!;
    expect(g.act(H, { type: 'setRota', group: GROUP.dockers, week: far.week.map((l) => (l.kind === 'care' ? { ...l, shifts: fx(0) } : l)) })).toBe('badAmount');
    g.w.planned.runs.push({ site: SITE.harbourHomes, process: PROCESS.creche, byRound: [fx(1), fx(1), fx(1), fx(1)] });
    g.round();
    expect(g.works.buildings.at(-1)?.idle).toBe('noCrew');
    expect(g.w.groups[GROUP.settlement]!.week.filter((l) => l.kind === 'care').reduce((n, l) => n + l.shifts, 0)).toBe(week.filter((l) => l.kind === 'care').reduce((n, l) => n + l.shifts, 0));
  });
  it('ecology: water goes back into the ground in every round it is open', () => {
    const [a, b] = [new Ground(), new Ground()];
    stands(b, BUILDING.rechargeWell, { ground: GROUND.plain, x: 8, y: 17 }, SITE.canalAndWells);
    a.round(); b.round();
    const effect = map.buildingTypes[BUILDING.rechargeWell]!.uses[0]!.effects[0]!;
    expect(b.w.stocks[STOCK.groundwater]!.level - a.w.stocks[STOCK.groundwater]!.level).toBe(effect.kind === 'ecology' ? effect.amount : 0);
  });
  it('houses: more of those who come for the harvest find a roof', () => {
    const g = new Ground();
    const here = () => homeShare(g.c, GROUP.migrants).here;
    g.round();
    const before = here();
    stands(g, BUILDING.housing, { ground: GROUND.plain, x: 1, y: 10 }, SITE.mandi);
    g.round();
    expect(here()).toBe(Math.min(fx(4), before + fx(2)));
  });
  it('yields: the field under it is lost from the round the work starts', () => {
    const g = new Ground();
    const before = cap(g, SITE.fields, PROCESS.sowWheat);
    g.act(SEAT.plain, { type: 'placeBuilding', building: BUILDING.linedCourse, spot: { ground: GROUND.plain, x: 10, y: 3, turn: 0 }, start: false, crews: [] });
    expect(cap(g, SITE.fields, PROCESS.sowWheat)).toBe(before);
    g.act(SEAT.plain, { type: 'startProject', project: CANTEEN });
    expect(cap(g, SITE.fields, PROCESS.sowWheat)).toBe(before - 4 * map.plots.find((p) => p.yields.length > 0)!.yields[0]!.runs);
  });
  it('comes down with its salvage, and the site goes back to its old card', () => {
    const g = new Ground();
    const type = map.buildingTypes[BUILDING.railhead]!;
    const b = stands(g, BUILDING.railhead, { ground: GROUND.plain, x: 10, y: 11 }, SITE.mandi);
    g.w.kits.push({ ...g.w.kits[0]!, id: 50 as never, kitType: KIT, status: 'inUse', site: SITE.mandi, technique: TECHNIQUE.railhead, readyRound: 0, way: 'fitter', custody: 'commonPlan', lamps: { noClaimRenewed: null, localNeedFirst: null, localCrew: null, localParts: null, openDrawings: null } });
    expect(g.act(SEAT.plain, { type: 'setTechnique', site: SITE.mandi, technique: TECHNIQUE.railhead })).toBeNull();
    expect(g.act(SEAT.plain, { type: 'setBuildingUse', building: b.id, use: null })).toBeNull();
    expect(g.w.sites[SITE.mandi]!.technique).toBe(TECHNIQUE.openPlinths);
    expect(g.act(SEAT.plain, { type: 'setBuildingUse', building: b.id, use: 0 })).toBeNull();
    expect(g.w.sites[SITE.mandi]!.technique).toBe(TECHNIQUE.railhead);
    const steel = () => g.w.actual.stock.reduce((n, x, i) => n + (grainLine.sites[i]!.region === 0 ? x.find((q) => q.good === GOOD.steelwork)?.amount ?? 0 : 0), 0);
    const before = steel();
    expect(g.act(SEAT.plain, { type: 'demolish', what: { kind: 'building', building: b.id } })).toBeNull();
    expect(g.w.sites[SITE.mandi]!.technique).toBe(TECHNIQUE.openPlinths);
    g.act(SEAT.plain, { type: 'assignCrews', project: 0 as never, group: GROUP.owners, sex: 'men', shifts: type.demolition[0]!.shifts });
    g.round();
    expect(g.works.buildings.some((x) => x.id === b.id)).toBe(false);
    expect(steel() - before).toBe(type.salvage[0]!.amount);
    expect(g.w.kits.at(-1)?.status).toBe('wornOut');
  });
});

describe('the line', () => {
  const loop = (g: Ground, stretch: number) => {
    expect(g.act(SEAT.junction, { type: 'placeLineWork', work: LINE_WORK.loop, place: { kind: 'stretch', stretch: stretch as never }, start: true, crews: [] })).toBeNull();
    const p = g.works.projects.at(-1)!;
    p.stage = map.lineWorks[LINE_WORK.loop]!.stages.length - 1;
    p.done = fx(map.lineWorks[LINE_WORK.loop]!.stages.at(-1)!.rounds) ;
    p.delivered = map.lineWorks[LINE_WORK.loop]!.stages.at(-1)!.goods.map((q) => ({ ...q })).sort((a, b) => a.good - b.good);
    g.act(SEAT.junction, { type: 'assignCrews', project: p.id, group: GROUP.trainCrews, sex: 'men', shifts: fx(10) });
    return g.round();
  };
  it('a loop where the line is not tightest changes no path', () => {
    const g = new Ground();
    const before = g.w.paths.map((p) => p.freightSlots);
    const events = loop(g, STRETCH.khurjaDadri);
    expect(g.works.stretches[STRETCH.khurjaDadri]!.loops).toBe(1);
    expect(g.w.paths.map((p) => p.freightSlots)).toEqual(before);
    expect(events.some((e) => e.type === 'pathCapacity')).toBe(false);
  });
  it('the second loop on the tightest gains only up to the next', () => {
    const g = new Ground();
    const slots = () => g.w.paths[0]!.freightSlots;
    expect(slots()).toBe(fx(3));
    expect(loop(g, STRETCH.ambalaSaharanpur).find((e) => e.type === 'pathCapacity')).toMatchObject({ slots: fx(4) });
    expect(slots()).toBe(fx(4));
    loop(g, STRETCH.ambalaSaharanpur);
    // This stretch could carry five now; its neighbours carry four.
    expect(slots()).toBe(fx(4));
  });
});
