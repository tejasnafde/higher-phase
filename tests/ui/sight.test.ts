// Colours that stand for different things stay apart for the eye that does not
// see red, green or blue as most do. Machado, Oliveira and Fernandes 2009, full
// strength; the distance is CIEDE2000. Under 10 two colours are easily mixed up.
import { describe, expect, it } from 'vitest';
import marks from '../../src/render/marks.ts?raw';
import overlays from '../../src/render/overlays.ts?raw';
import { COLOURS } from '../../src/ui/colours';

type V = readonly [number, number, number];
const EYES: Record<string, readonly V[]> = {
  usual: [[1, 0, 0], [0, 1, 0], [0, 0, 1]],
  'red-blind': [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]],
  'green-blind': [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]],
  'blue-blind': [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]],
};
const at = (m: readonly V[], c: V): V => m.map((r) => r[0] * c[0] + r[1] * c[1] + r[2] * c[2]) as unknown as V;
const linear = (hex: string): V => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255).map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4)) as unknown as V;
function lab(c: V): V {
  const [x, y, z] = at([[0.4124 / 0.95047, 0.3576 / 0.95047, 0.1805 / 0.95047], [0.2126, 0.7152, 0.0722], [0.0193 / 1.08883, 0.1192 / 1.08883, 0.9505 / 1.08883]], c).map((t) => (t > 0.008856 ? Math.cbrt(t) : 7.787 * t + 16 / 116)) as unknown as V;
  return [116 * y - 16, 500 * (x - y), 200 * (y - z)];
}
const rad = Math.PI / 180;
function apart([L1, p1, b1]: V, [L2, p2, b2]: V): number {
  const seventh = (c: number): number => Math.sqrt(c ** 7 / (c ** 7 + 25 ** 7));
  const g = 1.5 - 0.5 * seventh((Math.hypot(p1, b1) + Math.hypot(p2, b2)) / 2);
  const [a1, a2] = [p1 * g, p2 * g];
  const [c1, c2] = [Math.hypot(a1, b1), Math.hypot(a2, b2)];
  const turn = (a: number, b: number): number => (Math.atan2(b, a) / rad + 360) % 360;
  const [h1, h2] = [turn(a1, b1), turn(a2, b2)];
  const dH = 2 * Math.sqrt(c1 * c2) * Math.sin(((((h2 - h1 + 540) % 360) - 180) / 2) * rad);
  const [L, c] = [(L1 + L2) / 2, (c1 + c2) / 2];
  const h = Math.abs(h1 - h2) <= 180 ? (h1 + h2) / 2 : ((h1 + h2 + 360) / 2) % 360;
  const t = 1 - 0.17 * Math.cos((h - 30) * rad) + 0.24 * Math.cos(2 * h * rad) + 0.32 * Math.cos((3 * h + 6) * rad) - 0.2 * Math.cos((4 * h - 63) * rad);
  const l = (L2 - L1) / (1 + (0.015 * (L - 50) ** 2) / Math.sqrt(20 + (L - 50) ** 2));
  const s = (c2 - c1) / (1 + 0.045 * c);
  const k = dH / (1 + 0.015 * c * t);
  return Math.sqrt(l * l + s * s + k * k - 2 * seventh(c) * Math.sin(60 * Math.exp(-(((h - 275) / 25) ** 2)) * rad) * s * k);
}
const seen = (eye: string, hex: string): V => lab(at(EYES[eye]!, linear(hex)).map((c) => Math.min(1, Math.max(0, c))) as unknown as V);
const inksOf = (source: string): Record<string, string> => Object.fromEntries([...source.matchAll(/^const ([A-Z]+) = colour\('(#[0-9a-f]{6})'\);/gm)].map((m) => [m[1]!, m[2]!]));

describe('colours that mean different things', () => {
  it('are measured rightly', () => {
    // A pair from the table of Sharma, Wu and Dalal 2005.
    expect(apart([50, 2.6772, -79.7751], [50, 0, -82.7485])).toBeCloseTo(2.0425, 3);
  });
  const { red, sound, ink, lamp } = COLOURS;
  for (const [where, inks] of Object.entries({ 'the interface': { red, sound, ink, lamp }, 'the marks on the map': inksOf(marks), 'the overlays of the map': inksOf(overlays) })) {
    for (const eye of Object.keys(EYES)) it(`${where}, ${eye}`, () => {
      const all = Object.entries(inks);
      expect(all.length).toBeGreaterThan(3);
      for (const [n, [a, x]] of all.entries()) for (const [b, y] of all.slice(n + 1)) {
        // Cream and paper are both the light ground of a mark.
        if (a === 'CREAM' && b === 'PAPER') continue;
        expect(apart(seen(eye, x), seen(eye, y)), `${a} and ${b}`).toBeGreaterThan(12);
      }
    });
  }
});
