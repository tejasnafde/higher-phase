// The world of the toy: ten seats, ten branches, whole numbers, one state in one block of memory.
// `step` plays one round. It reads the state, the world's blows and the orders, and nothing else.
import { B, CARE, CHIPS, CLOTH, F, FOOD, G, gCEMENT, gCHIPS, gCLOTH, gGRAIN, gSTEEL, HOMES, HOUSE, MACH, pace, PERIOD, POWER, RAIL, ROUNDS, S, STEEL, variant, YEAR } from './figures.ts'
import type { Figures } from './figures.ts'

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
export const WAYS = 6 // food to power: the branches that have two ways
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
  // second round. A: works of the second way, and what the ground favours. C: shut plant, skill at moving, former pupils
  alt: S * B, lean: S * WAYS, idle: S * B, rig: S, pupil: S * B,
  // D: parts in store and on the way, jobs that wait for one, branches that limp. E: the contested order
  spare$: S * B, spareOut: RING * S * B, spareComing: S * B, job: S * B, down: S * B, wind: S, sparesMade: 1, sparesUsed: 1, inTime: 1, late: 1,
  q: S, qLeft: S, lapsed: S, tilt: S * B, together: 1, wonYear: 1,
  hurt: S, owe: S, rained: 1, stood: 1, // J and W: the blow a seat is in, work begun and not yet done, works lost in the rain, works that a crew waited for in vain
  kin: S * B, // what a seat's plant and ground are good for, 1 to matchKinds. Never in a public report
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
export interface World { seed: number; open: State; rolls: Uint16Array; jobs: Uint16Array; asked: Uint16Array; hard: { seat: number; kind: number; from: number; rounds: number; size?: number }[] }
export const BLOWS = ['drought', 'line down', 'station down', 'chip line down', 'flood', 'sickness'] as const
const N = BLOWS.length

/** What one works asks when it runs, in hundredths of power and of room. */
export function asks(s: State, i: number, what: readonly number[]): number {
  let n = 0
  for (let b = 0; b < B; b++) n += s.W[i * B + b]! * what[b]!
  if (variant.ways && (what === F.usesPower || what === F.usesRoom)) for (let b = 0; b < WAYS; b++) n += s.alt[i * B + b]! * (what === F.usesPower ? F.altPower : F.altRoom)[b]!
  return n
}
/** Work to put one works up the first way (0) or the second (1), in 1000. The further a seat has gone one way, the cheaper that way. */
export function wayCost(s: State, i: number, b: number, way: number): number {
  const c = i * B + b, share = s.W[c] ? div(s.alt[c]! * 1000, s.W[c]!) : 500, lean = s.lean[i * WAYS + b]!
  return div((F.wayOpen - div(F.wayEase * (way ? share : 1000 - share), 1000)) * (1000 + (way ? -lean : lean)), 1000)
}

