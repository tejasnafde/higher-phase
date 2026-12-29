// The made-up worlds hold together, and the smallest is the grain line itself.
import { describe, expect, it } from 'vitest';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { createSim } from '../../src/sim/clock';
import { madeWorld, SIZES } from './world';

function walk(value: unknown, visit: (key: string, value: unknown) => void): void {
  if (value === null || typeof value !== 'object') return;
  for (const [key, inner] of Object.entries(value)) { visit(key, inner); walk(inner, visit); }
}
const plain = (x: unknown) => JSON.parse(JSON.stringify(x)) as Record<string, unknown>;

describe('the made-up worlds', () => {
  it('begin with the grain line, unchanged but for its name', () => {
    const { key: _k, title: _t, ...rest } = plain(madeWorld(SIZES[4]!));
    const { key: _k2, title: _t2, ...real } = plain(grainLine);
    expect(rest).toEqual(real);
  });

  it.each(Object.keys(SIZES))('of %s regions use each index as its id and name only rows that exist', (size) => {
    const s = madeWorld(SIZES[size]!);
    const map = s.map!;
    const lists: Record<string, { id: number }[]> = {
      seat: s.seats, region: s.regions, site: s.sites, good: s.goods, process: s.processes, group: s.groups, path: s.paths, service: s.services,
      stock: s.stocks, ground: map.grounds, plot: map.plots, stretch: map.stretches, giver: s.seats, recipient: s.seats, claim: s.claims,
    };
    for (const list of [...Object.values(lists), s.orders]) list.forEach((row, i) => expect(row.id).toBe(i));
    walk(s, (key, v) => {
      if (typeof v !== 'number') return;
      expect(Number.isSafeInteger(v), key).toBe(true);
      if (lists[key]) expect(lists[key]![v], `${key} ${v}`).toBeDefined();
    });
    for (const r of s.regions) expect(s.seats[r.seat]!.regions).toContain(r.id);
    for (const v of s.services) {
      const end = v.route.reduce((at, p) => { const [a, b] = s.paths[p]!.ends; expect([a, b]).toContain(at); return at === a ? b : a; }, v.from);
      expect(end, v.key).toBe(v.to);
    }
    expect(plain(s)).toEqual(plain(madeWorld(SIZES[size]!)));
  });

  it('play: a world of 16 regions runs two rounds, and twice the same', () => {
    const s = madeWorld(SIZES[16]!);
    const run = () => {
      const sim = createSim(s, 1);
      for (let i = 0; i < 4 && sim.state.clock.round < 2; i += 1) sim.step(s.seats.map((x) => ({ seat: x.id, round: sim.state.clock.round, type: 'ready' as const, stage: sim.state.clock.stage })));
      return sim;
    };
    const a = run();
    expect(a.state.clock.round).toBe(2);
    // The extra economy feeds and supplies its own people: what is short is what the grain line is short of.
    expect(a.state.groups.filter((g) => g.id >= 40 && g.missed.some((m) => m.good !== 1))).toEqual([]);
    expect(a.hash()).toBe(run().hash());
  });
});
