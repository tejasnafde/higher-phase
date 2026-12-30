import { describe, expect, it } from 'vitest';
import { burns, Glow } from '../../src/render/lamps';

const at = (g: Glow, x: number, z: number): number => g.data[Math.floor((z - g.area.z0) / 3) * g.w + Math.floor((x - g.area.x0) / 3)] ?? -1;
describe('lamplight', () => {
  it('is brightest under the lamp and gone at its reach', () => {
    const g = new Glow({ x0: 0, z0: 0, x1: 300, z1: 200 }).stand('power.poleConcrete', [{ x: 150, z: 100 }]);
    expect(at(g, 150, 100)).toBeGreaterThan(180);
    expect(at(g, 160, 100)).toBeLessThan(at(g, 153, 100));
    expect(at(g, 175, 100)).toBe(0);
  });
  it('never runs over where lamps stand close, and is dark at the edge of its picture', () => {
    const g = new Glow({ x0: 0, z0: 0, x1: 90, z1: 90 });
    for (let i = 0; i < 40; i += 1) g.lamp(45, 45, 60, 0.9);
    expect(at(g, 45, 45)).toBeLessThanOrEqual(255);
    expect(at(g, 45, 45)).toBeGreaterThan(250);
    for (let i = 0; i < g.w; i += 1) { expect(g.data[i]).toBe(0); expect(g.data[i * g.w]).toBe(0); }
  });
  it('lies round a house that has windows and not round a tree', () => {
    expect(burns('home.panel')).toBe(true);
    expect(burns('tree.birch')).toBe(false);
    const g = new Glow({ x0: 0, z0: 0, x1: 300, z1: 200 }).stand('tree.birch', [{ x: 100, z: 100 }]).stand('home.panel', [{ x: 150, z: 100, turn: 90 }]);
    expect(at(g, 100, 100)).toBe(0);
    expect(at(g, 150, 100)).toBeGreaterThan(0);
  });
});
