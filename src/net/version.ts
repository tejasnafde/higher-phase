// Two players need the same game, not only the same messages: with other rules
// their worlds would drift apart. So a guest names its version when it says
// hello, and a host refuses any other than its own and names it in turn.
// The fields t, protocol and version of hello, and t, problem and version of
// refuse, stay as they are in every version, or an old game could not be told.
import { PROTOCOL_VERSION } from '../shared/constants';
import type { SessionProblem } from '../shared/net';
import { version } from '../../package.json';

/** The version of this build, in a browser and in a package. A release is refused unless its tag is the same. */
export const GAME_VERSION: string = version;

export const sameGame = (hello: { protocol: number; version?: string | undefined }): boolean =>
  hello.protocol === PROTOCOL_VERSION && hello.version === GAME_VERSION;

const parts = (v: string | undefined): number[] | null => (v !== undefined && /^\d{1,6}\.\d{1,6}\.\d{1,6}$/.test(v) ? v.split('.').map(Number) : null);

/** What a refusal means here, given the host's version: who has the older game, where that can be told. */
export function problemOf(refusal: { problem: SessionProblem; version?: string | undefined }, own = GAME_VERSION): SessionProblem {
  const [host, mine] = [parts(refusal.version), parts(own)];
  if (refusal.problem !== 'versionDiffers' || !host || !mine) return refusal.problem;
  const by = mine.map((n, i) => n - host[i]!).find((d) => d !== 0) ?? 0;
  return by < 0 ? 'olderThanHost' : by > 0 ? 'newerThanHost' : 'versionDiffers';
}
