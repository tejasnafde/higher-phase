// The Worker's shell on a stand-in for the platform. It shows that the pieces
// fit and that nothing is kept in memory; it is not a run on Cloudflare.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import worker, { type Env, HigherPhaseRoom } from '../../signal/src/index';
import { EMPTY_GRACE_MS, ROOM_LIFE_MS, STALE_MS } from '../../signal/src/room';
import type { FromRoom } from '../../src/net/room-protocol';

class FakeSocket {
  got: FromRoom[] = [];
  closed: number | null = null;
  pinged: Date | null = null;
  private note = 'null';
  accept(): void {}
  send(data: string | Uint8Array): void {
    if (this.closed !== null) throw new Error('closed');
    if (typeof data === 'string') this.got.push(JSON.parse(data) as FromRoom);
  }
  close(code: number): void {
    this.closed ??= code;
  }
  serializeAttachment(v: unknown): void {
    this.note = JSON.stringify(v);
  }
  deserializeAttachment(): unknown {
    return JSON.parse(this.note);
  }
}

let made: FakeSocket[] = [];
const objects = new Map<string, { ctx: ReturnType<typeof context>; room: HigherPhaseRoom }>();

function context() {
  const sockets: FakeSocket[] = [];
  const data = new Map<string, string>();
  return {
    sockets, data, alarm: 0,
    storage: {
      get: async <T>(k: string) => (data.has(k) ? JSON.parse(data.get(k)!) as T : undefined),
      put: async (k: string, v: unknown) => void data.set(k, JSON.stringify(v)),
      deleteAll: async () => data.clear(),
      setAlarm: async (t: number) => void (objects.get('higher-phase:AAAAAA')!.ctx.alarm = t),
    },
    acceptWebSocket: (s: unknown) => void sockets.push(s as FakeSocket),
    getWebSockets: () => sockets.filter((s) => s.closed === null),
    setWebSocketAutoResponse: () => {},
    getWebSocketAutoResponseTimestamp: (s: unknown) => (s as FakeSocket).pinged,
  };
}
const env = {
  HIGHER_PHASE_ROOMS: {
    idFromName: (name: string) => name,
    get(id: unknown) {
      const name = id as string;
      if (!objects.has(name)) {
        const ctx = context();
        objects.set(name, { ctx, room: null as never });
        objects.get(name)!.room = new HigherPhaseRoom(ctx as never);
      }
      return objects.get(name)!.room;
    },
  },
} as Env;

beforeEach(() => {
  made = [];
  objects.clear();
  vi.useFakeTimers({ now: 1_000_000 });
  vi.stubGlobal('WebSocketPair', class { 0 = new FakeSocket(); 1 = made[made.push(new FakeSocket()) - 1]!; });
  vi.stubGlobal('WebSocketRequestResponsePair', class {});
  // Node's own Response refuses status 101.
  vi.stubGlobal('Response', class { status: number; constructor(_: unknown, init: { status: number }) { this.status = init.status; } });
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const ask = async (path: string, headers: Record<string, string> = { Upgrade: 'websocket' }): Promise<number> =>
  (await worker.fetch(new Request(`https://signal.example.com${path}`, { headers }), env)).status;
async function enter(query = ''): Promise<{ socket: FakeSocket; me: Extract<FromRoom, { t: 'welcome' }> }> {
  expect(await ask(`/higher-phase/room/AAAAAA${query}`)).toBe(101);
  const socket = made.at(-1)!;
  return { socket, me: socket.got.shift() as Extract<FromRoom, { t: 'welcome' }> };
}
/** The object is put to sleep and made anew from its storage and its sockets. */
function sleep(): HigherPhaseRoom {
  const o = objects.get('higher-phase:AAAAAA')!;
  return (o.room = new HigherPhaseRoom(o.ctx as never));
}

test('only this game\'s rooms are answered', async () => {
  expect(await ask('/')).toBe(404);
  expect(await ask('/room/AAAAAA')).toBe(404);
  expect(await ask('/higher-phase/room/AAAAAA', {})).toBe(426);
  expect(await ask('/higher-phase/room/nope')).toBe(101);
  expect(made.at(-1)).toMatchObject({ got: [{ t: 'refused', why: 'bad-code' }], closed: 4000 });
});

test('a room that has slept knows its peers, their order and its host', async () => {
  const ada = await enter('?create=1');
  const bela = await enter();
  sleep();
  const cora = await enter();
  expect(cora.me).toMatchObject({ host: ada.me.id, peers: [ada.me.id, bela.me.id] });
  const room = sleep();
  await room.webSocketMessage(bela.socket, JSON.stringify({ t: 'signal', to: cora.me.id, data: 1 }));
  expect(cora.socket.got).toEqual([{ t: 'signal', from: bela.me.id, data: 1 }]);
  ada.socket.close(1001);
  await room.webSocketClose(ada.socket);
  await sleep().webSocketMessage(cora.socket, '{"t":"host"}');
  expect(bela.socket.got.slice(-2)).toEqual([{ t: 'left', id: ada.me.id }, { t: 'host', id: cora.me.id }]);
});

test('a host whose socket stands but who has gone silent can be replaced, and only then', async () => {
  const ada = await enter('?create=1');
  const bela = await enter();
  const { room } = objects.get('higher-phase:AAAAAA')!;
  const claim = (): Promise<void> => room.webSocketMessage(bela.socket, '{"t":"host"}');
  vi.advanceTimersByTime(STALE_MS - 1000);
  ada.socket.pinged = new Date();
  vi.advanceTimersByTime(STALE_MS - 1000);
  await claim();
  expect(bela.socket.got).toEqual([]);
  vi.advanceTimersByTime(1000);
  await claim();
  expect(bela.socket.got).toEqual([{ t: 'left', id: ada.me.id }, { t: 'host', id: bela.me.id }]);
  expect(ada.socket.closed).toBe(4000);
});

test('an empty room waits, and is then forgotten; an old one ends', async () => {
  const ada = await enter('?create=1');
  const o = objects.get('higher-phase:AAAAAA')!;
  expect(o.ctx.alarm).toBe(Date.now() + ROOM_LIFE_MS);
  ada.socket.close(1001);
  await o.room.webSocketClose(ada.socket);
  expect(o.ctx.alarm).toBe(Date.now() + EMPTY_GRACE_MS);
  // Someone is back in time.
  const back = await enter(`?id=${ada.me.id}&token=${ada.me.token}`);
  await o.room.alarm();
  expect(o.ctx.data.size).toBe(1);
  vi.setSystemTime(Date.now() + ROOM_LIFE_MS);
  await o.room.alarm();
  expect(back.socket.got.at(-1)).toEqual({ t: 'refused', why: 'expired' });
  expect(o.ctx.data.size).toBe(0);
});