/** B: another opening with the same works in all. Seats trade places, some are ahead and some behind, idle plant and shops stand elsewhere. */
function differ(seed: number): { T: Figures; hard: World['hard'] } {
  const d = new Dice(seed * 104729 + 71), T: Figures = { ...F }, lag = () => 1000 - F.lag + d.below(2 * F.lag + 1), swap = (list: number[], size: number, a: number, z: number) => { for (let k = 0; k < size; k++) [list[a * size + k], list[z * size + k]] = [list[z * size + k]!, list[a * size + k]!] }
  const two = (): [number, number] => { const a = d.below(S); return [a, (a + 1 + d.below(S - 1)) % S] }
  T.openLife = [...F.openLife]
  for (let k = 0; k < 2; k++) swap(T.openLife, 5, ...two())
  for (let c = 0; c < S * 5; c++) T.openLife[c] = div(T.openLife[c]! * lag(), 1000)
  for (let b = 0; b < 5; b++) for (let pass = 0; pass < 4; pass++) { // the same works in all, and nobody opens with more than a need
    let is = 0, was = 0
    for (let i = 0; i < S; i++) { const n = b === CARE ? F.adults[i]! * (F.kidsPer1000[i]! + F.oldPer1000[i]!) / 1000 : F.adults[i]!; is += n * T.openLife[i * 5 + b]!; was += n * F.openLife[i * 5 + b]! }
    for (let i = 0; i < S; i++) T.openLife[i * 5 + b] = Math.min(980, Math.floor(T.openLife[i * 5 + b]! * was / is))
  }
  for (const name of ['openCrew', 'openTrust', 'smallholders', 'landless', 'openWater', 'openPower', 'openRail'] as const) { T[name] = [...F[name]]; for (let k = 0; k < 2; k++) swap(T[name], 1, ...two()) }
  T.openMach = [...F.openMach]; T.openSteel = [...F.openSteel]
  for (const list of [T.openMach, T.openSteel]) for (let k = 0; k < 10; k++) { const [a, z] = two(); if (list[a]! > 1) { list[a]!--; list[z]!++ } }
  const scatter = (list: readonly number[], size: number) => { const out = [...list]; for (let b = 0; b < size; b++) for (let k = 0; k < 6; k++) swapOne(out, size, b, two()); return out }
  const swapOne = (list: number[], size: number, b: number, [a, z]: [number, number]) => { [list[a * size + b], list[z * size + b]] = [list[z * size + b]!, list[a * size + b]!] }
  T.idlePlant = scatter(F.idlePlant, 1); T.idle = scatter(F.idle, B)
  T.lean = F.lean.map(x => clamp(x + d.below(401) - 200, -300, 300))
  const themes = [d.below(4), d.below(4)], hard: World['hard'] = []
  for (let k = 0; k < F.longCount; k++) {
    const kind = themes[k & 1]!
    let seat = d.below(S)
    if (kind === 3) while (!F.openChips[seat]) seat = d.below(S)
    hard.push({ seat, kind, from: 6 + d.below(136), rounds: div(F.longRounds * (700 + d.below(601)), 1000), size: F.longSize })
  }
  return { T, hard }
}
export const need = (s: State, i: number, b: number): number => (b === CARE ? (s.kids[i]! + s.old[i]!) * 2 : s.adults[i]!)

