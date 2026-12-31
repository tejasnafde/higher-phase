// At the start, and now: what the plan has changed in people's lives, better or
// worse. The last page of a game, and open from the weeks while it runs.
import { FIXED_ONE, div, sub, sum, type Fixed } from '../../shared/fixed';
import type { RotaLine, Sex } from '../../shared/terms';
import { closePanel, type Game } from '../model';
import { h, type VNode } from '../vnode';
import { cap, fig, groupName, list, peopleFed, plural } from '../words';
import { button, caption } from './parts';

const SEXES = ['women', 'men'] as const;
interface Week { all: Fixed; paid: Fixed; unpaid: Fixed }

/** A crew's week with its paid and its unpaid part. */
function weekOf(week: readonly RotaLine[], sex: Sex, crews: Fixed): Week {
  const part = (paid: boolean): Fixed => div(sum(week.filter((l) => l.sex === sex && (l.kind === 'assigned') === paid).map((l) => l.shifts)), crews);
  const [paid, unpaid] = [part(true), part(false)];
  return { all: sum([paid, unpaid]), paid, unpaid };
}

/** Each group's week then and now, the longest at the start first. */
export function livesOf(env: Game): { group: number; sex: Sex; was: Week; now: Week; change: Fixed }[] {
  return env.scenario.groups.flatMap((g) => SEXES.filter((s) => g.crews[s] > 0).map((sex) => {
    const [was, now] = [weekOf(g.week, sex, g.crews[sex]), weekOf(env.state.groups[g.id]!.week, sex, g.crews[sex])];
    return { group: g.id, sex, was, now, change: sub(now.all, was.all) };
  })).sort((a, b) => b.was.all - a.was.all || a.group - b.group);
}

/** Less than a hundredth of a shift off a week shows as no change. Any more on it is said. */
const than = (change: Fixed): string => (change <= 0 && change > -10 ? 'as before' : `${fig(Math.abs(change) as Fixed)} ${change < 0 ? 'shorter' : 'longer'}`);

/** Unpaid work at home of all women or all men, in shifts a week. */
const atHome = (weeks: readonly (readonly RotaLine[])[], sex: Sex): Fixed => sum(weeks.flatMap((w) => w.filter((l) => l.sex === sex && l.kind !== 'assigned').map((l) => l.shifts)));

/** The page itself. */
export function thenAndNow(env: Game): VNode[] {
  const { scenario, state } = env;
  const { roundsPerYear } = scenario.length;
  const lives = livesOf(env);
  const worse = lives.filter((x) => x.change > 0);
  const played = state.end ? state.clock.round + 1 : state.clock.round;
  const row = (what: string, was: string, now: string, change: number): VNode => h('tr', null, h('th', null, what), h('td.n', null, was), h('td.n', { class: change < 0 ? 'better' : change > 0 ? 'worse' : '' }, now));
  const home = SEXES.map((sex) => ({ sex, was: atHome(scenario.groups.map((g) => g.week), sex), now: atHome(state.groups.map((g) => g.week), sex) }));
  const years = Array.from({ length: Math.min(scenario.length.years ?? 0, Math.ceil(played / roundsPerYear)) }, (_, i) => state.missedByYear?.[i] ?? (0 as Fixed));
  const fed = (state.sentOn ?? []).reduce((n, x) => n + x.amount, 0) as Fixed;
  return [
    h('p', { class: worse.length > 0 ? 'warn' : 'plain' }, worse.length > 0
      ? `Worse off than at the start: ${list(worse.map((x) => `${groupName(env, x.group as never)}, ${x.sex} (${fig(x.change)} shifts a week more)`))}.`
      : lives.some((x) => x.change < 0) ? 'Nobody\'s week is longer than it was at the start.' : 'Nobody\'s week has changed.'),
    h('div.then', null,
      h('table.lives', null,
        h('thead', null, h('tr', null, h('th', { 'data-t': 'week' }, 'Shifts a week for each crew'), h('th.n', { colspan: 3 }, 'At the start: paid, unpaid, together'), h('th.n', { colspan: 3 }, 'Now: paid, unpaid, together'), h('th', null, ''))),
        h('tbody', null, ...lives.map((x) => h('tr', null, h('th', null, `${groupName(env, x.group as never)}, ${x.sex}`),
          ...[x.was, x.now].flatMap((w) => [h('td.n', null, fig(w.paid)), h('td.n', null, fig(w.unpaid)), h('td.n.total', null, fig(w.all))]),
          h('td', { class: x.change < 0 ? 'better' : x.change > 0 ? 'worse' : '' }, than(x.change)))))),
      h('table.trust', null, h('thead', null, h('tr', null, h('th', null, ''), h('th.n', { 'data-t': 'record' }, 'At the start'), h('th.n', null, 'Now'))), h('tbody', null,
        ...home.map((x) => row(`Unpaid shifts at home, ${x.sex}`, fig(x.was), fig(x.now), x.now - x.was)),
        ...years.map((n, i) => row(`Shares of meals missed, year ${i + 1}`, '', n === 0 ? 'none' : fig(n), n)),
        ...scenario.stocks.flatMap((s) => (s.before && played > 0 ? [row(`${cap(s.name.split(',')[0]!)}, metres lost a year`, fig(s.before.perYear), fig(div(sub(state.stocks[s.id]!.level, s.opening), (played * FIXED_ONE / roundsPerYear) as Fixed)),
          div(sub(state.stocks[s.id]!.level, s.opening), (played * FIXED_ONE / roundsPerYear) as Fixed) - s.before.perYear)] : [])),
        scenario.spare ? row('Fed in other cities for a year', '', peopleFed(env, fed), fed > 0 ? -1 : 0) : null))),
  ];
}

/** The same page while the game runs. */
export const recordPanel = (env: Game, on: string | null): VNode => h('div.panel.wide.record', { key: 'record' },
  caption('At the start, and now', `After ${plural(env.state.clock.round, 'round')}. A shift is ${fig(env.scenario.rules.shiftHours)} hours. Paid or not, it is work.`), ...thenAndNow(env),
  button('Close', { id: 'close', x: 0, y: 0, confirm: closePanel }, on));
