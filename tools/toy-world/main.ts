// node tools/toy-world/main.ts search|tests|endings|ahead|flips|again|figures [base|sharp|scarce|blows] [from] [to]
// Everything it finds is kept in found.json, so the tests can be read again without searching again.
import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { FIGURES, resetFigures, scaleFigure, variant } from './figures.ts'
import type { FigureName } from './figures.ts'
import { eleven, endings, noRecipe } from './eleven.ts'
import type { Hands, Verdict } from './eleven.ts'
import { careful, KNOBS, oneRule, schedule } from './players.ts'
import { carefuls, judgingWorlds, schedules, search, toKnobs, TUNE, tuningWorlds, writeDown } from './search.ts'
import type { Found } from './search.ts'
import { play } from './world.ts'

const FILE = new URL('./found.json', import.meta.url)
type Kept = Record<string, { fixed: Found; player: Found }>
const kept: Kept = existsSync(FILE) ? (JSON.parse(readFileSync(FILE, 'utf8')) as Kept) : {}
const [what = 'tests', which = 'base', from = '0', to = '9999'] = process.argv.slice(2)
if (which === 'all') variant.sharp = variant.scarce = variant.blows = 1
else if (which !== 'base') variant[which as keyof typeof variant] = 1
const row = (f: Found) => Int32Array.from(f.row)
const hands = (n: number, think = 0): Hands => {
  const k = kept[which]
  if (!k) throw new Error(`search ${which} first`)
  return { fixed: schedule(k.fixed.row), knobs: toKnobs(k.player.row), worlds: judgingWorlds(n), think }
}
const table = (v: Verdict[]) => ['| | Test | Verdict | The number behind it |', '|---|---|---|---|', ...v.map(t => `| ${t.n} | ${t.name} | **${t.verdict}** | ${t.number} |`)].join('\n')

if (what === 'search') {
  const worlds = tuningWorlds(), old = kept[which], games = Number(process.argv[4] ?? 60000), seed = Number(process.argv[5] ?? 11)
  const player = search(carefuls, worlds, Math.min(6000, games / 10), seed, old ? [row(old.player)] : [], s => console.log('player  ', s))
  const fixed = search(schedules(worlds, toKnobs(player.row)), worlds, games, seed, old ? [row(old.fixed)] : [], s => console.log('schedule', s))
  if (old) { fixed.games += old.fixed.games; fixed.rows += old.fixed.rows; player.games += old.player.games; player.rows += old.player.rows }
  kept[which] = { fixed, player }
  writeFileSync(FILE, JSON.stringify(kept))
  console.log(`${which}: schedule ${fixed.score} after ${fixed.games} games and ${fixed.rows} rows; player ${player.score} after ${player.games} games and ${player.rows} rows; ${TUNE} tuning worlds`)
  console.log(JSON.stringify(toKnobs(player.row)))
  console.log(noRecipe(hands(40)).number)
} else if (what === 'tests') {
  console.log(table(eleven(hands(40, 24), 6)))
} else if (what === 'endings') {
  console.log(endings(hands(40), 10).join('\n'))
} else if (what === 'ahead') {
  // What it is worth to know a world beforehand: the best schedule bent once more to one judging world alone.
  const x = hands(4)
  for (const w of x.worlds) {
    const best = search(schedules([w], x.knobs), [w], 2500, 3, [row(kept[which]!.fixed)])
    console.log(`world ${w.seed}: schedule ${play(w, x.fixed).score}, the same bent to this world ${best.score}, player ${play(w, careful(x.knobs)).score}, one rule ${play(w, oneRule).score}`)
  }
} else if (what === 'flips') {
  // Each invented figure a third up and a third down. Both sides may adapt a little before they are judged again.
  const bare = { ...schedules([], KNOBS), starts: () => [] }, x = hands(10), k = kept[which]!, before = eleven(x, 1), names = (Object.keys(FIGURES) as FigureName[]).filter(n => !FIGURES[n].sourced)
  if (from === '0') console.log(`unchanged (10 worlds): ${before.map(v => `${v.n} ${v.verdict}`).join(', ')}; gap ${(before[0] as ReturnType<typeof noRecipe>).gap.toFixed(0)}`)
  for (const n of names.slice(Number(from), Number(to))) for (const [up, num] of [['+', 4], ['-', 2]] as const) {
    scaleFigure(n, num, 3)
    const worlds = tuningWorlds(6), player = search(carefuls, worlds, 250, 7, [row(k.player)]), written = [0, 8, 16].map(n => writeDown(careful(toKnobs(player.row)), worlds, n)), fixed = search(bare, worlds, 700, 7, [row(k.fixed), ...written])
    const after = eleven({ fixed: schedule(fixed.row), knobs: toKnobs(player.row), worlds: judgingWorlds(10), think: 0 }, 1), one = after[0] as ReturnType<typeof noRecipe>
    const flipped = after.filter((v, i) => v.verdict !== before[i]!.verdict).map(v => `${v.n} to ${v.verdict}`)
    console.log(`${n} ${up}third | gap ${one.gap.toFixed(0)} | player ${one.player.toFixed(0)} | ${flipped.join(', ') || 'none'}`)
    resetFigures()
  }
} else if (what === 'again') {
  // The settings that flipped test 1, judged once more after a longer search from every start: name+ name- ...
  for (const arg of process.argv.slice(4)) {
    const n = arg.slice(0, -1) as FigureName, k = kept[which]!
    scaleFigure(n, arg.endsWith('+') ? 4 : 2, 3)
    const worlds = tuningWorlds(8), player = search(carefuls, worlds, 800, 7, [row(k.player)]), knobs = toKnobs(player.row)
    const fixed = search(schedules(worlds, knobs), worlds, 5000, 7, [row(k.fixed)]), v = noRecipe({ fixed: schedule(fixed.row), knobs, worlds: judgingWorlds(20), think: 0 })
    console.log(`${arg} | ${v.verdict} | gap ${v.gap.toFixed(0)} | schedule ${v.fixed.toFixed(0)}, player ${v.player.toFixed(0)}`)
    resetFigures()
  }
} else if (what === 'figures') {
  const all = Object.values(FIGURES)
  console.log(`${all.length} figures, ${all.filter(f => f.sourced).length} sourced`)
}
