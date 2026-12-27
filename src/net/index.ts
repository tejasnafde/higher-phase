import type { FindScenario, NetApi } from '../shared/net';
import type { CreateSim } from '../shared/sim';

// Stub. Job 3 of docs/BUILD_PLAN.md builds sessions, lobby and transports.
function notImplemented(what: string): never {
  throw new Error(`net.${what}: not implemented`);
}

/** Sessions run the sim they are given: src/net does not import src/sim. */
export function createNet(_createSim: CreateSim, _findScenario: FindScenario): NetApi {
  return {
    playOffline: () => notImplemented('playOffline'),
    resumeOffline: () => notImplemented('resumeOffline'),
    hostLobby: async () => notImplemented('hostLobby'),
    joinLobby: async () => notImplemented('joinLobby'),
    joinDirect: async () => notImplemented('joinDirect'),
  };
}
