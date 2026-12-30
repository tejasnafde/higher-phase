// The third round: ten seats. node tools/toy-world/third.ts try|tune|judge|cross|curve|kinds|answers|plan <table or all> [games] [match] [long]
// Pass marks are in marks3.md and were written first. What is found is kept in found3.json.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { DULL, worth } from './eleven.ts'
import { F, pace, ROUNDS, S, variant, YEAR } from './figures.ts'
import { careful, schedule } from './players.ts'
import { habitKeys, HABITS, HABIT_TOPS, KINDS, minutes, N, raise, seats } from './seats.ts'
import type { Habits, Table } from './seats.ts'
import { carefuls, fit, schedules, search, toKnobs, tuningWorlds } from './search.ts'
import type { Found, Kind } from './search.ts'
import { aim, CELLS, copy, div, freshOrders, makeWorld, play, says, step } from './world.ts'
import type { Player, World } from './world.ts'
import { yearly, years } from './yearly.ts'

// `match` anywhere after the command plays the second attempt, and keeps what it finds under its own names
variant.ways = variant.differ = variant.plant = 1
const mark = process.argv.includes('match') ? 'match ' : ''
if (mark) variant.match = 1
const old = JSON.parse(readFileSync(new URL('./found2.json', import.meta.url), 'utf8')).ABC as { pace: number; player: Found; fixed: Found }
pace.hand = old.pace
const fixed = old.fixed
const FILE = new URL('./found3.json', import.meta.url)
const read = () => (existsSync(FILE) ? JSON.parse(readFileSync(FILE, 'utf8')) : {}) as Record<string, Found>
const keep = (name: string, f: Found) => writeFileSync(FILE, JSON.stringify({ ...read(), [name]: f }))
const [what = 'judge', which = 'all', size = '3000'] = process.argv.slice(2).filter(a => a !== 'match' && !['long', 'coarse', 'road'].includes(a))
/** Long: 9,000 more games on 24 tuning worlds, from everything that any table found, judged on worlds nobody has seen. */
const long = process.argv.includes('long') ? 'long ' : ''

const TABLES: Record<string, Table> = { silent: {}, talking: { talk: 'all' }, veteran: { veteran: true }, asks: { veteran: true, asks: true }, two: { talk: 'two' } }
const toHabits = (row: ArrayLike<number>): Habits => Object.fromEntries(habitKeys.map((k, i) => [k, row[i] ?? HABITS[k]])) as unknown as Habits
const START = Int32Array.from([...old.player.row, ...habitKeys.slice(old.player.row.length).map(k => HABITS[k])])
const kind = (t: Table): Kind => ({ tops: habitKeys.map(k => HABIT_TOPS[k]), make: row => seats(toHabits(row), t), block: 1, starts: () => [START] })

