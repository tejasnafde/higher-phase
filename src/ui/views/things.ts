// The panel of whatever is selected on the map. Each is a table of the game cut
// down to one place, with what can be done there under it.
import type { PlanningAct, PlanningCommand } from '../../shared/commands';
import { FIXED_ZERO, sum, type Fixed } from '../../shared/fixed';
import { buildingCells, loadingOf, plotAt, stretchSlots, tightestStretch } from '../../shared/ground';
import type { BuildingId, GoodId, GroundId, LineWorkId, PathId, PlotId, ProjectId, SeatId, ServiceId, SiteId, StretchId, TrackId } from '../../shared/ids';
import type { Target } from '../../shared/view';
import type { BuildingEffect, ProjectState } from '../../shared/works';
import { loadingAt } from '../alerts';
import { placedBy } from '../desk';
import { buildRows, crewsAt, firstStep, stagesOf, trialOf } from '../ground';
import { booked, deskOf, inStore, keeper, loadIn, localRegions, planned, setsTrains, roundsOfYear, routeOf, serviceOf, stalls, thisRound, waitsBehind } from '../look';
import { closePanel, go, openPanel, type Game, type Model, type Result } from '../model';
import { enterDemolish, enterLine, enterRoute, select, take } from '../modes';
import { h, type Kid, type VNode } from '../vnode';
import {
  cap, count, crewCount, fig, goodName, goods, groupName, holderLine, linkLine, list, pathName, plotName, plural, projectName, regionName, roman, seatName, serviceName, siteName, stallLine, standingName, techniqueName, uncap,
  metres,
} from '../words';
import { menuRows } from './build';
import { statusLine } from './legend';
import { orderPanel, receiptPanel } from './panels';
import { button, caption, choice, lay, setting, stepped, swap } from './parts';
import { reserveRow, runRow } from './plan';
import { rotaPanel, tooLong } from './weeks';
import { shutBy, shutFor } from '../outlook';

const close = (on: string | null): VNode => button('Close', { id: 'close', x: 0, y: 95, confirm: closePanel }, on);
const goTo = (word: Kid, id: string, y: number, t: Target, on: string | null, small?: Kid): VNode => button([h('span', null, word), small ? h('small', null, small) : null], { id, x: 0, y, target: t, confirm: (m) => select(m, t) }, on, 'line');
/** Which council decides, when it is not this one. */
const foreign = (env: Game, seat: SeatId): VNode | null => (seat === env.seat ? null : h('p.foreign', null, `${seatName(env, seat)} decides here.`));

/** What a building does, as a count and never as a bonus. */
export function effectLine(env: Game, e: BuildingEffect): string {
  switch (e.kind) {
    case 'process': return `${fig(e.runs)} runs a round of "${uncap(env.scenario.processes[e.process]!.name)}"`;
    case 'takesOver': return `Ends "${uncap(env.scenario.processes[e.process]!.name)}"`;
    case 'loading': return `${fig(e.slots)} more loads a round can be put on trains or taken off`;
    case 'relieves': return `${fig(e.shifts)} shifts a week of ${e.work === 'care' ? 'care' : 'housework'} fewer for those who live near`;
    case 'ecology': return `${env.scenario.stocks[e.stock]!.name.split(',')[0]}: ${fig(e.amount)} ${env.scenario.stocks[e.stock]!.unit} a round`;
    case 'houses': return `Room for ${crewCount(e.crews)}`;
  }
}

