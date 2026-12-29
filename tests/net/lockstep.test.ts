import { expect, test, vi } from 'vitest';
import { TURN_MS } from '../../src/shared/constants';
import type { Replay } from '../../src/shared/net';
import { createFakeSim } from '../../src/net/dev/fake-sim';
import { Game } from '../../src/net/game';
import { encode } from '../../src/net/messages';
import { find, line, reasons, said, seat, speed, Table } from './table';

const names = ['Ada', 'Bela', 'Cora', 'Dov', 'Esi', 'Fay', 'Gus', 'Hana', 'Ivo', 'Jun'];
const deps = { createSim: createFakeSim, findScenario: find };

test('ten peers with an uneven delay stay on equal hashes for a thousand turns, and no command is lost or doubled', async () => {
  const t = new Table({ delay: 60, jitter: 80, seed: 7 });
  await t.open(names, 'ten');
  // Seats against the join order, so that one cannot pass for the other.
  t.players.forEach((p, i) => p.lobby.takeSeat(seat(9 - i)));
  t.start(false);
  const given: string[][] = names.map(() => []);
  let frame = 0;
  const bytes = t.net.bytes;
  const from = t.net.now;
  t.runTo(1000, t.players, () => {
    frame++;
    t.players.forEach((p, i) => {
      if ((frame + i) % 40 !== 0) return;
      const reason = `${i}/${given[i]!.length}`;
      given[i]!.push(reason);
      p.session.send(line(seat(9 - i), reason));
    });
  });
  // A star of ten: the host's share is the largest. This is everybody's together.
  expect((t.net.bytes - bytes) / ((t.net.now - from) / 1000)).toBeLessThan(20_000);
  t.settle();
  for (const p of t.players) {
    expect(said(p, 'desync')).toEqual([]);
    given.forEach((g, i) => {
      const mine = reasons(p).filter((r) => r.startsWith(`${i}/`));
      // The last ones may still be waiting for a turn.
      expect(mine).toEqual(g.slice(0, mine.length));
      expect(g.length - mine.length).toBeLessThanOrEqual(1);
    });
  }
  // Within a turn: seat order.
  for (const { commands } of t.players[3]!.session.replay().log) {
    expect(commands.map((c) => c.seat)).toEqual(commands.map((c) => c.seat).sort((a, b) => a - b));
  }
}, 60_000);

test('the game keeps the pace of the clock while answers come back in time', async () => {
  const t = new Table({ delay: 40, jitter: 20 });
  await t.open(['Ada', 'Bela']);
  t.start();
  const before = t.players[1]!.session.replay().turns;
  t.run(60_000);
  expect(t.players[1]!.session.replay().turns - before).toBeGreaterThanOrEqual(60_000 / TURN_MS - 2);
});

test('a plan longer than one message arrives whole and in order', async () => {
  const t = new Table({ delay: 30 });
  await t.open(['Ada', 'Bela']);
  t.start();
  const plan = Array.from({ length: 730 }, (_, i) => `step ${i}`);
  for (const r of plan) t.players[1]!.session.send(line(seat(1), r));
  t.run(5000);
  t.settle();
  expect(reasons(t.players[0]!)).toEqual(plan);
});

