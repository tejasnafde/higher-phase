// The world of the toy: ten seats, ten branches, whole numbers, one state in one block of memory.
// `step` plays one round. It reads the state, the world's blows and the orders, and nothing else.
import { B, CARE, CHIPS, CLOTH, F, FOOD, G, gCEMENT, gCHIPS, gCLOTH, gGRAIN, gSTEEL, HOMES, HOUSE, MACH, PERIOD, POWER, RAIL, ROUNDS, S, STEEL, variant, YEAR } from './figures.ts'

export const div = (a: number, b: number): number => (a / b) | 0
const clamp = (x: number, lo: number, hi: number) => (x < lo ? lo : x > hi ? hi : x)
const at = (list: readonly number[], i: number) => list[i]!

/** One seeded generator (mulberry32), whole numbers out. */
export class Dice {
  private s: number
  constructor(seed: number) { this.s = seed | 0 }
  below(n: number): number {
    this.s = (this.s + 0x6d2b79f5) | 0
    let t = Math.imul(this.s ^ (this.s >>> 15), 1 | this.s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) % n
  }
}

// ---- state -------------------------------------------------------------------------------------
export const CELLS = 6 // three groups by two sexes: town w, town m, country w, country m, kept out w, m
export const CAUSES = ['kits', 'crews', 'power', 'freight', 'parts', 'grain'] as const
const K = CAUSES.length
export const POWERS = 5 // rationing, directed work, freight command, appointed offices, armed crews
export const GOALS = ['needs free', 'four hours', 'planet inside', 'seats even', 'powers gone', 'no armed body', 'run by turns'] as const
const RING = 4, TERM = 4
const shape = {
  kids: S, adults: S, old: S, W: S * B, crew: S * B, dirty: S, site: S * B, prog: S * B, kitsOut: RING * S * B, plantOut: RING * S * B, crewOut: RING * S * B,
  stock: S * G, goodsOut: RING * S * G, teach: S * B, awayBack: TERM * S * B, stayEnds: TERM * S * B, study: S * B, made: S,
  water: S, soil: S, carbon: 1, fit: S, trust: S, office: S, band: S, guard: S, sown: S, small: S, landless: S, clothYear: S, sentYear: S,
  coming: S * B, // kits and plant on the way
  day: S, work: S, cell: S * CELLS, open: S * CELLS, gap: S, wUnpaid: S, wPaid: S, homesEmpty: S, drain: S, hunger: S, cover: S * B, run: S * B, lost: S * K,
  hours: S * 4, load: S, councils: S, pledged: S, got: S, kitsYear: 1, force: S, powers: POWERS, quiet: POWERS, back: POWERS, goal: 7, best: 7, lapse: 7,
  wonTogether: 1, wonApart: 1, lostAt: 1, lostWhy: 1, ruled: 1, broken: 1, kept: 1, moved: 1, taught: 1, spare: S, // rounds counted from 1, 0 = not yet
  // the ledger: everything that enters or leaves, so the check can balance it
  born: 1, died: 1, worn: B, unboxed: 1, goodsMade: G, goodsUsed: G, kitsMade: 1,
}
type Field = keyof typeof shape
const FIELDS = Object.keys(shape) as Field[]
const SIZE = FIELDS.reduce((n, f) => n + shape[f], 0)
export type State = Record<Field, Int32Array> & { t: number; all$: Int32Array }
function view(mem: Int32Array, t: number): State {
  const s = { ...shape, t, all$: mem } as unknown as State // spread first: one hidden shape, five times faster
  let o = 0
  for (const f of FIELDS) { s[f] = mem.subarray(o, o + shape[f]); o += shape[f] }
  return s
}
export const copy = (s: State): State => view(s.all$.slice(), s.t)

/** A world is an opening and every die roll of its forty years, thrown beforehand: all players meet the same blows. */
export interface World { seed: number; open: State; rolls: Uint16Array; hard: { seat: number; kind: number; from: number; rounds: number }[] }
export const BLOWS = ['drought', 'line down', 'station down', 'chip line down', 'flood', 'sickness'] as const
const N = BLOWS.length

/** What one works asks when it runs, in hundredths of power and of room. */
export function asks(s: State, i: number, what: readonly number[]): number {
  let n = 0
  for (let b = 0; b < B; b++) n += s.W[i * B + b]! * what[b]!
  return n
}
export const need = (s: State, i: number, b: number): number => (b === CARE ? (s.kids[i]! + s.old[i]!) * 2 : s.adults[i]!)

export function makeWorld(seed: number): World {
  const d = new Dice(seed * 7919 + 17)
  const s = view(new Int32Array(SIZE), 0)
  const spread = variant.blows ? F.worldSpread * 2 : F.worldSpread
  const vary = (x: number) => div(x * (1000 - spread + d.below(2 * spread + 1)) + 500, 1000)
  for (let i = 0; i < S; i++) {
    s.adults[i] = at(F.adults, i)
    s.kids[i] = div(at(F.adults, i) * at(F.kidsPer1000, i), 1000)
    s.old[i] = div(at(F.adults, i) * at(F.oldPer1000, i), 1000)
    for (let b = 0; b < CLOTH + 1; b++) s.W[i * B + b] = div(need(s, i, b) * vary(at(F.openLife, i * 5 + b)), 100000)
    s.W[i * B + STEEL] = at(F.openSteel, i); s.W[i * B + MACH] = at(F.openMach, i); s.W[i * B + CHIPS] = at(F.openChips, i)
    s.W[i * B + POWER] = 0
    s.W[i * B + RAIL] = div(asks(s, i, F.usesRoom) * vary(at(F.openRail, i)), 1000 * F.makesRoom)
    s.W[i * B + POWER] = div(asks(s, i, F.usesPower) * vary(at(F.openPower, i)), 1000 * F.makesPower)
    s.dirty[i] = div(s.W[i * B + POWER]! * at(F.coalShare, i), 1000)
    for (let b = 0; b < B; b++) s.crew[i * B + b] = div(s.W[i * B + b]! * Math.min(1000, vary(at(F.openCrew, i))) + 500, 1000)
    s.W[i * B + CLOTH]! += at(F.idlePlant, i) // stands without a crew that knows the new work
    s.homesEmpty[i] = vary(at(F.emptyHomes, i))
    s.water[i] = Math.min(1000, vary(at(F.openWater, i))); s.soil[i] = Math.min(1000, vary(at(F.openSoil, i)))
    s.trust[i] = vary(at(F.openTrust, i)); s.office[i] = 8; s.sown[i] = 1000; s.fit[i] = 1000
    s.small[i] = at(F.smallholders, i); s.landless[i] = at(F.landless, i); s.gap[i] = at(F.excludedGap, i)
    s.band[i] = div(at(F.landless, i), 60); s.drain[i] = 1
    s.wUnpaid[i] = at(F.womenUnpaid, i); s.wPaid[i] = at(F.womenPaid, i)
    s.stock[i * G + gGRAIN] = s.adults[i]! * F.eats; s.stock[i * G + gSTEEL] = at(F.openSteel, i) * 400; s.stock[i * G + gCEMENT] = at(F.openSteel, i) * 600
    s.stock[i * G + gCHIPS] = at(F.openChips, i) * 900 + div(asks(s, i, F.usesChips) * div(at(F.coreShare, i), 10), 100) // only the core has parts in store
  }
  s.powers.fill(1)
  s.carbon[0] = div(burn(s) * ROUNDS, 1000) * F.carbonRoom
  openingDay(s)
  s.open.set(s.cell)
  const rolls = new Uint16Array(ROUNDS * S * N)
  for (let k = 0; k < rolls.length; k++) rolls[k] = d.below(1000)
  const hard: World['hard'] = []
  if (variant.blows) for (let k = 0; k < 4; k++) hard.push({ seat: d.below(S), kind: d.below(4), from: 12 + k * 32 + d.below(24), rounds: 8 + d.below(9) })
  return { seed, open: s, rolls, hard }
}
/** Carbon of one round if everything that burns runs, in hundredths of a coal works. */
function burn(s: State): number {
  let n = 0
  for (let i = 0; i < S; i++) n += s.dirty[i]! * 100 + s.W[i * B + STEEL]! * F.steelCarbon
  return n
}

