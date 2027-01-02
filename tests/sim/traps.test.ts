// Traps that bots avoid and a person fell into: each is played here as a person
// would play it, who does one thing and trusts the councils with the rest.
import { describe, expect, it } from 'vitest';
import type { Act } from '../../src/shared/commands';
import { fx } from '../../src/shared/fixed';
import { validSpots } from '../../src/shared/ground';
import type { Sim } from '../../src/shared/sim';
import type { BuildingTypeId, ServiceId } from '../../src/shared/ids';
import { ORDER, PATH, PROCESS, REGION, SERVICE } from '../../src/shared/scenarios/grain-line-ids';
import { replay } from '../../src/sim/planner';
import { BUILDING, GOOD, Ground, GROUND, GROUP, grainLine, SEAT, SITE, TECHNIQUE } from './ground';
import { chores, gameUntil, inRound, type Person } from './people';

const { works } = SEAT;
const mine = (act: Act) => ({ seat: works, act });
/** Puts up a building on Faridabad's canteen ground, with a crew to build it. */
const putUp = (building: BuildingTypeId) => (sim: Sim) => {
  const spot = validSpots(grainLine, sim.state, works, building, GROUND.works)[0]!;
  return [mine({ type: 'placeBuilding', building, spot, start: true, crews: [{ group: GROUP.engineers, sex: 'men', shifts: fx(5) }] })];
};
/** What the world is when a round opens, with one person in Faridabad and three bots. */
const until = (round: number, ...people: Person[]): Sim['state'] => gameUntil(round, 1, works, ...people).sim.state;

describe('a finished building', () => {
  const creche = (w: Sim['state']) => w.works!.buildings.find((b) => b.type === BUILDING.creche && b.site === SITE.worksCanteen)!;
  const weeks = (w: Sim['state']) => [GROUP.engineers, GROUP.worksCooks].map((g) => w.groups[g]!.week);

  it('is staffed by the council when nobody sets a week', () => {
    const w = until(4, inRound({ 0: putUp(BUILDING.creche) }));
    expect(creche(w)).toMatchObject({ idle: null });
    expect(creche(w).builtRound).toBeLessThan(3);
  });

  it('is staffed as the forecast said before it was built', () => {
    let said: unknown = null;
    const w = until(3, inRound({ 0: putUp(BUILDING.creche) }), inRound({ 0: (sim) => { said = weeks(replay(sim.state, grainLine).c.w as never); return []; } }));
    expect(weeks(w)).toEqual(said);
  });

  it('leaves a week alone that the player has set, and the forecast does too', () => {
    const keep = (sim: Sim) => [GROUP.engineers, GROUP.worksCooks].map((group) => mine({ type: 'setRota', group, week: sim.state.groups[group]!.week }));
    let before: unknown = null;
    let said: unknown = null;
    const w = until(4, inRound({ 0: (sim) => { before = weeks(sim.state as never); return [...keep(sim), ...putUp(BUILDING.creche)(sim)]; } }), inRound({ 0: (sim) => { said = weeks(replay(sim.state, grainLine).c.w as never); return []; } }));
    expect(weeks(w)).toEqual(before);
    expect(said).toEqual(before);
    expect(creche(w)).toMatchObject({ idle: 'noCrew' });
  });

  it('follows the work when a player changes it', () => {
    const posted = (w: Sim['state']) => w.groups.flatMap((g) => g.week).reduce((n, l) => n + (l.site === SITE.worksCanteen ? l.shifts : 0), 0);
    const w = until(0, inRound({}));
    const less = until(1, inRound({ 0: () => [mine({ type: 'setRuns', site: SITE.worksCanteen, process: PROCESS.localKitchen, byRound: [2, 2, 2, 2].map(fx) })] }));
    expect(posted(less)).toBeLessThan(posted(w));
  });
});

/** The kit of year 1 for Mumbai's common kitchen, sent as soon as the game allows. */
const kitToMumbai = () => [mine({ type: 'setKit', order: ORDER.kitYear1, site: SITE.millLand, technique: TECHNIQUE.commonKitchen, way: 'fitter', custody: 'commonPlan', service: SERVICE.worksSouth })];

describe('a kit that needs its fitter', () => {
  it('takes the seat before the traveller of the same council, and is fitted in its first round', () => {
    const w = until(4, inRound({ 0: kitToMumbai }));
    expect(w.kits.filter((k) => k.site === SITE.millLand).map((k) => k.status)).toEqual(['inUse']);
    const instructor = w.receipts.filter((r) => r.order === ORDER.instructor).map((r) => [r.round, r.sent]);
    expect(instructor).toEqual([[0, fx(1)], [1, fx(1)], [2, fx(1)], [3, 0]]);
  });

  it('breaks no promise of the one who stays at home', () => {
    const w = until(1, inRound({ 0: kitToMumbai }));
    const { trace } = replay(w, grainLine);
    expect(trace.loads.filter((l) => l.round === 3 && l.good === GOOD.seats)).toHaveLength(1);
    expect(trace.broken.filter((b) => b.seat === works)).toEqual([]);
  });
});

