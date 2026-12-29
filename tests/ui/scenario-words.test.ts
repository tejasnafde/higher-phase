// What a scenario says for display only: units, the first year, and the cost
// of an emergency power, whose figure must be the one the simulation uses.
import { describe, expect, it } from 'vitest';
import { FIXED_ONE } from '../../src/shared/fixed';
import { corridor } from '../../src/shared/scenarios/corridor';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { fig, goods } from '../../src/ui/words';

for (const s of [grainLine, corridor]) describe(`the words of ${s.key}`, () => {
  it('gives every good a short unit', () => {
    for (const g of s.goods) expect(g.short, g.name).toBeTruthy();
  });
  it('tells what each round of the first year holds, for every delegation', () => {
    for (const seat of s.seats) expect(seat.firstYear, seat.name).toHaveLength(s.length.roundsPerYear);
  });
  it('names the harvest that a load of seed gives as the cost of the emergency power', () => {
    const sow = s.processes.find((p) => /^sow/i.test(p.key))!;
    const crop = sow.outputs[0]!;
    const harvest = s.processes.find((p) => p.inputs.some((x) => x.good === crop.good))!;
    const perLoad = (harvest.outputs[0]!.amount * crop.amount) / harvest.inputs[0]!.amount / (sow.inputs[0]!.amount / FIXED_ONE) / FIXED_ONE;
    for (const p of s.powers) expect(p.delayedCost).toContain(`means ${perLoad} loads less`);
    expect(fig(harvest.outputs[0]!.amount)).toBe(String(perLoad));
  });
  it('says the unit once', () => {
    const kit = s.goods.find((g) => g.short === 'kit')!;
    expect(goods({ scenario: s }, FIXED_ONE, kit.id)).toBe('1 machine kit');
  });
});
