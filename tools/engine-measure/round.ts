// Throwaway: the rules ENGINE.md chose after the review (brief 28): carriage with true best coverage, one grant for all claims, hashing by table.
// Checks each against a slower, independent answer, then times it. Real land graph, invented amounts. `node tools/engine-measure/round.ts`
import { readFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { TABLES, words } from './layout.ts'
export type Graph = { N: number; E: number; a: Int32Array; b: Int32Array; days: Int32Array; single: Uint8Array; first: Int32Array; arc: Int32Array }
export const graph = (N: number, links: [number, number, number, number][]): Graph => {
  const E = links.length, g = { N, E, a: new Int32Array(E), b: new Int32Array(E), days: new Int32Array(E), single: new Uint8Array(E), first: new Int32Array(N + 1), arc: new Int32Array(2 * E) }
  links.forEach(([a, b, d, s], e) => { g.a[e] = a; g.b[e] = b; g.days[e] = d; g.single[e] = s; g.first[a + 1]!++; g.first[b + 1]!++ })
  for (let i = 0; i < N; i++) g.first[i + 1]! += g.first[i]!
  const p = g.first.slice(); links.forEach(([a, b], e) => { g.arc[p[a]!++] = 2 * e; g.arc[p[b]!++] = 2 * e + 1 }); return g
}
const head = (g: Graph, k: number) => (k & 1 ? g.a[k >> 1]! : g.b[k >> 1]!)
let hn = 0, heap = new Float64Array(20000)
const push = (k: number) => { let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (heap[p]! <= k) break; heap[i] = heap[p]!; i = p } heap[i] = k }
const pop = () => { const top = heap[0]!, last = heap[--hn]!; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && heap[c + 1]! < heap[c]!) c++; if (heap[c]! >= last) break; heap[i] = heap[c]!; i = c } heap[i] = last; return top }
/** Room left: two numbers a stretch, out and back. Single track keeps one number, in the first. */
const roomOf = (g: Graph, room: Int32Array, k: number) => room[g.single[k >> 1] ? k & ~1 : k]!
export const count = { searches: 0, loads: 0, longest: 0 }
/**
 * Best coverage: the most that can arrive, and of all ways to do that the fewest tonne-days. One good. Takes from spare, want and room.
 * Flow on a stretch is one signed number, so a later load may turn an earlier one round. `turn` gives equal places their order.
 */
