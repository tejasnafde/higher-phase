// A stand-in for src/sim until it exists, for tests and dev/net.html. It keeps
// the contract of src/shared/sim.ts and plays no game: it moves the clock,
// hands seats over, and stirs every command into the generator, so that a
// command lost, doubled or out of order shows in the hash. Its bots put a
// mark into what they do. Where every peer has a mark of its own, two that both
// asked their bots would drift apart at once.
import { SPEEDS, TURNS_PER_ROUND } from '../../shared/constants';
import type { SimEvent } from '../../shared/events';
import { openingState } from '../../shared/opening';
import type { BotAct, CreateSim } from '../../shared/sim';
import type { WorldState } from '../../shared/state';

function fnv(text: string, from = 0x811c9dc5): number {
  let h = from;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 0x01000193);
  return h >>> 0;
}

export const markedSim = (mark: string): CreateSim => (scenario, seed) => {
  let acted: BotAct[] = [];
  let state: WorldState = openingState(scenario, seed, []);
  return {
    get state() {
      return state;
    },
    get acted() {
      return acted;
    },
    step(commands, bots) {
      const events: SimEvent[] = [];
      const { clock } = state;
      for (const c of commands) {
        state.rng = fnv(JSON.stringify(c), state.rng);
        const seat = state.seats[c.seat];
        if (!seat) continue;
        // A command for a seat that a bot holds has come too early or too late: leave a mark that the hash will show.
        if (c.type !== 'setControl' && c.type !== 'closeStage' && seat.control !== 'player') state.rng ^= 0x5bd1e995;
        if (c.type === 'setControl' && state.seats[c.target]) state.seats[c.target]!.control = c.control;
        else if (c.type === 'setSpeed' && SPEEDS[c.speed] !== undefined) clock.speed = c.speed;
        else if (c.type === 'ready') seat.readyStage = c.stage;
        // Keeps what it was given and changes it later, as a real sim may.
        else if (c.type === 'setRuns') {
          const run = state.planned.runs.find((r) => r.site === c.site && r.process === c.process);
          if (run) run.byRound = c.byRound;
        }
      }
      // A bot says something in every fifth turn.
      acted = [...(bots ?? state.seats.filter((s) => s.control !== 'player' && (clock.turn + s.id) % 5 === 0)
        .map((s): BotAct => ({ command: { seat: s.id, round: clock.round, type: 'changeLine', line: 0 as never, reason: `${mark}, turn ${clock.turn}` } })))];
      for (const a of acted) state.rng = fnv(JSON.stringify(a), state.rng);
      for (const r of state.planned.runs) if (r.byRound[0] !== undefined) r.byRound[0] = ((r.byRound[0] + 1) % 9000) as typeof r.byRound[0];
      state.rng >>>= 0;
      clock.turn++;
      clock.progress += SPEEDS[clock.speed] ?? 0;
      if (clock.progress >= TURNS_PER_ROUND) {
        clock.progress = 0;
        clock.round++;
        clock.stage++;
      }
      return events;
    },
    snapshot: () => new TextEncoder().encode(JSON.stringify(state)),
    restore(bytes) {
      state = JSON.parse(new TextDecoder().decode(bytes)) as WorldState;
    },
    hash: () => fnv(JSON.stringify(state)),
  };
};
export const createFakeSim: CreateSim = markedSim('bot');
