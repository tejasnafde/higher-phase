// Who plays. A schedule is written before the game and never looks at it. The others look, in different ways.
import { B, CHIPS, CLOTH, F, HOMES, MACH, PERIOD, POWER, RAIL, ROUNDS, S, STEEL } from './figures.ts'
import { CAUSES, div, gapOf, longest, meanDay, need, POWERS } from './world.ts'
import type { Orders, Player, State } from './world.ts'

const K = CAUSES.length
const clear = (o: Orders) => { o.teachers.length = 0; o.moves.length = 0; o.home = 0; o.force = 0 }

// ---- fixed schedules -----------------------------------------------------------------------------
// Eight five-year plans, written out in full. In each: the share of kits for every seat and branch, four kinds of
// hours for every seat, who comes first, stores, how many kinds of site at once, coal shut, armed crews or not, a
// standing teacher mission for every branch and two standing removals of plant. For all: asking or ordering, the size
// of pledges, and the round each power goes. A schedule knows how a usual world opens. It never sees this one.
export const PLAN = { w: 0, hours: S * B, share: S * B + S * 4, reserve: S * B + S * 5, open: S * B + S * 6, coal: S * B + S * 6 + 1, force: S * B + S * 6 + 2, teach: S * B + S * 6 + 3, move: S * B + S * 6 + 3 + B * 3 }
export const PER = PLAN.move + 8
const LAST = 8 * PER
export const GENES = LAST + 2 + POWERS
/** The highest value of each number, plus one. */
export const TOPS: number[] = Array.from({ length: GENES }, (_, g) => {
  if (g >= LAST) return g === LAST ? 2 : g === LAST + 1 ? 1300 : ROUNDS + 20
  const k = g % PER
  if (k < PLAN.hours) return 20001
  if (k < PLAN.share) return [181, 81, 61, 41][(k - PLAN.hours) % 4]!
  if (k < PLAN.reserve) return 4001
  if (k < PLAN.open) return 6
  if (k < PLAN.teach) return [6, 61, 2][k - PLAN.open]!
  if (k < PLAN.move) return [S, S, 7][(k - PLAN.teach) % 3]!
  return [S, S, B, 5][(k - PLAN.move) % 4]!
})
export function schedule(genes: ArrayLike<number>): Player {
  return (s, o) => {
    clear(o)
    const p = Math.min(7, div(s.t, PERIOD)) * PER, g = (i: number) => genes[p + i]!
    for (let c = 0; c < S * B; c++) o.w[c] = g(c)
    for (let c = 0; c < S * 4; c++) o.hours[c] = g(PLAN.hours + c)
    for (let i = 0; i < S; i++) { o.share[i] = g(PLAN.share + i); o.reserve[i] = g(PLAN.reserve + i) }
    o.open = Math.max(1, g(PLAN.open)); o.coal = g(PLAN.coal); o.force = g(PLAN.force)
    for (let b = 0; b < B; b++) if (g(PLAN.teach + b * 3 + 2)) o.teachers.push(g(PLAN.teach + b * 3), g(PLAN.teach + b * 3 + 1), b, g(PLAN.teach + b * 3 + 2))
    for (let m = 0; m < 2; m++) if (g(PLAN.move + m * 4 + 3)) for (let k = 0; k < 4; k++) o.moves.push(g(PLAN.move + m * 4 + k))
    o.ask = genes[LAST]!; o.pledge = genes[LAST + 1]!
    for (let k = 0; k < POWERS; k++) o.retire[k] = s.t >= genes[LAST + 2 + k]! && (s.t - genes[LAST + 2 + k]!) % PERIOD === 0 ? 1 : 0
  }
}

// ---- players who look ----------------------------------------------------------------------------
/** What a careful player is inclined to. The search may bend these too, on the same worlds as the schedules. */
export interface Knobs {
  build: number; rest: number; learn: number; machines: number; stopMachines: number; level: number; reserve: number
  coal: number; teachers: number; moves: number; open: number; ask: number; base: number; govern: number; second: number
}
export const KNOBS: Knobs = { build: 140, rest: 3, learn: 45, machines: 40, stopMachines: 45, level: 1, reserve: 3, coal: 12, teachers: 5, moves: 2, open: 4, ask: 1, base: 350, govern: 6, second: 250 }
export const KNOB_TOPS: Knobs = { build: 180, rest: 60, learn: 80, machines: 300, stopMachines: 160, level: 4, reserve: 5, coal: 60, teachers: 7, moves: 5, open: 6, ask: 2, base: 400, govern: 12, second: 300 }

