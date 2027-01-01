// Throwaway: the rules ENGINE.md chose after both reviews (brief 28): carriage with true best coverage and timely loads first,
// one grant for all claims with current made inside the claim that uses it, and hashing by table.
// Checks each against a slower, independent answer, then times it. Real land graph, invented amounts. `node tools/engine-measure/round.ts`
import { readFileSync } from 'node:fs'
import { loadavg } from 'node:os'
import { TABLES, cellsOf, words } from './layout.ts'
export type Graph = { N: number; E: number; a: Int32Array; b: Int32Array; days: Int32Array; first: Int32Array; arc: Int32Array }
export const graph = (N: number, links: [number, number, number, number][]): Graph => {
  const E = links.length, g = { N, E, a: new Int32Array(E), b: new Int32Array(E), days: new Int32Array(E), first: new Int32Array(N + 1), arc: new Int32Array(2 * E) }
  links.forEach(([a, b, d], e) => { g.a[e] = a; g.b[e] = b; g.days[e] = d; g.first[a + 1]!++; g.first[b + 1]!++ })
  for (let i = 0; i < N; i++) g.first[i + 1]! += g.first[i]!
  const p = g.first.slice(); links.forEach(([a, b], e) => { g.arc[p[a]!++] = 2 * e; g.arc[p[b]!++] = 2 * e + 1 }); return g
}
const head = (g: Graph, k: number) => (k & 1 ? g.a[k >> 1]! : g.b[k >> 1]!)
let hn = 0, heap = new Float64Array(20000)
const push = (k: number) => { let i = hn++; while (i > 0) { const p = (i - 1) >> 1; if (heap[p]! <= k) break; heap[i] = heap[p]!; i = p } heap[i] = k }
const pop = () => { const top = heap[0]!, last = heap[--hn]!; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && heap[c + 1]! < heap[c]!) c++; if (heap[c]! >= last) break; heap[i] = heap[c]!; i = c } heap[i] = last; return top }
/** Trips a stretch can make: each goes out and comes back, so single track spends two paths on it. Every trip gives its load of room both ways. */
export const trips = (single: boolean, paths: number, sets: number, days: number, crews: number, left = 90) => Math.min(single ? paths >> 1 : paths, Math.floor(sets * left / (2 * days + 1)), crews)
export const count = { searches: 0, loads: 0, longest: 0, legs: 0, late: 0 }
export type Load = { from: number; to: number; amount: number; days: number; way: number[] }
/**
 * Best coverage: the most that can arrive, and of all ways to do that the fewest tonne-days. One good. Takes from spare, want and room.
 * Flow on a stretch is one signed number, so a later load may turn an earlier one round. `turn` gives equal places their order.
 */
export function best(g: Graph, spare: Int32Array, want: Int32Array, room: Int32Array, turn: Int32Array, out?: Load[]): number {
  const { N, E } = g, f = new Int32Array(E), pi = new Float64Array(N), d = new Float64Array(N), at = new Int32Array(N), level = new Int32Array(N), queue = new Int32Array(N), back = new Int32Array(N)
  const s0 = spare.slice(), w0 = want.slice()
  const place = new Int32Array(N); for (let i = 0; i < N; i++) place[turn[i]!] = i
  const left = (k: number) => { const e = k >> 1, x = k & 1 ? -f[e]! : f[e]!; return x < 0 ? -x : room[k]! - x }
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
  for (let e = 0; e < E; e++) if (f[e]) room[2 * e + (f[e]! < 0 ? 1 : 0)]! -= Math.abs(f[e]!)
  for (let i = 0; i < N; i++) at[i] = g.first[i]!
  for (let s = 0; s < N; s++) while (sent[s]! > 0) { let u = s, can = sent[s]!, days = 0
    while (got[u]! <= 0) { let k = g.arc[at[u]!]!; while ((k & 1 ? -f[k >> 1]! : f[k >> 1]!) <= 0) k = g.arc[++at[u]!]!; can = Math.min(can, Math.abs(f[k >> 1]!)); days += g.days[k >> 1]!; u = head(g, k); back[u] = k }
    can = Math.min(can, got[u]!); got[u]! -= can; const way: number[] = []; for (let v = u; v !== s; v = head(g, back[v]! ^ 1)) { const k = back[v]!; way.unshift(k); f[k >> 1]! += k & 1 ? can : -can } sent[s]! -= can; count.loads++; count.longest = Math.max(count.longest, days); count.legs = Math.max(count.legs, way.length); out?.push({ from: s, to: u, amount: can, days, way }) }
  return moved
}
/**
 * What can still arrive in time comes first, then the most that arrives at all, then the fewest tonne-days.
 * If every load of the best coverage is in time, no other can have more in time, and it stands. Only else are stores and wants paired within the days left.
 */
