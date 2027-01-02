import { beforeAll, describe, expect, it } from 'vitest';
import { cellOf, heightAt, isInside, KIND, kindAt, PARTS, PER_DEGREE, PLACES, type PlaceId, readGround, type RealGround, slopeAt } from '../../src/ground/real';
import coast from '../../src/ground/real/mumbai-coast.json';

// Node's own file reader, named so that the DOM-only type check lets it through.
const files: string = 'node:fs';
const grounds = {} as Record<PlaceId, RealGround>, raw = {} as Record<PlaceId, Uint8Array>;
beforeAll(async () => {
  const { readFileSync } = await import(/* @vite-ignore */ files) as { readFileSync(path: URL): Uint8Array };
  for (const id of PLACES) grounds[id] = readGround(raw[id] = readFileSync(new URL(`../../src/ground/real/${id}.ground`, import.meta.url)));
});

/** Square kilometres inside the place, of some kinds or of all. */
function area(g: RealGround, want: (kind: number) => boolean = () => true): number {
  let n = 0;
  for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) if (isInside(g, x, y) && want(kindAt(g, x, y))) n++;
  return n / 16;
}
const spot = (g: RealGround, lat: number, lon: number): { x: number; y: number } => cellOf(g, Math.round(lon * PER_DEGREE), Math.round(lat * PER_DEGREE));
const kindOn = (g: RealGround, lat: number, lon: number): number => { const c = spot(g, lat, lon); return kindAt(g, c.x, c.y); };

/** Every cell that can be reached from one point over cells that `open` lets through, side to side. */
function reach(g: RealGround, lat: number, lon: number, open: (x: number, y: number) => boolean): Set<number> {
  const from = spot(g, lat, lon), seen = new Set([from.y * g.cols + from.x]);
  for (const i of seen) {
    const x = i % g.cols, y = (i - x) / g.cols;
    for (const [a, b] of [[x - 1, y], [x + 1, y], [x, y - 1], [x, y + 1]] as const) if (a >= 0 && b >= 0 && a < g.cols && b < g.rows && open(a, b)) seen.add(b * g.cols + a);
  }
  return seen;
}

