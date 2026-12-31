// Ten heads instead of one. Every seat sees its own places as they are and the others as they report: late, and wrong where trust is low.
// All tables play the same rules with the same good habits. They differ in who hears what, and in who may order what.
import { B, CHIPS, CLOTH, F, G, gCHIPS, gGRAIN, HOMES, POWER, RAIL, S, variant } from './figures.ts'
import { careful, KNOB_TOPS, KNOBS, lend, strip } from './players.ts'
import type { Knobs } from './players.ts'
import { CAUSES, copy, div, freshOrders, gapOf, longest, meanDay } from './world.ts'
import type { Orders, Player, State } from './world.ts'

/** The new figures. All are invented. */
export const N = {
  late: 3, // a report is one round old at full trust, and up to this many rounds older at none
  wrong: 400, // at no trust a reported number is off by up to so much, in 1000. Stores and shut plant are only ever hidden, never boasted of
  matters: 1, // offers one seat may open in a round
  answers: 2, // offers one seat can answer in a round
  orders: 6, // orders one person can give in a round
  told: 4, // rounds for which somebody remembers what he was told
  crewWorth: 2, // a crew for a works that stands, against one works to be put up
  partWorth: 3, // the same for an hour lost to missing parts or grain
}
/** Habits beside the careful player's knobs. `habit` 0: each acts on what it sees itself, 1: each does its part of the plan that anyone can
 *  work out from the public reports. `gift`: how many things a seat sends unasked. Then the weight of plant, teachers and stores
 *  when a matter is raised (0: never), questions, and how many of his orders the
 *  veteran cares to give. `meet`, for joint works nobody spoke of: 0 none, 1 as each sees it, 2 by the public reports, 3 a calendar of
 *  all nine partners in turn, 4 a calendar of three neighbours. */
export interface Habits extends Knobs { habit: number; gift: number; plant: number; crews: number; parts: number; asks: number; use: number; meet: number }
export const HABITS: Habits = { ...KNOBS, moves: 8, habit: 0, gift: 1, plant: 4, crews: 4, parts: 4, asks: 2, use: 40, meet: 0 }
export const HABIT_TOPS: Habits = { ...KNOB_TOPS, habit: 2, gift: 4, plant: 9, crews: 9, parts: 9, asks: 6, use: 41, meet: 1 }
export const habitKeys = Object.keys(HABITS) as (keyof Habits)[]

export interface Table {
  talk?: 'all' | 'two' | 'two and bots' // who may open a matter; bots may be asked only in the last
  veteran?: boolean; asks?: boolean
  off?: number[] // kinds of matter nobody raises
  years?: [number, number] // talk only between these rounds
  matters?: number; orders?: number
  exact?: boolean // reports are true and new
  told?: boolean // everybody is told everything, but nobody agrees anything
}
export const KINDS = ['shut plant', 'teachers', 'stores'] as const
export interface Matter { kind: number; from: number; to: number; b: number; n: number; value: number }
/** What was said, for whoever wants to count it. */
export const minutes = { on: false, opened: 0, yes: 0, changed: 0, refused: 0, unheard: 0, kinds: [0, 0, 0] }

