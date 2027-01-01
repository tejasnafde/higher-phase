// node tools/engine-measure/councils.ts [6 or 16]. Throwaway, invented economy, floating point.
// The reviewer's version (tools/engine-review/councils.ts) with the repaired settling of ENGINE.md section 6 beside it:
// S: a wish counts only as far as its output can be carried to a want, and only as far as its materials are there.
// SITE=4 holds a council to its kind of works for a year (worse). AHEAD=0.1 reckons wants a tenth ahead.
// S+: S, and worth spread along the whole way and shared between inputs that are missing together.
// Keep the toy's timing and transport so A and B face the same problem.
import { readFileSync } from 'node:fs';
const regions = JSON.parse(
  readFileSync(new URL('../../src/render/planet/regions.json', import.meta.url), 'utf8'),
) as { id: string; near: string[]; sea: boolean; centre: [number, number]; people: number }[];
const R = regions.length,
  N = R + 24,
  at = new Map(regions.map((r, i) => [r.id, i])),
  near: [number, number][][] = Array.from({ length: N }, () => []);
const join = (a: number, b: number, c: number) => {
  near[a]!.push([b, c]);
  near[b]!.push([a, c]);
};
regions.forEach((r, i) => {
  for (const n of r.near) if (i < at.get(n)!) join(i, at.get(n)!, 3);
  if (r.sea) {
    join(
      i,
      R + Math.floor((r.centre[0] + 180) / 45) % 8 + 8 * (r.centre[1] > 25 ? 0 : r.centre[1] > -5 ? 1 : 2),
      2,
    );
  }
});
for (let z = 0; z < 24; z++) {
  join(R + z, R + (z + 1) % 24, 2);
  if (z < 16) join(R + z, R + z + 8, 2);
}
const pop = regions.map((r) => r.people), GOODS = ['grain', 'fertiliser', 'coal', 'steel', 'parts', 'cement'];
// kinds: 0 farm machinery, 1 kitchens, 2 fertiliser, 3 pits, 4 steel, 5 parts, 6 cement. One line of 0 or 1 serves a million people.
const IN: [number, number][][] = [[[4, 1], [2, 2]], [[4, 1], [2, 2]], [[2, 10]], [], [[2, 20]], [[3, 6]], [[2, 10]]],
  OUT: [number, number][] = [[-1, 60], [-1, 70], [1, 20], [2, 60], [3, 20], [4, 24], [5, 20]];
const HANDS = [0, 0, 50, 70, 80, 60, 50],
  COST: [number, number][] = [[3, 6], [5, 6], [4, 2]],
  BUILD = 300,
  LIFE = 80,
  HUNGER = 200;

const wide = process.argv[2] !== '6';
const KEEP = 2;
if (wide) {
  // Ten synthetic intermediates. Each has a producer and a use in an existing recipe.
  // Use a common opening and avoid changing the random stream.
  GOODS.push(
    'feed',
    'nutrients',
    'oil',
    'ore',
    'copper',
    'plain chips',
    'fine chips',
    'cloth',
    'medicine',
    'timber',
  );
  for (const [i, kind] of [1, 2, 3, 4, 5, 0, 5, 1, 0, 6].entries()) {
    IN[kind]!.push([6 + i, 0.25]);
    IN.push(i % 2 ? [] : [[6 + i + 1, 1]]);
    OUT.push([6 + i, 10]);
    HANDS.push(10);
  }
}
const G = GOODS.length, K = OUT.length;
const rnd = (seed: number) => () => {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};

