// The ui asks the simulation without waiting: until an answer has come it shows
// what still holds or says that it is being worked out, and then the answer.
import { expect, it } from 'vitest';
import type { Asker, Question } from '../../src/shared/ask';
import type { SeatId } from '../../src/shared/ids';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { createSim } from '../../src/sim/clock';
import { compareDraft, previewPlan, previewWorks, valueKits } from '../../src/sim/planner';
import { previewVote } from '../../src/sim/bots';
import { cardsFor, compare, forecast, kitValues } from '../../src/ui/look';
import type { Game } from '../../src/ui/model';
import { Player } from './player';

it('shows the cards of the plan as it stands, then those of the desk; an answer about a world that has changed is not kept', () => {
  const { state } = createSim(grainLine, 1);
  const asked: { slot: string; question: Question; done: (a: never) => void }[] = [];
  const asker: Asker = { ask: (slot, question, done) => { asked.push({ slot, question, done: done as (a: never) => void }); } };
  const sim = { previewPlan, previewWorks, compareDraft, valueKits, previewVote, botCommands: () => [] };
  const p = new Player(grainLine, state, 0 as SeatId, 'map', { sim, asker });
  const env = (epoch: string): Game => ({ ...p.env, epoch }) as Game;
  const run = state.planned.runs[0]!;
  const desk = (n: number) => ({ seat: 0 as SeatId, name: 'A', commands: [{ seat: 0 as SeatId, round: 0, type: 'setRuns' as const, site: run.site, process: run.process, byRound: run.byRound.map(() => n as never) }] });
  const [first, second] = [desk(0), desk(1000)];

  expect(cardsFor(env('1'), first)).toBe(state.shortages);
  expect(cardsFor(env('1'), first)).toBe(state.shortages);
  // Asked once, however often the page is built meanwhile.
  expect(asked).toHaveLength(1);
  const cards = previewPlan(state, grainLine, first);
  asked[0]!.done(cards as never);
  expect(cardsFor(env('1'), first)).toBe(cards);
  // The last answer stays until the next one is there.
  expect(cardsFor(env('1'), second)).toBe(cards);
  expect(asked[1]).toMatchObject({ slot: 'cards:A', question: { kind: 'plan', draft: second } });
  // The world changes before it comes.
  expect(cardsFor(env('2'), second)).toBe(state.shortages);
  asked[1]!.done(cards as never);
  expect(cardsFor(env('2'), second)).toBe(state.shortages);
  expect(asked).toHaveLength(3);

  expect([compare(env('2'), null), kitValues(env('2')), forecast(env('2'), { ...p.model, desks: [second, second] })]).toEqual([null, null, null]);
  expect(asked.slice(3).map((x) => x.question.kind)).toEqual(['compare', 'kits', 'works']);
});

it('builds every page while nothing is answered', () => {
  const { state } = createSim(grainLine, 1);
  const asker: Asker = { ask() {} };
  const sim = { previewPlan, previewWorks, compareDraft, valueKits, previewVote, botCommands: () => [] };
  for (const screen of ['map', 'plan', 'timetable', 'weeks', 'kits', 'minutes'] as const) {
    expect(new Player(grainLine, state, 0 as SeatId, screen, { sim, asker }).text.length).toBeGreaterThan(100);
  }
  // At the drafts, where the rows for carrying on and the votes of the bots are asked for.
  const w = createSim(grainLine, 1);
  w.step(grainLine.seats.slice(1).map((x) => ({ seat: 0 as SeatId, round: 0, type: 'setControl' as const, target: x.id, control: 'bot' as const })));
  for (let i = 0; i < 4000 && w.state.congress?.stage !== 'drafts'; i += 1) w.step([{ seat: 0 as SeatId, round: w.state.clock.round, type: 'ready', stage: w.state.clock.stage }]);
  expect(w.state.congress?.stage).toBe('drafts');
  expect(new Player(grainLine, w.state, 0 as SeatId, 'congress', { sim, asker }).text).toContain('Still being worked out');
});
