// One search for everybody. It bends a row of whole numbers until no change it tries helps any more, on tuning
// worlds only. Schedules get far more tries than the careful player, because they have far more numbers to set.
import { B, PERIOD, ROUNDS, S } from './figures.ts'
import { AIMS, careful, GENES, KNOB_TOPS, KNOBS, MOVES, PER, PLAN, roads, schedule, tops, WAY } from './players.ts'
import type { Knobs } from './players.ts'
import { Dice, div, makeWorld, play, POWERS, WAYS } from './world.ts'
import type { Player, World } from './world.ts'

export const TUNE = 12, JUDGE = 40
export const tuningWorlds = (n = TUNE): World[] => Array.from({ length: n }, (_, k) => makeWorld(1 + k))
/** Seen by no search. */
export const judgingWorlds = (n = JUDGE): World[] => Array.from({ length: n }, (_, k) => makeWorld(1001 + k))
export const knobKeys = Object.keys(KNOBS) as (keyof Knobs)[]
/** A row of the first round, brought to today's length: old plans had 201 numbers for five years, the player 15 knobs. */
export function fit(row: ArrayLike<number>): Int32Array {
  if (row.length === 15) return Int32Array.from([...Array.from(row), KNOBS.way, KNOBS.stores, KNOBS.answer])
  if (row.length !== 1615) return Int32Array.from(row)
  const out = new Int32Array(GENES)
  for (let q = 0; q < 8; q++) for (let k = 0; k < 201; k++) out[q * PER + k] = row[q * 201 + k]!
  for (let k = 0; k < 7; k++) out[8 * PER + k] = row[8 * 201 + k]!
  return out
}
export const toKnobs = (row: ArrayLike<number>): Knobs => Object.fromEntries(knobKeys.map((k, i) => [k, row[i]!])) as unknown as Knobs

export interface Kind { tops: number[]; make: (row: Int32Array) => Player; starts: () => Int32Array[]; block: number; bend?: (row: Int32Array, other: Int32Array, d: Dice) => void }
/** The strongest recipe we know how to write: what a player who looks did in the tuning worlds, averaged over the
 *  worlds and over each five years, and then read out blind. `spare` adds hours for governing, since nobody watches. */
export function writeDown(p: Player, worlds: World[], spare: number): Int32Array {
  const TOPS = tops(), g = new Int32Array(GENES), slots = new Map<string, number>(), sums = new Float64Array(GENES), votes = new Map<string, number>(), gone: number[][] = Array.from({ length: POWERS }, () => [])
  for (const w of worlds) play(w, p, undefined, ROUNDS, (s, o) => {
    const at = Math.min(7, div(s.t - 1, PERIOD)) * PER, all = o.w.reduce((a, b) => a + b, 0) || 1, n = worlds.length * PERIOD
    for (let c = 0; c < S * B; c++) sums[at + c]! += (o.w[c]! / all) * 100000 / n
    for (let c = 0; c < S * 4; c++) sums[at + PLAN.hours + c]! += o.hours[c]! / n
    for (let i = 0; i < S; i++) { sums[at + PLAN.share + i]! += o.share[i]! / n; sums[at + PLAN.reserve + i]! += o.reserve[i]! / n }
    for (let i = 0; i < S; i++) for (let b = 0; b < WAYS; b++) sums[at + WAY + i * WAYS + b]! += o.way[i * B + b]! / n
    for (let c = 0; c < S * B; c++) sums[at + AIMS + c]! += o.aims[c]! / n
    sums[at + PLAN.open]! += o.open / n; sums[at + PLAN.coal]! += o.coal / n
    for (const [list, name] of [[o.teachers, 'teach'], [o.moves, 'move']] as const) for (let k = 0; k + 3 < list.length; k += 4) {
      const key = `${at} ${name} ${list[k + 2]} ${list[k]} ${list[k + 1]} ${list[k + 3]}`
      votes.set(key, (votes.get(key) ?? 0) + 1)
    }
    for (let k = 0; k < POWERS; k++) if (!s.powers[k] && s.quiet[k]! >= 4 && gone[k]!.length < worlds.length * 40) gone[k]!.push(s.t)
  })
  for (let i = 0; i < 8 * PER; i++) g[i] = Math.min(TOPS[i]! - 1, Math.round(sums[i]!))
  // the mission sent most often in those years becomes the standing one
  for (const [key] of [...votes].sort((a, b) => a[1] - b[1] || (a[0] < b[0] ? -1 : 1))) {
    const [at, name, b, from, to, n] = key.split(' ') as [string, string, string, string, string, string]
    if (name === 'teach') g.set([+from, +to, Math.min(6, +n)], +at + PLAN.teach + +b * 3)
  }
  // the removals ordered most often become the standing ones
  for (const [key] of [...votes].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1))) {
    const [at, name, b, from, to, n] = key.split(' ') as [string, string, string, string, string, string], k = slots.get(at) ?? 0
    if (name !== 'move' || k >= MOVES) continue
    g.set([+from, +to, +b, Math.min(TOPS[PLAN.move + 3]! - 1, +n)], +at + PLAN.move + k * 4); slots.set(at, k + 1)
  }
  for (let q = 0; q < 8; q++) for (let i = 0; i < S; i++) g[q * PER + PLAN.hours + i * 4 + 2] = Math.min(60, g[q * PER + PLAN.hours + i * 4 + 2]! + spare)
  g[GENES - 7] = 1; g[GENES - 6] = 800
  for (let k = 0; k < POWERS; k++) g[GENES - 5 + k] = gone[k]!.length ? gone[k]!.sort((a, b) => a - b)[gone[k]!.length >> 1]! : 170
  return g
}
/** Starts: what eight different leanings of a player did, written down, and plain plans that shift from machines to lives. */
export const schedules = (worlds: World[], k: Knobs): Kind => ({
  tops: tops(), make: schedule, block: PER,
  starts: () => {
    const rows: Int32Array[] = []
    for (const [, lean] of roads(k)) for (const spare of [0, 8, 16]) rows.push(writeDown(careful(lean), worlds.slice(0, 6), spare))
    for (const stop of [0, 1, 2, 3, 4, 6]) for (const mach of [10, 40, 90]) for (const build of [60, 120]) {
      rows.push(writeDown((s, o) => {
        o.teachers.length = 0; o.moves.length = 0; o.open = 4; o.coal = 12
        for (let i = 0; i < S; i++) {
          const poor = [20, 25, 25, 45, 80, 45, 45, 80, 70, 50][i]!, early = s.t < stop * PERIOD
          for (let b = 0; b < B; b++) o.w[i * B + b] = poor * [60, 80, 40, 40, 50, 60, 60, 5, early ? mach : 4, early ? 8 : 4][b]!
          o.hours.set([s.t < 140 ? build : 20, 30, 24, 6], i * 4); o.reserve[i] = 2; o.share[i] = 1000
        }
      }, worlds.slice(0, 1), 0))
    }
    return rows
  },
})
export const carefuls: Kind = {
  tops: knobKeys.map(k => KNOB_TOPS[k]), make: row => careful(toKnobs(row)), block: 1,
  starts: () => [Int32Array.from(knobKeys.map(k => KNOBS[k]))],
}