// Compare the same world's decisions while reports are false and after the count.
const honest: number[][] = [];
type Way = 'A' | 'A+' | 'B' | 'S' | 'S+' | 'shock' | 'books';
type Result = {
  way: Way;
  seed: number;
  global: number;
  local: number;
  hungry: number;
  at20: number;
  last: number;
  over: number;
  flips: number;
  blocked: number;
  phantom: number;
  stopped: number;
};
/** Serves wants from sources, nearest first, until nothing more can be reached. Tells how much each source could place. */
function reach(source: number[], want: number[], room: Map<number, number>): number[] {
  const used = source.map(() => 0);
  for (;;) {
    const d = Array(N).fill(1e9) as number[], f = Array(N).fill(-1) as number[], q: number[][] = Array.from({ length: 200 }, () => []);
    source.forEach((s, r) => { if (s > 1e-6) { d[r] = 0; q[0]!.push(r); } });
    let did = false;
    for (let c = 0; c < 200; c++) {
      for (let i = 0; i < q[c]!.length; i++) {
        const u = q[c]![i]!;
        if (d[u]! < c) continue;
        if (u < R && want[u]! > 1e-6) {
          let can = want[u]!, y = u;
          while (f[y]! >= 0) { can = Math.min(can, room.get(f[y]! * 1024 + y) ?? 900); y = f[y]!; }
          can = Math.min(can, source[y]!);
          if (can > 1e-6) {
            source[y]! -= can; used[y]! += can; want[u]! -= can; did = true;
            for (let z = u; f[z]! >= 0; z = f[z]!) { const e = f[z]! * 1024 + z; room.set(e, (room.get(e) ?? 900) - can); }
          }
        }
        for (const [n, w] of near[u]!) if (c + w < d[n]! && c + w < 200 && (room.get(u * 1024 + n) ?? (u >= R && n >= R ? 1e9 : 900)) > 1e-6) { d[n] = c + w; f[n] = u; q[c + w]!.push(n); }
      }
    }
    if (!did) return used;
  }
}
const SITE = Number(process.env.SITE ?? 1), AHEAD = Number(process.env.AHEAD ?? 0); // rounds a site is kept; how far ahead wants are reckoned, as a share of the lines still missing
export function play(way: Way, seed: number, rounds = 160): Result {
  const x = rnd(seed),
    stand: number[][] = [],
    coming: number[][][] = [],
    stock: number[][] = [],
    land = pop.map(() => 0.5 + 1.3 * x()),
    ore = pop.map(() => x() < 0.4),
    coal = pop.map(() => x() < 0.35);
  for (let r = 0; r < R; r++) {
    const p = pop[r]!, dev = x(), h = x() < 0.5 ? 2 * dev : 0.2;
    stand.push([
      p * (0.05 + 0.8 * dev),
      p * (0.03 + 0.3 * dev),
      p * 0.1 * h,
      coal[r] ? p * 0.22 * (0.5 + x()) : 0,
      ore[r] ? p * 0.08 * h : 0,
      p * 0.05 * h,
      p * 0.05 * h,
    ]);
    coming.push([Array(K).fill(0), Array(K).fill(0)]);
    stock.push([p * 20, p * 6, p * 8, p * 2, p * 1.5, p * 2]);
  }

  if (wide) {
    for (let r = 0; r < R; r++) {
      stand[r]!.push(...Array(10).fill(pop[r]! * 0.03));
      stock[r]!.push(...Array(10).fill(pop[r]!));
    }
  }
  let local = 0, flips = 0, over = 0, phantom = 0, stopped = 0;
  const begun = pop.map(() => ({ k: -1, until: 0 }));
  const total = pop.reduce((a, b) => a + b, 0);
  const may = (r: number, k: number) => k === 3 ? coal[r]! : k === 4 ? ore[r]! : true,
    road = pop.map(() => Array(G).fill(0) as number[]),
    last: number[][] = pop.map(() => []);
  let wait = 0, hungry = 0, blocked = 0, day = 0;
  const days: number[] = [];
  const limit = (r: number, s: number[]) =>
    stand[r]!.map((n, k) => {
      let m = 1;
      for (const [g] of IN[k]!) m = Math.min(m, s[g]!);
      return k < 2 ? Math.min(1, pop[r]! / Math.max(n, 1e-9)) * m : m;
    });
  for (let t = 0; t < rounds; t++) {
    for (let r = 0; r < R; r++) {
      for (let g = 0; g < G; g++) {
        stock[r]![g]! += road[r]![g]!;
        road[r]![g] = 0;
      }
    }
    for (let r = 0; r < R; r++) {
      const c = coming[r]!.shift()!;
      c.forEach((n, k) => {
        stand[r]![k]! += n;
      });
      coming[r]!.push(Array(K).fill(0));
      for (let k = 0; k < K; k++) stand[r]![k]! *= 1 - 1 / LIFE;
    }
    const plan = (r: number, k: number) => stand[r]![k]! + coming[r]![0]![k]! + coming[r]![1]![k]!;
    const uses = pop.map((p, r) => {
      const u = [p * 10, p * 4, 0, p * 0.25, p * 0.1, p * 0.25, ...Array(G - 6).fill(0)];
      for (let k = 0; k < K; k++) {
        for (const [g, q] of IN[k]!) u[g]! += Math.min(stand[r]![k]!, k < 2 ? p : 1e9) * q;
      }
      return u;
    });

    // Four quarters with low trust in alternate regions. Show 80% to
    // planners, with the yard count restored at t=44. Physical stocks stay.
    const books = way === 'books' && t >= 40 && t < 44;
    const reported = stock.map((s, r) => books && r % 2 ? s.map((n) => 0.8 * n) : s);
    const shock = (way === 'shock' || way === 'books') && t >= 40 && t < 44;
    const pick = Array(R).fill(-1) as number[];
    const short = uses.map((u, r) => u.map((n, g) => n > 0 ? reported[r]![g]! / n : 9));
    const wishes: [number, number, number][] = [];
    if (way === 'A' || way === 'A+') {
      for (let r = 0; r < R; r++) {
        // Same first choice as A. Rank fallbacks by the same shortage.
        const list: [number, number][] = [];
        for (let w = 2; w < K; w++) {
          if (may(r, w)) {
            const g = OUT[w]![0];
            let c = short[r]![g]!;
            for (const [n] of near[r]!) if (n < R) c = Math.min(c, short[n]![g]!);
            if (c < 1) list.push([w, -c]);
          }
        }
        list.sort((a, b) => b[1] - a[1] || a[0] - b[0]);
        const k = plan(r, 1) < plan(r, 0) ? 1 : 0;
        if (plan(r, k) < pop[r]!) list.push([k, -1]);
        if (way === 'A') pick[r] = list[0]?.[0] ?? -1;
        else list.forEach(([kind, score], i) => wishes.push([score - i * 1e6, r, kind]));
      }
    } else {
      const v = Array.from({ length: N }, () => [HUNGER / 4, 5, 2, 8, 10, 8, ...Array(G - 6).fill(2)]),
        gain = (r: number, k: number) => {
          const [g, q] = OUT[k]!;
          let y = (g < 0 ? q * Math.max(0, Math.min(1, (pop[r]! - plan(r, k)) * 20 / pop[r]!)) : q * v[r]![g]!) -
            HANDS[k]!;
          for (const [i, n] of IN[k]!) y -= n * v[r]![i]!;
          return y;
        };
      for (let s = 0; s < 8; s++) {
        const b = v.map((a) => a.map(() => 0.5));
        for (let r = 0; r < R; r++) {
          const o = b[r]!, a = v[r]!;
          o[0] = short[r]![0]! < 2 ? HUNGER : 1;
          o[1] = short[r]![1]! < 1.5 ? 0.4 * 10 * land[r]! * a[0]! / 4 : 1;
          let top = 0;
          for (let k = 0; k < K; k++) {
            if (may(r, k)) top = Math.max(top, gain(r, k));
            for (const [i, n] of IN[k]!) {
              if (short[r]![i]! < 1.5 && stand[r]![k]! > 0) {
                let y = OUT[k]![1] * (k < 2 ? 1 : a[OUT[k]![0]]!) - HANDS[k]!;
                if (way === 'S+') {
                  const missing = IN[k]!.filter(([j]) => short[r]![j]! < 1.5);
                  for (const [j, m] of IN[k]!) if (short[r]![j]! >= 1.5) y -= m * a[j]!;
                  y /= missing.length;
                } else for (const [j, m] of IN[k]!) if (j !== i) y -= m * a[j]!;
                o[i] = Math.max(o[i]!, y / n);
              }
            }
          }
          for (const [i, n] of COST) if (short[r]![i]! < 1.5) o[i] = Math.max(o[i]!, top * 20 / 14 / n * (n / 6));
        }
        if (way === 'S+') {
          for (let g = 0; g < G; g++) { // the whole way at once: the highest worth first, less what the way costs
            const heap = b.map((a, i) => [a[g]!, i] as [number, number]).sort((x, y) => y[0] - x[0] || x[1] - y[1]), done = Array(N).fill(false) as boolean[];
            const put = (w: number, i: number) => { let lo = 0, hi = heap.length; while (lo < hi) { const m = (lo + hi) >> 1; if (heap[m]![0] >= w) lo = m + 1; else hi = m; } heap.splice(lo, 0, [w, i]); };
            while (heap.length) { const [w, u] = heap.shift()!; if (done[u]) continue; done[u] = true; for (const [n, c] of near[u]!) { const y = w * 0.97 - c * 0.1; if (!done[n] && y > b[n]![g]!) { b[n]![g] = y; put(y, n); } } }
          }
        } else for (let u = 0; u < N; u++) {
          for (const [n, c] of near[u]!) {
            for (let g = 0; g < G; g++) b[u]![g] = Math.max(b[u]![g]!, v[n]![g]! * 0.97 - c * 0.1);
          }
        }
        for (let u = 0; u < N; u++) for (let g = 0; g < G; g++) v[u]![g] = (v[u]![g]! + b[u]![g]!) / 2;
      }
      for (let r = 0; r < R; r++) {
        const list = Array.from(
          { length: K },
          (_, k) => [k, may(r, k) ? gain(r, k) * (way !== 'S' && way !== 'S+' && last[r]!.at(-1) === k ? KEEP : 1) : -1] as [number, number],
        ).filter((a) => a[1] > 0).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
        list.forEach(([k, g], i) => wishes.push([g - i * 1e6, r, k]));
      }
    }
    const mine = way === 'S' || way === 'S+';
    if (mine) {
      // Settling: what stands and is under way serves the wants first, then the wishes, nearest first, as far as they can be paid for and carried.
      const afford = (r: number) => Math.min(pop[r]! * 0.04, ...COST.map(([g, q]) => stock[r]![g]! / q));
      const list: number[][] = pop.map(() => []), left: number[][] = [], rooms: Map<number, number>[] = [];
      wishes.sort((a, b) => b[0] - a[0] || a[1] - b[1] || a[2] - b[2]);
      for (const [, r, k] of wishes) list[r]!.push(k);
      for (let g = 1; g < G; g++) {
        const want = pop.map((p, r) => { let w = (g === 1 ? p * 4 : 0) + p * 0.04 * (COST.find((c) => c[0] === g)?.[1] ?? 0); for (let k = 0; k < K; k++) for (const [i, q] of IN[k]!) if (i === g) w += (k < 2 ? Math.min(p, plan(r, k) + AHEAD * Math.max(0, p - plan(r, k))) : plan(r, k)) * q; return w / 0.9; });
        const k = OUT.findIndex((o) => o[0] === g), room = new Map<number, number>();
        reach(pop.map((_, r) => plan(r, k) * OUT[k]![1]), want, room);
        left[g] = want; rooms[g] = room;
      }
      for (let r = 0; r < R; r++) { const b = begun[r]!; if (b.k >= 0 && t < b.until && afford(r) > 1e-6 && (b.k > 1 || plan(r, b.k) < pop[r]!)) pick[r] = b.k; else if (b.k >= 0 && t < b.until) stopped++; }
      for (let turn = 0; turn < 4; turn++) {
        const ask: number[][] = Array.from({ length: K }, () => Array(R).fill(0) as number[]);
        for (let r = 0; r < R; r++) if (pick[r]! < 0 && list[r]!.length > turn && afford(r) > 1e-6) { const k = list[r]![turn]!; if (k < 2) pick[r] = k; else ask[k]![r] = afford(r) * OUT[k]![1]; }
        for (let k = 2; k < K; k++) { const g = OUT[k]![0], used = reach(ask[k]!, left[g]!, rooms[g]!); used.forEach((u, r) => { if (u > 1e-6) pick[r] = k; }); }
      }
      for (let r = 0; r < R; r++) { const b = begun[r]!, k = pick[r]!; if (k !== b.k || t >= b.until) begun[r] = { k, until: t + SITE }; }
    }
    if (way !== 'A' && !mine) {
      const have = Array(K).fill(0) as number[], want = Array(G).fill(0) as number[];
      for (let r = 0; r < R; r++) {
        for (let k = 0; k < K; k++) {
          have[k]! += plan(r, k);
          for (const [g, q] of IN[k]!) want[g]! += Math.min(plan(r, k), k < 2 ? pop[r]! : 1e9) * q;
        }
        want[1]! += pop[r]! * 4;
        for (const [g, n] of COST) want[g]! += pop[r]! * 0.04 * n;
      }

      const settle = (order: number) => {
        const assigned = Array(R).fill(-1) as number[], supply = have.slice();
        wishes.sort((a, b) => b[0] - a[0] || order * (a[1] - b[1]) || a[2] - b[2]);
        for (const [, r, k] of wishes) {
          if (assigned[r]! >= 0) continue;
          if (k > 1) {
            const [g, q] = OUT[k]!;
            if (supply[k]! * q * 0.9 > want[g]!) continue;
            supply[k]! += pop[r]! * 0.04;
          }
          assigned[r] = k;
        }
        return assigned;
      };
      const forward = settle(1), reverse = settle(-1);
      for (let r = 0; r < R; r++) {
        pick[r] = forward[r]!;
        if (pick[r] !== reverse[r]) flips++;
      }
    }
    for (let r = 0; r < R; r++) if (pick[r]! >= 0) last[r]!.push(pick[r]!);
    if (way === 'shock') honest[t] = pick;
    if (way === 'books' && [39, 40, 43, 51, 159].includes(t)) {
      console.log('picks differing from shock, quarter', t + 1, pick.filter((k, r) => k !== honest[t]![r]).length);
    }
    over = 0;
    // everybody's works, hands and food, the same for every way
    let hours = 0;
    for (let r = 0; r < R; r++) {
      const s = stock[r]!, p = pop[r]!, need = Array(G).fill(0) as number[];
      for (let k = 0; k < K; k++) {
        for (const [g, q] of IN[k]!) need[g]! += Math.min(stand[r]![k]!, k < 2 ? p : 1e9) * q;
      }
      const ran = limit(r, s.map((n, g) => need[g]! > 0 ? Math.min(1, n / need[g]!) : 1));
      let min = p * 225;

      if (wide) {
        // Both currents must be present. Each active line draws one unit
        // in each period. No storage. Dispatch in proportion to requests.
        const load = ran.reduce((sum, f, k) => sum + f * stand[r]![k]!, 0);
        const noon = p * [2, 3, 4, 3][t % 4]!;
        const evening = p * [3, 2, 3, 4][t % 4]! * (shock && r % 2 ? 0.5 : 1);
        if (load > 0) { for (let k = 0; k < K; k++) ran[k]! *= Math.min(1, noon / load, evening / load); }
      }
      for (let k = 0; k < K; k++) {
        const n = stand[r]![k]! * ran[k]!;
        for (const [g, q] of IN[k]!) s[g]! -= n * q;
        if (k < 2) min -= n * OUT[k]![1];
        else min += n * HANDS[k]!;
      }
      for (let k = 2; k < K; k++) s[OUT[k]![0]]! += stand[r]![k]! * ran[k]! * OUT[k]![1];

      const season = wide ? [0.5, 1, 1.5, 1][t % 4]! : 1;
      const fert = Math.min(s[1]!, p * 4);
      s[1]! -= fert;
      s[0]! += p * 10 * land[r]! * season * (shock && r % 2 ? 0.5 : 1) * (0.65 + 0.4 * fert / (p * 4));
      const eat = Math.min(s[0]!, p * 10);
      s[0]! -= eat;
      hungry += p - eat / 10;
      const k = pick[r]!;
      if (k >= 0) {
        let n = Math.min(p * 0.04, k < 2 ? Math.max(0, p - plan(r, k)) : 1e9);
        for (const [g, q] of COST) n = Math.min(n, s[g]! / q);
        for (const [g, q] of COST) s[g]! -= n * q;
        coming[r]![1]![k]! += n;
        min += n * BUILD;
        if (k > 1 && n < 1e-9) phantom++;
      }

      local += Math.max(0, min / 60 / 0.77 - 4 * p);
      if (min > 4 * 60 * 0.77 * p) over++;
      hours += min;
    }
    day = hours / 60 / 0.77 / pop.reduce((a, b) => a + b, 0);
    days.push(day);
    wait += Math.max(0, day - 4);
    // carriage: nearest store first, over stretches with room (one allowance of tonnes a stretch)
    const room = new Map<number, number>();
    for (let g = 0; g < G; g++) {
      const spare = uses.map((u, r) => Math.max(0, stock[r]![g]! - 2.5 * u[g]!)),
        want = uses.map((u, r) => Math.max(0, 2.5 * u[g]! - stock[r]![g]!));
      for (let pass = 0; pass < 24; pass++) {
        const d = Array(N).fill(1e9) as number[],
          f = Array(N).fill(-1) as number[],
          q: number[][] = Array.from({ length: 200 }, () => []);
        spare.forEach((s, r) => {
          if (s > 1e-6) {
            d[r] = 0;
            q[0]!.push(r);
          }
        });
        let did = 0;
        for (let c = 0; c < 200; c++) {
          for (let i = 0; i < q[c]!.length; i++) {
            const u = q[c]![i]!;
            if (d[u]! < c) continue;
            if (u < R && want[u]! > 1e-6) {
              let can = want[u]!, y = u;
              while (f[y]! >= 0) {
                can = Math.min(can, room.get(f[y]! * 1024 + y) ?? 900);
                y = f[y]!;
              }
              can = Math.min(can, spare[y]!);
              if (can > 1e-6) {
                spare[y]! -= can;
                want[u]! -= can;
                stock[y]![g]! -= can;
                road[u]![g]! += can;
                did++;
                for (let z = u; f[z]! >= 0; z = f[z]!) {
                  const e = f[z]! * 1024 + z;
                  room.set(e, (room.get(e) ?? 900) - can);
                }
              }
            }
            for (const [n, w] of near[u]!) {
              if (
                c + w < d[n]! && c + w < 200 && (room.get(u * 1024 + n) ?? (u >= R && n >= R ? 1e9 : 900)) > 1e-6
              ) {
                d[n] = c + w;
                f[n] = u;
                q[c + w]!.push(n);
              }
            }
          }
        }
        if (!did) break;
        if (pass === 23) blocked++;
      }
    }
  }

  return {
    way,
    seed,
    global: wait / 4,
    local: local / total / 4,
    hungry: hungry / total / rounds * 100,
    at20: days[79]!,
    last: day,
    over,
    flips,
    blocked,
    phantom,
    stopped,
  };
}

