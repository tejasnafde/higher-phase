// Following paths from one region to the next.
import type { PathId, RegionId } from '../shared/ids';
import type { Scenario } from '../shared/scenario';

/** Where some paths lead from a region, one after the other, or null when one of them does not go on from the last. */
export function otherEnd(scenario: Scenario, from: RegionId, route: readonly PathId[]): RegionId | null {
  let at: RegionId | null = from;
  for (const p of route) {
    const ends = scenario.paths[p]?.ends;
    if (at === null || !ends || !ends.includes(at)) return null;
    at = ends[0] === at ? ends[1] : ends[0];
  }
  return at;
}
