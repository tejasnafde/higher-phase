// The first look at a place on the map: its symbol and name, its state, what
// comes in and goes out, who works there, and what can be done. Symbols,
// numbers and labels; the sentences wait in the details.
import type { Fixed } from '../../shared/fixed';
import type { SiteKind } from '../../shared/scenario';
import type { GroundId, PlotId, SiteId } from '../../shared/ids';
import type { BuildingEffect, BuildingState, PlotDef } from '../../shared/works';
import { loadingOf } from '../../shared/ground';
import { loadingAt } from '../alerts';
import { away, becomes, press, tag } from '../controls';
import { buildRows, type BuildRow } from '../ground';
import { loadIn, planned, thisRound } from '../look';
import { closePanel, openPanel, type Game, type Model } from '../model';
import { enterDemolish, select, take } from '../modes';
import { buildingSign, goodSign, repeated, sign, SIGN_NAMES, siteSign, type Sign } from '../pictograms';
import { h, type Kid, type VNode } from '../vnode';
import { fig, goodName, goods, groupName, list, plotName, plural, siteName, uncap } from '../words';
import { lay } from './parts';
import { effectLine } from './things';

/** What it is called and what it is; then its picture beside the one number that matters most here. */
export const head = (what: Sign, name: string, is: Kid, number: Kid): VNode => h('header', null, h('h2', null, name), h('p.small', null, is), h('div.onething', null, h('span.face', null, sign(what)), number));
/** One number and what it counts, with as many symbols where they can be counted. */
export const key = (number: string, word: string, drawn: VNode | null, trouble = false, ref: string | null = null): VNode => h('div.state', { 'data-t': ref, class: trouble ? 'bad' : null }, h('p', null, h('b', null, trouble ? sign('warn') : null, number), h('span.small', null, word)), drawn);
const foot = (on: string | null): VNode => h('div.ends', null, away('Close', { id: 'close', x: 0, y: 195, confirm: closePanel }, on), press('Details', { id: 'show', x: 10, y: 195, confirm: (m) => openPanel(m, { kind: 'thing' }) }, on, { goes: true }));
/** A symbol, how much of it, and its name. */
const good = (what: Sign, much: Kid, name: string, title = name): VNode => h('span.goodtile', { title }, sign(what), h('b', null, much), h('span.small', null, name));

interface Part { what: Sign; much: string; name: string; title: string }
/** What the district's trains take away and bring in this round, where they are loaded here. */
function traffic(env: Game, m: Model, site: SiteId): { booked: Fixed; can: Fixed; out: boolean; ways: [Part[], Part[]] } | null {
  const w = planned(env, m);
  const { region } = env.scenario.sites[site]!;
  const seat = env.scenario.seats.find((s) => s.firstSite === site || (env.scenario.sites[s.firstSite]!.region === region && env.scenario.map!.plots.some((p) => p.site === site)));
  const i = thisRound(env);
  const start = env.state.clock.round - i;
  const l = loadingAt(env, region, start, w);
  if (!seat || !l) return null;
  const ways: [Part[], Part[]] = [[], []];
  for (const o of w.orders) {
    if (!('from' in o.terms)) continue;
    const t = o.terms as { from: number; to: number; good?: number };
    const { slots, seats } = loadIn(env, o, start, i);
    if (slots + seats === 0 || (t.from !== region && t.to !== region)) continue;
    const goods = slots > 0 && t.good !== undefined;
    ways[t.from === region ? 1 : 0].push({ what: goods ? goodSign(env.scenario, t.good!) : 'seats', much: fig(slots > 0 ? slots : seats), name: goods ? goodName(env, t.good!) : SIGN_NAMES.seats, title: o.title });
  }
  return { booked: l.rounds[i]!, can: Math.min(l.rounds[i]!, l.can) as Fixed, out: l.out, ways };
}
const storedAt = (env: Game, m: Model, site: SiteId): Part[] => (planned(env, m).reported.stock[site] ?? []).filter((q) => q.amount > 0).map((q) => ({ what: goodSign(env.scenario, q.good), much: fig(q.amount), name: goodName(env, q.good), title: goodName(env, q.good) }));
/** Goods in, what lies here, goods out, from left to right as they move. */
function flow(...steps: [string, Part[]][]): VNode | null {
  const full = steps.filter(([, parts]) => parts.length > 0);
  return full.length === 0 ? null : h('div.flow', null, ...full.flatMap(([word, parts], n) => [n > 0 ? h('i.onward', { 'aria-hidden': 'true' }) : null, h('div', null, h('span.small', null, word), h('div', null, ...parts.map((p) => good(p.what, p.much, p.name, p.title))))]));
}

