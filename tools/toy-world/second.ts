// The second round: node tools/toy-world/second.ts search|judge|tests|rules|aims <variant> [games]
// Variants: base A B C D E ABC, or any letters together. Pass marks are in marks.md and were written first.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { apart, DULL, eleven, ending, thinker, weigh, worth } from './eleven.ts'
import type { Hands } from './eleven.ts'
import { F, pace, ROUNDS, S, variant, YEAR } from './figures.ts'
import { allRules, careful, handsOff, KNOBS, roads, rule, RULES, schedule } from './players.ts'
import type { Knobs, Rule } from './players.ts'
import { carefuls, fit, judgingWorlds, schedules, search, toKnobs, tuningWorlds } from './search.ts'
import type { Found } from './search.ts'
import { aim, CELLS, copy, div, freshOrders, GOALS, makeWorld, play, says, step } from './world.ts'
import type { Orders, Player, Result, World } from './world.ts'

const FILE = new URL('./found2.json', import.meta.url), FIRST = new URL('./found.json', import.meta.url)
interface Kept { pace: number; hard: number; fixed: Found; player: Found; still?: Found; rule: Rule }
const read = () => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}) as Record<string, Kept>
const [what = 'judge', which = 'base', size = '20000'] = process.argv.slice(2)
const has = (c: string) => +(which !== 'base' && which.includes(c))
variant.ways = has('A'); variant.differ = has('B'); variant.plant = has('C'); variant.spares = has('D'); variant.question = has('E')

const mean = (a: number[]) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0)
const mid = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return b.length ? (b[(b.length - 1) >> 1]! + b[b.length >> 1]!) / 2 : 0 }
const h = (x: number) => (x / 100).toFixed(2)
const pct = (n: number, of: number) => `${of ? Math.round((n * 100) / of) : 0}%`
const all = (w: World[], p: Player) => w.map(x => play(x, p))
const scores = (r: Result[]) => r.map(g => g.score)
/** The smaller of the average gap and the middle gap, and how uncertain the average one is. */
function gap(worse: number[], better: number[]): { both: number; text: string } {
  const d = worse.map((x, k) => x - better[k]!), m = mean(d), se = Math.sqrt(mean(d.map(x => (x - m) ** 2)) / Math.max(1, d.length - 1)), both = Math.min(m, mid(worse) - mid(better))
  return { both, text: `${h(both)} h (average ${h(m)} +- ${h(se)}, middle ${h(mid(worse) - mid(better))})` }
}
/** Hours a day above four, averaged over forty years and all people, for each of the six groups. */
const NAMES = ['town women', 'town men', 'country women', 'country men', 'kept-out women', 'kept-out men']
function waited(worlds: World[], p: Player): { all: number; groups: number[]; games: number[] } {
  const groups = new Array<number>(CELLS).fill(0), games: number[] = []
  for (const w of worlds) {
    const sum = new Array<number>(CELLS).fill(0), people = new Array<number>(CELLS).fill(0)
    play(w, p, undefined, ROUNDS, s => { for (let i = 0; i < S; i++) for (let c = 0; c < CELLS; c++) { const n = s.adults[i]! * F.groupShare[i * 3 + (c >> 1)]!; people[c]! += n; sum[c]! += n * Math.max(0, s.cell[i * CELLS + c]! + div(s.hunger[i]!, 2) - F.goalDay) } })
    for (let c = 0; c < CELLS; c++) groups[c]! += sum[c]! / people[c]! / worlds.length
    games.push(sum.reduce((a, b) => a + b, 0) / people.reduce((a, b) => a + b, 0))
  }
  return { all: mean(games), groups, games }
}

const pickRule = (tune: World[]): Rule => allRules().map(r => ({ r, v: mean(all(tune, rule(r)).map(g => g.mark)) })).sort((a, b) => a.v - b.v)[0]!.r

