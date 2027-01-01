// The sheet of trains: where the places stand, what a round shows, and how far
// a train has come. And where a vote starts.
import { describe, expect, it } from 'vitest';
import { corridor } from '../../src/shared/scenarios/corridor';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import type { SeatId } from '../../src/shared/ids';
import { createSim } from '../../src/sim/clock';
import { CONGRESS } from '../../src/ui/dev/conditions';
import type { Game } from '../../src/ui/model';
import { comeAlong, groundOf } from '../../src/ui/views/timetable';
import { Player } from './player';

const of = (scenario: typeof grainLine): Player => new Player(scenario, createSim(scenario, 1).state, 0 as SeatId, 'timetable');

describe('the railway', () => {
  it('sets the places in a row that the main train runs along without turning', () => {
    for (const scenario of [grainLine, corridor]) {
      const g = groundOf(of(scenario).env as Game);
      const stops = scenario.services[0]!.route.flatMap((p) => scenario.paths[p]!.ends.map((r) => g.places.indexOf(r)));
      expect(g.places.indexOf(scenario.services[0]!.from)).toBe(Math.min(...stops));
      expect(g.places.indexOf(scenario.services[0]!.to)).toBe(Math.max(...stops));
      // No two lines are drawn over one another.
      for (const a of g.lines) for (const b of g.lines) if (a !== b && a.lane === b.lane) expect(a.to <= b.from || b.to <= a.from).toBe(true);
    }
  });
  it('turns to another round and back to the one that runs', () => {
    const p = of(grainLine).press('when:2');
    expect(p.text).toMatch(/Trains in round III/);
    expect(p.press('when:0').model.trainRound).toBeNull();
  });
  it('reaches every train, line and control with a controller', () => {
    const p = of(grainLine);
    for (const s of grainLine.services) { p.press(`train:${s.id}`); expect(p.text).toContain('Leaves in the'); for (const f of p.page.foci) p.to(f.id); }
  });
  it('follows a train from one end to the other while the round runs', () => {
    const p = of(grainLine);
    const env = p.env as Game;
    const live = env.state.works!.trains.find((t) => t.service === 0)!;
    const way = grainLine.services[0]!.route;
    const seen = way.flatMap((path) => grainLine.map!.stretches.filter((s) => s.path === path).map((s) => {
      const t = { ...live, status: 'running' as const, path, stretch: s.id, along: 500 as never };
      return comeAlong({ ...env, state: { ...env.state, works: { ...env.state.works!, trains: [t] } } } as Game, 0 as never);
    }));
    expect(seen).toEqual([...seen].sort((a, b) => a - b));
    expect(seen[0]).toBeGreaterThan(0);
    expect(seen[seen.length - 1]).toBeLessThan(1);
  });
});

it('a vote starts on the first proposal and not on "No change"', () => {
  for (const key of ['draftVote', 'finalVote']) {
    const c = CONGRESS.find((x) => x.key === key)!.make(0 as SeatId);
    const p = new Player(c.scenario, c.state, 0 as SeatId, 'congress');
    expect(p.page.on?.id).toMatch(/^vote:\d/);
    p.give({ type: 'navigate', direction: 'left' });
    expect(p.page.on?.id).toBe('vote:none');
  }
});
