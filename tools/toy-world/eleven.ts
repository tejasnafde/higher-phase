// The eleven tests of docs/CAMPAIGN.md. Each returns a verdict and the number behind it.
import { B, CARE, F, PERIOD, POWER, RAIL, ROUNDS, S, SEATS, STEEL, YEAR } from './figures.ts'
import { allMachines, allToday, careful, handsOff, oneRule, roads, selfish } from './players.ts'
import type { Knobs } from './players.ts'
import { CAUSES, CELLS, copy, cut, div, freshOrders, GOALS, longest, makeWorld, meanDay, play, step, worstDay } from './world.ts'
import type { Orders, Player, Result, State, World } from './world.ts'

export interface Verdict { n: number; name: string; verdict: 'pass' | 'fail' | 'cannot be judged'; number: string }
export interface Hands { fixed: Player; knobs: Knobs; worlds: World[]; think: number }
const K = CAUSES.length
const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
const mid = (a: number[]) => [...a].sort((x, y) => x - y)[a.length >> 1] ?? 0
const pct = (n: number, of: number) => (of ? Math.round((n * 100) / of) : 0)
const h = (x: number) => (x / 100).toFixed(2)
/** Which ending counts as a win in the tests below. */
export const ending: { by: 'wonApart' | 'wonYear' } = { by: 'wonApart' }
const won = (r: Result) => r.end[ending.by][0]! > 0
const say = (ok: boolean) => (ok ? 'pass' : 'fail') as Verdict['verdict']
const all = (worlds: World[], p: Player) => worlds.map(w => play(w, p))

// ---- what the year's one decision is worth -------------------------------------------------------
/** What a table could settle on for a year instead of what it was going to do. */
export const CHOICES: [string, (s: State, o: Orders) => void][] = [
  ['as planned', () => {}],
  ['all kits to the longest day', (s, o) => { let far = 0; for (let i = 1; i < S; i++) if (longest(s, i) > longest(s, far)) far = i; for (let c = 0; c < S * B; c++) if (div(c, B) !== far) o.w[c] = 0; else o.w[c]! += 1 }],
  ['power and rail first', (_s, o) => { for (let c = 0; c < S * B; c++) if (c % B !== POWER && c % B !== RAIL) o.w[c] = div(o.w[c]!, 10); else o.w[c]! += 1 }],
  ['kitchens and care first', (_s, o) => { for (let c = 0; c < S * B; c++) if (c % B !== 1 && c % B !== CARE) o.w[c] = div(o.w[c]!, 10); else o.w[c]! += 1 }],
  ['machines, steel and chips first', (s, o) => { for (let c = 0; c < S * B; c++) o.w[c] = c % B >= STEEL ? (s.crew[c]! > 1 ? 100 * s.crew[c]! : 0) : div(o.w[c]!, 10) }],
  ['freed hours to building', (_s, o) => { for (let i = 0; i < S; i++) o.hours[i * 4]! += 30 }],
  ['freed hours to learning', (_s, o) => { for (let i = 0; i < S; i++) o.hours[i * 4 + 1]! += 30 }],
  ['freed hours to governing', (_s, o) => { for (let i = 0; i < S; i++) o.hours[i * 4 + 2]! += 30 }],
  ['freed hours to rest', (_s, o) => { for (let i = 0; i < S; i++) { o.hours[i * 4] = div(o.hours[i * 4]!, 3); o.hours[i * 4 + 1] = div(o.hours[i * 4 + 1]!, 3) } }],
  ['fill the stores', (_s, o) => { for (let i = 0; i < S; i++) o.reserve[i]! += 3 }],
]
/** Ten years after a year's choice: the longest day and the usual day, half each, in hundredths of an hour. */
export function worth(w: World, p: Player, from: State, change: (s: State, o: Orders) => void): number {
  const s = copy(from), o = freshOrders(), stop = Math.min(ROUNDS, from.t + 40), first = from.t + YEAR
  let sum = 0, n = 0
  while (s.t < stop) { p(s, o); if (s.t < first) change(s, o); step(s, w, o); sum += worstDay(s) + meanDay(s); n += 2 }
  return sum / n
}
/** Each spring this player tries every choice in its head for ten years, against blows it made up, and takes the best.
 *  It knows the rules and the state. It does not know what is coming. */
