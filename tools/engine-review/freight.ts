// node tools/engine-review/freight.ts
// Copy of engine-measure/kernel.ts:6-45. Compare the 24-pass batch, uncapped
// batches and restarting at the first path. Hold the graph and goods fixed.
import { mkdirSync, readFileSync, rmdirSync } from 'node:fs';
import { cpus, loadavg } from 'node:os';
const regions = JSON.parse(
  readFileSync(new URL('../../src/render/planet/regions.json', import.meta.url), 'utf8'),
) as { id: string; near: string[]; sea: boolean; centre: [number, number]; people: number }[];
const R = regions.length, SEA = 24, N = R + SEA, G = 16;
const roll = (a: number, b: number, c: number) => {
  let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b) ^ Math.imul(c + 13, 0xc2b2ae35);
  h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d);
  h = Math.imul(h ^ (h >>> 12), 0x297a2d39);
  return ((h ^ (h >>> 15)) >>> 0) % 1000000;
};
// graph: land borders, coast to a sea zone (a coarse grid: invented), zone to zone in a ring with chords
const at = new Map(regions.map((r, i) => [r.id, i])), links: [number, number, number, number][] = [];
regions.forEach((r, i) => {
  for (const n of r.near) {
    const j = at.get(n)!;
    if (i < j) links.push([i, j, 2 + roll(i, j, 1) % 9, 200000 + roll(i, j, 2)]);
  }
  if (r.sea) {
    links.push([
      i,
      R + Math.floor((r.centre[0] + 180) / 45) % 8 + 8 * (r.centre[1] > 25 ? 0 : r.centre[1] > -5 ? 1 : 2),
      3,
      1500000,
    ]);
  }
});
for (let z = 0; z < SEA; z++) {
  links.push([R + z, R + (z + 1) % SEA, 8, 8000000]);
  if (z < 16) links.push([R + z, R + z + 8, 8, 8000000]);
}
const E = links.length,
  first = new Int32Array(N + 1),
  to = new Int32Array(E * 2),
  via = new Int32Array(E * 2),
  cost = new Int32Array(E),
  room0 = new Int32Array(E * 2);
links.forEach(([a, b]) => {
  first[a + 1]!++;
  first[b + 1]!++;
});
for (let i = 0; i < N; i++) first[i + 1]! += first[i]!;
{
  const p = first.slice();
  links.forEach(([a, b, c, cap], e) => {
    to[p[a]!] = b;
    via[p[a]!++] = e * 2;
    to[p[b]!] = a;
    via[p[b]!++] = e * 2 + 1;
    cost[e] = c;
    room0[e * 2] = cap;
    room0[e * 2 + 1] = cap;
  });
}
const spare0 = new Int32Array(N * G), want0 = new Int32Array(N * G);
for (let r = 0; r < R; r++) {
  for (let g = 0; g < G; g++) {
    const x = roll(r, g, 3) - 500000;
    if (x > 0) spare0[r * G + g] = x >> 2;
    else want0[r * G + g] = -x >> 2;
  }
}

// carriage: from every store with a surplus at once, along the cheapest way with room left, until no want can be reached. Whole numbers only.
const dist = new Int32Array(N),
  from = new Int32Array(N),
  by = new Int32Array(N),
  heap = new Float64Array(E * 4 + N);
