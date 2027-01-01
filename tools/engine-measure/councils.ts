// Throwaway: three ways for 315 councils to choose what to build, on the real land graph with a small invented economy, over forty years.
// A: remembered thresholds. B: what one more is worth, then a settlement. C: B, with the first three choices tried eight rounds ahead.
// Figures are invented; it compares the ways with each other and says nothing about the world. `node tools/engine-measure/councils.ts [seeds]`
import { readFileSync } from 'node:fs'
const regions = JSON.parse(readFileSync(new URL('../../src/render/planet/regions.json', import.meta.url), 'utf8')) as { id: string; near: string[]; sea: boolean; centre: [number, number]; people: number }[]
const R = regions.length, N = R + 24, at = new Map(regions.map((r, i) => [r.id, i])), near: [number, number][][] = Array.from({ length: N }, () => [])
const join = (a: number, b: number, c: number) => { near[a]!.push([b, c]); near[b]!.push([a, c]) }
regions.forEach((r, i) => { for (const n of r.near) if (i < at.get(n)!) join(i, at.get(n)!, 3); if (r.sea) join(i, R + Math.floor((r.centre[0] + 180) / 45) % 8 + 8 * (r.centre[1] > 25 ? 0 : r.centre[1] > -5 ? 1 : 2), 2) })
for (let z = 0; z < 24; z++) { join(R + z, R + (z + 1) % 24, 2); if (z < 16) join(R + z, R + z + 8, 2) }
const pop = regions.map((r) => r.people), GOODS = ['grain', 'fertiliser', 'coal', 'steel', 'parts', 'cement'], G = 6
// kinds: 0 farm machinery, 1 kitchens, 2 fertiliser, 3 pits, 4 steel, 5 parts, 6 cement. One line of 0 or 1 serves a million people.
const IN: [number, number][][] = [[[4, 1], [2, 2]], [[4, 1], [2, 2]], [[2, 10]], [], [[2, 20]], [[3, 6]], [[2, 10]]], OUT: [number, number][] = [[-1, 60], [-1, 70], [1, 20], [2, 60], [3, 20], [4, 24], [5, 20]], K = 7
const HANDS = [0, 0, 50, 70, 80, 60, 50], COST: [number, number][] = [[3, 6], [5, 6], [4, 2]], BUILD = 300, LIFE = 80, HUNGER = 200
const rnd = (seed: number) => () => { seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const KEEP = Number(process.env.KEEP ?? 1.25), SETTLE = process.env.SETTLE !== '0' // how much better another choice must be; whether wishes are settled against what is already under way
type Way = 'A' | 'B' | 'C' | 'none'
export function play(way: Way, seed: number, rounds = 160) {
  const x = rnd(seed), stand: number[][] = [], coming: number[][][] = [], stock: number[][] = [], land = pop.map(() => 0.5 + 1.3 * x()), ore = pop.map(() => x() < 0.4), coal = pop.map(() => x() < 0.35)
  for (let r = 0; r < R; r++) { const p = pop[r]!, dev = x(), h = x() < 0.5 ? 2 * dev : 0.2; stand.push([p * (0.05 + 0.8 * dev), p * (0.03 + 0.3 * dev), p * 0.1 * h, coal[r] ? p * 0.22 * (0.5 + x()) : 0, ore[r] ? p * 0.08 * h : 0, p * 0.05 * h, p * 0.05 * h]); coming.push([Array(K).fill(0), Array(K).fill(0)]); stock.push([p * 20, p * 6, p * 8, p * 2, p * 1.5, p * 2]) }
  const may = (r: number, k: number) => k === 3 ? coal[r]! : k === 4 ? ore[r]! : true, road = pop.map(() => Array(G).fill(0) as number[]), last: number[][] = pop.map(() => [])
  let wait = 0, hungry = 0, undone = 0, blocked = 0, spent = 0, day = 0; const days: number[] = []
  const limit = (r: number, s: number[]) => stand[r]!.map((n, k) => { let m = 1; for (const [g] of IN[k]!) m = Math.min(m, s[g]!); return k < 2 ? Math.min(1, pop[r]! / Math.max(n, 1e-9)) * m : m })
  for (let t = 0; t < rounds; t++) {
    for (let r = 0; r < R; r++) for (let g = 0; g < G; g++) { stock[r]![g]! += road[r]![g]!; road[r]![g] = 0 }
    for (let r = 0; r < R; r++) { const c = coming[r]!.shift()!; c.forEach((n, k) => { stand[r]![k]! += n }); coming[r]!.push(Array(K).fill(0)); for (let k = 0; k < K; k++) stand[r]![k]! *= 1 - 1 / LIFE }
    const plan = (r: number, k: number) => stand[r]![k]! + coming[r]![0]![k]! + coming[r]![1]![k]!
    const uses = pop.map((p, r) => { const u = [p * 10, p * 4, 0, p * 0.25, p * 0.1, p * 0.25]; for (let k = 0; k < K; k++) for (const [g, q] of IN[k]!) u[g]! += Math.min(stand[r]![k]!, k < 2 ? p : 1e9) * q; return u })
    // the choice of every council, from one picture
    const clock = performance.now(), pick = Array(R).fill(-1) as number[], short = uses.map((u, r) => u.map((n, g) => n > 0 ? stock[r]![g]! / n : 9))
    if (way === 'A') for (let r = 0; r < R; r++) { let worst = 1, k = plan(r, 1) < plan(r, 0) ? 1 : 0; for (let w = 2; w < K; w++) if (may(r, w)) { const g = OUT[w]![0]; let c = short[r]![g]!; for (const [n] of near[r]!) if (n < R) c = Math.min(c, short[n]![g]!); if (c < worst) { worst = c; k = w } } pick[r] = plan(r, k) < pop[r]! || k > 1 ? k : -1 }
    if (way === 'B' || way === 'C') {
      const v = Array.from({ length: N }, () => [HUNGER / 4, 5, 2, 8, 10, 8]), gain = (r: number, k: number) => { const [g, q] = OUT[k]!; let y = (g < 0 ? q * Math.max(0, Math.min(1, (pop[r]! - plan(r, k)) * 20 / pop[r]!)) : q * v[r]![g]!) - HANDS[k]!; for (const [i, n] of IN[k]!) y -= n * v[r]![i]!; return y }
      for (let s = 0; s < 8; s++) {
        const b = v.map((a) => a.map(() => 0.5))
        for (let r = 0; r < R; r++) { const o = b[r]!, a = v[r]!
          o[0] = short[r]![0]! < 2 ? HUNGER : 1; o[1] = short[r]![1]! < 1.5 ? 0.4 * 10 * land[r]! * a[0]! / 4 : 1
          let top = 0; for (let k = 0; k < K; k++) { if (may(r, k)) top = Math.max(top, gain(r, k)); for (const [i, n] of IN[k]!) if (short[r]![i]! < 1.5 && stand[r]![k]! > 0) { let y = OUT[k]![1] * (k < 2 ? 1 : a[OUT[k]![0]]!) - HANDS[k]!; for (const [j, m] of IN[k]!) if (j !== i) y -= m * a[j]!; o[i] = Math.max(o[i]!, y / n) } }
          for (const [i, n] of COST) if (short[r]![i]! < 1.5) o[i] = Math.max(o[i]!, top * 20 / 14 / n * (n / 6)) }
        for (let u = 0; u < N; u++) for (const [n, c] of near[u]!) for (let g = 0; g < G; g++) b[u]![g] = Math.max(b[u]![g]!, v[n]![g]! * 0.97 - c * 0.1)
        for (let u = 0; u < N; u++) for (let g = 0; g < G; g++) v[u]![g] = (v[u]![g]! + b[u]![g]!) / 2
      }
      const have = Array(K).fill(0) as number[], want = Array(G).fill(0) as number[]
      for (let r = 0; r < R; r++) { for (let k = 0; k < K; k++) { have[k]! += plan(r, k); for (const [g, q] of IN[k]!) want[g]! += Math.min(plan(r, k), k < 2 ? pop[r]! : 1e9) * q } want[1]! += pop[r]! * 4; for (const [g, n] of COST) want[g]! += pop[r]! * 0.04 * n }
      const wishes: [number, number, number][] = []
      for (let r = 0; r < R; r++) { let list = Array.from({ length: K }, (_, k) => [k, may(r, k) ? gain(r, k) * (last[r]!.at(-1) === k ? KEEP : 1) : -1] as [number, number]).filter((a) => a[1] > 0).sort((a, b) => b[1] - a[1] || a[0] - b[0])
        if (way === 'C') { const tried = list.slice(0, 3).map(([k, g]) => { const s = stock[r]!.slice(), n = stand[r]!.slice(); let sum = 0; for (let h = 0; h < 8; h++) { if (h === 2) n[k]! += pop[r]! * 0.04; for (let w = 0; w < K; w++) { let m = Math.min(n[w]!, w < 2 ? pop[r]! : 1e9); for (const [i, q] of IN[w]!) m = Math.min(m, (s[i]! + uses[r]![i]! * 0.8) / q); for (const [i, q] of IN[w]!) s[i]! += uses[r]![i]! * 0.8 / 2 - m * q; if (w < 2) sum += m * OUT[w]![1]; else { s[OUT[w]![0]]! += m * OUT[w]![1]; sum += m * (OUT[w]![1] * v[r]![OUT[w]![0]]! - HANDS[w]!) } } } return [k, g, sum] as const }).sort((a, b) => b[2] - a[2]); list = [...tried.map((a) => [a[0], a[1]] as [number, number]), ...list.slice(3)] }
        list.forEach(([k, g], i) => wishes.push([g - i * 1e6, r, k])) }
      wishes.sort((a, b) => b[0] - a[0] || a[1] - b[1] || a[2] - b[2])
      for (const [, r, k] of wishes) { if (pick[r]! >= 0) continue; if (k > 1) { const [g, q] = OUT[k]!; if (SETTLE && have[k]! * q * 0.9 > want[g]!) continue; have[k]! += pop[r]! * 0.04 } pick[r] = k }
    }
    spent += performance.now() - clock
    for (let r = 0; r < R; r++) { const k = pick[r]!, l = last[r]!; if (k >= 0 && l.length > 1 && k !== l.at(-1) && l.slice(-4, -1).includes(k)) undone++; if (k >= 0) l.push(k) }
    // everybody's works, hands and food, the same for every way
    let hours = 0
    for (let r = 0; r < R; r++) { const s = stock[r]!, p = pop[r]!, need = Array(G).fill(0) as number[]; for (let k = 0; k < K; k++) for (const [g, q] of IN[k]!) need[g]! += Math.min(stand[r]![k]!, k < 2 ? p : 1e9) * q
      const ran = limit(r, s.map((n, g) => need[g]! > 0 ? Math.min(1, n / need[g]!) : 1)); let min = p * 225
      for (let k = 0; k < K; k++) { const n = stand[r]![k]! * ran[k]!; for (const [g, q] of IN[k]!) s[g]! -= n * q; if (k < 2) min -= n * OUT[k]![1]; else min += n * HANDS[k]! }
      for (let k = 2; k < K; k++) s[OUT[k]![0]]! += stand[r]![k]! * ran[k]! * OUT[k]![1]
      const fert = Math.min(s[1]!, p * 4); s[1]! -= fert; s[0]! += p * 10 * land[r]! * (0.65 + 0.4 * fert / (p * 4)); const eat = Math.min(s[0]!, p * 10); s[0]! -= eat; hungry += p - eat / 10
      const k = pick[r]!; if (k >= 0) { let n = Math.min(p * 0.04, k < 2 ? Math.max(0, p - plan(r, k)) : 1e9); for (const [g, q] of COST) n = Math.min(n, s[g]! / q); for (const [g, q] of COST) s[g]! -= n * q; coming[r]![1]![k]! += n; min += n * BUILD }
      hours += min }
    day = hours / 60 / 0.77 / pop.reduce((a, b) => a + b, 0); days.push(day); wait += Math.max(0, day - 4)
    // carriage: nearest store first, over stretches with room (one allowance of tonnes a stretch)
    const room = new Map<number, number>()
    for (let g = 0; g < G; g++) { const spare = uses.map((u, r) => Math.max(0, stock[r]![g]! - 2.5 * u[g]!)), want = uses.map((u, r) => Math.max(0, 2.5 * u[g]! - stock[r]![g]!))
      for (let pass = 0; pass < 24; pass++) { const d = Array(N).fill(1e9) as number[], f = Array(N).fill(-1) as number[], q: number[][] = Array.from({ length: 200 }, () => []); spare.forEach((s, r) => { if (s > 1e-6) { d[r] = 0; q[0]!.push(r) } }); let did = 0
        for (let c = 0; c < 200; c++) for (let i = 0; i < q[c]!.length; i++) { const u = q[c]![i]!; if (d[u]! < c) continue; if (u < R && want[u]! > 1e-6) { let can = want[u]!, y = u; while (f[y]! >= 0) { can = Math.min(can, room.get(f[y]! * 1024 + y) ?? 900); y = f[y]! } can = Math.min(can, spare[y]!); if (can > 1e-6) { spare[y]! -= can; want[u]! -= can; stock[y]![g]! -= can; road[u]![g]! += can; did++; for (let z = u; f[z]! >= 0; z = f[z]!) { const e = f[z]! * 1024 + z; room.set(e, (room.get(e) ?? 900) - can) } } }
          for (const [n, w] of near[u]!) if (c + w < d[n]! && c + w < 200 && (room.get(u * 1024 + n) ?? (u >= R && n >= R ? 1e9 : 900)) > 1e-6) { d[n] = c + w; f[n] = u; q[c + w]!.push(n) } }
        if (!did) break; if (pass === 23) blocked++ } }
  }
  const total = pop.reduce((a, b) => a + b, 0)
  return { way, seed, waited: wait / 4, last: day, at20: days[79]!, hungry: hungry / total / rounds * 100, undone: undone / R / rounds * 100, ms: spent / rounds, blocked }
}
const seeds = Number(process.argv[2] ?? 5)
console.log('way  seed  hours over 4, summed in years   day in 2050   day in 2070   went hungry %   choices undone %   ms a round   freight cut short')
for (const way of ['none', 'A', 'B', 'C'] as Way[]) for (let s = 1; s <= seeds; s++) { const a = play(way, s); console.log(`${way.padEnd(5)} ${s}   ${a.waited.toFixed(1).padStart(8)}   ${a.at20.toFixed(2)}   ${a.last.toFixed(2)}   ${a.hungry.toFixed(2).padStart(6)}   ${a.undone.toFixed(1).padStart(5)}   ${a.ms.toFixed(2)}   ${a.blocked}`) }
