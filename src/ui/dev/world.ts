// The real simulation behind the map's dev page and its tests. Conditions are
// played, not painted: every state here was reached by commands.
import type { Act, Command } from '../../shared/commands';
import type { SimEvent } from '../../shared/events';
import type { SeatId } from '../../shared/ids';
import type { Scenario } from '../../shared/scenario';
import type { Sim } from '../../shared/sim';
import type { WorldState } from '../../shared/state';
import { simApi } from '../../sim';

export { simApi };

/** What one council sends. */
export interface Said { seat: SeatId; act: Act }
/** What is sent when a round opens, by round. The last list ends the play. */
export type Play = readonly ((state: WorldState) => readonly Said[])[];

const send = (sim: Sim, all: readonly Said[]): SimEvent[] => sim.step(all.map((x) => ({ seat: x.seat, round: sim.state.clock.round, ...x.act }) as Command));

/** A game as it was when these bytes were taken. */
export function resumed(scenario: Scenario, bytes: Uint8Array): Sim {
  const sim = simApi.createSim(scenario, 1); // The bytes bring their own seed.
  sim.restore(bytes);
  return sim;
}

/** Plays a scenario with nobody but the given commands, up to a moment, and then hands the other councils to bots. The seed decides the weather. */
export function playTo(scenario: Scenario, seat: SeatId, play: Play, until: (state: WorldState) => boolean = () => true, seed = 1): Sim {
  const sim = simApi.createSim(scenario, seed);
  const refused = (events: readonly SimEvent[]): void => { for (const e of events) if (e.type === 'commandRefused') throw new Error(`Refused in round ${sim.state.clock.round}: ${JSON.stringify(e)}`); };
  play.forEach((say, round) => {
    refused(send(sim, say(sim.state)));
    while (round < play.length - 1 && sim.state.clock.round === round) refused(send(sim, scenario.seats.map((s) => ({ seat: s.id, act: { type: 'ready', stage: sim.state.clock.stage } }))));
  });
  // A moment inside a round is reached by letting the clock run, and never past the round.
  const { round } = sim.state.clock;
  while (!until(sim.state)) {
    if (sim.state.clock.round !== round) throw new Error('The moment never came');
    send(sim, sim.state.clock.phase === 'dispatch' ? [] : scenario.seats.map((s) => ({ seat: s.id, act: { type: 'ready', stage: sim.state.clock.stage } })));
  }
  send(sim, scenario.seats.filter((s) => s.id !== seat).map((s) => ({ seat, act: { type: 'setControl', target: s.id, control: 'bot' } })));
  return sim;
}