function site(env: Game, m: Model, id: SiteId, on: string | null): VNode {
  const w = planned(env, m);
  const s = env.scenario.sites[id]!;
  const runs = w.planned.runs.filter((r) => r.site === id);
  const stock = (w.reported.stock[id] ?? []).filter((q) => q.amount > 0);
  const crews = w.groups.flatMap((g) => (['women', 'men'] as const).map((sex) => ({ g: g.id, sex, shifts: sum(g.week.filter((l) => l.sex === sex && l.site === id && l.kind === 'assigned').map((l) => l.shifts)) }))).filter((c) => c.shifts > 0);
  const ground = env.scenario.map?.grounds.find((g) => g.region === s.region);
  const main = env.scenario.seats.some((x) => x.firstSite === id);
  const plots = env.scenario.map?.plots.filter((p) => p.site === id) ?? [];
  const orders = main ? w.orders.filter((o) => o.status !== 'ended' && 'from' in o.terms && (o.terms.from === s.region || o.terms.to === s.region)) : [];
  let y = 0;
  return h('div.panel.thing', { key: `site:${id}` }, caption(s.name, regionName(env, s.region)), foreign(env, env.state.regions[s.region]!.seat),
    stock.length > 0 || s.reserves.length > 0 ? h('p', null, 'In store: ', stock.length === 0 ? 'nothing' : list(stock.map((q) => goods(env, q.amount, q.good))), '.') : null,
    runs.length > 0 || w.sites[id]!.reserves.length > 0 ? h('table.kind', null, h('thead', null, h('tr', null, h('th', { colspan: 5 }, 'Work, in runs a round'), ...roundsOfYear(env).map((i) => h('th.n.round', { class: i === thisRound(env) ? 'now' : '' }, roman(i + 1))), h('th.n', null, 'Year'), h('th', null, ''))),
      h('tbody', null, ...w.sites[id]!.reserves.map((r) => reserveRow(env, m, id, r, y++, on)), ...runs.map((r) => runRow(env, r.site, r.process, r.byRound, y++, on)))) : null,
    crews.length > 0 ? h('h4', null, 'Who works here') : null,
    ...crews.map((c) => button([h('span', null, `${groupName(env, c.g)}, ${c.sex}`), h('b', null, `${fig(c.shifts)} shifts`)], { id: `crew:${c.g}:${c.sex}`, x: 0, y: y++, hint: 'Open this group\'s week.', target: { kind: 'group', group: c.g }, confirm: (mm) => openPanel(mm, { kind: 'rota', group: c.g }) }, on, 'line')),
    ground && main && w.works ? button([h('span', null, 'Loading and unloading'), h('b', null, `${fig(loadingOf(env.scenario, w.works, ground.id))} loads a round`)], { id: 'loading', x: 0, y: y++, hint: 'What is booked against what can be handled.', confirm: (mm) => openPanel(mm, { kind: 'loading', ground: ground.id }) }, on, 'line') : null,
    ...orders.map((o) => button([h('span', null, o.title), h('small', null, o.basis === 'compulsory' ? 'compulsory' : '')], { id: `order:${o.id}`, x: 0, y: y++, target: { kind: 'order', order: o.id }, hint: 'Open the order.', confirm: (mm) => openPanel(mm, { kind: 'order', order: o.id }) }, on, 'line')),
    plots.length > 0 ? h('h4', null, 'Its ground') : null, ...plots.map((p) => goTo(p.name, `plot:${p.id}`, y++, { kind: 'plot', plot: p.id }, on, `${metres(env, p.w, p.ground)} by ${metres(env, p.d, p.ground)}`)),
    s.kitSlots > 0 && s.techniques.some((t) => env.scenario.techniques[t]!.kits.count > 0) ? h('h4', null, 'What a kit would do here') : null,
    ...(s.kitSlots > 0 ? s.techniques.filter((t) => env.scenario.techniques[t]!.kits.count > 0) : []).map((t) => button(techniqueName(env, t), { id: `card:${t}`, x: 0, y: y++, confirm: (mm) => openPanel(mm, { kind: 'technique', order: null, site: id, technique: t }) }, on, 'line')),
    close(on));
}

function building(env: Game, m: Model, id: BuildingId, on: string | null): VNode {
  const w = planned(env, m);
  const b = w.works?.buildings.find((x) => x.id === id);
  if (!b) return h('div.panel.thing', { key: 'gone' }, caption('It has been taken down'), close(on));
  const def = env.scenario.map!.buildingTypes[b.type]!;
  const cells = buildingCells(def, b.spot);
  const plot = plotAt(env.scenario, b.spot.ground, cells[0]!.x, cells[0]!.y);
  const seat = w.regions[env.scenario.sites[b.site]!.region]!.seat;
  const own = seat === env.seat;
  const uses: (number | null)[] = [...def.uses.map((_, n) => n), null];
  return h('div.panel.thing', { key: `building:${id}` }, caption(def.name, plot?.name), foreign(env, seat), h('p', null, def.note),
    b.idle ? h('p.warn', null, { shut: 'It is shut.', noCrew: 'It stands idle: nobody works it.', noInputs: 'It stands idle: there is nothing to work with.', comingDown: 'It is being taken down.' }[b.idle]) : null,
    own && b.idle !== 'comingDown' ? setting('Used for', b.use === null ? 'Shut' : def.uses[b.use]!.name, { id: 'use', x: 0, y: 0, hint: 'A building can be put to another use, or shut.', ...choice(uses, b.use, (mm, use) => lay(mm, env, { type: 'setBuildingUse', building: id, use })) }, on) : h('p', null, b.use === null ? 'Shut' : def.uses[b.use]!.name),
    b.use === null ? null : h('ul.does', null, ...def.uses[b.use]!.effects.map((e) => h('li', null, effectLine(env, e)))),
    goTo(siteName(env, b.site), 'site', 2, { kind: 'site', site: b.site }, on, 'who works it, and what is in store'),
    own && b.idle !== 'comingDown' ? button('Take it down', { id: 'demolish', x: 0, y: 3, hint: 'It stops work at once, and taking down takes crews.', confirm: (mm) => enterDemolish(mm, env, { kind: 'building', building: id }) }, on) : null, close(on));
}

function track(env: Game, m: Model, id: TrackId, on: string | null): VNode {
  const t = planned(env, m).works?.tracks.find((x) => x.id === id);
  if (!t) return h('div.panel.thing', { key: 'gone' }, caption('It has been lifted'), close(on));
  const def = env.scenario.map!.lineWorks[t.work]!;
  const own = localRegions(env).includes(env.scenario.map!.grounds[t.spot.ground]!.region);
  return h('div.panel.thing', { key: `track:${id}` }, caption(def.name, `${metres(env, t.spot.length, t.spot.ground)} long`), h('p', null, def.note), def.loading > 0 ? h('p', null, `${fig(def.loading)} more loads a round can be loaded here.`) : null,
    own ? button('Lift it', { id: 'demolish', x: 0, y: 0, confirm: (mm) => enterDemolish(mm, env, { kind: 'track', track: id }) }, on) : null, close(on));
}

