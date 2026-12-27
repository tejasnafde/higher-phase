import { describe, expect, it } from 'vitest';
import { fx } from '../../src/shared/fixed';
import { corridor, GOOD, GROUP, ORDER, PROCESS, REGION, SEAT, SITE, TECHNIQUE } from '../../src/shared/scenarios/corridor';
import { createSim } from '../../src/sim/clock';
import { compareDraft, previewPlan, valueKits } from '../../src/sim/planner';
import { desk, grain, nothing } from './helpers';

const state = createSim(corridor, 1).state;
const eight = desk(SEAT.plain, { type: 'setOrder', order: ORDER.grain, terms: grain(3, 3, 2, 0) });

describe('the planner on the corridor', () => {
  it('shows what ten loads do: the Plain misses six in rounds 3 and 7, the Harbour two in round 4', () => {
    const cards = previewPlan(state, corridor, nothing);
    expect(cards).toMatchObject([
      { round: 3, region: REGION.plain, good: GOOD.meals, short: fx(6), shortInAll: fx(12) },
      { round: 4, region: REGION.harbour, good: GOOD.meals, short: fx(2), shortInAll: fx(2) },
    ]);
    // The Harbour's shortage leads back to the Plain's barn.
    expect(cards[1]!.chain.map((l) => l.kind)).toEqual(['need', 'good', 'process', 'good', 'good']);
    expect(cards[1]!.chain.at(-1)).toEqual({ kind: 'good', region: REGION.plain, good: GOOD.grain, short: fx(0.5) });
  });

  it('shows the two missing loads of an eight-load year, once, as eight shares of meals', () => {
    const cards = previewPlan(state, corridor, eight);
    expect(cards).toHaveLength(1);
    const card = cards[0]!;
    expect(card).toMatchObject({ round: 4, region: REGION.harbour, good: GOOD.meals, short: fx(8), shortInAll: fx(8) });
    expect(card.chain).toEqual([
      { kind: 'need', group: GROUP.dockers, good: GOOD.meals, short: fx(3.2) },
      { kind: 'good', region: REGION.harbour, good: GOOD.meals, short: fx(8) },
      { kind: 'process', site: SITE.harbourHomes, process: PROCESS.cookAtHome, short: fx(8) },
      { kind: 'good', region: REGION.harbour, good: GOOD.grain, short: fx(2) },
      { kind: 'reserve', site: SITE.store, good: GOOD.grain, held: fx(2) },
    ]);
    expect(card.oneMore).toEqual({ worth: fx(4), good: GOOD.meals });
    expect(card.goesWithout.map((g) => g.short)).toEqual([fx(3.2), fx(3.2), fx(1.6)]);
  });

  it('offers the store, the seed with its cost, and either kit', () => {
    const { remedies } = previewPlan(state, corridor, eight)[0]!;
    expect(remedies).toContainEqual({ kind: 'drawReserve', site: SITE.store, good: GOOD.grain, amount: fx(2), costsLater: [] });
    expect(remedies).toContainEqual({ kind: 'drawReserve', site: SITE.barn, good: GOOD.grain, amount: fx(2), costsLater: [{ good: GOOD.grain, amount: fx(10) }] });
    expect(remedies).toContainEqual({ kind: 'fitKit', site: SITE.barn, technique: TECHNIQUE.repairedShed, readyRound: 4 });
    expect(remedies).toContainEqual({ kind: 'fitKit', site: SITE.kitchen, technique: TECHNIQUE.commonKitchen, readyRound: 4 });
    expect(remedies.filter((r) => r.kind === 'fitKit')).toHaveLength(2);
  });

  it('closes when the store is opened as well', () => {
    const harbour = desk(SEAT.harbour, { type: 'setReserve', site: SITE.store, good: GOOD.grain, amount: fx(0), purpose: 'emergency' });
    const sim = createSim(corridor, 1);
    sim.step(eight.commands);
    expect(previewPlan(sim.state, corridor, harbour)).toEqual([]);
  });

  it('changes nothing, and gives the same answer twice', () => {
    const before = JSON.stringify(state);
    expect(previewPlan(state, corridor, eight)).toEqual(previewPlan(state, corridor, eight));
    valueKits(state, corridor);
    compareDraft(state, corridor, null);
    expect(JSON.stringify(state)).toBe(before);
  });

  it('shows the same cards on the desk as after the plan is adopted', () => {
    const sim = createSim(corridor, 1);
    sim.step(eight.commands);
    expect(sim.state.shortages).toEqual(previewPlan(state, corridor, eight));
  });

  it('values a kit at every site that has room', () => {
    const values = valueKits(state, corridor);
    expect(values.map((v) => v.site)).toEqual([SITE.barn, SITE.kitchen, SITE.school, SITE.kitShop]);
    const at = (site: number) => values.find((v) => v.site === site)!;
    expect(at(SITE.barn).needsMet).toBeGreaterThan(0);
    expect(at(SITE.kitchen)).toMatchObject({ shifts: fx(4) });
    expect(at(SITE.kitShop)).toMatchObject({ shifts: fx(1), needsMet: fx(0) });
  });
});
