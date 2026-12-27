import { describe, expect, it } from 'vitest';
import type { Command } from '../../src/shared/commands';
import { corridor, SEAT } from '../../src/shared/scenarios/corridor';
import { createSim } from '../../src/sim/clock';
import { decode, encode, hashBytes } from '../../src/sim/codec';
import { steps } from '../fixtures/corridor-worked-example';
import { botGame } from './helpers';
import { upland } from './upland';

describe('the same seed and commands', () => {
  it('give the same hash in two sims, and after a snapshot at any stage of the worked example', () => {
    const a = createSim(corridor, 9);
    const b = createSim(corridor, 9);
    for (const step of steps) {
      // b is thrown away and restored into a fresh sim before every step.
      const c = createSim(corridor, 1);
      c.restore(b.snapshot());
      expect(c.hash()).toBe(a.hash());
      const events = a.step(step.commands);
      expect(c.step(step.commands)).toEqual(events);
      b.step(step.commands);
      expect(b.hash()).toBe(a.hash());
      expect(c.hash()).toBe(a.hash());
      expect(c.snapshot()).toEqual(a.snapshot());
    }
  });

  it('give the same game between bots, across a restore at every turn', () => {
    for (const scenario of [corridor, upland]) {
      const hashes: number[] = [];
      botGame(scenario, 4, (sim) => hashes.push(sim.hash()));
      const other = createSim(scenario, 4);
      const again: number[] = [];
      for (let i = 0; i < hashes.length; i += 1) {
        const fresh = createSim(scenario, 77);
        fresh.restore(other.snapshot());
        const commands: Command[] = i === 0 ? scenario.seats.map((s) => ({ seat: SEAT.plain, round: 0, type: 'setControl', target: s.id, control: 'bot' })) : [];
        fresh.step(commands);
        other.restore(fresh.snapshot());
        again.push(other.hash());
      }
      expect(again).toEqual(hashes);
    }
  });

  it('read the order of keys as nothing', () => {
    const { state } = createSim(corridor, 1);
    const turned = Object.fromEntries(Object.entries(state).reverse()) as unknown as typeof state;
    expect(hashBytes(encode(turned))).toBe(hashBytes(encode(state)));
    expect(decode(encode(state))).toEqual(state);
  });
});
