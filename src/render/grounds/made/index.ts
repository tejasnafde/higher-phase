// A made ground as the stage needs it: its layout, its land and its water, out
// to the edge of sight.
import { DEEP, WIDE, type MadeGround } from '../../../ground';
import type { Sheet } from '../../lay';
import type { Flat, Rect } from '../../place';
import { layAny, type Laid } from './lay';

export { madeOf, trackOf } from './known';

/** The land a made ground is drawn over, in the scene. */
export const reachOf = (laid: Laid): Rect => { const { ox, oz } = laid.layout.hills!; return { x0: ox - laid.reach, z0: oz - laid.reach, x1: ox + WIDE * 100 + laid.reach, z1: oz + DEEP * 100 + laid.reach }; };

/** Everything the stage needs of a made ground. `lines` are the stretches of the map it lies in, when they are drawn apart from it. */
export function layMade(m: MadeGround, lines?: readonly (readonly Flat[])[]): Laid {
  const laid = layAny(m, lines);
  const area = reachOf(laid);
  const { sea } = m.survey;
  const sheets: Sheet[] = [{ ...laid.water, kind: sea === null ? 'river' : 'sea' }];
  if (laid.canal.index.length > 0) sheets.push({ ...laid.canal, kind: 'canal' });
  if (sea !== null) {
    // The sea goes on to the edge of sight.
    const deep = 60000;
    const r = { x0: sea === 0 ? area.x1 - 40 : area.x0 - deep, x1: sea === 2 ? area.x0 + 40 : area.x1 + deep, z0: sea === 1 ? area.z1 - 40 : area.z0 - deep, z1: sea === 3 ? area.z0 + 40 : area.z1 + deep };
    const [pos, uv, index]: [number[], number[], number[]] = [[], [], []];
    for (let j = 0; j <= 24; j += 1) for (let i = 0; i <= 24; i += 1) { pos.push(r.x0 + ((r.x1 - r.x0) * i) / 24, 0.05, r.z0 + ((r.z1 - r.z0) * j) / 24); uv.push(0, 0); if (i > 0 && j > 0) { const a = j * 25 + i; index.push(a - 1, a, a - 25, a - 1, a - 25, a - 26); } }
    sheets.push({ pos, uv, index, kind: 'sea' });
    laid.layout.floods = [r];
  }
  laid.layout.sheets = sheets;
  return laid;
}
