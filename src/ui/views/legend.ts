// What an overlay says, in words and figures. The map has the colours; this
// has the numbers, so that nobody needs to tell two colours apart.
import { sum, type Fixed } from '../../shared/fixed';
import { tightestStretch } from '../../shared/ground';
import type { MapOverlay } from '../../shared/view';
import { loadingAt } from '../alerts';
import { stagesOf } from '../ground';
import { booked, cards, localRegions, planned, thisRound } from '../look';
import type { Env, Game, Model } from '../model';
import type { TermKey } from '../terms';
import { sign, type Sign } from '../pictograms';
import { h, type VNode } from '../vnode';
import { cap, fig, goodName, groupName, metres, plural, projectName, regionName, roundName, seatName, stallLine } from '../words';

export const OVERLAY_NAMES: Record<MapOverlay, string> = {
  none: '', weeks: 'Hours', meals: 'Meals', needs: 'Who goes without', freight: 'Freight', water: 'Water', land: 'Land', works: 'Works',
  ecology: 'Ecology', authority: 'Authority', causes: 'Causes', technique: 'Technique',
};
const OVERLAY_TERMS: Partial<Record<MapOverlay, TermKey>> = { weeks: 'week', meals: 'meals', needs: 'short', freight: 'freight', water: 'groundwater', land: 'plot', works: 'project' };
const OVERLAY_SIGNS: Partial<Record<MapOverlay, Sign>> = { weeks: 'shifts', meals: 'meals', needs: 'people', freight: 'freight', water: 'water', land: 'fields', works: 'works' };
/** The overlays of a scenario, in the order they turn. Those that need ground stay away where there is none. */
export const overlaysOf = (env: Env): MapOverlay[] => (env.scenario?.map ? ['none', 'weeks', 'meals', 'needs', 'freight', 'water', 'land', 'works'] : ['none', 'weeks', 'meals', 'needs', 'freight']);

interface Line { name: string; figure: string; bad?: boolean }

export const statusLine = (env: Game, p: { status: string; stalled: Parameters<typeof stallLine>[1] | null; readyRound: number | null }): string =>
  (p.stalled && p.status === 'stalled' ? stallLine(env, p.stalled) : p.status === 'paused' ? 'paused' : p.status === 'surveyed' ? 'marked out' : p.readyRound === null ? 'being built' : `ready in ${roundName(env.scenario.length, p.readyRound)}`);

