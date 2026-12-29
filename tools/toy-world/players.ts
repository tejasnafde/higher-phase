// Who plays. A schedule is written before the game and never looks at it. The others look, in different ways.
import { B, CARE, CHIPS, CLOTH, F, FOOD, HOMES, HOUSE, MACH, PERIOD, POWER, RAIL, ROUNDS, S, STEEL } from './figures.ts'
import { CAUSES, div, gapOf, longest, meanDay, need, POWERS } from './world.ts'
import type { Orders, Player, State } from './world.ts'

const K = CAUSES.length
const clear = (o: Orders) => { o.teachers.length = 0; o.moves.length = 0; o.home = 0; o.force = 0 }

// ---- fixed schedules -----------------------------------------------------------------------------
// Eight plan periods. In each: a weight for every branch and every seat, four kinds of hours, stores, how many
// kinds of site at once, coal shut, one standing teacher mission, one standing removal of plant, armed crews or not.
// Over all periods: a table of seat by branch, two rows that bend the hours seat by seat, asking or ordering, the
// size of pledges, and the round each power goes.
const PER = 36, TABLE = 8 * PER, BEND = TABLE + S * B, LAST = BEND + S * 2
export const GENES = LAST + 2 + POWERS
/** The highest value of each gene, plus one. */
export const TOPS: number[] = Array.from({ length: GENES }, (_, g) => {
  if (g >= LAST + 2) return ROUNDS + 20
  if (g === LAST + 1) return 1300
  if (g === LAST) return 2
  if (g >= TABLE) return 101
  const k = g % PER
  return k < 20 ? 101 : [181, 81, 51, 41, 5, 6, 61, S, S, B, 7, S, S, B, 5, 2][k - 20]!
})
export function schedule(genes: ArrayLike<number>): Player {
  const g = (i: number) => genes[i]!
  return (s, o) => {
    clear(o)
    const p = Math.min(7, div(s.t, PERIOD)) * PER
    for (let i = 0; i < S; i++) {
      for (let b = 0; b < B; b++) o.w[i * B + b] = g(p + b) * g(p + 10 + i) * g(TABLE + i * B + b)
      o.hours[i * 4] = div(g(p + 20) * (g(BEND + i) + 50), 100); o.hours[i * 4 + 1] = g(p + 21)
      o.hours[i * 4 + 2] = div(g(p + 22) * (g(BEND + S + i) + 50), 100); o.hours[i * 4 + 3] = g(p + 23)
      o.reserve[i] = g(p + 24); o.share[i] = 500 + g(p + 10 + i) * 5
    }
    o.open = 1 + g(p + 25); o.coal = g(p + 26); o.force = g(p + 35)
    if (g(p + 30)) o.teachers.push(g(p + 27), g(p + 28), g(p + 29), g(p + 30))
    if (g(p + 34)) o.moves.push(g(p + 31), g(p + 32), g(p + 33), g(p + 34))
    o.ask = g(LAST); o.pledge = g(LAST + 1)
    for (let k = 0; k < POWERS; k++) o.retire[k] = s.t >= g(LAST + 2 + k) && (s.t - g(LAST + 2 + k)) % 4 === 0 ? 1 : 0
  }
}

// ---- players who look ----------------------------------------------------------------------------
/** What a careful player is inclined to. The search may bend these too, on the same worlds as the schedules. */
export interface Knobs {
  build: number; rest: number; learn: number; machines: number; stopMachines: number; level: number; reserve: number
  coal: number; teachers: number; moves: number; open: number; ask: number; base: number; govern: number; second: number
  far: number // how near a seat must stand to be helped: 1000 = everyone alike, 0 = only itself
}
export const KNOBS: Knobs = { build: 90, rest: 12, learn: 24, machines: 60, stopMachines: 80, level: 2, reserve: 2, coal: 12, teachers: 2, moves: 1, open: 3, ask: 1, base: 100, govern: 2, second: 40, far: 1000 }
export const KNOB_TOPS: Knobs = { build: 180, rest: 60, learn: 80, machines: 300, stopMachines: 160, level: 4, reserve: 5, coal: 60, teachers: 7, moves: 5, open: 6, ask: 2, base: 400, govern: 12, second: 300, far: 1001 }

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
        const gain = div((F.save[b]! * (b === CARE ? 100 : 100)) * 13, F.siteWork[b]!)
        o.w[row + b] = full ? 0 : first * gain
      }
      const wires = gapOf(s, i, POWER), rails = gapOf(s, i, RAIL)
      o.w[row + POWER] = div(first * k.base * (wires ? 1 + div(lost(2) * 4, wires * 100) : 0), 1) * 2
      o.w[row + RAIL] = div(first * k.base * (rails ? 1 + div(lost(3) * 4, rails * 100) : 0), 1) * 2
      o.w[row + STEEL] = !full && steelSeats > 5 && s.crew[row + STEEL]! > 1 ? first * 100 : 0
      o.w[row + MACH] = !full && s.t < k.stopMachines && spare > 3 && s.crew[row + MACH]! > 0 ? 100 * k.machines : 0
      o.w[row + CHIPS] = s.crew[row + MACH]! > 1 && (partsShort > 300 || s.W[row + CHIPS]! < 2 && s.t < 100) ? 100 * k.second : 0
      // hours: build while there is something to finish, teach where works stand without crews, and keep evenings for the councils
      o.hours[h] = left > 12 && work > 0 ? Math.min(k.build, k.rest + div(work * 100, s.adults[i]! * 4)) : k.rest
      o.hours[h + 1] = lost(1) * 100 > s.adults[i]! * 4 ? k.learn * 2 : k.learn
      if (left < 12) o.hours[h + 1] = div(k.learn, 2)
      const thin = s.load[i]! + k.govern - div(Math.max(0, F.freeDay - day), 10)
      o.hours[h + 2] = Math.max(0, Math.min(50, div((thin + 1) * 500, 600 + div(s.trust[i]! * 2, 5))))
      o.hours[h + 3] = s.water[i]! < 450 || s.soil[i]! < 550 ? 15 : s.water[i]! < 600 ? 5 : 0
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
    o.hours[i * 4] = 60; o.hours[i * 4 + 1] = 20; o.hours[i * 4 + 2] = 8; o.hours[i * 4 + 3] = 3; o.reserve[i] = 1; o.share[i] = day
  }
  o.open = 3; o.ask = 1; o.coal = 8
}
export const seatOf = { FOOD, HOUSE, CHIPS, MACH } // names used by the tests
export type { State }