export function makeWorld(seed: number): World {
  const d = new Dice(seed * 7919 + 17)
  const s = view(new Int32Array(SIZE), 0), other = variant.differ ? differ(seed) : { T: F, hard: [] }, T = other.T
  const spread = variant.blows ? F.worldSpread * 2 : F.worldSpread
  const vary = (x: number) => div(x * (1000 - spread + d.below(2 * spread + 1)) + 500, 1000)
  for (let i = 0; i < S; i++) {
    s.adults[i] = at(F.adults, i)
    s.kids[i] = div(at(F.adults, i) * at(F.kidsPer1000, i), 1000)
    s.old[i] = div(at(F.adults, i) * at(F.oldPer1000, i), 1000)
    for (let b = 0; b < CLOTH + 1; b++) s.W[i * B + b] = div(need(s, i, b) * vary(at(T.openLife, i * 5 + b)), 100000)
    s.W[i * B + STEEL] = at(T.openSteel, i); s.W[i * B + MACH] = at(T.openMach, i); s.W[i * B + CHIPS] = at(T.openChips, i)
    s.W[i * B + POWER] = 0
    s.W[i * B + RAIL] = div(asks(s, i, F.usesRoom) * vary(at(T.openRail, i)), 1000 * F.makesRoom)
    s.W[i * B + POWER] = div(asks(s, i, F.usesPower) * vary(at(T.openPower, i)), 1000 * F.makesPower)
    s.dirty[i] = div(s.W[i * B + POWER]! * at(F.coalShare, i), 1000)
    for (let b = 0; b < B; b++) s.crew[i * B + b] = div(s.W[i * B + b]! * Math.min(1000, vary(at(T.openCrew, i))) + 500, 1000)
    s.W[i * B + CLOTH]! += at(T.idlePlant, i) // stands without a crew that knows the new work
    if (variant.ways) for (let b = 0; b < WAYS; b++) { s.lean[i * WAYS + b] = T.lean[i * WAYS + b]!; s.alt[i * B + b] = div(s.W[i * B + b]! * (500 + div(T.lean[i * WAYS + b]!, 2)), 1000) }
    if (variant.plant) for (let b = 0; b < B; b++) s.idle[i * B + b] = T.idle[i * B + b]!
    s.homesEmpty[i] = vary(at(F.emptyHomes, i))
    s.water[i] = Math.min(1000, vary(at(T.openWater, i))); s.soil[i] = Math.min(1000, vary(at(T.openSoil, i)))
    s.trust[i] = vary(at(T.openTrust, i)); s.office[i] = 8; s.sown[i] = 1000; s.fit[i] = 1000
    s.small[i] = at(T.smallholders, i); s.landless[i] = at(T.landless, i); s.gap[i] = at(F.excludedGap, i)
    s.band[i] = div(at(T.landless, i), 60); s.drain[i] = 1
    s.wUnpaid[i] = at(F.womenUnpaid, i); s.wPaid[i] = at(F.womenPaid, i)
    s.stock[i * G + gGRAIN] = s.adults[i]! * F.eats; s.stock[i * G + gSTEEL] = at(T.openSteel, i) * 400; s.stock[i * G + gCEMENT] = at(T.openSteel, i) * 600
    s.stock[i * G + gCHIPS] = at(T.openChips, i) * 900 + div(asks(s, i, F.usesChips) * div(at(F.coreShare, i), 10), 100) // only the core has parts in store
  }
  s.powers.fill(1)
  if (variant.match) kinds(s, seed)
  s.carbon[0] = div(burn(s) * ROUNDS, 1000) * F.carbonRoom
  openingDay(s)
  s.open.set(s.cell)
  const rolls = new Uint16Array(ROUNDS * S * N)
  for (let k = 0; k < rolls.length; k++) rolls[k] = d.below(1000)
  const hard: World['hard'] = [...other.hard], e = new Dice(seed * 31337 + 5), jobs = new Uint16Array(ROUNDS * S * B), asked = new Uint16Array(ROUNDS * S * 2)
  for (let k = 0; k < jobs.length; k++) jobs[k] = e.below(1000)
  for (let k = 0; k < asked.length; k++) asked[k] = e.below(1000)
  if (variant.blows) for (let k = 0; k < 4; k++) hard.push({ seat: d.below(S), kind: d.below(4), from: 12 + k * 32 + d.below(24), rounds: 8 + d.below(9) })
  return { seed, open: s, rolls, jobs, asked, hard }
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
  way: Int32Array // S * B: 1 = put the next works up the second way
  aims: Int32Array // S * B: right parts kept in store
  first: Int32Array // S * B: whose job, then whose store, is served first
  answer: Int32Array // S: 1 or 2 = which side of a contested order; 0 = whichever branch gets more kits
  teachers: number[] // from, to, branch, crews; again and again
  moves: number[] // from, to, branch, works; again and again
  ready: number[] // to, from, works, 1 if agreed; ground and crew that wait for a joint job
}
export const freshOrders = (): Orders => ({
  hours: new Int32Array(S * 4), w: new Int32Array(S * B), share: new Int32Array(S).fill(1000), reserve: new Int32Array(S).fill(1),
  open: 3, coal: 0, home: 0, ask: 0, force: 0, pledge: 900, retire: new Int32Array(POWERS), teachers: [], moves: [], ready: [],
  way: new Int32Array(S * B), aims: new Int32Array(S * B), first: new Int32Array(S * B), answer: new Int32Array(S),
})
export type Player = (s: State, o: Orders) => void
/** Links can be cut one at a time, for test 4 and to trace a blow. */
export const cut = { track: 0, wire: 0, air: 0, people: 0, promises: 0 }
/** To ask what an answer is worth: turns round what one town says about one removal. `key` is from * 1000 + to * 10 + branch. */
export const says = { key: -1, from: 0, to: 0, less: 0 }
/** How joint works went, for whoever wants to count: by convention, and agreed. */
export const hands = { on: false, jobs: [0, 0], failed: [0, 0], short: [0, 0] }