function lines(env: Game, m: Model): { note: string; all: Line[] } {
  const w = planned(env, m);
  const own = localRegions(env);
  const i = thisRound(env);
  const start = env.state.clock.round - i;
  const map = env.scenario.map;
  switch (m.overlay) {
    case 'weeks': {
      const all = env.scenario.groups.filter((g) => own.includes(g.region)).flatMap((g) => (['women', 'men'] as const).filter((s) => g.crews[s] > 0).map((s) => ({ name: `${g.name}, ${s}`, week: w.groups[g.id]!.weekPerCrew[s] }))).sort((a, b) => b.week - a.week);
      return { note: 'Shifts a week for each crew, paid or not', all: all.slice(0, 7).map((x) => ({ name: x.name, figure: fig(x.week) })) };
    }
    case 'meals': {
      const made = w.planned.runs.map((r) => ({ r, p: env.scenario.processes[r.process]! })).filter(({ p }) => p.outputs.some((o) => env.scenario.goods[o.good]!.key === 'meals'));
      return {
        note: 'Meals this round, and who cooks', all: env.scenario.regions.flatMap((g) => {
          const here = made.filter(({ r }) => env.scenario.sites[r.site]!.region === g.id);
          const cooked = (home: boolean): Fixed => sum(here.filter(({ p }) => (p.kind === 'household') === home).map(({ r, p }) => ((r.byRound[i] ?? 0) * sum(p.outputs.map((o) => o.amount))) / 1000 as Fixed));
          return [{ name: `${g.name}, cooked at home`, v: cooked(true) }, { name: `${g.name}, cooked in common`, v: cooked(false) }].filter((x) => x.v > 0).map((x) => ({ name: x.name, figure: fig(x.v) }));
        }),
      };
    }
    case 'needs': {
      const all = cards(env, m);
      return { note: all.length === 0 ? `Nobody goes without in the next ${plural(env.scenario.rules.previewRounds, 'round')}` : `Needs missed now, or in the next ${plural(env.scenario.rules.previewRounds, 'round')}`, all: all.slice(0, 7).flatMap((c) => (c.goesWithout.length > 0 ? c.goesWithout.map((g) => ({ name: `${groupName(env, g.group)}, ${goodName(env, c.good).toLocaleLowerCase()}, ${roundName(env.scenario.length, c.round)}`, figure: fig(g.short), bad: true })) : [{ name: `${regionName(env, c.region)}, ${goodName(env, c.good).toLocaleLowerCase()}, ${roundName(env.scenario.length, c.round)}`, figure: fig(c.short), bad: true }])).slice(0, 8) };
    }
    case 'freight': {
      const paths = env.scenario.paths.map((p) => {
        const b = booked(env, w, p.id, start, i);
        const tight = w.works ? tightestStretch(env.scenario, w.works.stretches, p.id) : null;
        return { name: tight ? `${p.name.split(',')[0]}, narrowest at ${map!.stretches[tight.stretch]!.name}` : p.name, figure: `${fig(b.slots)} of ${fig(b.openSlots)}`, bad: b.slots > b.openSlots };
      });
      const yards = env.scenario.regions.flatMap((r) => { const l = loadingAt(env, r.id, start, w); return l ? [{ name: `Loading at ${r.name}`, figure: `${fig(l.rounds[i]!)} of ${fig(l.can)}`, bad: l.rounds[i]! > l.can }] : []; });
      return { note: 'Loads booked this round, of the loads that can pass', all: [...paths, ...yards] };
    }
    case 'water': {
      const all = env.scenario.stocks.filter((s) => s.counts === 'level').map((s) => ({ name: s.name, figure: `${fig(env.state.stocks[s.id]!.level)} of ${fig(s.limit)}`, bad: !env.state.stocks[s.id]!.insideLimit }));
      const kinds = map!.buildingTypes.filter((t) => t.menu === 'water').map((t) => ({ name: `${t.name}, in use`, figure: String(w.works!.buildings.filter((b) => b.type === t.id && b.use !== null).length) }));
      const draw = w.planned.runs.map((r) => ({ p: env.scenario.processes[r.process]!, v: r.byRound.reduce((a, b) => a + b, 0) })).flatMap(({ p, v }) => p.ecology.filter((e) => env.scenario.stocks[e.stock]!.counts === 'level').map((e) => ({ name: `${p.name}, a year`, v: (v * e.amount) / 1000 }))).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
      return { note: 'When more is pumped than the rain puts back, the water table falls', all: [...all, ...draw.slice(0, 3).map((x) => ({ name: x.name, figure: fig(x.v as Fixed) })), ...kinds] };
    }
    case 'land': {
      const names = { public: 'Public land', commons: 'Common land', cooperative: 'Held by a cooperative', households: 'Held by households' };
      return {
        note: `Squares of ${metres(env, 1)}, and how many are built on`, all: (Object.keys(names) as (keyof typeof names)[]).map((k) => {
          const plots = map!.plots.filter((p) => p.holder.kind === k);
          const cells = plots.reduce((a, p) => a + p.w * p.d, 0);
          const taken = [...w.works!.buildings.map((b) => ({ s: b.spot, t: b.type })), ...w.works!.projects.flatMap((p) => (p.what.kind === 'building' ? [{ s: p.what.spot, t: p.what.type }] : []))]
            .filter(({ s }) => plots.some((p) => p.ground === s.ground && s.x >= p.x && s.x < p.x + p.w && s.y >= p.y && s.y < p.y + p.d)).reduce((a, { t }) => a + map!.buildingTypes[t]!.size.w * map!.buildingTypes[t]!.size.d, 0);
          return { name: names[k], figure: `${taken} of ${cells}` };
        }),
      };
    }
    case 'works': {
      const all = w.works!.projects;
      return { note: all.length === 0 ? 'Nothing is being built yet' : 'Every project, and what it waits for', all: all.slice(0, 8).map((p) => { const s = stagesOf(env, w, p.what); return { name: `${cap(projectName({ ...env, state: w }, p.id))}, ${seatName(env, p.seat)}`, figure: p.status === 'building' ? `${s[p.stage]?.name ?? ''}, ${statusLine(env, p)}` : statusLine(env, p), bad: p.status === 'stalled' }; }) };
    }
    default: return { note: '', all: [] };
  }
}

export function legend(env: Game, m: Model): VNode | null {
  if (m.overlay === 'none' || m.screen !== 'map') return null;
  const { note, all } = lines(env, m);
  return h('aside.legend', { key: `legend:${m.overlay}` }, h('h3', { 'data-t': OVERLAY_TERMS[m.overlay] }, sign(OVERLAY_SIGNS[m.overlay] ?? 'plan'), OVERLAY_NAMES[m.overlay]), h('p', null, note),
    h('dl', null, ...all.flatMap((l) => [h('dt', null, l.name), h('dd', { class: l.bad ? 'short' : '' }, l.bad ? sign('warn') : null, l.figure)])));
}