const ROWS = ['kids', 'adults', 'old', 'W', 'crew', 'dirty', 'site', 'stock', 'teach', 'water', 'soil', 'trust', 'guard', 'coming', 'day', 'cell', 'cover', 'lost', 'spare', 'load', 'alt', 'lean', 'idle', 'rig', 'hours', 'kin', 'owe', 'hurt'] as const
function row(to: State, from: State, i: number): void {
  for (const f of ROWS) { const a = to[f], w = a.length / S, b = from[f]; for (let k = i * w; k < i * w + w; k++) a[k] = b[k]! }
}
/** An error between -1000 and 1000 that stays the same for a year. */
function slip(salt: number, t: number, i: number, k: number): number {
  let x = Math.imul(salt + (t >> 2) * 7919 + i * 104729 + k * 1299709, 0x9e3779b1)
  x = Math.imul(x ^ (x >>> 15), 0x85ebca6b); x ^= x >>> 13
  return ((x >>> 0) % 2001) - 1000
}
/** What the world is told. Powers, clocks and carbon are counted in public and are true. */
export function report(past: State[], t: number, salt: number, exact = false): State {
  const now = past[t]!, p = copy(now)
  p.kin.fill(0)
  if (exact) return p
  for (let i = 0; i < S; i++) {
    const doubt = 1000 - now.trust[i]!, from = past[Math.max(0, t - 1 - div(doubt * N.late, 1000))] ?? now
    row(p, from, i)
    const off = (x: number, k: number) => div(x * (1000 + div(slip(salt, t, i, k) * div(doubt * N.wrong, 1000), 1000)), 1000)
    const less = (x: number, k: number) => div(x * (1000 - div(Math.abs(slip(salt, t, i, k)) * div(doubt * N.wrong, 1000), 1000)), 1000)
    for (let b = 0; b < B; b++) {
      const c = i * B + b
      p.alt[c] = off(p.alt[c]!, b); p.W[c] = off(p.W[c]!, b); p.crew[c] = off(p.crew[c]!, 10 + b); p.idle[c] = less(p.idle[c]!, 20 + b)
    }
    for (let g = 0; g < G; g++) p.stock[i * G + g] = less(p.stock[i * G + g]!, 30 + g)
    for (let k = 0; k < K; k++) p.lost[i * K + k] = off(p.lost[i * K + k]!, 40 + k)
    for (let c = 0; c < 6; c++) p.cell[i * 6 + c] = off(p.cell[i * 6 + c]!, 50)
    p.day[i] = off(p.day[i]!, 50)
  }
  p.kin.fill(0)
  return p
}
const K = CAUSES.length