export function timely(g: Graph, spare: Int32Array, want: Int32Array, room: Int32Array, turn: Int32Array, left: number, out: Load[] = []): number {
  const { N } = g, a = [spare.slice(), want.slice(), room.slice()] as const, first: Load[] = []
  best(g, ...a, turn, first); const inTime = (l: Load[]) => l.reduce((n, x) => n + (x.days <= left ? x.amount : 0), 0), days = (l: Load[]) => l.reduce((n, x) => n + x.days * x.amount, 0), all = (l: Load[]) => l.reduce((n, x) => n + x.amount, 0)
  const keep = (l: Load[], x: readonly [Int32Array, Int32Array, Int32Array]) => { spare.set(x[0]); want.set(x[1]); room.set(x[2]); out.push(...l); return all(l) }
  if (first.every((l) => l.days <= left)) return keep(first, a)
  count.late++
  const b = [spare.slice(), want.slice(), room.slice()] as const, second: Load[] = [], d = new Float64Array(N), by = new Int32Array(N)
  const from = (s: number, shut: Uint8Array | null) => { d.fill(Infinity); by.fill(-1); d[s] = 0; hn = 0; push(s); while (hn > 0) { const top = pop(), dd = Math.floor(top / 1024), u = top - dd * 1024; if (dd > d[u]!) continue; for (let q = g.first[u]!; q < g.first[u + 1]!; q++) { const k = g.arc[q]!, v = head(g, k), nd = dd + g.days[k >> 1]!; if (b[2][k]! > 0 && !shut?.[v] && nd <= left && nd < d[v]!) { d[v] = nd; by[v] = k; push(nd * 1024 + v) } } } }
  for (;;) { // pair, send by the shortest way with room, and pair what is left again
    const pairs: [number, number, number, number][] = []
    for (let s = 0; s < N; s++) if (b[0][s]! > 0) { from(s, null); for (let t = 0; t < N; t++) if (b[1][t]! > 0 && d[t]! <= left) pairs.push([s, t, d[t]!, 0]) }
    if (!pairs.length) break
    if (heap.length < pairs.length * 4) heap = new Float64Array(pairs.length * 4)
    const pg = graph(N, pairs), rm = new Int32Array(2 * pairs.length); pairs.forEach(([s, t], e) => { rm[2 * e] = Math.min(b[0][s]!, b[1][t]!) })
    const match: Load[] = [], n0 = { ...count }; best(pg, b[0].slice(), b[1].slice(), rm, turn, match); Object.assign(count, n0)
    let did = false
    for (const m of match) { let need = m.amount; while (need > 0) { from(m.from, null); if (d[m.to] === Infinity) break; const way: number[] = []; let can = need; for (let v = m.to; v !== m.from; v = head(g, by[v]! ^ 1)) { way.unshift(by[v]!); can = Math.min(can, b[2][by[v]!]!) } for (const k of way) b[2][k]! -= can; b[0][m.from]! -= can; b[1][m.to]! -= can; need -= can; did = true; second.push({ from: m.from, to: m.to, amount: can, days: d[m.to]!, way }) } }
    if (!did) break
  }
  best(g, ...b, turn, second)
  const x = inTime(first), y = inTime(second)
  return y > x || (y === x && (all(second) > all(first) || (all(second) === all(first) && days(second) < days(first)))) ? keep(second, b) : keep(first, a)
}
/** The cheaper way: each search serves every want it reaches from the store its branch hangs on; repeated until nothing moves. No limit on searches. */
export function near(g: Graph, spare: Int32Array, want: Int32Array, room: Int32Array, turn: Int32Array): number {
  const { N } = g, d = new Int32Array(N), by = new Int32Array(N), place = new Int32Array(N); for (let i = 0; i < N; i++) place[turn[i]!] = i
  let moved = 0
  for (;;) { count.searches++; hn = 0; let did = false
    for (let i = 0; i < N; i++) { by[i] = -1; if (spare[i]! > 0) { d[i] = 0; push(turn[i]!) } else d[i] = 2e9 }
    while (hn > 0) { const top = pop(), dd = Math.floor(top / 1024), u = place[top - dd * 1024]!; if (dd > d[u]!) continue
      if (want[u]! > 0) { let can = want[u]!, v = u; while (by[v]! >= 0) { can = Math.min(can, room[by[v]!]!); v = head(g, by[v]! ^ 1) } can = Math.min(can, spare[v]!)
        if (can > 0) { spare[v]! -= can; want[u]! -= can; moved += can; did = true; count.loads++; for (let x = u; by[x]! >= 0; x = head(g, by[x]! ^ 1)) room[by[x]!]! -= can } }
      for (let q = g.first[u]!; q < g.first[u + 1]!; q++) { const k = g.arc[q]!; if (room[k]! <= 0) continue; const v = head(g, k), nd = dd + g.days[k >> 1]!; if (nd < d[v]!) { d[v] = nd; by[v] = k; push(nd * 1024 + turn[v]!) } } }
    if (!did) return moved }
}
/**
 * One grant for all claims of a closing. A claim is complete or it does not run: units, and what one unit takes of each thing.
 * Current is no thing of its own. A unit that needs it takes, in the same bundle, what making it takes from the supply its region is at:
 * free current, then its stations, then lines from others. In each rank all get the same share of the scarcest thing they use, then the rest goes in the order of `turn`.
 * When a supply is what held a claim back, its region goes on to the next one. Nothing is ever taken back. River water counts at every place downstream.
 */