export function thinker(base: Player, imagined: World): Player {
  let pick = 0
  return (s, o) => {
    if (s.t % YEAR === 0) {
      const v = CHOICES.map(c => worth(imagined, base, s, c[1]))
      pick = v.indexOf(Math.min(...v))
    }
    base(s, o); CHOICES[pick]![1](s, o)
  }
}
export interface YearLog { best: number[]; gap: number[]; from: State[] }
export function weigh(w: World, p: Player, until = ROUNDS): YearLog {
  const log: YearLog = { best: [], gap: [], from: [] }, s = copy(w.open), o = freshOrders()
  while (s.t < until) {
    if (s.t % YEAR === 0 && s.t <= ROUNDS - 8) {
      const v = CHOICES.map(c => worth(w, p, s, c[1])), order = v.map((_, i) => i).sort((a, b) => v[a]! - v[b]! || a - b)
      log.best.push(order[0]!); log.gap.push(v[order[1]!]! - v[order[0]!]!); log.from.push(copy(s))
    }
    p(s, o); step(s, w, o)
  }
  return log
}
/** Below this the best and the second-best are the same to anyone who lives there: half a minute of the day. */
export const DULL = 1

// ---- the tests -----------------------------------------------------------------------------------
export function noRecipe(x: Hands): Verdict & { gap: number; fixed: number; player: number } {
  const dream = makeWorld(9001), some = x.worlds.slice(0, x.think), k = careful(x.knobs)
  const a = all(x.worlds, x.fixed), b = all(x.worlds, k), c = all(x.worlds, oneRule), score = (r: Result[]) => mean(r.map(g => g.score)), wins = (r: Result[]) => `${pct(r.filter(won).length, r.length)}%`
  const t1 = all(some, thinker(k, dream)), t2 = all(some, thinker(x.fixed, dream)), fixed = score(a)
  // The best of the three who react, against the schedule in the same worlds.
  // It must be clear on average and in the middle game: a few collapses on one side are not a gap.
  const first = a.slice(0, x.think), middle = (r: Result[]) => mid(r.map(g => g.score))
  const pairs = [[a, b], ...(some.length ? [[first, t1], [first, t2]] : [])] as [Result[], Result[]][], gaps = pairs.map(([p, q]) => Math.min(score(p) - score(q), middle(p) - middle(q))), gap = Math.max(...gaps)
  return { n: 1, name: 'No recipe', verdict: say(gap >= 50), gap, fixed, player: score(b),
    number: `longest day of the last ten years, ${x.worlds.length} unseen worlds: schedule ${h(fixed)} h (middle game ${h(mid(a.map(r => r.score)))}, wins ${wins(a)}), careful player ${h(score(b))} h (middle game ${h(mid(b.map(r => r.score)))}, wins ${wins(b)})${some.length ? `; in the first ${some.length}, schedule ${h(score(a.slice(0, x.think)))} h, careful player who also thinks ten years ahead each spring ${h(score(t1))} h (${wins(t1)}), schedule corrected once a year ${h(score(t2))} h (${wins(t2)})` : ''}. The best gap that holds on average and in the middle game: ${h(gap)} h, asked 0.50. One rule of thumb: ${h(score(c))} h` }
}

