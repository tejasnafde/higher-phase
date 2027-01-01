// Two hundred grounds of each kind, looked at as somebody would who has to play
// on them: is there room, can one get there, is there something to decide.
import { describe, expect, it } from 'vitest';
import { DEEP, generateGround, PROFILES, WIDE, type MadeGround } from '../../src/ground';
import { validSpots } from '../../src/shared/ground';
import type { GroundId, GroupId, PathId, RegionId } from '../../src/shared/ids';
import { BUILDING } from '../../src/shared/scenarios/grain-line-ids';
import { TERRAIN } from '../../src/shared/works';
import { layRailhead, placeIn, stand, worldOf, WORKS } from './world';

// All 200 on GitHub; 40 on a desk, where the full run takes minutes.
const SEEDS = (globalThis as { process?: { env: Record<string, string | undefined> } }).process?.env.CI ? 200 : 40;
const kinds = Object.values(PROFILES);
const letter = (m: MadeGround, x: number, y: number): string => m.ground.rows[y]?.[x] ?? '';
const WAYS = [[1, 0], [0, 1], [-1, 0], [0, -1]] as const;
const key = (x: number, y: number): number => y * WIDE + x;

/** Every road cell one can get to from the first, going over the line where a road goes on behind it. */
function netOf(m: MadeGround): Set<number> {
  const start = m.ground.rows.flatMap((r, y) => (r.includes('r') ? [key(r.indexOf('r'), y)] : []))[0]!;
  const seen = new Set([start]);
  for (const i of seen) for (const [dx, dy] of WAYS) {
    let [x, y] = [(i % WIDE) + dx, Math.floor(i / WIDE) + dy];
    if (letter(m, x, y) === 'l') { x += dx; y += dy; }
    if (letter(m, x, y) === 'r') seen.add(key(x, y));
  }
  return seen;
}
/** Steps on foot from the roads, not through water and not over the track. */
function walkFrom(m: MadeGround, roads: ReadonlySet<number>): Map<number, number> {
  const off = new Map([...roads].map((i) => [i, 0]));
  for (const [i, n] of off) for (const [dx, dy] of WAYS) {
    const [x, y] = [(i % WIDE) + dx, Math.floor(i / WIDE) + dy];
    if (letter(m, x, y) !== '' && !'wkl'.includes(letter(m, x, y)) && !off.has(key(x, y))) off.set(key(x, y), n + 1);
  }
  return off;
}