// ---- orders ------------------------------------------------------------------------------------
export interface Orders {
  hours: Int32Array // S * 4: building, learning, governing, land; wanted, for each adult
  w: Int32Array // S * B: how the kits are shared out
  share: Int32Array // S: who comes first when goods in common are short, 1000 = as much as any
  reserve: Int32Array // S: rounds of use kept in store
  open: number // branches each seat builds in at once
  coal: number // of 1000 coal works, how many are shut this round
  home: number // of 1000 kits, how many stay with their maker
  ask: number // 1: people are asked before a burden; 0: they are ordered
  force: number // 1: armed crews are sent where bands hold a district
  pledge: number // promised, in 1000 of what the works made last year
  retire: Int32Array // POWERS: 1 = vote this power away now
  teachers: number[] // from, to, branch, crews; again and again
  moves: number[] // from, to, branch, works; again and again
}
export const freshOrders = (): Orders => ({
  hours: new Int32Array(S * 4), w: new Int32Array(S * B), share: new Int32Array(S).fill(1000), reserve: new Int32Array(S).fill(1),
  open: 3, coal: 0, home: 0, ask: 0, force: 0, pledge: 900, retire: new Int32Array(POWERS), teachers: [], moves: [],
})
export type Player = (s: State, o: Orders) => void
/** Links can be cut one at a time, for test 4 and to trace a blow. */
export const cut = { track: 0, wire: 0, air: 0, people: 0, promises: 0 }

// ---- one round ---------------------------------------------------------------------------------
const FIRST = [RAIL, CARE, FOOD, HOUSE, HOMES, CLOTH, CHIPS, STEEL, MACH] // what people live on runs first
const LIGHT_FIRST = [gCHIPS, gGRAIN, gSTEEL, gCEMENT, gCLOTH]
const WIRES = [0, 9, 1, 2, 1, 6, 2, 3, 3, 5, 4, 6, 6, 8, 7, 8, 6, 7] // seats joined by a wire
const RIVER = [-1, 2, 6, 5, 5, -1, 8, 6, -1, -1] // who lies downstream or downwind of a seat
// With `sharp`, a kit of a kind can be begun only where that kind is made.
const MAKERS = [[0, 3, 9], [1, 3, 4], [0, 1, 5], [1, 2, 3], [3, 4, 5], [1, 3], [0, 1, 3], [2, 3, 5], [1, 3, 5], [1, 5]]
const hit = new Int32Array(S * N), powerLeft = new Int32Array(S), roomLeft = new Int32Array(S), wire = new Int32Array(S), sick = new Int32Array(S)
const target = new Int32Array(S * G), give = new Int32Array(S), take = new Int32Array(S), kits = new Int32Array(S), cap = new Int32Array(S * B), builders = new Int32Array(S)

/** A whole number out of a fraction, spread evenly over the rounds and never random. */
const dither = (n: number, den: number, t: number, c: number) => div(n + ((t * 377 + c * 131) % den), den)
function use(s: State, i: number, g: number, n: number): number {
  const got = Math.min(n, s.stock[i * G + g]!)
  s.stock[i * G + g]! -= got; s.goodsUsed[g]! += got
  return got
}
const make = (s: State, i: number, g: number, n: number) => { s.stock[i * G + g]! += n; s.goodsMade[g]! += n }
const trust = (s: State, i: number, n: number) => { s.trust[i] = clamp(s.trust[i]! + n, 0, 1000) }

export function step(s: State, world: World, o: Orders): void {
  const t = s.t, slot = t % RING
  arrive(s, slot)
  blows(s, world, t)
  call(s, o)
  runWorks(s)
  placeKits(s, o, t)
  carryGoods(s, o, t)
  movePlant(s, o, t)
  build(s, o)
  learn(s, o, t)
  liveADay(s, o, t)
  rule(s, o, t)
  ageAndWear(s, o, t)
  judge(s, o)
  s.t = t + 1
}

function arrive(s: State, slot: number): void {
  for (let c = 0; c < S * B; c++) {
    const k = slot * S * B + c, n = s.kitsOut[k]! + s.plantOut[k]!
    if (n) { s.site[c]! += n; s.coming[c]! -= n; s.kitsOut[k] = 0; s.plantOut[k] = 0 }
    s.crew[c]! += s.crewOut[k]! + s.awayBack[k]!; s.teach[c]! -= s.stayEnds[k]!
    s.crewOut[k] = 0; s.awayBack[k] = 0; s.stayEnds[k] = 0
  }
  for (let c = 0; c < S * G; c++) { s.stock[c]! += s.goodsOut[slot * S * G + c]!; s.goodsOut[slot * S * G + c] = 0 }
}

