// The fields: what each crop would leave under the forecast, chosen in one
// step, and what past harvests gave. Every figure is the forecast's own sum.
import type { PlanningAct } from '../../shared/commands';
import { FIXED_ZERO, sum, type Fixed } from '../../shared/fixed';
import { cropOutlook, cropsAt } from '../../shared/forecast';
import type { ProcessId, SiteId } from '../../shared/ids';
import { roundOfYear } from '../../shared/calendar';
import { planned } from '../look';
import type { Game, Model, Result } from '../model';
import { sign } from '../pictograms';
import { h, type VNode } from '../vnode';
import { fig, harvestLine, kitOrCropReason, roman } from '../words';
import { cell, lay } from './parts';
import { fact, part, trouble } from './sides';

type Mix = { process: ProcessId; runs: Fixed }[];
/** Each crop alone, and half of each for every two of them. */
function mixes(env: Game, site: SiteId): Mix[] {
  const cap = (p: ProcessId): Fixed => env.scenario.sites[site]!.capacity.find((r) => r.process === p)!.runs;
  const all = cropsAt(env.scenario, site);
  const half = (p: ProcessId) => ({ process: p, runs: Math.floor(cap(p) / 2) as Fixed });
  return [...all.map((p) => [{ process: p, runs: cap(p) }]), ...all.flatMap((a, i) => all.slice(i + 1).map((b) => [half(a), half(b)]))];
}

/** What the forecast makes of a figure, and under it what the worst weather that may still come would. */
const figure = (likely: Fixed, worst: Fixed): VNode => h('td.n', null, fig(likely), fig(worst) === fig(likely) ? null : h('small', null, ` at worst ${fig(worst)}`));

export function cropChoice(env: Game, m: Model, site: SiteId, y: number, on: string | null): VNode[] {
  const { scenario, state } = env;
  const all = cropsAt(scenario, site);
  if (all.length < 2) return [];
  const w = planned(env, m);
  const own = state.regions[scenario.sites[site]!.region]!.seat === env.seat;
  const { round } = cropOutlook(scenario, state, site, []);
  const i = roundOfYear(scenario.length, round) - 1;
  const runsOf = (from: typeof w, p: ProcessId): Fixed => from.planned.runs.find((r) => r.site === site && r.process === p)?.byRound[i] ?? FIXED_ZERO;
  const is = (from: typeof w, mix: Mix): boolean => all.every((p) => runsOf(from, p) === (mix.find((x) => x.process === p)?.runs ?? 0));
  const plant = (mm: Model, mix: Mix): Result => all.reduce<Result>((r, process) => lay(r.model, env, {
    type: 'setRuns', site, process, byRound: (w.planned.runs.find((x) => x.site === site && x.process === process)?.byRound ?? []).map((n, k) => (k === i ? mix.find((x) => x.process === process)?.runs ?? FIXED_ZERO : n)),
  } satisfies PlanningAct, 'In your draft: the crops are changed.'), { model: mm });
  const name = (mix: Mix): string => (mix.length > 1 ? 'Half of each' : scenario.processes[mix[0]!.process]!.name);
  const rows = mixes(env, site).map((mix) => ({ mix, x: cropOutlook(scenario, state, site, mix) }));
  const now = cropOutlook(scenario, state, site, all.map((process) => ({ process, runs: runsOf(w, process) })));
  const here = sum(w.groups.flatMap((g) => g.week.filter((l) => l.site === site && l.kind === 'assigned' && l.project === undefined).map((l) => l.shifts)));
  const stocks = rows[0]!.x.draws.map((d) => scenario.stocks[d.stock]!);
  const why = w.planned.runs.find((r) => r.site === site && all.includes(r.process) && r.why)?.why;
  return [
    part(`What to plant in round ${roman(i + 1)}`, 'crop-choice'),
    h('table.kind.crops', null,
      h('thead', null, h('tr', null, h('th', null, ''), h('th.n', { 'data-t': 'load' }, sign('grain'), 'Loads'), ...stocks.map((s) => h('th.n', null, sign('water'), s.dangerIs === 'above' ? `Falls, ${s.unit}s` : `${s.unit}s`)), h('th.n', { 'data-t': 'shift' }, sign('shifts'), 'Shifts'))),
      h('tbody', null, ...rows.map(({ mix, x }, n) => h('tr.sub', { class: is(w, mix) ? 'chosen' : '' },
        own ? cell('th', { class: is(w, mix) && !is(state, mix) ? 'changed' : '' }, { id: `plant:${n}`, x: 0, y: y + n * 0.1, hint: mix.map((q) => scenario.processes[q.process]!.note).join(' '), confirm: (mm) => plant(mm, mix) }, on, h('span.pick', { class: is(w, mix) ? 'chosen' : null }, h('b', null, name(mix)), is(w, mix) ? sign('tick') : null))
          : h('th', null, name(mix), is(w, mix) ? h('small', null, 'as planned') : null),
        figure(sum(x.loads.map((l) => l.grown)), sum(x.loads.map((l) => l.grownAtWorst))),
        ...x.draws.map((d) => figure(d.amount, d.atWorst)), h('td.n', null, fig(x.shifts)))))),
    h('p.small', null, 'The yields are invented for this scenario.'),
    now.shifts > here ? trouble(`These crops need ${fig(now.shifts)} shifts a week. ${fig(here)} are assigned, so part would not be planted`) : null,
    why ? h('p.small', null, kitOrCropReason(env, why)) : null,
  ].filter((v): v is VNode => v !== null);
}

/** What the last harvests of a site gave, the latest first: what grew and what the weather took. */
export function harvests(env: Game, site: SiteId): VNode[] {
  const all = (env.state.harvests ?? []).filter((x) => x.site === site).slice(-env.scenario.length.roundsPerYear).reverse();
  return all.length === 0 ? [] : [part('What the harvests gave'), h('div.rows', null, ...all.map((x) => fact('harvest', harvestLine(env, x))))];
}