export function best(g: Graph, spare: Int32Array, want: Int32Array, room: Int32Array, turn: Int32Array): number {
  const { N, E } = g, f = new Int32Array(E), pi = new Float64Array(N), d = new Float64Array(N), at = new Int32Array(N), level = new Int32Array(N), queue = new Int32Array(N), back = new Int32Array(N)
  const s0 = spare.slice(), w0 = want.slice()
  const place = new Int32Array(N); for (let i = 0; i < N; i++) place[turn[i]!] = i
  const left = (k: number) => { const e = k >> 1, x = k & 1 ? -f[e]! : f[e]!; return x < 0 ? -x : roomOf(g, room, k) - x }
  const price = (k: number) => { const x = k & 1 ? -f[k >> 1]! : f[k >> 1]!; return x < 0 ? -g.days[k >> 1]! : g.days[k >> 1]! }
  let moved = 0
  for (;;) {
    count.searches++; hn = 0
    for (let i = 0; i < N; i++) if (spare[i]! > 0) { d[i] = 0 - pi[i]!; push(d[i]! * 1024 + turn[i]!) } else d[i] = Infinity
    while (hn > 0) {
      const top = pop(), dd = Math.floor(top / 1024), u = place[top - dd * 1024]!
      if (dd > d[u]!) continue
      for (let q = g.first[u]!; q < g.first[u + 1]!; q++) { const k = g.arc[q]!; if (left(k) <= 0) continue; const v = head(g, k), nd = dd + price(k) + pi[u]! - pi[v]!; if (nd < d[v]!) { d[v] = nd; push(nd * 1024 + turn[v]!) } }
    }
    // distances in true days; only places with a want at the least distance are served in this phase
    let least = Infinity; for (let i = 0; i < N; i++) if (d[i]! < Infinity) { const t = d[i]! + pi[i]!; if (want[i]! > 0 && t < least) least = t }
    if (least === Infinity) break
    for (let i = 0; i < N; i++) pi[i] = Math.min(d[i]! + pi[i]!, least)
    for (;;) { // fill every shortest way: breadth first for levels, then depth first
      level.fill(-1); let qh = 0, qt = 0, hit = false
      for (let j = 0; j < N; j++) { const i = place[j]!; if (spare[i]! > 0 && pi[i] === 0) { level[i] = 0; queue[qt++] = i } }
      while (qh < qt) { const u = queue[qh++]!; if (want[u]! > 0 && pi[u] === least) hit = true; for (let q = g.first[u]!; q < g.first[u + 1]!; q++) { const k = g.arc[q]!, v = head(g, k); if (level[v]! < 0 && left(k) > 0 && pi[v] === pi[u]! + price(k)) { level[v] = level[u]! + 1; queue[qt++] = v } } }
      if (!hit) break
      for (let i = 0; i < N; i++) at[i] = g.first[i]!
      for (let j = 0; j < N; j++) { const s = place[j]!; if (level[s] !== 0) continue
        let u = s
        while (spare[s]! > 0) {
          if (want[u]! > 0 && pi[u] === least) { let can = Math.min(spare[s]!, want[u]!), v = u; while (v !== s) { can = Math.min(can, left(back[v]!)); v = head(g, back[v]! ^ 1) }
            spare[s]! -= can; want[u]! -= can; moved += can; for (v = u; v !== s; v = head(g, back[v]! ^ 1)) { const k = back[v]!; f[k >> 1]! += k & 1 ? -can : can } u = s; continue }
          let went = false
          for (; at[u]! < g.first[u + 1]!; at[u]!++) { const k = g.arc[at[u]!]!, v = head(g, k); if (level[v] === level[u]! + 1 && left(k) > 0 && pi[v] === pi[u]! + price(k)) { back[v] = k; u = v; went = true; break } }
          if (!went) { if (u === s) break; const k = back[u]!; u = head(g, k ^ 1); at[u]!++ }
        } }
    }
  }
  // named loads: walk the flow from each store until nothing is left of it, and take its room
  const sent = new Int32Array(N), got = new Int32Array(N); for (let i = 0; i < N; i++) { sent[i] = s0[i]! - spare[i]!; got[i] = w0[i]! - want[i]! }
  for (let e = 0; e < E; e++) if (f[e]) room[g.single[e] ? 2 * e : 2 * e + (f[e]! < 0 ? 1 : 0)]! -= Math.abs(f[e]!)
  for (let i = 0; i < N; i++) at[i] = g.first[i]!
  for (let s = 0; s < N; s++) while (sent[s]! > 0) { let u = s, can = sent[s]!, days = 0
    while (got[u]! <= 0) { let k = g.arc[at[u]!]!; while ((k & 1 ? -f[k >> 1]! : f[k >> 1]!) <= 0) k = g.arc[++at[u]!]!; can = Math.min(can, Math.abs(f[k >> 1]!)); days += g.days[k >> 1]!; u = head(g, k); back[u] = k }
    can = Math.min(can, got[u]!); got[u]! -= can; for (let v = u; v !== s; v = head(g, back[v]! ^ 1)) { const k = back[v]!; f[k >> 1]! += k & 1 ? can : -can } sent[s]! -= can; count.loads++; count.longest = Math.max(count.longest, days) }
  return moved
}
/** The cheaper way: each search serves every want it reaches from the store its branch hangs on; repeated until nothing moves. No limit on searches. */
export function near(g: Graph, spare: Int32Array, want: Int32Array, room: Int32Array, turn: Int32Array): number {
  const { N } = g, d = new Int32Array(N), by = new Int32Array(N), place = new Int32Array(N); for (let i = 0; i < N; i++) place[turn[i]!] = i
  let moved = 0
  for (;;) { count.searches++; hn = 0; let did = false
    for (let i = 0; i < N; i++) { by[i] = -1; if (spare[i]! > 0) { d[i] = 0; push(turn[i]!) } else d[i] = 2e9 }
    while (hn > 0) { const top = pop(), dd = Math.floor(top / 1024), u = place[top - dd * 1024]!; if (dd > d[u]!) continue
      if (want[u]! > 0) { let can = want[u]!, v = u; while (by[v]! >= 0) { can = Math.min(can, roomOf(g, room, by[v]!)); v = head(g, by[v]! ^ 1) } can = Math.min(can, spare[v]!)
        if (can > 0) { spare[v]! -= can; want[u]! -= can; moved += can; did = true; count.loads++; for (let x = u; by[x]! >= 0; x = head(g, by[x]! ^ 1)) room[g.single[by[x]! >> 1] ? by[x]! & ~1 : by[x]!]! -= can } }
      for (let q = g.first[u]!; q < g.first[u + 1]!; q++) { const k = g.arc[q]!; if (roomOf(g, room, k) <= 0) continue; const v = head(g, k), nd = dd + g.days[k >> 1]!; if (nd < d[v]!) { d[v] = nd; by[v] = k; push(nd * 1024 + turn[v]!) } } }
    if (!did) return moved }
}
/**
 * One grant for all claims of a closing. A claim is complete or it does not run: units, and what one unit takes of up to 8 things.
 * In each rank all get the same share of the scarcest thing they use, then the rest goes unit by unit in the order of `turn`. River water counts at every place downstream.
 */
