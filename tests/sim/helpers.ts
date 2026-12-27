import type { Act, Command, PlanDraft, PlanningAct } from '../../src/shared/commands';
import type { SimEvent } from '../../src/shared/events';
import { fx } from '../../src/shared/fixed';
import type { SeatId } from '../../src/shared/ids';
import type { Scenario } from '../../src/shared/scenario';
import type { Sim } from '../../src/shared/sim';
import { corridor, GOOD, REGION, SEAT, SERVICE } from '../../src/shared/scenarios/corridor';
import type { DeliveryTerms } from '../../src/shared/terms';
import { createSim } from '../../src/sim/clock';

/** Grain for the Harbour in each round of the year. */
export const grain = (...byRound: number[]): DeliveryTerms => ({
  kind: 'delivery', good: GOOD.grain, from: REGION.plain, to: REGION.harbour, service: SERVICE.grainTrain, byRound: byRound.map(fx),
});

/** A plan on one desk. */
export const desk = (seat: SeatId, ...acts: PlanningAct[]): PlanDraft => ({ seat, name: 'test', commands: acts.map((a) => ({ seat, round: 0, ...a })) });
export const nothing = desk(SEAT.plain);

/** Everyone is ready to leave the present stage. */
export function ready(sim: Sim): Command[] {
  const { round, stage } = sim.state.clock;
  return sim.state.seats.map((s) => ({ seat: s.id, round, type: 'ready' as const, stage }));
}

/** Plays a scenario by hand: `at` gives the acts of a stage before everyone says ready. */
export function play(scenario: Scenario, seed: number, acts: (sim: Sim) => { seat: SeatId; act: Act }[]): { sim: Sim; events: SimEvent[] } {
  const sim = createSim(scenario, seed);
  const events: SimEvent[] = [];
  for (let i = 0; i < 400 && sim.state.clock.phase !== 'ended'; i += 1) {
    const { round } = sim.state.clock;
    const commands = acts(sim).map(({ seat, act }) => ({ seat, round, ...act }));
    if (commands.length > 0) events.push(...sim.step(commands));
    events.push(...sim.step(ready(sim)));
  }
  return { sim, events };
}

/** A game between bots alone. */
export function botGame(scenario: Scenario, seed: number, each: (sim: Sim, events: SimEvent[]) => void = () => {}): { sim: Sim; events: SimEvent[] } {
  const sim = createSim(scenario, seed);
  const first = scenario.seats[0]!.id;
  const events = sim.step(scenario.seats.map((s) => ({ seat: first, round: 0, type: 'setControl' as const, target: s.id, control: 'bot' as const })));
  each(sim, events);
  for (let i = 0; i < 2000 && sim.state.clock.phase !== 'ended'; i += 1) {
    const now = sim.step([]);
    events.push(...now);
    each(sim, now);
  }
  return { sim, events };
}
export { corridor };
