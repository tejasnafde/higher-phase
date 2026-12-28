import { describe, expect, it } from 'vitest';
import type { WorldState } from '../../src/shared/state';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { grainLineMap } from '../../src/shared/scenarios/grain-line-map';
import { STRETCH } from '../../src/shared/scenarios/grain-line-ids';
import { STATES } from '../../src/render/dev/states';
import { layLines, loopsAt } from '../../src/render/grounds/country';
import { layLineWorks } from '../../src/render/building';
import { Network, Way } from '../../src/render/network';
import type { Flat } from '../../src/render/place';
import type { Stand } from '../../src/render/scatter';
import { lowPlace } from '../../src/render/breach';
import { rainsNow } from '../../src/render/season';
import { FAIR, tarpsOut, weatherOf } from '../../src/render/weather';

const made = (name: string): WorldState => (STATES[name] as () => WorldState)();
const at = (name: string, progress: number): ReturnType<typeof weatherOf> => { const s = made(name); s.clock.progress = progress; return weatherOf(grainLine, s); };

describe('the weather', () => {
  it('is fair while a condition is only a forecast, or belongs to another round', () => {
    for (const name of ['harvestRain', 'flood', 'fog']) {
      const s = made(name);
      for (const c of s.conditions ?? []) c.step = null;
      // The rains of the summer come every year; nothing else does.
      if (rainsNow(grainLine, s.clock.round)) { expect(weatherOf(grainLine, s).flood).toBe(0); continue; }
      expect(weatherOf(grainLine, s)).toEqual(FAIR);
      expect(tarpsOut(grainLine, s)).toBe(false);
      const t = made(name);
      // On to a round without rains.
      t.clock.round += name === 'fog' ? 1 : 2;
      expect(weatherOf(grainLine, t)).toEqual(FAIR);
    }
  });
  it('rains in every monsoon alike, whatever the likelihoods say, and shows its strength only when it is known', () => {
    const look = (change: (s: WorldState) => void): string => JSON.stringify(Array.from({ length: 60 }, (_, i) => { const s = made('paddy'); s.clock.progress = i * 10; change(s); return weatherOf(grainLine, s); }));
    const monsoon = grainLine.conditions?.findIndex((c) => c.key === 'monsoon') ?? -1;
    const known = (weights: number[], step: number | null) => (s: WorldState): void => { s.conditions = [{ condition: monsoon, round: s.clock.round, weights: weights as never, narrowed: true, step }]; };
    const plain = look((s) => { s.conditions = []; });
    expect(look(known([1000, 0, 0], null))).toBe(plain);
    expect(look(known([0, 0, 1000], null))).toBe(plain);
    expect(look(known([1000, 0, 0], 0))).not.toBe(plain);
    const wet = JSON.parse(plain) as { rain: number; broken: number }[];
    expect(Math.max(...wet.map((w) => w.rain))).toBeGreaterThan(0.6);
    expect(wet.filter((w) => w.rain === 0).length).toBeGreaterThan(20);
    expect([0, 1, 2, 3, 4, 5].map((r) => rainsNow(grainLine, r))).toEqual([false, true, false, false, false, true]);
  });
  it('comes in spells, and the ground stays wet between them', () => {
    const all = Array.from({ length: 60 }, (_, i) => at('harvestRain', i * 10));
    expect(Math.max(...all.map((w) => w.rain))).toBeGreaterThan(0.95);
    expect(Math.min(...all.map((w) => w.rain))).toBe(0);
    expect(Math.min(...all.map((w) => w.wet))).toBeGreaterThan(0.5);
    expect(tarpsOut(grainLine, made('harvestRain'))).toBe(true);
  });
  it('closes the stretch that the sim closes, and as long', () => {
    expect(at('fog', 100)).toMatchObject({ fog: 1, fogOn: STRETCH.ludhianaAmbala });
    expect(at('fog', 460).fog).toBe(0);
    expect(at('flood', 100)).toMatchObject({ flood: 1, floodOn: STRETCH.ambalaSaharanpur });
    expect(at('flood', 460).flood).toBe(0);
  });
});

describe('a bank washed out', () => {
  it('lies clear of the loops', () => {
    for (const loops of [0, 1, 2]) for (const l of loopsAt(loops)) expect(Math.abs(l - lowPlace(loops))).toBeGreaterThan(0.15);
  });
  it('takes a piece of the line and leaves the rest', () => {
    const net = new Network(grainLineMap);
    const sleepers = (name: string): number => [...layLines(net, made(name).works?.stretches ?? []).stands.values()].reduce((n, l) => n + l.length, 0);
    const [whole, broken] = [sleepers('full'), sleepers('washout')];
    expect(broken).toBeLessThan(whole);
    expect(broken).toBeGreaterThan(whole - 30);
  });
  it('has gangs at both ends while it is repaired, and nobody when it is only marked out', () => {
    const net = new Network(grainLineMap);
    const people = (change: (s: WorldState) => void): Stand[] => { const s = made('mending'); change(s); s.works!.projects = s.works!.projects.filter((p) => p.what.kind === 'line' && grainLineMap.lineWorks[p.what.work]?.kind === 'repair'); return [...layLineWorks(s.works!, net).stands].filter(([k]) => k.startsWith('person.')).flatMap(([, l]) => l); };
    const way = new Way(net.lines[STRETCH.ambalaSaharanpur] as Flat[]);
    const low = way.at(way.length * lowPlace(grainLineMap.stretches[STRETCH.ambalaSaharanpur]?.loops ?? 0), { x: 0, z: 0 });
    const all = people(() => undefined);
    expect(all.length).toBeGreaterThanOrEqual(14);
    expect(all.every((p) => Math.hypot(p.x - low.x, p.z - low.z) < 80)).toBe(true);
    expect(people((s) => { for (const p of s.works!.projects) p.status = 'surveyed'; })).toHaveLength(0);
  });
});
