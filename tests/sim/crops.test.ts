// The summer crops feed people, the weather takes a part of them, and other
// cities are given what they were promised first. The player can read all of it.
import { describe, expect, it } from 'vitest';
import { fx } from '../../src/shared/fixed';
import { cropOutlook, cropsAt } from '../../src/shared/forecast';
import type { ConditionState } from '../../src/shared/state';
import { PROCESS, STOCK } from '../../src/shared/scenarios/grain-line-ids';
import { GOOD, Ground, grainLine as s, SEAT, SITE } from './ground';
import { game } from './people';

const defs = s.conditions!;
const which = (key: string) => defs.findIndex((d) => d.key === key);
const [MONSOON, HEAT] = [which('monsoon'), which('springHeat')];

function ground(round: number, condition: number, x: number | number[]): Ground {
  const g = new Ground(s, round);
  g.w.conditions = [{ condition, round, weights: (typeof x === 'number' ? defs[condition]!.steps.map((_, i) => fx(i === x ? 1 : 0)) : x.map(fx)), narrowed: true, step: typeof x === 'number' ? x : null } as ConditionState];
  return g;
}
const sow = (g: Ground, paddy: number, maize: number) => {
  for (const [process, n] of [[PROCESS.paddy, paddy], [PROCESS.otherCrop, maize]] as const) expect(g.act(SEAT.plain, { type: 'setRuns', site: SITE.fields, process, byRound: [0, n, 0, 0].map(fx) })).toBeNull();
  // Enough hands for any crop.
  g.w.groups[0]!.week.find((l) => l.site === SITE.fields && l.sex === 'men')!.shifts = fx(14);
};
const grain = (g: Ground) => g.w.actual.stock.flat().reduce((n, q) => n + (q.good === GOOD.grain ? q.amount : 0), 0);
const harvest = (paddy: number, maize: number, step: number) => { const g = ground(5, MONSOON, step); sow(g, paddy, maize); g.round(); return g.w.harvests!.at(-1)!; };

describe('a summer crop', () => {
  it('is eaten here once two loads have gone to other cities', () => {
    for (const [paddy, maize, grown, kept] of [[1, 0, 7, 5], [0, 1, 5, 3], [0.5, 0.5, 6, 4]] as const) {
      const x = harvest(paddy, maize, 1);
      expect(x).toMatchObject({ round: 5, site: SITE.fields, good: GOOD.grain, owed: fx(2), sent: fx(2), kept: fx(kept) });
      expect(x.crops.reduce((n, c) => n + c.grown, 0)).toBe(fx(grown));
    }
  });
  it('goes into store by exactly what the record says', () => {
    const [with_, without] = [ground(5, MONSOON, 2), ground(5, MONSOON, 2)];
    sow(with_, 1, 0); sow(without, 0, 0);
    with_.round(); without.round();
    expect(grain(with_) - grain(without)).toBe(with_.w.harvests![0]!.kept);
  });
  it('gives less when the rains are weak: a fifth less paddy, a tenth less maize, and the pledge is met first', () => {
    expect(harvest(1, 0, 2)).toMatchObject({ crops: [{ ordinary: fx(7), grown: fx(5.6) }], sent: fx(2), kept: fx(3.6) });
    expect(harvest(0, 1, 2)).toMatchObject({ crops: [{ ordinary: fx(5), grown: fx(4.5) }], sent: fx(2), kept: fx(2.5) });
  });
  it('that was not sown leaves the pledge missed, and says so', () => {
    const g = ground(5, MONSOON, 1);
    sow(g, 0, 0);
    const said = g.round().filter((e) => e.type === 'harvested');
    expect(said).toHaveLength(1);
    expect(said[0]).toMatchObject({ harvest: { crops: [], owed: fx(2), sent: 0, kept: 0 } });
    expect(g.w.harvests).toHaveLength(1);
  });
});

it('a hot March takes 13% of the wheat, as in Punjab in 2022, and a mild one nothing', () => {
  const wheat = (step: number) => { const g = ground(4, HEAT, step); g.round(); return g.w.harvests![0]!; };
  expect(wheat(0)).toMatchObject({ crops: [{ ordinary: fx(13.5), grown: fx(13.5) }], owed: 0, kept: fx(13.5) });
  expect(wheat(2)).toMatchObject({ crops: [{ ordinary: fx(13.5), grown: 11745 }], kept: 11745 });
});

describe('what the player is shown before sowing', () => {
  const mix = (paddy: number, maize: number) => [{ process: PROCESS.paddy, runs: fx(paddy) }, { process: PROCESS.otherCrop, runs: fx(maize) }];
  it('names the two crops of the fields', () => expect(cropsAt(s, SITE.fields)).toEqual([PROCESS.paddy, PROCESS.otherCrop]));
  it('is what the round then gives, once the weather is known', () => {
    for (const step of [0, 1, 2]) for (const [paddy, maize] of [[1, 0], [0, 1], [0.5, 0.5]] as const) {
      const g = ground(5, MONSOON, step);
      sow(g, paddy, maize);
      const said = cropOutlook(s, g.w, SITE.fields, mix(paddy, maize));
      const before = g.w.stocks[STOCK.groundwater]!.level;
      g.round();
      expect(said.loads[0]).toMatchObject({ kept: g.w.harvests![0]!.kept, owed: fx(2) });
      expect(said.draws[0]!.amount).toBe(g.w.stocks[STOCK.groundwater]!.level - before);
      expect(said.shifts).toBe(paddy * 16000 + maize * 18000);
    }
  });
  it('counts what is open by its likelihood, and gives the worst beside it', () => {
    const g = ground(5, MONSOON, [0, 0.5, 0.5]);
    const x = cropOutlook(s, g.w, SITE.fields, mix(1, 0));
    expect(x.loads[0]).toMatchObject({ ordinary: fx(7), grown: fx(6.3), kept: fx(4.3), keptAtWorst: fx(3.6) });
    expect(x.draws[0]).toEqual({ stock: STOCK.groundwater, amount: 420, atWorst: 490 });
  });
  it('is about the next summer when this one is over', () => expect(cropOutlook(s, new Ground(s, 6).w, SITE.fields, mix(1, 0)).round).toBe(9));
});

it('a game keeps a record of every harvest, and nothing in it is lost between the field and the store', () => {
  const { sim } = game(3, null);
  const all = sim.state.harvests!;
  expect(all.map((x) => x.round)).toEqual([0, 1, 4, 5, 8, 9, 12, 13].slice(0, all.length));
  expect(all.length).toBeGreaterThan(5);
  for (const x of all) expect(x.crops.reduce((n, c) => n + c.grown, 0)).toBe(x.sent + x.kept);
}, 180000);
