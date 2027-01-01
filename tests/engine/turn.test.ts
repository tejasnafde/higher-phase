import { describe, expect, it } from 'vitest';
import type { Act } from '../../src/engine/acts';
import { at, col } from '../../src/engine/block';
import { type Campaign, createCampaign, type Think } from '../../src/engine/index';
import type { WorldData } from '../../src/engine/world';

const data: WorldData = { key: 'turns', stretches: [], regions: [{ name: 'Town', people: 1 }], seats: [{ name: 'Ana', regions: ['Town'] }, { name: 'Bot', regions: [], control: 'bot' }] };
const act = (n: number, ...parts: Act['parts']): Act => ({ seat: 0, n, parts });
const until = (sim: Campaign, next: 'open' | 'play' | 'close') => { while (sim.state.next !== next) sim.step([]); };

describe('T10: a mandate is accepted while the closing is worked', () => {
  const mandate = act(1, { type: 'mandate', which: 3, at: 'Town', rounds: 4, task: 1 });
  it('a closing turn with an act in it is refused by every peer, and nothing has changed', () => {
    const sim = createCampaign(data, 1);
    until(sim, 'close');
    const before = sim.hash();
    expect(() => sim.step([mandate])).toThrow(/closing/);
    expect(sim.hash()).toBe(before);
    expect(sim.state.next).toBe('close');
  });
  it('is worked after the opening on all peers, and the hash of that turn holds it', () => {
    const peers = [1, 2, 3].map(() => createCampaign(data, 1));
    // The third never hears of it.
    const hashes = peers.map((sim, i) => { until(sim, 'close'); sim.step([]); sim.step(i < 2 ? [mandate] : []); return sim.hash(); });
    expect(hashes[0]).toBe(hashes[1]);
    expect(hashes[0]).not.toBe(hashes[2]);
  });
});

describe('T12: turns and the points at which bots act', () => {
  /** Plays one round and says where each turn of play ended, and when the bot was asked. */
  const play = (first: Act[]) => {
    const asked: number[] = [], ends: number[] = [], acted: number[] = [];
    const think: Think = (picture) => { asked.push(at(picture, col('head', 'tick'), 0)); return [{ seat: 1, n: asked.length, parts: [{ type: 'speed', speed: 1 }] }]; };
    const sim = createCampaign(data, 1, think);
    sim.step(first);
    for (let held = first; sim.state.next === 'play';) { held = sim.state.tick === 9 && first.length === 0 ? [act(9, { type: 'ready', on: true })] : []; sim.step(held); ends.push(sim.state.tick); if (sim.acted.length > 0) acted.push(sim.state.tick); }
    return { asked, ends, acted };
  };
  const passesOne = (ends: number[]) => ends.every((t, i) => [150, 300, 450, 600].filter((p) => p > (ends[i - 1] ?? 0) && p <= t).length <= 1);
  it('at speed 4 no turn passes two points, and a turn stops at each', () => {
    const { ends, acted } = play([act(1, { type: 'speed', speed: 4 })]);
    expect(passesOne(ends)).toBe(true);
    expect([150, 300, 450, 600].every((p) => ends.includes(p))).toBe(true);
    expect(acted).toEqual([150, 300, 450, 600]);
  });
  it('ready at tick 10 runs to the next point and goes on in the next turn. The bots act four times', () => {
    const { ends, acted, asked } = play([]);
    expect(ends.slice(-5)).toEqual([10, 150, 300, 450, 600]);
    expect(acted).toEqual([150, 300, 450, 600]);
    // Each time from the picture of the point before.
    expect(asked).toEqual([0, 150, 300, 450]);
  });
});
