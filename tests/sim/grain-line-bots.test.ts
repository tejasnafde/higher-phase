// Four bots on the grain line: they build, they keep to one new project a
// round, and the game is the same one across a restore at any turn.
import { describe, expect, it } from 'vitest';
import type { SimEvent } from '../../src/shared/events';
import { fx } from '../../src/shared/fixed';
import type { Command } from '../../src/shared/commands';
import { botCommands } from '../../src/sim/bots';
import { createSim } from '../../src/sim/clock';
import { BUILDING, grainLine as s, GROUND, GROUP, SEAT } from './ground';
import { botGame, ready } from './helpers';
import { checkWorld } from './invariants';

describe('four bots on the grain line', () => {
  const hashes: number[] = [];
  const placed = new Map<string, number>();
  const { sim, events } = botGame(s, 1, (now, seen: SimEvent[]) => {
    checkWorld(now.state);
    hashes.push(now.hash());
    let { round } = now.state.clock;
    if (seen.some((e) => e.type === 'roundAdvanced')) round -= 1;
    for (const e of seen) if (e.type === 'projectPlaced') placed.set(`${round}:${e.seat}`, (placed.get(`${round}:${e.seat}`) ?? 0) + 1);
  });

  it('finish the game, with every command worked, and build at least two things each', () => {
    // They feed everyone and shorten the weeks, and lose on the water table: no bot changes what is sown.
    expect(sim.state.end?.round).toBe(15);
    expect(s.win.conditions.filter((_, i) => !sim.state.verdict.win[i]!.holds).map((x) => x.kind)).toEqual(['insideLimits']);
    expect(events.filter((e) => e.type === 'commandRefused')).toEqual([]);
    const by = new Map(events.flatMap((e) => (e.type === 'projectPlaced' ? [[e.project, e.seat] as const] : [])));
    const done = s.seats.map((x) => events.filter((e) => e.type === 'constructionCompleted' && by.get(e.project) === x.id).length);
    for (const n of done) expect(n).toBeGreaterThanOrEqual(2);
  });

  it('begin at most one new project a round each, and put the kit on one that waits for it', () => {
    expect(Math.max(...placed.values())).toBe(1);
    expect(events.some((e) => e.type === 'techniqueInUse')).toBe(true);
    expect(sim.state.kits.some((k) => k.status === 'inUse' && k.project !== undefined)).toBe(true);
  });

  it('play the same game when every turn is thrown away and restored', () => {
    const other = createSim(s, 1);
    const again = hashes.map((_, i) => {
      const fresh = createSim(s, 77);
      fresh.restore(other.snapshot());
      fresh.step(i === 0 ? s.seats.map((x): Command => ({ seat: SEAT.plain, round: 0, type: 'setControl', target: x.id, control: 'bot' })) : []);
      other.restore(fresh.snapshot());
      return other.hash();
    });
    expect(again).toEqual(hashes);
  });

  it('start nothing in a seat they only hold', () => {
    const held = createSim(s, 1);
    held.step(s.seats.map((x): Command => ({ seat: SEAT.plain, round: 0, type: 'setControl', target: x.id, control: 'botHolding' })));
    for (const x of s.seats) expect(botCommands(held.state, s, x.id).filter((c) => c.type !== 'ready')).toEqual([]);
  });
});

it('a restore in the middle of a project and of a train\'s run changes nothing', () => {
  const a = createSim(s, 5);
  let b = createSim(s, 5);
  let midway = 0;
  // The common kitchen takes two rounds before its kit; nobody says ready while trains run, so they run by the clock.
  const place: Command = {
    seat: SEAT.harbour, round: 0, type: 'placeBuilding', building: BUILDING.commonKitchen, spot: { ground: GROUND.harbour, x: 12, y: 3, turn: 0 }, start: true,
    crews: [{ group: GROUP.settlement, sex: 'men', shifts: fx(6) }],
  };
  for (let i = 0; i < 1500; i += 1) {
    const commands = i === 0 ? [place] : a.state.clock.phase === 'dispatch' ? [] : ready(a);
    a.step(commands);
    b.step(commands);
    if (i % 10 !== 0) continue;
    const works = b.state.works!;
    if (works.projects.some((p) => p.used.length > 0) && works.trains.some((t) => t.status === 'running')) midway += 1;
    const fresh = createSim(s, 77);
    fresh.restore(b.snapshot());
    b = fresh;
    expect(b.hash()).toBe(a.hash());
  }
  expect(a.state.clock.round).toBeGreaterThan(0);
  expect(midway).toBeGreaterThan(0);
});
