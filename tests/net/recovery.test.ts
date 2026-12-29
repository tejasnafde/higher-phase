import { expect, test } from 'vitest';
import type { SaveFile } from '../../src/shared/net';
import { createFakeSim } from '../../src/net/dev/fake-sim';
import { Game } from '../../src/net/game';
import { OfflineSession } from '../../src/net/session';
import { find, line, reasons, said, seat, Table } from './table';

const deps = { createSim: createFakeSim, findScenario: find };
const controls = (t: Table, i = 0): string[] => t.players[i]!.sim.state.seats.map((s) => s.control);

test('a short break costs nobody a seat and nothing said in it', async () => {
  const t = new Table({ delay: 40 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  const bela = t.players[1]!;
  bela.session.send(line(seat(1), 'before'));
  t.run(50);
  t.net.drop(bela.transport);
  bela.session.send(line(seat(1), 'during'));
  t.run(1500);
  t.net.rejoin(bela.transport);
  t.run(3000);
  t.settle();
  expect(said(t.players[0]!, 'peerLeft')).toEqual([]);
  expect(controls(t)).toEqual(['player', 'player', 'player', 'bot']);
  expect(reasons(t.players[2]!)).toEqual(['before', 'during']);
});

test('a lost peer gives way to a bot and gets the seat back', async () => {
  const t = new Table({ delay: 40 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  const [ada, bela, cora] = t.players;
  t.net.drop(bela!.transport);
  t.run(8000);
  expect(controls(t)).toEqual(['player', 'botHolding', 'player', 'bot']);
  // First the game waited, and said for whom.
  expect(said(cora!, 'waitingFor')).toEqual([{ type: 'waitingFor', seats: [1] }, { type: 'waitingFor', seats: [] }]);
  expect(said(cora!, 'peerLeft')).toEqual([{ type: 'peerLeft', peer: 'p2', seat: 1 }]);
  const turns = ada!.session.replay().turns;
  t.run(5000);
  expect(ada!.session.replay().turns).toBeGreaterThan(turns + 20);
  t.net.rejoin(bela!.transport);
  bela!.session.send(line(seat(1), 'back'));
  t.run(5000);
  t.settle();
  expect(controls(t)).toEqual(['player', 'player', 'player', 'bot']);
  expect(said(cora!, 'peerJoined')).toEqual([{ type: 'peerJoined', peer: 'p2', seat: 1 }]);
  expect(reasons(ada!)).toEqual(['back']);
});

test('a player whose program was closed comes back by the code, with the same place in the room or by name', async () => {
  const t = new Table({ delay: 40 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  const bela = t.players.splice(1, 1)[0]!;
  bela.session.dispose();
  t.run(4000);
  // The room does not know this machine: the name finds the seat.
  const again = await t.join('  bela ');
  expect(again.session.localSeat).toBe(1);
  again.session.send(line(seat(1), 'from another machine'));
  t.run(4000);
  expect(controls(t)).toEqual(['player', 'player', 'player', 'bot']);
  // Here it does: same id, although the old link is not yet known to be dead.
  t.players.splice(t.players.indexOf(again), 1);
  const third = await t.join('Someone', t.net.comeBack(again.transport));
  expect(third.session.localSeat).toBe(1);
  t.run(4000);
  t.settle();
  expect(third.session.replay().turns).toBeGreaterThan(40);
  expect(reasons(third)).toEqual(['from another machine']);
});

test('a program that is started again at once finds its seat before the grace has run out', async () => {
  const t = new Table({ delay: 20 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  t.net.drop(t.players.splice(1, 1)[0]!.transport);
  t.run(500);
  const again = await t.join('Bela');
  expect(again.session.localSeat).toBe(1);
  again.session.send(line(seat(1), 'quick'));
  t.run(3000);
  t.settle();
  expect(controls(t)).toEqual(['player', 'player', 'player', 'bot']);
  expect(reasons(t.players[1]!)).toEqual(['quick']);
});

test('nobody takes a seat by the name of a player who is there', async () => {
  const t = new Table({ delay: 20 });
  await t.open(['Ada', 'Bela']);
  t.start();
  const other = await t.join('Bela');
  expect(other.session.localSeat).toBeNull();
  t.run(2000);
  t.settle();
});

test('a program that hangs loses its seat for a while; one that wakes up has lost nothing', async () => {
  const t = new Table({ delay: 20 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  const bela = t.players[1]!;
  // It hangs altogether: it reads nothing either.
  const send = bela.transport.send.bind(bela.transport);
  bela.transport.send = () => {};
  bela.running = false;
  t.run(15_000);
  expect(controls(t)[1]).toBe('botHolding');
  bela.transport.send = send;
  bela.running = true;
  bela.session.send(line(seat(1), 'awake'));
  t.run(30_000);
  t.settle();
  expect(controls(t)[1]).toBe('player');
  expect(reasons(t.players[0]!)).toEqual(['awake']);
});

test('when the host goes the next in join order takes over, and what was under way is not lost', async () => {
  const t = new Table({ delay: 60, jitter: 60, seed: 3 });
  await t.open(['Ada', 'Bela', 'Cora', 'Dov']);
  t.start();
  t.run(3000);
  const [ada, bela, cora, dov] = t.players;
  bela!.session.send(line(seat(1), 'b1'));
  cora!.session.send(line(seat(2), 'c1'));
  t.run(50);
  t.net.drop(ada!.transport);
  dov!.session.send(line(seat(3), 'd1'));
  const left = [bela!, cora!, dov!];
  t.run(12_000);
  expect(left.map((p) => p.session.role)).toEqual(['host', 'client', 'client']);
  for (const p of left) expect(said(p, 'hostChanged')).toEqual([{ type: 'hostChanged', host: 'p2' }]);
  expect(controls(t, 1)).toEqual(['botHolding', 'player', 'player', 'player']);
  t.settle(left);
  expect(reasons(dov!).sort()).toEqual(['b1', 'c1', 'd1']);
  // The old host comes back as a guest, having played on alone or not, and gets its seat.
  t.net.rejoin(ada!.transport);
  ada!.session.send(line(seat(0), 'a1'));
  t.run(6000);
  t.settle();
  expect(ada!.session.role).toBe('client');
  expect(controls(t, 2)).toEqual(['player', 'player', 'player', 'player']);
  expect(reasons(cora!).filter((r) => r === 'a1')).toHaveLength(1);
});

test('two hosts lost one after the other', async () => {
  const t = new Table({ delay: 50 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  t.run(2000);
  t.net.drop(t.players[0]!.transport);
  t.run(9000);
  t.net.drop(t.players[1]!.transport);
  t.run(9000);
  const cora = t.players[2]!;
  expect(cora.session.role).toBe('host');
  // The first host was away through both changes.
  t.net.rejoin(t.players[0]!.transport);
  t.run(5000);
  t.net.rejoin(t.players[1]!.transport);
  t.run(5000);
  t.settle();
  expect(controls(t, 2)).toEqual(['player', 'player', 'player', 'bot']);
});

test('a host that played on alone gives way to the game the others went on with', async () => {
  const t = new Table({ delay: 50 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  const ada = t.players[0]!;
  t.net.drop(ada.transport);
  // Long enough for it to take the others for lost.
  t.run(70_000);
  expect(ada.sim.state.seats[1]!.control).toBe('botHolding');
  t.net.rejoin(ada.transport);
  t.run(6000);
  t.settle();
  expect(ada.session.role).toBe('client');
  expect(said(ada, 'resynced')).toHaveLength(1);
  // It was sent the whole game at once, and not only after its hash had proved wrong.
  expect(said(ada, 'desync')).toEqual([]);
});

test('a peer cut off from all does not make itself host, says so, and finds its way back', async () => {
  const t = new Table({ delay: 50 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  const bela = t.players[1]!;
  t.net.drop(bela.transport);
  t.run(65_000);
  expect(bela.session.role).toBe('client');
  expect(said(bela, 'problem')).toEqual([{ type: 'problem', problem: 'hostLost' }]);
  t.net.rejoin(bela.transport);
  t.run(5000);
  t.settle();
});

test('a save resumes with the players who come back, and holds the seats of those who do not', async () => {
  const t = new Table({ delay: 30 });
  await t.open(['Ada', 'Bela', 'Cora']);
  t.start();
  t.players[1]!.session.send(line(seat(1), 'first day'));
  t.run(5000);
  t.settle();
  // Any peer can save.
  const save = JSON.parse(JSON.stringify(t.players[2]!.session.save('Day one'))) as SaveFile;
  expect(save).toMatchObject({ name: 'Day one', hash: t.players[0]!.sim.hash() });

  const next = new Table({ delay: 30 });
  await next.open(['Cora', 'Ada'], 'ignored', save);
  expect(next.players[1]!.lobby.seats.map((s) => s.name)).toEqual(['Ada', '', 'Cora', '']);
  next.start(false);
  next.run(2000);
  expect(controls(next)).toEqual(['player', 'botHolding', 'player', 'bot']);
  const bela = await next.join('Bela');
  next.run(3000);
  next.settle();
  expect(bela.session.localSeat).toBe(1);
  expect(controls(next)).toEqual(['player', 'player', 'player', 'bot']);
  expect(reasons(bela)).toEqual(['first day']);
  // The log still leads from the seed to here, across the save.
  expect(Game.replay(deps, bela.session.replay()).sim.hash()).toBe(bela.sim.hash());
});

test('offline: play, save, resume, and the same log gives the same world', () => {
  const seats = find('corridor')!.seats.map((s) => ({ seat: s.id, name: '', line: s.openingLine, bot: s.id !== 2 }));
  const game = Game.start(deps, 'corridor', 5, seats);
  const a = new OfflineSession(game, seat(2), []);
  a.send(line(seat(2), 'one'));
  a.send(line(seat(1), 'not mine'));
  for (let i = 0; i < 100; i++) a.update(0.05);
  expect(a.update(0).state.seats.map((s) => s.control)).toEqual(['bot', 'bot', 'player', 'bot']);
  const save = a.save('x');
  const b = new OfflineSession(Game.load(deps, save), seat(2), []);
  for (const s of [a, b]) {
    s.send(line(seat(2), 'two'));
    for (let i = 0; i < 100; i++) s.update(0.05);
  }
  while (b.replay().turns < a.replay().turns) b.update(0.05);
  while (a.replay().turns < b.replay().turns) a.update(0.05);
  expect(b.save('').hash).toBe(a.save('').hash);
  expect(Game.replay(deps, b.replay()).sim.hash()).toBe(a.save('').hash);
});

/** A small generator, so that a failing run can be repeated by its seed. */
function dice(seed: number): (n: number) => number {
  let x = seed;
  return (n) => {
    x = (Math.imul(x, 1664525) + 1013904223) >>> 0;
    return Math.floor((x / 2 ** 32) * n);
  };
}

test.each([1, 2, 3, 4, 5, 6, 7, 8].flatMap((seed) => [[seed, 0], [seed, 120]]))('breaks at random, hosts among them: every command arrives once and in order (seed %i, %i ms for a turn)', async (seed, ms) => {
  const roll = dice(seed);
  const t = new Table({ delay: 90, jitter: 150, seed }, false, ms);
  await t.open(['Ada', 'Bela', 'Cora', 'Dov']);
  t.start();
  const given: string[][] = t.players.map(() => []);
  const away = new Map<number, number>();
  t.run(120_000, () => {
    t.players.forEach((p, i) => {
      if (roll(6) === 0) {
        given[i]!.push(`${i}/${given[i]!.length}`);
        p.session.send(line(seat(i), given[i]!.at(-1)!));
      }
      const back = away.get(i);
      if (back !== undefined && t.net.now >= back) {
        away.delete(i);
        t.net.rejoin(p.transport);
      } else if (back === undefined && away.size < 3 && roll(400) === 0) {
        away.set(i, t.net.now + 100 + roll(12_000));
        t.net.drop(p.transport);
      }
    });
  });
  for (const i of away.keys()) t.net.rejoin(t.players[i]!.transport);
  t.run(40_000);
  t.settle();
  expect(t.players.reduce((n, p) => n + said(p, 'hostChanged').length, 0)).toBeGreaterThan(0);
  for (const p of t.players) {
    expect(said(p, 'desync')).toEqual([]);
    expect(p.sim.state.seats.map((s) => s.control)).toEqual(['player', 'player', 'player', 'player']);
    given.forEach((g, i) => expect(reasons(p).filter((r) => r.startsWith(`${i}/`))).toEqual(g));
  }
});