describe('the real ground of the four places', () => {
  // The districts' areas as published (see docs/open-ground/REAL-GROUND.md); Malwa is its five districts together.
  it.each([['faridabad', 741], ['rewari', 1594], ['malwa', 11_875]] as const)('%s is as large as its district', (id, published) => {
    expect(Math.abs(area(grounds[id]) / published - 1)).toBeLessThan(0.04);
  });

  it('keeps every place away from the edge of its sheet, with country drawn past the border', () => {
    for (const g of Object.values(grounds)) {
      const kinds = new Set<number>();
      for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) {
        const edge = !x || !y || x === g.cols - 1 || y === g.rows - 1;
        if (edge) { expect(isInside(g, x, y)).toBe(false); kinds.add(kindAt(g, x, y)); }
      }
      expect(kinds.size).toBeGreaterThan(1);
      expect(isInside(g, -1, 0)).toBe(false);
    }
  });

  it('puts 6 to 16 quarters on built ground inside the place', () => {
    for (const g of Object.values(grounds)) {
      expect(g.quarters.length).toBeGreaterThanOrEqual(6);
      expect(g.quarters.length).toBeLessThanOrEqual(16);
      expect(new Set(g.quarters.map((q) => q.name)).size).toBe(g.quarters.length);
      expect(new Set(g.quarters.map((q) => `${q.x} ${q.y}`)).size).toBe(g.quarters.length);
      for (const q of g.quarters) {
        const x = Math.floor(q.x / PARTS), y = Math.floor(q.y / PARTS);
        expect([q.name, isInside(g, x, y), kindAt(g, x, y)]).toEqual([q.name, true, KIND.town]);
        expect(q.people).toBeGreaterThan(10_000);
      }
    }
  });

  it('gives Mumbai its peninsula, its bays, the creek and the harbour', () => {
    const g = grounds.mumbai, { water } = KIND;
    for (const [what, lat, lon] of [['off Worli', 19.0, 72.79], ['Back Bay', 18.935, 72.814], ['the harbour', 18.93, 72.88], ['Thane Creek at Vashi', 19.065, 72.975]] as const) expect([what, kindOn(g, lat, lon)]).toEqual([what, water]);
    for (const [what, lat, lon] of [['Colaba', 18.91, 72.815], ['Malabar Hill', 18.955, 72.803], ['Elephanta', 18.962, 72.932], ['Vashi', 19.075, 73.0], ['Nhava Sheva', 18.94, 72.96]] as const) expect([what, kindOn(g, lat, lon) === water]).toEqual([what, false]);
    expect(kindOn(g, 19.22, 72.91)).toBe(KIND.trees);
    const sea = reach(g, 18.93, 72.88, (x, y) => kindAt(g, x, y) === water), head = spot(g, 19.11, 72.977);
    expect(sea.has(head.y * g.cols + head.x)).toBe(true);
    // From the tip of the city one can walk to Borivali, and Elephanta is an island.
    const dry = reach(g, 18.91, 72.815, (x, y) => kindAt(g, x, y) !== water), north = spot(g, 19.229, 72.857), isle = spot(g, 18.962, 72.932);
    expect(dry.has(north.y * g.cols + north.x)).toBe(true);
    expect(dry.has(isle.y * g.cols + isle.x)).toBe(false);
  });

  it('has the hills where they are', () => {
    const top = (g: RealGround): number => { let m = 0; for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) if (isInside(g, x, y)) m = Math.max(m, heightAt(g, x, y)); return m; };
    // Kanheri hill is 468 m; a grid of 460 m rounds it off.
    expect(top(grounds.mumbai)).toBeGreaterThan(330);
    expect(top(grounds.mumbai)).toBeLessThan(480);
    expect(top(grounds.malwa)).toBeLessThan(290);
    const steep = (g: RealGround): number => { let n = 0; for (let y = 0; y < g.rows; y++) for (let x = 0; x < g.cols; x++) if (isInside(g, x, y) && slopeAt(g, x, y) > 1) n++; return n; };
    expect(steep(grounds.mumbai)).toBeGreaterThan(1000);
    expect(steep(grounds.malwa)).toBe(0);
  });

  it('says so when a file is damaged', () => {
    const b = raw.faridabad;
    expect(() => readGround(b.slice(0, b.length - 5))).toThrow('cut short');
    expect(() => readGround(b.slice(0, 40))).toThrow('cut short');
    expect(() => readGround(Uint8Array.of(...b, 0))).toThrow('past its end');
    expect(() => readGround(Uint8Array.of(1, ...b.slice(1)))).toThrow('version 1');
  });

  it('is small and quick to read', () => {
    const size = PLACES.reduce((n, id) => n + raw[id].length, 0), start = performance.now();
    for (const id of PLACES) readGround(raw[id]);
    const took = performance.now() - start;
    expect(size).toBeLessThan(1_000_000);
    expect(took).toBeLessThan(500);
  });

  it('draws the coast of Salsette as whole steps inside its window', () => {
    const [w, s, e, n] = coast.window as [number, number, number, number];
    for (const line of coast.lines) for (let i = 0, x = 0, y = 0; i < line.length; i += 2) {
      x += line[i]!; y += line[i + 1]!;
      expect(x >= w && x <= e && y >= s && y <= n).toBe(true);
    }
    // Salsette with Bombay is one closed line: Borivali and Colaba are inside it, and Vashi and Vasai across the water are not.
    const holds = (line: number[], lat: number, lon: number): boolean => {
      let odd = false, x = line[0]!, y = line[1]!;
      for (let i = 2; i < line.length; i += 2) {
        const a = x + line[i]!, b = y + line[i + 1]!, px = lon * coast.perDegree, py = lat * coast.perDegree;
        if (b > py !== y > py && px < x + (a - x) * (py - y) / (b - y)) odd = !odd;
        x = a; y = b;
      }
      return odd && x === line[0] && y === line[1];
    };
    const isle = coast.lines.find((l) => holds(l, 19.229, 72.857))!;
    expect([[18.91, 72.815], [19.2, 72.97], [19.075, 73.0], [19.37, 72.83]].map(([lat, lon]) => holds(isle, lat!, lon!))).toEqual([true, true, false, false]);
    expect(coast.lines.every((l) => l.every(Number.isInteger))).toBe(true);
  });
});
