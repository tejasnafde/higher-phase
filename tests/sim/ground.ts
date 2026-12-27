// A desk for the building tests: the grain line opened, and hands that reach
// straight into the stores, so that a test sets up only what it is about.
import type { Act, RefusalReason } from '../../src/shared/commands';
import type { SimEvent } from '../../src/shared/events';
import { fx, type Fixed } from '../../src/shared/fixed';
import type { GoodId, GroupId, ProjectId, SeatId, SiteId } from '../../src/shared/ids';
import { openingState } from '../../src/shared/opening';
import type { Scenario } from '../../src/shared/scenario';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { BUILDING, GOOD, GROUND, GROUP, KIT, LINE_WORK, SEAT, SITE, TECHNIQUE } from '../../src/shared/scenarios/grain-line-ids';
import type { ProjectState } from '../../src/shared/works';
import { addStock, contextOf, type Ctx } from '../../src/sim/base';
import { closeRound, countKits } from '../../src/sim/close';
import { applyCommand } from '../../src/sim/commands';
import { workRound } from '../../src/sim/round';
import { timetable } from '../../src/sim/trains';

export { BUILDING, GOOD, GROUND, GROUP, KIT, LINE_WORK, SEAT, SITE, TECHNIQUE, grainLine };

/** The grain line in a year like any other: no rain on the stacks, no flood, no fog. What is worked by hand is worked on this. */
export const fair: Scenario = (({ conditions: _, ...rest }) => rest)(grainLine);

/** The grain line with the two shops it leaves to the campaign: the engine must go on working them. */
export const withShops: Scenario = {
  ...fair,
  techniques: grainLine.techniques.map((t) => ({ ...t, open: true })),
  sites: grainLine.sites.map((x) => (x.id === SITE.dockSchool ? { ...x, kitSlots: 1, techniques: [...x.techniques, TECHNIQUE.workshop] }
    : x.id === SITE.kitShop ? { ...x, kitSlots: 1, techniques: [...x.techniques, TECHNIQUE.jig] } : x)),
  map: { ...grainLine.map!, buildingTypes: grainLine.map!.buildingTypes.map((b) => (b.id === BUILDING.schoolWorkshop || b.id === BUILDING.jig ? { ...b, buildable: true } : b)) },
};

export class Ground {
  readonly c: Ctx;
  readonly events: SimEvent[] = [];
  constructor(readonly s: Scenario = fair, round = 0) {
    this.c = contextOf(s, openingState(s, 1, s.seats.map((x) => x.id)), []);
    this.c.w.clock.round = round;
    this.c.w.clock.phase = 'dispatch';
    countKits(this.c);
    timetable(this.c);
  }
  get w() { return this.c.w; }
  get works() { return this.c.w.works!; }
  /** Sends one act and says why it was refused, or null. */
  act(seat: SeatId, act: Act): RefusalReason | null {
    return applyCommand(this.c, { seat, round: this.w.clock.round, ...act } as never, null);
  }
  /** Works the round to its end and opens the next. */
  round(): SimEvent[] {
    this.c.ev.length = 0;
    closeRound(this.c, workRound(this.c));
    this.events.push(...this.c.ev);
    return [...this.c.ev];
  }
  give(site: SiteId, good: GoodId, amount: number): void { addStock(this.w, site, good, fx(amount)); this.report(); }
  /** What is in store is known: the planner reads the reported books. */
  private report(): void { countKits(this.c); this.w.reported.stock = structuredClone(this.w.actual.stock); }
  /** Empties every store of a good in the region of a site. */
  empty(site: SiteId, good: GoodId): void {
    const region = this.s.sites[site]!.region;
    for (const x of this.s.sites) if (x.region === region) addStock(this.w, x.id, good, -(this.w.actual.stock[x.id]!.find((q) => q.good === good)?.amount ?? 0));
    this.report();
  }
  project(id: number): ProjectState { return this.works.projects.find((p) => p.id === id)!; }
  /** A canteen in the lanes: one stage, masonry, any crew. */
  canteen(start = true, shifts: number | null = 5) {
    return this.act(SEAT.harbour, {
      type: 'placeBuilding', building: BUILDING.canteen, spot: { ground: GROUND.harbour, x: 2, y: 11, turn: 0 }, start,
      crews: shifts === null ? [] : [{ group: GROUP.settlement, sex: 'men', shifts: fx(shifts) }],
    });
  }
}
export const CANTEEN = 0 as ProjectId;
export const none = 99 as never;
export const amount = (n: number): Fixed => fx(n);
export const groups = (g: GroupId) => g;