/** Steel for Punjab, the way the offer panel writes it: every round, until somebody ends it. */
const steel = (amount: number, good = GOOD.steelwork, title = 'Steel for Punjab') => mine({
  type: 'offerOrder', title, recipient: SEAT.plain, firstRound: 0, lastRound: null,
  terms: { kind: 'delivery', good, from: REGION.works, to: REGION.plain, service: SERVICE.worksNorth, byRound: [amount, amount, amount, amount].map(fx) },
});

describe('a delivery', () => {
  it('that is offered again changes the one that stands', () => {
    const w = until(1, inRound({ 0: () => [steel(0.9), steel(1)] }));
    const orders = w.orders.filter((o) => o.giver === works && o.terms.kind === 'delivery');
    expect(orders.map((o) => o.terms)).toMatchObject([{ byRound: [1, 1, 1, 1].map(fx) }]);
  });

  it('of another good on the same train stays a delivery of its own', () => {
    const w = until(1, inRound({ 0: () => [steel(0.5), steel(0.5, GOOD.masonry, 'Masonry for Punjab')] }));
    expect(w.orders.filter((o) => o.giver === works && o.terms.kind === 'delivery')).toHaveLength(2);
  });
});

describe('a wish for a train', () => {
  /** Asks once, as soon as the moment has come. */
  const asks = (when: (sim: Sim) => boolean, service: ServiceId, wish: { runs: boolean; route: null | number[] }): Person => {
    let done = false;
    return (sim) => {
      if (done || !when(sim)) return [];
      done = true;
      const now = sim.state.services[service]!;
      return [mine({ type: 'askForTrain', service, wish: { window: now.window, priority: now.priority, ...wish } as never })];
    };
  };

  it('is heard and answered in a sitting of the Congress too', () => {
    const { events } = gameUntil(8, 1, works, asks((x) => x.state.clock.phase === 'congress', SERVICE.worksNorth, { runs: true, route: [PATH.trunkNorth, PATH.oldLine] }));
    expect(events.filter((e) => e.type === 'commandRefused')).toEqual([]);
    const said = events.flatMap((e) => (e.type === 'trainAsk' && e.seat === works ? [e.what] : []));
    expect(said).toHaveLength(2);
    expect(said[0]).toBe('asked');
  });

  it('is refused with a reason', () => {
    let why: unknown = null;
    gameUntil(3, 1, works, asks((x) => x.state.clock.round === 1 && x.state.clock.phase !== 'congress', SERVICE.grainTrain, { runs: false, route: null }), (sim) => {
      const a = sim.state.services[SERVICE.grainTrain]!.asks?.find((x) => x.seat === works && x.answer === 'refused');
      if (a) why = a.why;
      return [];
    });
    expect(why).toBe('hunger');
  });
});

describe('a kit that nobody sends', () => {
  it('can still be sent when its year is over', () => {
    const g = new Ground();
    g.give(SITE.kitShop, GOOD.kits, 1);
    expect(g.act(SEAT.harbour, { type: 'placeBuilding', building: BUILDING.commonKitchen, spot: { ground: GROUND.harbour, x: 12, y: 3, turn: 0 }, start: true, crews: [] })).toBeNull();
    while (g.w.clock.round < 5) g.round();
    expect(g.w.orders[ORDER.kitYear1]).toMatchObject({ status: 'unsettled', lastRound: 3 });
    expect(g.act(works, kitToMumbai()[0]!.act)).toBeNull();
    g.round();
    expect(g.w.kits.some((k) => k.site === SITE.millLand)).toBe(true);
  });

  it('is not asked for by a building that could never take it', () => {
    const g = new Ground();
    expect(validSpots(g.s, g.w, works, BUILDING.commonKitchen, GROUND.works)).toEqual([]);
    expect(validSpots(g.s, g.w, works, BUILDING.canteen, GROUND.works)).not.toEqual([]);
  });
});

describe('the choices of the one who fell into them all', () => {
  it('feed more people now: the kitchen opens in its first year and the creche is worked', () => {
    const sits: Person = (sim) => (sim.state.clock.phase === 'congress' ? chores(works)(sim) : []);
    const offer = (amount: number) => (sim: Sim) => { const x = steel(amount); return [{ ...x, act: { ...x.act, firstRound: sim.state.clock.round } as Act }]; };
    const seen: (string | null)[] = [];
    const looks: Person = (sim) => { seen.push(...sim.state.works!.buildings.filter((b) => b.site === SITE.worksCanteen).map((b) => b.idle)); return []; };
    const { sim: { state: w } } = gameUntil(10, 1, works, looks, sits, inRound({ 0: kitToMumbai, 2: putUp(BUILDING.creche), 5: offer(0.9), 8: offer(1) }));
    expect(w.clock.round).toBe(10);
    expect(w.kits.find((k) => k.site === SITE.millLand)).toMatchObject({ status: 'inUse', readyRound: 4 });
    expect(seen.length).toBeGreaterThan(0);
    expect(seen.filter((x) => x === 'noCrew')).toEqual([]);
    // He missed 13.4 before, and could have missed none without the steel, which takes hands from the grain at Sangrur.
    expect(w.missedByYear!.reduce((n, x) => n + x, 0)).toBeLessThan(fx(8));
  });
});
