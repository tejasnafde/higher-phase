// Any made ground, found again from its name alone: its key says the kind and
// the seed, and the same two always make the same land. So a scenario carries
// only the letters, and the renderer has the hills, the marks and the places.
import { generateGround, madeFrom, NOWHERE, type MadeGround } from '../../../ground';
import type { GroundDef } from '../../../shared/works';

export { trackOf } from './line';

const known = new Map<string, MadeGround>();

/** The made ground behind a definition, or null for one that was drawn by hand. */
export function madeOf(ground: GroundDef): MadeGround | null {
  const from = madeFrom(ground.key);
  if (!from) return null;
  const key = `${ground.key}@${ground.at.x},${ground.at.y}`;
  let made = known.get(key);
  if (!made) {
    made = generateGround(from.profile, from.seed, { ...NOWHERE, ground: ground.id, region: ground.region, at: ground.at });
    known.set(key, made);
  }
  return made;
}