/** A warm world has more droughts and floods, and harder ones. */
function blows(s: State, world: World, t: number): void {
  const heat = cut.air ? 0 : clamp(700 - div(s.carbon[0]!, Math.max(1, div(world.open.carbon[0]!, 1000))), 0, 1000)
  for (let c = 0; c < S * N; c++) {
    const n = c % N, natural = n === 0 || n === 4, odds = natural ? div(F.blowPer1000[n]! * (1000 + heat), 1000) : F.blowPer1000[n]!
    const lasts = F.blowRounds[n]!, size = variant.blows ? Math.min(900, F.blowSize[n]! + div(F.blowSize[n]!, 3)) : F.blowSize[n]!
    hit[c] = 0
    for (let back = 0; back < lasts && back <= t; back++) if (world.rolls[(t - back) * S * N + c]! < odds) hit[c] = natural ? Math.min(900, div(size * (2000 + heat), 2000)) : size
  }
  for (const h of world.hard) if (t >= h.from && t < h.from + h.rounds) hit[h.seat * N + h.kind] = 900
}

/** Hours for building, learning, governing and land. Asked, people come as far as they trust; ordered, all come, once. */
function call(s: State, o: Orders): void {
  for (let i = 0; i < S; i++) {
    let more = 0
    const asked = o.ask === 1 || s.powers[1] === 0, room = F.dayCap - s.work[i]!
    let sum = 0
    for (let k = 0; k < 4; k++) sum += o.hours[i * 4 + k]!
    for (let k = 0; k < 4; k++) {
      const c = i * 4 + k, was = s.hours[c]!
      let want = sum > room ? div(o.hours[c]! * Math.max(0, room), sum) : o.hours[c]!
      if (asked) want = Math.min(was + 10, div(want * (600 + div(s.trust[i]! * 2, 5)), 1000))
      more += want - was
      s.hours[c] = want
    }
    if (!asked && more > 5) trust(s, i, -Math.min(F.orderCost, more))
  }
}

function runWorks(s: State): void {
  s.lost.fill(0)
  const parts = variant.sharp ? 2 : 1
  for (let i = 0; i < S; i++) {
    let asked = 0
    for (let b = 0; b < B; b++) {
      const c = i * B + b, W = s.W[c]!, crewed = b === HOMES ? W : Math.min(W, s.crew[c]!)
      let n = div((crewed * 100 + (W - crewed) * F.uncrewed) * (100 - s.band[i]!), 100)
      if (b !== HOMES) n = div(n * s.fit[i]!, 1000)
      if (b === POWER) n = div(n * (1000 - hit[i * N + 2]!), 1000)
      if (b === CHIPS) n = div(n * (1000 - hit[i * N + 3]!), 1000)
      if (b < CLOTH) n = Math.min(n, need(s, i, b))
      if (b === CLOTH) n = Math.min(n, need(s, i, b) + Math.max(0, div(need(s, i, b), 2) - s.stock[i * G + gCLOTH]!))
      if (b === STEEL && s.stock[i * G + gSTEEL]! > s.W[c]! * 3000 + 4000) n = 0
      cap[c] = n
      asked += div(n * F.usesPower[b]!, 100)
    }
    const c = i * B + POWER, r = cap[c]!
    s.run[c] = r
    if (s.W[c]) s.carbon[0]! -= div(r * s.dirty[i]!, s.W[c]!)
    powerLeft[i] = div(r * F.makesPower, 100)
    wire[i] = powerLeft[i]! - asked
  }
  for (let k = 0; k < WIRES.length && !cut.wire; k += 2) {
    const a = WIRES[k]!, z = WIRES[k + 1]!, from = wire[a]! > wire[z]! ? a : z, to = from === a ? z : a
    const flow = Math.min(wire[from]!, -wire[to]!, F.wireRoom + (s.W[a * B + POWER]! + s.W[z * B + POWER]!) * 10)
    if (flow <= 0) continue
    powerLeft[from]! -= flow; wire[from]! -= flow
    const lands = div(flow * (100 - F.wireLoss), 100)
    powerLeft[to]! += lands; wire[to]! += lands
  }
  for (let i = 0; i < S; i++) {
    let worn = div(s.run[i * B + POWER]! * F.usesChips[POWER]! * parts, 100), through = 0
    for (const b of FIRST) {
      const c = i * B + b, full = cap[c]!, life = b <= CLOTH ? F.save[b]! : 60
      let r = full, why = -1
      const p = F.usesPower[b]!, m = F.usesRoom[b]!
      if (r * p > powerLeft[i]! * 100) { r = div(powerLeft[i]! * 100, p); why = 2 }
      const room = b === RAIL ? 0 : Math.max(0, roomLeft[i]! - (b === CARE || b === FOOD ? 0 : through))
      if (b !== RAIL && r * m > room * 100) { r = div(room * 100, m); why = 3 }
      if (why >= 0) s.lost[i * K + why]! += div((full - r) * life, 100)
      if (b <= CLOTH) {
        const want = need(s, i, b), have = Math.min(want, s.W[c]! * 100)
        s.lost[i * K]! += div((want - have) * life, 100)
        const whole = b === HOMES ? full : div(full * 1000, Math.max(1, s.fit[i]!))
        s.lost[i * K + 1]! += div(Math.max(0, have - whole) * life, 100); s.lost[i * K + 4]! += div(Math.max(0, whole - full) * life, 100)
      }
      powerLeft[i]! -= div(r * p, 100)
      if (b === RAIL) {
        roomLeft[i] = div(s.adults[i]! * F.carts, 100) + div(div(r * F.makesRoom, 100) * (1000 - hit[i * N + 1]!) * (variant.scarce ? 7 : 10), 10000)
        roomLeft[i]! -= Math.min(roomLeft[i]!, div(s.run[i * B + POWER]! * F.usesRoom[POWER]!, 100))
        through = div(roomLeft[i]! * F.throughRoom, 1000)
      } else roomLeft[i]! -= div(r * m, 100)
      worn += div(r * F.usesChips[b]! * parts, 100)
      s.run[c] = r
    }
    // Parts wear out as works run. Unmended, a pump stands: a shortage of chips is felt a year later, in every branch.
    const idle = worn - use(s, i, gCHIPS, worn)
    s.fit[i] = clamp(s.fit[i]! + (idle > 0 ? -div(F.partsBite * idle, worn) : F.partsMend), 100, 1000)
    const steel = s.run[i * B + STEEL]!, chips = div(s.run[i * B + CHIPS]! * F.makesChips * (variant.scarce ? 6 : 10), 1000)
    if (steel) { make(s, i, gSTEEL, div(steel * F.makesSteel, 100)); make(s, i, gCEMENT, div(steel * F.makesCement, 100)); s.carbon[0]! -= div(steel * F.steelCarbon, 100) }
    if (chips) make(s, i, gCHIPS, chips)
    const extra = s.run[i * B + CLOTH]! - need(s, i, CLOTH)
    if (extra > 0) make(s, i, gCLOTH, extra)
    // the harvest: hands first, machines on top, and no more than the ground allows
    const whole = Math.min(1000, 500 + s.water[i]!, 450 + s.soil[i]!), machines = F.handYield + div((1000 - F.handYield) * s.run[i * B + FOOD]!, need(s, i, FOOD))
    let grain = div(s.adults[i]! * F.eats * F.land[i]!, 1000)
    for (const f of [machines, s.sown[i]!, whole, 1000 - hit[i * N]!]) grain = div(grain * f, 1000)
    make(s, i, gGRAIN, grain)
    s.made[i]! += div(s.run[i * B + MACH]! * F.makesKits, 100)
    kits[i] = div(s.made[i]!, 100)
  }
}

