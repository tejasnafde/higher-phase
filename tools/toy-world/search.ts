// One search for everybody. It bends a row of whole numbers until no change it tries helps any more, on tuning
// worlds only. Schedules get far more tries than the careful player, because they have far more numbers to set.
import { B, PERIOD, ROUNDS, S } from './figures.ts'
import { careful, GENES, KNOB_TOPS, KNOBS, schedule, TOPS } from './players.ts'
import type { Knobs } from './players.ts'
import { Dice, div, makeWorld, play } from './world.ts'
import type { Player, World } from './world.ts'

export const TUNE = 12, JUDGE = 40
export const tuningWorlds = (n = TUNE): World[] => Array.from({ length: n }, (_, k) => makeWorld(1 + k))
/** Seen by no search. */
export const judgingWorlds = (n = JUDGE): World[] => Array.from({ length: n }, (_, k) => makeWorld(1001 + k))
export const knobKeys = Object.keys(KNOBS) as (keyof Knobs)[]
export const toKnobs = (row: ArrayLike<number>): Knobs => Object.fromEntries(knobKeys.map((k, i) => [k, row[i]!])) as unknown as Knobs

export interface Kind { tops: number[]; make: (row: Int32Array) => Player; starts: (d: Dice) => Int32Array[]; block: number }
const PER = 36
/** Every start is a plan somebody could have meant: a share for machines that ends at some year, a leaning, a pace. */
export const schedules: Kind = {
  tops: TOPS, make: schedule, block: PER,
  starts: d => {
    const rows: Int32Array[] = []
    for (const stop of [0, 1, 2, 3, 4, 6]) for (const mach of [10, 40, 90]) for (const build of [50, 90, 140]) for (const flat of [0, 1]) {
      const g = new Int32Array(GENES)
      for (let p = 0; p < 8; p++) {
        const o = p * PER, early = p < stop, lean = [60, 80, 40, 40, 50, 45, 45, 5, early ? mach : 4, early ? 8 : 4]
        for (let b = 0; b < B; b++) g[o + b] = lean[b]!
        for (let i = 0; i < S; i++) g[o + 10 + i] = flat ? 50 : [20, 25, 25, 45, 80, 45, 45, 80, 70, 50][i]!
        const rest = [p === 7 ? div(build, 3) : build, 30, 18, 6, 2, 2, 12]
        for (let k = 0; k < rest.length; k++) g[o + 20 + k] = rest[k]!
        g[o + 27] = 3; g[o + 28] = [4, 7, 8, 4, 7, 8, 4, 7][p]!; g[o + 29] = d.below(5); g[o + 30] = 2
        g[o + 31] = 3; g[o + 32] = 4; g[o + 33] = 4; g[o + 34] = p < 2 ? 1 : 0
      }
      g.fill(50, 8 * PER, 8 * PER + S * B + S * 2)
      g[GENES - 7] = 1; g[GENES - 6] = 700
      for (let k = 0; k < 5; k++) g[GENES - 5 + k] = 40 + 20 * k
      rows.push(g)
    }
    return rows
  },
}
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
    sum += play(worlds[k]!, p).score; count.games++
    if (k >= 2 && k < worlds.length - 1 && sum > (beat + 45) * (k + 1)) return 9999
  }
  return div(sum * 10, worlds.length) / 10
}
export function search(kind: Kind, worlds: World[], games: number, seed: number, from: Int32Array[] = [], say: (s: string) => void = () => {}): Found {
  const d = new Dice(seed), count = { games: 0 }, KEEP = 10, starts = [...from, ...kind.starts(d)], n = kind.tops.length
  let rows = 0
  let pool = starts.map(row => { rows++; return { row, score: mark(kind.make, row, worlds.slice(0, 4), 1200, count) } }).sort((a, b) => a.score - b.score).slice(0, KEEP)
  pool = pool.map(x => ({ row: x.row, score: mark(kind.make, x.row, worlds, 1200, count) })).sort((a, b) => a.score - b.score)
  let tell = games / 8
  while (count.games < games) {
    const a = pool[Math.min(d.below(pool.length), d.below(pool.length))]!, row = a.row.slice(), how = d.below(10)
    if (how === 0 && kind.block > 1) { // a whole plan period, or everything after a year, from another plan
      const other = pool[d.below(pool.length)]!.row, p = d.below(8), end = d.below(2) ? p + 1 : 8
      for (let g = p * kind.block; g < end * kind.block; g++) row[g] = other[g]!
    } else {
      const changes = 1 + d.below(how < 6 ? 3 : 14)
      for (let c = 0; c < changes; c++) {
        const g = d.below(n), top = kind.tops[g]!, value = d.below(3) ? Math.max(0, Math.min(top - 1, row[g]! + d.below(2 * div(top, 6) + 3) - div(top, 6) - 1)) : d.below(top)
        row[g] = value
        if (kind.block > 1 && g < 8 * kind.block && d.below(3) === 0) for (let k = g + kind.block; k < 8 * kind.block; k += kind.block) row[k] = value // from here on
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
export const periods = div(ROUNDS, PERIOD)
