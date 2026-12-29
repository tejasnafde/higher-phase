// The real scenario holds together: ids, ground, lines, catalogue. How it plays
// is tested in tests/sim/grain-line-routes.test.ts.
import { describe, expect, it } from 'vitest';
import { div, fx, sum, type Fixed } from '../../src/shared/fixed';
import { buildingCells, checkBuilding, occupantsOf, plotAt, terrainAt, tightestStretch, trackCells, validSpots } from '../../src/shared/ground';
import type { TrackId } from '../../src/shared/ids';
import { findScenario } from '../../src/shared/scenarios';
import { openingState } from '../../src/shared/opening';
import { grainLine as s } from '../../src/shared/scenarios/grain-line';
import { BUILDING, GOOD, GROUND, GROUP, LINE_WORK, SEAT } from '../../src/shared/scenarios/grain-line-ids';
import { createSim } from '../../src/sim/clock';
import { TERRAIN } from '../../src/shared/works';

const map = s.map!;
const state = openingState(s, 1, []);

function walk(value: unknown, visit: (key: string, value: unknown) => void): void {
  if (value === null || typeof value !== 'object') return;
  for (const [key, inner] of Object.entries(value)) { visit(key, inner); walk(inner, visit); }
}

describe('the grain line', () => {
  it('is plain data with whole numbers, and opens to plain data', () => {
    for (const data of [s, state]) {
      expect(JSON.parse(JSON.stringify(data))).toEqual(data);
      walk(data, (key, v) => { if (typeof v === 'number') expect(Number.isSafeInteger(v), key).toBe(true); });
    }
  });

  it('uses the index of each row as its id, and names only rows that exist', () => {
    const lists = {
      seat: s.seats, region: s.regions, site: s.sites, good: s.goods, process: s.processes, skill: s.skills, group: s.groups, path: s.paths,
      service: s.services, technique: s.techniques, kitType: s.kitTypes, stock: s.stocks, ground: map.grounds, plot: map.plots, stretch: map.stretches,
      type: map.buildingTypes, work: map.lineWorks,
    };
    for (const list of [...Object.values(lists), s.orders]) (list as { id: number }[]).forEach((row, i) => expect(row.id).toBe(i));
    walk(s, (key, v) => {
      const list = lists[key as keyof typeof lists];
      if (list && typeof v === 'number') expect(list[v], `${key} ${v}`).toBeDefined();
    });
  });

  it('draws every ground as a full rectangle of known letters, with plots that stay inside and apart', () => {
    for (const g of map.grounds) {
      expect(g.rows).toHaveLength(20);
      for (const row of g.rows) { expect(row).toHaveLength(32); expect([...row].every((c) => c in TERRAIN)).toBe(true); }
      const seen = new Set<string>();
      for (const p of map.plots.filter((x) => x.ground === g.id)) {
        expect(s.sites[p.site]!.region, p.key).toBe(g.region);
        for (let y = p.y; y < p.y + p.d; y += 1) for (let x = p.x; x < p.x + p.w; x += 1) {
          expect(terrainAt(g, x, y), `${p.key} ${x},${y}`).not.toBeNull();
          expect(['water', 'line', 'canal', 'built', 'road']).not.toContain(terrainAt(g, x, y));
          expect(seen.has(`${x},${y}`), p.key).toBe(false);
          seen.add(`${x},${y}`);
        }
      }
    }
  });

  it('opens with buildings and sidings that lie in plots and apart from one another', () => {
    const works = state.works!;
    const cells = [
      ...works.buildings.flatMap((b) => buildingCells(map.buildingTypes[b.type]!, b.spot).map((c) => ({ g: b.spot.ground, c }))),
      ...works.tracks.flatMap((t) => trackCells(t.spot).map((c) => ({ g: t.spot.ground, c }))),
    ];
    for (const { g, c } of cells) expect(plotAt(s, g, c.x, c.y)).not.toBeNull();
    const filled = map.grounds.reduce((n, g) => n + occupantsOf(s, works, g.id).filter((o) => o !== null).length, 0);
    expect(filled).toBe(cells.length);
  });

  it('has somewhere to put everything that can be built', () => {
    const world = structuredClone(state);
    world.works!.tracks.push({ id: 2 as TrackId, work: LINE_WORK.siding, spot: { ground: GROUND.plain, x: 10, y: 10, turn: 0, length: 7 }, builtRound: 1 });
    for (const type of map.buildingTypes.filter((t) => t.buildable)) {
      const spots = map.grounds.flatMap((g) => validSpots(s, world, s.regions[g.region]!.seat, type.id, g.id));
      expect(spots.length, type.key).toBeGreaterThan(0);
      expect(type.stages.length, type.key).toBeGreaterThan(0);
    }
    expect(checkBuilding(s, world, SEAT.plain, BUILDING.openPlinth, { ground: GROUND.plain, x: 10, y: 11, turn: 0 })).toEqual([{ kind: 'unknown' }]);
  });

  it('gives a building with a card a site that can take that card into use', () => {
    for (const type of map.buildingTypes) {
      if (type.technique === null || !type.buildable) continue;
      const sites = s.sites.filter((x) => type.siteKinds.includes(x.kind) && x.techniques.includes(type.technique!));
      expect(sites.length, type.key).toBeGreaterThan(0);
      expect(type.kit?.count, type.key).toBe(s.techniques[type.technique]!.kits.count);
    }
  });

  it('gives every path what its tightest stretch carries, with stretches that meet', () => {
    for (const path of s.paths) {
      expect(tightestStretch(s, state.works!.stretches, path.id)?.slots, path.key).toBe(path.freightSlots);
      const along = map.stretches.filter((x) => x.path === path.id);
      along.slice(1).forEach((x, i) => expect(x.at[0]).toEqual(along[i]!.at[1]));
    }
    // Stated lengths: Dadri to Rewari 127, and 1,504 km for the whole western line (docs/research/09, section 2).
    expect(map.stretches.reduce((n, x) => n + (x.km ?? 0), 0)).toBe(1504);
  });

  it('runs every service end to end, and covers every household\'s cooking', () => {
    for (const service of s.services) {
      const end = service.route.reduce((at, p) => { const [a, b] = s.paths[p]!.ends; expect([a, b]).toContain(at); return at === a ? b : a; }, service.from);
      expect(end, service.key).toBe(service.to);
    }
    for (const region of s.regions) {
      const groups = s.groups.filter((g) => g.region === region.id);
      const cooked = sum(groups.flatMap((g) => g.week.filter((l) => l.kind === 'household' && l.process !== null).map((l) => l.shifts)));
      const eaten = sum(groups.flatMap((g) => g.needs.filter((n) => n.good === GOOD.meals).map((n) => n.perRound)));
      const local = s.sites.some((x) => x.region === region.id && x.kind === 'homes');
      expect(cooked).toBe(local ? (eaten * 1.5) as Fixed : 0);
    }
  });

  it('puts the longest weeks on two groups of women', () => {
    const week = (g: number, sex: 'women' | 'men') => div(sum(s.groups[g]!.week.filter((l) => l.sex === sex).map((l) => l.shifts)), s.groups[g]!.crews[sex]);
    const all = s.groups.flatMap((g) => (['women', 'men'] as const).map((sex) => ({ g: g.id, sex, week: week(g.id, sex) }))).sort((a, b) => b.week - a.week);
    expect(all.slice(0, 2)).toEqual([{ g: GROUP.settlement, sex: 'women', week: fx(14) }, { g: GROUP.labourers, sex: 'women', week: fx(12) }]);
  });

  it('is on the menu, in its second version', () => {
    expect(findScenario('grainLine')).toBe(s);
    expect(s.version).toBe(2);
  });

  it('can be opened and stepped by the sim as it is', () => {
    const sim = createSim(s, 3);
    for (let i = 0; i < 40; i += 1) {
      const { round, stage } = sim.state.clock;
      sim.step(sim.state.seats.map((x) => ({ seat: x.id, round, type: 'ready' as const, stage })));
    }
    expect(sim.state.clock.round).toBeGreaterThan(2);
  });
});
