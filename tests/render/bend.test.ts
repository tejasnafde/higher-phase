import { describe, expect, it } from 'vitest';
import { generateGround, NOWHERE, PROFILES } from '../../src/ground';
import { bend } from '../../src/render/grounds/made/bend';
import { trackOf } from '../../src/render/grounds/made/line';
import { bowOf } from '../../src/render/scatter';

describe('the bend of a made ground', () => {
  for (const key of ['riverWorks', 'megacityEdge', 'andeanMine'] as const) it(`keeps ${key} in order`, () => {
    const m = generateGround(PROFILES[key], 3, NOWHERE);
    const track = trackOf(m);
    const b = bend(m, [track]);
    for (const [x, z] of track) if (x > 0 && x < 4800 && z > 0 && z < 3200) { const [p, q] = b.to(x, z); expect(Math.hypot(p - x, q - z)).toBeLessThan(1.5); }
    let most = 0;
    for (let z = -300; z < 3500; z += 70) for (let x = -300; x < 5100; x += 70) {
      const [p, q] = b.to(x, z);
      most = Math.max(most, Math.hypot(p - x, q - z));
      const [u, v] = b.from(p, q);
      expect(Math.hypot(u - x, v - z)).toBeLessThan(4);
      // What lies side by side stays side by side, and nothing is folded over.
      const [r] = b.to(x + 10, z);
      expect(r - p).toBeGreaterThan(4);
    }
    expect(most).toBeGreaterThan(35);
    for (const p of m.plots) for (const [x, z] of [[p.x, p.y], [p.x + p.w, p.y + p.d]] as const) { const [a, c] = b.to(x * 100, z * 100); expect(Math.max(Math.abs(a - x * 100), Math.abs(c - z * 100))).toBeLessThan(43); }
  });
  it('writes a bow into one number', () => {
    const code = -bowOf(-12.5, 3) - 1;
    expect((code % 512) / 4 - 64).toBeCloseTo(-12.5);
    expect(Math.floor(code / 512) / 16 - 16).toBeCloseTo(3);
  });
});
