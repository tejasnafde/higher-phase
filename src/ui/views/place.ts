// The first look at a place on the map: its symbol and name, its state, what
// comes in and goes out, who works there, and what can be done. Symbols and
// numbers; the sentences wait behind More.
import type { Fixed } from '../../shared/fixed';
import type { SiteId } from '../../shared/ids';
import type { BuildingEffect, BuildingState, PlotDef } from '../../shared/works';
import { loadingAt } from '../alerts';
import { press, tag } from '../controls';
import { buildRows, type BuildRow } from '../ground';
import { loadIn, planned, thisRound } from '../look';
import { closePanel, openPanel, type Game, type Model } from '../model';
import { enterDemolish, select, take } from '../modes';
import { buildingSign, giftsOf, goodSign, repeated, sign, siteSign, type Sign } from '../pictograms';
import { h, type Kid, type VNode } from '../vnode';
import { fig, goodName, groupName, plotName, siteName } from '../words';
import { lay } from './parts';
import { effectLine } from './things';

const head = (what: Sign, name: string, state: Kid): VNode => h('header', null, h('span.face', null, sign(what)), h('div', null, h('h2', null, name), state));
const foot = (on: string | null): VNode => h('div.ends', null, press('Close', { id: 'close', x: 0, y: 95, confirm: closePanel }, on, { sign: 'back' }), press('More', { id: 'show', x: 10, y: 95, confirm: (m) => openPanel(m, { kind: 'thing' }) }, on));
/** A symbol and how much of it, with the name for a pointer and a reader. */
const chip = (what: Sign, much: Kid, name: string): VNode => h('span.chip', { title: name }, sign(what), h('b', null, much));
const line = (word: string, ...kids: Kid[]): VNode => h('div.line', null, h('span.small', null, word), h('div', null, ...kids));

/** What the district's trains take away and bring in this round, where they are loaded here. */
function traffic(env: Game, m: Model, site: SiteId): (VNode | null)[] {
  const w = planned(env, m);
  const { region } = env.scenario.sites[site]!;
  const seat = env.scenario.seats.find((s) => s.firstSite === site || (env.scenario.sites[s.firstSite]!.region === region && env.scenario.map!.plots.some((p) => p.site === site)));
  const i = thisRound(env);
  const start = env.state.clock.round - i;
  const l = loadingAt(env, region, start, w);
  if (!seat || !l) return [];
  const booked = l.rounds[i]!;
  const can = Math.min(booked, l.can) as Fixed;
  const carried = w.orders.filter((o) => 'from' in o.terms).flatMap((o) => {
    const t = o.terms as { from: number; to: number; good?: number };
    const { slots, seats } = loadIn(env, o, start, i);
    if (slots + seats === 0 || (t.from !== region && t.to !== region)) return [];
    const leaves = t.from === region;
    const other = env.scenario.seats.find((s) => s.regions.some((x) => x === (leaves ? t.to : t.from)));
    const what: Sign = slots > 0 && t.good !== undefined ? goodSign(env.scenario, t.good) : 'seats';
    return [{ leaves, kid: h('span.chip', { title: o.title }, sign(what), h('b', null, fig(slots > 0 ? slots : seats)), other ? [h('i', null, sign(leaves ? 'out' : 'back')), sign(giftsOf(env.scenario, other)[0] ?? 'people')] : null) }];
  });
  const way = (leaves: boolean): VNode | null => { const all = carried.filter((c) => c.leaves === leaves); return all.length === 0 ? null : line(leaves ? 'Goes out' : 'Comes in', ...all.map((c) => c.kid)); };
  return [
    booked === 0 ? null : h('div.state', { 'data-t': 'loading', class: can < booked ? 'bad' : null }, repeated('freight', can / 1000, (booked - can) / 1000), h('p', null, h('b', null, `${fig(can)} of ${fig(booked)}`), h('span.small', null, l.out ? 'loads can leave' : 'loads can be handled'))),
    way(false), way(true),
  ];
}
function stored(env: Game, m: Model, site: SiteId): VNode | null {
  const stock = (planned(env, m).reported.stock[site] ?? []).filter((q) => q.amount > 0);
  return stock.length === 0 ? null : line('In store', ...stock.map((q) => chip(goodSign(env.scenario, q.good), fig(q.amount), goodName(env, q.good))));
}
/** A figure for each crew, and the shifts that each of them works in a week. */
function workers(env: Game, m: Model, site: SiteId, on: string | null): VNode | null {
  const w = planned(env, m);
  const here = w.groups.filter((g) => g.week.some((l) => l.site === site && l.kind === 'assigned')).slice(0, 3);
  return here.length === 0 ? null : h('div.workers', null, h('span.small', { 'data-t': 'week' }, 'Shifts a week'), ...here.map((g, n) =>
    press([h('span', null, groupName(env, g.id)), ...(['women', 'men'] as const).filter((sex) => g.week.some((l) => l.sex === sex && l.site === site && l.kind === 'assigned')).map((sex) => h('span.chip', null, repeated(sex, env.scenario.groups[g.id]!.crews[sex] / 1000) ?? sign(sex), h('b', null, fig(g.weekPerCrew[sex]))))],
      { id: `crew:${g.id}`, x: 0, y: 2 + n, hint: 'Opens this group\'s working week.', target: { kind: 'group', group: g.id }, confirm: (mm) => openPanel(mm, { kind: 'rota', group: g.id }) }, on, { kind: 'wide' })));
}

