import { expect, test } from 'vitest';
import { encode } from '../../src/net/messages';
import { seat, Table } from './table';

const rows = (t: Table, i: number): string[] => t.players[i]!.lobby.seats.map((s) => `${s.name}:${s.line}:${s.ready}`);

test('seats, lines and readiness are the same on every screen', async () => {
  const t = new Table({ delay: 20 });
  await t.open(['Ada', 'Bela', 'Cora']);
  const [ada, bela, cora] = t.players;
  expect(cora!.lobby.watching.map((w) => w.name)).toEqual(['Ada', 'Bela', 'Cora']);
  ada!.lobby.takeSeat(seat(0));
  bela!.lobby.takeSeat(seat(1));
  t.run(100);
  // Taken: nothing happens.
  cora!.lobby.takeSeat(seat(1));
  bela!.lobby.setLine(3 as never);
  bela!.lobby.setLine(99 as never);
  bela!.lobby.setReady(true);
  // Only the host sets the scenario and starts.
  bela!.lobby.setScenario('ten');
  bela!.lobby.start();
  t.run(200);
  const own = ada!.lobby.seats.map((s) => s.line);
  for (const i of [0, 1, 2]) {
    expect(rows(t, i)).toEqual([`Ada:${own[0]}:false`, 'Bela:3:true', `:${own[2]}:true`, `:${own[3]}:true`]);
    expect(t.players[i]!.lobby.watching.map((w) => w.name)).toEqual(['Cora']);
    expect(t.players[i]!.lobby.scenarioKey).toBe('corridor');
  }
  // Moving frees the old seat, which goes back to its own line.
  bela!.lobby.takeSeat(seat(2));
  t.run(200);
  expect(ada!.lobby.seats.map((s) => s.name)).toEqual(['Ada', '', 'Bela', '']);
  expect(ada!.lobby.seats[1]!.ready).toBe(true);
  // Bela has moved and is not ready.
  ada!.lobby.start();
  t.run(200);
  expect(ada!.session).toBeUndefined();
  bela!.lobby.setReady(true);
  t.run(200);
  ada!.lobby.start();
  t.run(1000);
  t.settle();
  expect(t.players.map((p) => p.session.localSeat)).toEqual([0, 2, null]);
  expect(ada!.sim.state.seats.map((s) => s.control)).toEqual(['player', 'bot', 'player', 'bot']);
});

test('another scenario empties the seats', async () => {
  const t = new Table();
  await t.open(['Ada', 'Bela']);
  t.players[1]!.lobby.takeSeat(seat(1));
  t.run(100);
  t.players[0]!.lobby.setScenario('ten');
  t.run(100);
  expect(t.players[1]!.lobby.seats).toHaveLength(10);
  expect(t.players[1]!.lobby.watching).toHaveLength(2);
});

test('a guest who leaves frees the seat; a host who leaves ends the room', async () => {
  const t = new Table({ delay: 20 });
  await t.open(['Ada', 'Bela', 'Cora']);
  const [ada, bela, cora] = t.players;
  bela!.lobby.takeSeat(seat(1));
  t.run(100);
  bela!.lobby.leave();
  t.run(200);
  expect(cora!.lobby.seats[1]!.peer).toBeNull();
  expect(cora!.lobby.watching.map((w) => w.name)).toEqual(['Ada', 'Cora']);
  const problems: string[] = [];
  cora!.lobby.onError((p) => problems.push(p));
  ada!.lobby.leave();
  t.run(200);
  expect(problems).toEqual(['hostLost']);
});

test('a peer with another version is told so', async () => {
  const t = new Table();
  await t.open(['Ada']);
  const { transport } = await t.net.join(t.code);
  const got: string[] = [];
  transport.onMessage((_, bytes) => got.push(new TextDecoder().decode(bytes)));
  transport.send('p1', encode({ t: 'hello', protocol: 999, name: 'Old', ask: 1, have: null }));
  t.run(100);
  expect(got).toEqual(['{"t":"refuse","problem":"versionDiffers"}']);
  expect(t.players[0]!.lobby.watching).toHaveLength(1);
});
