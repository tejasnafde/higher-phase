// The room server, the relay and whole games over real sockets on this machine.
import { afterEach, beforeEach, expect, test } from 'vitest';
import { startServer } from '../../signal/dev/server.mjs';
import type { NetApi, Lobby, Session, SessionEvent } from '../../src/shared/net';
import { createFakeSim } from '../../src/net/dev/fake-sim';
import type { OpenDirect } from '../../src/net/direct';
import { createNet, homeAddress } from '../../src/net/index';
import { readCode, RoomClient, showCode } from '../../src/net/room-client';
import type { FromRoom, ToRoom } from '../../src/net/room-protocol';
import { ServerTransport } from '../../src/net/room-transport';
import { find, line, seat } from './table';

let server: Awaited<ReturnType<typeof startServer>>;
let url = '';
const closers: (() => void)[] = [];
beforeEach(async () => {
  server = await startServer();
  url = `ws://127.0.0.1:${server.port}`;
});
afterEach(async () => {
  for (const close of closers.splice(0)) close();
  await server.close();
});

/** A bare socket to a room. */
async function peer(path: string): Promise<{ socket: WebSocket; next<T extends FromRoom['t']>(t: T): Promise<Extract<FromRoom, { t: T }>>; say(m: ToRoom | string): void; got: (FromRoom | Uint8Array | string)[] }> {
  const socket = new WebSocket(`${url}/higher-phase/room/${path}`);
  socket.binaryType = 'arraybuffer';
  closers.push(() => socket.close());
  const got: (FromRoom | Uint8Array | string)[] = [];
  socket.onmessage = (e) => got.push(typeof e.data !== 'string' ? new Uint8Array(e.data as ArrayBuffer) : e.data.startsWith('{') ? (JSON.parse(e.data) as FromRoom) : e.data);
  return {
    socket, got,
    async next(t) {
      const at = (): number => got.findIndex((m) => typeof m === 'object' && 't' in m && m.t === t);
      await expect.poll(at, { timeout: 3000 }).toBeGreaterThanOrEqual(0);
      return got.splice(at(), 1)[0] as never;
    },
    say: (m) => socket.send(typeof m === 'string' ? m : JSON.stringify(m)),
  };
}
const refusal = async (path: string): Promise<string> => (await (await peer(path)).next('refused')).why;
const frame = (to: string, ...body: number[]): Uint8Array<ArrayBuffer> => Uint8Array.from([...[...to].map((c) => c.charCodeAt(0)), ...body]);

test('a room introduces its peers, passes on their words, and puts the true sender on each', async () => {
  const a = await peer('AAAAAA?create=1');
  const ada = await a.next('welcome');
  const b = await peer('AAAAAA');
  const bela = await b.next('welcome');
  expect(bela).toMatchObject({ host: ada.id, peers: [ada.id] });
  expect((await a.next('joined')).id).toBe(bela.id);
  const c = await peer('AAAAAA');
  expect((await c.next('welcome')).peers).toEqual([ada.id, bela.id]);
  b.say({ t: 'signal', to: ada.id, data: { x: 1 } });
  expect(await a.next('signal')).toEqual({ t: 'signal', from: bela.id, data: { x: 1 } });
  b.socket.send(frame(ada.id, 1, 2, 3));
  await expect.poll(() => a.got.find((m) => m instanceof Uint8Array)).toEqual(frame(bela.id, 1, 2, 3));
  b.say('ping');
  await expect.poll(() => b.got).toContain('pong');
  for (const junk of ['{', 'null', '{"t":"signal"}', '{"t":7}']) b.say(junk);
  b.socket.send(frame('nobody00', 1));
  // Nobody takes the host's place while the host is there.
  b.say({ t: 'host' });
  b.socket.close();
  expect((await c.next('left')).id).toBe(bela.id);
  expect(c.got).toEqual([]);

  expect(await refusal('AAAAAA?create=1')).toBe('taken');
  expect(await refusal('BBBBBB')).toBe('not-found');
  expect(await refusal('BBB')).toBe('bad-code');
  expect(await refusal(`AAAAAA?id=${bela.id}&token=guess`)).toBe('not-found');
  expect(await refusal('AAAAAA?id=toString&token=x')).toBe('not-found');

  // Back with the pass: the same id. When the host goes, one who asks gets the place, and all hear of it.
  const again = await peer(`AAAAAA?id=${bela.id}&token=${bela.token}`);
  expect((await again.next('welcome')).id).toBe(bela.id);
  a.socket.close();
  await again.next('left');
  again.say({ t: 'host' });
  expect((await c.next('host')).id).toBe(bela.id);
  // The same peer from elsewhere takes the place of the old socket.
  await peer(`AAAAAA?id=${bela.id}&token=${bela.token}`);
  expect((await again.next('refused')).why).toBe('replaced');
});

