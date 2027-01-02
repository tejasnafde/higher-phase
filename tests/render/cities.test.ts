import { describe, expect, it } from 'vitest';
import { chance } from '../../src/render/chance';
import { KINDS, LANDMARKS, PLACES, TREES, WOODS } from '../../src/render/cities/all';
import { answerFor, borrowing } from '../../src/render/cities/answer';
import { SIZES, type Kind, type Part, type Plain, type Sized } from '../../src/render/cities/kind';
import { landOf } from '../../src/render/cities/sketch';
import { made, settle, Stock } from '../../src/render/cities/stock';
import { layTile, metresFrom, pieceAt } from '../../src/render/cities/town';
import regions from '../../src/render/planet/regions.json';

const ALL: Record<string, Kind<any>> = { ...KINDS, ...TREES, ...LANDMARKS };

/** What is wrong with a kind made with these numbers: too many faces, too wide, or nothing at all. */
function faults(k: Kind<any>, p: Sized & Plain, seed: number): string[] {
  const out: string[] = [], budget = SIZES[k.size], over = k.size === 'tree' ? 3 : (k.over ?? 1.6);
  for (const near of [true, false]) {
    const m = made(k, p, near, seed), most = near ? budget.near : budget.far, form = near ? 'near' : 'far', who = `${k.name} ${form} ${JSON.stringify(p)}`;
    if (m.count === 0) out.push(`${who}: empty`);
    if (m.count > most) out.push(`${who}: ${m.count} faces, ${most} allowed`);
    const [x, z] = m.reach, [w, d] = k.size === 'tree' ? [Math.max(p.w, p.d), Math.max(p.w, p.d)] : [p.w, p.d];
    if (!m.faces.every(Number.isFinite)) out.push(`${who}: a corner is no number`);
    if (!k.span && (x > w / 2 + over + 0.1 || z > d / 2 + over + 0.1)) out.push(`${who}: reaches ${x.toFixed(1)} by ${z.toFixed(1)}, its foot is ${(w / 2).toFixed(1)} by ${(d / 2).toFixed(1)} and ${over} over`);
  }
  return out;
}
describe('the kit of cities', () => {
  for (const [file, k] of Object.entries(ALL)) it(`${file} keeps to its budget and its foot`, () => {
    expect(k.name).toBe(file);
    expect(k.says.length).toBeGreaterThan(8);
    expect([1, 2, 3].flatMap((seed) => faults(k, k.base, seed))).toEqual([]);
  });

  for (const [file, p] of Object.entries(PLACES)) describe(p.name, () => {
    const parts: Part[] = [...p.quarters.flatMap((q) => [...q.mix, ...(q.plants ?? []), ...(q.things ?? [])]), ...p.wood.trees, ...Object.values(p.work)];
    it('asks only for what keeps to the budget', () => {
      const r = chance(7), wrong = new Set<string>();
      for (const part of parts) for (let i = 0; i < 4; i += 1) for (const f of faults(part.kind, settle(part.kind, part.how, r) as Sized & Plain, i + 1)) wrong.add(f);
      for (const m of p.marks ?? []) for (const f of faults(m.kind, { ...m.kind.base, ...m.how }, 1)) wrong.add(f);
      expect([...wrong]).toEqual([]);
    });
    it('names what there is', () => {
      expect(p.id).toBe(file);
      expect(regions.some((r) => r.id === p.region)).toBe(true);
      for (const k of p.known ?? []) expect(p.quarters.map((q) => q.name)).toContain(k.quarter);
      for (const part of parts) for (const key of Object.keys(part.how)) expect(Object.keys(part.kind.base), `${part.kind.name}.${key}`).toContain(key);
      for (const m of p.marks ?? []) for (const key of Object.keys(m.how ?? {})) expect(Object.keys(m.kind.base), `${m.kind.name}.${key}`).toContain(key);
      const inks = [p.inks, ...p.quarters.map((q) => q.inks ?? {}), ...parts.map((x) => x.inks ?? {})].flatMap((i) => Object.values(i).flat());
      for (const ink of inks) expect(ink).toMatch(/^#[0-9a-f]{6}$/i);
    });
    it('lays the same piece twice, and no house in the water or on a landmark', () => {
      const land = landOf(p), lay = (i: number, j: number) => layTile(new Stock(p), land, i, j), [i, j] = pieceAt(p, ...metresFrom(p, [p.sketch.street[0], p.sketch.street[1]]));
      let houses = 0;
      for (const [u, v] of [[0, 0], [3, -2], [-7, 5]] as const) {
        const a = lay(i + u, j + v), b = lay(i + u, j + v), plain = (t: typeof a) => t.stands.map((s) => [s.m.kind.name, s.x, s.y, s.z, s.turn, s.inks, s.seed]);
        expect(plain(a)).toEqual(plain(b)); expect(a.patches).toEqual(b.patches);
        for (const s of a.stands) { expect(land.taken(s.x, s.z)).toBe(false); if (s.m.kind.size !== 'hut') expect(land.shore(s.x, s.z)).toBeLessThan(0); }
        houses += a.stands.length;
      }
      if (p.sketch.town > 1) expect(houses).toBeGreaterThan(20);
    });
  });

  it('lays a piece anew when something is built, and on the streets of the map when it has them', () => {
    const p = PLACES.mumbai!, land = landOf(p), [x, z] = metresFrom(p, [p.sketch.street[0], p.sketch.street[1]]), [i, j] = pieceAt(p, x, z), before = layTile(new Stock(p), land, i, j), [mx, mz] = before.middle;
    const built = layTile(new Stock(p), { ...land, taken: (u, v) => Math.hypot(u - mx, v - mz) < 90 || land.taken(u, v) }, i, j);
    expect(before.stands.some((s) => Math.hypot(s.x - mx, s.z - mz) < 90)).toBe(true);
    expect(built.stands.some((s) => Math.hypot(s.x - mx, s.z - mz) < 90)).toBe(false);
    const streets = { to: (u: number, v: number) => [u + 40, v - 30] as const, from: (u: number, v: number) => [u - 40, v + 30] as const }, [a, b] = pieceAt(p, x, z, { ...land, streets }), tile = layTile(new Stock(p), { ...land, streets }, a, b);
    expect(Math.hypot(tile.middle[0] - ((a + 0.5) * 250 - 40), tile.middle[1] - ((b + 0.5) * 250 + 30))).toBeLessThan(1);
  });
  it('answers for every region of the game', () => {
    expect(regions.length).toBe(315);
    for (const r of regions) { const a = answerFor(r.id); expect(Object.values(PLACES)).toContain(a.place); expect(a.why).not.toBe(''); }
    for (const p of Object.values(PLACES)) if (p.speaks !== false) expect(answerFor(p.region).place.id).toBe(p.id);
    // Not a fault yet: the number is printed so that it is seen to fall.
    console.info(`${borrowing().length} of ${regions.length} regions still borrow the look of another`);
    expect(borrowing().length).toBe(regions.length - Object.values(PLACES).filter((p) => p.speaks !== false).length);
  });
  it('has one place for a region, and woods by their names', () => {
    const own = Object.values(PLACES).filter((p) => p.speaks !== false).map((p) => p.region);
    expect(new Set(own).size).toBe(own.length);
    for (const [file, w] of Object.entries(WOODS)) { expect(w.name).toBe(file); expect(w.trees.length).toBeGreaterThan(0); for (const t of w.trees) expect(Object.values(TREES)).toContain(t.kind); }
  });
});