// ---- one round ---------------------------------------------------------------------------------
const FIRST = [RAIL, CARE, FOOD, HOUSE, HOMES, CLOTH, CHIPS, STEEL, MACH] // what people live on runs first
const LIGHT_FIRST = [gCHIPS, gGRAIN, gSTEEL, gCEMENT, gCLOTH]
const WIRES = [0, 9, 1, 2, 1, 6, 2, 3, 3, 5, 4, 6, 6, 8, 7, 8, 6, 7] // seats joined by a wire
const RIVER = [-1, 2, 6, 5, 5, -1, 8, 6, -1, -1] // who lies downstream or downwind of a seat
// With `sharp`, a kit of a kind can be begun only where that kind is made.
const MAKERS = [[0, 3, 9], [1, 3, 4], [0, 1, 5], [1, 2, 3], [3, 4, 5], [1, 3], [0, 1, 3], [2, 3, 5], [1, 3, 5], [1, 5]]
const hit = new Int32Array(S * N), powerLeft = new Int32Array(S), roomLeft = new Int32Array(S), wire = new Int32Array(S)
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
  if (variant.question) contest(s, world, t)
  if (variant.spares) breakdowns(s, world, t)
  call(s, o)
  runWorks(s)
  if (variant.spares) sendSpares(s, o, t)
  if (variant.plant) movePlant(s, o, t) // plant that is waited for goes on the first trains
  placeKits(s, o, t)
  carryGoods(s, o, t)
  if (!variant.plant) movePlant(s, o, t)
  build(s, o)
  learn(s, o, t)
  liveADay(s, o, t)
  rule(s, o, t)
  ageAndWear(s, o, t)
  judge(s, o)
  s.t = t + 1
  if (variant.match) kinds(s, world.seed)
}
function kinds(s: State, seed: number): void {
  if (s.t % YEAR) return
  const d = new Dice(seed * 6151 + s.t)
  for (let c = 0; c < S * B; c++) s.kin[c] = 1 + d.below(F.matchKinds)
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

// ---- D: one right part, before its last useful shift ------------------------------------------------
function breakdowns(s: State, world: World, t: number): void {
  for (let c = 0; c < S * B; c++) {
    const k = (t % RING) * S * B + c
    s.spare$[c]! += s.spareOut[k]!; s.spareComing[c]! -= s.spareOut[k]!; s.spareOut[k] = 0
    if (s.down[c]) s.down[c]!--
    if (s.job[c]) {
      if (s.spare$[c]) { s.spare$[c]!--; s.sparesUsed[0]!++; s.inTime[0]!++; s.job[c] = 0 }
      else if (--s.job[c]! === 0) { s.down[c] = F.downRounds; s.late[0]!++ }
    } else if (c % B !== HOMES && s.W[c] && !s.down[c]) { const r = world.jobs[t * S * B + c]!; if (r < F.jobOdds) s.job[c] = 1 + (r % 3) }
  }
}
const slotOrder = Array.from({ length: S * B }, (_, c) => c)
/** Jobs first and then stores, over the same track. A part goes only if somebody has made it and both ends have room. */
function sendSpares(s: State, o: Orders, t: number): void {
  for (let m = 0; m < S; m++) s.wind[m] = Math.min(600, s.wind[m]! + div(s.run[m * B + MACH]! * F.spareMade, 100))
  const wants = (c: number) => (s.job[c] && !s.spareComing[c] ? 2 : s.spare$[c]! + s.spareComing[c]! < o.aims[c]! + (s.job[c] ? 1 : 0) ? 1 : 0)
  for (const c of slotOrder.filter(c => wants(c)).sort((a, b) => wants(b) - wants(a) || o.first[b]! - o.first[a]! || a - b)) {
    const to = div(c, B)
    let m = -1
    for (let j = 0; j < S; j++) if (s.wind[j]! >= 100 && (j === to || (!cut.track && hit[j * N + 1]! < 500 && hit[to * N + 1]! < 500 && roomLeft[j]! >= F.spareWeight && roomLeft[to]! >= F.spareWeight)) && (m < 0 || j === to || (m !== to && s.wind[j]! > s.wind[m]!))) m = j
    if (m < 0) continue
    s.wind[m]! -= 100; s.sparesMade[0]!++; s.spareComing[c]!++
    if (m !== to) { roomLeft[m]! -= F.spareWeight; roomLeft[to]! -= F.spareWeight }
    s.spareOut[((t + (m === to ? 1 : 2)) % RING) * S * B + c]!++
  }
}

// ---- E: one contested order, settled once before it leaves, or not at all ------------------------------
const SIDES = [FOOD, HOUSE, CARE, CLOTH, POWER, RAIL, STEEL, MACH, CHIPS]
export const side = (q: number, which: number): number => (which === 1 ? div(q - 1, B) : (q - 1) % B)
function contest(s: State, world: World, t: number): void {
  for (let c = 0; c < S * B; c++) if (s.tilt[c]) s.tilt[c]! -= Math.sign(s.tilt[c]!) * Math.min(10, Math.abs(s.tilt[c]!))
  for (let i = 0; i < S; i++) {
    if (s.lapsed[i]) s.lapsed[i]!--
    if (s.q[i]) {
      if (--s.qLeft[i]! > 0) continue
      for (const w of [1, 2]) s.tilt[i * B + side(s.q[i]!, w)]! -= F.tiltLoss
      s.q[i] = 0; s.lapsed[i] = 6; trust(s, i, -15)
    } else if (world.asked[(t * S + i) * 2]! < F.askOdds) {
      const r = world.asked[(t * S + i) * 2 + 1]!, x = r % 9, y = (x + 1 + (div(r, 9) % 8)) % 9
      s.q[i] = SIDES[x]! * B + SIDES[y]! + 1; s.qLeft[i] = 2
    }
  }
}
function settle(s: State, o: Orders, i: number): void {
  const a = side(s.q[i]!, 1), z = side(s.q[i]!, 2), pick = o.answer[i] ? side(s.q[i]!, o.answer[i]!) : o.w[i * B + a]! >= o.w[i * B + z]! ? a : z
  s.tilt[i * B + pick]! += F.tiltGain
  s.q[i] = 0
}

/** A warm world has more droughts and floods, and harder ones. */
function blows(s: State, world: World, t: number): void {
  const heat = cut.air ? 0 : clamp(700 - div(s.carbon[0]!, Math.max(1, div(world.open.carbon[0]!, 1000))), 0, 1000)
  for (let c = 0; c < S * N; c++) {
    const n = c % N, natural = n === 0 || n === 4, rate = variant.differ && n < 4 ? F.blowPer1000[n]! / 2 : F.blowPer1000[n]!, odds = natural ? div(rate * (1000 + heat), 1000) : rate
    const lasts = F.blowRounds[n]!, size = variant.blows ? Math.min(900, F.blowSize[n]! + div(F.blowSize[n]!, 3)) : F.blowSize[n]!
    hit[c] = 0
    for (let back = 0; back < lasts && back <= t; back++) if (world.rolls[(t - back) * S * N + c]! < odds) hit[c] = natural ? Math.min(900, div(size * (2000 + heat), 2000)) : size
  }
  for (const h of world.hard) if (t >= h.from && t < h.from + h.rounds) hit[h.seat * N + h.kind] = Math.max(h.size ?? 900, hit[h.seat * N + h.kind]!)
  // C: plant that still stands shut covers for its own seat and for those a wire away
  if (variant.plant) for (let i = 0; i < S; i++) for (let n = 1; n < 4; n++) if (hit[i * N + n]) {
    const b = [0, RAIL, POWER, CHIPS][n]!
    let stands = s.idle[i * B + b]!
    for (let k = 0; k < WIRES.length; k += 2) if (WIRES[k] === i || WIRES[k + 1] === i) stands += s.idle[(WIRES[k]! + WIRES[k + 1]! - i) * B + b]!
    hit[i * N + n] = div(hit[i * N + n]! * (1000 - Math.min(500, stands * F.coverPer)), 1000)
  }
  if (variant.joint || variant.weighty) for (let i = 0; i < S; i++) s.hurt[i] = hit[i * N]! + hit[i * N + 1]! + hit[i * N + 2]!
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
      if (k === 2 && variant.question) { // settled once; a tired seat pays more, and further hours would give nothing
        s.hours[c] = s.q[i] && s.qLeft[i] === 1 && o.hours[c]! > 0 ? // the round after it was raised, so that somebody can have looked
          F.askCost + div(Math.max(0, longest(s, i) - F.freeDay), 20) : 0
        if (s.hours[c]) settle(s, o, i)
        continue
      }
      let want = sum > room ? div(o.hours[c]! * Math.max(0, room), sum) : o.hours[c]!
      if (asked) want = Math.min(was + 10, div(want * (600 + div(s.trust[i]! * 2, 5)), 1000))
      more += want - was
      s.hours[c] = want
    }
    if (!asked && more > 5) trust(s, i, -Math.min(F.orderCost, more))
  }
}