/** Changes a command that lies on the desk, in its place, so that what was placed after it keeps its number. */
function change(m: Model, old: PlanningCommand, to: PlanningCommand | null): Result {
  const desk = deskOf(m);
  return { model: swap(m, { ...desk, commands: desk.commands.flatMap((c) => (c === old ? (to ? [to] : []) : [c])) }), sound: to ? 'move' : 'back' };
}

function project(env: Game, m: Model, id: ProjectId, on: string | null): VNode {
  const w = planned(env, m);
  const p = w.works?.projects.find((x) => x.id === id);
  if (!p) return h('div.panel.thing', { key: 'gone' }, caption('The work here has ended', 'It is finished, or it was given up. The minutes say which.'), close(on));
  const names = { ...env, state: w };
  const own = p.seat === env.seat;
  // The council that keeps the timetable has the gangs of the line, and may lend them wherever track is laid.
  const lends = !own && p.what.kind === 'line' && env.seat !== null && keeper(env) === env.seat;
  const command = placedBy(env.state, deskOf(m), id);
  const placed = command?.type === 'placeBuilding' || command?.type === 'placeLineWork' ? command : null;
  const stages = stagesOf(env, w, p.what);
  const region = env.scenario.sites[p.site]!.region;
  const card = stalls(env, m).find((c) => c.project === id || c.chain.some((l) => l.kind === 'project' && l.project === id));
  const binds = card?.chain[card.chain.length - 1];
  const asksFor = stages[Math.min(p.stage, stages.length - 1)]!;
  const wanted = sum(asksFor.shifts.map((s) => s.shifts));
  const crews = lends ? localRegions(env).flatMap((r) => crewsAt(env, m, r)) : crewsAt(env, m, region);
  const has = (group: number, sex: string): Fixed => sum(w.groups[group]!.week.filter((l) => l.project === id && l.sex === sex).map((l) => l.shifts));
  const given = sum(w.groups.flatMap((g) => g.week.filter((l) => l.project === id).map((l) => l.shifts)));
  const lent = env.scenario.groups.filter((g) => g.region !== region).map((g) => ({ g, shifts: (has(g.id, 'women') + has(g.id, 'men')) as Fixed })).filter((x) => x.shifts > 0);
  const missing = stillShort(env, m, p);
  const act = (mm: Model, a: PlanningAct, notice: string): Result => lay(mm, env, a, notice);
  let y = 0;
  const rows: Kid[] = [];
  if (own || lends) {
    if (command) rows.push(h('p.note', null, 'Only on the desk. Adopt the plan to send it.'));
    rows.push(h('h4', null, lends ? 'Lend your gangs' : 'Who builds it', h('span.count', { class: given < wanted ? 'lacks' : '' }, `${fig(given)} of ${fig(wanted)} shifts a week`)),
      ...crews.map((c) => {
        const v = has(c.group, c.sex);
        const set = (mm: Model, shifts: Fixed): Result => {
          const crew = { group: c.group, sex: c.sex, shifts };
          if (placed) return change(mm, placed, { ...placed, crews: [...placed.crews.filter((x) => x.group !== c.group || x.sex !== c.sex), ...(shifts > 0 ? [crew] : [])] });
          return command ? { model: mm } : act(mm, { type: 'assignCrews', project: id, ...crew }, 'On the desk: other crews.');
        };
        return setting(`${groupName(env, c.group)}, ${c.sex}`, [fig(v), h('small', null, `week of ${fig(c.week)}`)], {
          id: `crew:${c.group}:${c.sex}`, x: 0, y: y++, hint: 'Confirm gives them all that is still missing. Their week grows by it.', target: { kind: 'group', group: c.group },
          adjust: (mm, n, large) => set(mm, stepped(v, n, large, 1, 4)), confirm: (mm) => set(mm, (given < wanted ? v + wanted - given : 0) as Fixed),
        }, on);
      }), ...(own ? lent.map((x) => h('p.note', null, `${groupName(env, x.g.id)} give ${fig(x.shifts)} shifts.`)) : []), ...tooLong(env, w.groups, crews.filter((c) => has(c.group, c.sex) > 0).map((c) => c.group), p.readyRound));
  }
  if (own) {
    if (!command) for (const q of missing) for (const seat of helpers(env, m, q.good, p.seat)) {
      const asked = p.asks.find((a) => a.seat === seat.seat && a.good === q.good);
      rows.push(button([h('b', null, asked ? `${seatName(env, seat.seat)} has been asked for ${goods(env, asked.amount, q.good)}` : `Ask ${seatName(env, seat.seat)} for ${goods(env, q.short, q.good)}`), h('small', null, seat.stock > 0 ? `${fig(seat.stock)} in store there` : 'They make it')], {
        id: `ask:${seat.seat}:${q.good}`, x: 0, y: y++, hint: 'It shows on their map and binds nobody. The answer is an order.',
        confirm: (mm) => act(mm, { type: 'askForGoods', project: id, from: seat.seat, good: q.good, amount: asked ? FIXED_ZERO : q.short }, asked ? 'On the desk: the ask is taken back.' : `On the desk: you ask ${seatName(env, seat.seat)}.`),
      }, on, 'remedy'));
    }
    const kitOrder = needsKit(env, p) ? w.orders.find((o) => o.terms.kind === 'kit' && o.status !== 'ended' && (o.lastRound === null || o.lastRound >= env.state.clock.round)) : undefined;
    if (kitOrder) rows.push(button([h('b', null, kitOrder.title), h('small', null, kitOrder.terms.kind === 'kit' && kitOrder.terms.project === id ? 'It comes here' : kitOrder.terms.kind === 'kit' && kitOrder.terms.site !== null ? `It goes to ${siteName(env, kitOrder.terms.site)}` : 'Nobody has settled where it goes')], { id: 'kit', x: 0, y: y++, target: { kind: 'order', order: kitOrder.id }, confirm: (mm) => openPanel(mm, { kind: 'order', order: kitOrder.id }) }, on, 'remedy'));
    if (placed) rows.push(setting('Work begins', placed.start ? 'At once' : 'Later', { id: 'start', x: 0, y: y++, ...choice([true, false], placed.start, (mm, start) => change(mm, placed, { ...placed, start })) }, on));
    const more = w.works!.projects.filter((x) => env.scenario.sites[x.site]!.region === region && x.id !== id);
    if (!command && more.length > 0) rows.push(setting('Served', p.rank <= Math.min(...more.map((x) => x.rank)) ? 'before the other works here' : 'after other works here', { id: 'rank', x: 0, y: y++, hint: 'The first in the queue draws goods and crews first.', confirm: (mm) => act(mm, { type: 'rankProject', project: id, rank: Math.min(...more.map((x) => x.rank)) - 1 }, 'On the desk: this work is served first.'), adjust: (mm, n) => act(mm, { type: 'rankProject', project: id, rank: p.rank + n }, 'On the desk: another place in the queue.') }, on));
    rows.push(h('div.row', null,
      command ? null : p.status === 'surveyed' || p.status === 'paused' ? button(p.status === 'surveyed' ? 'Begin' : 'Go on', { id: 'go', x: 0, y: 40, confirm: (mm) => act(mm, { type: 'startProject', project: id }, 'On the desk: work begins.') }, on, 'strong')
        : button('Pause', { id: 'pause', x: 0, y: 40, hint: 'What was brought stays on the ground. The crews keep their rota until you move them.', confirm: (mm) => act(mm, { type: 'pauseProject', project: id }, 'On the desk: the work is paused.') }, on),
      button(command ? 'Take it off the desk' : 'Give it up', {
        id: 'cancel', x: 20, y: 40, hint: command ? 'Nothing was sent, so nothing is lost.' : 'What was brought goes back to the store. What is built in is lost.',
        confirm: (mm) => { if (command) { const r = change(mm, command, null); return { ...r, model: { ...r.model, panels: [], selection: null, notice: 'Taken off the desk.' } }; } return act(mm, { type: 'cancelProject', project: id }, 'On the desk: the work is given up.'); },
      }, on)));
  }
  return h('div.panel.thing', { key: `project:${id}` }, caption(cap(projectName(names, id)), `${siteName(env, p.site)}. ${cap(statusLine(env, p))}.`), foreign(env, p.seat),
    card && binds ? h('div.stands', null, h('p', null, binds.kind === 'project' ? cap(stallLine(env, binds.reason)) : linkLine(names, binds).what, binds.kind === 'project' ? '' : ` ${linkLine(names, binds).figure}`),
      button('Why, and what can be done', { id: 'card', x: 0, y: -1, confirm: (mm) => openPanel(mm, { kind: 'shortage', index: id, of: 'stalls' }) }, on)) : p.stalled ? h('p.warn', null, `${cap(stallLine(env, p.stalled))}.`) : null,
    h('ol.steps-of', null, ...stages.map((s, n) => h('li', { class: n < p.stage ? 'past' : n === p.stage ? 'now' : '' }, h('b', null, s.name),
      h('span', null, n < p.stage ? 'done' : n === p.stage && p.status !== 'surveyed' ? `${fig(p.done)} of ${plural(s.rounds, 'round')}` : plural(s.rounds, 'round')),
      n < p.stage ? null : h('small', null, [...s.goods.map((q) => `${goodName(env, q.good)} ${fig(Math.min(q.amount, p.delivered.find((d) => d.good === q.good)?.amount ?? 0) as Fixed)} of ${fig(q.amount)}`), ...s.shifts.map((x) => `${fig(x.shifts)} ${x.skill === null ? '' : 'trained '}shifts a week`), s.season.length > 0 ? `only in round ${list(s.season.map(roman))}` : ''].filter(Boolean).join(', '))))),
    ...p.asks.map((a) => h('p.note', null, a.seat === env.seat ? `${seatName(env, p.seat)} asks you for ${goods(env, a.amount, a.good)}. The answer is an order.` : `${seatName(env, a.seat)} has been asked for ${goods(env, a.amount, a.good)}.`)),
    ...p.asks.some((a) => a.seat === env.seat) ? [button('Offer an order', { id: 'offer', x: 0, y: 30, hint: 'A delivery in your own name.', confirm: (mm) => offerFor(mm, env, p) }, on)] : [],
    ...rows, close(on));
}
const needsKit = (env: Game, p: ProjectState): boolean => p.what.kind === 'building' && p.kit === null && env.scenario.map!.buildingTypes[p.what.type]!.kit !== null;
/** Goods that a project still has to be brought and that its district has not got. */
export function stillShort(env: Game, m: Model, p: ProjectState): { good: GoodId; short: Fixed }[] {
  const w = planned(env, m);
  const region = env.scenario.sites[p.site]!.region;
  const need = stagesOf(env, w, p.what).slice(p.stage).flatMap((s) => s.goods);
  return [...new Set(need.map((q) => q.good))].flatMap((good) => {
    const s = inStore(env, w, region, good);
    const short = sum(need.filter((q) => q.good === good).map((q) => q.amount)) - (p.delivered.find((q) => q.good === good)?.amount ?? 0) - (s.stock - s.held);
    return short > 0 ? [{ good, short: short as Fixed }] : [];
  });
}
/** Councils that hold a good or make it. */
function helpers(env: Game, m: Model, good: GoodId, not: SeatId): { seat: SeatId; stock: Fixed }[] {
  const w = planned(env, m);
  return env.scenario.seats.filter((s) => s.id !== not).map((s) => ({
    seat: s.id, stock: sum(env.scenario.regions.filter((r) => w.regions[r.id]!.seat === s.id).map((r) => inStore(env, w, r.id, good).stock)),
    makes: w.planned.runs.some((r) => w.regions[env.scenario.sites[r.site]!.region]!.seat === s.id && env.scenario.processes[r.process]!.outputs.some((o) => o.good === good)),
  })).filter((x) => x.stock > 0 || x.makes).sort((a, b) => Number(b.makes) - Number(a.makes) || b.stock - a.stock).slice(0, 2);
}
/** An order that answers an ask, on the first train that runs there. */
function offerFor(m: Model, env: Game, p: ProjectState): Result {
  const a = p.asks.find((x) => x.seat === env.seat)!;
  const to = env.scenario.sites[p.site]!.region;
  const own = localRegions(env);
  const train = env.scenario.services.find((s) => own.includes(s.from) && s.to === to && s.freightSlots > 0);
  if (!train) return { model: { ...m, notice: `No freight train runs from you to ${regionName(env, to)}.` }, sound: 'refuse' };
  const i = thisRound(env);
  return openPanel(m, { kind: 'offer', recipient: p.seat, terms: { kind: 'delivery', good: a.good, from: train.from, to: train.to, service: train.id, byRound: roundsOfYear(env).map((n) => (n === i ? a.amount : FIXED_ZERO)) } });
}