export type Asks = { n: number; rank: Int32Array; units: Float64Array; from: Int32Array; thing: Int32Array; per: Float64Array; turn: Int32Array }
export function grant(asks: Asks, have: Float64Array, ranks: number, below: Int32Array, got: Float64Array): void {
  const { rank, units, from, thing, per } = asks, sum = new Float64Array(have.length), share = new Float64Array(asks.n), start = new Int32Array(ranks + 1)
  for (let i = 0; i < asks.n; i++) start[rank[i]! + 1]!++
  for (let r = 0; r < ranks; r++) start[r + 1]! += start[r]!
  const line = new Int32Array(asks.n), fill = start.slice(); for (let j = 0; j < asks.n; j++) { const i = asks.turn[j]!; line[fill[rank[i]!]!++] = i }
  const take = (i: number, n: number) => { got[i]! += n; for (let q = from[i]!; q < from[i + 1]!; q++) { const x = n * per[q]!; for (let t = thing[q]!; t >= 0; t = below[t]!) have[t]! -= x } }
  for (let pass = 0; pass < 2; pass++) for (let r = 0; r < ranks; r++) {
    const a = start[r]!, b = start[r + 1]!; sum.fill(0)
    for (let j = a; j < b; j++) { const i = line[j]!, n = units[i]! - got[i]!; if (n > 0) for (let q = from[i]!; q < from[i + 1]!; q++) { const x = n * per[q]!; for (let t = thing[q]!; t >= 0; t = below[t]!) sum[t]! += x } }
    for (let t = 0; t < sum.length; t++) sum[t] = sum[t]! > have[t]! ? Math.floor(have[t]! * 1000 / sum[t]!) : 1000 // now the share, from one picture, before anyone takes
    for (let j = a; j < b; j++) { const i = line[j]!; let s = 1000; for (let q = from[i]!; q < from[i + 1]!; q++) for (let t = thing[q]!; t >= 0; t = below[t]!) if (sum[t]! < s) s = sum[t]!; share[j] = Math.floor((units[i]! - got[i]!) * s / 1000) }
    for (let j = a; j < b; j++) if (share[j]! > 0) take(line[j]!, share[j]!)
    for (let j = a; j < b; j++) { const i = line[j]!; let n = units[i]! - got[i]!; for (let q = from[i]!; n > 0 && q < from[i + 1]!; q++) for (let t = thing[q]!; t >= 0; t = below[t]!) { const x = have[t]!; if (x < n * per[q]!) n = Math.floor(x / per[q]!) } if (n > 0) take(i, n) }
  }
}
// ---- checks
const mix = (a: number, b: number, c: number) => { let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b) ^ Math.imul(c + 13, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) % 1000000 }
const order = (n: number, key: number) => { const x = Array.from({ length: n }, (_, i) => i).sort((a, b) => mix(a, key, 90) - mix(b, key, 90) || a - b), t = new Int32Array(n); x.forEach((i, j) => { t[i] = j }); return t }
const must = (ok: boolean, what: string) => { if (!ok) throw new Error(what) }
/** An independent largest flow: one path at a time on a plain matrix. And the cheapest cost for it by Bellman and Ford. */
function plain(N: number, links: [number, number, number, number][], spare: Int32Array, want: Int32Array, room: Int32Array): [number, number] {
  const S = N, T = N + 1, arcs: [number, number, number, number][] = [], add = (a: number, b: number, c: number, w: number) => { arcs.push([a, b, c, w], [b, a, 0, -w]) }
  links.forEach(([a, b, w, s], e) => { add(a, b, room[2 * e]!, w); add(b, a, room[s ? 2 * e : 2 * e + 1]!, w) }); for (let i = 0; i < N; i++) { add(S, i, spare[i]!, 0); add(i, T, want[i]!, 0) }
  let flow = 0, cost = 0
  for (;;) { const d = Array(N + 2).fill(Infinity) as number[], by = Array(N + 2).fill(-1) as number[]; d[S] = 0; for (let i = 0; i < N + 2; i++) arcs.forEach(([a, b, c, w], k) => { if (c > 0 && d[a]! + w < d[b]!) { d[b] = d[a]! + w; by[b] = k } }); if (d[T] === Infinity) return [flow, cost]
    let can = Infinity; for (let v = T; v !== S; v = arcs[by[v]!]![0]) can = Math.min(can, arcs[by[v]!]![2]); for (let v = T; v !== S; v = arcs[by[v]!]![0]) { arcs[by[v]!]![2] -= can; arcs[by[v]! ^ 1]![2] += can } flow += can; cost += can * d[T]! }
}
{ let gap = 0, most = 0, greedy = 0
  for (let t = 0; t < 2000; t++) { const N = 4 + mix(t, 0, 1) % 7, links: [number, number, number, number][] = []; for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) if (mix(t, a * 20 + b, 2) < 450000) links.push([a, b, 1 + mix(t, a * 20 + b, 3) % 9, mix(t, a * 20 + b, 4) % 2])
    const spare = new Int32Array(N), want = new Int32Array(N); for (let i = 0; i < N; i++) { const x = mix(t, i, 5) % 21 - 10; if (x > 0) spare[i] = x; else want[i] = -x }
    const room = new Int32Array(2 * links.length).map((_, i) => 1 + mix(t, i, 6) % 8), g = graph(N, links), a = [spare.slice(), want.slice(), room.slice()] as const, b = [spare.slice(), want.slice(), room.slice()] as const
    const x = best(g, ...a, order(N, t)), [y, cost] = plain(N, links, spare, want, room); must(x === y, `coverage ${x}, should be ${y}, world ${t}`)
    let days = 0; for (let e = 0; e < links.length; e++) days += g.days[e]! * ((room[2 * e]! - a[2][2 * e]!) + (room[2 * e + 1]! - a[2][2 * e + 1]!)); must(days === cost, `days ${days}, should be ${cost}, world ${t}`); must(a[2].every((n) => n >= 0) && a[0].every((n) => n >= 0) && a[1].every((n) => n >= 0), 'below nothing')
    const z = near(g, ...b, order(N, t)); most += y; greedy += z; if (z < y) gap++ }
  console.log(`2,000 small worlds: best coverage equals an independent answer in amount and in days. The cheaper way falls short in ${gap}, by ${((1 - greedy / most) * 100).toFixed(2)}% in all`)
  const g = graph(4, [[0, 1, 2, 1], [1, 2, 1, 1], [2, 3, 2, 1]]), s = Int32Array.of(1, 0, 1, 0), w = Int32Array.of(0, 1, 0, 1); must(best(g, s, w, Int32Array.of(1, 1, 1, 1, 1, 1), order(4, 1)) === 2, 'finding 5'); console.log('finding 5: both are fed') }
