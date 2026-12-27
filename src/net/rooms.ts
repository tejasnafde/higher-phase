// Finding rooms on a room server, and finding one's own place in them again.
import { NetError } from '../shared/net';
import { cleanName } from './messages';
import type { OpenDirect } from './direct';
import { newCode, type Pass, readCode, RoomClient, RoomError, showCode } from './room-client';
import { DIRECT_CODE } from './room-protocol';
import { ServerTransport } from './room-transport';
import type { Rooms } from './transport';

/** A pass is of no use once the room is forgotten; rooms live two days. */
const PASS_LIFE_MS = 48 * 60 * 60 * 1000;
const STORE_PREFIX = 'higher-phase.pass.';

/** By name as well as by code: two windows of one browser are two players. */
const passKey = (server: string, code: string, name: string): string => `${STORE_PREFIX}${server}.${code}.${cleanName(name).toLowerCase()}`;

function loadPass(key: string): Pass | null {
  try {
    const p = JSON.parse(localStorage.getItem(key) ?? 'null') as (Pass & { at: number }) | null;
    return p && typeof p.id === 'string' && typeof p.token === 'string' && Date.now() - p.at < PASS_LIFE_MS ? p : null;
  } catch {
    // No storage, or something else in it: come in as someone new, and be known by name.
    return null;
  }
}
function storePass(key: string, pass: Pass): void {
  try {
    for (const k of Object.keys(localStorage)) if (k.startsWith(STORE_PREFIX) && !loadPass(k)) localStorage.removeItem(k);
    localStorage.setItem(key, JSON.stringify({ ...pass, at: Date.now() }));
  } catch {
    // As above.
  }
}

/** Rooms on one server. `home` is for a server in the house, which holds a single room and needs no code. */
export function serverRooms(server: string, openDirect: OpenDirect | null, home: boolean): Rooms {
  const done = (room: RoomClient, name: string): { code: string; transport: ServerTransport } => {
    storePass(passKey(server, room.code, name), room.pass);
    return { code: home ? '' : showCode(room.code), transport: new ServerTransport(room, openDirect) };
  };
  return {
    async create(name) {
      for (let tries = 1; ; tries++) {
        const room = new RoomClient(server, home ? DIRECT_CODE : newCode());
        try {
          await room.create();
          return done(room, name);
        } catch (err) {
          room.close();
          // Someone else has this code: draw another.
          if (!(err instanceof RoomError && err.why === 'taken') || home || tries === 5) throw err;
        }
      }
    },
    async join(typed, name) {
      const code = home ? DIRECT_CODE : readCode(typed);
      if (code === null) throw new NetError('roomNotFound');
      for (let pass = loadPass(passKey(server, code, name)); ; pass = null) {
        const room = new RoomClient(server, code);
        try {
          await room.enter(pass);
          return done(room, name);
        } catch (err) {
          room.close();
          // The pass is from an older room with this code.
          if (!(pass && err instanceof RoomError && err.why === 'not-found')) throw err;
        }
      }
    },
  };
}