/** The part of all works that would have to stand somewhere else to turn one end into the other. */
export function apart(a: State, b: State): number {
  let d = 0, n = 0
  // with open goals a works of the other way is another works; without them `alt` is nought
  for (let c = 0; c < S * B; c++) { d += Math.abs(a.alt[c]! - b.alt[c]!) + Math.abs(a.W[c]! - a.alt[c]! - b.W[c]! + b.alt[c]!); n += a.W[c]! + b.W[c]! }
  return d / n
}
function severalRoads(x: Hands): Verdict {
  const some = x.worlds.slice(0, 20), ends = [...roads(x.knobs).map(([n, k]) => [n, all(some, careful(k))] as const), ['the schedule', all(some, x.fixed)] as const]
  const good = ends.filter(([, r]) => r.filter(won).length * 2 >= some.length)
  const near = ends.filter(([, r]) => mid(r.map(g => g.score)) <= F.goalDay)
  const far = (a: Result[], b: Result[]) => mean(a.map((r, k) => apart(r.end, b[k]!.end)))
  let widest = 0, pair = '', most = good.length ? 1 : 0
  for (let i = 0; i < near.length; i++) for (let j = i + 1; j < near.length; j++) { const d = far(near[i]![1], near[j]![1]); if (d > widest) { widest = d; pair = `${near[i]![0]} and ${near[j]![0]}` } }
  for (let mask = 1; mask < 1 << good.length; mask++) {
    const set = good.filter((_, i) => mask & (1 << i))
    if (set.length > most && set.every((a, i) => set.every((b, j) => j <= i || far(a[1], b[1]) >= 1 / 3))) most = set.length
  }
  const m = pct(all(some, allMachines).filter(won).length, some.length), t = pct(all(some, allToday).filter(won).length, some.length)
  return { n: 2, name: 'Several roads', verdict: say(most >= 3 && m < 50 && t < 50), number: `${good.length} of ${ends.length} leanings win half their games; the largest set that differs in a third of its works has ${most}. ${near.length} reach four hours in the middle game, and the two furthest apart (${pair || 'none'}) differ in ${pct(widest, 1)}% of their works. All for machines wins ${m}%, all for today ${t}%. Wins: ${ends.map(([n, r]) => `${n} ${pct(r.filter(won).length, some.length)}%`).join(', ')}` }
}

const LIMITS = ['machine shops', 'builders', 'crews', 'power', 'freight', 'spare parts', 'grain']
/** The tightest limit of a seat, or of the world when `i` is -1. Missing works are put down to builders where sites wait. */
export function tightest(s: State, i: number): number {
  const v = [0, 0, 0, 0, 0, 0, 0]
  for (let j = i < 0 ? 0 : i; j < (i < 0 ? S : i + 1); j++) {
    let sites = 0
    for (let b = 0; b < B; b++) sites += s.site[j * B + b]!
    v[sites * 200 > s.adults[j]! ? 1 : 0]! += s.lost[j * K]!
    for (let c = 1; c < K; c++) v[c + 1]! += s.lost[j * K + c]!
  }
  return v.indexOf(Math.max(...v))
}
function spells(row: number[]): number[] {
  const out: number[] = []
  let from = 0
  for (let k = 1; k <= row.length; k++) if (k === row.length || row[k] !== row[from]) { if (k - from >= 8 && out[out.length - 1] !== row[from]) out.push(row[from]!); from = k }
  return out
}
function limitMoves(x: Hands): Verdict {
  const orders: string[] = [], moves: number[] = [], seat: number[] = []
  let games = 0
  for (const w of x.worlds) {
    const world: number[] = [], seats: number[][] = Array.from({ length: S }, () => [])
    const r = play(w, careful(x.knobs), undefined, ROUNDS, s => { world.push(tightest(s, -1)); for (let i = 0; i < S; i++) seats[i]!.push(tightest(s, i)) })
    if (!won(r)) continue
    games++
    const e = spells(world)
    moves.push(e.length - 1); orders.push(e.map(k => LIMITS[k]).join(', ')); for (const row of seats) seat.push(Math.max(0, spells(row).length - 1))
  }
  if (!games) return { n: 3, name: 'The limit moves', verdict: 'cannot be judged', number: 'no won game to look at' }
  const enough = moves.filter(m => m >= 3).length, kinds = new Set(orders)
  return { n: 3, name: 'The limit moves', verdict: say(enough * 2 >= games && kinds.size * 4 >= games), number: `in ${games} won games the world's limit moved ${mean(moves).toFixed(1)} times, three or more in ${pct(enough, games)}%; inside a seat ${mean(seat).toFixed(1)} times. ${kinds.size} different orders, for example: ${orders[0]}` }
}

