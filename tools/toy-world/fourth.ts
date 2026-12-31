// The fourth round: works that need two hands. node tools/toy-world/fourth.ts try|tune|swap|judge|cross|kinds|answers <rules> [tuning] [table] [games]
// Rules: J joint works, W weighty jobs, M two matters a round, in any mixture (JW, JWM); O for the rules of brief 23. Tuning: 7 or 8.
// Pass marks are in marks4.md and were written first. What is found is kept in found4.json.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { DULL, worth } from './eleven.ts'
import { F, pace, S, variant, YEAR } from './figures.ts'
import { habitKeys, HABITS, HABIT_TOPS, KINDS, N, raise, seats } from './seats.ts'
import type { Matter, Table } from './seats.ts'
import { search, tuningWorlds } from './search.ts'
import type { Found } from './search.ts'
import { game, h, less, line, mean, NAMES, range, TABLES, toHabits } from './tables.ts'
import type { Game } from './tables.ts'
import { aim, copy, freshOrders, hands, play, says, step } from './world.ts'
import type { Player } from './world.ts'

const [what = 'judge', rules = 'J', seed = '7', which = 'all', size = '9000'] = process.argv.slice(2), base = rules.replace('M', '')
variant.ways = variant.differ = variant.plant = 1
variant.joint = +rules.includes('J'); variant.weighty = +rules.includes('W')
pace.hand = 983
if (rules.includes('M')) { N.matters = 2; N.answers = 4 }
aim.by = 'wait'
const load = (f: string) => { const u = new URL(f, import.meta.url); return (existsSync(u) ? JSON.parse(readFileSync(u, 'utf8')) : {}) as Record<string, Found> }
const third = load('./found3.json'), read = () => load('./found4.json')
const keep = (name: string, f: Found) => writeFileSync(new URL('./found4.json', import.meta.url), JSON.stringify({ ...read(), [name]: f }))
const all = Object.keys(TABLES), names = which === 'all' ? all : which.split(',')
/** Two matters change only who talks. The silent and the veterans are those of the same rules with one. */
const own = (n: string, r = rules) => `${r.includes('M') && !TABLES[n]!.talk ? base : r} ${seed} ${n}`
const row = (n: string) => { const f = rules === 'O' ? third[`long ${n}`] : read()[own(n)]; if (!f) throw new Error(`tune ${own(n)} first`); return f.row }
const player = (n: string, more: Table = {}): Player => seats(toHabits(row(n)), { ...TABLES[n], ...more })
const worlds = () => range(5001, 80), conventions = variant.joint ? [0, 1, 2, 3, 4] : [0], at = habitKeys.indexOf('meet')
/** The five longer finds of brief 23, each with every convention. */
const pool = () => all.flatMap(n => conventions.map(m => Int32Array.from(habitKeys, (k, i) => (i === at ? m : third[`long ${n}`]!.row[i] ?? HABITS[k]))))
const reset = () => Object.assign(hands, { on: true, jobs: [0, 0], failed: [0, 0], short: [0, 0] })
const plant = (g: Game[]) => { const [m, r, s] = [0, 1, 2].map(k => mean(g.map(x => x.plant[k]!)).toFixed(0)); return `works moved ${m}, lost in the rain ${r}, waited for in vain ${s}; joint jobs by convention ${hands.jobs[0]} (failed ${hands.failed[0]}, short ${hands.short[0]}), agreed ${hands.jobs[1]} (failed ${hands.failed[1]}, short ${hands.short[1]})` }

