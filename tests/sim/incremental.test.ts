// Region-scoped incremental replay must produce the same game and the same
// observable forecast as fullReplay, including when an act's effects cross regions.
import { afterEach, describe, expect, it } from 'vitest';
import type { Scenario } from '../../src/shared/scenario';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { validSpots } from '../../src/shared/ground';
import type { WorldState } from '../../src/shared/state';
import { addStock, at, F, ONE, type Bump, type Ctx } from '../../src/sim/base';
import { groundIn } from '../../src/sim/buildings';
import { createSim } from '../../src/sim/clock';
import { fullReplay, incremental, missedIn, replay, reuse, type Replay } from '../../src/sim/planner';
import { applyPlanning } from '../../src/sim/planning';
import { madeWorld, SIZES } from '../bench/world';
import { botGame, corridor } from './helpers';
import { upland } from './upland';

afterEach(() => {
  incremental.on = true;
  reuse.on = true;
});

/** Deterministic PRNG for test act generation. */
function rng(seed: number): () => number {
  let x = seed >>> 0;
  return () => {
    x = (x + 0x6d2b79f5) >>> 0;
    let t = Math.imul(x ^ (x >>> 15), x | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 0x100000000;
  };
}

/** Semantic summary of a Replay (independent of internal run/receipt ID numbering). */
function semanticOf(r: Replay) {
  const w = r.c.w;
  const sortBy = <T>(list: readonly T[], key: (x: T) => string) => [...list].sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));
  return {
    from: r.from,
    rounds: r.rounds,
    regions: w.regions,
    sites: w.sites,
    stock: w.actual.stock,
    groups: w.groups,
    stocks: w.stocks,
    goods: w.goods,
    paths: w.paths,
    services: w.services,
    orders: w.orders,
    pledges: w.pledges,
    kits: sortBy(w.kits.map(({ id: _, ...rest }) => rest), (k) => `${k.site}:${k.kitType}:${k.status}:${k.technique ?? ''}:${k.readyRound ?? ''}:${k.way}:${k.project ?? ''}`),
    claims: w.claims,
    sentOn: w.sentOn,
    missedByYear: w.missedByYear,
    works: w.works ? {
      buildings: sortBy(w.works.buildings.map(({ id: _, ...rest }) => rest), (b) => `${b.site}:${b.type}:${b.spot.ground}:${b.spot.x}:${b.spot.y}:${b.builtRound}`),
      tracks: sortBy(w.works.tracks.map(({ id: _, ...rest }) => rest), (t) => `${t.work}:${t.spot.ground}:${t.spot.x}:${t.spot.y}:${t.builtRound}`),
      stretches: w.works.stretches,
      projects: w.works.projects,
    } : undefined,
    trace: {
      carbon: r.trace.carbon,
      missedTotal: missedIn(r.trace),
      missed: sortBy(r.trace.missed, (x) => `${x.round}:${x.region}:${x.group}:${x.good}`),
      idle: sortBy(r.trace.idle, (x) => `${x.round}:${x.region}:${x.site}:${x.process}:${x.cause.kind}`),
      loads: sortBy(r.trace.loads, (x) => `${x.round}:${x.from}:${x.to}:${x.good}:${x.short}:${x.path ?? ''}:${x.loading ?? ''}`),
      held: sortBy(r.trace.held, (x) => `${x.round}:${x.region}:${x.site}:${x.good}:${x.purpose}`),
      spare: sortBy(r.trace.spare, (x) => `${x.round}:${x.region}:${x.good}`),
      broken: sortBy(r.trace.broken, (x) => `${x.seat}`),
      stalls: sortBy(r.trace.stalls, (x) => `${x.round}:${x.project}`),
      finished: sortBy(r.trace.finished, (x) => `${x.round}:${x.project}`),
    },
  };
}