{ // A cut-off place: a store beyond a closed way serves nobody there, its own works does (finding 9). Region 0 stands for the island.
  const room = new Map<number, number>(), want = pop.map(() => 0), far = pop.map(() => 0);
  for (const [n] of near[0]!) { room.set(n * 1024, 0); room.set(n, 0); }
  want[0] = 9; far[50] = 12;
  if (reach(far, want, room).some((x) => x > 0)) throw Error('carried over a closed way');
  const own = pop.map(() => 0); own[0] = 12;
  if (reach(own, want, room)[0] !== 9) throw Error('the island was refused');
  console.log('a cut-off place keeps its own works');
}
{
  console.log(
    G,
    'goods. Way, seed, global, local, hungry %, 2050, final, final over, flips, cap hits, zero starts, sites stopped for want of materials',
  );
  const ways: Way[] = process.env.WAYS ? process.env.WAYS.split(',') as Way[] : wide ? ['A+', 'B', 'S', 'S+'] : ['A+', 'B', 'S', 'S+'];
  for (let seed = 1; seed <= Number(process.env.SEEDS ?? 3); seed++) {
    for (const way of ways) {
      const row = play(way, seed);
      if (![row.global, row.local, row.hungry, row.last].every(Number.isFinite)) throw Error('invalid totals');
      console.log(...Object.values(row).map((x) => typeof x === 'number' ? +x.toFixed(5) : x));
    }
  }
}