const asksOf = (list: [rank: number, units: number, ...[number, number][]][], turn?: number[]): Asks => { const from = [0], thing: number[] = [], per: number[] = []; for (const [, , ...n] of list) { for (const [t, p] of n) { thing.push(t); per.push(p) } from.push(thing.length) } return { n: list.length, rank: Int32Array.from(list.map((a) => a[0])), units: Float64Array.from(list.map((a) => a[1])), from: Int32Array.from(from), thing: Int32Array.from(thing), per: Float64Array.from(per), turn: Int32Array.from(turn ?? list.map((_, i) => i)) } }
{ const none = new Int32Array(4).fill(-1), got = new Float64Array(2); grant(asksOf([[0, 100, [0, 580]], [1, 58, [0, 1000]]]), Float64Array.of(58000, 0, 0, 0), 2, none, got); must(got[0] === 100 && got[1] === 0, 'finding 1')
  const river = Int32Array.of(1, -1, -1, -1), water = new Float64Array(2); grant(asksOf([[0, 80, [0, 1]], [0, 80, [1, 1]]]), Float64Array.of(100, 100, 0, 0), 1, river, water); must(water[0] === 50 && water[1] === 50, 'river ' + water)
  const back = new Float64Array(2); grant(asksOf([[0, 10, [0, 1], [1, 1]], [1, 10, [0, 1]]]), Float64Array.of(10, 4, 0, 0), 2, none, back); must(back[0] === 4 && back[1] === 6, 'release'); console.log('finding 1: 58 t of coal make 100 MWh and no steel; two river towns get 50 and 50; what a stopped claim does not use goes to the next') }