function train(env: Game, m: Model, id: ServiceId, on: string | null): VNode {
  const w = planned(env, m);
  const s = env.scenario.services[id]!;
  const now = w.services[id]!;
  const live = env.state.works?.trains.find((t) => t.service === id);
  const start = env.state.clock.round - thisRound(env);
  const i = thisRound(env);
  // A train held behind nobody waits for a closed line to open.
  const behind = live?.status === 'held' ? live.behind : waitsBehind(env, w, id, start, i)?.behind ?? null;
  const orders = w.orders.filter((o) => serviceOf(o) === id && roundsOfYear(env).some((n) => { const l = loadIn(env, o, start, n); return l.slots > 0 || l.seats > 0; }));
  const set = (mm: Model, to: Partial<typeof now>): Result => lay(mm, env, { type: 'setService', service: id, runs: now.runs, window: now.window, priority: now.priority, ...to });
  const held = live?.status === 'held' && live.behind === null;
  const shut = held ? shutFor(env, id) : null;
  const status = live ? { standing: 'It waits for its window.', loading: 'It is being loaded.', running: 'It is on its way.', held: 'It is held at a signal.', unloading: 'It is being unloaded.', arrived: 'It has come in.' }[live.status] : null;
  const windows = env.scenario.rules.windows;
  return h('div.panel.thing', { key: `service:${id}` }, caption(s.name, `${regionName(env, s.from)} to ${regionName(env, s.to)}. ${status ?? ''}`),
    held ? h('p.warn', null, `It waits for the line to open${shut === null ? '' : ` between ${env.scenario.map!.stretches[shut.stretch]!.name}. ${shut.by}`}.`) : null,
    behind !== null ? h('p.warn', null, live?.status === 'held' ? `It stands behind ${serviceName(env, behind)}.` : `This round it would wait behind ${serviceName(env, behind)}.`) : null,
    live && live.loads.length > 0 ? h('p', null, `On board: ${list(live.loads.map((l) => goods(env, l.amount, l.good)))}.`) : null,
    ...orders.map((o, n) => { const l = loadIn(env, o, start, i); return button([h('span', null, o.title), h('b', null, l.slots > 0 ? `${fig(l.slots)} loads now` : l.seats > 0 ? `${fig(l.seats)} seats now` : 'nothing now')], { id: `order:${o.id}`, x: 0, y: n, target: { kind: 'order', order: o.id }, confirm: (mm) => openPanel(mm, { kind: 'order', order: o.id }) }, on, 'line'); }),
    orders.length === 0 ? h('p', null, 'No order uses it this year.') : null,
    h('p', null, `Room for ${s.freightSlots > 0 ? plural(s.freightSlots / 1000, 'load') : ''}${s.freightSlots > 0 && s.passengerSeats > 0 ? ' and ' : ''}${s.passengerSeats > 0 ? plural(s.passengerSeats / 1000, 'party', 'parties') : ''}.`),
    ...(setsTrains(env) ? [setting('Window', windows[now.window] ?? '', { id: 'window', x: 0, y: 20, hint: 'Trains that share a line and a window get in each other\'s way.', ...choice(windows.map((_, k) => k), now.window, (mm, window) => set(mm, { window })) }, on),
    setting('On a shared line', now.priority ? 'Goes first' : 'Gives way', { id: 'first', x: 0, y: 21, ...choice([true, false], now.priority, (mm, priority) => set(mm, { priority })) }, on),
    setting('This year', now.runs ? 'Runs' : 'Stands', { id: 'runs', x: 0, y: 22, ...choice([true, false], now.runs, (mm, runs) => set(mm, { runs })) }, on)]
      : [h('p.foreign', null, `${seatName(env, keeper(env))} sets when it runs.`), h('p', null, now.runs ? `${windows[now.window] ?? ''}. It ${now.priority ? 'goes first' : 'gives way'} on a shared line.` : 'It stands this year.')]),
    h('p', null, `By ${list(routeOf(env, w, id).map((p) => pathName(env, p)))}.`),
    setsTrains(env) ? button('Send it another way', { id: 'route', x: 0, y: 23, hint: 'Choose its lines on the map.', confirm: (mm) => enterRoute(mm, env, id) }, on) : null, close(on));
}