/** Looks at each seat's tightest limit and answers that one. Keeps stores, finishes what is begun, asks first. */
export function careful(k: Knobs = KNOBS): Player {
  return (s, o) => {
    clear(o)
    const mean = meanDay(s), left = ROUNDS - s.t
    let partsShort = 0, steelSeats = 0, spare = 0, sites = 0, powerShort = 0
    for (let i = 0; i < S; i++) { partsShort += s.lost[i * K + 4]!; powerShort += s.lost[i * K + 2]!; spare += s.spare[i]! ? 1 : 0; if (s.stock[i * 5 + 1]! < 400) steelSeats++; for (let b = 0; b < B; b++) sites += s.site[i * B + b]! + s.coming[i * B + b]! }
    for (let i = 0; i < S; i++) {
      const day = longest(s, i), row = i * B, h = i * 4
      let first = 100
      for (let n = 0; n < k.level; n++) first = div(first * Math.max(20, day - 250), Math.max(20, mean - 250))
      first = Math.min(5000, Math.max(5, first))
      let waiting = 0, work = 0
      for (let b = 0; b < B; b++) { const n = s.site[row + b]! + s.coming[row + b]!; waiting += n; work += n * F.siteWork[b]! }
      const force = div(k.build * s.adults[i]!, 100), full = work > force * 5 // enough begun already
      const lost = (c: number) => s.lost[i * K + c]!
      for (let b = 0; b <= CLOTH; b++) {
        const gain = div(F.save[b]! * 1000, F.siteWork[b]!)
        // once the long days are gone, whatever keeps a need from being free comes first
        o.w[row + b] = full ? 0 : first * gain * (mean < 480 && s.cover[row + b]! < F.goalNeed + 50 ? 4 : 1)
      }
      const wires = gapOf(s, i, POWER), rails = gapOf(s, i, RAIL)
      o.w[row + POWER] = div(first * k.base * (wires ? 1 + div(lost(2) * 4, wires * 100) : 0), 1) * 2
      o.w[row + RAIL] = div(first * k.base * (rails ? 1 + div(lost(3) * 4, rails * 100) : 0), 1) * 2
      o.w[row + STEEL] = !full && steelSeats > 5 && s.crew[row + STEEL]! > 1 ? first * 100 : 0
      o.w[row + MACH] = !full && s.t < k.stopMachines && spare > 3 && s.crew[row + MACH]! > 0 ? 100 * k.machines : 0
      o.w[row + CHIPS] = s.crew[row + MACH]! > 1 && (partsShort > 300 || s.W[row + CHIPS]! < 2 && s.t < 100) ? 100 * k.second : 0
      // hours: build while there is something to finish, teach where works stand without crews, and keep evenings for the councils
      o.hours[h] = left > 12 && work > 0 ? Math.min(k.build, k.rest + div(work * 100, s.adults[i]! * 3)) : k.rest
      o.hours[h + 1] = lost(1) * 100 > s.adults[i]! * 4 ? k.learn * 2 : k.learn
      if (left < 12) o.hours[h + 1] = div(k.learn, 2)
      const thin = s.load[i]! + k.govern - div(Math.max(0, F.freeDay - day), 10)
      o.hours[h + 2] = Math.max(0, Math.min(50, div((thin + 1) * 500, 600 + div(s.trust[i]! * 2, 5))))
      o.hours[h + 3] = s.water[i]! < 450 ? 30 : s.soil[i]! < 550 || s.water[i]! < 600 ? 15 : 0
      o.reserve[i] = k.reserve; o.share[i] = Math.min(4000, Math.max(300, first * 10))
    }
    o.open = k.open; o.ask = k.ask; o.pledge = 800
    let burns = 0
    for (let i = 0; i < S; i++) burns += s.dirty[i]! * 100 + s.W[i * B + STEEL]! * F.steelCarbon
    o.coal = burns * (left + 40) > s.carbon[0]! && powerShort < 2000 ? k.coal : 0
    for (let p = 0; p < POWERS; p++) o.retire[p] = s.quiet[p]! >= 4 ? 1 : 0
    // teachers go from the fullest crew to the emptiest; plant goes from where it is more than enough
    if (k.teachers) for (let b = 0; b < B; b++) {
      if (b === HOMES) continue
      let to = -1, from = -1, most = 1, best = 7
      for (let i = 0; i < S; i++) {
        const c = i * B + b, lacks = s.W[c]! + s.site[c]! - s.crew[c]! - s.teach[c]! * F.teacherReach, calm = longest(s, i) < mean + 150
        if (lacks > most) { most = lacks; to = i }
        if (calm && s.crew[c]! > best) { best = s.crew[c]!; from = i }
      }
      if (to >= 0 && from >= 0 && from !== to) o.teachers.push(from, to, b, Math.min(k.teachers, div(most + F.teacherReach, F.teacherReach)))
    }
    if (k.moves) {
      let to = -1, from = -1, want = 2, more = 1
      for (let i = 0; i < S; i++) {
        const over = s.W[i * B + CLOTH]! - div(need(s, i, CLOTH) * 11, 1000), lacks = gapOf(s, i, CLOTH) * div(longest(s, i), 100)
        if (over > more) { more = over; from = i }
        if (lacks > want) { want = lacks; to = i }
      }
      if (to >= 0 && from >= 0) o.moves.push(from, to, CLOTH, Math.min(k.moves, more))
    }
  }
}

