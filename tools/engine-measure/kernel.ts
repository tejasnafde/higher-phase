// Throwaway, first round (2027-01-02): the freight rule here was replaced, see round.ts. How long the heavy loops of docs/ENGINE.md take, in TypeScript on flat arrays, and natively with kernel.c for comparison.
// The opening is invented; only the land graph is real. `node tools/engine-measure/kernel.ts [runs]`
import { readFileSync, writeFileSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { words } from './layout.ts'
const regions = JSON.parse(readFileSync(new URL('../../src/render/planet/regions.json', import.meta.url), 'utf8')) as { id: string; near: string[]; sea: boolean; centre: [number, number]; people: number }[]
const R = regions.length, SEA = 24, N = R + SEA, G = 16, W = 32, C = 8, A = 90, V = 24
const roll = (a: number, b: number, c: number) => { let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b) ^ Math.imul(c + 13, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) % 1000000 }
// graph: land borders, coast to a sea zone (a coarse grid: invented), zone to zone in a ring with chords
const at = new Map(regions.map((r, i) => [r.id, i])), links: [number, number, number, number][] = []
regions.forEach((r, i) => { for (const n of r.near) { const j = at.get(n)!; if (i < j) links.push([i, j, 2 + roll(i, j, 1) % 9, 200000 + roll(i, j, 2)]) }; if (r.sea) links.push([i, R + Math.floor((r.centre[0] + 180) / 45) % 8 + 8 * (r.centre[1] > 25 ? 0 : r.centre[1] > -5 ? 1 : 2), 3, 1500000]) })
for (let z = 0; z < SEA; z++) { links.push([R + z, R + (z + 1) % SEA, 8, 8000000]); if (z < 16) links.push([R + z, R + z + 8, 8, 8000000]) }
const E = links.length, first = new Int32Array(N + 1), to = new Int32Array(E * 2), via = new Int32Array(E * 2), cost = new Int32Array(E), room0 = new Int32Array(E * 2)
links.forEach(([a, b]) => { first[a + 1]!++; first[b + 1]!++ }); for (let i = 0; i < N; i++) first[i + 1]! += first[i]!
{ const p = first.slice(); links.forEach(([a, b, c, cap], e) => { to[p[a]!] = b; via[p[a]!++] = e * 2; to[p[b]!] = a; via[p[b]!++] = e * 2 + 1; cost[e] = c; room0[e * 2] = cap; room0[e * 2 + 1] = cap }) }
const spare0 = new Int32Array(N * G), want0 = new Int32Array(N * G)
for (let r = 0; r < R; r++) for (let g = 0; g < G; g++) { const x = roll(r, g, 3) - 500000; if (x > 0) spare0[r * G + g] = x >> 2; else want0[r * G + g] = -x >> 2 }

