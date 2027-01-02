// The headless runner: a list of commands gives the same game again, refused commands are skipped and counted, and a bot can take a seat.
import { describe, expect, it } from 'vitest';
import { runGame } from '../../src/engine/runner';
import { careful, play, realWindow } from './plans';

describe('the headless runner', () => {
  const first = play(careful, 6, 5), again = (more: Partial<Parameters<typeof runGame>[0]> = {}) => runGame({ data: realWindow(), seed: 6, rounds: 5, commands: first.sent, ...more });
  it('plays what was sent again, to the same hash at every checkpoint and the same figures', () => {
    const twin = again();
    expect(first.sent.length).toBeGreaterThan(50);
    expect(twin.hashes).toEqual(first.hashes);
    expect(twin.figures).toEqual(first.figures);
    expect(twin.skipped).toEqual(first.skipped);
    expect(first.figures).toHaveLength(5);
    for (const f of first.figures) { expect(f.longestDay).toBeGreaterThanOrEqual(f.meanDay); expect(f.meanWay).toBeGreaterThan(0); }
  }, 60_000);
  it('skips and counts what the rules refuse, and goes on', () => {
    const bad = { turn: 1, seat: 0, n: 77, parts: [{ type: 'build' as const, at: 'Mumbai', kind: 2, lines: 1, quarter: 0 }] }, r = again({ commands: [bad, ...first.sent] });
    expect(r.skipped.filter((s) => s.n === 77)).toMatchObject([{ turn: 1, seat: 0, why: 'this region is not yours' }]);
    expect(r.skipped).toHaveLength(first.skipped.length + 1);
  }, 60_000);
  it('hands a seat to a bot from a round on: the rounds before are the same, and what its player had still done is counted', () => {
    const asked = new Set<number>(), think = (_: unknown, seat: number) => { asked.add(seat); return []; };
    const r = again({ bots: [{ seat: 2, from: 3 }], think });
    expect(r.hashes.filter((h) => h.round < 3)).toEqual(first.hashes.filter((h) => h.round < 3));
    expect(r.sim.state.seats.map((s) => s.control)).toEqual(['player', 'player', 'bot', 'player']);
    expect(r.handed).toBeGreaterThan(0);
    expect([...asked]).toEqual([2]);
    // All of them: nobody is left to say ready, and the game still ends.
    expect(again({ bots: [0, 1, 2, 3].map((seat) => ({ seat, from: 1 })), rounds: 3 }).figures).toHaveLength(3);
  }, 60_000);
  it('a command that falls on a closing waits for the turn after it', () => {
    const closing = first.hashes[0]!.turn, r = runGame({ data: realWindow(), seed: 6, rounds: 2, commands: [...first.sent.filter((c) => c.turn < closing), { turn: closing, seat: 0, n: 5, parts: [{ type: 'ready', on: true }] }] });
    expect(r.skipped).toEqual(first.skipped.filter((s) => s.round === 0));
    expect(r.sent.find((c) => c.n === 5)!.turn).toBe(closing + 1);
  }, 60_000);
});