const range = (from: number, n: number) => Array.from({ length: n }, (_, k) => makeWorld(from + k))
const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)
const mid = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return (b[(b.length - 1) >> 1]! + b[b.length >> 1]!) / 2 }
const h = (x: number) => (x / 100).toFixed(3)
interface Game { wait: number; groups: number[]; decades: number[]; score: number; won: number; lost: number }
/** Hours a day above four, over forty years: for all, for each group and in each decade. With the last day and the third ending. */
function game(w: World, p: Player): Game {
  const sum = new Array<number>(CELLS * 4).fill(0), people = new Array<number>(CELLS * 4).fill(0), add = (a: number[]) => a.reduce((x, y) => x + y, 0)
  const r = play(w, p, undefined, ROUNDS, s => {
    const d = Math.min(3, div(s.t - 1, 40)) * CELLS
    for (let i = 0; i < S; i++) for (let c = 0; c < CELLS; c++) { const n = s.adults[i]! * F.groupShare[i * 3 + (c >> 1)]!; people[d + c]! += n; sum[d + c]! += n * Math.max(0, s.cell[i * CELLS + c]! + div(s.hunger[i]!, 2) - F.goalDay) }
  })
  const part = (f: (k: number) => boolean) => add(sum.filter((_, k) => f(k))) / add(people.filter((_, k) => f(k)))
  return { wait: part(() => true), groups: Array.from({ length: CELLS }, (_, c) => part(k => k % CELLS === c)), decades: [0, 1, 2, 3].map(d => part(k => div(k, CELLS) === d)), score: r.score, won: r.end.wonYear[0]!, lost: r.end.lostAt[0]! }
}
/** How much less `b` waits than `a`, on the same worlds, with two standard errors. */
function less(a: Game[], b: Game[]): string {
  const d = a.map((g, i) => g.wait - b[i]!.wait), m = mean(d), two = 2 * Math.sqrt(mean(d.map(x => (x - m) ** 2)) / (d.length - 1))
  return `${((m / mean(a.map(g => g.wait))) * 100).toFixed(1)}% less (${h(m)} +- ${h(two)} h, better in ${d.filter(x => x > 0).length} of ${d.length}${Math.abs(m) > two ? '' : ', within noise'})`
}
const NAMES = ['town women', 'town men', 'country women', 'country men', 'kept-out women', 'kept-out men']
const line = (n: string, g: Game[]) => `${n}: waited ${h(mean(g.map(x => x.wait)))} (middle ${h(mid(g.map(x => x.wait)))}); decades ${[0, 1, 2, 3].map(d => h(mean(g.map(x => x.decades[d]!)))).join(' ')}; ${NAMES.map((q, c) => `${q} ${h(mean(g.map(x => x.groups[c]!)))}`).join(', ')}; last day ${h(mean(g.map(x => x.score)))} / ${h(mid(g.map(x => x.score)))}; third ending ${g.filter(x => x.won).length}, year ${(mid(g.filter(x => x.won).map(x => x.won)) / 4).toFixed(1)}; lost ${g.filter(x => x.lost).length}`

const row = (n: string) => { const f = read()[mark + long + n] ?? (mark ? undefined : read()[n]); if (!f) throw new Error(`tune ${n} first`); return f.row }
const player = (n: string, more: Table = {}): Player => (n === 'seeing' ? careful(toKnobs(row(n))) : seats(toHabits(row(n)), { ...TABLES[n], ...more }))
const names = which === 'all' ? ['seeing', ...Object.keys(TABLES)] : which.split(',')
const worlds = () => range(long || mark ? 4001 : 3001, 80)