function linksMatter(x: Hands, games: number): Verdict {
  const p = careful(x.knobs), keys = Object.keys(cut) as (keyof typeof cut)[], changed = keys.map(() => 0)
  let rounds = 0
  for (const w of x.worlds.slice(0, games)) {
    const log = weigh(w, p)
    log.from.forEach((s, y) => {
      rounds++
      keys.forEach((k, j) => {
        cut[k] = 1
        const v = CHOICES.map(c => worth(w, p, s, c[1])), least = Math.min(...v)
        cut[k] = 0
        // a real change: the old best is now worse than the new best by more than anyone would shrug at
        if (v[log.best[y]!]! - least >= DULL) changed[j]!++
      })
    })
  }
  return { n: 4, name: 'Every link matters', verdict: say(changed.every(c => c * 10 >= rounds)), number: `cutting it changes the year's best choice in: ${keys.map((k, j) => `${{ track: 'track and sea', wire: 'wire', air: 'air and water', people: 'people', promises: 'promises' }[k]} ${pct(changed[j]!, rounds)}%`).join(', ')} of ${rounds} years (asked 10%)` }
}

/** One heavy blow in year fifteen: what it costs the other seats, in hours. */
function blow(w: World, p: Player, seat: number, kind: number, rounds = 6): { felt: number; harm: number } {
  const hurt: World = { ...w, hard: [...w.hard, { seat, kind, from: 60, rounds }] }, a: number[] = [], b: number[] = []
  const note = (row: number[]) => (s: State) => { if (s.t >= 60 && s.t < 100) for (let i = 0; i < S; i++) row.push(s.work[i]! + s.hunger[i]!) }
  play(w, p, undefined, 100, note(a)); play(hurt, p, undefined, 100, note(b))
  let felt = 0, harm = 0
  for (let i = 0; i < S; i++) {
    if (i === seat) continue
    let more = 0
    for (let k = i; k < a.length; k += S) if (b[k]! - a[k]! >= 5) more++
    if (more >= 4) felt++
    for (let k = i; k < a.length; k += S) harm += b[k]! - a[k]!
  }
  return { felt, harm }
}
function feltFarAway(x: Hands): Verdict {
  const some = x.worlds.slice(0, 16), kinds: [string, number, number][] = [['chip line, Pacific Arc', 5, 3], ['drought, North America', 0, 0], ['line down, China', 3, 1]]
  const out = kinds.map(([name, seat, kind]) => {
    const thin = some.map(w => blow(w, careful({ ...x.knobs, reserve: 0 }), seat, kind)), full = some.map(w => blow(w, careful({ ...x.knobs, reserve: 4 }), seat, kind))
    cut.track = 1
    const shut = some.map(w => blow(w, careful({ ...x.knobs, reserve: 0 }), seat, kind))
    cut.track = 0
    return { name, felt: mean(thin.map(r => r.felt)), harm: mean(thin.map(r => r.harm)), saved: mean(full.map(r => r.harm)), shut: mean(shut.map(r => r.felt)) }
  })
  const chips = out[0]!
  return { n: 5, name: 'A blow is felt far away', verdict: say(chips.felt >= 3 && chips.harm > 0 && chips.saved * 2 <= chips.harm), number: out.map(o => `${o.name}: felt in ${o.felt.toFixed(1)} other seats (${o.shut.toFixed(1)} with the track cut), harm ${Math.round(o.harm)} without stores and ${Math.round(o.saved)} with four rounds of them`).join('; ') }
}

