// The finer rival of test 1: the same plan written out in advance, but with its own removals for each of the forty years.
import { B, PERIOD, ROUNDS, S, YEAR } from './figures.ts'
import { careful, GENES, MOVES, PLAN, schedule, tops } from './players.ts'
import type { Knobs } from './players.ts'
import { fit, schedules } from './search.ts'
import type { Kind } from './search.ts'
import { div, play } from './world.ts'
import type { Player, World } from './world.ts'

const YEARS = ROUNDS / YEAR, WIDE = MOVES * 4
export function yearly(row: ArrayLike<number>): Player {
  const plan = schedule(row)
  return (s, o) => {
    plan(s, o)
    o.moves.length = 0
    const at = GENES + div(s.t, YEAR) * WIDE
    for (let g = at; g < at + WIDE; g += 4) if (row[g + 3]) o.moves.push(row[g]!, row[g + 1]!, row[g + 2]!, row[g + 3]!)
  }
}
/** Eight removals for each year: those a player ordered most often in that year of these worlds. */
function eachYear(p: Player, worlds: World[]): Int32Array {
  const out = new Int32Array(YEARS * WIDE), votes = Array.from({ length: YEARS }, () => new Map<string, number>())
  for (const w of worlds) play(w, p, undefined, ROUNDS, (s, o) => { for (let k = 0; k < o.moves.length; k += 4) { const key = o.moves.slice(k, k + 4).join(' '), v = votes[div(s.t - 1, YEAR)]!; v.set(key, (v.get(key) ?? 0) + 1) } })
  votes.forEach((v, y) => [...v].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).slice(0, MOVES).forEach(([key], m) => out.set(key.split(' ').map(Number), y * WIDE + m * 4)))
  return out
}
export const years = (worlds: World[], k: Knobs, coarse: ArrayLike<number>[]): Kind => {
  const one = tops().slice(PLAN.move, PLAN.move + 4), extra = YEARS * WIDE
  return {
    ...schedules(worlds, k), tops: [...tops(), ...Array.from({ length: extra }, (_, g) => one[g % 4]!)], make: yearly,
    starts: () => {
      const plans = [...coarse.map(fit), ...schedules(worlds, k).starts().slice(0, 24)], p = careful(k), usual = eachYear(p, worlds), moves = [usual, ...worlds.map(w => eachYear(p, [w]))]
      const join = (a: Int32Array, b: Int32Array) => Int32Array.from([...a, ...b])
      // each plan with the standing removals it had, and with the usual ones; the best known plan also with those of each single world
      return [...plans.flatMap(a => [join(a, Int32Array.from({ length: extra }, (_, g) => a[Math.min(7, div(div(g, WIDE) * YEAR, PERIOD)) * (GENES - 7) / 8 + PLAN.move + (g % WIDE)]!)), join(a, usual)]), ...moves.flatMap(m => plans.slice(0, 4).map(a => join(a, m)))]
    },
    // one removal of one year or of all years after it; or some years from another plan
    bend: (row, other, d) => {
      const y = d.below(YEARS), m = d.below(MOVES) * 4, end = [y + 1, Math.min(YEARS, y + 5), YEARS][d.below(3)]!, how = d.below(4), what = d.below(4), value = d.below(one[what]!), whole = [d.below(S), d.below(S), d.below(B), 1 + d.below(one[3]! - 1)]
      for (let q = y; q < end; q++) for (let g = 0; g < (how ? 4 : WIDE); g++) {
        const at = GENES + q * WIDE + (how ? m : 0) + g
        if (how === 0) row[at] = other[at]!
        else if (how === 1) row[at] = whole[g]!
        else if (g === what) row[at] = value
      }
    },
  }
}