let passes = 0, loads = 0;
function freight(
  spare: Int32Array,
  want: Int32Array,
  room: Int32Array,
  cap: number,
  batch: boolean,
  goods: number,
): number {
  let moved = 0;
  for (let g = 0; g < goods; g++) {
    for (let pass = 0; pass < cap; pass++) {
      passes++;
      let n = 0;
      const push = (k: number) => {
        let i = n++;
        while (i > 0) {
          const p = (i - 1) >> 1;
          if (heap[p]! <= k) break;
          heap[i] = heap[p]!;
          i = p;
        }
        heap[i] = k;
      };
      for (let i = 0; i < N; i++) {
        from[i] = -1;
        if (spare[i * G + g]! > 0) {
          dist[i] = 0;
          push(i);
        } else dist[i] = 2e9;
      }
      let did = 0;
      while (n > 0) {
        const top = heap[0]!;
        const last = heap[--n]!;
        let i = 0;
        for (;;) {
          let c = 2 * i + 1;
          if (c >= n) break;
          if (c + 1 < n && heap[c + 1]! < heap[c]!) c++;
          if (heap[c]! >= last) break;
          heap[i] = heap[c]!;
          i = c;
        }
        heap[i] = last;
        const d = Math.floor(top / 1024), u = top - d * 1024;
        if (d > dist[u]!) continue;
        const w = want[u * G + g]!;
        if (w > 0) { // walk back: how much can really come, then take it
          let can = w, v = u;
          while (from[v]! >= 0) {
            can = Math.min(can, room[by[v]!]!);
            v = from[v]!;
          }
          can = Math.min(can, spare[v * G + g]!);
          if (can > 0) {
            spare[v * G + g]! -= can;
            want[u * G + g]! -= can;
            for (let x = u; from[x]! >= 0; x = from[x]!) room[by[x]!]! -= can;
            moved += can;
            did++;
            loads++;
            if (!batch) break;
          }
        }
        for (let k = first[u]!; k < first[u + 1]!; k++) {
          const e = via[k]!;
          if (room[e]! <= 0) continue;
          const x = to[k]!, nd = d + cost[e >> 1]!;
          if (nd < dist[x]!) {
            dist[x] = nd;
            from[x] = u;
            by[x] = e;
            push(nd * 1024 + x);
          }
        }
      }
      if (!did) break;
    }
  }
  return moved;
}

function bench(): void {
  console.log(cpus()[0]!.model, process.version, N, E, 'load', loadavg());
  const many = new Int32Array(N * G), one = new Int32Array(N * G);
  // Each region sends 100 tonnes per good to one hub. Plenty of room.
  for (let g = 0; g < G; g++) {
    one[g] = (R - 1) * 100;
    for (let r = 1; r < R; r++) many[r * G + g] = 100;
  }
  const cases: [string, number, boolean, number, boolean][] = [
    ['kernel', 24, true, 16, false],
    ['uncapped', Infinity, true, 16, false],
    ['first path', Infinity, false, 16, false],
    ['two flows batch', Infinity, true, 2, false],
    ['two flows restart', Infinity, false, 2, false],
    ['one search', 1, true, 1, false],
    ['one good', Infinity, true, 1, false],
    ['hub capped', 24, true, 1, true],
    ['hub uncapped', Infinity, true, 1, true],
  ];
  const times = cases.map(() => [] as number[]);
  const stats: number[][] = [];
  for (let i = -3; i < 15; i++) {
    for (let j = 0; j < cases.length; j++) {
      const a = i % 2 ? j : cases.length - j - 1;
      const [, cap, batch, goods, hub] = cases[a]!;
      const s = (hub ? many : spare0).slice(), w = (hub ? one : want0).slice(), room = room0.slice();
      passes = loads = 0;
      const start = performance.now();
      const moved = freight(s, w, room, cap, batch, goods);
      if (i >= 0) times[a]!.push(performance.now() - start);
      let signature = 0;
      for (const cells of [s, w, room]) for (const x of cells) signature = Math.imul(31, signature) + x | 0;
      const row = [moved, passes, loads, signature];
      if (stats[a] && String(stats[a]) !== String(row)) throw Error('unstable result');
      stats[a] = row;
    }
  }
  console.log('case, median ms, worst ms, tonnes, searches, loads, residual checksum');
  for (const [a, t] of times.entries()) {
    t.sort((a, b) => a - b);
    console.log(cases[a]![0], t[7]!.toFixed(3), t[14]!.toFixed(3), ...stats[a]!);
  }
  console.log('load', loadavg());
}
mkdirSync('/tmp/hp-heavy.lock');
try {
  bench();
} finally {
  rmdirSync('/tmp/hp-heavy.lock');
}
