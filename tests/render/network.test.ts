import { describe, expect, it } from 'vitest';
import { fx, FIXED_ONE } from '../../src/shared/fixed';
import { openingState } from '../../src/shared/opening';
import { grainLine } from '../../src/shared/scenarios/grain-line';
import { grainLineMap } from '../../src/shared/scenarios/grain-line-map';
import { SEAT } from '../../src/shared/scenarios/grain-line-ids';
import type { GroundDef, StretchState } from '../../src/shared/works';
import { groundRect } from '../../src/render/place';
import { eased, headOf, Network, Way, type Journey } from '../../src/render/network';

const net = new Network(grainLineMap);
const works = openingState(grainLine, 1, [SEAT.plain]).works;
const stretches = works?.stretches ?? [];
const sidings = (works?.tracks ?? []).map((t) => t.spot);
const LONG = 620;
const journeyOf = (key: string, tracks: readonly StretchState[] = stretches, berths: [number, number] = [1, 1]): Journey => {
  const service = grainLine.services.find((s) => s.key === key);
  const j = service && net.journey(service, service.route, LONG, tracks, berths, sidings);
  if (!j) throw new Error(key);
  return j;
};
const keys = grainLine.services.map((s) => s.key);

describe('a way', () => {
  it('is walked by the metre and goes straight on past its ends', () => {
    const way = new Way([{ x: 0, z: 0 }, { x: 10, z: 0 }, { x: 10, z: 30 }]);
    expect(way.length).toBe(40);
    expect(way.at(25, { x: 0, z: 0 })).toEqual({ x: 10, z: 15 });
    expect(way.at(-5, { x: 0, z: 0 })).toEqual({ x: -5, z: 0 });
    expect(way.at(45, { x: 0, z: 0 })).toEqual({ x: 10, z: 35 });
  });
});

describe('the lines', () => {
  it('meet end to end where one stretch goes over into the next', () => {
    for (const s of grainLineMap.stretches) {
      const next = grainLineMap.stretches.find((n) => n.path === s.path && n.id === s.id + 1);
      if (!next) continue;
      const a = net.lines[s.id]?.at(-1);
      const b = net.lines[next.id]?.[0];
      expect(Math.hypot((a?.x ?? 0) - (b?.x ?? 0), (a?.z ?? 0) - (b?.z ?? 0)), s.name).toBeLessThan(1);
    }
  });
});

describe('a journey', () => {
  it.each(keys)('%s never jumps, and never turns more sharply than a train can', (key) => {
    for (const tracks of [stretches, stretches.map((s) => ({ ...s, tracks: 2 as const }))]) {
      const { points } = journeyOf(key, tracks).way;
      for (let i = 1; i < points.length - 1; i += 1) {
        const [a, b, c] = [points[i - 1], points[i], points[i + 1]] as [Journey['way']['points'][0], Journey['way']['points'][0], Journey['way']['points'][0]];
        expect(Math.hypot(b.x - a.x, b.z - a.z), `${key} at ${i}`).toBeLessThan(20);
        const turn = Math.abs(Math.atan2((b.x - a.x) * (c.z - b.z) - (b.z - a.z) * (c.x - b.x), (b.x - a.x) * (c.x - b.x) + (b.z - a.z) * (c.z - b.z)));
        expect((turn * 180) / Math.PI, `${key} at ${i} of ${points.length}: ${Math.round(b.x)}, ${Math.round(b.z)}`).toBeLessThan(12);
      }
    }
  });
  it.each(keys)('%s starts and ends with the whole train inside the grounds it runs between', (key) => {
    const service = grainLine.services.find((s) => s.key === key);
    const j = journeyOf(key);
    const inside = (g: GroundDef | undefined, s: number): boolean => { const p = j.way.at(s, { x: 0, z: 0 }); const r = groundRect(g as GroundDef); return p.x > r.x0 - 1 && p.x < r.x1 + 1 && p.z > r.z0 - 1 && p.z < r.z1 + 1; };
    const [from, to] = [service?.from, service?.to].map((r) => grainLineMap.grounds.find((g) => g.region === r));
    for (const back of [0, LONG]) {
      expect(inside(from, (j.marks[0] as number) - back), 'start').toBe(true);
      expect(inside(to, (j.marks.at(-1) as number) - back), 'end').toBe(true);
    }
  });
  it.each(keys)('%s goes forward from leg to leg', (key) => {
    const j = journeyOf(key);
    expect(j.marks).toHaveLength(j.legs.length + 1);
    let last = headOf(j, { status: 'standing', path: null, stretch: null, along: fx(0) });
    expect(last).toBe(LONG);
    for (const leg of j.legs) for (const along of [0, 0.25, 0.5, 1]) {
      const head = headOf(j, { status: 'running', ...leg, along: fx(along) });
      expect(head).toBeGreaterThanOrEqual(last);
      last = head;
    }
    expect(headOf(j, { status: 'held', ...(j.legs[0] as Journey['legs'][0]), along: FIXED_ONE })).toBe(j.marks[1]);
    expect(headOf(j, { status: 'unloading', path: null, stretch: null, along: fx(0) })).toBe(j.marks.at(-1));
  });
  it('keeps two trains that meet apart, on a second track and at a station of a single line', () => {
    const [out, back] = [journeyOf('grainTrain'), journeyOf('worksNorth')];
    // Both stand at the station between the same two stretches.
    const a = out.way.at(out.marks[1] as number, { x: 0, z: 0 });
    const b = back.way.at(back.marks.at(-2) as number, { x: 0, z: 0 });
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(4.5);
  });
  it('gives trains at one station a track each', () => {
    const [a, b] = [journeyOf('morningTrain', stretches, [1, 1]), journeyOf('worksSouth', stretches, [2, 2])];
    for (const k of [0, -1]) {
      const [p, q] = [a.way.at(a.marks.at(k) as number, { x: 0, z: 0 }), b.way.at(b.marks.at(k) as number, { x: 0, z: 0 })];
      expect(Math.hypot(p.x - q.x, p.z - q.z)).toBeGreaterThan(4.5);
    }
  });
});

describe('the pace of a drawn train', () => {
  it('is where the round has it at both ends of a stretch, and never goes back', () => {
    for (const [a, b] of [[true, true], [true, false], [false, true], [false, false]] as const) {
      expect(eased(0, a, b)).toBeCloseTo(0, 12);
      expect(eased(1, a, b)).toBeCloseTo(1, 12);
      let last = 0;
      for (let i = 1; i <= 200; i += 1) { const now = eased(i / 200, a, b); expect(now).toBeGreaterThan(last); last = now; }
    }
  });
  it('draws out and in slowly, and only there', () => {
    expect(eased(0.1, true, true)).toBeLessThan(0.01);
    expect(eased(0.9, true, true)).toBeGreaterThan(0.99);
    expect(1 - eased(0.95, true, false)).toBeGreaterThan(0.08);
  });
  it('knows which ends lie in a ground', () => {
    for (const s of grainLine.services) { const j = journeyOf(s.key); expect(j.slow).toHaveLength(j.marks.length); expect(j.slow[0] && j.slow.at(-1)).toBe(true); }
  });
});
