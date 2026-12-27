import { describe, expect, it } from 'vitest';
import { add, fx, sub, sum } from '../../src/shared/fixed';
import { expected, steps } from '../fixtures/corridor-worked-example';

describe('the worked example: its own arithmetic', () => {
  it('gives commands in stage order, for rounds that do not run backwards', () => {
    const stages = steps.map((s) => s.stage);
    expect(stages).toEqual([...stages].sort((a, b) => a - b));
    expect(new Set(stages).size).toBe(expected.end.stage);
    const rounds = steps.flatMap((s) => s.commands.map((c) => c.round));
    expect(rounds).toEqual([...rounds].sort((a, b) => a - b));
    for (const step of steps) {
      const seats = step.commands.map((c) => c.seat);
      expect(seats, step.label).toEqual([...seats].sort((a, b) => a - b));
    }
    expect(JSON.parse(JSON.stringify(steps))).toEqual(steps);
  });

  it('balances the double entry against the Harbour\'s stores', () => {
    const { harbour } = expected.openingGrain;
    const arrived = sum(expected.receipts.flatMap((r) => [r.received, r.receivedLate]));
    // Three rounds of cooking at home and the fitting round, then the kitchen's first round and two more.
    const cooked = sum([fx(2.5), fx(2.5), fx(2.5), fx(2.5), fx(2.25), fx(2), fx(2)]);
    expect(sub(add(harbour[0]!, arrived), cooked)).toBe(harbour[7]);
    const [miss] = expected.receipts.filter((r) => r.sent !== r.received);
    expect(sub(miss!.sent, miss!.received)).toBe(expected.mismatch.gap);
  });
});

// Job 1 (docs/BUILD_PLAN.md) replaces each todo with a test that runs `steps`
// through createSim(corridor, 1) and checks `expected`, unchanged.
describe('the worked example: run by the sim', () => {
  it.todo('adopts the eight-load order when both councils have signed');
  it.todo('opens every round with the grain worked out by hand, in both regions');
  it.todo('enters three sent and two received in round 1, and the third a round late');
  it.todo('leaves nobody without a meal and stays inside the freight budget');
  it.todo('brings the longest week from 12 shifts to 11');
  it.todo('disputes the kit of year two and adopts the amended draft by three votes of four');
  it.todo('ends in round 7 with the pledge open and its slots reserved');
});
