// The kernels at full size: `ENGINE_BENCH=1 corepack pnpm exec vitest run tests/engine/bench.test.ts`. The land graph is the real one and the amounts are
// invented: the world of tools/engine-measure/round.ts, number for number, so the answers and the times of both can be laid side by side.
import { describe, expect, it } from 'vitest';
import regionsJson from '../../src/render/planet/regions.json?raw';
import { copyOf, newBlock } from '../../src/engine/block';
import { best, count, graph, near, timely } from '../../src/engine/carriage';
import { asksOf, type Claim, grantAll, type Pair, type Supplies } from '../../src/engine/grant';
import { Hasher } from '../../src/engine/hash';

/** The tests have no types of node, and only this file needs a little of it. */
declare const process: { env: Record<string, string | undefined>; version: string; getBuiltinModule(name: 'os'): { loadavg(): number[] } };
const ON = process.env.ENGINE_BENCH === '1';

const mix = (a: number, b: number, c: number): number => {
  let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b) ^ Math.imul(c + 13, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) % 1000000;
};
/** Everybody in the order of a throw. */
const thrown = (n: number, key: number): number[] => Array.from({ length: n }, (_, i) => i).sort((a, b) => mix(a, key, 90) - mix(b, key, 90) || a - b);
const fingerprint = (numbers: Float64Array): number => numbers.reduce((h, x) => Math.imul(h ^ x, 0x01000193), 0x811c9dc5) >>> 0;
const sum = (numbers: Float64Array): number => numbers.reduce((a, b) => a + b, 0);

type Job = [name: string, run: () => number];

