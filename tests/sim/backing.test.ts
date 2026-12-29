// Bots and a railhead that somebody proposes: when they back it, when they do not, and what decides them.
import { describe, expect, it } from 'vitest';
import type { Act } from '../../src/shared/commands';
import { fx } from '../../src/shared/fixed';
import { ORDER, SERVICE } from '../../src/shared/scenarios/grain-line-ids';
import { addStock } from '../../src/sim/base';
import { backingOf } from '../../src/sim/backing';
import { botActs, botCommands } from '../../src/sim/bots';
import { Desk } from '../../src/sim/desk';
import { byRailhead, game, railheadRound } from './people';
import { BUILDING, fair, GOOD, GROUND, Ground, GROUP, LINE_WORK, SEAT, SITE, TECHNIQUE } from './ground';

const siding = (shifts: number): Act => ({ type: 'placeLineWork', work: LINE_WORK.siding, place: { kind: 'ground', spot: { ground: GROUND.plain, x: 10, y: 10, turn: 0, length: 7 } }, start: true, crews: shifts > 0 ? [{ group: GROUP.owners, sex: 'men', shifts: fx(shifts) }] : [] });
const railhead: Act = { type: 'placeBuilding', building: BUILDING.railhead, spot: { ground: GROUND.plain, x: 10, y: 11, turn: 0 }, start: true, crews: [{ group: GROUP.owners, sex: 'men', shifts: fx(8) }] };
const steel: Act = { type: 'askForGoods', project: 0 as never, from: SEAT.works, good: GOOD.steelwork, amount: fx(1) };

/** The railhead with its walls up in the round before the first kit, and its steel there or not. */
function proposed(withSteel: boolean): Ground {
  const g = new Ground(fair);
  expect(g.act(SEAT.plain, siding(8))).toBeNull();
  g.round();
  expect(g.act(SEAT.plain, railhead)).toBeNull();
  g.round();
  if (withSteel) { addStock(g.w, SITE.mandi, GOOD.steelwork, fx(1)); g.w.reported.stock = structuredClone(g.w.actual.stock); }
  return g;
}

describe('a railhead that the Plain proposes', () => {
  it('gets the kit from the Works, with what decided it', () => {
    const g = proposed(true);
    const act = botActs(g.w, fair, SEAT.works).find((x) => x.command.type === 'setKit');
    expect(act?.command).toMatchObject({ order: ORDER.kitYear1, site: SITE.mandi, technique: TECHNIQUE.railhead });
    expect(act?.reason).toMatchObject({ decidedBy: 'kit', railhead: SITE.mandi, sent: true, because: { decidedBy: 'unmetNeeds', row: 'needsMissed' } });
  });
  it('is not backed while it could not be ready to take the kit', () => {
    const g = proposed(false);
    expect(backingOf(new Desk(g.w, fair, SEAT.works), g.works.projects[0]!).backs).toBe(false);
  });
  it('is refused when people would go without more for it', () => {
    const g = proposed(true);
    const p = g.works.projects[0]!;
    // Nothing is short as things stand: the kit and its load would only take the place of grain.
    for (const site of [SITE.docks, SITE.mandi]) addStock(g.w, site, GOOD.grain, fx(site === SITE.docks ? 40 : 0));
    g.w.reported.stock = structuredClone(g.w.actual.stock);
    expect(backingOf(new Desk(g.w, fair, SEAT.works), p).backs).toBe(true);
    // The same railhead, for which the Harbour would have to give up all its grain.
    const view = backingOf(new Desk(g.w, fair, SEAT.works), p, (c) => { for (const q of c.w.actual.stock[SITE.docks]!) if (q.good === GOOD.grain) q.amount = fx(0); });
    expect(view).toMatchObject({ backs: false, reason: { decidedBy: 'unmetNeeds', row: 'needsMissed' } });
    expect(view.reason.difference).toBeGreaterThan(0);
  });
  it('is refused when a week would pass the rule for it', () => {
    const g = proposed(true);
    const view = backingOf(new Desk(g.w, fair, SEAT.works), g.works.projects[0]!, (c) => {
      const x = c.w.groups[GROUP.worksCooks]!;
      x.week = [...x.week, { sex: 'men', kind: 'household', site: null, process: null, shifts: fx(30) }];
      x.weekPerCrew = { ...x.weekPerCrew, men: fx(36) };
    });
    expect(view).toMatchObject({ backs: false, reason: { decidedBy: 'linePriority', row: 'longestWeek' } });
  });
  it('gets its steel in the round it is asked for, though the siding alone would want none', () => {
    const g = new Ground(fair);
    g.act(SEAT.plain, siding(8));
    expect(g.act(SEAT.plain, steel)).toBeNull();
    g.w.seats[SEAT.works]!.readyStage = g.w.clock.stage;
    expect(botCommands(g.w, fair, SEAT.works)).toContainEqual(expect.objectContaining({ type: 'offerOrder', recipient: SEAT.plain, firstRound: 1, terms: expect.objectContaining({ good: GOOD.steelwork, service: SERVICE.worksNorth }) }));
  });
  it('gets gangs from the Junction for a siding nobody has the hands for', () => {
    const g = new Ground(fair);
    g.act(SEAT.plain, siding(0));
    expect(botCommands(g.w, fair, SEAT.junction)).toContainEqual(expect.objectContaining({ type: 'assignCrews', project: 0, shifts: fx(8) }));
    const staffed = new Ground(fair);
    staffed.act(SEAT.plain, siding(8));
    expect(botCommands(staffed.w, fair, SEAT.junction).some((x) => x.type === 'assignCrews' && x.project === 0)).toBe(false);
  });
  it('wins beside three bots', () => {
    const { sim } = game(5, SEAT.plain, ...byRailhead());
    expect([sim.state.end?.outcome, railheadRound(sim)]).toEqual(['won', 4]);
  }, 60000);
});