/** A week to the nearest half shift. The exact figure is on the page of the week. */
export const near = (v: Fixed): Fixed => (Math.round(v / 500) * 500) as Fixed;
/** PLACEHOLDER: what a place is, in plain words, under its own name. It belongs in the scenario beside the name. */
const KIND: Record<SiteKind, string> = {
  farm: 'Farm land', store: 'Grain store', homes: 'Homes', kitchen: 'Kitchen', school: 'School', clinic: 'Clinic', creche: 'Nursery', port: 'Docks', yard: 'Railway yard', works: 'Workshop', mine: 'Mine', power: 'Power station',
  waterworks: 'Water for the fields', restoration: 'Land being restored', institute: 'Institute', office: 'Office', repairShop: 'Repair shop',
};
export const kindOf = (env: Game, site: SiteId): string => { const s = env.scenario.sites[site]!; return s.key === 'mandi' ? 'Grain market' : KIND[s.kind]; };

/** Shifts that fill the bar. Two a day for a week is more than anyone works. */
const LONG_WEEK = 14;
/** The week of each crew that works here, a mark for each shift. */
function workers(env: Game, m: Model, site: SiteId, on: string | null): VNode | null {
  const here = planned(env, m).groups.filter((g) => g.week.some((l) => l.site === site && l.kind === 'assigned')).slice(0, 3);
  return here.length === 0 ? null : h('div.workers', null, h('span.small', { 'data-t': 'week' }, 'Shifts a week for each crew'), ...here.map((g, n) =>
    press([h('span', null, groupName(env, g.id)), ...(['women', 'men'] as const).filter((sex) => g.week.some((l) => l.sex === sex && l.site === site && l.kind === 'assigned')).map((sex) =>
      h('span.weekbar', { title: SIGN_NAMES[sex] }, sign(sex), h('i', { style: `--part: ${Math.min(100, Math.round(g.weekPerCrew[sex] / 10 / LONG_WEEK))}%` }), h('b', null, fig(near(g.weekPerCrew[sex])))))],
    { id: `crew:${g.id}`, x: 0, y: 120 + n, target: { kind: 'group', group: g.id }, confirm: (mm) => openPanel(mm, { kind: 'rota', group: g.id }) }, on, { kind: 'full', goes: true })));
}

/** What the goods come to, for the line above the bar. The work and the time are on the tile itself. */
const needs = (env: Game, c: BuildRow['cost']): string => `Needs ${list([...c.goods.map((q) => goods(env, q.amount, q.good)), ...(c.kit ? ['the year\'s kit'] : [])])}.`;
const costs = (c: BuildRow['cost']): VNode => h('span.costs', null, h('span', { title: 'Shifts a week' }, sign('shifts'), `${fig(c.shifts)} shifts`), h('span', null, sign('round'), plural(c.rounds, 'round')));
/** The number that a building would change, as it is and as it would be. Nothing where no one number says it. */
function gain(env: Game, m: Model, what: BuildRow['what'], ground: number): VNode | null {
  const effects = what.kind === 'building' ? env.scenario.map!.buildingTypes[what.building]!.uses[0]?.effects ?? [] : [];
  for (const e of effects) {
    if (e.kind === 'loading' && e.slots >= 500) { const can = loadingOf(env.scenario, planned(env, m).works!, ground as GroundId); return becomes('freight', fig(can), fig((can + e.slots) as Fixed), 'loads'); }
    if (e.kind === 'houses') return h('span.becomes', null, sign('homes'), h('b', null, `+${fig(e.crews)}`), h('span.small', null, 'crews'));
    if (e.kind === 'relieves') return h('span.becomes', null, sign('home'), h('b', null, `\u2212${fig(e.shifts)}`), h('span.small', null, 'shifts'));
  }
  return null;
}
/** One thing that can be built: its symbol and name, what it changes, and what it costs. */
export function buildTile(env: Game, m: Model, x: BuildRow, plot: PlotId | null, ground: number, at: { x: number; y: number }, on: string | null): VNode {
  return press([h('b', null, x.name), x.against === null ? gain(env, m, x.what, ground) : h('small', null, x.against), x.against === null ? costs(x.cost) : null],
    { id: x.id, ...at, hint: x.against === null ? needs(env, x.cost) : x.note, confirm: (mm) => take(mm, env, x.what, env.cursor, plot) }, on, { sign: x.what.kind === 'building' ? buildingSign(env.scenario, x.what.building) : 'rail', kind: 'tile' });
}
const MOST_BUILDS = 2;
/** Two of what fits here. The rest and what they wait for are in the details. */
function builds(env: Game, m: Model, p: PlotDef, on: string | null): VNode | null {
  const rows = buildRows(env, m, null, p.id, p.ground).filter((x) => x.against === null);
  return rows.length === 0 ? null : h('div.tiles', null, h('span.small.costkey', { 'data-t': 'build' }, h('b', null, 'Build'), rows.length > MOST_BUILDS ? `${rows.length - MOST_BUILDS} more in Details` : null), h('div', null, ...rows.slice(0, MOST_BUILDS).map((x, n) => buildTile(env, m, x, p.id, p.ground, { x: (n % 2) * 10, y: 100 + Math.floor(n / 2) }, on))));
}

