import { describe, expect, it } from 'vitest';
import { best, count, type Graph, graph, headOf, near, timely, trips, type Way } from '../../src/engine/carriage';
import { dice } from './dice';

describe('T16: four days left', () => {
  it('sends A to Y and B to X, so that both are in time', () => {
    const g = graph(4, [[0, 2, 1], [0, 3, 4], [1, 2, 4], [1, 3, 5]]), out: Way[] = [];
    timely(g, Float64Array.of(1, 1, 0, 0), Float64Array.of(0, 0, 1, 1), new Float64Array(8).fill(9), Int32Array.of(0, 1, 2, 3), [4, 4, 4, 4], out);
    expect(out.map((w) => [w.from, w.to, w.days]).sort()).toEqual([[0, 3, 4], [1, 2, 4]]);
  });
});

describe('T17: trips', () => {
  it('ten paths on a single track are five trips, out and back counted once', () => expect(trips(true, 10, 99 * 90, 2, 99)).toBe(5));
  it('seven sets on a five-day round make 126', () => expect(trips(true, 1980, 7 * 90, 2, 9999)).toBe(126));
  it('one set on a two-day stretch makes eighteen in ninety days', () => expect(trips(false, 99, 1 * 90, 2, 99)).toBe(18));
});

type Small = { N: number; links: [number, number, number][]; spare: number[]; want: number[]; room: number[]; turn: Int32Array };
function smallWorld(seed: number, most: number, rooms: number): Small {
  const d = dice(seed), N = 4 + d(7), links: [number, number, number][] = [];
  for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) if (d(100) < 45) links.push([a, b, 1 + d(9)]);
  const have = Array.from({ length: N }, () => d(2 * most + 1) - most), key = Array.from({ length: N }, () => d(1000));
  const turn = new Int32Array(N);
  [...key.keys()].sort((a, b) => key[a]! - key[b]! || a - b).forEach((i, j) => { turn[i] = j; });
  return { N, links, spare: have.map((x) => Math.max(0, x)), want: have.map((x) => Math.max(0, -x)), room: Array.from({ length: 2 * links.length }, () => 1 + d(rooms)), turn };
}

/** An independent largest flow at the least cost: one path at a time on a plain list, by Bellman and Ford. */
function plain({ N, links, spare, want, room }: Small): [amount: number, days: number] {
  const S = N, T = N + 1, arcs: [number, number, number, number][] = [];
  const add = (a: number, b: number, c: number, w: number) => arcs.push([a, b, c, w], [b, a, 0, -w]);
  links.forEach(([a, b, w], e) => { add(a, b, room[2 * e]!, w); add(b, a, room[2 * e + 1]!, w); });
  for (let i = 0; i < N; i++) { add(S, i, spare[i]!, 0); add(i, T, want[i]!, 0); }
  let flow = 0, cost = 0;
  for (;;) {
    const d = new Array<number>(N + 2).fill(Infinity), by = new Array<number>(N + 2).fill(-1);
    d[S] = 0;
    for (let i = 0; i < N + 2; i++) arcs.forEach(([a, b, c, w], k) => { if (c > 0 && d[a]! + w < d[b]!) { d[b] = d[a]! + w; by[b] = k; } });
    if (d[T] === Infinity) return [flow, cost];
    let can = Infinity;
    for (let v = T; v !== S; v = arcs[by[v]!]![0]) can = Math.min(can, arcs[by[v]!]![2]);
    for (let v = T; v !== S; v = arcs[by[v]!]![0]) { arcs[by[v]!]![2] -= can; arcs[by[v]! ^ 1]![2] += can; }
    flow += can; cost += can * d[T]!;
  }
}

/** The named loads must account for every kilogram that left spare, want and room, and each way must lead where it says. */
function account(w: Small, g: Graph, ways: Way[], spare: Float64Array, want: Float64Array, room: Float64Array): void {
  const s = w.spare.slice(), t = w.want.slice(), r = w.room.slice();
  for (const l of ways) {
    expect(l.amount).toBeGreaterThan(0);
    s[l.from]! -= l.amount; t[l.to]! -= l.amount;
    let u = l.from, days = 0;
    for (const k of l.arcs) { expect(headOf(g, k ^ 1)).toBe(u); u = headOf(g, k); r[k]! -= l.amount; days += g.days[k >> 1]!; }
    expect([u, days]).toEqual([l.to, l.days]);
  }
  expect([s, t, r]).toEqual([[...spare], [...want], [...room]]);
  expect([...s, ...t, ...r].every((x) => x >= 0)).toBe(true);
}

