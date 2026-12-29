// The summer crops feed people and the weather takes a part of them. The player
// can read all of it before sowing and after the harvest.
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
  it('goes into store by exactly what the record says', () => {
    for (const [paddy, maize, grown] of [[1, 0, 7], [0, 1, 5], [0.5, 0.5, 6]] as const) {
      const [with_, without] = [ground(5, MONSOON, 1), ground(5, MONSOON, 1)];
      sow(with_, paddy, maize); sow(without, 0, 0);
      with_.round(); without.round();
      const x = with_.w.harvests!.at(-1)!;
      expect(x).toMatchObject({ round: 5, site: SITE.fields, good: GOOD.grain });
      expect(x.crops.reduce((n, c) => n + c.grown, 0)).toBe(fx(grown));
      expect(grain(with_) - grain(without)).toBe(fx(grown));
      expect(without.w.harvests).toBeUndefined();
    }
  });
  it('gives less when the rains are weak: a fifth less paddy, a tenth less maize', () => {
    expect(harvest(1, 0, 2)).toMatchObject({ crops: [{ ordinary: fx(7), grown: fx(5.6) }] });
    expect(harvest(0, 1, 2)).toMatchObject({ crops: [{ ordinary: fx(5), grown: fx(4.5) }] });
  });
});

it('a hot March takes 13% of the wheat, as in Punjab in 2022, and a mild one nothing', () => {
  const wheat = (step: number) => { const g = ground(4, HEAT, step); g.round(); return g.w.harvests![0]!; };
  expect(wheat(0)).toMatchObject({ crops: [{ ordinary: fx(13.5), grown: fx(13.5) }] });
  expect(wheat(2)).toMatchObject({ crops: [{ ordinary: fx(13.5), grown: 11745 }] });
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
      expect(said.loads[0]).toMatchObject({ grown: g.w.harvests![0]!.crops.reduce((n, c) => n + c.grown, 0) });
      expect(said.draws[0]!.amount).toBe(g.w.stocks[STOCK.groundwater]!.level - before);
      expect(said.shifts).toBe(paddy * 16000 + maize * 18000);
    }
  });
  it('counts what is open by its likelihood, and gives the worst beside it', () => {
    const g = ground(5, MONSOON, [0, 0.5, 0.5]);
    const x = cropOutlook(s, g.w, SITE.fields, mix(1, 0));
    expect(x.loads[0]).toMatchObject({ ordinary: fx(7), grown: fx(6.3), grownAtWorst: fx(5.6) });
    expect(x.draws[0]).toEqual({ stock: STOCK.groundwater, amount: 420, atWorst: 490 });
  });
  it('is about the next summer when this one is over', () => expect(cropOutlook(s, new Ground(s, 6).w, SITE.fields, mix(1, 0)).round).toBe(9));
});

it('a game keeps a record of every harvest', () => {
  const all = game(3, null).sim.state.harvests!;
  expect(all.map((x) => x.round)).toEqual([0, 1, 4, 5, 8, 9, 12, 13].slice(0, all.length));
  expect(all.length).toBeGreaterThan(5);
}, 180000);
