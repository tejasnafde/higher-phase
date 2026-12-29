// Whose week may grow, and by how much; and the two shops the grain line leaves
// to the campaign, which the engine still works.
import { describe, expect, it } from 'vitest';
import { fx } from '../../src/shared/fixed';
import { averageOpeningWeek, openingState, weekPerCrew, weeksOver } from '../../src/shared/opening';
import type { SeatId } from '../../src/shared/ids';
import type { Scenario } from '../../src/shared/scenario';
import { KIT, PROCESS } from '../../src/shared/scenarios/grain-line-ids';
import { checkBuilding, validSpots } from '../../src/shared/ground';
import { openings } from '../../src/sim/planner';
import { BUILDING, grainLine as s, Ground, GROUND, GROUP, SEAT, SITE, TECHNIQUE, withShops } from './ground';

describe('whose week may grow', () => {
  const weeks = (group: number, sex: 'women' | 'men', shifts: number) => s.groups.map((g) => {
    const week = weekPerCrew(g.week, g.crews);
    return { id: g.id, weekPerCrew: g.id === group ? { ...week, [sex]: fx(shifts) } : week };
  });
  /** The same line where a short week may grow to relieve a long one. */
  const shared: Scenario = { ...s, win: { ...s.win, conditions: s.win.conditions.map((k) => (k.kind === 'groupWeekCut' ? { ...k, nobodyWorse: false } : k)) } };
  it('nobody\'s on the grain line: a week is too long as soon as it passes the opening', () => {
    expect(weeksOver(s, weeks(GROUP.owners, 'men', 7))).toEqual([]);
    expect(weeksOver(s, weeks(GROUP.owners, 'men', 7.5))).toMatchObject([{ group: GROUP.owners, sex: 'men', most: fx(7), over: fx(0.5) }]);
  });
  it('elsewhere up to the average of all crews at the opening, unpaid work counted', () => {
    expect(averageOpeningWeek(s)).toBe(9805);
    expect(weeksOver(shared, weeks(GROUP.owners, 'men', 9.805))).toEqual([]);
    expect(weeksOver(shared, weeks(GROUP.owners, 'men', 10))).toEqual([{ group: GROUP.owners, sex: 'men', opening: fx(7), now: fx(10), most: 9805, over: 195 }]);
  });
  it('and not at all where it opened above the average', () => {
    expect(weeksOver(s, weeks(GROUP.labourers, 'women', 12))).toEqual([]);
    expect(weeksOver(s, weeks(GROUP.labourers, 'women', 12.5))).toMatchObject([{ group: GROUP.labourers, sex: 'women', most: fx(12), over: fx(0.5) }]);
  });
});

describe('the school workshop and the jig shop', () => {
  const spot = { [BUILDING.schoolWorkshop]: SEAT.harbour, [BUILDING.jig]: SEAT.works } as Record<number, SeatId>;
  const kits = [[BUILDING.schoolWorkshop, SITE.dockSchool, TECHNIQUE.workshop], [BUILDING.jig, SITE.kitShop, TECHNIQUE.jig]] as const;
  it('are not on the grain line: no menu, no kit, no card', () => {
    const w = openingState(s, 1, []);
    for (const [building, site, technique] of kits) {
      expect(s.map!.buildingTypes[building]!.buildable).toBe(false);
      expect(checkBuilding(s, w, spot[building]!, building, { ground: GROUND.harbour, x: 1, y: 1, turn: 0 })).not.toEqual([]);
      expect(s.sites[site]!.techniques).not.toContain(technique);
    }
    expect(new Set(s.sites.flatMap((x) => x.techniques).filter((t) => s.techniques[t]!.kits.kitType !== null))).toEqual(new Set([TECHNIQUE.railhead, TECHNIQUE.commonKitchen]));
    expect(openings(w, s)).toEqual([]);
  });
  it.each(kits)('still work where a scenario offers them (%i)', (building, site, technique) => {
    const g = new Ground(withShops);
    g.works.buildings.push({ id: g.works.nextIds.building as never, type: building, spot: validSpots(withShops, g.w, spot[building]!, building, building === BUILDING.jig ? GROUND.works : GROUND.harbour)[0]!, site, use: 0, builtRound: 0, idle: null });
    g.w.kits.push({ id: g.w.nextIds.kit as never, kitType: KIT, status: 'inUse', site, technique, readyRound: null, way: 'fitter', custody: 'commonPlan', lamps: {} as never });
    g.w.nextIds.kit += 1;
    expect(g.act(spot[building]!, { type: 'setTechnique', site, technique })).toBeNull();
    const done = g.round().filter((e) => e.type === 'worked').map((e) => e.process);
    expect(done).toContain(technique === TECHNIQUE.jig ? PROCESS.kitWithJig : PROCESS.workshopClass);
  });
});
