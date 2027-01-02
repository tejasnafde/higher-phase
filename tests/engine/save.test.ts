import { describe, expect, it } from 'vitest';
import type { Act } from '../../src/engine/acts';
import { at, col, put } from '../../src/engine/block';
import { type Campaign, createCampaign, type Think } from '../../src/engine/index';
import { fullHash } from '../../src/engine/hash';
import { begin, step } from '../../src/engine/turn';
import { buildWorld, COAL, type WorldData } from '../../src/engine/world';
import { valley } from './valley';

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

describe('a save', () => {
  /** The valley, with a bot that answers, and an act now and then. */
  const busy = { ...valley({ seats: ['Ana', 'Bot Bo'] }) };
  const world: WorldData = { ...busy, seats: [{ name: 'Ana', regions: ['Hills', 'Plain'] }, { name: 'Bot', regions: ['Harbour', 'Island', 'Delta'], control: 'bot' }] };
  const open = () => createCampaign(world, 3, answers);
  /** Every byte, four at a time and then the last ones. */
  const same = (x: Uint8Array, y: Uint8Array): boolean => {
    if (x.length !== y.length) return false;
    const n = x.length >> 2, a = new Int32Array(x.buffer, x.byteOffset, n), b = new Int32Array(y.buffer, y.byteOffset, n);
    let i = 0;
    while (i < n && a[i] === b[i]) i++;
    if (i < n) return false;
    for (i = n * 4; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  };
  const acts = (sim: Campaign, turn: number): Act[] => {
    if (sim.state.next === 'close') return [];
    if (turn === 2) return [{ seat: 0, n: turn, parts: [{ type: 'speed', speed: 4 }] }];
    if (turn % 23 === 0) return [{ seat: 0, n: turn, parts: [{ type: 'send', good: COAL, from: 'Hills', to: 'Harbour', kg: 700_000 }] }];
    if (turn % 31 === 0) return [{ seat: 0, n: turn, parts: [{ type: 'offer', to: 'Bot', good: COAL, from: 'Plain', at: 'Delta', kg: 1000 }] }];
    return [];
  };
  it('cut at every turn of two rounds goes on with the same hashes, acts of bots and events', () => {
    const sim = open(), other = open();
    for (let turn = 0; sim.state.round < 2; turn++) {
      // Saved again it must be the same bytes, so the bots' picture and the turns since are as they were, and not only the state.
      const bytes = sim.snapshot(), sent = acts(sim, turn);
      other.restore(bytes);
      expect(other.hash(), `cut ${turn}`).toBe(sim.hash());
      expect(same(other.snapshot(), bytes), `cut ${turn}`).toBe(true);
      const events = sim.step(sent);
      expect(other.step(sent), `cut ${turn}`).toEqual(events);
      expect(other.acted).toEqual(sim.acted);
      expect(other.hash(), `after cut ${turn}`).toBe(sim.hash());
    }
  });
  it('has the same bytes on every peer, and after loading', () => {
    const a = open(), b = open();
    for (let turn = 0; turn < 260; turn++) { const sent = acts(a, turn); a.step(sent); b.step(JSON.parse(JSON.stringify(sent)) as Act[], a.acted); }
    const c = open();
    c.restore(a.snapshot());
    expect(same(a.snapshot(), b.snapshot())).toBe(true);
    expect(same(a.snapshot(), c.snapshot())).toBe(true);
  });
  it('that is damaged, of another world or another version is refused, and the game goes on', () => {
    const sim = open();
    for (let turn = 0; turn < 20; turn++) sim.step(acts(sim, turn));
    const before = sim.hash(), bytes = sim.snapshot(), changed = (i: number) => { const b = bytes.slice(); b[i]! ^= 1; return b; };
    expect(() => sim.restore(changed(0))).toThrow(/not a save/);
    expect(() => sim.restore(changed(4))).toThrow(/another version/);
    expect(() => sim.restore(bytes.slice(0, -1))).toThrow(/length/);
    expect(() => sim.restore(new Uint8Array(3))).toThrow(/not a save/);
    expect(() => createCampaign(data, 1).restore(bytes)).toThrow(/another world/);
    expect(sim.hash()).toBe(before);
  });
  it('the hash by parts is the whole hash at every turn of a round', () => {
    const run = begin(buildWorld(world), 3, answers);
    put(run.game.block, col('head', 'speed'), 0, 4);
    for (let turn = 0; at(run.game.block, col('head', 'round'), 0) < 1; turn++) {
      step(run, at(run.game.block, col('head', 'next turn (close, open, play)'), 0) === 0 || turn % 23 !== 0 ? [] : [{ seat: 0, n: turn, parts: [{ type: 'send', good: COAL, from: 'Hills', to: 'Harbour', kg: 700_000 }] }]);
      expect(run.hasher.hash(run.game.block)).toBe(fullHash(run.game.block));
    }
  });
});