/** Plays a 16-region world with all bots for `maxRounds` rounds and returns round-end hashes. */
function playRounds(s: Scenario, seed: number, maxRounds: number, incOn: boolean): { hashes: number[]; state: WorldState } {
  incremental.on = incOn;
  reuse.on = true;
  const sim = createSim(s, seed);
  const first = s.seats[0]!.id;
  let cmds = s.seats.map((x) => ({ seat: first, round: 0, type: 'setControl' as const, target: x.id, control: 'bot' as const }));
  const hashes: number[] = [];
  while (sim.state.clock.phase !== 'ended' && sim.state.clock.round < maxRounds) {
    const r = sim.state.clock.round;
    sim.step(cmds);
    cmds = [];
    if (sim.state.clock.round !== r) hashes.push(sim.hash());
  }
  return { hashes, state: sim.state };
}

describe('region-scoped incremental replay', () => {
  it('matches fullReplay turn-by-turn across 5 seeds of the 4-region grain line', () => {
    for (const seed of [1, 2, 3, 4, 5]) {
      incremental.on = false;
      const full: number[] = [];
      botGame(grainLine, seed, (sim) => full.push(sim.hash()));
      incremental.on = true;
      const inc: number[] = [];
      botGame(grainLine, seed, (sim) => inc.push(sim.hash()));
      expect(inc, `grainLine seed ${seed}`).toEqual(full);
    }
  }, 60000);

  it.each([['corridor', corridor, 4], ['upland', upland, 4]] as const)('matches fullReplay turn-by-turn on %s', (_, s, seed) => {
    incremental.on = false;
    const full: number[] = [];
    botGame(s, seed, (sim) => full.push(sim.hash()));
    incremental.on = true;
    const inc: number[] = [];
    botGame(s, seed, (sim) => inc.push(sim.hash()));
    expect(inc).toEqual(full);
  }, 30000);

  it('matches fullReplay round-by-round on the 16-region world', () => {
    const world16 = madeWorld({ ...SIZES[16]!, links: 'ring' });
    const full = playRounds(world16, 1, 5, false);
    const inc = playRounds(world16, 1, 5, true);
    expect(inc.hashes).toEqual(full.hashes);
  }, 60000);

  it('matches fullReplay on 80 random local and cross-region acts at 16 regions', () => {
    const s = madeWorld({ ...SIZES[16]!, links: 'ring' });
    const { state } = playRounds(s, 1, 2, true);
    // Warm base cache on `state`.
    incremental.on = true;
    reuse.on = true;
    replay(state, s);

    const rand = rng(42);
    const pick = <T>(arr: readonly T[]): T => arr[Math.floor(rand() * arr.length)]!;
    const acts: { label: string; prepare?: (c: Ctx) => void; bump?: Bump | null }[] = [];

    // 1. Local stock additions & drains (including grain that ships across regions).
    for (let i = 0; i < 15; i += 1) {
      const site = Math.floor(rand() * s.sites.length);
      const good = Math.floor(rand() * s.goods.length);
      const delta = (1 + Math.floor(rand() * 8)) * ONE;
      acts.push({
        label: `addStock site=${site} good=${good}`,
        prepare: (c) => { addStock(c.w, site as never, good as never, delta); },
      });
    }
    // 2. Cross-region delivery changes (raising and cutting freight orders).
    const deliveries = state.orders.filter((o) => o.status === 'running' && o.terms.kind === 'delivery');
    for (let i = 0; i < 15 && deliveries.length > 0; i += 1) {
      const o = pick(deliveries);
      const place = Math.floor(rand() * s.length.roundsPerYear);
      const delta = (rand() < 0.5 ? -1 : 1) * (1 + Math.floor(rand() * 3)) * ONE;
      acts.push({
        label: `setOrder id=${o.id} place=${place} delta=${delta}`,
        prepare: (c) => {
          if (o.terms.kind !== 'delivery') return;
          const next = o.terms.byRound.map((n, idx) => (idx === place ? F(Math.max(0, n + delta)) : n));
          applyPlanning(c, o.giver, { type: 'setOrder', order: o.id, terms: { ...o.terms, byRound: next } });
        },
      });
    }
    // 3. Building placements across random regions.
    for (let i = 0; i < 20; i += 1) {
      const r = Math.floor(rand() * s.regions.length);
      const seat = at(state.regions, r).seat;
      const bType = pick(s.map!.buildingTypes.filter((b) => b.buildable));
      const g = groundIn({ s }, r as never);
      const spot = g !== null ? validSpots(s, state, seat, bType.id, g)[0] : undefined;
      if (spot) {
        acts.push({
          label: `placeBuilding r=${r} type=${bType.key}`,
          prepare: (c) => { applyPlanning(c, seat, { type: 'placeBuilding', building: bType.id, spot, start: true, crews: [] }); },
        });
      }
    }
    // 4. Stretch line works (loops on stretches affecting path capacity and train timing).
    const loopWork = s.map!.lineWorks.find((lw) => lw.kind === 'loop');
    if (loopWork) {
      for (let i = 0; i < 6; i += 1) {
        const stretch = pick(s.map!.stretches);
        const seat = at(state.regions, at(s.sites, stretch.site).region).seat;
        acts.push({
          label: `placeLineWork stretch=${stretch.id}`,
          prepare: (c) => { applyPlanning(c, seat, { type: 'placeLineWork', work: loopWork.id, place: { kind: 'stretch', stretch: stretch.id }, start: true, crews: [] }); },
        });
      }
    }
    // 5. Planned run changes (sowing / production cuts or raises).
    for (let i = 0; i < 10; i += 1) {
      const run = pick(state.planned.runs);
      const seat = at(state.regions, at(s.sites, run.site).region).seat;
      const factor = rand() < 0.5 ? 0 : 0.5;
      acts.push({
        label: `setRuns site=${run.site} proc=${run.process}`,
        prepare: (c) => {
          const next = run.byRound.map((n) => F(Math.floor(n * factor)));
          applyPlanning(c, seat, { type: 'setRuns', site: run.site, process: run.process, byRound: next });
        },
      });
    }
    // 6. Reserve openings/changes.
    for (let i = 0; i < 6; i += 1) {
      const site = pick(state.sites);
      const seat = at(state.regions, at(s.sites, site.id).region).seat;
      const good = pick(s.goods.filter((g) => g.lasts === 'stored')).id;
      const amount = F(rand() < 0.5 ? 0 : 2 * ONE);
      acts.push({
        label: `setReserve site=${site.id} good=${good}`,
        prepare: (c) => { applyPlanning(c, seat, { type: 'setReserve', site: site.id, good, amount, purpose: 'emergency' }); },
      });
    }
    // 7. Bumps (shifts, mastery, loading, path).
    for (let i = 0; i < 15; i += 1) {
      const kind = i % 4;
      const bump: Bump = kind === 0
        ? { kind: 'shifts', site: Math.floor(rand() * s.sites.length) as never }
        : kind === 1
          ? { kind: 'mastery', site: Math.floor(rand() * s.sites.length) as never }
          : kind === 2
            ? { kind: 'loading', region: Math.floor(rand() * s.regions.length) as never }
            : { kind: 'path', path: Math.floor(rand() * s.paths.length) as never };
      acts.push({ label: `bump ${JSON.stringify(bump)}`, bump });
    }
    // 8. Service window / priority changes (train interactions across regions).
    for (let i = 0; i < 5; i += 1) {
      const svc = pick(s.services);
      const seat = s.timetable ?? at(state.regions, svc.from).seat;
      const cur = at(state.services, svc.id);
      acts.push({
        label: `setService svc=${svc.id}`,
        prepare: (c) => { applyPlanning(c, seat, { type: 'setService', service: svc.id, runs: cur.runs, window: (cur.window + 1) % s.rules.windows.length, priority: !cur.priority }); },
      });
    }

    expect(acts.length).toBeGreaterThanOrEqual(80);
    for (const act of acts) {
      const inc = replay(state, s, act.prepare, act.bump ?? null);
      const ref = fullReplay(state, s, act.prepare, act.bump ?? null);
      expect(semanticOf(inc), act.label).toEqual(semanticOf(ref));
    }
  }, 60000);
});