const perWorks = (s: State, c: number, b: number, base: number[], more: number[]) => (variant.ways && b < WAYS && s.W[c] ? base[b]! + div(more[b]! * s.alt[c]!, s.W[c]!) : base[b]!)
function runWorks(s: State): void {
  const speed = variant.plant && s.t < 40 ? div(pace.kits * F.earlyKits, 1000) : pace.kits
  s.lost.fill(0)
  const parts = variant.sharp ? 2 : 1
  for (let i = 0; i < S; i++) {
    let asked = 0
    for (let b = 0; b < B; b++) {
      const c = i * B + b, W = s.W[c]!, crewed = b === HOMES ? W : Math.min(W, s.crew[c]!)
      let n = div((crewed * 100 + (W - crewed) * F.uncrewed) * (100 - s.band[i]!), 100)
      if (b !== HOMES) n = div(n * s.fit[i]!, 1000)
      if (variant.spares && s.down[c]) n = div(n * (1000 - F.downLoss), 1000)
      if (s.tilt[c]) n = div(n * (1000 + s.tilt[c]!), 1000)
      if (b === POWER) n = div(n * (1000 - (variant.ways && W ? div(hit[i * N + 2]! * (2 * W - s.alt[c]!), 2 * W) : hit[i * N + 2]!)), 1000) // small stations do not all stop at once
      if (b === CHIPS) n = div(n * (1000 - hit[i * N + 3]!), 1000)
      if (b < CLOTH) n = Math.min(n, need(s, i, b))
      if (b === CLOTH) n = Math.min(n, need(s, i, b) + Math.max(0, div(need(s, i, b), 2) - s.stock[i * G + gCLOTH]!))
      if (b === STEEL && s.stock[i * G + gSTEEL]! > s.W[c]! * 3000 + 4000) n = 0
      cap[c] = n
      asked += div(n * perWorks(s, c, b, F.usesPower, F.altPower), 100)
    }
    const c = i * B + POWER, r = cap[c]!
    s.run[c] = r
    if (s.W[c]) s.carbon[0]! -= div(r * s.dirty[i]!, s.W[c]!)
    powerLeft[i] = div(r * F.makesPower, 100)
    wire[i] = powerLeft[i]! - asked
    if (variant.ways && wire[i]! > 0 && s.W[c]) wire[i] = div(wire[i]! * (s.W[c]! - s.alt[c]!), s.W[c]!) // small stations feed their own district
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
      const p = perWorks(s, c, b, F.usesPower, F.altPower), m = perWorks(s, c, b, F.usesRoom, F.altRoom)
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
    s.made[i]! += div(div(s.run[i * B + MACH]! * F.makesKits, 100) * speed, 1000)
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
  for (let i = 0; i < S; i++) { builders[i] = div(s.hours[i * 4]! * s.adults[i]!, 100); const pay = Math.min(s.owe[i]!, builders[i]!); s.owe[i]! -= pay; builders[i]! -= pay }
  if (cut.track) return
  const waits = variant.joint ? o.ready.map((n, k) => (k & 3) === 3 ? 0 : n) : [], small = new Int32Array(S) // the fourth number counts what came
  for (let k = 0; k + 3 < o.moves.length; k += 4) {
    const from = o.moves[k]!, to = o.moves[k + 1]!, b = o.moves[k + 2]!, f = from * B + b, asked = o.ask === 1 || s.powers[1] === 0
    if (variant.plant && s.idle[f]! > 0) { moveIdle(s, from, to, b, o.moves[k + 3]!, t, asked, waits, small); continue }
    if (from !== to && (variant.joint || variant.weighty)) continue // only shut plant is a job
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
  for (let k = 0; k < waits.length; k += 4) { // a crew that was ready for nothing has lost its hours
    const to = waits[k]!, left = waits[k + 2]!, came = waits[k + 3]!, who = o.ready[k + 3]!
    builders[to]! -= Math.min(builders[to]!, left * readyWork(s, waits[k + 1]!)); s.stood[0]! += left
    if (hands.on) { hands.jobs[who]!++; if (!came) hands.failed[who]!++; else if (left) hands.short[who]!++ }
  }
}
const readyWork = (s: State, from: number) => div(div(F.takeDown * 1000, 700 + s.rig[from]!) * F.readyPart, 1000)
/** Work that is more than this round can do is owed. */
function spend(s: State, i: number, work: number): void { builders[i]! -= work; if (builders[i]! < 0) { s.owe[i]! -= builders[i]!; builders[i] = 0 } }

/** C: shut plant goes where it is wanted, or is opened again at home. Those who have done it before are quicker and send it half erected.
 *  The source answers whether crews come too; the receiver whether its own yard puts it up or the riggers must stay and do it. */
function moveIdle(s: State, from: number, to: number, b: number, most: number, t: number, asked: boolean, waits: number[], small: Int32Array): void {
  const f = from * B + b, c = to * B + b, home = from === to
  if (asked && (s.trust[from]! < 200 || s.guard[from]! > 250)) return
  if (hit[from * N]! + hit[from * N + 1]! + hit[from * N + 2]! > 400) return // not this season: the town needs its people
  let waiting = 0
  for (let k = 0; k < B; k++) waiting += (s.site[to * B + k]! + s.coming[to * B + k]!) * F.siteWork[k]!
  const { crewComes, yard } = answers(s, from, to, b, waiting, asked), skill = 700 + s.rig[from]!
  const job = !home && !!variant.weighty, both = !home && !!variant.joint && (job || most > F.smallMove), theirs = both ? readyWork(s, from) : 0
  const cost = div(F.takeDown * (home ? 500 : 1000), skill) + (yard ? 0 : div(F.siteWork[b]!, 2)) - theirs
  if (job && (s.owe[from]! > 0 || builders[from]! <= 0)) return // one job at a time
  if (variant.joint && !home && !both) most = Math.min(most, F.smallMove - small[from]!)
  let n = Math.min(job ? F.lot : most, s.idle[f]!, gapOf(s, to, b), job ? F.lot : div(builders[from]!, cost))
  if (!home) n = Math.min(n, div(roomLeft[from]!, F.plantWeight), div(roomLeft[to]!, F.plantWeight))
  if (n <= 0) return
  if (variant.joint && !home && !both) small[from]! += n
  spend(s, from, n * cost)
  s.idle[f]! -= n
  let dry = n
  if (both) {
    dry = 0
    for (let k = 0; k < waits.length && !dry; k += 4) if (waits[k] === to && waits[k + 1] === from) { dry = Math.min(n, waits[k + 2]!, job ? n : div(builders[to]!, theirs)); waits[k + 2]! -= dry; waits[k + 3]! += dry; spend(s, to, dry * theirs) }
    const lost = Math.min(n - dry, div((n - dry) * F.rainLoss + 999, 1000))
    n -= lost; s.worn[b]! += lost; s.rained[0]! += lost
    if (!n) return
  }
  s.coming[c]! += n; s.moved[0]! += n; s.got[to]! += n; s.plantOut[((t + (home ? 1 : 2)) % RING) * S * B + c]! += n
  const helped = (yard ? 200 + div(s.rig[from]!, 3) : 700) + (!variant.match || home ? 0 : s.kin[f] === s.kin[c] ? F.matchGain : -div(F.matchGain, 2))
  s.prog[c]! += div(dry * F.siteWork[b]! * clamp(helped - (says.less && says.key === from * 1000 + to * 10 + b ? 50 : 0), 0, 1000), 1000)
  s.rig[from] = Math.min(1300, s.rig[from]! + n * F.rigGain)
  if (home) return
  roomLeft[from]! -= n * F.plantWeight; roomLeft[to]! -= n * F.plantWeight
  s.rig[to] = Math.min(1300, s.rig[to]! + div(n * F.rigGain, 2))
  if (crewComes && !cut.people) {
    const go = Math.min(n, div(s.crew[f]!, 6))
    s.crew[f]! -= go; s.crewOut[((t + 3) % RING) * S * B + c]! += go; s.pupil[c]! += go
  }
  if (!asked) trust(s, from, -6 * n)
}
export function answers(s: State, from: number, to: number, b: number, waiting: number, asked: boolean): { crewComes: boolean; yard: boolean } {
  const f = from * B + b, crewComes = asked && s.crew[f]! * 10 >= s.W[f]! * 9 && s.crew[f]! >= 6, yard = waiting * 100 <= s.hours[to * 4]! * s.adults[to]! * 3
  return says.key === from * 1000 + to * 10 + b ? { crewComes: crewComes !== !!says.from, yard: yard !== !!says.to } : { crewComes, yard }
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
      const c = i * B + best, two = variant.ways && best < WAYS, way = two ? o.way[c]! : 0, work = two ? div(F.siteWork[best]! * wayCost(s, i, best, way), 1000) : F.siteWork[best]!, cement = F.siteCement * (best === HOMES && !way ? 2 : 1), most = s.site[c]! * work - s.prog[c]!
      const put = Math.max(0, Math.min(n === 1 ? left : div(left + n - 1, n), most))
      left -= put; s.prog[c]! += put
      while (s.site[c]! > 0 && s.prog[c]! >= work && s.stock[i * G + gSTEEL]! >= F.siteSteel && s.stock[i * G + gCEMENT]! >= cement) {
        use(s, i, gSTEEL, F.siteSteel); use(s, i, gCEMENT, cement)
        s.prog[c]! -= work; s.site[c]!--; s.W[c]!++; s.alt[c]! += way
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
    if (variant.plant && s.pupil[from * B + b]! >= 4) s.study[to * B + b]! += n * F.studyWork[b]! // who learned it late teaches it best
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
      if (s.teach[c]) s.pupil[c]! += n2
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
    let h = div(F.hand[b]! * pace.hand, 1000) - div(F.save[b]! * s.cover[i * B + b]!, 1000)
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
    if (variant.question) { s.load[i] = 1; s.councils[i] = s.lapsed[i] ? 0 : 1 }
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
    const carried = variant.ways && s.W[i * B] ? div(s.alt[i * B]! * 1000, s.W[i * B]!) : -1, pumped = div(F.draw[i]! * (500 + div(s.cover[i * B + FOOD]!, 2)) * (carried < 0 ? 1000 : 1400 - div(carried * 4, 5)), 1000000) + (s.run[i * B + CHIPS]! > 400 ? 1 : 0), land = s.hours[i * 4 + 3]!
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
      if (s.alt[c]) s.alt[c]! -= Math.min(s.alt[c]!, dither(s.alt[c]! * F.wearPer10000, 10000, t, c + 11) + (flood ? div(s.alt[c]! * flood, s.W[c]!) : 0))
      s.W[c]! -= worn + flood; s.worn[b]! += worn + flood
      if (s.idle[c]) { const rust = Math.min(s.idle[c]!, dither(s.idle[c]! * F.idleRust, 10000, t, c + 11)); s.idle[c]! -= rust; s.worn[b]! += rust }
    }
    const shut = Math.min(s.dirty[i]!, dither(s.dirty[i]! * o.coal, 1000, t, i))
    s.dirty[i]! -= shut; s.W[i * B + POWER]! -= shut; s.worn[POWER]! += shut
    s.dirty[i] = Math.min(s.dirty[i]!, s.W[i * B + POWER]!)
    for (let c = i * B; c < i * B + WAYS; c++) if (s.alt[c]! > s.W[c]!) s.alt[c] = s.W[c]!
    if (s.rig[i] && t % 4 === 0) s.rig[i]! -= Math.min(s.rig[i]!, 15)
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
  s.together[0] = met.every(m => m) ? s.together[0]! + 1 : 0
  if (!s.lostAt[0]) {
    const why = rest <= 0 ? 1 : away > S / 2 ? 2 : s.ruled[0]! > S * ROUNDS / 2 ? 3 : 0
    if (why) { s.lostAt[0] = s.t + 1; s.lostWhy[0] = why }
    else {
      if (all && !s.wonTogether[0]) s.wonTogether[0] = s.t + 1
      if (s.together[0]! >= YEAR && !s.wonYear[0]) s.wonYear[0] = s.t + 1
      if (held && slow <= 1 && !s.wonApart[0]) s.wonApart[0] = s.t + 1
    }
  }
}

// ---- a whole game --------------------------------------------------------------------------------
/** What a search climbs: the last ten years, the third ending, the shortest day over all forty years, or the first and the last at once. */
export const aim: { by: 'end' | 'year' | 'wait' | 'both' } = { by: 'end' }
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
  let sum = 0, n = 0, most = 0
  while (s.t < until) {
    player(s, o)
    step(s, world, o)
    watch?.(s, o)
    const k = s.t - 1
    worst[k] = worstDay(s); mean[k] = meanDay(s)
    if (aim.by === 'year') { let now = 0; for (let q = 0; q < GOALS.length; q++) if (s.goal[q]! > 0 && !s.lapse[q]) now++; most = Math.max(most, now) }
    if (k >= Math.min(until, ROUNDS) - 40) { sum += worst[k]!; n++ }
  }
  const score = div(sum, Math.max(1, n))
  let open = 0
  for (let k = 0; k < GOALS.length; k++) open += s.best[k]! < PERIOD ? 2 : s.best[k]! < 2 * PERIOD ? 1 : 0
  const mark = s.lostAt[0] ? 1300 + ROUNDS - s.lostAt[0] : aim.by === 'end' ? score + 5 * open : aim.by === 'year' ? (s.wonYear[0] ? 400 + s.wonYear[0] : 950 - 50 * most + div(score, 10)) : div(div(mean.reduce((a, b) => a + b, 0), ROUNDS) + (aim.by === 'both' ? score : 0), aim.by === 'both' ? 2 : 1)
  return { end: s, score, mark, worst, mean }
}