// ---- what one head makes of what it sees ------------------------------------------------------------
interface View { s: State; o: Orders; gap: Int32Array; first: Int32Array; mean: number }
function see(s: State, mind: Player, level: number): View {
  const o = freshOrders(), mean = meanDay(s), v: View = { s, o, gap: new Int32Array(S * B), first: new Int32Array(S), mean }
  mind(s, o)
  for (let i = 0; i < S; i++) { for (let b = 0; b < B; b++) v.gap[i * B + b] = gapOf(s, i, b); v.first[i] = urgency(s, i, mean, level) }
  return v
}
function urgency(s: State, i: number, mean: number, level: number): number {
  let first = 100
  for (let n = 0; n < level; n++) first = div(first * Math.max(20, longest(s, i) - 250), Math.max(20, mean - 250))
  return Math.min(5000, Math.max(5, first))
}
/** Somebody tells the other how things stand with him. */
function tell(to: View, from: View, i: number): void {
  row(to.s, from.s, i); to.first[i] = from.first[i]!
  for (let c = i * B; c < i * B + B; c++) { to.gap[c] = from.gap[c]!; to.o.w[c] = from.o.w[c]! }
}
const unit = (b: number) => (b <= CLOTH ? F.save[b]! : b === POWER ? 260 : b === RAIL ? 200 : 60)
/** What a matter is worth to the world as this head sees it, in hours for the longest days first. Nought if it cannot be done. */
function weigh(v: View, k: Habits, kind: number, from: number, to: number, b: number): Matter {
  const s = v.s, f = from * B + b, c = to * B + b, m = { kind, from, to, b, n: 0, value: 0 }
  if (kind === 0) {
    const idle = s.idle[f]!
    if (b === HOMES || !k.plant || idle <= 0 || s.trust[from]! < 200 || s.guard[from]! > 250 || v.o.w[c]! <= 0 || v.gap[c]! <= 0) return m
    if (s.hurt[from]! > 400) return m // not this season, and the town knows it
    if (variant.weighty && s.owe[from]! * 100 >= Math.max(1, s.hours[from * 4]! * s.adults[from]!)) return m // still busy with the last job
    m.n = Math.min(variant.weighty ? F.lot : k.moves, idle, v.gap[c]!)
    const eased = Math.min(60, idle) + div(s.rig[from]!, 40) + (s.crew[f]! * 10 >= s.W[f]! * 9 && s.crew[f]! >= 6 ? 20 : 0) - ((b === POWER || b === RAIL || b === CHIPS) && idle * F.coverPer <= 500 ? 25 : 0)
    m.value = div(m.n * v.o.w[c]! * (100 + eased) * k.plant, 400)
    if (variant.match && s.kin[f] && s.kin[c]) m.value = div(m.value * (s.kin[f] === s.kin[c] ? 1000 + F.matchGain : 1000 - div(F.matchGain, 2)), 1000)
  } else if (kind === 1) {
    if (b === HOMES || !k.crews || !k.teachers || s.crew[f]! <= 7 || s.guard[from]! > 300 || longest(s, from) >= v.mean + 150) return m
    const lacks = s.W[c]! + s.site[c]! - s.crew[c]! - s.teach[c]! * F.teacherReach
    if (lacks <= 1) return m
    m.n = Math.min(k.teachers, div(lacks + F.teacherReach, F.teacherReach), div(s.crew[f]!, 4))
    m.value = div((Math.min(lacks, m.n * F.teacherReach) * v.first[to]! - m.n * v.first[from]!) * unit(b) * N.crewWorth * k.crews, 4)
  } else if (k.parts && (b === gCHIPS || b === gGRAIN)) {
    const why = b === gCHIPS ? 4 : 5, lost = s.lost[to * K + why]!
    let round = s.adults[from]! * F.eats
    if (b === gCHIPS) { round = 0; for (let q = 0; q < B; q++) round += s.W[from * B + q]! * F.usesChips[q]! }
    if (lost <= 0 || s.lost[from * K + why]! > 0 || s.stock[from * G + b]! <= round * 2) return m
    m.n = 1; m.value = div(Math.min(lost, div((s.stock[from * G + b]! - round) * 100, Math.max(1, b === gCHIPS ? 300 : 1000))) * v.first[to]! * N.partWorth * k.parts, 4)
  }
  if (m.value < 0) m.value = 0
  return m
}
/** Everything worth raising between seats, best first. */
function list(v: View, k: Habits, off: number[], wanted: (from: number, to: number) => boolean): Matter[] {
  const out: Matter[] = []
  for (let from = 0; from < S; from++) for (let to = 0; to < S; to++) {
    if (from === to || !wanted(from, to)) continue
    for (let kind = 0; kind < 3; kind++) if (!off.includes(kind)) for (let b = 0; b < (kind < 2 ? B : G); b++) { const m = weigh(v, k, kind, from, to, b); if (m.value > 0) out.push(m) }
  }
  return out.sort((a, b) => b.value - a.value)
}
/** The best few, each weighed again after those before it. */
function best(v: View, k: Habits, all: Matter[], most: number, done: (m: Matter) => void): void {
  for (let n = 0; n < most && all.length;) {
    const old = all.shift()!, m = weigh(v, k, old.kind, old.from, old.to, old.b)
    if (m.value <= 0) continue
    if (all.length && m.value < all[0]!.value) { const at = all.findIndex(x => x.value <= m.value); all.splice(at < 0 ? all.length : at, 0, m); continue }
    done(m); n++
  }
}
/** What was agreed is known at once to whoever agreed it. */
function note(v: View, m: Matter): void {
  const s = v.s, f = m.from * B + m.b, c = m.to * B + m.b
  if (m.kind === 0) { s.idle[f]! -= Math.min(m.n, s.idle[f]!); s.coming[c]! += m.n; v.gap[c] = Math.max(0, v.gap[c]! - m.n); if (variant.weighty) s.owe[m.from] = 1e9 }
  else if (m.kind === 1) { s.crew[f]! -= Math.min(m.n, s.crew[f]!); s.teach[c]! += m.n }
  else s.lost[m.to * K + (m.b === gCHIPS ? 4 : 5)] = 0
}