/** Goods in common: whoever has more than a store's worth sends, whoever has less receives. Room at both ends. */
function carryGoods(s: State, o: Orders, t: number): void {
  const next = ((t + 1) % RING) * S * G
  for (let i = 0; i < S; i++) {
    let parts = 0, sites = 0
    for (let b = 0; b < B; b++) { parts += s.W[i * B + b]! * F.usesChips[b]!; sites += s.site[i * B + b]! + s.coming[i * B + b]! }
    const up = Math.min(sites, 2 + div(s.hours[i * 4]! * s.adults[i]!, 100000)), keep = 1 + o.reserve[i]!
    target[i * G + gGRAIN] = s.adults[i]! * F.eats * keep
    target[i * G + gCHIPS] = (parts * (variant.sharp ? 2 : 1) + kits[i]! * F.kitChips) * keep
    target[i * G + gSTEEL] = (kits[i]! * F.kitSteel + up * F.siteSteel) * 2
    target[i * G + gCEMENT] = up * F.siteCement * 3
    target[i * G + gCLOTH] = Math.max(0, need(s, i, CLOTH) - s.run[i * B + CLOTH]!) * Math.min(2, keep)
  }
  if (cut.track) return
  for (const g of LIGHT_FIRST) {
    let supply = 0, asked = 0
    const w = F.weight[g]!
    for (let i = 0; i < S; i++) {
      const over = s.stock[i * G + g]! - target[i * G + g]!, most = div(roomLeft[i]! * 100, w)
      give[i] = over > 0 ? Math.min(most, div(div(over * (1000 - s.guard[i]!), 1000) * (1000 - o.home), 1000)) : 0
      take[i] = over < 0 ? clamp(-over - s.goodsOut[next + i * G + g]!, 0, div(most * F.oneGood, 1000)) : 0
      supply += give[i]!; asked += div(take[i]! * o.share[i]!, 1000)
    }
    if (!supply || !asked) continue
    let sent = 0
    for (let i = 0; i < S; i++) {
      if (!take[i]) continue
      const mine = div(take[i]! * o.share[i]!, 1000), n = Math.min(take[i]!, supply >= asked ? mine : Math.floor((mine * supply) / asked))
      s.goodsOut[next + i * G + g]! += n; sent += n; roomLeft[i]! -= Math.min(roomLeft[i]!, div(n * w, 100))
    }
    let left = sent
    for (let pass = 0; pass < 2 && left > 0; pass++) for (let i = 0; i < S && left > 0; i++) {
      if (!give[i]) continue
      const n = Math.min(left, give[i]!, pass ? left : Math.floor((give[i]! * sent) / supply))
      s.stock[i * G + g]! -= n; give[i]! -= n; left -= n; roomLeft[i]! -= Math.min(roomLeft[i]!, div(n * w, 100))
      if (g === gGRAIN) s.sentYear[i]! += n
    }
  }
}

/** Works a seat could use of one kind, beyond what stands or is coming. The councils refuse more than that. */
export function gapOf(s: State, i: number, b: number): number {
  const c = i * B + b, have = s.W[c]! + s.site[c]! + s.coming[c]!
  if (b <= CLOTH) return Math.max(0, div(need(s, i, b) * (b === CLOTH ? 100 : 104) + 9999, 10000) - have)
  if (b === POWER || b === RAIL) return Math.max(0, div(asks(s, i, b === POWER ? F.usesPower : F.usesRoom) * (b === RAIL ? 15 : 12), 10 * (b === POWER ? F.makesPower : F.makesRoom)) + 2 - have)
  return Math.max(0, 40 - have)
}
export const gaps = new Int32Array(S * B)
function placeKits(s: State, o: Orders, t: number): void {
  for (let i = 0; i < S; i++) {
    let waiting = 0
    for (let b = 0; b < B; b++) waiting += (s.site[i * B + b]! + s.coming[i * B + b]!) * F.siteWork[b]!
    const full = waiting > div(s.hours[i * 4]! * s.adults[i]! * F.yard, 100) + 3000 // the council takes no more than it can put up
    for (let b = 0; b < B; b++) gaps[i * B + b] = o.w[i * B + b]! > 0 && !full ? gapOf(s, i, b) : 0
  }
  let pool = 0
  for (let m = 0; m < S; m++) {
    const own = div(kits[m]! * Math.max(o.home, s.guard[m]!), 1000)
    if (own) shareOut(s, o, t, own, m * B, m * B + B, m)
    pool += kits[m]!
  }
  for (let pass = 0; pass < 3 && pool > 0 && o.home < 1000; pass++) pool -= shareOut(s, o, t + pass, pool, 0, S * B, -1)
  for (let m = 0; m < S; m++) s.made[m] = Math.min(300, s.made[m]!) // machines that stand idle make nothing up later
}
function shareOut(s: State, o: Orders, t: number, n: number, from: number, to: number, only: number): number {
  let total = 0, done = 0
  for (let c = from; c < to; c++) if (gaps[c]! > 0) total += o.w[c]!
  if (!total) return 0
  let carry = Math.floor((total * ((t * 377) % 1000)) / 1000)
  for (let k = 0, c = from + ((t * 7) % (to - from)); k < to - from; k++, c = c + 1 === to ? from : c + 1) {
    if (gaps[c]! <= 0) continue
    carry += o.w[c]! * n
    let q = Math.min(gaps[c]!, Math.floor(carry / total))
    carry -= Math.floor(carry / total) * total
    for (const i = div(c, B); q > 0; q--) if (beginKit(s, i, c % B, t, only)) { done++; gaps[c]!-- } else { s.lost[i * K + 3]! += 20; gaps[c] = 0; q = 0 }
  }
  return done
}
/** One kit, made for one purpose and one place. It needs steel, chips, a machine shop's time and room on the way. */
function beginKit(s: State, to: number, b: number, t: number, only: number): boolean {
  let m = -1
  const ok = (j: number) => kits[j]! > 0 && s.stock[j * G + gSTEEL]! >= F.kitSteel && s.stock[j * G + gCHIPS]! >= F.kitChips && (only < 0 || only === j) &&
    (!variant.sharp || MAKERS[b]!.includes(j)) && (j === to || (!cut.track && roomLeft[j]! >= F.kitWeight && roomLeft[to]! >= F.kitWeight * 3))
  if (ok(to)) m = to
  else for (let j = 0; j < S; j++) if (ok(j) && (m < 0 || kits[j]! > kits[m]!)) m = j
  if (m < 0) return false
  kits[m]!--; s.made[m]! -= 100; use(s, m, gSTEEL, F.kitSteel); use(s, m, gCHIPS, F.kitChips)
  if (m !== to) { roomLeft[m]! -= F.kitWeight; roomLeft[to]! -= F.kitWeight }
  s.kitsOut[((t + (m === to ? 1 : 2)) % RING) * S * B + to * B + b]!++
  s.coming[to * B + b]!++; s.kitsMade[0]!++; s.got[to]!++; s.kitsYear[0]!++
  return true
}