export type Asks = { n: number; rank: Int32Array; place: Int32Array; units: Float64Array; noon: Float64Array; dusk: Float64Array; from: Int32Array; thing: Int32Array; per: Float64Array; turn: Int32Array }
/** What one MWh takes from supply s of region r: list[(r * many + s)], pairs of thing and amount. Two lists, noon and evening. */
export type Supplies = { many: number; noon: [number, number][][]; dusk: [number, number][][] }
export const went = { goes: 0 }
export function grant(asks: Asks, have: Float64Array, ranks: number, R: number, by: Supplies, below: Int32Array, got: Float64Array, only = -1): void {
  const { rank, place, units, noon, dusk, from, thing, per } = asks, T = have.length, sum = new Float64Array(T), start = new Int32Array(ranks + 1), pn = new Int32Array(R), pd = new Int32Array(R), moved = new Uint8Array(2 * R), seen = new Int32Array(T).fill(-1)
  let size = 1 << 20, what = new Int32Array(size), much = new Float64Array(size), side = new Uint8Array(size), n = 0, head = 0
  for (let i = 0; i < asks.n; i++) start[rank[i]! + 1]!++
  for (let r = 0; r < ranks; r++) start[r + 1]! += start[r]!
  const line = new Int32Array(asks.n), fill = start.slice(), at = new Int32Array(asks.n + 1); for (let j = 0; j < asks.n; j++) { const i = asks.turn[j]!; line[fill[rank[i]!]!++] = i }
  // A bundle is written out once a go, at `at[j]`, and read four times: what, how much, and whether the claim itself (0), noon (1) or evening (2) needs it.
  const add = (t0: number, x: number, from: number) => { for (let t = t0; t >= 0; t = below[t]!) { const q = seen[t]!; if (q >= head && q < n && what[q] === t) { much[q]! += x; side[q]! |= from } else { seen[t] = n; what[n] = t; much[n] = x; side[n++] = from } } }
  const bundle = (i: number): void => { head = n; const r = place[i]!
    if ((noon[i]! > 0 && pn[r]! >= by.many) || (dusk[i]! > 0 && pd[r]! >= by.many)) return // no supply is left: an empty bundle
    if (n + 4096 > size) { size *= 2; const w = new Int32Array(size), m = new Float64Array(size), s = new Uint8Array(size); w.set(what); m.set(much); s.set(side); what = w; much = m; side = s }
    for (let q = from[i]!; q < from[i + 1]!; q++) add(thing[q]!, per[q]!, 0)
    if (noon[i]! > 0) { const l = by.noon[r * by.many + pn[r]!]!; for (let k = 0; k < l.length; k++) add(l[k]![0], l[k]![1] * noon[i]!, 1) }
    if (dusk[i]! > 0) { const l = by.dusk[r * by.many + pd[r]!]!; for (let k = 0; k < l.length; k++) add(l[k]![0], l[k]![1] * dusk[i]!, 2) } }
  for (let r = 0; r < ranks; r++) { if (only >= 0 && r !== only) continue
    const a = start[r]!, b = start[r + 1]!; let open = b - a; pn.fill(0); pd.fill(0)
    const live = line.slice(a, b)
    while (open > 0) { went.goes++; sum.fill(0); moved.fill(0); n = 0; seen.fill(-1)
      for (let j = 0; j < open; j++) { const i = live[j]!, x = units[i]! - got[i]!; at[j] = n; bundle(i); for (let q = at[j]!; q < n; q++) sum[what[q]!]! += x * much[q]! } at[open] = n
      for (let t = 0; t < T; t++) sum[t] = sum[t]! > have[t]! ? Math.floor(have[t]! * 1000 / sum[t]!) : 1000 // the share, from one picture, before anyone takes
      for (let j = 0; j < open; j++) { const i = live[j]!, e = at[j + 1]!; let s = at[j]! < e ? 1000 : 0; for (let q = at[j]!; q < e; q++) if (sum[what[q]!]! < s) s = sum[what[q]!]!
        const x = Math.floor((units[i]! - got[i]!) * s / 1000); if (x > 0) { got[i]! += x; for (let q = at[j]!; q < e; q++) have[what[q]!]! -= x * much[q]! } }
      let m = 0
      for (let j = 0; j < open; j++) { const i = live[j]!, h = at[j]!, e = at[j + 1]!, x = units[i]! - got[i]!; if (h === e || x <= 0) continue
        let most = x; for (let q = h; q < e; q++) { const y = have[what[q]!]!; if (y < most * much[q]!) most = Math.floor(y / much[q]!) } if (most > 0) { got[i]! += most; for (let q = h; q < e; q++) have[what[q]!]! -= most * much[q]! }
        if (most >= x) continue
        let held = 0, own = false; for (let q = h; q < e; q++) if (have[what[q]!]! < much[q]!) { held |= side[q]!; if (side[q] === 0) own = true }
        if (own || !held) continue // its own thing is gone: no other supply can help
        if (held & 1) moved[2 * place[i]!] = 1; if (held & 2) moved[2 * place[i]! + 1] = 1; live[m++] = i }
      for (let q = 0; q < R; q++) { if (moved[2 * q]) pn[q]!++; if (moved[2 * q + 1]) pd[q]!++ }
      open = m }
  }
}
// ---- checks
const mix = (a: number, b: number, c: number) => { let h = Math.imul(a + 1, 0x9e3779b1) ^ Math.imul(b + 7, 0x85ebca6b) ^ Math.imul(c + 13, 0xc2b2ae35); h = Math.imul(h ^ (h >>> 15), 0x2c1b3c6d); h = Math.imul(h ^ (h >>> 12), 0x297a2d39); return ((h ^ (h >>> 15)) >>> 0) % 1000000 }
const order = (n: number, key: number) => { const x = Array.from({ length: n }, (_, i) => i).sort((a, b) => mix(a, key, 90) - mix(b, key, 90) || a - b), t = new Int32Array(n); x.forEach((i, j) => { t[i] = j }); return t }
const must = (ok: boolean, what: string) => { if (!ok) throw new Error(what) }
/** An independent largest flow: one path at a time on a plain matrix. And the cheapest cost for it by Bellman and Ford. */
function plain(N: number, links: [number, number, number, number][], spare: Int32Array, want: Int32Array, room: Int32Array): [number, number] {
  const S = N, T = N + 1, arcs: [number, number, number, number][] = [], add = (a: number, b: number, c: number, w: number) => { arcs.push([a, b, c, w], [b, a, 0, -w]) }
  links.forEach(([a, b, w], e) => { add(a, b, room[2 * e]!, w); add(b, a, room[2 * e + 1]!, w) }); for (let i = 0; i < N; i++) { add(S, i, spare[i]!, 0); add(i, T, want[i]!, 0) }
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
{ // timely first. An independent answer for worlds of a few single loads: every way of sending each, one after the other
  const g = graph(4, [[0, 2, 1, 0], [0, 3, 4, 0], [1, 2, 4, 0], [1, 3, 5, 0]]), l: Load[] = []; timely(g, Int32Array.of(1, 1, 0, 0), Int32Array.of(0, 0, 1, 1), new Int32Array(8).fill(9), order(4, 1), 4, l); must(l.length === 2 && l.every((x) => x.days <= 4), 'four days left')
  let worlds = 0, short = 0, tried = 0
  for (let t = 0; t < 3000; t++) { const N = 5 + mix(t, 1, 41) % 2, links: [number, number, number, number][] = []; for (let a = 0; a < N; a++) for (let b = a + 1; b < N; b++) if (mix(t, a * 20 + b, 42) < 500000) links.push([a, b, 1 + mix(t, a * 20 + b, 43) % 5, 0]); if (!links.length) continue
    const spare = new Int32Array(N), want = new Int32Array(N), left = 3 + mix(t, 2, 44) % 5; for (let i = 0; i < N; i++) { const x = mix(t, i, 45) % 5 - 2; if (x > 0) spare[i] = x; else want[i] = -x }
    const room = new Int32Array(2 * links.length).map((_, i) => 1 + mix(t, i, 46) % 2), g = graph(N, links), s = spare.slice(), w = want.slice(), rm = room.slice(), out: Load[] = []; count.late = 0; timely(g, s, w, rm, order(N, t), left, out); if (!count.late) continue
    worlds++; const mine = out.reduce((n, l) => n + (l.days <= left ? l.amount : 0), 0); let top = 0, steps = 0
    const go = (i: number, sent: number, rest: number) => { if (steps++ > 60000) return; if (sent > top) top = sent; if (sent + rest <= top) return; while (i < N && spare[i]! - used[i]! <= 0) i++; if (i === N) return; used[i]!++
      const walk = (u: number, days: number, seen: number) => { if (wants[u]! > 0) { wants[u]!--; go(i, sent + 1, rest - 1); wants[u]!++ } for (let q = g.first[u]!; q < g.first[u + 1]!; q++) { const k = g.arc[q]!, v = k & 1 ? g.a[k >> 1]! : g.b[k >> 1]!; if (seen >> v & 1 || rooms[k]! <= 0 || days + g.days[k >> 1]! > left) continue; rooms[k]!--; walk(v, days + g.days[k >> 1]!, seen | 1 << v); rooms[k]!++ } }
      walk(i, 0, 1 << i); go(i, sent, rest - 1); used[i]!-- }
    const used = new Int32Array(N), wants = want.slice(), rooms = room.slice(); go(0, 0, spare.reduce((a, b) => a + b, 0)); if (steps > 60000) { continue } tried++; must(mine <= top, 'more than can be'); if (mine < top) short++ }
  console.log(`timely first: both loads of the four-day case arrive. ${worlds} small crowded worlds with a late load; in ${tried} every way could be tried, and in ${short} of them one more load could have been in time`) }
must(trips(true, 10, 1, 2, 99) === 5 && trips(false, 99, 1, 2, 99) === 18 && trips(true, 1980, 7, 2, 9999) === 126, 'trips'); console.log('ten single-track paths make five trips; one set on a two-day stretch makes 18, counted once')
type Claim = { rank: number; units: number; place?: number; noon?: number; dusk?: number; takes: [number, number][] }
const asksOf = (list: Claim[], turn?: number[]): Asks => { const from = [0], thing: number[] = [], per: number[] = []; for (const c of list) { for (const [t, p] of c.takes) { thing.push(t); per.push(p) } from.push(thing.length) } return { n: list.length, rank: Int32Array.from(list.map((a) => a.rank)), place: Int32Array.from(list.map((a) => a.place ?? 0)), units: Float64Array.from(list.map((a) => a.units)), noon: Float64Array.from(list.map((a) => a.noon ?? 0)), dusk: Float64Array.from(list.map((a) => a.dusk ?? 0)), from: Int32Array.from(from), thing: Int32Array.from(thing), per: Float64Array.from(per), turn: Int32Array.from(turn ?? list.map((_, i) => i)) } }
{ const none = new Int32Array(9).fill(-1), run = (list: Claim[], have: number[], supply: [number, number][][], ranks = 6, down = none) => { const got = new Float64Array(list.length), h = Float64Array.from(have); grant(asksOf(list), h, ranks, 2, { many: supply.length, noon: [...supply, ...supply], dusk: [...supply, ...supply] }, down, got); must(h.every((x) => x >= 0), 'overdrawn'); return [...got].join() }
  // things: 0 coal, 1 water, 2 workers, 3 free current
  const coal: [number, number][] = [[0, 580], [1, 1]]
  must(run([{ rank: 1, units: 100, dusk: 1, takes: [] }, { rank: 5, units: 58, takes: [[0, 1000]] }], [58000, 999, 0, 0], [coal]) === '100,0', 'coal')
  must(run([{ rank: 1, units: 1, takes: [[1, 1]] }, { rank: 5, units: 1, dusk: 1, takes: [] }], [9999, 1, 0, 0], [coal]) === '1,0', 'the mill took the drinking water')
  const kitchen: Claim = { rank: 1, units: 1, dusk: 1, takes: [[2, 1]] }, hands: [number, number][] = [[2, 1]]; must(run([kitchen, { rank: 2, units: 1, takes: [[2, 1]] }], [0, 0, 1, 0], [hands]) === '0,1', 'one worker') ; must(run([kitchen, { rank: 2, units: 0, takes: [[2, 1]] }], [0, 0, 2, 0], [hands]) === '1,0', 'two workers')
  must(run([{ rank: 4, units: 10, noon: 1, takes: [] }], [580 * 4, 4, 0, 3], [[[3, 1]], coal]) === '7', 'free first, then coal')
  must(run([{ rank: 0, units: 80, takes: [[0, 1]] }, { rank: 0, units: 80, takes: [[1, 1]] }], [100, 100, 0, 0], [coal], 6, Int32Array.of(1, -1, -1, -1)) === '50,50', 'river')
  console.log('grant: 58 t of coal make 100 MWh and no steel; drinking water is not spent on a mill; one worker gives one meal by hand, two run the kitchen; free current goes before coal; the river is shared') }
// ---- time
const regions = JSON.parse(readFileSync(new URL('../../src/render/planet/regions.json', import.meta.url), 'utf8')) as { id: string; near: string[]; sea: boolean; centre: [number, number]; basin: string }[]
const R = regions.length, N = R + 24, G = 16, at = new Map(regions.map((r, i) => [r.id, i])), links: [number, number, number, number][] = [], room0: number[] = []
const tie = (a: number, b: number, d: number, s: number, cap: number) => { links.push([a, b, d, s]); room0.push(cap, cap) }
regions.forEach((r, i) => { for (const n of r.near) { const j = at.get(n)!; if (i < j) tie(i, j, 2 + mix(i, j, 1) % 9, 0, mix(i, j, 7) < 700000 ? 100000 + (mix(i, j, 2) >> 1) : 200000 + mix(i, j, 2)) } if (r.sea) tie(i, R + Math.floor((r.centre[0] + 180) / 45) % 8 + 8 * (r.centre[1] > 25 ? 0 : r.centre[1] > -5 ? 1 : 2), 3, 0, 1500000) })
for (let z = 0; z < 24; z++) { tie(R + z, R + (z + 1) % 24, 8, 0, 8000000); if (z < 16) tie(R + z, R + z + 8, 8, 0, 8000000) }
const world = graph(N, links), turn = order(N, 7), spare0: Int32Array[] = [], want0: Int32Array[] = []
for (let g = 0; g < G + 2; g++) { const s = new Int32Array(N), w = new Int32Array(N); for (let r = 0; r < R; r++) { const x = mix(r, g, 3) - 500000; if (x > 0) s[r] = x >> 2; else w[r] = -x >> 2 } spare0.push(s); want0.push(w) }
let served = 0
const carry = (rules: ((...a: Parameters<typeof best>) => number)[], from = 0) => { const room = Int32Array.from(room0); served = 0; rules.forEach((f, g) => { served += f(world, spare0[g + from]!.slice(), want0[g + from]!.slice(), room, turn) }); return served }
const KINDS = 110, MANY = 6, THINGS = 40, askN = R * KINDS, down = new Int32Array(R * THINGS).fill(-1), list: Claim[] = []
// things of a region: 0-7 minutes of 8 groups, 8-23 goods, 24 water, 25 and 26 free noon and evening, 27-29 lines of 3 kinds of station, 30-33 room on 2 lines from others, noon and evening
const basin = new Map<string, number>(); regions.forEach((r, i) => { const k = r.basin; if (!/Inland|Island/.test(k)) { if (basin.has(k)) down[basin.get(k)! * THINGS + 24] = i * THINGS + 24; basin.set(k, i) } })
const supply: Supplies = { many: MANY, noon: [], dusk: [] }
for (let r = 0; r < R; r++) { const t = (k: number, at = r) => at * THINGS + k, far = (k: number) => at.get(regions[r]!.near[k % Math.max(1, regions[r]!.near.length)] ?? regions[r]!.id)!
  for (const [out, free, room] of [[supply.noon, 25, 30], [supply.dusk, 26, 32]] as const) { out.push([[t(free), 1]]); for (let k = 0; k < 3; k++) out.push([[t(27 + k), 1], [t(8 + 4 + k), [1, 260, 580][k]!], [t(k), 12], [t(24), 2]]); for (let k = 0; k < 2; k++) out.push([[t(room + k), 1], [t(29, far(k)), 1], [t(14, far(k)), 600], [t(2, far(k)), 12], [t(24, far(k)), 2]]) } }
for (let r = 0; r < R; r++) for (let k = 0; k < KINDS; k++) { const n: [number, number][] = [[mix(r, k, 20) % 8, 6000], [mix(r, k, 21) % 8, 3600]]; for (let q = 0; q < 3; q++) n.push([8 + mix(r * 200 + k, q, 22) % 16, 100 + mix(k, q, 23) % 9000]); if (k % 4 === 0) n.push([24, 50]); const one = new Map<number, number>(); for (const [t, p] of n) one.set(r * THINGS + t, (one.get(r * THINGS + t) ?? 0) + p); list.push({ rank: k % 6, units: 1 + mix(r, k, 24) % 4000, place: r, noon: k % 3 ? 5 : 0, dusk: k % 2 ? 4 : 0, takes: [...one] }) }
const asks = asksOf(list, Array.from(order(askN, 3))), have0 = new Float64Array(R * THINGS).map((_, i) => { const t = i % THINGS; return Math.floor((t < 8 ? 6e8 : t < 24 ? 4e8 : t === 24 ? 3e6 : t < 27 ? 3e5 : t < 30 ? 2e5 : 5e4) * (50 + mix(i, 0, 25) % 100) / 100) }), got = new Float64Array(askN)
const settle = () => { const have = have0.slice(); got.fill(0); went.goes = 0; grant(asks, have, 6, R, supply, down, got); for (const h of have) must(h >= 0, 'overdrawn'); count.searches = went.goes; return got.reduce((a, b) => a + b, 0) }
const state = new Int32Array(words).map((_, i) => mix(i, 5, 12)), hash = (from: number, n: number) => { let h = 0x811c9dc5; for (let i = from; i < from + n; i++) h = Math.imul(h ^ state[i]!, 0x01000193); return h >>> 0 }
const open = new Set(['head', 'stock', 'ledger', 'kit', 'project', 'track', 'want', 'load', 'committed', 'away', 'unserved', 'choice', 'meeting', 'judged', 'mandate', 'card', 'pledge', 'word', 'rule', 'seat', 'ballot', 'power', 'sky'])
const spots: [number, number, boolean][] = [], kept: number[] = []; { let p = 0; for (const t of TABLES) { const n = cellsOf(t); spots.push([p, n, open.has(t[0])]); p += n } }
const byTable = (all: boolean) => { let h = 0; spots.forEach(([p, n, o], i) => { if (all || o || kept[i] === undefined) kept[i] = hash(p, n); h = Math.imul(h ^ kept[i]!, 0x01000193) }); return h >>> 0 }
byTable(true); for (const [p, n, o] of spots) if (o) state[p + (n >> 1)]!++; { const part = byTable(false), full = byTable(true); must(part === full, 'the parts do not give the whole'); console.log(`hash: after a change in all ${open.size} tables that play can write, the kept parts give the full hash`) }
const picture = new Int32Array(words)
const n14 = Array.from({ length: 14 }, () => near), b14 = Array.from({ length: 14 }, () => best), b2 = [best, best]
const jobs: [string, () => number][] = [
  ['carriage: all 16 goods, the cheaper way', () => carry([near, near, ...n14])], ['carriage: 2 goods best, 14 the cheaper way', () => carry([...b2, ...n14])], ['carriage: all 16 goods best', () => carry([...b2, ...b14])],
  ['the same, timely first with 90 days left', () => { const room = Int32Array.from(room0); let n = 0; for (let g = 0; g < 2; g++) n += timely(world, spare0[g]!.slice(), want0[g]!.slice(), room, turn, 90); for (let g = 2; g < 16; g++) n += near(world, spare0[g]!.slice(), want0[g]!.slice(), room, turn); return n }], ['one good, timely with 12 days left (some late)', () => timely(world, spare0[0]!.slice(), want0[0]!.slice(), Int32Array.from(room0), turn, 12)], ['one good, best', () => carry([best])], ['one good, the cheaper way', () => carry([near])], ['current, noon and evening, best', () => carry(b2, 16)],
  ['grant, 34,650 claims, current inside the claim', settle], ['copy the block', () => { picture.set(state); return picture[7]! }], ['hash, every table', () => byTable(true)], ['hash, tables an open turn can write', () => byTable(false)],
]
settle(); console.log(`who got what: ${got.reduce((h, x) => Math.imul(h ^ x, 0x01000193), 0x811c9dc5) >>> 0}`)
if (process.argv[2] === 'check') process.exit(0) // the answers alone, without the clock
console.log(`${R} regions, ${N} places, ${links.length} stretches; node ${process.version}; load ${loadavg().map((n) => n.toFixed(1)).join(' ')}`)
for (const [name, f] of jobs) { count.searches = count.loads = count.longest = count.legs = count.late = 0; const c = performance.now(); const x = f(), cold = performance.now() - c, seen = `${count.searches} searches, ${count.loads} loads, longest ${count.longest} days, ${count.legs} legs`; for (let i = 0; i < 10; i++) f(); const t = Array.from({ length: 31 }, () => { const s = performance.now(); f(); return performance.now() - s }).sort((a, b) => a - b); console.log(`${name.padEnd(48)} first ${cold.toFixed(1).padStart(6)}  median ${t[15]!.toFixed(2).padStart(7)}  worst ${t[30]!.toFixed(2).padStart(7)} ms  = ${x}  ${seen}`) }
{ const s = new Int32Array(N), w = new Int32Array(N), hub = graph(N, Array.from({ length: R - 1 }, (_, i) => [0, i + 1, 2, 0] as [number, number, number, number])), rm = new Int32Array(2 * (R - 1)).fill(1000); for (let i = 1; i < R; i++) s[i] = 100; w[0] = 31400
  for (const [n, f] of [['best', best], ['cheaper', near]] as const) { const t = Array.from({ length: 31 }, () => { const q = performance.now(); must(f(hub, s.slice(), w.slice(), rm.slice(), turn) === 31400, 'hub'); return performance.now() - q }).sort((a, b) => a - b); console.log(`one hub, 314 stores, ${n}: median ${t[15]!.toFixed(2)} worst ${t[30]!.toFixed(2)} ms`) } }