if (what === 'try') { // on worlds that judge nothing
  const w = range(2001, 24)
  for (const meet of conventions) for (const n of names) { reset(); const a = performance.now(), g = w.map(x => game(x, seats({ ...toHabits(third[`long ${n}`]!.row), meet }, TABLES[n]!))); console.log(`meet ${meet} ${line(n, g)}; ${plant(g)}; ${((performance.now() - a) / 24).toFixed(0)} ms a game`) }
} else if (what === 'tune') {
  for (const n of names) {
    const f = search({ tops: habitKeys.map(k => (k === 'meet' ? conventions.length : HABIT_TOPS[k])), make: r => seats(toHabits(r), TABLES[n]!), block: 1, starts: () => [] }, tuningWorlds(24), Number(size), Number(seed), pool())
    keep(own(n), f); console.log(`${own(n)}: ${f.score} after ${f.games} games and ${f.rows} rows ${JSON.stringify(toHabits(f.row))}`)
  }
} else if (what === 'swap') { // every table tries what the others found, on the tuning worlds, and keeps the best
  const w = tuningWorlds(24), got = read(), rows = [...new Set([...all.map(n => own(n)), ...all.map(n => own(n, base))])].map(k => [k, got[k]!] as const)
  for (const n of rules.includes('M') ? all.filter(q => TABLES[q]!.talk) : all) {
    const tried = rows.map(([k, f]) => ({ k, f, score: mean(w.map(x => play(x, seats(toHabits(f.row), TABLES[n]!)).mark)) })).sort((a, b) => a.score - b.score)
    keep(own(n), { ...got[own(n)]!, row: tried[0]!.f.row, score: tried[0]!.score }); console.log(`${own(n)}: ${got[own(n)]!.score} -> ${tried[0]!.score.toFixed(1)} from ${tried[0]!.k}`)
  }
} else if (what === 'judge') {
  const w = worlds(), got: Record<string, Game[]> = {}, show = (a: string, b: string) => { if (got[a] && got[b]) console.log(`${b} against ${a}: ${less(got[a]!, got[b]!)}`) }
  const add = (n: string, p: Player) => { reset(); got[n] = w.map(x => game(x, p)); console.log(`${line(n, got[n]!)}; ${plant(got[n]!)}`) }
  for (const n of names) add(n, player(n))
  if (rules.includes('M')) {
    for (const n of ['veteran', 'asks']) add(`${n} twelve`, player(n, { orders: 12 }))
    const f = read()[own('talking', base)]!; N.matters = 1; N.answers = 2; add('one matter', seats(toHabits(f.row), TABLES.talking!)); N.matters = 2; N.answers = 4
  }
  for (const [a, b] of [['silent', 'talking'], ['veteran', 'talking'], ['asks', 'talking'], ['veteran twelve', 'talking'], ['asks twelve', 'talking'], ['one matter', 'talking'], ['silent', 'two'], ['silent', 'veteran'], ['silent', 'asks']] as const) show(a, b)
  if (got.silent && got.talking) console.log(`by group, talking against silent: ${NAMES.map((n, c) => { const a = mean(got.silent!.map(g => g.groups[c]!)), b = mean(got.talking!.map(g => g.groups[c]!)); return `${n} ${h(a - b)} (${(100 - (b / a) * 100).toFixed(1)}%)` }).join(', ')}`)
  if (rules !== 'O') { // the same worlds under the rules of brief 23
    variant.joint = variant.weighty = 0; N.matters = 1; N.answers = 2
    for (const n of names) console.log(`${n} against ${n} by brief 23's rules: ${less(w.map(x => game(x, seats(toHabits(third[`long ${n}`]!.row), TABLES[n]!))), got[n]!)}`)
  }
} else if (what === 'cross') {
  const w = worlds()
  for (const t of all) console.log(`${t}: ${all.map(q => `${q} habits ${h(mean(w.map(x => game(x, seats(toHabits(row(q)), TABLES[t]!)).wait)))}`).join(', ')}`)
} else if (what === 'kinds') {
  const w = worlds(), silent = w.map(x => game(x, player('silent'))), whole = w.map(x => game(x, player('talking'))), show = (n: string, p: Player) => { const g = w.map(x => game(x, p)); console.log(`${n}: ${h(mean(g.map(x => x.wait)))}, against silent ${less(silent, g)}; talking whole against it ${less(g, whole)}`) }
  KINDS.forEach((k, q) => show(`no talk of ${k}`, player('talking', { off: [q] })))
  for (const [a, b] of [[0, 20], [20, 40], [40, 80], [80, 160]] as const) show(`talk only in years ${a / 4} to ${b / 4}`, player('talking', { years: [a, b] }))
  show('silent, reports true and new', player('silent', { exact: true }))
  if (variant.joint) conventions.forEach(meet => show(`silent, convention ${meet}`, seats({ ...toHabits(row('silent')), meet }, {})))
} else if (what === 'answers') {
  // As in the third round. The control: the same answers, and a twentieth of the erecting is missing.
  const p = player('talking'), n = { years: 0, answer: 0, big: 0, trifle: 0, trifleBig: 0, fewer: 0, no: 0 }
  for (const w of worlds().slice(0, 40)) {
    const main = player('talking'), s = copy(w.open), o = freshOrders()
    while (s.t < 80) {
      if (s.t % YEAR === 0) {
        const i = (s.t / YEAR + w.seed) % S, offers = raise(s, toHabits(row('talking')), i).slice(0, 6)
        if (offers.length > 1) {
          const value = (m: Matter, ready = 1) => worth(w, p, s, (_s, q) => {
            for (const list of [q.moves, q.ready]) { const rest: number[] = []; for (let k = 0; k < list.length; k += 4) if (list[k] !== i && list[k + 1] !== i) rest.push(...list.slice(k, k + 4)); list.length = 0; list.push(...rest) }
            q.moves.unshift(m.from, m.to, m.b, m.n); q.hours[m.from * 4] = Math.max(q.hours[m.from * 4]!, 100)
            if (variant.joint && ready && (variant.weighty || m.n > F.smallMove)) { q.ready.unshift(m.to, m.from, m.n, 1); q.hours[m.to * 4] = Math.max(q.hours[m.to * 4]!, 100) }
          })
          const v = offers.map(m => value(m)), first = v.indexOf(Math.min(...v)), second = Math.min(...v.filter((_, k) => k !== first)), m = offers[first]!
          says.key = m.from * 1000 + m.to * 10 + m.b
          says[m.from === i ? 'to' : 'from'] = 1; const other = value(m); says.from = says.to = 0
          says.less = 1; const trifle = value(m); says.less = 0; says.key = -1
          n.years++
          if (other > second) n.answer++; if (other - second >= DULL) n.big++
          if (trifle > second) n.trifle++; if (trifle - second >= DULL) n.trifleBig++
          if (value({ ...m, n: Math.max(1, m.n - 1) }) > second) n.fewer++
          if (variant.joint && value(m, 0) > second) n.no++
        }
      }
      main(s, o); step(s, w, o)
    }
  }
  const pct = (a: number) => `${((a * 100) / Math.max(1, n.years)).toFixed(0)}%`
  console.log(`${n.years} years: the best offer changes with the other seat's answer in ${pct(n.answer)} (by more than ${h(DULL)} h in ${pct(n.big)}); control ${pct(n.trifle)} (${pct(n.trifleBig)}); one works fewer ${pct(n.fewer)}${variant.joint ? `; the other is not ready ${pct(n.no)}` : ''}`)
}
