import { describe, expect, it } from 'vitest';
import { generateGround, PROFILES } from '../../src/ground';
import { layAny } from '../../src/render/grounds/made/lay';
import { graded, Relief, type ReliefPlan } from '../../src/render/relief';

const plan = (more: Partial<ReliefPlan> = {}): ReliefPlan => ({
  x0: 0, y0: 0, x1: 6, y1: 5, cell: 100, base: (x, z) => 20 + 12 * Math.sin(x / 90) * Math.cos(z / 70), wet: () => 0, bank: 1, pads: [], ways: [], digs: [],
  skin: () => ({ colour: [0, 0, 0], share: 0, benches: 0 }), finest: () => 16, ...more,
});

describe('land with height', () => {
  it('says of every corner and of the middle of every face what the mesh has there', () => {
    const r = new Relief(plan());
    const m = r.mesh(1000, -2000);
    const y = (i: number): readonly [number, number, number] => [m.pos[i * 3]! - 1000, m.pos[i * 3 + 1]!, m.pos[i * 3 + 2]! + 2000];
    let seen = 0;
    for (let k = 0; k < m.index.length; k += 3) {
      const [a, b, c] = [y(m.index[k]!), y(m.index[k + 1]!), y(m.index[k + 2]!)];
      const mid = [0, 1, 2].map((i) => (a[i as 0]! + b[i as 0]! + c[i as 0]!) / 3) as [number, number, number];
      // A hem hangs straight down and covers no land.
      if (Math.abs((b[0] - a[0]) * (c[2] - a[2]) - (b[2] - a[2]) * (c[0] - a[0])) < 1e-6) continue;
      expect(Math.abs(r.at(mid[0], mid[2]) - mid[1])).toBeLessThan(0.01);
      seen += 1;
    }
    expect(seen).toBeGreaterThan(300);
  });
  it('is met by a ray where it is, also behind a crest', () => {
    const r = new Relief(plan());
    for (const [x, z] of [[120, 80], [333, 250], [510, 420]] as const) {
      const from = [x - 150, r.at(x, z) + 200, z + 40] as const;
      const l = Math.hypot(150, 200, 40);
      const to = [150 / l, -200 / l, -40 / l] as const;
      const t = r.meet(from, to, 600);
      expect(t).not.toBeNull();
      const [px, py, pz] = [from[0] + to[0] * t!, from[1] + to[1] * t!, from[2] + to[2] * t!];
      expect(Math.abs(r.at(px, pz) - py)).toBeLessThan(0.05);
      expect(t!).toBeLessThanOrEqual(l + 0.01);
    }
    expect(r.meet([100, 90, 100], [1, 0.2, 0], 400)).toBeNull();
  });
  it('is level on a plot and climbs no steeper on a way than it may', () => {
    const r = new Relief(plan({ pads: [{ rect: { x0: 200, z0: 100, x1: 400, z1: 300 }, y: 22, soft: 40 }] }));
    for (let x = 200; x <= 400; x += 20) for (let z = 100; z <= 300; z += 20) expect(r.at(x, z)).toBeCloseTo(22, 3);
    const land = Array.from({ length: 200 }, (_, i) => 30 * Math.sin(i / 9));
    const y = graded(land, 10, 4, 0.05, new Map([[100, 5]]), (i) => (i > 40 && i < 46 ? 25 : -Infinity));
    for (let i = 1; i < y.length; i += 1) expect(Math.abs(y[i]! - y[i - 1]!)).toBeLessThanOrEqual(0.5 + 1e-9);
    for (let i = 41; i < 46; i += 1) expect(y[i]!).toBeGreaterThanOrEqual(25);
  });
});

describe.each(['andeanMine', 'riverWorks', 'savannaRailTown', 'islandChips'] as const)('the land of %s', (key) => {
  const made = generateGround(PROFILES[key], 3);
  const { high, layout, wide } = layAny(made);
  it('is level where one builds, and dry', () => {
    for (const p of made.plots) {
      const x = (p.x + p.w / 2) * 100; const z = (p.y + p.d / 2) * 100;
      const y = high.relief.at(x, z);
      expect(y).toBeGreaterThan(0.5);
      let most = 0;
      for (let a = 0.1; a < 1; a += 0.2) for (let b = 0.1; b < 1; b += 0.2) { const [px, pz] = [(p.x + p.w * a) * 100, (p.y + p.d * b) * 100]; if (wide.wet(px, pz) < 0.06) most = Math.max(most, Math.abs(high.relief.at(px, pz) - y)); }
      // The shoulder of a road or of the track may reach over its edge.
      expect(most, `${p.x},${p.y}`).toBeLessThan(3);
    }
  });
  it('carries its track gently and its things on its surface', () => {
    for (let i = 1; i < high.track.length; i += 1) expect(Math.abs(high.track[i]! - high.track[i - 1]!) / 12).toBeLessThan(0.05);
    const { ox, oz } = layout.hills!;
    for (const [name, list] of layout.stands) if (name.startsWith('tree')) for (const s of list.slice(0, 200)) expect(Math.abs(s.y! - high.relief.at(s.x - ox, s.z - oz)), name).toBeLessThan(0.5);
  });
});
