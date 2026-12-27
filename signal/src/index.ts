// The Worker: one Durable Object for each room code. All rules are in room.ts.
// To run it as part of another Worker, export the class there, bind it, and
// let handleRoomRequest look at each request first.
import { CODE_PATTERN, PING, PONG, ROOM_PATH, type RoomRefusal } from '../../src/net/room-protocol';
import { type Place, Room, type RoomInfo, type RoomSocket, say } from './room';

// The part of the platform that is used here, written out so that the type
// checks need no package. Shapes as in Cloudflare's own documentation.
interface WorkerSocket {
  accept(): void;
  send(data: string | Uint8Array): void;
  close(code: number, reason: string): void;
  serializeAttachment(value: unknown): void;
  deserializeAttachment(): unknown;
}
interface DurableState {
  storage: {
    get<T>(key: string): Promise<T | undefined>;
    put(key: string, value: unknown): Promise<void>;
    deleteAll(): Promise<void>;
    setAlarm(time: number): Promise<void>;
  };
  acceptWebSocket(socket: WorkerSocket): void;
  getWebSockets(): WorkerSocket[];
  setWebSocketAutoResponse(pair: unknown): void;
  getWebSocketAutoResponseTimestamp(socket: WorkerSocket): Date | null;
}
export interface Env {
  HIGHER_PHASE_ROOMS: { idFromName(name: string): unknown; get(id: unknown): { fetch(request: Request): Promise<Response> } };
}
declare const WebSocketPair: new () => { 0: WorkerSocket; 1: WorkerSocket };
declare const WebSocketRequestResponsePair: new (request: string, response: string) => unknown;

const upgraded = (client: WorkerSocket): Response => new Response(null, { status: 101, webSocket: client } as ResponseInit);

/** Answers requests for this game's rooms, and gives null for all others. */
export async function handleRoomRequest(request: Request, env: Env): Promise<Response | null> {
  const { pathname } = new URL(request.url);
  if (!pathname.startsWith(ROOM_PATH)) return null;
  if (request.headers.get('Upgrade')?.toLowerCase() !== 'websocket') return new Response('Expected a WebSocket', { status: 426 });
  const code = pathname.slice(ROOM_PATH.length);
  if (!CODE_PATTERN.test(code)) {
    const { 0: client, 1: server } = new WebSocketPair();
    server.accept();
    refuse(server, 'bad-code');
    return upgraded(client);
  }
  return env.HIGHER_PHASE_ROOMS.get(env.HIGHER_PHASE_ROOMS.idFromName(`higher-phase:${code}`)).fetch(request);
}

/** A browser cannot read why an upgrade was refused, so it is said over the socket. */
function refuse(server: WorkerSocket, why: RoomRefusal): void {
  say(server, { t: 'refused', why });
  server.close(4000, why);
}

export default {
  async fetch(request: Request, env: Env): Promise<Response> {
    return (await handleRoomRequest(request, env)) ?? new Response('Not found', { status: 404 });
  },
};

export class HigherPhaseRoom {
  private readonly room: Room;

  constructor(private readonly ctx: DurableState) {
    ctx.setWebSocketAutoResponse(new WebSocketRequestResponsePair(PING, PONG));
    this.room = new Room({
      now: () => Date.now(),
      sockets: () => ctx.getWebSockets().map((s) => this.wrap(s)),
      load: () => ctx.storage.get<RoomInfo>('room'),
      store: (info) => ctx.storage.put('room', info),
      wipe: () => ctx.storage.deleteAll(),
      wakeAt: (time) => ctx.storage.setAlarm(time),
    });
  }

  async fetch(request: Request): Promise<Response> {
    const { 0: client, 1: server } = new WebSocketPair();
    const why = await this.room.enter(new URL(request.url).searchParams, () => {
      this.ctx.acceptWebSocket(server);
      return this.wrap(server);
    });
    if (why !== null) {
      server.accept();
      refuse(server, why);
    }
    return upgraded(client);
  }
  async webSocketMessage(socket: WorkerSocket, data: string | ArrayBuffer): Promise<void> {
    await this.room.message(this.wrap(socket), typeof data === 'string' ? data : new Uint8Array(data));
  }
  async webSocketClose(socket: WorkerSocket): Promise<void> {
    await this.room.gone(this.wrap(socket));
  }
  async webSocketError(socket: WorkerSocket): Promise<void> {
    await this.room.gone(this.wrap(socket));
  }
  async alarm(): Promise<void> {
    await this.room.alarm();
  }

  /** One wrapper for each socket, so that the room can compare them. */
  private readonly wrapped = new WeakMap<WorkerSocket, RoomSocket>();
  private wrap(socket: WorkerSocket): RoomSocket {
    let w = this.wrapped.get(socket);
    if (!w) {
      const { ctx } = this;
      w = {
        // The attachment lives through hibernation, when this object does not.
        get place() {
          return (socket.deserializeAttachment() ?? null) as Place | null;
        },
        set place(place) {
          socket.serializeAttachment(place);
        },
        lastPing: () => ctx.getWebSocketAutoResponseTimestamp(socket)?.getTime() ?? 0,
        send: (data) => socket.send(data),
        close: (code, reason) => socket.close(code, reason),
      };
      this.wrapped.set(socket, w);
    }
    return w;
  }
}