if (what === 'try') { // does the code work: the untuned tables on worlds that judge nothing
  const w = range(2001, 24), base = w.map(x => game(x, careful(toKnobs(old.player.row))))
  console.log(line('seeing', base))
  for (const [n, t] of Object.entries({ ...TABLES, exact: { exact: true }, told: { told: true }, exactTalk: { exact: true, talk: 'all' as const } })) {
    Object.assign(minutes, { on: true, opened: 0, yes: 0, changed: 0, refused: 0, unheard: 0, kinds: [0, 0, 0] })
    const a = performance.now(), g = w.map(x => game(x, seats(toHabits(START), t)))
    console.log(`${line(n, g)}; ${((performance.now() - a) / 24).toFixed(0)} ms a game; ${JSON.stringify(minutes)}`)
  }
} else if (what === 'tune') {
  aim.by = 'wait'
  for (const n of names) {
    // one mind takes the careful player's part of each row; a table takes them all, whoever found them
    const pool = long ? Object.keys(TABLES).map(q => Int32Array.from(habitKeys, (k, i) => read()[q]!.row[i] ?? HABITS[k])) : [], cut = (r: ArrayLike<number>) => Int32Array.from(r).slice(0, old.player.row.length)
    const f = search(n === 'seeing' ? carefuls : kind(TABLES[n]!), tuningWorlds(long ? 24 : 12), Number(size), long ? 7 : 5, n === 'seeing' ? [Int32Array.from(old.player.row), ...pool.map(cut)] : pool, s => console.log(`  ${n}`, s))
    keep(mark + long + n, f)
    console.log(`${n}: ${f.score} after ${f.games} games and ${f.rows} rows ${JSON.stringify(n === 'seeing' ? toKnobs(f.row) : toHabits(f.row))}`)
  }
} else if (what === 'judge') {
  const w = worlds(), got: Record<string, Game[]> = {}
  for (const n of names) { got[n] = w.map(x => game(x, player(n))); console.log(line(n, got[n]!)) }
  for (const [a, b] of [['silent', 'talking'], ['veteran', 'talking'], ['asks', 'talking'], ['silent', 'veteran'], ['silent', 'asks'], ['silent', 'two'], ['silent', 'seeing']] as const) if (got[a] && got[b]) console.log(`${b} against ${a}: ${less(got[a]!, got[b]!)}`)
} else if (what === 'cross') {
  // Every table with every table's habits, to see how much of a gap is only luck in the tuning.
  const w = worlds(), n = Object.keys(TABLES).filter(t => read()[mark + long + t])
  for (const t of n) console.log(`${t}: ${n.map(q => `${q} habits ${h(mean(w.map(x => game(x, seats(toHabits(row(q)), TABLES[t]!)).wait)))}`).join(', ')}`)
} else if (what === 'curve') {
  const w = worlds(), silent = w.map(x => game(x, player('silent'))), talking = w.map(x => game(x, player('talking')))
  for (const orders of [2, 4, 6, 10, 20, 40]) for (const n of ['veteran', 'asks']) { const g = w.map(x => game(x, player(n, { orders }))); console.log(`${n}, ${orders} orders: waited ${h(mean(g.map(x => x.wait)))}; against silent ${less(silent, g)}; talking against it ${less(g, talking)}`) }
  for (const matters of [1, 2, 3]) { N.answers = 2 * matters; const g = w.map(x => game(x, player('talking', { matters }))); console.log(`talking, ${matters} matters and ${N.answers} answers: waited ${h(mean(g.map(x => x.wait)))}; against silent ${less(silent, g)}`) }
} else if (what === 'kinds') {
  // What talking buys. Each part is taken away from the talking table, and knowledge is given to the silent one.
  const w = worlds(), silent = w.map(x => game(x, player('silent'))), all = w.map(x => game(x, player('talking'))), show = (n: string, p: Player, by = silent) => { const g = w.map(x => game(x, p)); console.log(`${n}: ${h(mean(g.map(x => x.wait)))}, ${by === all ? 'talking whole against it' : 'against silent'} ${by === all ? less(g, all) : less(silent, g)}`) }
  KINDS.forEach((k, q) => show(`no talk of ${k}`, player('talking', { off: [q] }), all))
  for (const [from, to] of [[0, 20], [20, 40], [40, 80], [80, 160]] as const) show(`talk only in years ${from / 4} to ${to / 4}`, player('talking', { years: [from, to] }))
  show('talking habits, and nobody talks', player('talking', { talk: undefined }))
  show('silent, reports true and new', player('silent', { exact: true }))
  show('silent, everybody told everything now', player('silent', { told: true }))
  show('talking, reports true and new', player('talking', { exact: true }))
  if (!mark) show('two people who may also ask bots', player('two', { talk: 'two and bots' }))
  console.log(`by group, talking against silent: ${NAMES.map((n, c) => `${n} ${h(mean(silent.map((g, i) => g.groups[c]! - all[i]!.groups[c]!)))}`).join(', ')}; by decade: ${[0, 1, 2, 3].map(d => h(mean(silent.map((g, i) => g.decades[d]! - all[i]!.decades[d]!)))).join(' ')}`)
  Object.assign(minutes, { on: true, opened: 0, yes: 0, changed: 0, refused: 0, unheard: 0, kinds: [0, 0, 0] })
  for (const x of w.slice(0, 20)) play(x, player('talking'))
  console.log(`minutes of 20 games: ${JSON.stringify(minutes)}`)
} else if (what === 'answers') {
  // Each spring one seat weighs its best removals ten years ahead. Then the other seat answers otherwise, or, as the control, one works fewer goes.
  const p = player('talking'), n = { years: 0, src: 0, dst: 0, srcOf: 0, dstOf: 0, none: 0, big: 0, noneBig: 0 }
  for (const w of worlds().slice(0, 40)) {
    const main = player('talking'), s = copy(w.open), o = freshOrders()
    while (s.t < 80) {
      if (s.t % YEAR === 0) {
        const i = (s.t / YEAR + w.seed) % S, all = raise(s, toHabits(row('talking')), i).slice(0, 6)
        if (all.length > 1) {
          const value = (m: { from: number; to: number; b: number; n: number }) => worth(w, p, s, (_s, q) => {
            const rest: number[] = []
            for (let k = 0; k < q.moves.length; k += 4) if (q.moves[k] !== i && q.moves[k + 1] !== i) rest.push(...q.moves.slice(k, k + 4))
            q.moves.length = 0; q.moves.push(m.from, m.to, m.b, m.n, ...rest); q.hours[m.from * 4] = Math.max(q.hours[m.from * 4]!, 100)
          })
          const v = all.map(value), first = v.indexOf(Math.min(...v)), second = Math.min(...v.filter((_, k) => k !== first)), m = all[first]!, giver = m.from === i
          says.key = m.from * 1000 + m.to * 10 + m.b; says[giver ? 'to' : 'from'] = 1
          const other = value(m)
          says.key = -1; says.from = says.to = 0
          const none = value({ ...m, n: Math.max(1, m.n - 1) })
          n.years++; if (giver) { n.dstOf++; if (other > second) n.dst++ } else { n.srcOf++; if (other > second) n.src++ }
          if (other - second >= DULL) n.big++; if (none > second) n.none++; if (none - second >= DULL) n.noneBig++
        }
      }
      main(s, o); step(s, w, o)
    }
  }
  const pct = (a: number, b: number) => `${((a * 100) / Math.max(1, b)).toFixed(0)}%`
  console.log(`${n.years} years: the best offer changes with the other seat's answer in ${pct(n.src + n.dst, n.years)} (by more than ${h(DULL)} h in ${pct(n.big, n.years)}); when the source answers ${pct(n.src, n.srcOf)} of ${n.srcOf}, the receiver ${pct(n.dst, n.dstOf)} of ${n.dstOf}; control ${pct(n.none, n.years)} (${pct(n.noneBig, n.years)})`)
} else if (what === 'plan') {
  // Test 1 with a finer rival. `which` is the seed of the search, so that it can be done twice and carried on.
  // Added after the first result, as controls: `coarse` is brief 18's plan with standing removals, `road` asks for the waiting alone.
  const coarse = process.argv.includes('coarse'), road = process.argv.includes('road'), who = road ? 'road' : 'both'
  aim.by = road ? 'wait' : 'both'
  const tune = tuningWorlds(), has = read(), mine = has[who] ?? search(carefuls, tune, 6000, 5, [Int32Array.from(old.player.row)]), name = `plan${which}${coarse ? 'coarse' : ''}${road ? 'road' : ''}`
  if (!has[who]) { keep(who, mine); console.log(`player ${mine.score} after ${mine.games} games ${JSON.stringify(toKnobs(mine.row))}`) }
  const was = has[name], knobs = toKnobs(mine.row), k: Kind = coarse ? { ...schedules(tune, knobs), starts: () => [fit(fixed.row), ...schedules(tune, knobs).starts()] } : years(tune, knobs, [fixed.row]), f = search(was ? { ...k, starts: () => [] } : k, tune, Number(size), Number(which) + (was?.games ?? 0), was ? [Int32Array.from(was.row)] : [], s => console.log('  plan', s))
  if (was) { f.games += was.games; f.rows += was.rows; f.starts = was.starts }
  keep(name, f)
  const w = worlds(), a = w.map(x => game(x, coarse ? schedule(f.row) : yearly(f.row))), b = w.map(x => game(x, careful(toKnobs(mine.row))))
  console.log(line(`plan ${which}, ${f.score} on tuning worlds after ${f.games} games, ${f.rows} plans, ${f.starts} starts`, a)); console.log(line('player', b))
  console.log(`the plan waits ${((mean(a.map(g => g.wait)) / mean(b.map(g => g.wait)) - 1) * 100).toFixed(1)}% longer; player against plan ${less(a, b)}`)
}
