import { describe, expect, it } from 'vitest';
import type { Command } from '../../src/shared/commands';
import { corridor, SEAT, TECHNIQUE } from '../../src/shared/scenarios/corridor';
import { botCommands, previewVote } from '../../src/sim/bots';
import { createSim } from '../../src/sim/clock';
import { checkWorld } from './invariants';
import { botGame, ready } from './helpers';

describe('the bots', () => {
  it('finish the corridor alone, with every command worked and every vote explained', () => {
    let reasons = 0;
    const { sim, events } = botGame(corridor, 1, (s) => {
      checkWorld(s.state);
      for (const b of s.state.congress?.ballots ?? []) {
        expect(b.reason).not.toBeNull();
        reasons += 1;
      }
    });
    expect(sim.state.end).toMatchObject({ outcome: 'won', round: 15 });
    expect(events.filter((e) => e.type === 'commandRefused')).toEqual([]);
    expect(events.filter((e) => e.type === 'shortage')).toEqual([]);
    expect(reasons).toBeGreaterThan(0);
    // Both kits came into use, one of them by a promise made in the Congress.
    expect(sim.state.sites.map((x) => x.technique)).toEqual(expect.arrayContaining([TECHNIQUE.commonKitchen]));
    expect(events.some((e) => e.type === 'pledgeSettled' && e.as === 'kept')).toBe(true);
  });

  it('work beside players, whose commands they do not wait for', () => {
    const sim = createSim(corridor, 1);
    sim.step(corridor.seats.slice(1).map((x): Command => ({ seat: SEAT.plain, round: 0, type: 'setControl', target: x.id, control: 'bot' })));
    for (let i = 0; i < 400 && sim.state.clock.phase !== 'ended'; i += 1) {
      const me = ready(sim).slice(0, 1);
      const events = sim.step(me);
      expect(events.filter((e) => e.type === 'commandRefused')).toEqual([]);
    }
    expect(sim.state.end).not.toBeNull();
  });

  it('only hold a seat for an absent player: they vote to carry on and start nothing', () => {
    const sim = createSim(corridor, 1);
    const events = sim.step(corridor.seats.map((x): Command => ({ seat: SEAT.plain, round: 0, type: 'setControl', target: x.id, control: 'botHolding' })));
    for (let i = 0; i < 400 && sim.state.clock.phase !== 'ended'; i += 1) events.push(...sim.step([]));
    expect(sim.state.end).not.toBeNull();
    expect(events.some((e) => e.type === 'draftTabled' || e.type === 'orderChanged' || e.type === 'pledgeMade')).toBe(false);
  });

  it('answer the same question the same way, and touch nothing', () => {
    const { state } = createSim(corridor, 1);
    const before = JSON.stringify(state);
    for (const seat of corridor.seats) expect(botCommands(state, corridor, seat.id)).toEqual(botCommands(state, corridor, seat.id));
    previewVote(state, corridor, SEAT.plain, 'finalVote');
    expect(JSON.stringify(state)).toBe(before);
  });
});