function jobs(): Job[] {
  const regions = JSON.parse(regionsJson) as { id: string; near: string[]; sea: boolean; centre: [number, number]; basin: string }[];
  const R = regions.length, N = R + 24, at = Object.fromEntries(regions.map((r, i) => [r.id, i]));

  // Carriage: land between neighbours, and a sea of 24 zones.
  const links: [number, number, number][] = [], rooms: number[] = [];
  const tie = (a: number, b: number, days: number, room: number) => { links.push([a, b, days]); rooms.push(room, room); };
  regions.forEach((r, i) => {
    for (const n of r.near) { const j = at[n]!; if (i < j) tie(i, j, 2 + mix(i, j, 1) % 9, mix(i, j, 7) < 700000 ? 100000 + (mix(i, j, 2) >> 1) : 200000 + mix(i, j, 2)); }
    if (r.sea) tie(i, R + Math.floor((r.centre[0] + 180) / 45) % 8 + 8 * (r.centre[1] > 25 ? 0 : r.centre[1] > -5 ? 1 : 2), 3, 1500000);
  });
  for (let z = 0; z < 24; z++) { tie(R + z, R + (z + 1) % 24, 8, 8000000); if (z < 16) tie(R + z, R + z + 8, 8, 8000000); }
  const g = graph(N, links), turn = new Int32Array(N);
  thrown(N, 7).forEach((i, j) => { turn[i] = j; });
  const spare = Array.from({ length: 16 }, () => new Float64Array(N)), want = Array.from({ length: 16 }, () => new Float64Array(N));
  for (let good = 0; good < 16; good++) for (let r = 0; r < R; r++) { const x = mix(r, good, 3) - 500000; if (x > 0) spare[good]![r] = x >> 2; else want[good]![r] = -x >> 2; }
  /** One good after another over the same room. */
  const carry = (rules: ((good: number, room: Float64Array) => number)[]) => () => { const room = Float64Array.from(rooms); return rules.reduce((n, rule, good) => n + rule(good, room), 0); };
  const a = (good: number): [typeof g, Float64Array, Float64Array] => [g, spare[good]!.slice(), want[good]!.slice()];
  const cheap = (good: number, room: Float64Array) => near(...a(good), room, turn), most = (good: number, room: Float64Array) => best(...a(good), room, turn);
  const inTime = (left: number) => (good: number, room: Float64Array) => timely(...a(good), room, turn, new Float64Array(N).fill(left));
  const of = <T>(n: number, x: T): T[] => Array.from({ length: n }, () => x);

  // The grant. Things of a region: 0-7 minutes of 8 groups, 8-23 goods, 24 water, 25 and 26 free noon and evening, 27-29 lines of 3 kinds of
  // station, 30-33 room on 2 lines from others, noon and evening.
  const KINDS = 110, THINGS = 40, basin: Record<string, number> = {}, below = new Int32Array(R * THINGS).fill(-1);
  regions.forEach(({ basin: b }, i) => { if (/Inland|Island/.test(b)) return; if (basin[b] !== undefined) below[basin[b] * THINGS + 24] = i * THINGS + 24; basin[b] = i; });
  const supplies = (free: number, room: number): Pair[][] => regions.flatMap(({ near: by, id }, r) => {
    const t = (k: number, where = r) => where * THINGS + k, far = (k: number) => at[by[k % Math.max(1, by.length)] ?? id]!;
    return [[[t(free), 1]], ...[0, 1, 2].map((k): Pair[] => [[t(27 + k), 1], [t(12 + k), [1, 260, 580][k]!], [t(k), 12], [t(24), 2]]),
      ...[0, 1].map((k): Pair[] => [[t(room + k), 1], [t(29, far(k)), 1], [t(14, far(k)), 600], [t(2, far(k)), 12], [t(24, far(k)), 2]])];
  });
  const supply: Supplies = { many: 6, noon: supplies(25, 30), evening: supplies(26, 32) };
  const claims = regions.flatMap((_, r) => Array.from({ length: KINDS }, (_, k): Claim => {
    const takes: [number, number][] = [], take = (t: number, x: number) => { const had = takes.find(([u]) => u === r * THINGS + t); if (had) had[1] += x; else takes.push([r * THINGS + t, x]); };
    take(mix(r, k, 20) % 8, 6000);
    take(mix(r, k, 21) % 8, 3600);
    for (let q = 0; q < 3; q++) take(8 + mix(r * 200 + k, q, 22) % 16, 100 + mix(k, q, 23) % 9000);
    if (k % 4 === 0) take(24, 50);
    return { rank: k % 6, units: 1 + mix(r, k, 24) % 4000, place: r, noon: k % 3 ? 5 : 0, evening: k % 2 ? 4 : 0, takes };
  }));
  const order = new Int32Array(claims.length);
  thrown(claims.length, 3).forEach((i, j) => { order[i] = j; });
  const asks = asksOf(claims, order), got = new Float64Array(claims.length);
  const have = new Float64Array(R * THINGS).map((_, i) => { const t = i % THINGS; return Math.floor((t < 8 ? 6e8 : t < 24 ? 4e8 : t === 24 ? 3e6 : t < 27 ? 3e5 : t < 30 ? 2e5 : 5e4) * (50 + mix(i, 0, 25) % 100) / 100); });
  const grant = () => { const left = have.slice(); got.fill(0); grantAll(asks, left, R, supply, below, got); expect(left.every((x) => x >= 0)).toBe(true); return sum(got); };

  const block = newBlock(), picture = copyOf(block), hasher = new Hasher();
  for (let i = 0; i < block.cells.length; i++) block.cells[i] = mix(i, 5, 12);
  return [
    ['carriage: medicine and food timely, 14 goods near', carry([...of(2, inTime(90)), ...of(14, cheap)])],
    ['carriage: 16 goods near', carry(of(16, cheap))],
    ['carriage: 16 goods best', carry(of(16, most))],
    ['one good, timely with 12 days left', carry([inTime(12)])],
    ['one good, best', carry([most])],
    ['one good, near', carry([cheap])],
    [`grant: ${claims.length} claims`, grant],
    ['grant: fingerprint of who got what (not a time)', () => { grant(); return fingerprint(got); }],
    ['hash: every table', () => { hasher.closed(); return hasher.hash(block); }],
    ['hash: the tables play can write', () => hasher.hash(block)],
    ['copy of the block', () => { picture.cells.set(block.cells); return picture.cells[7]!; }],
  ];
}

describe.skipIf(!ON)('the bench', () => {
  it('at full size', () => {
    const load = () => process.getBuiltinModule('os').loadavg()[0]!.toFixed(0), lines = [`node ${process.version}, load ${load()}`];
    for (const [name, run] of jobs()) {
      const time = () => { const t = performance.now(); run(); return performance.now() - t; };
      count.searches = count.late = 0;
      const t = performance.now(), answer = run(), first = performance.now() - t, searches = count.searches;
      for (let i = 0; i < 10; i++) time();
      const times = Array.from({ length: 31 }, time).sort((a, b) => a - b);
      lines.push(`${name.padEnd(52)} first ${first.toFixed(1).padStart(6)}  median ${times[15]!.toFixed(2).padStart(7)}  worst ${times[30]!.toFixed(2).padStart(7)} ms  = ${answer}${searches > 0 ? `  ${searches} searches` : ''}`);
    }
    lines.push(`load at the end ${load()}`);
    // A test that passes may keep its console to itself, so the table goes out as a warning.
    console.warn(lines.join('\n'));
  }, 600_000);
});