describe.each(kinds)('$name', (profile) => {
  const all = Array.from({ length: SEEDS }, (_, seed) => seed);
  const made = new Map<number, MadeGround>();
  const ground = (seed: number): MadeGround => { const m = made.get(seed) ?? generateGround(profile, seed); made.set(seed, m); return m; };
  /** Seeds for which something is wrong, with what it is, so that a failure can be looked at. */
  const wrong = (test: (m: MadeGround) => string | null): string[] => all.flatMap((seed) => { const say = test(ground(seed)); return say === null ? [] : [`${seed}: ${say}`]; });

  it('is written like the grounds drawn by hand', () => {
    expect(wrong((m) => {
      const { rows } = m.ground;
      if (rows.length !== DEEP || rows.some((r) => r.length !== WIDE || [...r].some((c) => TERRAIN[c] === undefined))) return 'rows';
      if (profile.rail !== rows.some((r) => r.includes('l'))) return 'railway';
      if (m.stretches.length !== (profile.rail ? 2 : 0)) return 'stretches';
      if (!rows.some((r) => /[wk]/.test(r))) return 'no water';
      return null;
    })).toEqual([]);
  });

  it('has plots that lie on the ground, on land, and nowhere over each other', () => {
    expect(wrong((m) => {
      const held = new Set<number>();
      for (const [n, p] of m.plots.entries()) {
        if (p.id !== n || !m.places.some((k) => k.site === p.site)) return `plot ${n} has no number or no place`;
        for (let y = p.y; y < p.y + p.d; y += 1) for (let x = p.x; x < p.x + p.w; x += 1) {
          if (!'.fcy'.includes(letter(m, x, y) || '-')) return `plot ${n} on '${letter(m, x, y)}' at ${x}, ${y}`;
          if (held.has(key(x, y))) return `plot ${n} over another at ${x}, ${y}`;
          held.add(key(x, y));
        }
      }
      return new Set(m.plots.map((p) => p.name)).size === m.plots.length ? null : 'two plots of one name';
    })).toEqual([]);
  });

  it('can be got about in: one net of roads, and every place and plot on it', () => {
    expect(wrong((m) => {
      const net = netOf(m);
      const roads = m.ground.rows.reduce((n, r) => n + [...r].filter((c) => c === 'r').length, 0);
      if (net.size !== roads) return `${roads - net.size} cells of road apart from the rest`;
      const off = walkFrom(m, net);
      const least = (cells: readonly { x: number; y: number }[]): number => Math.min(...cells.map((c) => off.get(key(c.x, c.y)) ?? 999));
      const plot = m.plots.find((p) => least(Array.from({ length: p.w * p.d }, (_, i) => ({ x: p.x + (i % p.w), y: p.y + Math.floor(i / p.w) }))) > 2);
      if (plot) return `no road to ${plot.name}`;
      // The station is the line itself: one steps on to it from beside it.
      const place = m.places.find((k) => k.cells.length > 0 && least(k.key === 'station' ? k.cells.flatMap((c) => WAYS.map(([x, y]) => ({ x: c.x + x, y: c.y + y }))) : k.cells) > 8);
      return place ? `no road to ${place.name}` : null;
    })).toEqual([]);
  });

  it('has room for three large works of different needs at once, and for a railhead with its siding', () => {
    expect(wrong((m) => {
      const w = worldOf(m);
      if (profile.rail) {
        const head = layRailhead(w);
        if (!head) return 'no room for a siding and a railhead';
        stand(w, BUILDING.railhead, head);
        // One or the other: the works by the track wants the same land, and that is a choice to be made.
        w.state.works!.buildings.pop();
        w.state.works!.tracks.pop();
      }
      // A council may begin with any of the three, so one order in which all stand is enough.
      const { line, water, road } = WORKS;
      const orders = [[line, water, road], [line, road, water], [water, line, road], [water, road, line], [road, line, water], [road, water, line]];
      const all = orders.some((order) => {
        w.state.works!.buildings.length = 0;
        return order.every((type) => { const spot = placeIn(w, type); if (spot) stand(w, type, spot); return spot !== null; });
      });
      if (!all) return 'no room for the three together';
      return null;
    })).toEqual([]);
  });

  it('makes a council choose between two places for the same homes, each with its price', () => {
    expect(wrong((m) => {
      if (m.dilemmas.length === 0) return 'nothing to decide';
      const w = worldOf(m);
      for (const { near, free } of m.dilemmas) {
        if (near.price === 'none' || (free && free.away < near.away + 3)) return 'the free land is as near as the dear';
        for (const o of free ? [near, free] : [near]) if (!placeIn(w, WORKS.homes, m.plots.filter((p) => o.x >= p.x && o.y >= p.y && o.x + o.w <= p.x + p.w && o.y + o.d <= p.y + p.d))) return `no homes can stand on the ${o.price} land`;
      }
      return m.dilemmas.length > 1 || m.dilemmas[0]!.free ? null : 'one place is no choice';
    })).toEqual([]);
  });

  it('left the worst land to the poorest and the best to those who gave the orders', () => {
    // Of a hundred homes, how many stand where the water comes, beside the track, downwind of the works or on a slope.
    // Taken over all seeds: a town may be kind by chance, a kind of town is not.
    const burdened = (mark: string): number => {
      let [bad, n] = [0, 0];
      for (const seed of all) {
        const m = ground(seed);
        const { height, marks, flood } = m.survey;
        const of = (test: (x: number, y: number) => boolean): [number, number][] => marks.flatMap((r, y) => [...r].flatMap((_, x): [number, number][] => (test(x, y) ? [[x, y]] : [])));
        const line = of((x, y) => letter(m, x, y) === 'l');
        const foul = of((x, y) => 'mtq'.includes(marks[y]![x]!));
        for (const [x, y] of of((a, b) => marks[b]![a] === mark && letter(m, a, b) === 'h')) {
          const steps = ([a, b]: readonly [number, number]): number => Math.abs(a - x) + Math.abs(b - y);
          const source = foul.reduce((a, b) => (steps(b) < steps(a) ? b : a), foul[0]!);
          const smoke = steps(source) <= 8 && (x - source[0]) * profile.wind[0] + (y - source[1]) * profile.wind[1] > 0;
          // In a narrow valley everybody lives on a slope.
          const slope = profile.terrain !== 'valley' && WAYS.some(([a, b]) => x + a >= 0 && x + a < WIDE && y + b >= 0 && y + b < DEEP && Math.abs(height[key(x + a, y + b)]! - height[key(x, y)]!) >= 45);
          if (flood[key(x, y)] === 1 || line.some((c) => steps(c) <= 2) || smoke || slope) bad += 1;
          n += 1;
        }
      }
      return (bad * 100) / Math.max(1, n);
    };
    expect(burdened('p')).toBeGreaterThan(burdened('g') + 15);
  });

  it('comes out the same every time, and differently from another seed', () => {
    for (const seed of [0, 7, 199]) expect(generateGround(profile, seed)).toEqual(ground(seed));
    expect(new Set(all.map((seed) => ground(seed).ground.rows.join('\n'))).size).toBe(SEEDS);
    expect(all.every((seed) => ground(seed).survey.height.every(Number.isInteger))).toBe(true);
  });

  it('is made in the time of a few frames', () => {
    const times = all.slice(0, 40).map((seed) => { const t = performance.now(); generateGround(profile, seed); return performance.now() - t; }).sort((a, b) => a - b);
    // The aim is 50 on a Mac at rest. Many agents share this one, so the quickest of forty is taken: a busy machine
    // slows most of them, and slow code slows them all. It only catches what has gone badly wrong.
    expect(times[0]).toBeLessThan(150);
  });
});

describe('a ground in a scenario', () => {
  it('takes the numbers and the corner it is given', () => {
    const where = { ground: 3 as GroundId, region: 2 as RegionId, at: { x: 500, y: -900 }, plot: 40, site: 12, stretch: 5, paths: [4 as PathId, 6 as PathId] as const, groups: { growers: 9 as GroupId, poor: 8 as GroupId } };
    const m = generateGround(PROFILES.irrigatedPlain, 1, where);
    expect([m.ground.id, m.ground.region, m.ground.at, m.plots[0]!.id, m.places[0]!.site, m.stretches.map((s) => [s.id, s.path])]).toEqual([3, 2, where.at, 40, 12, [[5, 4], [6, 6]]]);
    expect(m.plots.some((p) => p.holder.kind === 'households' && p.holder.group === 9)).toBe(true);
    expect(m.plots.some((p) => p.serves.includes(8 as GroupId))).toBe(true);
    // The land itself does not depend on where it is put.
    expect(m.ground.rows).toEqual(generateGround(PROFILES.irrigatedPlain, 1).ground.rows);
  });
  it.each(kinds)('answers validSpots on $key', (profile) => {
    const w = worldOf(generateGround(profile, 4));
    expect(validSpots(w.scenario, w.state, w.seat, WORKS.homes, 0 as GroundId).length).toBeGreaterThan(20);
  });
});
