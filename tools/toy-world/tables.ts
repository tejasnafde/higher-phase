// The tables of the third and fourth round, and how their games are measured.
import { F, ROUNDS, S } from './figures.ts'
import { habitKeys, HABITS } from './seats.ts'
import type { Habits, Table } from './seats.ts'
import { CELLS, div, makeWorld, play } from './world.ts'
import type { Player, World } from './world.ts'

export const TABLES: Record<string, Table> = { silent: {}, talking: { talk: 'all' }, veteran: { veteran: true }, asks: { veteran: true, asks: true }, two: { talk: 'two' } }
export const toHabits = (row: ArrayLike<number>): Habits => Object.fromEntries(habitKeys.map((k, i) => [k, row[i] ?? HABITS[k]])) as unknown as Habits
export const range = (from: number, n: number) => Array.from({ length: n }, (_, k) => makeWorld(from + k))
export const mean = (a: number[]) => a.reduce((x, y) => x + y, 0) / Math.max(1, a.length)
export const mid = (a: number[]) => { const b = [...a].sort((x, y) => x - y); return (b[(b.length - 1) >> 1]! + b[b.length >> 1]!) / 2 }
export const h = (x: number) => (x / 100).toFixed(3)
export interface Game { wait: number; groups: number[]; decades: number[]; score: number; won: number; lost: number; plant: number[] }
/** Hours a day above four, over forty years: for all, for each group and in each decade. With the last day and the third ending. */
export function game(w: World, p: Player): Game {
  const sum = new Array<number>(CELLS * 4).fill(0), people = new Array<number>(CELLS * 4).fill(0), add = (a: number[]) => a.reduce((x, y) => x + y, 0)
  const r = play(w, p, undefined, ROUNDS, s => {
    const d = Math.min(3, div(s.t - 1, 40)) * CELLS
    for (let i = 0; i < S; i++) for (let c = 0; c < CELLS; c++) { const n = s.adults[i]! * F.groupShare[i * 3 + (c >> 1)]!; people[d + c]! += n; sum[d + c]! += n * Math.max(0, s.cell[i * CELLS + c]! + div(s.hunger[i]!, 2) - F.goalDay) }
  })
  const part = (f: (k: number) => boolean) => add(sum.filter((_, k) => f(k))) / add(people.filter((_, k) => f(k)))
  return { wait: part(() => true), groups: Array.from({ length: CELLS }, (_, c) => part(k => k % CELLS === c)), decades: [0, 1, 2, 3].map(d => part(k => div(k, CELLS) === d)), score: r.score, won: r.end.wonYear[0]!, lost: r.end.lostAt[0]!, plant: [r.end.moved[0]!, r.end.rained[0]!, r.end.stood[0]!] }
}
/** How much less `b` waits than `a`, on the same worlds, with two standard errors. */
export function less(a: Game[], b: Game[]): string {
  const d = a.map((g, i) => g.wait - b[i]!.wait), m = mean(d), two = 2 * Math.sqrt(mean(d.map(x => (x - m) ** 2)) / (d.length - 1))
  return `${((m / mean(a.map(g => g.wait))) * 100).toFixed(1)}% less (${h(m)} +- ${h(two)} h, better in ${d.filter(x => x > 0).length} of ${d.length}${Math.abs(m) > two ? '' : ', within noise'})`
}
export const NAMES = ['town women', 'town men', 'country women', 'country men', 'kept-out women', 'kept-out men']
export const line = (n: string, g: Game[]) => `${n}: waited ${h(mean(g.map(x => x.wait)))} (middle ${h(mid(g.map(x => x.wait)))}); decades ${[0, 1, 2, 3].map(d => h(mean(g.map(x => x.decades[d]!)))).join(' ')}; ${NAMES.map((q, c) => `${q} ${h(mean(g.map(x => x.groups[c]!)))}`).join(', ')}; last day ${h(mean(g.map(x => x.score)))} / ${h(mid(g.map(x => x.score)))}; third ending ${g.filter(x => x.won).length}, year ${(mid(g.filter(x => x.won).map(x => x.won)) / 4).toFixed(1)}; lost ${g.filter(x => x.lost).length}`
