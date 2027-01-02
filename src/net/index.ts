import { NetError, type FindScenario, type NetApi, type SaveFile } from '../shared/net';
import type { CreateSim } from '../shared/sim';
import type { CreateEngine } from '../shared/turns';
import { webRtc } from './direct';
import { Game, type NetWatch } from './game';
import { GuestLobby, HostLobby, playersOf } from './lobby';
import { serverRooms } from './rooms';
import { OfflineSession } from './session';
import type { Rooms } from './transport';

/** The room server when nobody names another. A placeholder: set VITE_SIGNAL_URL for a build, or pass signalUrl. */
export const DEFAULT_SIGNAL_URL = 'wss://signal.example.com';

/** What the integrator may set. */
export interface NetConfig {
  /** Address of the room server, ws: or wss:, without a path. */
  signalUrl: string;
  /** STUN servers, as stun: addresses. Without any, only peers in one network find each other directly and the rest use the relay. */
  stunUrls: string[];
  /** A room server on this machine (the desktop shell can run one). Used when the usual one cannot be reached, for joinDirect. */
  homeServer: string | null;
  /** Another way to find rooms, for tests. */
  rooms: Rooms | null;
  /** Where turns are played. Without one, in this thread. */
  engine: CreateEngine | null;
  /** The monitor, if there is one. */
  watch: NetWatch | null;
}

const env = import.meta.env as Record<string, string | undefined>;

/** Sessions run the sim they are given: src/net does not import src/sim. */
export function createNet(createSim: CreateSim, findScenario: FindScenario, config: Partial<NetConfig> = {}): NetApi {
  const deps = { createSim, findScenario, engine: config.engine ?? undefined, watch: config.watch ?? undefined, clock: () => performance.now() };
  const stunUrls = config.stunUrls ?? (env.VITE_STUN_URLS ?? '').split(',').filter((s) => s !== '');
  const openDirect = webRtc(stunUrls);
  const rooms = config.rooms ?? serverRooms(config.signalUrl ?? (env.VITE_SIGNAL_URL || DEFAULT_SIGNAL_URL), openDirect, false);

  const open = async (name: string): ReturnType<Rooms['create']> => {
    try {
      return await rooms.create(name);
    } catch (err) {
      if (!config.homeServer || !(err instanceof NetError) || err.problem !== 'signallingDown') throw err;
      return serverRooms(config.homeServer, openDirect, true).create(name);
    }
  };

  return {
    playOffline({ scenario, seed, seat, line }) {
      const find: FindScenario = (key) => (key === scenario.key ? scenario : findScenario(key));
      const seats = scenario.seats.map((s) => ({
        seat: s.id, name: '', line: s.id === seat ? (line ?? s.openingLine) : s.openingLine, bot: s.id !== seat,
      }));
      return new OfflineSession(Game.start({ ...deps, findScenario: find }, scenario.key, seed, seats), seat, []);
    },
    resumeOffline(save, seat) {
      deps.watch?.hide(playersOf(save).map((p) => p.name));
      return new OfflineSession(Game.load(deps, save), seat, playersOf(save));
    },
    async hostLobby(playerName, scenarioKey, save: SaveFile | null) {
      deps.watch?.hide([playerName]);
      // Said now and not when everyone is ready.
      if (save) Game.load(deps, save);
      else if (!findScenario(scenarioKey)) throw new NetError('versionDiffers');
      const { code, transport } = await open(playerName);
      return new HostLobby(deps, transport, code, playerName, scenarioKey, save);
    },
    async joinLobby(typed, playerName) {
      deps.watch?.hide([typed, playerName]);
      const { code, transport } = await rooms.join(typed, playerName);
      return GuestLobby.enter(deps, transport, code, playerName);
    },
    async joinDirect(address, playerName) {
      deps.watch?.hide([address, playerName]);
      const { code, transport } = await serverRooms(homeAddress(address), openDirect, true).join('', playerName);
      return GuestLobby.enter(deps, transport, code, playerName);
    },
  };
}

/** '192.0.2.7' or '192.0.2.7:8787' to a full address. */
export function homeAddress(typed: string): string {
  try {
    const url = new URL(`ws://${typed.trim().replace(/^[a-z]+:\/\//i, '')}`);
    if (url.hostname === '') throw new Error('no host');
    return `ws://${url.hostname}:${url.port || '8787'}`;
  } catch {
    throw new NetError('cannotConnect');
  }
}