/** Eight leanings of the same eyes. */
export const roads = (k: Knobs): [string, Knobs][] => [
  ['as tuned', k],
  ['machines first', { ...k, machines: 300, stopMachines: 100, second: 150 }],
  ['lives first', { ...k, machines: 0, second: 0, base: div(k.base * 2, 3) }],
  ['worst-off first', { ...k, level: 3, teachers: 6, moves: 4 }],
  ['everyone alike', { ...k, level: 0, moves: 0 }],
  ['wires and track first', { ...k, base: 400 }],
  ['rest first', { ...k, build: div(k.build * 2, 3), rest: 5 }],
  ['schools first', { ...k, learn: Math.min(80, k.learn * 2), teachers: 6 }],
]
/** The same eyes, but each seat for itself: kits, parts and crews stay at home. */
export function selfish(k: Knobs = KNOBS): Player {
  const mind = careful({ ...k, teachers: 0, moves: 0, level: 0 })
  return (s, o) => { mind(s, o); o.home = 900 }
}
/** Nobody at the table: every council goes on as it began. */
export const handsOff: Player = (s, o) => {
  clear(o)
  for (let i = 0; i < S; i++) {
    for (let b = 0; b < B; b++) o.w[i * B + b] = b <= RAIL ? 100 : 20
    o.hours[i * 4] = 30; o.hours[i * 4 + 1] = 10; o.hours[i * 4 + 2] = 3; o.hours[i * 4 + 3] = 0
    o.reserve[i] = 1; o.share[i] = 1000
  }
  o.home = 700; o.open = 5; o.ask = 1; o.coal = 0
}
const plain = (w: number[], hours: number[], ask: number): Player => (s, o) => {
  clear(o)
  for (let i = 0; i < S; i++) { for (let b = 0; b < B; b++) o.w[i * B + b] = w[b]!; for (let k = 0; k < 4; k++) o.hours[i * 4 + k] = hours[k]!; o.reserve[i] = 1; o.share[i] = 1000 }
  o.open = 4; o.ask = ask; o.coal = 5; for (let p = 0; p < POWERS; p++) o.retire[p] = s.quiet[p]! >= 4 ? 1 : 0
}
export const allMachines: Player = plain([2, 2, 1, 1, 2, 30, 20, 30, 100, 20], [120, 20, 2, 0], 0)
export const allToday: Player = plain([100, 100, 60, 60, 80, 5, 5, 0, 0, 0], [15, 5, 5, 0], 1)
/** One rule and no more: every kit goes where one works saves the longest day most. */
export const oneRule: Player = (s, o) => {
  clear(o)
  for (let i = 0; i < S; i++) {
    const day = longest(s, i)
    for (let b = 0; b < B; b++) o.w[i * B + b] = b <= CLOTH ? F.save[b]! * day : b <= RAIL ? 300 * day : 20 * day
    o.hours[i * 4] = 60; o.hours[i * 4 + 1] = 20; o.hours[i * 4 + 2] = 24; o.hours[i * 4 + 3] = 10; o.reserve[i] = 1; o.share[i] = day
  }
  o.open = 3; o.ask = 1; o.coal = 8
}