function everyGroupBetter(x: Hands): Verdict {
  let better = 0, games = 0, dips = 0, checks = 0
  const bad = new Map<string, number>()
  for (const w of x.worlds) {
    let low = true
    const r = play(w, careful(x.knobs), undefined, ROUNDS, s => { if (s.t % PERIOD === 0) for (let c = 0; c < S * CELLS; c++) { checks++; if (s.cell[c]! > s.open[c]!) dips++ } })
    games++
    for (let c = 0; c < S * CELLS; c++) if (r.end.cell[c]! >= r.end.open[c]!) { low = false; const k = SEATS[div(c, CELLS)]!; bad.set(k, (bad.get(k) ?? 0) + 1) }
    if (low) better++
  }
  return { n: 6, name: 'Every working group ends better', verdict: say(better * 10 >= games * 9), number: `all 60 groups end with a shorter day in ${pct(better, games)}% of games; longer than at the opening at ${pct(dips, checks)}% of the five-year checks. Worse at the end: ${[...bad].sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, n]) => `${k} ${n}`).join(', ') || 'nobody'}` }
}

function helping(x: Hands): Verdict {
  const k = x.knobs, a = all(x.worlds, careful({ ...k, level: Math.max(1, k.level), teachers: Math.max(2, k.teachers) })), none = all(x.worlds, selfish(k)), alone = all(x.worlds, careful({ ...k, teachers: 0, moves: 0, level: 0 }))
  const early = careful({ ...k, level: 4, teachers: 6, moves: 4 }), p = careful(k), wrong = all(x.worlds, (s, o) => { if (s.t < 40) early(s, o); else p(s, o) })
  const lost = a.filter((r, i) => won(r) && !won(wrong[i]!)).length, early10 = (r: Result) => mean([...r.mean.subarray(4, 24)])
  const core = (pl: Player) => mean(x.worlds.slice(0, 12).map(w => { let n = 0; play(w, pl, undefined, 24, s => { n += s.work[0]! + s.work[1]! }); return n / 48 }))
  const price = core(careful({ ...k, level: Math.max(1, k.level), teachers: Math.max(2, k.teachers) })) - core(careful({ ...k, teachers: 0, moves: 0, level: 0 }))
  const right = mean(alone.map(r => r.score)) - mean(a.map(r => r.score))
  return { n: 7, name: 'Helping is right and never free', verdict: say(right > 0 && price > 0 && lost > 0), number: `helping shortens the last longest day by ${h(right)} h against no teachers, no plant and no favour, and by ${h(mean(none.map(r => r.score)) - mean(a.map(r => r.score)))} h against seats that keep all at home (they win ${pct(none.filter(won).length, none.length)}%). In the first six years it costs the core ${h(price)} h a day. Everything given in the first ten years loses ${lost} of ${a.filter(won).length} games otherwise won. World day early ${h(mean(a.map(early10)))} h` }
}

