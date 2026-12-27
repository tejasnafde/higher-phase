import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../../src/shared/events';
import { add, fx, sub, sum } from '../../src/shared/fixed';
import type { RegionId } from '../../src/shared/ids';
import { corridor, GOOD, PATH, REGION, SITE, TECHNIQUE } from '../../src/shared/scenarios/corridor';
import type { WorldState } from '../../src/shared/state';
import { createSim } from '../../src/sim/clock';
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

/** Runs the example once and keeps what each test asks about. */
function run() {
  const sim = createSim(corridor, 1);
  const events: { round: number; event: SimEvent }[] = [];
  const opening: Record<number, WorldState> = {};
  const inCongress: Record<string, WorldState> = {};
  const see = () => {
    const now = JSON.parse(JSON.stringify(sim.state)) as WorldState;
    opening[now.clock.round] ??= now;
    if (now.congress) inCongress[now.congress.stage] = now;
  };
  see();
  for (const step of steps) {
    expect(sim.state.clock.stage, step.label).toBe(step.stage);
    const { round } = sim.state.clock;
    for (const event of sim.step(step.commands)) events.push({ round, event });
    see();
  }
  return { sim, events, opening, inCongress };
}

describe('the worked example: run by the sim', () => {
  const { sim, events, opening, inCongress } = run();
  const of = <T extends SimEvent['type']>(type: T) => events.filter((e): e is { round: number; event: Extract<SimEvent, { type: T }> } => e.event.type === type);
  const grainIn = (state: WorldState, region: RegionId) => sum(corridor.sites.filter((s) => s.region === region)
    .flatMap((s) => state.actual.stock[s.id]!.filter((q) => q.good === GOOD.grain).map((q) => q.amount)));

  it('refuses none of its commands', () => {
    expect(of('commandRefused')).toEqual([]);
  });

  it('adopts the eight-load order when both councils have signed', () => {
    const { order, ...rest } = expected.grainOrder;
    expect(sim.state.orders[order]).toMatchObject(rest);
    expect(of('orderAdopted').some((e) => e.round === 0 && e.event.order === order)).toBe(true);
  });

  it('opens every round with the grain worked out by hand, in both regions', () => {
    const rounds = expected.openingGrain.plain.map((_, i) => opening[i]!);
    expect(rounds.map((s) => grainIn(s, REGION.plain))).toEqual(expected.openingGrain.plain);
    expect(rounds.map((s) => grainIn(s, REGION.harbour))).toEqual(expected.openingGrain.harbour);
  });

  it('enters three sent and two received in round 1, and the third a round late', () => {
    const rows = sim.state.receipts.filter((r) => r.order === expected.grainOrder.order)
      .map(({ round, ordered, sent, received, receivedLate }) => ({ round, ordered, sent, received, receivedLate }));
    expect(rows).toEqual(expected.receipts);
    const { mismatch } = expected;
    expect(of('receiptMismatch').map((e) => ({ round: e.round, sent: e.event.sent, received: e.event.received, gap: e.event.gap })))
      .toEqual([{ round: mismatch.round, sent: mismatch.sent, received: mismatch.received, gap: mismatch.gap }]);
    expect(opening[mismatch.lateInRound]!.actual.transit).toMatchObject([{ amount: mismatch.gap, arrivesRound: mismatch.lateInRound, waits: mismatch.waits }]);
    expect(of('lateArrival').map((e) => e.round)).toEqual([mismatch.lateInRound]);
  });

  it('leaves nobody without a meal and stays inside the freight budget', () => {
    expect(sum(of('shortage').map((e) => e.event.short))).toBe(expected.mealsMissed);
    for (const { round, level } of expected.freightUsed) expect(opening[round]!.stocks[0]).toMatchObject({ level, insideLimit: true });
  });

  it('brings the longest week from 12 shifts to 11', () => {
    const { weeks } = expected;
    expect(sim.state.verdict.openingLongestWeek).toBe(weeks.openingLongest);
    const now = opening[6]!;
    expect(Math.max(...now.groups.flatMap((g) => [g.weekPerCrew.women, g.weekPerCrew.men]))).toBe(weeks.longest);
    expect(now.groups[weeks.fishCrewsWomen.group]!.weekPerCrew.women).toBe(weeks.fishCrewsWomen.perCrew);
  });

  it('puts the kitchen into use when year two opens, and masters it in one round', () => {
    const { inUseFromRound, rateByRound } = expected.kitchen;
    expect(opening[inUseFromRound - 1]!.sites[SITE.kitchen]!.technique).toBeNull();
    for (const { round, rate } of rateByRound) {
      expect(opening[round]!.sites[SITE.kitchen]).toMatchObject({ technique: TECHNIQUE.commonKitchen, mastery: { rate } });
    }
  });

  it('disputes the kit of year two and adopts the amended draft by three votes of four', () => {
    const { congress } = expected;
    expect(inCongress.dispute!.congress!.dispute).toMatchObject(congress.dispute);
    expect(inCongress.draftVote!.congress!.drafts.find((d) => d.id === congress.amended.draft)!.version).toBe(congress.amended.version);
    const votes = of('voteResult').map((e) => e.event);
    expect(votes[0]).toMatchObject({ ballot: 'draftVote', ...congress.draftVote });
    expect(votes[1]).toMatchObject({ ballot: 'finalVote', ...congress.finalVote });
    const { order, ...rest } = congress.order;
    expect(sim.state.orders[order]).toMatchObject(rest);
  });

  it('ends in round 7 with the pledge open and its slots reserved', () => {
    const { pledge, terms, status, reservedSlots } = expected.congress.pledge;
    expect(sim.state.pledges).toMatchObject([{ id: pledge, terms, status }]);
    for (const path of [PATH.plainLine, PATH.harbourLine]) {
      expect(sim.state.paths[path]!.reserved).toMatchObject([{ pledge, slots: reservedSlots, round: terms.dueRound }]);
    }
    expect(sim.state.clock).toMatchObject(expected.end);
  });
});
