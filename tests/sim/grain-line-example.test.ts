import { describe, expect, it } from 'vitest';
import { loadingOf } from '../../src/shared/ground';
import { sum, type Fixed } from '../../src/shared/fixed';
import type { SimEvent } from '../../src/shared/events';
import type { GoodId, RegionId } from '../../src/shared/ids';
import { REGION, STOCK } from '../../src/shared/scenarios/grain-line-ids';
import type { WorldState } from '../../src/shared/state';
import { createSim } from '../../src/sim/clock';
import { expected, railheadRoute } from '../fixtures/grain-line-worked-example';
import { follow } from './grain-routes';
import { BUILDING, GOOD, GROUND, GROUP, fair as s, TECHNIQUE, SITE } from './ground';
import { ready } from './helpers';

/** The world as each round opened, and what was heard in it, for the first two years. */
function run(): { opening: WorldState[]; heard: SimEvent[][] } {
  const sim = createSim(s, 1);
  const opening = [structuredClone(sim.state)];
  const heard: SimEvent[][] = [[]];
  const acts = follow(railheadRoute);
  while (sim.state.clock.round < 8) {
    const { round } = sim.state.clock;
    for (const commands of [acts(sim).map(({ seat, act }) => ({ seat, round, ...act })), ready(sim)]) {
      (heard[round] ??= []).push(...sim.step(commands));
    }
    if (sim.state.clock.round > round) opening.push(structuredClone(sim.state));
  }
  return { opening, heard };
}

describe('two years of the grain line, worked by hand', () => {
  const { opening, heard } = run();
  const inStore = (region: RegionId, good: GoodId): Fixed[] => opening.map((w) => sum(s.sites.filter((x) => x.region === region)
    .flatMap((x) => w.actual.stock[x.id]!.filter((q) => q.good === good).map((q) => q.amount))));

  it('refuses nothing, and opens every round with the grain of the sum', () => {
    expect(heard.flat().filter((e) => e.type === 'commandRefused')).toEqual([]);
    expect(inStore(REGION.plain, GOOD.grain)).toEqual(expected.grain.plain);
    expect(inStore(REGION.harbour, GOOD.grain)).toEqual(expected.grain.harbour);
    const sent = opening[8]!.receipts.filter((r) => r.good === GOOD.grain);
    expect(sent.filter((r) => r.store === undefined).map((r) => r.sent)).toEqual(expected.sent);
    expect(sent.filter((r) => r.store !== undefined).map((r) => r.sent)).toEqual(expected.kept);
    expect(opening[8]!.sentOn!.map((x) => x.amount)).toEqual(expected.sentOn);
    expect(sent.every((r) => r.received === r.sent)).toBe(true);
  });

  it('misses the meals that the kit and the steel cost, and none after', () => {
    expect(heard.slice(0, 8).map((list) => sum(list.flatMap((e) => (e.type === 'shortage' && e.good === GOOD.meals ? [e.short] : []))))).toEqual(expected.missed);
  });

  it('builds the siding and then the railhead out of what is there', () => {
    expect(inStore(REGION.plain, GOOD.steelwork).slice(0, 5)).toEqual(expected.steel);
    expect(inStore(REGION.plain, GOOD.masonry).slice(0, 5)).toEqual(expected.masonry);
    const first = (match: (w: WorldState) => boolean) => opening.findIndex(match);
    expect(first((w) => w.works!.tracks.length > s.map!.tracks.length)).toBe(expected.sidingFrom);
    expect(first((w) => w.works!.buildings.some((b) => b.type === BUILDING.railhead))).toBe(expected.railheadFrom);
    expect(first((w) => w.sites[SITE.mandi]!.technique === TECHNIQUE.railhead)).toBe(expected.railheadFrom);
    const loading = opening.map((w) => loadingOf(s, w.works!, GROUND.plain));
    expect(loading).toEqual(opening.map((_, i) => (i < expected.railheadFrom ? expected.loading.byHand : expected.loading.withRailhead)));
  });

  it('lowers the water table and shortens the weeks by as much as the sums say', () => {
    expect(opening.map((w) => w.stocks[STOCK.groundwater]!.level)).toEqual(expected.water);
    const { labourersWomen, settlementWomen, menFromTheEast } = expected.weeks;
    const seen = (i: number) => [opening[i]!.groups[GROUP.labourers]!.weekPerCrew.women, opening[i]!.groups[GROUP.settlement]!.weekPerCrew.women, opening[i]!.groups[GROUP.migrants]!.weekPerCrew.men];
    expect(seen(0)).toEqual([labourersWomen.before, settlementWomen.before, menFromTheEast.before]);
    expect(seen(6)).toEqual([labourersWomen.after, settlementWomen.after, menFromTheEast.after]);
  });
});