test('ten fit in a room, and one who was there before still gets in; a flood ends the connection', async () => {
  const first = await peer('CCCCCC?create=1');
  const { id, token } = await first.next('welcome');
  for (let i = 0; i < 9; i++) await (await peer('CCCCCC')).next('welcome');
  expect(await refusal('CCCCCC')).toBe('full');
  await (await peer(`CCCCCC?id=${id}&token=${token}`)).next('welcome');
  const loud = await peer('DDDDDD?create=1');
  await loud.next('welcome');
  for (let i = 0; i < 2500; i++) loud.say('{}');
  expect((await loud.next('refused')).why).toBe('flood');
  const long = await peer('EEEEEE?create=1');
  await long.next('welcome');
  long.say('x'.repeat(20_000));
  expect((await long.next('refused')).why).toBe('flood');
});

/** Direct links in this program that open after a moment, for the road from relay to link. */
function fakeDirect(): { open: OpenDirect; cut(): void; block: boolean; count: number } {
  const offers = new Map<number, (other: End) => void>();
  interface End { get(b: Uint8Array): void; cut(): void; opened(): void }
  const ends = new Set<End>();
  let n = 0;
  const all = {
    block: false, count: 0,
    cut: () => ends.forEach((e) => e.cut()),
    open: ((offering, on) => {
      let other: End | null = null;
      let dead = false;
      const end: End = {
        get: (b) => void setTimeout(() => !dead && on.message(b), 2),
        opened: () => !dead && on.open(),
        cut: () => {
          if (dead) return;
          dead = true;
          ends.delete(end);
          on.closed();
        },
      };
      ends.add(end);
      if (offering) {
        const mine = ++n;
        offers.set(mine, (o) => (other = o));
        setTimeout(() => on.signal({ sdp: { type: 'offer' }, mine }), 1);
      }
      return {
        send: (b) => other?.get(b.slice()),
        take(data) {
          const d = data as { sdp?: { type: string }; mine?: number; end?: never };
          if (d.sdp?.type !== 'offer' || all.block) return;
          const caller = [...ends].find((e) => (e as End & { n?: number }).n === d.mine) ?? null;
          offers.get(d.mine!)?.(end);
          other = caller;
          all.count++;
          // One end hears of it well before the other.
          setTimeout(() => caller?.opened(), 5);
          setTimeout(() => end.opened(), 40);
        },
        close: () => {
          dead = true;
          ends.delete(end);
          const o = other;
          if (o) setTimeout(() => o.cut(), 15);
        },
      };
    }) as OpenDirect,
  };
  const { open } = all;
  // Offers carry a number: the answering end finds the caller by it.
  all.open = (offering, on) => {
    const before = new Set(ends);
    const link = open(offering, on);
    if (offering) for (const e of ends) if (!before.has(e)) (e as End & { n?: number }).n = n;
    return link;
  };
  return all;
}

async function pairOf(direct: OpenDirect | null): Promise<{ a: ServerTransport; b: ServerTransport; rooms: [RoomClient, RoomClient] }> {
  const [ra, rb] = [new RoomClient(url, 'FFFFFF'), new RoomClient(url, 'FFFFFF')];
  await ra.create();
  const a = new ServerTransport(ra, direct);
  await rb.enter(null);
  const b = new ServerTransport(rb, direct);
  closers.push(() => a.close(), () => b.close());
  await expect.poll(() => a.peers.length + b.peers.length).toBe(2);
  return { a, b, rooms: [ra, rb] };
}
const text = (s: string): Uint8Array => new TextEncoder().encode(s);

test('messages keep their order while two peers move from the relay to a direct link, and long ones arrive whole', async () => {
  const direct = fakeDirect();
  const { a, b } = await pairOf(direct.open);
  const got: string[] = [];
  const back: string[] = [];
  a.onMessage((_, m) => got.push(new TextDecoder().decode(m)));
  b.onMessage((_, m) => back.push(new TextDecoder().decode(m)));
  const sent: string[] = [];
  b.connect(a.selfId);
  expect(b.route(a.selfId)).toBe('relay');
  await new Promise<void>((resolve) => {
    const timer = setInterval(() => {
      for (let i = 0; i < 5; i++) {
        sent.push(`${sent.length}${i === 3 ? 'x'.repeat(130_000) : ''}`);
        b.send('all', text(sent.at(-1)!));
        a.send('all', text(sent.at(-1)!));
      }
      if (sent.length < 200) return;
      clearInterval(timer);
      resolve();
    }, 3);
  });
  await expect.poll(() => got.length + back.length, { timeout: 5000 }).toBe(400);
  expect(got).toEqual(sent);
  expect(back).toEqual(sent);
  expect([a.route(b.selfId), b.route(a.selfId)]).toEqual(['direct', 'direct']);

  // The link outlives the room.
  server.cut();
  await expect.poll(() => a.online || b.online).toBe(false);
  b.send('all', text('without the room'));
  await expect.poll(() => got.at(-1)).toBe('without the room');
  await expect.poll(() => a.online && b.online, { timeout: 5000 }).toBe(true);

  // The link breaks: both ends say so once, and are back on the relay.
  const heard: string[] = [];
  a.onPeer((_, c) => heard.push(`a ${c}`));
  b.onPeer((_, c) => heard.push(`b ${c}`));
  direct.block = true;
  direct.cut();
  await expect.poll(() => heard.length, { timeout: 5000 }).toBe(4);
  expect(heard.sort()).toEqual(['a joined', 'a left', 'b joined', 'b left']);
  expect(a.route(b.selfId)).toBe('relay');
  b.send('all', text('on the relay again'));
  await expect.poll(() => got.at(-1)).toBe('on the relay again');
});