/** Plant that stands is taken down, carried and put up again. Nobody works it meanwhile. */
function movePlant(s: State, o: Orders, t: number): void {
  for (let i = 0; i < S; i++) builders[i] = div(s.hours[i * 4]! * s.adults[i]!, 100)
  if (cut.track) return
  for (let k = 0; k + 3 < o.moves.length; k += 4) {
    const from = o.moves[k]!, to = o.moves[k + 1]!, b = o.moves[k + 2]!, f = from * B + b, asked = o.ask === 1 || s.powers[1] === 0
    if (from === to || b === HOMES || (asked && (s.trust[from]! < 250 || s.guard[from]! > 250))) continue // the town says no
    const n = Math.min(o.moves[k + 3]!, b === POWER ? s.W[f]! - s.dirty[from]! : s.W[f]!, div(builders[from]!, F.takeDown), div(roomLeft[from]!, F.plantWeight), div(roomLeft[to]!, F.plantWeight))
    if (n <= 0) continue
    builders[from]! -= n * F.takeDown; roomLeft[from]! -= n * F.plantWeight; roomLeft[to]! -= n * F.plantWeight
    s.W[f]! -= n; s.plantOut[((t + 2) % RING) * S * B + to * B + b]! += n; s.coming[to * B + b]! += n; s.moved[0]! += n; s.got[to]! += n
    if (asked) {
      const go = cut.people ? 0 : Math.min(n, s.crew[f]!)
      s.crew[f]! -= go; s.crewOut[((t + 3) % RING) * S * B + to * B + b]! += go
      trust(s, from, -2 * n)
    } else { trust(s, from, -12 * n); s.landless[from] = Math.min(400, s.landless[from]! + 4 * n) }
  }
}

/** A project gives nothing until it is finished, and every one left standing eats guards, cranes and sheds. */
function build(s: State, o: Orders): void {
  for (let i = 0; i < S; i++) {
    let standing = 0
    for (let b = 0; b < B; b++) standing += s.site[i * B + b]!
    let left = Math.max(0, builders[i]! - standing * 15), done = 0
    for (let n = Math.max(1, o.open); n > 0 && left > 0; n--) {
      let best = -1
      for (let b = 0; b < B; b++) if (s.site[i * B + b]! > 0 && !(done & (1 << b)) && (best < 0 || o.w[i * B + b]! > o.w[i * B + best]!)) best = b
      if (best < 0) break
      done |= 1 << best
      const c = i * B + best, work = F.siteWork[best]!, cement = F.siteCement * (best === HOMES ? 2 : 1), most = s.site[c]! * work - s.prog[c]!
      const put = Math.max(0, Math.min(n === 1 ? left : div(left + n - 1, n), most))
      left -= put; s.prog[c]! += put
      while (s.prog[c]! >= work && s.stock[i * G + gSTEEL]! >= F.siteSteel && s.stock[i * G + gCEMENT]! >= cement) {
        use(s, i, gSTEEL, F.siteSteel); use(s, i, gCEMENT, cement)
        s.prog[c]! -= work; s.site[c]!--; s.W[c]!++
      }
    }
    if (left > 0) s.spare[i] = left; else s.spare[i] = 0
  }
}

/** A teacher is a crew missing at home. */
function learn(s: State, o: Orders, t: number): void {
  const slot = t % RING
  for (let k = 0; k + 3 < o.teachers.length && !cut.people; k += 4) {
    const from = o.teachers[k]!, to = o.teachers[k + 1]!, b = o.teachers[k + 2]!, n = Math.min(o.teachers[k + 3]!, div(s.crew[from * B + b]!, 4))
    if (n <= 0 || from === to || s.guard[from]! > 300) continue
    s.crew[from * B + b]! -= n; s.teach[to * B + b]! += n; s.taught[0]! += n
    s.awayBack[slot * S * B + from * B + b]! += n; s.stayEnds[slot * S * B + to * B + b]! += n
  }
  for (let i = 0; i < S; i++) {
    let units = div(s.hours[i * 4 + 1]! * s.adults[i]!, 100)
    for (let n = 0, done = 1 << HOMES; n < 2 && units > 0; n++) {
      let best = -1, most = 0
      for (let b = 0; b < B; b++) {
        const c = i * B + b, short = s.W[c]! + s.site[c]! - s.crew[c]!, weight = short * (b > CLOTH ? 3 : 1) * (s.teach[c]! ? 4 : 1)
        if (!(done & (1 << b)) && weight > most) { most = weight; best = b }
      }
      if (best < 0) break
      done |= 1 << best
      const c = i * B + best, cost = F.studyWork[best]!, mine = n ? units : div(units * 2 + 2, 3)
      const alone = best === CHIPS && s.crew[c]! < 2 && !s.teach[c] ? div(mine, 4) : mine
      s.study[c]! += alone + Math.min(alone, s.teach[c]! * F.teacherReach * cost) * (F.teacherGain - 1)
      units -= mine
      const n2 = div(s.study[c]!, cost)
      s.study[c]! -= n2 * cost; s.crew[c]! += n2
    }
  }
}