/** Trains of a path in a line each: what they carry over it, round by round. */
function pathRows(env: Game, m: Model, path: PathId): VNode {
  const w = planned(env, m);
  const start = env.state.clock.round - thisRound(env);
  const trains = env.scenario.services.filter((s) => w.services[s.id]!.runs && routeOf(env, w, s.id).includes(path));
  return h('table.kind', null, h('thead', null, h('tr', null, h('th', null, 'Loads'), ...roundsOfYear(env).map((i) => h('th.n.round', { class: i === thisRound(env) ? 'now' : '' }, roman(i + 1))))),
    h('tbody', null, ...trains.map((s) => h('tr', null, h('th', null, s.name), ...roundsOfYear(env).map((i) => h('td.n', null, fig(sum(w.orders.filter((o) => serviceOf(o) === s.id).map((o) => loadIn(env, o, start, i).slots))))))),
      h('tr.good', null, h('th', null, 'Booked, of what can pass'), ...roundsOfYear(env).map((i) => { const b = booked(env, w, path, start, i); return h('td.n', { class: b.slots > b.openSlots ? 'over' : '' }, `${fig(b.slots)}/${fig(b.openSlots)}`); }))));
}

function stretch(env: Game, m: Model, id: StretchId, on: string | null): VNode {
  const w = planned(env, m);
  const def = env.scenario.map!.stretches[id]!;
  const now = w.works!.stretches[id]!;
  const tight = tightestStretch(env.scenario, w.works!.stretches, def.path);
  const slots = stretchSlots(def, now);
  const own = localRegions(env).includes(env.scenario.sites[def.site]!.region);
  const { lineWorks } = env.scenario.map!;
  const works = lineWorks.filter((x) => x.kind === 'loop' || x.kind === 'secondTrack');
  const mends = lineWorks.find((x) => x.kind === 'repair');
  const here = w.works!.projects.filter((p) => p.what.kind === 'line' && p.what.place.kind === 'stretch' && p.what.place.stretch === id);
  const isMend = (p: ProjectState): boolean => p.what.kind === 'line' && p.what.work === mends?.id;
  const mending = here.find(isMend);
  const busy = here.find((p) => !isMend(p));
  const shut = shutBy(env, id);
  return h('div.panel.thing', { key: `stretch:${id}` }, caption(def.name, `${pathName(env, def.path)}${def.km === null ? '' : `, ${def.km} km`}`),
    now.damage ? h('p.warn', null, `It is damaged. ${fig(now.damage)} loads a round are lost until gangs repair it.`) : null,
    shut === null ? null : h('p.warn', null, `Nothing passes now. ${shut}.`),
    now.damage && own && !mending && mends ? button('Send the gangs', { id: 'mend', x: 0, y: -1, hint: mends.note, confirm: (mm) => sendGangs(mm, env, mends.id, id) }, on, 'strong') : null,
    mending ? goTo('The gangs are on it', 'mending', -1, { kind: 'project', project: mending.id }, on, statusLine(env, mending)) : null,
    h('p', null, `${now.tracks === 2 ? 'Two tracks' : now.loops === 0 ? 'One track, and no place to pass' : `One track, ${plural(now.loops, 'passing loop')}`}. ${fig(slots)} ${slots === 1000 ? 'load' : 'loads'} a round.`),
    h('p', { class: tight?.stretch === id ? 'warn' : '' }, tight?.stretch === id ? 'This is the tightest stretch. It sets what the whole line can carry.' : `The line is tighter between ${env.scenario.map!.stretches[tight!.stretch]!.name}. More room here helps nobody yet.`),
    pathRows(env, m, def.path),
    busy ? goTo(cap(projectName({ ...env, state: w }, busy.id)), 'project', 0, { kind: 'project', project: busy.id }, on, statusLine(env, busy)) : null,
    ...(own && !busy && now.tracks === 1 ? works.map((x, n) => button([h('b', null, x.name), h('small', null, x.note)], { id: `line:${x.id}`, x: 0, y: 1 + n, confirm: (mm) => enterLine(mm, env, x.id, env.cursor, id) }, on, 'remedy')) : []),
    own ? null : foreign(env, w.regions[env.scenario.sites[def.site]!.region]!.seat), close(on));
}

