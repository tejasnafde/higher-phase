import { describe, expect, it } from 'vitest';
import type { Act, Command } from '../../src/shared/commands';
import type { SimEvent } from '../../src/shared/events';
import { fx } from '../../src/shared/fixed';
import { id, type DraftId, type SeatId } from '../../src/shared/ids';
import type { Sim } from '../../src/shared/sim';
import { corridor, GOOD, ORDER, SEAT, SITE } from '../../src/shared/scenarios/corridor';
import { createSim } from '../../src/sim/clock';
import { steps } from '../fixtures/corridor-worked-example';
import { ready } from './helpers';

const SHED = id<DraftId>(0);
const JIG = id<DraftId>(1);

/** The worked example up to and including the first `n` steps of its Congress. */
function congress(upTo: (label: string) => boolean): Sim {
  const sim = createSim(corridor, 1);
  for (const step of steps) {
    if (upTo(step.label)) break;
    sim.step(step.commands);
  }
  return sim;
}
const tabled = () => congress((label) => label.includes('both drafts are read'));
const send = (sim: Sim, seat: SeatId, act: Act): SimEvent[] => sim.step([{ seat, round: sim.state.clock.round, ...act } as Command]);
const refusal = (events: SimEvent[]) => events.find((e) => e.type === 'commandRefused')?.reason ?? null;
const vote = (sim: Sim, ballot: 'draftVote' | 'finalVote', choices: (DraftId | null)[]): SimEvent[] =>
  sim.step(choices.map((choice, seat) => ({ seat: id<SeatId>(seat), round: sim.state.clock.round, type: 'vote' as const, ballot, choice })));

describe('the Congress', () => {
  it('disqualifies a draft that lacks a burden signature, and says whose', () => {
    const sim = tabled();
    sim.step(ready(sim));
    const events = sim.step(ready(sim));
    expect(events).toContainEqual({ type: 'draftDisqualified', draft: SHED, unsigned: [SEAT.works] });
    // One draft is left, so there is nothing to choose between.
    expect(sim.state.congress).toMatchObject({ stage: 'finalVote', surviving: JIG });
  });

  it('sends the affected council\'s draft on when the first ballot is tied', () => {
    const sim = tabled();
    send(sim, SEAT.works, { type: 'signBurden', draft: SHED, version: 1 });
    sim.step(ready(sim));
    sim.step(ready(sim));
    expect(sim.state.congress!.stage).toBe('draftVote');
    const affected = sim.state.congress!.drafts.find((d) => d.role === 'repair')!;
    const events = vote(sim, 'draftVote', [SHED, SHED, JIG, JIG]);
    expect(events.find((e) => e.type === 'voteResult')).toMatchObject({ winner: affected.id, majority: 3 });
  });

  it('carries on and suspends new starts when the last draft has no majority', () => {
    const sim = tabled();
    sim.step(ready(sim));
    sim.step(ready(sim));
    const events = vote(sim, 'finalVote', [null, null, JIG, JIG]);
    expect(events.some((e) => e.type === 'carriedOn')).toBe(true);
    expect(sim.state.congress).toBeNull();
    expect(sim.state.commonRules.startsSuspended).toBe(true);
    expect(sim.state.orders.find((o) => o.id === ORDER.kitYear2)!.status).toBe('suspended');
    // Standing deliveries still run.
    const grain = sim.step(ready(sim)).filter((e) => e.type === 'worked');
    expect(grain.length).toBeGreaterThan(0);
  });

  it('holds each seat to its number of drafts, amendments and votes', () => {
    const sim = tabled();
    const again = sim.state.congress!.drafts[0]!.terms;
    expect(refusal(send(sim, SEAT.harbour, { type: 'tableDraft', role: 'alternative', draft: { ...again, title: 'The same again' } }))).toBe('notPossible');
    expect(refusal(send(sim, SEAT.harbour, { type: 'tableDraft', role: 'repair', draft: again }))).toBe('notYourSeat');
    expect(refusal(send(sim, SEAT.plain, { type: 'tableDraft', role: 'alternative', draft: again }))).toBe('limitReached');
    sim.step(ready(sim));
    const amendment = { change: null, pledges: [], burdens: [{ seat: SEAT.plain, group: null, shifts: fx(0), goods: [{ good: GOOD.grain, amount: fx(1) }] }] };
    expect(refusal(send(sim, SEAT.harbour, { type: 'amend', draft: SHED, version: 1, amendment }))).toBeNull();
    expect(refusal(send(sim, SEAT.harbour, { type: 'amend', draft: SHED, version: 1, amendment }))).toBe('limitReached');
    expect(refusal(send(sim, SEAT.works, { type: 'answerAmendment', amendment: sim.state.congress!.amendments[0]!.id, accept: true }))).toBe('notYourSeat');
    expect(refusal(send(sim, SEAT.harbour, { type: 'vote', ballot: 'finalVote', choice: JIG }))).toBe('wrongPhase');
  });

  it('asks for new signatures when an amendment changes the version', () => {
    const sim = tabled();
    send(sim, SEAT.works, { type: 'signBurden', draft: SHED, version: 1 });
    sim.step(ready(sim));
    send(sim, SEAT.harbour, { type: 'amend', draft: SHED, version: 1, amendment: { change: null, pledges: [], burdens: [{ seat: SEAT.plain, group: null, shifts: fx(0), goods: [{ good: GOOD.grain, amount: fx(1) }] }] } });
    send(sim, SEAT.plain, { type: 'answerAmendment', amendment: sim.state.congress!.amendments[0]!.id, accept: true });
    expect(sim.state.congress!.drafts[0]).toMatchObject({ version: 2, signedBy: [] });
    expect(refusal(send(sim, SEAT.works, { type: 'signBurden', draft: SHED, version: 1 }))).toBe('oldVersion');
  });

  it('refuses a line change and a plan change at the wrong time', () => {
    const sim = createSim(corridor, 1);
    sim.step(ready(sim));
    expect(refusal(send(sim, SEAT.plain, { type: 'changeLine', line: corridor.lines[1]!.id, reason: 'x' }))).toBe('needsCongress');
    const sitting = tabled();
    expect(refusal(send(sitting, SEAT.harbour, { type: 'setReserve', site: SITE.store, good: GOOD.grain, amount: fx(0), purpose: 'emergency' }))).toBe('wrongPhase');
  });
});
