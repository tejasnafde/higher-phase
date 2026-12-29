// The running world. One step is one lockstep turn: commands, then bots, then
// the clock. Nothing here reads a wall clock.
import { SPEEDS, TURNS_PER_ROUND } from '../shared/constants';
import type { Command } from '../shared/commands';
import type { SimEvent } from '../shared/events';
import { openingState } from '../shared/opening';
import type { Scenario } from '../shared/scenario';
import type { BotAct, Sim } from '../shared/sim';
import type { Phase, WorldState } from '../shared/state';
import { contextOf, type Ctx } from './base';
import { botActs } from './bots';
import { closeRound, countKits } from './close';
import { decode, encode, hashBytes } from './codec';
import { applyCommand } from './commands';
import { leaveCongressStage, openCongress, sessionAt } from './congress';
import { asItStands, outlook } from './planner';
import { workRound } from './round';
import { runTrains, timetable } from './trains';
import { openConditions, settleConditions } from './conditions';

function enter(c: Ctx, phase: Phase): void {
  const { clock } = c.w;
  clock.stage += 1;
  clock.progress = 0;
  if (clock.phase !== phase) c.ev.push({ type: 'phaseChanged', phase, stage: clock.stage });
  clock.phase = phase;
  timetable(c);
}

/** Opens the Congress if one sits before this round, or else the dispatch. */
function beforeDispatch(c: Ctx): void {
  const session = sessionAt(c.s, c.w.clock.round);
  enter(c, session === null ? 'dispatch' : 'congress');
  if (session !== null) openCongress(c, session);
}

/** The cards for the plan as it stands. */
function refresh(c: Ctx): void {
  const { works } = c.w;
  const seen = c.w.clock.phase === 'ended' ? { cards: [], stalls: [], ready: [] } : outlook(c.w, c.s, asItStands);
  c.w.shortages = seen.cards;
  if (!works) return;
  works.stalls = seen.stalls;
  for (const p of works.projects) p.readyRound = seen.ready.find((x) => x.project === p.id)?.round ?? null;
}

/** Leaves the present stage for the next. */
function moveOn(c: Ctx): void {
  const { s, w } = c;
  if (w.clock.phase === 'dispatch') {
    settleConditions(c, 'close');
    closeRound(c, workRound(c));
    if (!w.end) openConditions(c);
    if (w.end) enter(c, 'ended');
    else {
      refresh(c);
      if (w.clock.round % s.length.roundsPerYear === 0) enter(c, 'revision');
      else beforeDispatch(c);
      return;
    }
  } else if (w.clock.phase === 'revision') beforeDispatch(c);
  else if (w.clock.phase === 'congress') {
    if (leaveCongressStage(c)) enter(c, 'dispatch');
    else w.clock.stage += 1;
  }
  refresh(c);
}

/** See CreateSim in src/shared/sim.ts. Every seat opens in a player's hands; setControl hands it to a bot. */
export function createSim(scenario: Scenario, seed: number): Sim {
  const s = scenario;
  let state: WorldState = openingState(s, seed, s.seats.map((x) => x.id));
  // Bots are asked again only when something has changed since they had nothing to say.
  let settled = false;
  let acted: BotAct[] = [];
  {
    const c = contextOf(s, state, []);
    countKits(c);
    openConditions(c);
    timetable(c);
    refresh(c);
    state = c.w;
  }
  return {
    get state() { return state; },
    get acted() { return acted; },
    step(commands: readonly Command[], bots?: readonly BotAct[]): SimEvent[] {
      const c = contextOf(s, state, []);
      c.w.clock.turn += 1;
      let changed = false;
      const inOrder = commands.map((command, i) => ({ command, i })).sort((a, b) => a.command.seat - b.command.seat || a.i - b.i);
      for (const { command } of inOrder) if (applyCommand(c, command, null) === null) changed = true;
      if (changed) refresh(c);
      acted = [];
      if (bots?.length) settled = false;
      if (changed || !settled) {
        settled = true;
        const play = (acts: readonly BotAct[]) => {
          for (const act of acts) {
            // The state keeps the terms it is given and may change them, so what is told is a copy.
            acted.push(structuredClone(act));
            // What one bot does, the next one sees, and so does the next step.
            if (applyCommand(c, act.command, act.reason ?? true) === null) settled = false;
          }
        };
        const held = (seat: number) => c.w.seats[seat]?.control !== undefined && c.w.seats[seat].control !== 'player';
        // A seat that a player holds is never played for, whoever sends the act.
        if (bots) play(bots.filter((x) => held(x.command.seat)));
        else for (const seat of s.seats) if (held(seat.id)) play(botActs(c.w, s, seat.id));
        if (!settled) refresh(c);
      }
      const { clock } = c.w;
      if (clock.phase !== 'ended') {
        if (clock.phase === 'dispatch') {
          const from = clock.progress;
          clock.progress = Math.min(TURNS_PER_ROUND, from + (SPEEDS[clock.speed] ?? 0));
          timetable(c);
          runTrains(c, from, clock.progress);
        } else if (changed) timetable(c);
        if (c.w.seats.every((x) => x.readyStage === clock.stage) || (clock.phase === 'dispatch' && clock.progress >= TURNS_PER_ROUND)) {
          moveOn(c);
          settled = false;
        }
      }
      state = c.w;
      return c.ev;
    },
    snapshot: () => encode(state),
    restore(bytes: Uint8Array): void {
      state = decode(bytes);
      settled = false;
    },
    hash: () => hashBytes(encode(state)),
  };
}