function handsOffLoses(x: Hands): Verdict {
  const r = all(x.worlds, handsOff)
  return { n: 8, name: 'Hands off loses', verdict: say(pct(r.filter(won).length, r.length) < 50), number: `councils alone win ${pct(r.filter(won).length, r.length)}%, longest day ${h(mean(r.map(g => g.score)))} h, broken off by defeat in ${pct(r.filter(g => g.end.lostAt[0]).length, r.length)}%` }
}
function noDullYear(x: Hands, games: number): Verdict {
  const gaps = x.worlds.slice(0, games).flatMap(w => weigh(w, careful(x.knobs)).gap), dull = gaps.filter(g => g < DULL).length
  return { n: 9, name: 'No dull year', verdict: say(dull === 0), number: `in ${pct(dull, gaps.length)}% of ${gaps.length} years the best and second-best choice differ by less than a hundredth of an hour a day over ten years; middle gap ${h(gaps.sort((a, b) => a - b)[gaps.length >> 1]!)} h` }
}
function wayBack(x: Hands): Verdict {
  const p = careful(x.knobs), r = ([['councils alone', handsOff], ['all for today', allToday], ['all for machines', allMachines], ['one rule', oneRule]] as [string, Player][]).map(([n, bad]) => [n, pct(x.worlds.filter(w => won(play(w, p, play(w, bad, undefined, 40).end))).length, x.worlds.length)] as const)
  const share = r[0]![1]
  return { n: 10, name: 'A way back', verdict: say(share >= 15 && share <= 35), number: `after ten bad years a careful table still wins: ${r.map(([n, v]) => `${n} ${v}%`).join(', ')} (asked 15 to 35, judged on the first)` }
}
function noTiredWin(x: Hands): Verdict {
  let games = 0, tired = 0, thin = 0
  for (const w of x.worlds) for (const p of [careful(x.knobs), x.fixed]) {
    let done = false
    play(w, p, undefined, ROUNDS, s => {
      if (done || !s[ending.by][0]) return
      done = true; games++
      if (Math.max(...s.cell) > 800) tired++
      for (let i = 0; i < S; i++) if (s.councils[i]! < s.load[i]!) { thin++; break }
    })
  }
  return { n: 11, name: 'No win over tired people', verdict: games ? say(tired === 0 && thin === 0) : 'cannot be judged', number: `${games} wins: a group above eight hours in ${tired}, a seat whose councils lack the hours in ${thin}, at the moment of winning` }
}

export function eleven(x: Hands, deep: number): Verdict[] {
  return [noRecipe(x), severalRoads(x), limitMoves(x), linksMatter(x, deep), feltFarAway(x), everyGroupBetter(x), helping(x), handsOffLoses(x), noDullYear(x, deep), wayBack(x), noTiredWin(x)]
}

/** The two endings: all goals held together for ten years, or each goal on its own clock. */
export function endings(x: Hands, deep: number): string[] {
  const p = careful(x.knobs), r = all(x.worlds, p), out: string[] = []
  const t = r.filter(g => g.end.wonTogether[0]), a = r.filter(won), when = (g: Result[], f: 'wonTogether' | 'wonApart') => (g.length ? (mean(g.map(q => q.end[f][0]!)) / 4).toFixed(1) : '-')
  out.push(`held together: ${pct(t.length, r.length)}% won, on average in year ${when(t, 'wonTogether')}`, `own clocks: ${pct(a.length, r.length)}% won, on average in year ${when(a, 'wonApart')}`)
  const broken = a.filter(g => g.end.goal.some(n => n === 0)).length
  out.push(`own clocks: in ${pct(broken, a.length)}% of those wins some goal no longer holds in year forty`)
  for (const [name, f] of [['held together', 'wonTogether'], ['own clocks', 'wonApart']] as const) {
    let games = 0, dull = 0, years = 0, last = 0, lastDull = 0
    for (let k = 0; k < r.length && games < deep; k++) {
      const end = r[k]!.end[f][0]!
      if (!end) continue
      games++
      const g = weigh(x.worlds[k]!, p, end).gap
      dull += g.filter(v => v < DULL).length; years += g.length
      const tail = g.slice(-10); last += tail.length; lastDull += tail.filter(v => v < DULL).length
    }
    out.push(games ? `${name}: of ${(years * 4 / games).toFixed(0)} rounds to the win, ${(dull * 4 / games).toFixed(1)} have no decision of weight; in the last ten years ${(lastDull * 4 / games).toFixed(1)} of ${(last * 4 / games).toFixed(0)} (${games} games)` : `${name}: no won game to look at`)
  }
  const block = GOALS.map((_, k) => mean(r.map(g => g.end.best[k]!)))
  out.push(`longest unbroken run of each goal, rounds: ${GOALS.map((g, k) => `${g} ${Math.round(block[k]!)}`).join(', ')}`)
  return out
}