const costs = (env: Game, c: BuildRow['cost']): VNode => h('span.costs', null, ...c.goods.map((q) => chip(goodSign(env.scenario, q.good), fig(q.amount), goodName(env, q.good))), chip('shifts', fig(c.shifts), 'Shifts a week'), chip('round', String(c.rounds), 'Rounds'), c.kit ? chip('kit', '1', 'Machine kit') : null);
/** As many as fit here, four at most. The rest and what they wait for are behind More. */
function builds(env: Game, m: Model, p: PlotDef, on: string | null): VNode | null {
  const rows = buildRows(env, m, null, p.id, p.ground).filter((x) => x.against === null).slice(0, 4);
  return rows.length === 0 ? null : h('div.tiles', null, h('span.small', { 'data-t': 'build' }, 'Build'), h('div', null, ...rows.map((x, n) => press([h('b', null, x.name), costs(env, x.cost)], { id: x.id, x: (n % 2) * 10, y: 20 + Math.floor(n / 2), hint: x.note, confirm: (mm) => take(mm, env, x.what, env.cursor, p.id) }, on, { sign: x.what.kind === 'building' ? buildingSign(env.scenario, x.what.building) : 'rail', kind: 'tile' }))));
}

export function plotCard(env: Game, m: Model, p: PlotDef, foreign: VNode | null, on: string | null): VNode {
  return h('div.panel.first', { key: `plot:${p.id}:first` }, head(siteSign(env.scenario, p.site), plotName(env, p.id), foreign), ...traffic(env, m, p.site), stored(env, m, p.site), workers(env, m, p.site, on), foreign ? null : builds(env, m, p, on), foot(on));
}

const EFFECT: Record<BuildingEffect['kind'], Sign> = { process: 'works', takesOver: 'stopped', loading: 'freight', relieves: 'care', ecology: 'water', houses: 'homes' };
export function buildingCard(env: Game, m: Model, b: BuildingState, own: boolean, foreign: VNode | null, on: string | null): VNode {
  const def = env.scenario.map!.buildingTypes[b.type]!;
  const why = b.idle === null ? null : { shut: 'It is shut.', noCrew: 'It is idle: no crew is assigned to it.', noInputs: 'It is idle: the goods it works with have not come.', comingDown: 'It is being taken down.' }[b.idle];
  const can = own && b.idle !== 'comingDown';
  const does = b.use === null ? [] : def.uses[b.use]!.effects;
  return h('div.panel.first', { key: `building:${b.id}:first` },
    head(buildingSign(env.scenario, b.type), def.name, foreign ?? (why ? tag('stopped', why) : tag('tick', 'Working', 'sound'))),
    does.length === 0 ? null : h('ul.does', null, ...does.map((e) => h('li', null, sign(EFFECT[e.kind]), h('span', null, effectLine(env, e))))),
    stored(env, m, b.site), workers(env, m, b.site, on),
    can ? h('div.picks', null, h('span.small', null, 'Used for'), h('div', null, ...[...def.uses.map((u, n) => ({ use: n as number | null, word: u.name })), { use: null, word: 'Shut' }].map((u, n) => press(u.word, { id: `use:${n}`, x: n * 5, y: 30, hint: 'Change what the building is used for, or shut it.', confirm: (mm) => lay(mm, env, { type: 'setBuildingUse', building: b.id, use: u.use }) }, on, { chosen: b.use === u.use })))) : null,
    h('div.row', null, press(siteName(env, b.site), { id: 'site', x: 0, y: 40, target: { kind: 'site', site: b.site }, confirm: (mm) => select(mm, { kind: 'site', site: b.site }) }, on, { sign: siteSign(env.scenario, b.site) }),
      can ? press('Take it down', { id: 'demolish', x: 10, y: 40, hint: 'It stops working at once. Taking it down needs crews for a round.', confirm: (mm) => enterDemolish(mm, env, { kind: 'building', building: b.id }) }, on, { sign: 'down' }) : null),
    foot(on));
}