// carriage: from every store with a surplus at once, along the cheapest way with room left, until no want can be reached. Whole numbers only.
const dist = new Int32Array(N), from = new Int32Array(N), by = new Int32Array(N), heap = new Float64Array(E * 4 + N)
let passes = 0, loads = 0
function freight(spare: Int32Array, want: Int32Array, room: Int32Array): number {
  let moved = 0
  for (let g = 0; g < G; g++) for (let pass = 0; pass < 24; pass++) {
    passes++; let n = 0
    const push = (k: number) => { let i = n++; while (i > 0) { const p = (i - 1) >> 1; if (heap[p]! <= k) break; heap[i] = heap[p]!; i = p } heap[i] = k }
    for (let i = 0; i < N; i++) { from[i] = -1; if (spare[i * G + g]! > 0) { dist[i] = 0; push(i) } else dist[i] = 2e9 }
    let did = 0
    while (n > 0) {
      const top = heap[0]!; const last = heap[--n]!; let i = 0
      for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && heap[c + 1]! < heap[c]!) c++; if (heap[c]! >= last) break; heap[i] = heap[c]!; i = c } heap[i] = last
      const d = Math.floor(top / 1024), u = top - d * 1024
      if (d > dist[u]!) continue
      const w = want[u * G + g]!
      if (w > 0) { // walk back: how much can really come, then take it
        let can = w, v = u; while (from[v]! >= 0) { can = Math.min(can, room[by[v]!]!); v = from[v]! }
        can = Math.min(can, spare[v * G + g]!)
        if (can > 0) { spare[v * G + g]! -= can; want[u * G + g]! -= can; for (let x = u; from[x]! >= 0; x = from[x]!) room[by[x]!]! -= can; moved += can; did++; loads++ }
      }
      for (let k = first[u]!; k < first[u + 1]!; k++) { const e = via[k]!; if (room[e]! <= 0) continue; const x = to[k]!, nd = d + cost[e >> 1]!; if (nd < dist[x]!) { dist[x] = nd; from[x] = u; by[x] = e; push(nd * 1024 + x) } }
    }
    if (!did) break
  }
  return moved
}
// works: each kind with four inputs at most; the scarcest sets the rate
const rec = new Int32Array(W * 10); for (let w = 0; w < W; w++) for (let k = 0; k < 10; k++) rec[w * 10 + k] = k < 4 ? roll(w, k, 4) % G : k < 8 ? 1 + roll(w, k, 5) % 90 : k === 8 ? roll(w, k, 6) % G : 50 + roll(w, k, 7) % 200
const stand = new Int32Array(R * W).map((_, i) => roll(i, 1, 8) % 400), ran = new Int32Array(R * W), stock0 = new Int32Array(R * G).map((_, i) => 20000 + roll(i, 2, 9) % 800000)
function works(stock: Int32Array): number {
  let sum = 0
  for (let r = 0; r < R; r++) {
    const need = new Int32Array(G) // wanted of each good, so a short good is shared in one proportion
    for (let w = 0; w < W; w++) for (let k = 0; k < 4; k++) need[rec[w * 10 + k]!]! += stand[r * W + w]! * rec[w * 10 + 4 + k]!
    for (let w = 0; w < W; w++) { let s = 1000; for (let k = 0; k < 4; k++) { const g = rec[w * 10 + k]!; if (need[g]! > 0) s = Math.min(s, Math.floor(stock[r * G + g]! * 1000 / need[g]!)) } ran[r * W + w] = s }
    for (let w = 0; w < W; w++) { const q = Math.floor(stand[r * W + w]! * ran[r * W + w]! / 1000); for (let k = 0; k < 4; k++) stock[r * G + rec[w * 10 + k]!]! -= q * rec[w * 10 + 4 + k]!; sum += q }
    for (let w = 0; w < W; w++) stock[r * G + rec[w * 10 + 8]!]! += Math.floor(stand[r * W + w]! * ran[r * W + w]! / 1000) * rec[w * 10 + 9]!
  }
  return sum
}
const age0 = new Int32Array(R * C * A).map((_, i) => 20000 + roll(i, 3, 10) % 60000)
function ageing(age: Int32Array): number { let dead = 0; for (let i = 0; i < R * C; i++) { let rest = 0; for (let a = A - 1; a >= 0; a--) { const n = age[i * A + a]!, x = n * (a < 1 ? 250 : a < 50 ? 20 : a * a >> 2) + rest, d = Math.floor(x / 10000); rest = x - d * 10000; dead += d; if (a === A - 1) age[i * A + a] = n - d; else age[i * A + a + 1] = n - d + (a === A - 2 ? age[i * A + a + 1]! : 0) /* the oldest row keeps its survivors */ } age[i * A] = 30000 } return dead }
const met = new Int32Array(R * C * 8), use = new Int32Array(R * C * 12)
function needs(stock: Int32Array): number { let s = 0; for (let r = 0; r < R; r++) for (let c = 0; c < C; c++) { const i = r * C + c; for (let n = 0; n < 8; n++) { const w = 5000 + roll(i, n, 11) % 3000, h = Math.min(w, stock[r * G + n]! >> 3); met[i * 8 + n] = Math.floor(h * 1000 / w); s += h } for (let u = 0; u < 12; u++) { use[i * 12 + u] = Math.floor((met[i * 8 + (u & 7)]! * 700 + use[i * 12 + u]! * 300) / 1000); s += use[i * 12 + u]! } } return s }
// what one more of each thing is worth, here and next door: six sweeps
function worth(stock: Int32Array): number {
  const v = new Int32Array(N * G).fill(100), best = new Int32Array(N * G)
  for (let s = 0; s < 6; s++) {
    best.fill(0)
    for (let r = 0; r < R; r++) for (let w = 0; w < W; w++) { const out = v[r * G + rec[w * 10 + 8]!]! * rec[w * 10 + 9]!; for (let k = 0; k < 4; k++) { const g = rec[w * 10 + k]!, x = Math.floor(out / (rec[w * 10 + 4 + k]! * 4)); if (stock[r * G + g]! < 300000 && x > best[r * G + g]!) best[r * G + g] = Math.min(x, 100000) } }
    for (let u = 0; u < N; u++) for (let k = first[u]!; k < first[u + 1]!; k++) { const x = to[k]!, c = cost[via[k]! >> 1]!; for (let g = 0; g < G; g++) { const y = v[x * G + g]! - c * 4; if (y > best[u * G + g]!) best[u * G + g] = y } }
    for (let i = 0; i < N * G; i++) v[i] = (v[i]! + best[i]!) >> 1
  }
  let t = 0; for (let i = 0; i < N * G; i++) t += v[i]!; return t
}
// one council tries four courses eight rounds ahead with its neighbours held still
function ahead(r: number): number { let best = -1; const s = new Int32Array(G); for (let o = 0; o < 4; o++) { s.set(stock0.subarray(r * G, r * G + G)); let sum = 0; for (let t = 0; t < 8; t++) { for (let w = 0; w < W; w++) { let m = stand[r * W + w]! + (o === (w & 3) && t > 2 ? 20 : 0); for (let k = 0; k < 4; k++) m = Math.min(m, Math.floor(s[rec[w * 10 + k]!]! / rec[w * 10 + 4 + k]!)); for (let k = 0; k < 4; k++) s[rec[w * 10 + k]!]! -= m * rec[w * 10 + 4 + k]!; s[rec[w * 10 + 8]!]! += m * rec[w * 10 + 9]!; sum += m } for (let i = 0; i < C * 20; i++) sum += Math.floor((s[i & 15]! & 1023) * 700 / 1000) } best = Math.max(best, sum) } return best }
const state = new Int32Array(words).map((_, i) => roll(i, 5, 12)), copy = new Int32Array(words)
const hash = (a: Int32Array) => { let h = 0x811c9dc5; for (let i = 0; i < a.length; i++) h = Math.imul(h ^ a[i]!, 0x01000193); return h >>> 0 }
const jobs: [string, () => number][] = [
  ['freight, 16 goods', () => freight(spare0.slice(), want0.slice(), room0.slice())],
  ['works, 315 x 32', () => works(stock0.slice())],
  ['needs and hours', () => needs(stock0)],
  ['a year older', () => ageing(age0.slice())],
  ['worth, 6 sweeps', () => worth(stock0)],
  ['look ahead, 315 councils x 4 x 8', () => { let s = 0; for (let r = 0; r < R; r++) s += ahead(r); return s }],
  ['6,300 throws', () => { let s = 0; for (let i = 0; i < 6300; i++) s += roll(7, i, 3); return s }],
  ['copy the state', () => { copy.set(state); return copy[9]! }],
  ['hash the state', () => hash(state)],
]
const ms = (f: () => number) => { const t = performance.now(); const x = f(); return [performance.now() - t, x] as const }
console.log(`${R} regions, ${N} nodes, ${E} stretches, state ${words} words; node ${process.version}`)
const cold = jobs.map(([, f]) => ms(f)[0])
for (const [, f] of jobs) for (let i = 0; i < 30; i++) f()
const rows = jobs.map(([name, f], j) => { const t: number[] = []; let x = 0; for (let i = 0; i < 31; i++) { const [a, b] = ms(f); t.push(a); x = b } t.sort((a, b) => a - b); return [name, cold[j]!, t[15]!, t[30]!, x] as const })
for (const [n, c, m, w, x] of rows) console.log(`${n.padEnd(34)} first ${c.toFixed(2).padStart(7)}  median ${m.toFixed(3).padStart(8)}  worst ${w.toFixed(2).padStart(7)} ms  = ${x}`)
passes = loads = 0; freight(spare0.slice(), want0.slice(), room0.slice()); console.log(`freight: ${passes} searches, ${loads} loads`)
if (process.argv[2] === 'c') { // the same numbers to C, for the same answers
  const dir = process.argv[3]!, all = [[N, G, W, R, E], first, to, via, cost, room0, spare0, want0, rec, stand, stock0].map((a) => Int32Array.from(a)); writeFileSync(dir + '/in.bin', Buffer.concat(all.map((a) => Buffer.from(a.buffer))))
  execFileSync('clang', ['-O2', '-o', dir + '/kernel', new URL('./kernel.c', import.meta.url).pathname]); console.log(execFileSync(dir + '/kernel', [dir + '/in.bin']).toString())
}