export function plotCard(env: Game, m: Model, p: PlotDef, foreign: VNode | null, on: string | null): VNode {
  const t = traffic(env, m, p.site);
  const store = storedAt(env, m, p.site);
  const top = store[0];
  const number = t && t.booked > 0 ? key(`${fig(t.can)} of ${fig(t.booked)}`, t.out ? 'loads can leave this round' : 'loads can be handled this round', repeated('freight', t.can / 1000, (t.booked - t.can) / 1000), t.can < t.booked, 'loading')
    : top ? key(top.much, `${top.name} in store`, null) : null;
  return h('div.panel.first', { key: `plot:${p.id}:first` }, head(siteSign(env.scenario, p.site), plotName(env, p.id), foreign ?? kindOf(env, p.site), number),
    flow(['Comes in', t?.ways[0] ?? []], ['In store', store], ['Goes out', t?.ways[1] ?? []]), workers(env, m, p.site, on), foreign ? null : builds(env, m, p, on), foot(on));
}

const EFFECT: Record<BuildingEffect['kind'], Sign> = { process: 'works', takesOver: 'stopped', loading: 'freight', relieves: 'care', ecology: 'water', houses: 'homes' };
export function buildingCard(env: Game, m: Model, b: BuildingState, own: boolean, foreign: VNode | null, on: string | null): VNode {
  const def = env.scenario.map!.buildingTypes[b.type]!;
  const why = b.idle === null ? null : { shut: 'It is shut.', noCrew: 'It is idle: no crew is assigned to it.', noInputs: 'It is idle: the goods it works with have not come.', comingDown: 'It is being taken down.' }[b.idle];
  const can = own && b.idle !== 'comingDown';
  const store = storedAt(env, m, b.site);
  const does = b.use === null ? [] : def.uses[b.use]!.effects;
  return h('div.panel.first', { key: `building:${b.id}:first` },
    head(buildingSign(env.scenario, b.type), def.name, foreign ?? `At the ${uncap(kindOf(env, b.site))}`, store[0] ? key(store[0].much, `${store[0].name} in store`, why ? tag('stopped', why) : tag('tick', 'Working', 'sound')) : why ? tag('stopped', why) : tag('tick', 'Working', 'sound')),
    flow(['In store', store]), does.length === 0 || store.length > 0 ? null : h('ul.does', null, ...does.map((e) => h('li', null, sign(EFFECT[e.kind]), h('span', null, effectLine(env, e))))),
    workers(env, m, b.site, on),
    can ? h('div.picks', null, h('span.small', null, 'Used for'), h('div', null, ...[...def.uses.map((u, n) => ({ use: n as number | null, word: u.name })), { use: null, word: 'Shut' }].map((u, n) => press(u.word, { id: `use:${n}`, x: n * 5, y: 110, hint: 'Change what the building is used for, or shut it.', confirm: (mm) => lay(mm, env, { type: 'setBuildingUse', building: b.id, use: u.use }) }, on, { chosen: b.use === u.use })))) : null,
    h('div.row', null, press(siteName(env, b.site), { id: 'site', x: 0, y: 130, target: { kind: 'site', site: b.site }, confirm: (mm) => select(mm, { kind: 'site', site: b.site }) }, on, { sign: siteSign(env.scenario, b.site), goes: true }),
      can ? press('Take it down', { id: 'demolish', x: 10, y: 130, hint: 'It stops working at once. Taking it down needs crews for a round.', confirm: (mm) => enterDemolish(mm, env, { kind: 'building', building: b.id }) }, on, { sign: 'down' }) : null),
    foot(on));
}
