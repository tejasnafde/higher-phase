import { describe, expect, it } from 'vitest';
import { fx } from '../../src/shared/fixed';
import { createSim } from '../../src/sim/clock';
import { previewPlan, valueKits } from '../../src/sim/planner';
import { checkWorld } from './invariants';
import { botGame, desk, play } from './helpers';
import { UP, upland } from './upland';

describe('a scenario with other goods, a well and six seats', () => {
  it('works goods made and used within the round, and draws the well down', () => {
    const { sim, events } = play(upland, 1, () => []);
    const worked = new Set(events.flatMap((e) => (e.type === 'worked' ? [e.process as number] : [])));
    // Power, then water, then sowing, all in one round.
    for (const p of [0, 1, 2, 4, 5, 6, 7]) expect(worked.has(p), `process ${p}`).toBe(true);
    expect(sim.state.stocks[UP.well]!.level).toBeLessThan(fx(100));
    checkWorld(sim.state);
  });

  it('is played to its end by six bots, who are never refused', () => {
    const { sim, events } = botGame(upland, 2, (s) => checkWorld(s.state));
    expect(sim.state.end).not.toBeNull();
    expect(events.filter((e) => e.type === 'commandRefused')).toEqual([]);
    expect(events.some((e) => e.type === 'voteResult')).toBe(true);
  });

  it('keeps to a limit on the well, and says so on the card', () => {
    const { state } = createSim(upland, 1);
    const cards = previewPlan(state, upland, desk(upland.seats[0]!.id, {
      type: 'setLimit', remove: false, limit: { kind: 'ecology', region: upland.regions[0]!.id, stock: UP.well, perYear: fx(1) },
    }));
    const card = cards.find((c) => c.region === upland.regions[0]!.id);
    expect(card).toBeDefined();
    expect(card!.chain.some((l) => l.kind === 'process' || l.kind === 'ecology')).toBe(true);
  });

  it('values a kit at both farms', () => {
    const { state } = createSim(upland, 1);
    expect(valueKits(state, upland).map((v) => v.technique)).toEqual([UP.drip, UP.drip]);
  });
});