/** The repair of a stretch, with the gang that has the shortest week put on it already. */
function sendGangs(m: Model, env: Game, work: LineWorkId, stretch: StretchId): Result {
  const what = { kind: 'line', work, place: { kind: 'stretch', stretch } } as const;
  const act = trialOf(env, m, what);
  return openPanel(m, { kind: 'place', what, start: true, crews: act.type === 'placeLineWork' ? act.crews : [] });
}

function plot(env: Game, m: Model, id: PlotId, on: string | null): VNode {
  const p = env.scenario.map!.plots[id]!;
  const w = planned(env, m);
  const seat = w.regions[env.scenario.map!.grounds[p.ground]!.region]!.seat;
  const inside = (x: number, y: number): boolean => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.d;
  const here = w.works!.buildings.filter((b) => b.spot.ground === p.ground && inside(b.spot.x, b.spot.y));
  const works = w.works!.projects.filter((x) => (x.what.kind === 'building' && x.what.spot.ground === p.ground && inside(x.what.spot.x, x.what.spot.y)) || (x.what.kind === 'line' && x.what.place.kind === 'ground' && x.what.place.spot.ground === p.ground && inside(x.what.place.spot.x, x.what.place.spot.y)));
  let y = 0;
  return h('div.panel.thing', { key: `plot:${id}` }, caption(plotName(env, id), `${holderLine(env, p.holder)}.`), foreign(env, seat),
    h('p', null, p.serves.length === 0 ? 'Nobody lives near enough to use what stands here.' : `Near enough to use it: ${list(p.serves.map((g) => uncap(groupName(env, g))))}.`),
    ...p.yields.map((x) => h('p', null, `Each ${metres(env, 1, p.ground)} square gives ${fig(x.runs)} runs of "${uncap(env.scenario.processes[x.process]!.name)}" a round. That is lost under a building.`)),
    ...here.map((b) => goTo(standingName(env, b.id), `building:${b.id}`, y++, { kind: 'building', building: b.id }, on, 'stands here')),
    ...works.map((x) => goTo(cap(projectName({ ...env, state: w }, x.id)), `project:${x.id}`, y++, { kind: 'project', project: x.id }, on, statusLine(env, x))),
    goTo(siteName(env, p.site), 'site', y++, { kind: 'site', site: p.site }, on, 'what is worked here'),
    seat === env.seat ? [h('h4', null, 'What could stand here'), ...menuRows(env, m, null, id, on, 20)] : null, close(on));
}

