import { describe, expect, it } from 'vitest';
import type { Act } from '../../src/engine/acts';
import { at, col } from '../../src/engine/block';
import { type Campaign, createCampaign, type Think } from '../../src/engine/index';
import { type WorldData } from '../../src/engine/world';

const data: WorldData = { key: 'saves', stretches: [], regions: [{ name: 'Town', people: 1, stock: [[9, 5000]] }, { name: 'Village', people: 1 }], seats: [{ name: 'Ana', regions: ['Town'] }, { name: 'Bot', regions: ['Village'], control: 'bot' }] };
/** Answers every offer it can see in the picture, and no other. */
const answers: Think = (picture, seat) => {
  const acts: Act[] = [], state = col('pledge', 'state'), to = col('pledge', 'receiver');
  for (let row = 0; row < state.rows; row++) if (at(picture, state, row) === 1 && at(picture, to, row) === seat) acts.push({ seat, n: 100 + row, parts: [{ type: 'answer', pledge: row, yes: false }] });
  return acts;
};
const offer = (n: number): Act => ({ seat: 0, n, parts: [{ type: 'offer', to: 'Bot', good: 9, from: 'Town', at: 'Village', kg: 1000 }] });

/** One round with an offer at tick 150 and another at 170, which the picture of 150 does not hold. At 180 somebody may step in. */
function play(at180: (sim: Campaign) => Campaign): { acts: string; hash: number } {
  let sim = createCampaign(data, 1, answers), acts = '';
  while (sim.state.next !== 'close') {
    if (sim.state.tick === 180 && acts === '') { sim = at180(sim); acts = '|'; }
    const next = sim.state.tick + 1;
    sim.step(sim.state.next === 'play' && (next === 150 || next === 170) ? [offer(next)] : []);
    if (sim.state.tick === 300) acts += JSON.stringify(sim.acted);
  }
  return { acts, hash: sim.hash() };
}

describe('T11: an offer at 150, a save at 180, and the bot\'s answer due at 300', () => {
  const plain = play((sim) => sim);
  it('the bot answers the offer it could see at 150, and not the later one', () => expect(JSON.parse(plain.acts.slice(1))).toHaveLength(1));
  it('the same acts at 300 after loading', () => {
    expect(play((sim) => { const other = createCampaign(data, 1, answers); other.restore(sim.snapshot()); return other; })).toEqual(plain);
  });
  it('the same acts at 300 under a new host, who has played every turn as a guest', () => {
    const guest = createCampaign(data, 1, answers), log: [Act[], readonly Act[]][] = [];
    const host = createCampaign(data, 1, answers);
    while (host.state.tick < 180) { const next = host.state.tick + 1, acts = host.state.next === 'play' && (next === 150 || next === 170) ? [offer(next)] : []; host.step(acts); log.push([acts, host.acted]); }
    for (const [acts, bots] of log) guest.step(acts, bots);
    expect(play(() => guest)).toEqual(plain);
  });
});