// ---- hours, by group and by sex ------------------------------------------------------------------
/** Splits a seat's hours over its six cells. The cells, weighted by size, add up to the seat again. */
function splitDay(s: State, i: number, paid: number, unpaid: number, equal: number): void {
  const town = F.groupShare[i * 3]!, country = F.groupShare[i * 3 + 1]!, out = F.groupShare[i * 3 + 2]!
  const fOut = 1000 + s.gap[i]!, fCountry = 1000 + div(s.gap[i]!, 3), fTown = div(1000000 - out * fOut - country * fCountry, town)
  const factors = [fTown, fCountry, fOut]
  for (let g = 0; g < 3; g++) for (let sex = 0; sex < 2; sex++) {
    const p = sex ? 1000 - s.wPaid[i]! : s.wPaid[i]!, u = sex ? 1000 - s.wUnpaid[i]! : s.wUnpaid[i]!
    s.cell[i * CELLS + g * 2 + sex] = div(div((paid * p + unpaid * u) * 2, 1000) * factors[g]!, 1000) + equal
  }
}
/** Hours the needs take: a works that runs saves its part, the rest is done by hand. */
function needHours(s: State, i: number): [number, number] {
  let paid = 0, unpaid = 0
  for (let b = 0; b <= CLOTH; b++) {
    let h = F.hand[b]! - div(F.save[b]! * s.cover[i * B + b]!, 1000)
    if (b === CARE) h = div(h * need(s, i, CARE), s.adults[i]!)
    const free = div(h * F.unpaidPart[b]!, 1000)
    unpaid += free; paid += h - free
  }
  for (let b = POWER; b < B; b++) paid += div(F.staff[b - POWER]! * s.run[i * B + b]!, s.adults[i]!)
  return [paid, unpaid]
}
/** The last day of the old order: the core lives partly on other people's hours. */
function openingDay(s: State): void {
  let drained = 0, carriers = 0
  const paid: number[] = [], unpaid: number[] = []
  for (let i = 0; i < S; i++) {
    for (let b = 0; b < B; b++) {
      const c = i * B + b
      s.run[c] = Math.min(s.W[c]!, b === HOMES ? s.W[c]! : s.crew[c]!) * 100
      if (b <= CLOTH) s.cover[c] = Math.min(1000, div(s.run[c]! * 1000, need(s, i, b)))
    }
    const [p, u] = needHours(s, i)
    s.drain[i] = div(div(p * F.drainPer100, 100) * F.coreShare[i]!, 1000)
    drained += s.drain[i]! * s.adults[i]!
    if (!F.coreShare[i]) carriers += s.adults[i]!
    paid.push(p); unpaid.push(u)
  }
  for (let i = 0; i < S; i++) {
    splitDay(s, i, paid[i]! + (F.coreShare[i] ? 0 : div(drained, carriers)), unpaid[i]!, 0)
    s.work[i] = paid[i]! + unpaid[i]! + s.drain[i]!; s.day[i] = s.work[i]!
  }
}

function liveADay(s: State, o: Orders, t: number): void {
  for (let i = 0; i < S; i++) {
    const adults = s.adults[i]!
    if (t < 4) { // spare homes are shared out in the first year, a quarter each season
      const n = div(s.homesEmpty[i]!, 4 - t)
      s.homesEmpty[i]! -= n; s.W[i * B + HOMES]! += n; s.unboxed[0]! += n
    }
    for (let b = 0; b <= CLOTH; b++) {
      const c = i * B + b, want = need(s, i, b)
      let have = Math.min(want, s.run[c]!)
      if (b === CLOTH) have += use(s, i, gCLOTH, want - have)
      s.cover[c] = div(have * 1000, want)
    }
    s.clothYear[i]! += s.cover[i * B + CLOTH]!
    // Grain: from the harvest and the store, then by longer hours in the fields, then not at all.
    const eaten = adults * F.eats
    let missing = eaten - use(s, i, gGRAIN, eaten), field = 0
    if (missing > 0) {
      field = Math.min(60, div(missing * F.hand[FOOD]!, eaten) + 1)
      const grown = Math.min(missing, div(eaten * field, F.hand[FOOD]!))
      make(s, i, gGRAIN, grown); use(s, i, gGRAIN, grown); missing -= grown
      s.lost[i * K + 5]! += div(adults * field, 100)
    }
    s.hunger[i] = div(missing * 1000, eaten)
    const [p, unpaid] = needHours(s, i)
    s.drain[i]! -= dither(s.drain[i]! * F.drainFades, 1000, t, i)
    const waste = div(s.office[i]!, 2) + div(1000 - s.trust[i]!, 50), h = i * 4
    let paid = div((p + s.drain[i]!) * (100 + waste), 100) + field + hit[i * N + 5]! + s.force[i]!, equal = s.hours[h + 1]! + s.hours[h + 2]!
    const was = s.work[i]!, work = paid + unpaid
    const over = work + equal + s.hours[h]! + s.hours[h + 3]! - F.dayCap
    if (over > 0) { s.hunger[i]! += div(over, 2); paid = Math.max(0, paid - over) } // nobody can work it, so it goes undone
    s.work[i] = work
    paid += s.hours[h]! + s.hours[h + 3]!
    s.day[i] = paid + unpaid + equal
    splitDay(s, i, paid, unpaid, equal)
    // Whoever pays without being asked loses trust. Whoever sees the day get shorter gains some.
    if (t > 0 && work > was + 10) trust(s, i, -(o.ask ? Math.min(12, div(work - was, 5)) : Math.min(F.orderCost, work - was)))
    if (work < was) trust(s, i, Math.min(4, was - work))
    if (s.hunger[i]) trust(s, i, -Math.min(30, 2 + div(s.hunger[i]!, 10)))
  }
}

export const longest = (s: State, i: number): number => {
  let m = 0
  for (let k = 0; k < CELLS; k++) if (s.cell[i * CELLS + k]! > m) m = s.cell[i * CELLS + k]!
  return m
}