test('replaying the log from the seed gives the same hash', async () => {
  const t = new Table({ delay: 30 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.players[1]!.lobby.setLine(2 as never);
  t.start();
  t.run(4000, () => t.players[2]!.session.send(speed(seat(2), t.net.now % 4)));
  t.settle();
  const { sim, session } = t.players[1]!;
  const replay = JSON.parse(JSON.stringify(session.replay())) as ReturnType<typeof session.replay>;
  expect(Game.replay(deps, replay).sim.hash()).toBe(sim.hash());
});

test('a changed world is found out and healed', async () => {
  const t = new Table({ delay: 50, jitter: 30 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  t.run(2000);
  const [ada, bela, cora] = t.players;
  bela!.sim.state.rng ^= 1;
  bela!.session.send(line(seat(1), 'given while out of step'));
  t.run(12_000);
  expect(said(ada!, 'desync')).toHaveLength(1);
  expect(said(bela!, 'desync')).toHaveLength(1);
  expect(said(bela!, 'resynced')).toHaveLength(1);
  expect(said(cora!, 'desync')).toEqual([]);
  // The seat was never handed to a bot over it.
  expect(said(ada!, 'peerLeft')).toEqual([]);
  t.settle();
  expect(reasons(cora!)).toEqual(['given while out of step']);
});

test('the host refuses commands for a seat the sender does not hold, and acts of the host', async () => {
  const t = new Table({ delay: 20 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  const bela = t.players[1]!;
  // The session does not send them at all.
  bela.session.send(line(seat(0), 'not mine'));
  bela.session.send({ seat: seat(1), round: 0, type: 'setControl', target: seat(2), control: 'bot' });
  // So say it past the session, as a changed program would.
  const n = bela.session.replay().turns + 1;
  const c = [
    line(seat(0), 'forged'), line(seat(1), 'honest'), { seat: seat(1), round: 0, type: 'closeStage', stage: 0 },
    { seat: seat(1), round: 0, type: 'setControl', target: seat(0), control: 'bot' }, { seat: 1, type: 'ready' }, null, 7,
  ];
  bela.transport.send('all', encode({ t: 'in', n: n - 1, c }));
  // A guest that plays the host is not heard by the others.
  t.players[2]!.transport.send('p2', encode({ t: 'turn', n, c: [line(seat(1), 'usurped')], b: [] }));
  t.run(3000);
  t.settle();
  expect(reasons(t.players[0]!)).toEqual(['honest']);
  expect(t.players[0]!.sim.state.seats.map((s) => s.control)).toEqual(['player', 'player', 'player', 'bot']);
});

test('the host can hand a seat to a bot and back, or to someone who watches', async () => {
  const t = new Table({ delay: 20 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.players[0]!.lobby.takeSeat(seat(0));
  t.players[1]!.lobby.takeSeat(seat(1));
  t.start(false);
  const [ada, bela, cora] = t.players;
  expect(cora!.session.localSeat).toBeNull();
  const set = (control: 'player' | 'bot', target: number): void =>
    ada!.session.send({ seat: seat(0), round: 0, type: 'setControl', target: seat(target), control });
  set('bot', 1);
  t.run(1000);
  expect(bela!.session.localSeat).toBeNull();
  expect(said(bela!, 'problem')).toEqual([{ type: 'problem', problem: 'removed' }]);
  set('player', 1);
  set('player', 3);
  t.run(1000);
  expect([bela!.session.localSeat, cora!.session.localSeat]).toEqual([1, 3]);
  bela!.session.send(line(seat(1), 'b'));
  cora!.session.send(line(seat(3), 'c'));
  t.run(1000);
  t.settle();
  expect(reasons(ada!)).toEqual(['b', 'c']);
  expect(ada!.sim.state.seats.map((s) => s.control)).toEqual(['player', 'player', 'bot', 'player']);
});

test.each(['host', 'guest'])('a hidden window does not hold up the table (%s)', async (who) => {
  vi.useFakeTimers();
  try {
    const t = new Table({ delay: 40 }, true);
    await t.open(['Ada', 'Bela', 'Cora']);
    t.start();
    const hidden = t.players[who === 'host' ? 0 : 1]!;
    hidden.running = false;
    const before = t.players[2]!.session.replay().turns;
    let k = 0;
    // The browser lets a hidden page's timers run once a second.
    t.run(60_000, () => ++k % 20 === 0 && vi.advanceTimersByTime(250));
    expect(t.players[2]!.session.replay().turns - before).toBeGreaterThan(0.9 * (60_000 / TURN_MS));
    expect(hidden.sim.state.seats.map((s) => s.control)).toEqual(['player', 'player', 'player', 'bot']);
    hidden.running = true;
    t.run(1000);
    for (const p of t.players) p.session.dispose();
  } finally {
    vi.useRealTimers();
  }
});

/** What bots have done, by the log. */
const botActs = (p: { session: { replay(): Replay } }) => p.session.replay().log.flatMap((x) => (x.bots ?? []).map((b) => ({ turn: x.turn, ...b.command })));

test('only the host asks the bots, and the others play what it says they do', async () => {
  const t = new Table({ delay: 40 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  t.run(5000);
  t.settle();
  // The bots of each peer would put its name into what they do: the host's stands in all the logs.
  const acts = botActs(t.players[2]!);
  expect(acts.length).toBeGreaterThan(3);
  expect(new Set(acts.map((a) => (a.type === 'changeLine' ? a.reason.split(',')[0] : ''))).size).toBe(1);
  expect(acts[0]).toMatchObject({ reason: expect.stringMatching(/^Ada,/) });
  expect(new Set(acts.map((a) => a.seat))).toEqual(new Set([3]));
});

test('nobody but the host can speak for a bot', async () => {
  const t = new Table({ delay: 20 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  const [ada, bela, cora] = t.players;
  const n = bela!.session.replay().turns;
  const forged = { command: line(seat(3), 'forged') };
  // As its own input, in a field a guest does not have, and as a turn to the host and to another guest.
  bela!.transport.send('all', encode({ t: 'in', n, c: [forged.command, forged], b: [forged] } as never));
  bela!.transport.send('all', encode({ t: 'turn', n: n + 1, c: [], b: [forged] }));
  bela!.transport.send(cora!.transport.selfId, encode({ t: 'turn', n: n + 1, c: [], b: [forged] }));
  t.run(3000);
  t.settle();
  for (const p of t.players) expect(JSON.stringify(p.session.replay().log)).not.toContain('forged');
  expect(said(ada!, 'desync')).toEqual([]);
});

test('when the host goes, the bots go on under the next one: no turn of theirs is lost or played twice', async () => {
  const t = new Table({ delay: 60, jitter: 60, seed: 5 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  t.run(4000);
  t.net.drop(t.players[0]!.transport);
  const left = t.players.slice(1);
  t.run(12_000);
  t.settle(left);
  // This bot speaks in every fifth turn, and once in it, whoever is host.
  const spoke = botActs(left[1]!).filter((a) => a.seat === 3).map((a) => a.turn);
  expect(new Set(spoke).size).toBe(spoke.length);
  for (let i = 1; i < spoke.length; i++) expect(spoke[i]! - spoke[i - 1]!).toBe(5);
  expect(new Set(botActs(left[1]!).map((a) => (a.type === 'changeLine' ? a.reason.split(',')[0] : ''))).size).toBe(2);
});