export interface Found { row: number[]; score: number; games: number; rows: number; starts: number }
/** Mean longest day over the worlds. Stops early once the row cannot come near the one to beat. */
function mark(make: Kind['make'], row: Int32Array, worlds: World[], beat: number, count: { games: number }): number {
  const p = make(row)
  let sum = 0
  for (let k = 0; k < worlds.length; k++) {
    sum += play(worlds[k]!, p).mark; count.games++
    if (k >= 2 && k < worlds.length - 1 && sum > (beat + 45) * (k + 1)) return 9999
  }
  return div(sum * 10, worlds.length) / 10
}
export function search(kind: Kind, worlds: World[], games: number, seed: number, from: Int32Array[] = [], say: (s: string) => void = () => {}): Found {
  const d = new Dice(seed), count = { games: 0 }, KEEP = 10, starts = [...from, ...kind.starts()], live = kind.tops.flatMap((top, g) => (top > 1 ? [g] : [])), n = live.length
  let rows = 0
  let pool = starts.map(row => { rows++; return { row, score: mark(kind.make, row, worlds.slice(0, 4), 1500, count) } }).sort((a, b) => a.score - b.score).slice(0, KEEP)
  pool = pool.map(x => ({ row: x.row, score: mark(kind.make, x.row, worlds, 1500, count) })).sort((a, b) => a.score - b.score)
  let tell = games / 8
  while (count.games < games) {
    const a = pool[Math.min(d.below(pool.length), d.below(pool.length))]!, row = a.row.slice(), how = d.below(10), wide = kind.block > 1
    if (kind.bend && d.below(2)) kind.bend(row, pool[d.below(pool.length)]!.row, d)
    else if (how === 0 && wide) { // a whole plan period, or everything after a year, from another plan
      const other = pool[d.below(pool.length)]!.row, p = d.below(8), end = d.below(2) ? p + 1 : 8
      for (let g = p * kind.block; g < end * kind.block; g++) row[g] = other[g]!
    } else if (how < 6 && wide) { // one line of the plan, up or down, for some years: a branch everywhere, a seat, or one kind of hours
      const p = d.below(8), end = d.below(2) ? 8 : p + 1, num = [2, 3, 4, 5, 6, 8][d.below(6)]!, line = d.below(3), b = d.below(B), i = d.below(S), h = d.below(4)
      for (let q = p; q < end; q++) for (let c = 0; c < (line === 2 ? S : S * B); c++) {
        const g = q * PER + (line === 2 ? PLAN.hours + c * 4 + h : c)
        if (line === 2 || (line === 0 ? c % B === b : div(c, B) === i)) row[g] = Math.min(kind.tops[g]! - 1, div(row[g]! * num, 4) + (num > 4 && line === 2 ? 1 : 0))
      }
    } else {
      const changes = 1 + d.below(how < 6 ? 3 : 14)
      for (let c = 0; c < changes; c++) {
        const g = live[d.below(n)]!, top = kind.tops[g]!, value = d.below(3) ? Math.max(0, Math.min(top - 1, row[g]! + d.below(2 * div(top, 6) + 3) - div(top, 6) - 1)) : d.below(top)
        row[g] = value
        if (wide && g < 8 * kind.block && d.below(3) === 0) for (let k = g + kind.block; k < 8 * kind.block; k += kind.block) row[k] = value // from here on
      }
    }
    rows++
    const worst = pool[pool.length - 1]!, score = mark(kind.make, row, worlds, worst.score, count)
    if (score < worst.score && !pool.some(x => x.score === score)) {
      if (pool.length >= KEEP) pool.pop()
      pool.push({ row, score }); pool.sort((x, y) => x.score - y.score)
    }
    if (count.games >= tell) { say(`${count.games} games, ${rows} rows, best ${pool[0]!.score}, tenth ${pool[pool.length - 1]!.score}`); tell += games / 8 }
  }
  return { row: [...pool[0]!.row], score: pool[0]!.score, games: count.games, rows, starts: starts.length }
}