/** Councils, offices, bands, land, and the seats that guard their own. */
function rule(s: State, o: Orders, t: number): void {
  let world = 0, people = 0, powers = 0
  const yearEnd = t % YEAR === YEAR - 1
  for (let i = 0; i < S; i++) { world += s.day[i]! * s.adults[i]!; people += s.adults[i]! }
  for (let k = 0; k < POWERS; k++) powers += s.powers[k]!
  const mean = div(world, people)
  let wSum = 0
  for (let c = 0; c < S * B; c++) if (gaps[c]! > 0) wSum += o.w[c]!
  for (let i = 0; i < S; i++) {
    let works = 0, row = 0
    for (let b = 0; b < B; b++) { works += s.W[i * B + b]!; if (gaps[i * B + b]! > 0) row += o.w[i * B + b]! }
    const govern = s.hours[i * 4 + 2]!
    s.load[i] = div(works * 100 * F.loadPerWorks, s.adults[i]!) + powers * 2 + (s.pledged[i]! > 0 ? 2 : 0)
    s.councils[i] = govern * 2 + div(Math.max(0, F.freeDay - longest(s, i)), 10)
    s.office[i] = clamp(s.office[i]! + (s.councils[i]! < s.load[i]! ? 1 : -1), 0, 30)
    if (s.office[i]! >= 20) s.ruled[0]!++
    if (t % 2 === 0 && s.trust[i]! < 700) trust(s, i, 1) // the habits of siege fade
    trust(s, i, -div(s.office[i]!, 8))
    const ownRule = s.councils[i]! >= s.load[i]!
    s.gap[i] = Math.max(0, s.gap[i]! + (ownRule ? -2 : s.office[i]! > 15 ? 1 : 0))
    if (govern >= 8 || ownRule) { // the old master right gives way where women have evenings and seats
      if (s.wUnpaid[i]! > 500) s.wUnpaid[i]! -= 2
      if (s.wPaid[i]! < 500) s.wPaid[i]! += 2
    }
    // comfort: a short week beside long ones, and a council too thin to be argued with
    const comfy = mean - s.day[i]! > F.guardGap && !ownRule
    s.guard[i] = clamp(s.guard[i]! + (comfy ? 10 : -15), 0, 600)
    // bands feed on open causes: no land or post, hunger, a broken word
    let cause = div(s.landless[i]!, 50) + div(s.hunger[i]!, 25) + (s.trust[i]! < 250 ? 3 : 0)
    if (t % 2 === 0) s.band[i] = clamp(s.band[i]! + Math.sign(Math.min(12, cause) - s.band[i]!), 0, 12)
    if (o.force && s.band[i]! > 3) { s.band[i]! -= 2; s.force[i] = Math.min(20, s.force[i]! + 4); trust(s, i, -15) }
    else if (s.force[i]! > 0 && t % 4 === 0) s.force[i]! -= 1
    s.landless[i]! -= dither(s.landless[i]! * (F.landShared + div(s.trust[i]!, 100)), 1000, t, i)
    if (!yearEnd) continue
    // Farmers who hold their land sow for what comes back.
    const back = div(s.clothYear[i]!, 4), sold = Math.min(300, div(s.sentYear[i]! * 1000, 4 * s.adults[i]! * F.eats))
    const aim = 1000 - div(s.small[i]! * Math.max(0, 750 + div(sold, 2) - back), 1000)
    s.sown[i] = clamp(s.sown[i]! + clamp(aim - s.sown[i]!, -60, 40), 500, 1000)
    if (s.cover[i * B + FOOD]! > 600 && s.small[i]! > 0) s.small[i] = Math.max(0, s.small[i]! - 15) // by example, once machines are there
    s.clothYear[i] = 0; s.sentYear[i] = 0
    if (!cut.promises) {
      if (s.pledged[i]! > 0) {
        if (s.got[i]! * 10 < s.pledged[i]! * 7) { trust(s, i, -F.brokenCost); s.broken[0]!++; s.landless[i] = Math.min(400, s.landless[i]! + 5) }
        else { trust(s, i, F.keptGain); s.kept[0]!++ }
      }
      s.pledged[i] = wSum ? Math.floor((s.kitsYear[0]! * row * o.pledge) / (wSum * 1000)) : 0
    }
    s.got[i] = 0
  }
  if (yearEnd) s.kitsYear[0] = 0
}

function ageAndWear(s: State, o: Orders, t: number): void {
  let far = 0, near = 0
  for (let i = 0; i < S; i++) {
    const adults = s.adults[i]!, spoiled = cut.air ? 0 : (1000 - Math.min(1000, s.water[i]! + 500))
    // ground: pumping draws it, rain and land work bring it back, and a dry seat dries the one downstream
    const pumped = div(F.draw[i]! * (500 + div(s.cover[i * B + FOOD]!, 2)), 1000) + (s.run[i * B + CHIPS]! > 400 ? 1 : 0), land = s.hours[i * 4 + 3]!
    const less = RIVER.indexOf(i) >= 0 && !cut.air && s.water[RIVER.indexOf(i)]! < 450 ? 1 : 0
    s.water[i] = clamp(s.water[i]! - pumped - less + F.regrow + div(land, 4), 0, 1000)
    s.soil[i] = clamp(s.soil[i]! + (s.cover[i * B + HOUSE]! > 700 ? 1 : 0) - 1 + dither(land * 200, 1000, t, i), 0, 1000)
    // people
    const births = dither(div(adults * F.birthPer10000[i]! * (1000 - t * 3), 1000), 10000, t, i), up = dither(s.kids[i]!, F.schoolRounds, t, i + 3)
    const oldNow = dither(adults, F.workRounds, t, i + 5), die = dither(s.old[i]!, F.oldRounds, t, i + 7)
    const starved = s.hunger[i]! > 100 ? Math.min(s.kids[i]! - up, dither(s.kids[i]! * s.hunger[i]!, 50000, t, i)) : 0
    s.kids[i]! += births - up - starved; s.adults[i]! += up - oldNow; s.old[i]! += oldNow - die
    s.born[0]! += births; s.died[0]! += die + starved
    if (longest(s, i) > longest(s, far)) far = i
    if (s.cover[i * B + HOMES]! >= 950 && s.day[i]! < s.day[near]!) near = i
    const retire = 5 + div(s.old[i]! * 5, adults) + (spoiled > 300 ? 2 : 0)
    for (let b = 0; b < B; b++) {
      const c = i * B + b, idle = Math.max(0, s.crew[c]! - s.W[c]!)
      s.crew[c]! -= dither(s.crew[c]! * retire + idle * 80, 1000, t, c) // age, and a skill nobody uses
      const worn = dither(s.W[c]! * F.wearPer10000, 10000, t, c + 11)
      const flood = b === HOMES && hit[i * N + 4]! ? Math.min(s.W[c]! - worn, div(s.W[c]! * hit[i * N + 4]!, 1000)) : 0
      if (b === POWER) s.dirty[i]! -= Math.min(s.dirty[i]!, dither(s.dirty[i]! * F.wearPer10000, 10000, t, c + 11))
      s.W[c]! -= worn + flood; s.worn[b]! += worn + flood
    }
    const shut = Math.min(s.dirty[i]!, dither(s.dirty[i]! * o.coal, 1000, t, i))
    s.dirty[i]! -= shut; s.W[i * B + POWER]! -= shut; s.worn[POWER]! += shut
    s.dirty[i] = Math.min(s.dirty[i]!, s.W[i * B + POWER]!)
  }
  // Families may move, and nobody is moved: to a home, a shorter day and a welcome.
  if (!cut.people && longest(s, far) - longest(s, near) > 200 && s.cover[near * B + HOMES]! >= 950 && s.trust[near]! >= 400) {
    const n = div(s.adults[far]!, 3000)
    s.adults[far]! -= n; s.adults[near]! += n
  }
}

