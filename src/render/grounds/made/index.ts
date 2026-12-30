// A made ground as the stage needs it: its layout, its land and its water, out
// to the edge of sight.
import { DEEP, WIDE, type MadeGround } from '../../../ground';
import type { Sheet } from '../../lay';
import type { Flat, Rect } from '../../place';
import { layAny, type Laid } from './lay';
import { OUT } from './wide';

export { madeOf, trackOf } from './known';

/** The land a made ground is drawn over, in the scene. */
export const reachOf = (laid: Laid): Rect => { const { ox, oz } = laid.layout.hills!; return { x0: ox - laid.reach, z0: oz - laid.reach, x1: ox + WIDE * 100 + laid.reach, z1: oz + DEEP * 100 + laid.reach }; };

/** How shallow the water round an atoll is: a shelf of sand towards the lagoon, and towards the ocean a reef that breaks off. */
function shoals(m: MadeGround, laid: Laid, sea: number): { pos: number[]; uv: number[] } {
  const { ox, oz } = laid.layout.hills!;
  const { pos, uv } = laid.water;
  const land: [number, number][] = [];
  for (let y = -OUT; y < DEEP + OUT; y += 1) for (let x = -OUT; x < WIDE + OUT; x += 1) if (laid.wide.letter(x, y) !== 'w') land.push([x * 100 + 50, y * 100 + 50]);
  const known = new Map<number, number>();
  const at = (x: number, z: number): number => {
    const key = Math.round(x / 20) * 100000 + Math.round(z / 20);
    let v = known.get(key);
    if (v !== undefined) return v;
    let [off, by] = [Infinity, 0];
    for (const [a, b] of land) { const d = (a - x) ** 2 + (b - z) ** 2; if (d < off) { off = d; by = b; } }
    off = Math.max(0, Math.sqrt(off) - 50);
    // The ocean is to the south when `sea` is 1, and to the north when it is 3.
    const ocean = sea === 1 ? z > by : z < by;
    v = Math.max(0, 1 - off / (ocean ? 320 : 2300));
    known.set(key, v);
    return v;
  };
  return { pos, uv: uv.map((v, i) => (i % 2 === 1 ? v : at(pos[(i / 2) * 3]! - ox, pos[(i / 2) * 3 + 2]! - oz))) };
}

/** Everything the stage needs of a made ground. `lines` are the stretches of the map it lies in, when they are drawn apart from it. */
export function layMade(m: MadeGround, lines?: readonly (readonly Flat[])[]): Laid {
  const laid = layAny(m, lines);
  const area = reachOf(laid);
  const { sea } = m.survey;
  const sheets: Sheet[] = [m.profile.strip && sea !== null ? { ...shoals(m, laid, sea), kind: 'reef' } : { ...laid.water, kind: sea === null ? 'river' : 'sea' }];
  if (laid.canal.index.length > 0) sheets.push({ ...laid.canal, kind: 'canal' });
  if (sea !== null) {
    // The sea goes on to the edge of sight; round an atoll it does so on every side.
    const deep = 60000;
    const floods: Rect[] = [];
    for (const side of m.profile.strip ? [0, 1, 2, 3] : [sea]) {
      const r = { x0: side === 0 ? area.x1 - 40 : area.x0 - deep, x1: side === 2 ? area.x0 + 40 : area.x1 + deep, z0: side === 1 ? area.z1 - 40 : side === 3 ? area.z0 - deep : m.profile.strip ? area.z0 + 40 : area.z0 - deep, z1: side === 3 ? area.z0 + 40 : side === 1 ? area.z1 + deep : m.profile.strip ? area.z1 - 40 : area.z1 + deep };
      const [pos, uv, index]: [number[], number[], number[]] = [[], [], []];
      for (let j = 0; j <= 24; j += 1) for (let i = 0; i <= 24; i += 1) { pos.push(r.x0 + ((r.x1 - r.x0) * i) / 24, 0.05, r.z0 + ((r.z1 - r.z0) * j) / 24); uv.push(0, 0); if (i > 0 && j > 0) { const a = j * 25 + i; index.push(a - 1, a, a - 25, a - 1, a - 25, a - 26); } }
      sheets.push({ pos, uv, index, kind: 'sea' });
      floods.push(r);
    }
    laid.layout.floods = floods;
  }
  laid.layout.sheets = sheets;
  return laid;
}
