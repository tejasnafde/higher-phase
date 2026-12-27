import { describe, expect, it } from 'vitest';
import { fx } from '../../src/shared/fixed';
import { openingState } from '../../src/shared/opening';
import { corridor, GOOD, ORDER, SEAT, SITE } from '../../src/shared/scenarios/corridor';

describe('the opening state of the corridor', () => {
  const state = openingState(corridor, 7, [SEAT.harbour]);

  it('is plain data, the same every time, and shares nothing with the scenario', () => {
    expect(JSON.parse(JSON.stringify(state))).toEqual(state);
    expect(openingState(corridor, 7, [SEAT.harbour])).toEqual(state);
    const other = openingState(corridor, 7, []);
    other.actual.stock[SITE.barn]![0]!.amount = fx(0);
    expect(other.reported.stock[SITE.barn]).toEqual([{ good: GOOD.grain, amount: fx(20) }]);
    expect(corridor.sites[SITE.barn]!.stock).toEqual([{ good: GOOD.grain, amount: fx(20) }]);
  });

  it('waits at the first revision with one player and three bots', () => {
    expect(state.clock).toMatchObject({ round: 0, phase: 'revision', stage: 0 });
    expect(state.seats.map((s) => s.control)).toEqual(['bot', 'player', 'bot', 'bot']);
  });

  it('opens with an order nobody signed, four unsettled kits and a twelve-shift week', () => {
    expect(state.orders[ORDER.grain]).toMatchObject({ basis: 'compulsory', signedBy: [], status: 'running' });
    expect(state.orders.filter((o) => o.status === 'unsettled').map((o) => o.id))
      .toEqual([ORDER.kitYear1, ORDER.kitYear2, ORDER.kitYear3, ORDER.kitYear4]);
    expect(state.verdict.openingLongestWeek).toBe(fx(12));
    expect(state.nextIds.order).toBe(corridor.orders.length);
  });
});
