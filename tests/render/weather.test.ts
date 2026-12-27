import { describe, expect, it } from 'vitest';
import type { WorldState } from '../../src/shared/state';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { grainLineMap } from '../../src/shared/scenarios/grain-line-map';
import { STRETCH } from '../../src/shared/scenarios/grain-line-ids';
import { STATES } from '../../src/render/dev/states';
import { layLines, loopsAt } from '../../src/render/grounds/country';
import { Network } from '../../src/render/network';
import { FAIR, lowPlace, tarpsOut, weatherOf } from '../../src/render/weather';

const made = (name: string): WorldState => (STATES[name] as () => WorldState)();
const at = (name: string, progress: number): ReturnType<typeof weatherOf> => { const s = made(name); s.clock.progress = progress; return weatherOf(grainLine, s); };

describe('the weather', () => {
  it('is fair while a condition is only a forecast, or belongs to another round', () => {
    for (const name of ['harvestRain', 'flood', 'fog']) {
      const s = made(name);
      for (const c of s.conditions ?? []) c.step = null;
      expect(weatherOf(grainLine, s)).toEqual(FAIR);
      expect(tarpsOut(grainLine, s)).toBe(false);
      const t = made(name);
      t.clock.round += 1;
      expect(weatherOf(grainLine, t)).toEqual(FAIR);
    }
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
});