describe('carriage against an independent answer', () => {
  it('best coverage has the same amount and the same days on 2,000 small worlds; the cheaper way falls a little short', () => {
    let short = 0, all = 0, cheaper = 0;
    for (let seed = 1; seed <= 2000; seed++) {
      const w = smallWorld(seed, 10, 8), g = graph(w.N, w.links), ways: Way[] = [], other: Way[] = [];
      const a = [Float64Array.from(w.spare), Float64Array.from(w.want), Float64Array.from(w.room)] as const, b = [Float64Array.from(w.spare), Float64Array.from(w.want), Float64Array.from(w.room)] as const;
      const moved = best(g, ...a, w.turn, ways), [most, days] = plain(w);
      expect([moved, ways.reduce((n, l) => n + l.days * l.amount, 0)], `world ${seed}`).toEqual([most, days]);
      account(w, g, ways, ...a);
      const less = near(g, ...b, w.turn, other);
      account(w, g, other, ...b);
      expect(less).toBeLessThanOrEqual(most);
      all += most; cheaper += less;
      if (less < most) short++;
    }
    expect(short).toBeLessThan(40);
    expect(1 - cheaper / all).toBeLessThan(0.005);
  });
  it('feeds both of finding 5, where the nearest train would leave one hungry', () => {
    const g = graph(4, [[0, 1, 2], [1, 2, 1], [2, 3, 2]]);
    expect(best(g, Float64Array.of(1, 0, 1, 0), Float64Array.of(0, 1, 0, 1), new Float64Array(6).fill(1), Int32Array.of(0, 1, 2, 3))).toBe(2);
  });
  it('timely is as good as every way tried out in nearly all crowded worlds, and never claims more', () => {
    let worlds = 0, short = 0;
    for (let seed = 1; seed <= 3000; seed++) {
      const w = smallWorld(seed, 2, 2), left = 3 + seed % 5, g = graph(w.N, w.links), ways: Way[] = [];
      if (w.N > 6) continue;
      const a = [Float64Array.from(w.spare), Float64Array.from(w.want), Float64Array.from(w.room)] as const;
      count.late = 0;
      timely(g, ...a, w.turn, new Float64Array(w.N).fill(left), ways);
      account(w, g, ways, ...a);
      if (count.late === 0) continue;
      const mine = ways.reduce((n, l) => n + (l.days <= left ? l.amount : 0), 0), top = tryAll(w, g, left);
      if (top === null) continue;
      worlds++;
      expect(mine).toBeLessThanOrEqual(top);
      if (mine < top) short++;
    }
    expect(worlds).toBeGreaterThan(200);
    expect(short / worlds).toBeLessThan(0.05);
  });
});

/** The most single loads that can be in time, by trying every way of each. Null when that takes too long. */
function tryAll(w: Small, g: Graph, left: number): number | null {
  const spare = w.spare.slice(), want = w.want.slice(), room = w.room.slice();
  let top = 0, steps = 0;
  const send = (i: number, sent: number, rest: number): void => {
    if (++steps > 60_000) return;
    top = Math.max(top, sent);
    if (sent + rest <= top) return;
    while (i < w.N && spare[i]! <= 0) i++;
    if (i === w.N) return;
    spare[i]!--;
    walk(i, i, 0, 1 << i, sent, rest);
    send(i, sent, rest - 1);
    spare[i]!++;
  };
  const walk = (i: number, u: number, days: number, seen: number, sent: number, rest: number): void => {
    if (want[u]! > 0) { want[u]!--; send(i, sent + 1, rest - 1); want[u]!++; }
    for (let q = g.first[u]!; q < g.first[u + 1]!; q++) {
      const k = g.arc[q]!, v = headOf(g, k), then = days + g.days[k >> 1]!;
      if (seen >> v & 1 || room[k]! <= 0 || then > left) continue;
      room[k]!--; walk(i, v, then, seen | 1 << v, sent, rest); room[k]!++;
    }
  };
  send(0, 0, spare.reduce((a, b) => a + b, 0));
  return steps > 60_000 ? null : top;
}