if (what === 'rules') {
  const old = read()[which]!
  pace.hand = old.pace
  const best = pickRule(tuningWorlds()), r = all(judgingWorlds(40), rule(best)), b = all(judgingWorlds(40), careful(toKnobs(old.player.row)))
  writeFileSync(FILE, JSON.stringify({ ...read(), [which]: { ...old, rule: best } }))
  console.log(`${which}: ${RULES[best.kind]} ${JSON.stringify(best)}: average ${h(mean(scores(r)))}, middle ${h(mid(scores(r)))}; the player's gap over it ${gap(scores(r), scores(b)).text}`)
  const plain = all(judgingWorlds(40), careful(KNOBS))
  console.log(`  the careful player before any tuning: average ${h(mean(scores(plain)))}, middle ${h(mid(scores(plain)))}; the tuned one's gap over it ${gap(scores(plain), scores(b)).text}`)
} else if (what === 'aims') {
  // Is the player's lead in waiting and in the third ending real, or was the plan only never asked for them? Both sides search for each.
  const k = read()[which]!, tune = tuningWorlds(), judged = judgingWorlds(40)
  pace.hand = k.pace
  for (const by of ['year', 'wait'] as const) {
    aim.by = by
    const player = search(carefuls, tune, 1500, 5, [fit(k.player.row)]), knobs = toKnobs(player.row), fixed = search(schedules(tune, knobs), tune, Number(size), 11, [fit(k.fixed.row)]), r = pickRule(tune)
    for (const [n, p] of [['plan', schedule(fit(fixed.row))], ['player', careful(knobs)], [`rule ${RULES[r.kind]}`, rule(r)]] as [string, Player][]) {
      const g = all(judged, p), w = waited(judged, p), when = g.filter(q => q.end.wonYear[0]).map(q => q.end.wonYear[0]! / 4)
      console.log(`${which}, searched for ${by}, ${n}: third ending ${when.length} of 40 (middle year ${mid(when).toFixed(1)}), waited ${h(w.all)}, last day ${h(mean(scores(g)))} / ${h(mid(scores(g)))}, lost ${g.filter(q => q.end.lostAt[0]).length}`)
    }
  }
} else if (what === 'search') {
  const games = Number(size), first = JSON.parse(readFileSync(FIRST, 'utf8')).base as { fixed: Found; player: Found }, tune = tuningWorlds(), paced = Array.from({ length: 24 }, (_, k) => 2001 + k)
  // How hard the base world is for a player tuned to it. The base variant is paced to itself, at 1000.
  const flags = { ...variant }, kept = read()
  const at = (p: Player) => mean(scores(all(paced.map(makeWorld), p)))
  let player = search(carefuls, tune, 1500, 5, [fit(first.player.row)])
  if (which !== 'base') {
    const aim = kept.base!.hard
    for (let turn = 0; turn < 2; turn++) { // set the pace, tune the player at that pace, set it again
      let lo = 700, hi = 1300
      while (hi - lo > 2) { pace.hand = (lo + hi) >> 1; if (at(careful(toKnobs(player.row))) > aim) hi = pace.hand; else lo = pace.hand }
      pace.hand = lo
      player = search(carefuls, tune, 1500, 5 + turn, [fit(player.row)])
    }
  }
  const hard = at(careful(toKnobs(player.row)))
  if (which !== 'base' && Math.abs(hard - kept.base!.hard) > 15) throw new Error(`${which} is not as hard as base: ${h(hard)} against ${h(kept.base!.hard)} at hand ${pace.hand}`)
  console.log(`${which} ${JSON.stringify(flags)}: hours by hand ${pace.hand}, player on pace worlds ${h(hard)} h (base ${h(kept.base?.hard ?? hard)}), knobs ${JSON.stringify(toKnobs(player.row))}`)
  const best = pickRule(tune)
  const fixed = search(schedules(tune, toKnobs(player.row)), tune, games, 11, [fit(first.fixed.row)], s => console.log('  schedule', s))
  const mine: Kept = { pace: pace.hand, hard, fixed, player, rule: best }
  if (variant.plant) mine.still = search({ ...carefuls, tops: carefuls.tops.map((t, k) => (k === 9 ? 1 : t)), starts: () => [Int32Array.from(player.row, (x, k) => (k === 9 ? 0 : x))] }, tune, 1500, 9)
  writeFileSync(FILE, JSON.stringify({ ...read(), [which]: mine })) // read again now: another search may have written meanwhile
  console.log(`${which}: schedule ${fixed.score} (${fixed.games} games, ${fixed.rows} plans, ${fixed.starts} starts), player ${player.score}, rule ${RULES[best.kind]} ${JSON.stringify(best)}`)
} else {
  const k = read()[which]!, knobs = toKnobs(k.player.row), worlds = judgingWorlds(40), p = careful(knobs), fixed = schedule(fit(k.fixed.row)), simple = rule(k.rule)
  pace.hand = k.pace
  const x: Hands = { fixed, knobs, worlds, think: 24 }
  if (what === 'tests') {
    for (const v of eleven(x, 6)) console.log(`${v.n} ${v.name}: ${v.verdict.toUpperCase()}. ${v.number}`)
    ending.by = 'wonYear'
    console.log('--- the same with the third ending counted as the win')
    for (const v of eleven({ ...x, think: 0 }, 1)) if ([2, 3, 8, 10, 11].includes(v.n)) console.log(`${v.n} ${v.name}: ${v.verdict.toUpperCase()}. ${v.number}`)
  } else {
    const a = all(worlds, fixed), b = all(worlds, p), c = all(worlds, simple), t = all(worlds, thinker(p, makeWorld(9001)))
    const line = (n: string, r: Result[], w = '') => console.log(`${n}: average ${h(mean(scores(r)))}, middle ${h(mid(scores(r)))}, wins own clocks ${pct(r.filter(g => g.end.wonApart[0]).length, 40)}, together ${pct(r.filter(g => g.end.wonTogether[0]).length, 40)}, one year ${pct(r.filter(g => g.end.wonYear[0]).length, 40)}, lost ${pct(r.filter(g => g.end.lostAt[0]).length, 40)}${w}`)
    const wa = waited(worlds, fixed), wb = waited(worlds, p), wc = waited(worlds, simple), ws = (w: typeof wa) => `; waited ${h(w.all)} h a day (${NAMES.map((n, i) => `${n} ${h(w.groups[i]!)}`).join(', ')})`
    console.log(`== ${which}, hours by hand ${k.pace}, player on pace worlds ${h(k.hard)}`)
    line('fixed plan', a, ws(wa)); line('careful player', b, ws(wb)); line('player who thinks ahead', t); line(`simple rule (${RULES[k.rule.kind]}, ${k.rule.build}/${k.rule.learn}/${k.rule.govern})`, c, ws(wc)); line('hands off', all(worlds, handsOff))
    const strong = gap(scores(a), scores(t)).both > gap(scores(a), scores(b)).both ? t : b
    const g1 = [gap(scores(a), scores(b)), gap(scores(a), scores(t))], g2 = [gap(scores(c), scores(b)), gap(scores(c), scores(t))]
    console.log(`TEST 1 ${Math.max(...g1.map(g => g.both)) >= 50 ? 'PASS' : 'FAIL'}: over the plan, careful ${g1[0]!.text}, thinking ${g1[1]!.text}`)
    console.log(`TEST 1b ${Math.max(...g2.map(g => g.both)) >= 50 ? 'PASS' : 'FAIL'}: over the rule, careful ${g2[0]!.text}, thinking ${g2[1]!.text}`)
    console.log(`plan half an hour or more behind in ${a.filter((r, i) => r.score - strong[i]!.score >= 50).length} of 40, ahead in ${a.filter((r, i) => strong[i]!.score - r.score >= 50).length}; waited, plan over player ${h(mean(wa.games.map((v, i) => v - wb.games[i]!)))} h a day`)
    // the third ending
    const year = b.filter(g => g.end.wonYear[0]), when = year.map(g => g.end.wonYear[0]! / 4)
    let yearsDull = 0, years = 0, lapses = 0, deep = 0
    const last = new Map<string, number>()
    for (let i = 0; i < 40; i++) {
      const end = b[i]!.end.wonYear[0]!
      if (!end) continue
      const run = new Array<number>(7).fill(0), from = new Array<number>(7).fill(0)
      play(worlds[i]!, p, undefined, end, s => { for (let q = 0; q < 7; q++) { const n = s.goal[q]! > run[q]! ? 1 : 0; if (n && !from[q]) from[q] = s.t; else if (!n) { if (from[q] && s.t > end - 40) lapses++; from[q] = 0 } run[q] = s.goal[q]! } })
      const q = from.indexOf(Math.max(...from)); last.set(GOALS[q]!, (last.get(GOALS[q]!) ?? 0) + 1)
      if (deep++ < 8) { const g = weigh(worlds[i]!, p, end).gap.slice(-10); years += g.length; yearsDull += g.filter(v => v < DULL).length }
    }
    console.log(`THIRD ENDING: won ${year.length} of 40, year ${when.length ? `${mid(when).toFixed(1)} (from ${Math.min(...when)} to ${Math.max(...when)})` : '-'}; in the last ten years ${yearsDull} of ${years} years without a decision of weight, ${(lapses / Math.max(1, year.length)).toFixed(1)} goals reopened a game; last goal to come: ${[...last].map(([n, c]) => `${n} ${c}`).join(', ')}; plan wins it ${a.filter(g => g.end.wonYear[0]).length}, rule ${c.filter(g => g.end.wonYear[0]).length}`)
    const other = (n: string, q: Partial<Knobs>) => { const r = all(worlds, careful({ ...knobs, ...q })), w = waited(worlds, careful({ ...knobs, ...q })); console.log(`  ${n}: average ${h(mean(scores(r)))}, middle ${h(mid(scores(r)))}, over the player ${gap(scores(r), scores(b)).text}, waited ${h(w.all)} (${((w.all / wb.all - 1) * 100).toFixed(1)}% more)`) }
    if (variant.ways) {
      const some = worlds.slice(0, 20), ends = roads(knobs).slice(0, 7).map(([n, q]) => [n, all(some, careful(q))] as const), far = (q: Result[], r: Result[]) => mean(q.map((g, i) => apart(g.end, r[i]!.end)))
      for (const [n, r] of ends) console.log(`  road ${n}: middle ${h(mid(scores(r)))}, average ${h(mean(scores(r)))}`)
      const good = ends.filter(([, r]) => mid(scores(r)) <= F.goalDay)
      let most = good.length ? 1 : 0, near = ''
      const pairs: string[] = []
      for (let i = 0; i < good.length; i++) for (let j = i + 1; j < good.length; j++) { const d = far(good[i]![1], good[j]![1]); pairs.push(`${good[i]![0]} / ${good[j]![0]} ${Math.round(d * 100)}%`) }
      for (let m = 1; m < 1 << good.length; m++) { const set = good.filter((_, i) => m & (1 << i)); if (set.length > most && set.every((q, i) => set.every((r, j) => j <= i || far(q[1], r[1]) >= 1 / 3))) { most = set.length; near = set.map(q => q[0]).join(', ') } }
      console.log(`MARK A ${most >= 3 ? 'PASS' : 'FAIL'}: ${good.length} roads reach four hours, ${most} of them a third apart (${near}). ${pairs.join('; ')}`)
    }
    if (variant.plant) {
      other('no moving, same player', { moves: 0 })
      const still = toKnobs(k.still!.row); other('no moving, player tuned to that', { ...still, moves: 0 })
      let moved = 0, kits = 0
      for (const w of worlds.slice(0, 20)) { const s = play(w, p, undefined, 40).end; moved += s.moved[0]! / 20; kits += s.kitsMade[0]! / 20 }
      console.log(`  first ten years: ${moved.toFixed(0)} works moved, ${kits.toFixed(0)} new kits`)
      const n = { none: 0, noneBig: 0, years: 0, src: 0, dst: 0, srcBig: 0, dstBig: 0, late: 0, lateSrc: 0 }
      for (const w of worlds.slice(0, 12)) {
        const s = copy(w.open), o = freshOrders()
        while (s.t < 80) {
          p(s, o)
          if (s.t % YEAR === 0 && o.moves.length >= 8) {
            const list = Array.from({ length: Math.min(8, o.moves.length / 4) }, (_, j) => o.moves.slice(j * 4, j * 4 + 4))
            const value = (m: number[]) => worth(w, p, s, (_s, q: Orders) => { q.moves.length = 0; q.moves.push(...m) })
            const v = list.map(value), best = v.indexOf(Math.min(...v)), second = Math.min(...v.filter((_, j) => j !== best)), m = list[best]!
            says.key = m[0]! * 1000 + m[1]! * 10 + m[2]!
            says.from = 1; const src = value(m); says.from = 0
            const none = value([m[0]!, m[1]!, m[2]!, Math.max(1, m[3]! - 1)]) // nobody answers otherwise, one works fewer goes: how much is only noise
            if (none > second) n.none++; if (none - second >= DULL) n.noneBig++
            says.to = 1; const dst = value(m); says.to = 0; says.key = -1
            n.years++; if (src > second) n.src++; if (dst > second) n.dst++; if (src - second >= DULL) n.srcBig++; if (dst - second >= DULL) n.dstBig++
            if (s.t >= 40) { n.late++; if (src > second) n.lateSrc++ }
          }
          step(s, w, o)
        }
      }
      console.log(`  answers: ${n.years} years; best move changes when the source answers otherwise in ${pct(n.src, n.years)} (by more than ${h(DULL)} h in ${pct(n.srcBig, n.years)}), the receiver ${pct(n.dst, n.years)} (${pct(n.dstBig, n.years)}); control, one works fewer and the same answers: ${pct(n.none, n.years)} (${pct(n.noneBig, n.years)}); after year ten, source ${pct(n.lateSrc, n.late)} of ${n.late}`)
    }
    if (variant.spares) {
      for (const stores of [0, 1, 2, 3, 4]) other(`stores ${stores === 4 ? 'by judgement' : `all at ${stores}`}`, { stores })
      const s = b.map(g => g.end); console.log(`  jobs met ${mean(s.map(e => e.inTime[0]!)).toFixed(0)}, late ${mean(s.map(e => e.late[0]!)).toFixed(0)}; plan ${mean(a.map(e => e.end.inTime[0]!)).toFixed(0)} and ${mean(a.map(e => e.end.late[0]!)).toFixed(0)}`)
    }
    if (variant.question) for (const answer of [0, 1]) other(answer ? 'answers by looking' : 'answers by the standing order', { answer })
  }
}
