// "Done when" of step 0: two peers in one process work the disputed turn of T9, save between closing and opening, and go on under a new host with equal
// hashes. Every turn goes through src/shared/turns.ts, as it does for today's game.
import { describe, expect, it } from 'vitest';
import type { Act } from '../../src/engine/acts';
import { at, col } from '../../src/engine/block';
import { type Campaign, createCampaign, type EngineEvent, type Think, type WorldData } from '../../src/engine/index';
import { buildWorld, MEDICINE, STEEL } from '../../src/engine/world';
import { playTurn } from '../../src/shared/turns';
import { DISPUTED, dispute, FULL, ranks, regions, stretches } from './dispute';
import { valley } from './valley';

const LOBBY = ['Ana', 'Bo', 'Chen', 'Bot'];
/** The valley, with its bread, mills, floods and trains, and beside it the towns of the dispute. The bot has the Delta. */
const data = (): WorldData => {
  const v = valley();
  const towns = dispute(LOBBY.slice(0, 3)).seats;
  return {
    ...v, key: 'valley and dispute', ranks: ranks.map((rank, good) => (good === MEDICINE || good === 0 ? 1 : rank)), regions: [...v.regions, ...regions], stretches: [...v.stretches, ...stretches],
    seats: [...towns, { name: 'Bot', regions: ['Delta'], control: 'bot' }],
  };
};
/** Sends some medicine to the Harbour whenever the picture shows enough of it, and says yes to every offer. */
const DELTA = buildWorld(data()).regions.findIndex((r) => r.name === 'Delta');
const think: Think = (picture, seat) => {
  const acts: Act[] = [];
  // The amount hangs on the picture, so a peer with another picture would send something else. Nothing leaves at tick 600.
  const tick = at(picture, col('head', 'tick'), 0), stock = at(picture, col('stock', 'in the yard'), DELTA * 16 + MEDICINE);
  if (stock > 20_000 && tick < 450) acts.push({ seat, n: 1, parts: [{ type: 'send', good: MEDICINE, from: 'Delta', to: 'Harbour', kg: 500 + tick + (stock % 97) }] });
  for (let row = 0; row < 8; row++) if (at(picture, col('pledge', 'state'), row) === 1 && at(picture, col('pledge', 'receiver'), row) === seat) acts.push({ seat, n: 10 + row, parts: [{ type: 'answer', pledge: row, yes: true }] });
  return acts;
};

/** Peers in one process. The host orders the turns; what it sends goes through JSON, as on a wire. */
class Table {
  peers: Campaign[];
  host = 0;
  events: EngineEvent[] = [];
  /** Acts that came while a closing was worked. They wait for the next turn. */
  private held: Act[] = [];
  constructor(n: number) { this.peers = Array.from({ length: n }, () => createCampaign(data(), 7, think)); }

  turn(sent: Act[] = []): void {
    this.held.push(...sent);
    const host = this.peers[this.host]!, commands = host.state.next === 'close' ? [] : this.held.splice(0);
    const mine = playTurn(host, { commands, bots: null, hash: true });
    const wire = JSON.parse(JSON.stringify({ commands, bots: mine.bots, hash: true })) as { commands: Act[]; bots: Act[]; hash: boolean };
    for (const peer of this.peers) {
      if (peer === host) continue;
      const theirs = playTurn(peer, wire);
      expect(theirs.hash).toBe(mine.hash);
      expect(theirs.events).toEqual(mine.events);
    }
    this.events.push(...mine.events);
  }
  get at(): string { const { round, tick, next } = this.peers[this.host]!.state; return `${round} ${next} ${tick}`; }
  /** Plays until a moment, such as "1 open 0". */
  until(moment: string): void { for (let i = 0; this.at !== moment; i++) { if (i > 3000) throw new Error(`${moment} never came`); this.turn(); } }
}

/** Three rounds: a dispute at tick 60, an offer at 160, a second dispute sent while the closing is worked, and after it what the test wants to do. */
function play(table: Table, order: string[], between: () => void, later: () => void): { hash: number; events: EngineEvent[]; seen: string[] } {
  const acts = (n: number) => order.map((name): Act => ({ seat: LOBBY.indexOf(name), n, parts: DISPUTED[name]! }));
  const seen: string[] = [];
  const told = () => { seen.push(...table.events.flatMap((e) => (e.type === 'refused' ? [`${table.at}: ${e.seat} refused`] : e.type === 'left' && e.kg === FULL ? [`${e.from} to ${e.to} left`] : []))); table.events = []; };
  table.until('0 play 59');
  table.turn(acts(1));
  told();
  table.turn([{ seat: 0, n: 2, parts: [{ type: 'speed', speed: 4 }] }]);
  table.turn([{ seat: 0, n: 3, parts: [{ type: 'offer', to: 'Bot', good: STEEL, from: 'Ana town', at: 'Delta', kg: 1000 }] }]);
  table.until('0 close 600');
  told();
  // Three acts come in while the closing is worked.
  table.turn(acts(4));
  expect(table.at).toBe('1 open 0');
  between();
  table.turn();
  told();
  table.until('1 play 202'); // Four ticks a turn, and no turn passes the point at 150.
  later();
  table.until('3 open 0');
  told();
  const hashes = table.peers.map((p) => p.hash());
  expect(new Set(hashes).size).toBe(1);
  return { hash: hashes[0]!, events: [], seen };
}
const nothing = () => {};

describe('two peers through playTurn', () => {
  const plain = play(new Table(2), ['Bo', 'Chen', 'Ana'], nothing, nothing);
  it('work the disputed turn: A has X, B has Y, C is refused whole', () => {
    expect(plain.seen.slice(0, 3)).toEqual(['0 play 60: Chen refused', 'Ana town to X east left', 'Bo town to Y east left']);
  });
  it('work what was sent during the closing after the opening', () => {
    // Ana and Bo have nothing left to send, so this time the trains are Chen's.
    expect(plain.seen.slice(3, 5).sort()).toEqual(['1 play 0: Ana refused', '1 play 0: Bo refused']);
    expect(plain.seen.slice(5)).toEqual(['Chen town to X east left', 'Chen town to Y east left']);
  });
  it('save between closing and opening, and go on under a new host: the same hash as if nothing had happened', () => {
    const table = new Table(2);
    const moved = play(table, ['Bo', 'Chen', 'Ana'], () => {
      // The guest leaves, comes back from the host's save, and takes over.
      const back = createCampaign(data(), 99, think);
      back.restore(table.peers[0]!.snapshot());
      expect(back.hash()).toBe(table.peers[0]!.hash());
      table.peers[1] = back;
      table.host = 1;
    }, () => {
      // And in the middle of play the old host takes over again, and a third joins.
      table.host = 0;
      const third = createCampaign(data(), 1, think);
      third.restore(table.peers[1]!.snapshot());
      table.peers.push(third);
    });
    expect(moved).toEqual(plain);
  });
  it('in every order of sending the same happens', () => {
    for (const order of [['Ana', 'Bo', 'Chen'], ['Chen', 'Bo', 'Ana'], ['Chen', 'Ana', 'Bo']]) expect(play(new Table(2), order, nothing, nothing)).toEqual(plain);
  });
  it('the bot acted from its picture, and its acts are part of the game', () => {
    const table = new Table(2), bots: number[] = [];
    for (let i = 0; i < 700; i++) { table.turn(); if (table.peers[0]!.acted.length > 0) bots.push(table.peers[0]!.state.tick); }
    expect(bots).toEqual([150, 300, 450]);
  });
});