function judge(s: State, o: Orders): void {
  let hungry = 0, armed = 0, office = 0, worst = 0, low = 1000, short = 0, crews = 0, works = 0, freight = 0, away = 0, dry = 0, soilLow = 1000, thin = 0, hi = 0, lo = 9999
  for (let i = 0; i < S; i++) {
    hungry += s.hunger[i]!; armed += s.band[i]! + s.force[i]!; office = Math.max(office, s.office[i]!); freight += s.lost[i * K + 3]!
    worst = Math.max(worst, longest(s, i)); hi = Math.max(hi, s.day[i]!); lo = Math.min(lo, s.day[i]!)
    if (s.water[i]! < 300) dry++
    soilLow = Math.min(soilLow, s.soil[i]!)
    if (s.councils[i]! < s.load[i]!) thin++
    if (s.trust[i]! < 60) away++
    for (let b = 0; b <= CLOTH; b++) { low = Math.min(low, s.cover[i * B + b]!); if (s.cover[i * B + b]! < F.goalNeed) short++ }
    for (let b = 0; b < B; b++) if (b !== HOMES) { crews += Math.min(s.crew[i * B + b]!, s.W[i * B + b]!); works += s.W[i * B + b]! }
  }
  // Powers are voted away one at a time, when the need for them has ended. Too early, and they come back.
  const ended = [hungry === 0, crews * 100 >= works * 88, freight < 400, office <= 6, armed === 0]
  for (let k = 0; k < POWERS; k++) {
    s.quiet[k] = ended[k] ? s.quiet[k]! + 1 : 0
    s.back[k] = ended[k] ? 0 : s.back[k]! + 1
    if (s.powers[k] && o.retire[k]) { s.powers[k] = 0; if (!ended[k]) { s.powers[k] = 1; for (let i = 0; i < S; i++) trust(s, i, -10) } }
    if (!s.powers[k] && s.back[k]! >= 6) s.powers[k] = 1
  }
  const now = burn(s), rest = s.carbon[0]!
  const met = [short === 0 && hungry === 0, worst <= F.goalDay, rest > now * 20 && dry === 0 && soilLow >= 400, hi - lo <= F.goalGap, s.powers.every(p => p === 0), armed === 0, thin === 0 && office <= 3]
  let all = true, slow = 0, held = true
  for (let k = 0; k < 7; k++) {
    // A clock stands still through a short lapse, such as a flood that is being mended, and starts again after a long one.
    s.lapse[k] = met[k] ? 0 : s.lapse[k]! + 1
    s.goal[k] = met[k] ? s.goal[k]! + 1 : s.lapse[k]! > F.lapse ? 0 : s.goal[k]!
    s.best[k] = Math.max(s.best[k]!, s.goal[k]!)
    if (s.goal[k]! < 2 * PERIOD) all = false
    if (s.best[k]! < 2 * PERIOD) slow++
    if (s.best[k]! < PERIOD) held = false
  }
  if (!s.lostAt[0]) {
    const why = rest <= 0 ? 1 : away > S / 2 ? 2 : s.ruled[0]! > S * ROUNDS / 2 ? 3 : 0
    if (why) { s.lostAt[0] = s.t + 1; s.lostWhy[0] = why }
    else {
      if (all && !s.wonTogether[0]) s.wonTogether[0] = s.t + 1
      if (held && slow <= 1 && !s.wonApart[0]) s.wonApart[0] = s.t + 1
    }
  }
}

// ---- a whole game --------------------------------------------------------------------------------
export interface Result { end: State; score: number; mark: number; worst: Int32Array; mean: Int32Array }
/** The world's longest day: the longest day of any group in any seat, with a need unmet counted in hours. */
export function worstDay(s: State): number {
  if (s.lostAt[0]) return F.dayCap
  let m = 0
  for (let i = 0; i < S; i++) m = Math.max(m, longest(s, i) + div(s.hunger[i]!, 2))
  return Math.min(m, F.dayCap)
}
export function meanDay(s: State): number {
  let n = 0, p = 0
  for (let i = 0; i < S; i++) { n += s.day[i]! * s.adults[i]!; p += s.adults[i]! }
  return div(n, p)
}
/** `mark` is what a search climbs: the score, a tenth of an hour for each goal never held five years, half that if never ten, and for a lost
 * game how early it was lost, so that a search among losers still finds its way.
 * Plays from `from` (or the opening) to the end. The score is the longest day over the last ten years: less is better. */
export function play(world: World, player: Player, from?: State, until = ROUNDS, watch?: (s: State, o: Orders) => void): Result {
  const s = copy(from ?? world.open), o = freshOrders(), worst = new Int32Array(ROUNDS), mean = new Int32Array(ROUNDS)
  let sum = 0, n = 0
  while (s.t < until) {
    player(s, o)
    step(s, world, o)
    watch?.(s, o)
    const k = s.t - 1
    worst[k] = worstDay(s); mean[k] = meanDay(s)
    if (k >= Math.min(until, ROUNDS) - 40) { sum += worst[k]!; n++ }
  }
  const score = div(sum, Math.max(1, n))
  let open = 0
  for (let k = 0; k < GOALS.length; k++) open += s.best[k]! < PERIOD ? 2 : s.best[k]! < 2 * PERIOD ? 1 : 0
  return { end: s, score, mark: s.lostAt[0] ? 1300 + ROUNDS - s.lostAt[0] : score + 5 * open, worst, mean }
}