// ---- time
const regions = JSON.parse(readFileSync(new URL('../../src/render/planet/regions.json', import.meta.url), 'utf8')) as { id: string; near: string[]; sea: boolean; centre: [number, number]; basin: string }[]
const R = regions.length, N = R + 24, G = 16, at = new Map(regions.map((r, i) => [r.id, i])), links: [number, number, number, number][] = [], room0: number[] = []
const tie = (a: number, b: number, d: number, s: number, cap: number) => { links.push([a, b, d, s]); room0.push(cap, cap) }
regions.forEach((r, i) => { for (const n of r.near) { const j = at.get(n)!; if (i < j) tie(i, j, 2 + mix(i, j, 1) % 9, mix(i, j, 7) < 700000 ? 1 : 0, 200000 + mix(i, j, 2)) } if (r.sea) tie(i, R + Math.floor((r.centre[0] + 180) / 45) % 8 + 8 * (r.centre[1] > 25 ? 0 : r.centre[1] > -5 ? 1 : 2), 3, 0, 1500000) })
for (let z = 0; z < 24; z++) { tie(R + z, R + (z + 1) % 24, 8, 0, 8000000); if (z < 16) tie(R + z, R + z + 8, 8, 0, 8000000) }
const world = graph(N, links), turn = order(N, 7), spare0: Int32Array[] = [], want0: Int32Array[] = []
for (let g = 0; g < G + 2; g++) { const s = new Int32Array(N), w = new Int32Array(N); for (let r = 0; r < R; r++) { const x = mix(r, g, 3) - 500000; if (x > 0) s[r] = x >> 2; else w[r] = -x >> 2 } spare0.push(s); want0.push(w) }
let served = 0
const carry = (rules: ((...a: Parameters<typeof best>) => number)[], from = 0) => { const room = Int32Array.from(room0); served = 0; rules.forEach((f, g) => { served += f(world, spare0[g + from]!.slice(), want0[g + from]!.slice(), room, turn) }); return served }
const KINDS = 110, THINGS = 27, askN = R * KINDS, down = new Int32Array(R * THINGS + 1).fill(-1), list: Parameters<typeof asksOf>[0] = []
const basin = new Map<string, number>(); regions.forEach((r, i) => { const k = r.basin; if (!/Inland|Island/.test(k)) { if (basin.has(k)) down[basin.get(k)! * THINGS + 26] = i * THINGS + 26; basin.set(k, i) } })
for (let r = 0; r < R; r++) for (let k = 0; k < KINDS; k++) { const n: [number, number][] = [[r * THINGS + mix(r, k, 20) % 8, 100], [r * THINGS + mix(r, k, 21) % 8, 60], [r * THINGS + 24, 5], [r * THINGS + 25, 4]]; for (let q = 0; q < 3; q++) n.push([r * THINGS + 8 + mix(r * 200 + k, q, 22) % 16, 100 + mix(k, q, 23) % 9000]); if (k % 4 === 0) n.push([r * THINGS + 26, 50]); const one = new Map<number, number>(); for (const [t, p] of n) one.set(t, (one.get(t) ?? 0) + p) /* a claim names a thing once */; list.push([k % 6, 1 + mix(r, k, 24) % 4000, ...one]) }
const asks = asksOf(list, Array.from(order(askN, 3))), have0 = new Float64Array(R * THINGS + 1).map((_, i) => { const t = i % THINGS; return (t < 8 ? 9e6 : t < 24 ? 3e8 : t < 26 ? 7e5 : 1.5e6) * (50 + mix(i, 0, 25) % 100) / 100 }), got = new Float64Array(askN)
const settle = () => { const have = have0.slice(); got.fill(0); grant(asks, have, 6, down, got); for (const h of have) must(h >= 0, 'overdrawn'); return got.reduce((a, b) => a + b, 0) }
const state = new Int32Array(words).map((_, i) => mix(i, 5, 12)), hash = (from: number, n: number) => { let h = 0x811c9dc5; for (let i = from; i < from + n; i++) h = Math.imul(h ^ state[i]!, 0x01000193); return h >>> 0 }
const open = new Set(['consignment', 'pledge', 'word', 'track', 'seat', 'card', 'ballot', 'meeting', 'project', 'mandate', 'promised'])
const spots: [number, number, boolean][] = []; { let p = 0; for (const t of TABLES) { spots.push([p, t[2], open.has(t[0])]); p += t[2] } }
const byTable = (all: boolean) => { let h = 0; for (const [p, n, o] of spots) if (all || o) h = Math.imul(h ^ hash(p, n), 0x01000193); return h >>> 0 }
const b2 = [best, best], n14 = Array(14).fill(near) as (typeof near)[], b14 = Array(14).fill(best) as (typeof best)[]
const jobs: [string, () => number][] = [
  ['carriage: all 16 goods, the cheaper way', () => carry([near, near, ...n14])], ['carriage: 2 goods best, 14 the cheaper way', () => carry([...b2, ...n14])], ['carriage: all 16 goods best', () => carry([...b2, ...b14])],
  ['one good, best', () => carry([best])], ['one good, the cheaper way', () => carry([near])], ['current, noon and evening, best', () => carry(b2, 16)],
  ['grant, 34,650 claims on 27 things a region', settle], ['hash, every table', () => byTable(true)], ['hash, tables an open turn can write', () => byTable(false)],
]
console.log(`${R} regions, ${N} places, ${links.length} stretches; node ${process.version}; load ${loadavg().map((n) => n.toFixed(1)).join(' ')}`)
for (const [name, f] of jobs) { count.searches = count.loads = count.longest = 0; const c = performance.now(); const x = f(), cold = performance.now() - c, seen = `${count.searches} searches, ${count.loads} loads, longest ${count.longest} days`; for (let i = 0; i < 10; i++) f(); const t = Array.from({ length: 31 }, () => { const s = performance.now(); f(); return performance.now() - s }).sort((a, b) => a - b); console.log(`${name.padEnd(48)} first ${cold.toFixed(1).padStart(6)}  median ${t[15]!.toFixed(2).padStart(7)}  worst ${t[30]!.toFixed(2).padStart(7)} ms  = ${x}  ${seen}`) }
{ const s = new Int32Array(N), w = new Int32Array(N), hub = graph(N, Array.from({ length: R - 1 }, (_, i) => [0, i + 1, 2, 0] as [number, number, number, number])), rm = new Int32Array(2 * (R - 1)).fill(1000); for (let i = 1; i < R; i++) s[i] = 100; w[0] = 31400
  for (const [n, f] of [['best', best], ['cheaper', near]] as const) { const t = Array.from({ length: 31 }, () => { const q = performance.now(); must(f(hub, s.slice(), w.slice(), rm.slice(), turn) === 31400, 'hub'); return performance.now() - q }).sort((a, b) => a - b); console.log(`one hub, 314 stores, ${n}: median ${t[15]!.toFixed(2)} worst ${t[30]!.toFixed(2)} ms`) } }
