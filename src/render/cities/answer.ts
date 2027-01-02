// What a region of the game looks like. A place of its own comes first; then what the atlas says of the region; then the
// nearest neighbour with the same climate; then the place on Earth that is most like it. So every region has an answer.
import regions from '../planet/regions.json';
import { PLACES } from './all';
import type { Place } from './place';

interface Region { readonly id: string; readonly name: string; readonly centre: readonly number[]; readonly near: readonly string[]; readonly terrain: string; readonly sea: boolean }
const ALL = regions as unknown as readonly Region[], BY = new Map(ALL.map((r) => [r.id, r]));
export interface Answer { readonly place: Place; readonly from: string; readonly why: string }

/** Kilometres between the middles of two regions. */
export function apart(a: Region, b: Region): number { const r = Math.PI / 180, [x, y] = a.centre as [number, number], [u, v] = b.centre as [number, number], c = Math.sin(y * r) * Math.sin(v * r) + Math.cos(y * r) * Math.cos(v * r) * Math.cos((x - u) * r); return 6371 * Math.acos(Math.min(1, Math.max(-1, c))); }
/** How unlike two regions are by climate: how far from the equator, how high, how dry, and whether the sea is near. */
function unlike(a: Region, b: Region): number {
  const hard = (r: Region): readonly number[] => ({ desert: [1, 0.2], cold: [0.1, 0.1], ice: [0, 0], mountain: [0.3, 1], 'high plateau': [0.5, 1], plateau: [0.5, 0.6], hill: [0.3, 0.5], plain: [0.3, 0] })[r.terrain] ?? [0.3, 0.2], [d0, h0] = hard(a), [d1, h1] = hard(b);
  return Math.abs(Math.abs(a.centre[1]!) - Math.abs(b.centre[1]!)) / 9 + Math.abs(d0! - d1!) * 2.2 + Math.abs(h0! - h1!) * 0.8 + (a.sea === b.sea ? 0 : 0.3);
}
export function answerFor(id: string): Answer {
  const at = BY.get(id);
  if (!at) throw new Error(`no region ${id}`);
  const spoken = new Map(Object.values(PLACES).filter((p) => p.speaks !== false).map((p) => [p.region, p])), own = spoken.get(id);
  if (own) return { place: own, from: id, why: 'its own' };
  let best: Region | null = null, least = Infinity;
  for (const r of ALL) { if (!spoken.has(r.id)) continue; const far = apart(at, r), miss = unlike(at, r) + far / 1500 - (at.near.includes(r.id) ? 1.5 : 0); if (miss < least) { least = miss; best = r; } }
  return { place: spoken.get(best!.id)!, from: best!.id, why: `as ${best!.name}, until it has its own` };
}
/** The regions that have no place of their own yet. All 315 are to have one: until then they borrow. */
export const borrowing = (): string[] => ALL.filter((r) => answerFor(r.id).from !== r.id).map((r) => r.id);