interface Seat { lobby: Lobby; session: Session; events: SessionEvent[]; }
function play(seats: Seat[]): void {
  const timer = setInterval(() => {
    for (const s of seats) s.events.push(...s.session.update(0.05).sessionEvents);
  }, 10);
  closers.push(() => clearInterval(timer), ...seats.map((s) => () => s.session.dispose()));
}
const enter = (lobby: Lobby): Seat => {
  const s = { lobby, events: [] } as unknown as Seat;
  lobby.onStart((session) => (s.session = session));
  return s;
};
const api = (more = {}): NetApi => createNet(createFakeSim, find, { signalUrl: url, ...more });

test('a game over the relay: play, a dropped server, a lost host, a return', async () => {
  const ada = enter(await api().hostLobby('Ada', 'corridor', null));
  const typed = ada.lobby.code.toLowerCase().replace('-', ' ');
  const bela = enter(await api().joinLobby(typed, 'Bela'));
  const cora = enter(await api().joinLobby(typed, 'Cora'));
  const all = [ada, bela, cora];
  all.forEach((s, i) => s.lobby.takeSeat(seat(i)));
  await expect.poll(() => cora.lobby.seats.filter((s) => s.peer).length).toBe(3);
  all.forEach((s) => s.lobby.setReady(true));
  await expect.poll(() => ada.lobby.seats.every((s) => s.ready)).toBe(true);
  ada.lobby.start();
  await expect.poll(() => all.every((s) => s.session)).toBe(true);
  // Five times the speed of the clock.
  play(all);
  const turns = (s: Seat): number => s.session.replay().turns;
  await expect.poll(() => Math.min(...all.map(turns)), { timeout: 5000 }).toBeGreaterThan(30);
  bela.session.send(line(seat(1), 'one'));

  server.cut();
  bela.session.send(line(seat(1), 'two'));
  const at = turns(ada);
  await expect.poll(() => Math.min(...all.map(turns)), { timeout: 10_000 }).toBeGreaterThan(at + 30);

  ada.session.dispose();
  await expect.poll(() => [...bela.events, ...cora.events].filter((e) => e.type === 'hostChanged').length, { timeout: 10_000 }).toBeGreaterThanOrEqual(2);
  cora.session.send(line(seat(2), 'three'));
  const again = enter(await api().joinLobby(typed, 'Ada'));
  await expect.poll(() => again.session).toBeDefined();
  expect(again.session.localSeat).toBe(0);
  play([again]);
  again.session.send(line(seat(0), 'four'));
  const words = (s: Seat): string[] => s.session.replay().log.flatMap((t) => t.commands).flatMap((c) => (c.type === 'changeLine' ? [c.reason] : []));
  for (const s of [bela, cora, again]) await expect.poll(() => words(s).sort(), { timeout: 8000 }).toEqual(['four', 'one', 'three', 'two']);
  expect(again.session.update(0).state.seats.map((s) => s.control)).toEqual(['player', 'player', 'player', 'bot']);
  expect([bela, cora, again].flatMap((s) => s.events).filter((e) => e.type === 'desync')).toEqual([]);
}, 40_000);

test('without the usual server a room opens at home, and is found by address', async () => {
  const dead = { signalUrl: 'ws://127.0.0.1:9' };
  await expect(api(dead).hostLobby('Ada', 'corridor', null)).rejects.toMatchObject({ problem: 'signallingDown' });
  const ada = await api({ ...dead, homeServer: url }).hostLobby('Ada', 'corridor', null);
  const bela = await api(dead).joinDirect(`127.0.0.1:${server.port}`, 'Bela');
  expect(bela.watching.map((w) => w.name)).toEqual(['Ada', 'Bela']);
  closers.push(() => bela.leave(), () => ada.leave());
  await expect(api().joinLobby('nonsense', 'Bela')).rejects.toMatchObject({ problem: 'roomNotFound' });
  await expect(api().joinLobby('ABC-DEF', 'Bela')).rejects.toMatchObject({ problem: 'roomNotFound' });
});

test('codes and addresses as people type them', () => {
  expect(readCode(' kx7-m2q ')).toBe('KX7M2Q');
  expect(readCode('KX7M2O')).toBeNull();
  expect(showCode('KX7M2Q')).toBe('KX7-M2Q');
  expect(homeAddress(' 192.0.2.7 ')).toBe('ws://192.0.2.7:8787');
  expect(homeAddress('http://192.0.2.7:99/x')).toBe('ws://192.0.2.7:99');
  expect(() => homeAddress('')).toThrow('cannotConnect');
});