function region(env: Game, id: number, on: string | null): VNode {
  const r = env.scenario.regions[id]!;
  const seat = env.scenario.seats[env.state.regions[id]!.seat]!;
  return h('div.panel.thing', { key: `region:${id}` }, caption(r.name, `${seat.gives} ${seat.contradiction}`), ...env.scenario.sites.filter((s) => s.region === id).map((s, n) => goTo(s.name, `site:${s.id}`, n, { kind: 'site', site: s.id }, on)), close(on));
}

/** What a district can load against what is booked there, and the ways out. */
export function loadingPanel(env: Game, m: Model, ground: GroundId, on: string | null): VNode {
  const w = planned(env, m);
  const map = env.scenario.map!;
  const g = map.grounds[ground]!;
  const start = env.state.clock.round - thisRound(env);
  const l = loadingAt(env, g.region, start, w)!;
  const own = localRegions(env).includes(g.region);
  const total = sum(l.rounds);
  const leaves = sum(l.rounds.map((v) => Math.min(v, l.can) as Fixed));
  const orders = w.orders.filter((o) => { const s = serviceOf(o); return s !== null && o.status !== 'ended' && (env.scenario.services[s]!.from === g.region) && (o.terms.kind === 'delivery'); });
  const sidings = map.lineWorks.filter((x) => x.loading > 0);
  const types = map.buildingTypes.filter((t) => t.buildable && t.uses.some((u) => u.effects.some((e) => e.kind === 'loading')));
  const more = (id: number): Fixed => sum(map.buildingTypes[id]!.uses[0]!.effects.map((e) => (e.kind === 'loading' ? e.slots : FIXED_ZERO)));
  const reserves = own ? env.scenario.sites.filter((s) => s.region === g.region).flatMap((s) => w.sites[s.id]!.reserves.filter((r) => r.amount > 0).map((r) => ({ site: s.id, ...r }))) : [];
  let y = 0;
  const rows = buildRows(env, m, null, null, ground);
  return h('div.panel.thing', { key: `loading:${ground}` }, caption(total > leaves ? `${cap(count(total))} loads are booked, ${count(leaves)} can be handled` : 'What is booked here can be handled', `${g.name}. ${fig(l.can)} loads a round.`),
    h('table.kind', null, h('thead', null, h('tr', null, h('th', null, ''), ...roundsOfYear(env).map((i) => h('th.n.round', { class: i === thisRound(env) ? 'now' : '' }, roman(i + 1))))),
      h('tbody', null, h('tr', null, h('th', null, 'Booked'), ...l.rounds.map((v) => h('td.n', { class: v > l.can ? 'over' : '' }, fig(v)))), h('tr', null, h('th', null, 'Can be handled'), ...l.rounds.map(() => h('td.n', null, fig(l.can)))))),
    own ? h('h4', null, 'What can be done') : foreign(env, w.regions[g.region]!.seat),
    ...(own ? [
      ...sidings.map((x) => button([h('b', null, x.name), h('small', null, `${fig(x.loading)} more a round`)], { id: `line:${x.id}`, x: 0, y: y++, hint: x.note, confirm: (mm) => take(mm, env, { kind: 'line', work: x.id }, env.cursor) }, on, 'remedy')),
      // What a building waits for is the step to take: choosing the remedy begins with it.
      ...types.map((t) => {
        const step = firstStep(env, m, t.id, ground);
        const against = step?.words ?? rows.find((r) => r.id === `type:${t.id}`)?.against ?? null;
        return button([h('b', null, t.name), h('small', null, `${fig(more(t.id))} more a round${against === null ? '' : `. ${against}`}`)], {
          id: `type:${t.id}`, x: 0, y: y++, hint: t.note,
          confirm: (mm) => (step?.project != null ? select(mm, { kind: 'project', project: step.project }) : take(mm, env, step?.take ?? { kind: 'building', building: t.id }, env.cursor)),
        }, on, 'remedy');
      }),
      ...orders.map((o) => button([h('b', null, o.title), h('small', null, o.giver === env.seat ? 'You may lower it, on your own word' : 'Open the order')], { id: `order:${o.id}`, x: 0, y: y++, target: { kind: 'order', order: o.id }, confirm: (mm) => openPanel(mm, { kind: 'order', order: o.id }) }, on, 'remedy')),
      ...reserves.map((r) => button([h('b', null, `Release ${goods(env, r.amount, r.good)} from ${siteName(env, r.site)}`), h('small', null, r.purpose === 'seed' ? 'Quick, but the next sowing is short of it. It does not load a wagon sooner' : 'It can be spent once')], { id: `reserve:${r.site}:${r.good}`, x: 0, y: y++, target: { kind: 'site', site: r.site }, confirm: (mm) => lay(mm, env, { type: 'setReserve', site: r.site, good: r.good, purpose: r.purpose, amount: FIXED_ZERO }, 'On the desk: the reserve is released.') }, on, 'remedy')),
    ] : []), close(on));
}

