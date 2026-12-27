// The room server for one computer or one house, in plain Node with no
// packages: `node signal/dev/server.mjs [port]`. For work on the game, for
// tests, and as the pattern for playing in one house without the internet.
// The same Room as in the Worker; only the WebSocket part is written out here
// (RFC 6455, the little that browsers need).
import { createHash } from 'node:crypto';
import { createServer } from 'node:http';
import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';

// The game's files name each other without '.ts', as its compiler wants. Node does not guess, so help it.
registerHooks({
  resolve: (name, context, next) => {
    try {
      return next(name, context);
    } catch (err) {
      if (!name.startsWith('.')) throw err;
      return next(`${name}.ts`, context);
    }
  },
});
const { CODE_PATTERN, MAX_FRAME_BYTES, PING, PONG, ROOM_PATH } = await import('../../src/net/room-protocol');
const { Room, say } = await import('../src/room');

const MAX_MESSAGE = 2 * MAX_FRAME_BYTES;

/** One WebSocket on a raw socket. */
class Socket {
  place = null;
  pinged = 0;
  closed = false;
  buffer = Buffer.alloc(0);
  parts = [];
  size = 0;
  opcode = 0;

  constructor(raw, on) {
    this.raw = raw;
    this.on = on;
    raw.on('data', (chunk) => this.read(chunk));
    raw.on('close', () => this.end());
    raw.on('error', () => this.end());
  }
  lastPing() {
    return this.pinged;
  }
  send(data) {
    if (typeof data === 'string') this.write(1, Buffer.from(data));
    else this.write(2, Buffer.from(data));
  }
  close(code, reason) {
    if (this.closed) return;
    const body = Buffer.alloc(2 + Buffer.byteLength(reason));
    body.writeUInt16BE(code);
    body.write(reason, 2);
    this.write(8, body);
    this.raw.end();
  }
  end() {
    if (this.closed) return;
    this.closed = true;
    this.on.close();
  }
  write(opcode, body) {
    if (this.closed || this.raw.writableEnded) return;
    const n = body.length;
    const head = n < 126 ? Buffer.from([0x80 | opcode, n]) : n < 65536 ? Buffer.alloc(4) : Buffer.alloc(10);
    if (n >= 126) {
      head[0] = 0x80 | opcode;
      head[1] = n < 65536 ? 126 : 127;
      if (n < 65536) head.writeUInt16BE(n, 2);
      else head.writeBigUInt64BE(BigInt(n), 2);
    }
    this.raw.write(Buffer.concat([head, body]));
  }
  read(chunk) {
    this.buffer = Buffer.concat([this.buffer, chunk]);
    for (;;) {
      const b = this.buffer;
      if (b.length < 2) return;
      const masked = (b[1] & 0x80) !== 0;
      let n = b[1] & 0x7f;
      let at = 2;
      if (n === 126) {
        if (b.length < 4) return;
        n = b.readUInt16BE(2);
        at = 4;
      } else if (n === 127) {
        if (b.length < 10) return;
        n = Number(b.readBigUInt64BE(2));
        at = 10;
      }
      // Browsers always mask. Anything else is not one.
      if (!masked || n > MAX_MESSAGE) {
        this.raw.destroy();
        return;
      }
      if (b.length < at + 4 + n) return;
      const mask = b.subarray(at, at + 4);
      const body = Buffer.from(b.subarray(at + 4, at + 4 + n));
      for (let i = 0; i < n; i++) body[i] ^= mask[i & 3];
      this.buffer = b.subarray(at + 4 + n);
      this.frame((b[0] & 0x80) !== 0, b[0] & 0x0f, body);
    }
  }
  frame(last, opcode, body) {
    if (opcode === 8) {
      this.write(8, body.subarray(0, 2));
      this.raw.end();
    } else if (opcode === 9) {
      this.write(10, body);
    } else if (opcode <= 2) {
      if (opcode !== 0) {
        this.opcode = opcode;
        this.parts = [];
        this.size = 0;
      }
      this.parts.push(body);
      this.size += body.length;
      if (this.size > MAX_MESSAGE) {
        this.raw.destroy();
      } else if (last) {
        const whole = Buffer.concat(this.parts);
        this.parts = [];
        this.on.message(this.opcode === 1 ? whole.toString('utf8') : new Uint8Array(whole));
      }
    }
  }
}

/** A room in memory. Work is done one piece after another, as a Durable Object does it. */
function memoryRoom(forget) {
  const sockets = new Set();
  let info;
  let timer;
  let work = Promise.resolve();
  const room = new Room({
    now: () => Date.now(),
    sockets: () => [...sockets],
    load: async () => structuredClone(info),
    store: async (next) => void (info = structuredClone(next)),
    wipe: async () => {
      info = undefined;
      clearTimeout(timer);
      if (sockets.size === 0) forget();
    },
    wakeAt: async (time) => {
      clearTimeout(timer);
      timer = setTimeout(() => run(() => room.alarm()), Math.min(time - Date.now(), 2 ** 31 - 1));
      timer.unref();
    },
  });
  const run = (job) => (work = work.then(job).catch((err) => console.error(err)));
  return { room, sockets, run, isEmpty: () => sockets.size === 0 && info === undefined };
}

export function startServer(port = 0, host = '127.0.0.1') {
  const rooms = new Map();
  const raws = new Set();
  const server = createServer((_req, res) => res.writeHead(404).end('Higher Phase rooms'));
  server.on('upgrade', (req, raw) => {
    raws.add(raw);
    raw.on('close', () => raws.delete(raw));
    const url = new URL(req.url, 'http://room');
    const key = req.headers['sec-websocket-key'];
    if (!url.pathname.startsWith(ROOM_PATH) || !key) {
      raw.end('HTTP/1.1 404 Not Found\r\n\r\n');
      return;
    }
    const accept = createHash('sha1').update(`${key}258EAFA5-E914-47DA-95CA-C5AB0DC85B11`).digest('base64');
    raw.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\n\r\n`);
    const code = url.pathname.slice(ROOM_PATH.length);
    let here;
    const socket = new Socket(raw, {
      message(data) {
        if (data === PING) {
          socket.pinged = Date.now();
          socket.send(PONG);
        } else {
          here?.run(() => here.room.message(socket, data));
        }
      },
      close() {
        here?.run(async () => {
          here.sockets.delete(socket);
          await here.room.gone(socket);
        });
      },
    });
    const refuse = (why) => {
      say(socket, { t: 'refused', why });
      socket.close(4000, why);
    };
    if (!CODE_PATTERN.test(code)) {
      refuse('bad-code');
      return;
    }
    here = rooms.get(code) ?? memoryRoom(() => rooms.delete(code));
    rooms.set(code, here);
    here.run(async () => {
      const why = await here.room.enter(url.searchParams, () => {
        here.sockets.add(socket);
        return socket;
      });
      if (why === null) {
        // It may have been forgotten while this one was waiting at the door.
        rooms.set(code, here);
        return;
      }
      refuse(why);
      if (here.isEmpty()) rooms.delete(code);
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, host, () => {
      resolve({
        port: server.address().port,
        /** Cuts every connection, as a server that fails. Rooms are kept. */
        cut: () => raws.forEach((raw) => raw.destroy()),
        close: () => {
          raws.forEach((raw) => raw.destroy());
          return new Promise((done) => server.close(done));
        },
      });
    });
  });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [port = '8787', host = '127.0.0.1'] = process.argv.slice(2);
  const server = await startServer(Number(port), host);
  console.log(`Rooms at ws://${host}:${server.port}. Give 0.0.0.0 as the second word to let the house in.`);
}