// ---- the table ---------------------------------------------------------------------------------------
export function seats(k: Habits, table: Table = {}): Player {
  const mind = careful({ ...k, moves: 0, teachers: 0 }), off = table.off ?? [], most = table.matters ?? N.matters, limit = table.orders ?? N.orders
  const heard = new Int32Array(S * S)
  let past: State[] = [], last = -9, salt = 0
  return (s, o) => {
    const t = s.t
    if (t !== last + 1) { // a new game, or one taken up in the middle: nobody remembers anything
      past = []; for (let q = Math.max(0, t - N.late - 1); q < t; q++) past[q] = copy(s)
      salt = 0; for (let c = 0; c < S * B; c++) salt = (salt * 31 + s.W[c]!) | 0
      heard.fill(-99)
    }
    last = t; past[t] = copy(s); delete past[t - Math.max(N.late, N.told) - 2]
    const pub = report(past, t, salt, table.exact)
    const views = Array.from({ length: S }, (_, i) => {
      const mine = copy(pub)
      for (let j = 0; j < S; j++) if (heard[i * S + j]! > t - N.told) row(mine, past[heard[i * S + j]!]!, j)
      row(mine, s, i)
      return see(mine, mind, k.level)
    })
    if (table.told) for (let i = 0; i < S; i++) for (let j = 0; j < S; j++) if (i !== j) tell(views[i]!, views[j]!, j)

    o.teachers.length = 0; o.moves.length = 0; o.ready.length = 0
    const agreed: Matter[] = [], agree = (m: Matter, heads: number[]) => { agreed.push(m); for (const i of new Set(heads)) note(views[i]!, m) }

    const live = !table.years || (t >= table.years[0] && t < table.years[1])
    if (table.talk && live) {
      const a = salt >>> 0, one = a % S, two = (one + 1 + (div(a >>> 4, 10) % (S - 1))) % S
      const people = table.talk === 'all' ? Array.from({ length: S }, (_, i) => i) : [one, two], may = (j: number) => table.talk !== 'two' || people.includes(j)
      const offers: { i: number; m: Matter }[] = [], answered = new Array<number>(S).fill(0)
      for (const i of people) list(views[i]!, k, off, (f, q) => (f === i && may(q)) || (q === i && may(f))).slice(0, most).forEach(m => offers.push({ i, m }))
      offers.sort((x, y) => y.m.value - x.m.value || x.i - y.i)
      for (const { i, m } of offers) {
        const j = m.from === i ? m.to : m.from, me = views[i]!, you = views[j]!
        if (minutes.on) minutes.opened++
        if (answered[j]!++ >= N.answers) { // no time for this one: a gift goes as it would have gone in silence
          if (minutes.on) minutes.unheard++
          if (m.from === i) { const still = alone(weigh(me, k, m.kind, m.from, m.to, m.b)); if (still.value > 0) agree(still, [i, j]) }
          continue
        }
        tell(you, me, i); tell(me, you, j); heard[i * S + j] = t; heard[j * S + i] = t
        // the reply: yes, or something better between the two of us, or no
        const mine = weigh(you, k, m.kind, m.from, m.to, m.b), other = list(you, k, off, (f, q) => (f === i && q === j) || (f === j && q === i))[0]
        const reply = other && mine.value * 10 < other.value * 9 ? other : mine
        // the revision: take it, or go to somebody else with what is mine to give
        const next = list(me, k, off, f => f === i).find(x => x.to !== j)
        const final = next && next.value > reply.value && !(variant.joint && next.kind === 0) ? next : reply // a joint job needs the third seat's yes
        if (minutes.on) { if (reply.value <= 0) minutes.refused++; else if (reply !== mine || final !== reply) minutes.changed++; else minutes.yes++; if (final.value > 0) minutes.kinds[final.kind]!++ }
        if (final.value > 0) agree(final, [i, final.from === i ? final.to : final.from])
      }
    }
    if (table.veteran) {
      const r = (salt >>> 0) % S, v = views[r]!
      let left = limit
      if (table.asks) { // asks whoever stands highest in its thoughts and has not told it lately
        for (let q = Math.min(k.asks, limit - 1); q > 0; q--) {
          const x = list(v, k, off, () => true).flatMap(m => [m.to, m.from]).find(j => j !== r && heard[r * S + j]! <= t - N.told)
          if (x === undefined) break
          tell(v, views[x]!, x); heard[r * S + x] = t; left--
        }
      }
      best(v, k, list(v, k, off, () => true), Math.min(left, k.use), m => agree(m, [r, m.from, m.to]))
    }

    // the habits, after what was agreed
    for (const m of agreed) carry(o, m, 1)
    const busy = new Set(agreed.filter(m => m.kind === 0).map(m => m.from))
    const gifts: Matter[] = [], plan = freshOrders(), common = see(pub, mind, k.level)
    if (k.habit || (variant.joint && k.meet === 2)) { plan.w.set(common.o.w); cross(pub, plan, k, common.mean) }
    for (let i = 0; i < S; i++) {
      const v = views[i]!, own = v.o
      for (let b = 0; b < B; b++) { o.w[i * B + b] = own.w[i * B + b]!; o.way[i * B + b] = own.way[i * B + b]! }
      for (let h = 0; h < 4; h++) o.hours[i * 4 + h] = own.hours[i * 4 + h]!
      o.reserve[i] = own.reserve[i]!; o.share[i] = own.share[i]!
      const seen = freshOrders(); seen.w.set(own.w); cross(v.s, seen, k, v.mean)
      for (let q = 0; q < seen.moves.length; q += 4) if (seen.moves[q] === i && ((!k.habit && !variant.joint) || seen.moves[q + 1] === i)) o.moves.push(...seen.moves.slice(q, q + 4))
      if (variant.joint) meet(i, v, k, t, k.meet === 2 ? plan : seen, busy, o)
      for (const [list, to] of [[k.habit && !variant.joint ? plan.moves : [], o.moves], [k.habit ? plan.teachers : seen.teachers, o.teachers]] as const) for (let q = 0; q < list.length; q += 4) if (list[q] === i && list[q + 1] !== i) to.push(...list.slice(q, q + 4))
      if (k.gift && variant.joint && !variant.weighty && !busy.has(i)) best(v, k, list(v, k, [1, 2], f => f === i), 1, m => { m = alone(m); note(v, m); carry(o, m) })
      if (k.gift) best(v, k, list(v, k, variant.joint ? [0] : [], f => f === i), k.gift, m => { note(v, m); gifts.push(m); carry(o, m) })
    }
    for (const m of [...gifts, ...agreed]) if (m.kind === 2) release(o, m)
    for (const list of [o.moves, o.ready]) for (let q = 0; q < list.length; q += 4) o.hours[list[q]! * 4] = Math.max(o.hours[list[q]! * 4]!, k.build)
    o.home = 0; o.force = 0; o.open = k.open; o.ask = k.ask; o.pledge = 800; o.coal = common.o.coal; o.retire.set(common.o.retire)
  }
}
function cross(s: State, o: Orders, k: Habits, mean: number): void { if (k.moves) strip(s, o, k.moves, k.build); if (k.teachers) lend(s, o, k.teachers, mean) }
const release = (o: Orders, m: Matter) => { o.reserve[m.from] = 0; o.share[m.to] = 4000 }
/** What is left of a matter when nobody answers: of joint works, the small gift. */
const alone = (m: Matter): Matter => (variant.joint && m.kind === 0 ? { ...m, n: Math.min(m.n, F.smallMove), value: variant.weighty ? 0 : m.value } : m)
/** Joint works nobody spoke of: both ends keep one convention, and each acts on what it sees itself. */
function meet(i: number, v: View, k: Habits, t: number, plan: Orders, busy: Set<number>, o: Orders): void {
  if (k.meet === 1 || k.meet === 2) {
    for (let q = 0; q < plan.moves.length; q += 4) if (plan.moves[q] === i && plan.moves[q + 1] !== i && !busy.has(i)) o.moves.push(...plan.moves.slice(q, q + 4))
    for (let q = 0; q < plan.ready.length; q += 4) if (plan.ready[q] === i) o.ready.push(...plan.ready.slice(q, q + 4))
  } else if (k.meet) {
    const step = 1 + (t % (k.meet === 3 ? S - 1 : 3)), to = (i + step) % S, from = (i + S - step) % S, off = [1, 2]
    const load = list(v, k, off, (f, q) => f === i && q === to)[0], wait = list(v, k, off, (f, q) => f === from && q === i)[0]
    if (load && !busy.has(i)) o.moves.push(i, to, load.b, load.n)
    if (wait && (variant.weighty || wait.n > F.smallMove)) o.ready.push(i, from, wait.n, 0)
  }
}
function carry(o: Orders, m: Matter, agreed = 0): void {
  if (variant.joint && m.kind === 0 && (variant.weighty || m.n > F.smallMove)) o.ready.push(m.to, m.from, m.n, agreed)
  if (m.kind === 2) release(o, m)
  else (m.kind ? o.teachers : o.moves).push(m.from, m.to, m.b, m.n)
}
/** The removals one seat could raise if it knew everything, best first. For test 3. */
export const raise = (s: State, k: Habits, i: number): Matter[] => list(see(s, careful({ ...k, moves: 0, teachers: 0 }), k.level), { ...k, plant: Math.max(1, k.plant) }, [1, 2], (f, q) => f === i || q === i)