export function thingPanel(env: Game, m: Model, on: string | null): VNode {
  const t = m.selection;
  const map = env.scenario.map && env.state.works;
  switch (t?.kind) {
    case 'site': return site(env, m, t.site, on);
    case 'building': if (map) return building(env, m, t.building, on); break;
    case 'track': if (map) return track(env, m, t.track, on); break;
    case 'project': if (map) return project(env, m, t.project, on); break;
    case 'plot': if (map) return plot(env, m, t.plot, on); break;
    case 'stretch': if (map) return stretch(env, m, t.stretch, on); break;
    case 'service': return train(env, m, t.service, on);
    case 'group': return rotaPanel(env, m, t.group, on);
    case 'order': return orderPanel(env, m, t.order, on);
    case 'wagon': return receiptPanel(env, m, t.receipt, 0, on);
    case 'region': return region(env, t.region, on);
    case 'path': return h('div.panel.thing', { key: `path:${t.path}` }, caption(pathName(env, t.path)), pathRows(env, m, t.path), button('Open the timetable', { id: 'open', x: 0, y: 0, confirm: (mm) => go(mm, { screen: 'timetable', panels: [] }, 'paper') }, on), close(on));
    case 'kit': {
      const k = env.state.kits.find((x) => x.id === t.kit);
      if (!k) break;
      return h('div.panel.thing', { key: `kit:${t.kit}` }, caption(env.scenario.kitTypes[k.kitType]!.name, siteName(env, k.site)),
        h('p', null, { inStore: 'In store.', moving: 'On its way.', waitingForCrew: 'It waits for a trained crew.', fitting: 'It is being fitted.', inUse: 'In use.', wornOut: 'Worn out.' }[k.status]),
        k.technique === null ? null : button(techniqueName(env, k.technique), { id: 'card', x: 0, y: 0, confirm: (mm) => openPanel(mm, { kind: 'technique', order: null, site: k.site, technique: k.technique! }) }, on, 'line'), close(on));
    }
    case 'band': if (t?.kind === 'band') { const b = env.state.bands.find((x) => x.id === t.band); if (b) return h('div.panel.thing', { key: 'band' }, caption(b.name, regionName(env, b.region)), h('p', null, `${fig(b.core)} officers, owners and paid men, and ${fig(sum(b.followers.map((f) => f.count)))} who follow them for a cause that can be settled.`), close(on)); } break;
    default: break;
  }
  return h('div.panel.thing', { key: 'none' }, caption('Nothing is here now'), close(on));
}
