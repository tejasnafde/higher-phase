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
import { booked, deskOf, inStore, keeper, loadIn, localRegions, planned, roundsOfYear, routeOf, serviceOf, stalls, thisRound, waitsBehind } from '../look';
import { go, openPanel, type Game, type Model, type Result } from '../model';
import { enterDemolish, enterLine, select, take } from '../modes';
import { amount, becomes, picks, press, tag } from '../controls';
import { buildingSign, giftsOf, goodSign, repeated, sign, SIGN_NAMES, siteSign, type Sign } from '../pictograms';
import { EFFECT_SIGNS, groupSign, orderSign, processSign, regionSign, trainSign } from '../signs';
import { h, type Focus, type Kid, type VNode } from '../vnode';
import {
  cap, crewCount, fig, goodName, goods, groupName, holderLine, linkLine, list, pathName, plotName, plural, projectName, regionName, roman, seatName, serviceName, siteName, stallLine, standingName, techniqueName, uncap,
  metres,
} from '../words';
import { menuRows } from './build';
import { cropChoice, harvests } from './crops';
import { spareChoice, storeStands } from './spare';
import { cropsAt } from '../../shared/forecast';
import { statusLine } from './legend';
import { orderPanel, receiptPanel } from './panels';
import { lay, stepped, swap } from './parts';
import { ends, fact, head, key, note, part, row, side, trouble } from './sides';
import { reserveRow, runRow } from './plan';
import { buildingCard, flow, kindUnder, plotCard, storedAt, workers } from './place';
import { rotaPanel, tooLong } from './weeks';
import { outlooks, shutBy, shutFor } from '../outlook';
import { stretchesOf } from '../asks';
import { roundIt, trainAsks, trainControls } from './asks';

/** Opens another place or thing of the map. */
const goTo = (what: Sign, word: Kid, id: string, y: number, t: Target, on: string | null, small?: Kid): VNode => row(what, word, { id, x: 0, y, target: t, confirm: (m) => select(m, t) }, on, { goes: true, ...(small ? { small } : {}) });
const gone = (name: string, words: string, on: string | null): VNode => side(name, 'thing', head('tick', words, '', null), ends(on));
const projectSign = (env: Game, p: ProjectState): Sign => (p.what.kind === 'building' ? buildingSign(env.scenario, p.what.type) : p.what.kind !== 'line' ? 'down' : env.scenario.map!.lineWorks[p.what.work]!.kind === 'repair' ? 'gang' : 'rail');
/** Which council decides, when it is not this one. */
const foreign = (env: Game, seat: SeatId): VNode | null => (seat === env.seat ? null : h('p.foreign', null, `${seatName(env, seat)} decides here`));

/** What a building does, as a count and never as a bonus. */
export function effectLine(env: Game, e: BuildingEffect): string {
  switch (e.kind) {
    case 'process': return `"${cap(env.scenario.processes[e.process]!.name)}", ${fig(e.runs)} times a round`;
    case 'takesOver': return `Ends "${uncap(env.scenario.processes[e.process]!.name)}"`;
    case 'loading': return `${fig(e.slots)} more loads a round can be loaded here`;
    case 'relieves': return `${fig(e.shifts)} fewer unpaid shifts of ${e.work === 'care' ? 'care' : 'housework'} a week for people nearby`;
    case 'ecology': return `${env.scenario.stocks[e.stock]!.name.split(',')[0]}: ${fig(e.amount)} ${env.scenario.stocks[e.stock]!.unit} a round`;
    case 'houses': return `Room for ${crewCount(e.crews)}`;
  }
}

function site(env: Game, m: Model, id: SiteId, on: string | null): VNode {
  const w = planned(env, m);
  const s = env.scenario.sites[id]!;
  const runs = w.planned.runs.filter((r) => r.site === id);
  const stock = storedAt(env, m, id);
  const ground = env.scenario.map?.grounds.find((g) => g.region === s.region);
  const main = env.scenario.seats.some((x) => x.firstSite === id);
  const plots = env.scenario.map?.plots.filter((p) => p.site === id) ?? [];
  const orders = main ? w.orders.filter((o) => o.status !== 'ended' && 'from' in o.terms && (o.terms.from === s.region || o.terms.to === s.region)) : [];
  const sp = env.scenario.spare;
  // The store of spare grain opens by itself: nobody opens it by hand.
  const kept = sp?.store.site === id ? [] : w.sites[id]!.reserves;
  const top = stock[0];
  const loads = ground && main && w.works ? loadingOf(env.scenario, w.works, ground.id) : null;
  let y = 0;
  return side(`site:${id}`, 'thing', head(siteSign(env.scenario, id), s.name, [[kindUnder(env, id, s.name), regionName(env, s.region)].filter((x) => x !== null).join(', '), foreign(env, env.state.regions[s.region]!.seat)],
    top ? key(top.much, `${top.name} in store`) : s.reserves.length > 0 ? key('0', 'in store') : loads !== null ? key(fig(loads), 'loads a round') : null),
    stock.length > 1 ? flow(['In store', stock]) : null,
    runs.length > 0 || kept.length > 0 ? h('table.kind', null, h('thead', null, h('tr', null, h('th', { colspan: 2, 'data-t': 'work' }, 'Work, times done'), ...roundsOfYear(env).map((i) => h('th.n.round', { class: i === thisRound(env) ? 'now' : '' }, roman(i + 1))), h('th.n', null, 'Year'), h('th', null, ''))),
      h('tbody', null, ...kept.map((r) => reserveRow(env, m, id, r, y++, on)), ...runs.map((r) => runRow(env, r.site, r.process, r.byRound, y++, on)))) : null,
    ...cropChoice(env, m, id, y++, on), ...harvests(env, id),
    ...(sp && (sp.from === id || (sp.store.site !== id && cropsAt(env.scenario, id).length > 1)) ? spareChoice(env, m, y++, on) : []), ...(sp?.store.site === id ? storeStands(env, m) : []),
    workers(env, m, id, on, Infinity, 20),
    h('div.rows', null,
      loads !== null ? row('crew', 'Loading', { id: 'loading', x: 0, y: 40, hint: 'Loads booked on trains here, against how many can be loaded.', confirm: (mm) => openPanel(mm, { kind: 'loading', ground: ground!.id }) }, on, { end: `${fig(loads)} a round`, goes: true }) : null,
      ...orders.map((o, n) => row(orderSign(env.scenario, o), o.title, { id: `order:${o.id}`, x: 0, y: 41 + n, target: { kind: 'order', order: o.id }, hint: 'Opens the order.', confirm: (mm) => openPanel(mm, { kind: 'order', order: o.id }) }, on, { end: o.basis === 'compulsory' ? tag('order', 'compulsory') : null, goes: true }))),
    plots.length > 0 ? [part('Plots', 'plot'), h('div.rows', null, ...plots.map((p, n) => goTo('works', p.name, `plot:${p.id}`, 60 + n, { kind: 'plot', plot: p.id }, on, `${metres(env, p.w, p.ground)} by ${metres(env, p.d, p.ground)}`)))] : null,
    s.kitSlots > 0 && s.techniques.some((t) => env.scenario.techniques[t]!.kits.count > 0) ? [part('What a kit would do here', 'kit-worth'), h('div.rows', null, ...s.techniques.filter((t) => env.scenario.techniques[t]!.kits.count > 0).map((t, n) => row('kit', techniqueName(env, t), { id: `card:${t}`, x: 0, y: 80 + n, confirm: (mm) => openPanel(mm, { kind: 'technique', order: null, site: id, technique: t }) }, on, { goes: true })))] : null,
    ends(on));
}

/** The first look gives way to all there is to read, in the same place, when it lies twice on the map. */
const inFull = (m: Model): boolean => m.panels[m.panels.length - 2]?.kind === 'thing';

function building(env: Game, m: Model, id: BuildingId, on: string | null): VNode {
  const w = planned(env, m);
  const b = w.works?.buildings.find((x) => x.id === id);
  if (!b) return gone('gone', 'This building has been taken down', on);
  const def = env.scenario.map!.buildingTypes[b.type]!;
  const cells = buildingCells(def, b.spot);
  const plot = plotAt(env.scenario, b.spot.ground, cells[0]!.x, cells[0]!.y);
  const seat = w.regions[env.scenario.sites[b.site]!.region]!.seat;
  const own = seat === env.seat;
  if (!inFull(m)) return buildingCard(env, m, b, own, foreign(env, seat), on);
  const why = b.idle ? { shut: 'It is shut', noCrew: 'No crew works here', noInputs: 'The goods it works with have not come', comingDown: 'It is being taken down' }[b.idle] : null;
  const can = own && b.idle !== 'comingDown';
  return side(`building:${id}`, 'thing', head(buildingSign(env.scenario, b.type), def.name, [plot?.name ?? '', foreign(env, seat)], note(why ? tag('stopped', why) : tag('tick', 'Working', 'sound'))), h('p', null, def.note),
    b.use === null ? null : h('div.rows', null, ...def.uses[b.use]!.effects.map((e) => fact(e.kind === 'process' ? processSign(env.scenario, e.process) : EFFECT_SIGNS[e.kind], effectLine(env, e)))),
    can ? picks('Used for', [...def.uses.map((u, n) => ({ value: n as number | null, word: u.name })), { value: null, word: 'Shut' }], b.use, { id: 'use', x: 0, y: 0 }, (mm, use) => lay(mm, env, { type: 'setBuildingUse', building: id, use }), on) : null,
    h('div.rows', null, goTo(siteSign(env.scenario, b.site), siteName(env, b.site), 'site', 2, { kind: 'site', site: b.site }, on, 'Crews and stores'),
      can ? row('down', 'Take it down', { id: 'demolish', x: 0, y: 3, hint: 'It stops working at once. Taking it down needs crews for a round.', confirm: (mm) => enterDemolish(mm, env, { kind: 'building', building: id }) }, on) : null), ends(on));
}

function track(env: Game, m: Model, id: TrackId, on: string | null): VNode {
  const t = planned(env, m).works?.tracks.find((x) => x.id === id);
  if (!t) return gone('gone', 'This siding has been removed', on);
  const def = env.scenario.map!.lineWorks[t.work]!;
  const { region } = env.scenario.map!.grounds[t.spot.ground]!;
  return side(`track:${id}`, 'thing', head('rail', def.name, regionName(env, region), key(metres(env, t.spot.length, t.spot.ground), 'long')), h('p', null, def.note), def.loading > 0 ? fact('freight', 'more loads a round', `+${fig(def.loading)}`) : null,
    localRegions(env).includes(region) ? h('div.rows', null, row('down', 'Remove it', { id: 'demolish', x: 0, y: 0, confirm: (mm) => enterDemolish(mm, env, { kind: 'track', track: id }) }, on)) : null, ends(on));
}

/** Changes a command that lies on the desk, in its place, so that what was placed after it keeps its number. */
function change(m: Model, old: PlanningCommand, to: PlanningCommand | null): Result {
  const desk = deskOf(m);
  return { model: swap(m, { ...desk, commands: desk.commands.flatMap((c) => (c === old ? (to ? [to] : []) : [c])) }), sound: to ? 'move' : 'back' };
}

function project(env: Game, m: Model, id: ProjectId, on: string | null): VNode {
  const w = planned(env, m);
  const p = w.works?.projects.find((x) => x.id === id);
  if (!p) return gone('gone', 'The work here has ended', on);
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
    rows.push(part(lends ? 'Lend your track crews' : 'Who builds it', null, h('span.count', { 'data-t': 'shift', class: given < wanted ? 'lacks' : '' }, sign('shifts'), `${fig(given)} of ${fig(wanted)} a week`)),
      ...crews.map((c) => {
        const v = has(c.group, c.sex);
        const set = (mm: Model, shifts: Fixed): Result => {
          const crew = { group: c.group, sex: c.sex, shifts };
          if (placed) return change(mm, placed, { ...placed, crews: [...placed.crews.filter((x) => x.group !== c.group || x.sex !== c.sex), ...(shifts > 0 ? [crew] : [])] });
          return command ? { model: mm } : act(mm, { type: 'assignCrews', project: id, ...crew }, 'In your draft: the crews are changed.');
        };
        return amount([h('b', null, groupName(env, c.group)), h('small', null, `${cap(c.sex)}, week of ${fig(c.week)}`)], fig(v), {
          id: `crew:${c.group}:${c.sex}`, x: 0, y: y++, hint: 'Confirm gives this group the missing shifts. Their week gets that much longer.', target: { kind: 'group', group: c.group },
          adjust: (mm, n, large) => set(mm, stepped(v, n, large, 1, 4)), confirm: (mm) => set(mm, (given < wanted ? v + wanted - given : 0) as Fixed),
        }, on, c.sex);
      }), ...(own ? lent.map((x) => fact(groupSign(env.scenario, x.g.id), groupName(env, x.g.id), `+${fig(x.shifts)}`)) : []), ...tooLong(env, w.groups, crews.filter((c) => has(c.group, c.sex) > 0).map((c) => c.group), p.readyRound));
  }
  if (own) {
    if (!command) for (const q of missing) for (const seat of helpers(env, m, q.good, p.seat)) {
      const asked = p.asks.find((a) => a.seat === seat.seat && a.good === q.good);
      rows.push(row(goodSign(env.scenario, q.good), asked ? `${seatName(env, seat.seat)}: asked` : `Ask ${seatName(env, seat.seat)}`, {
        id: `ask:${seat.seat}:${q.good}`, x: 0, y: y++, hint: 'They see the request and can answer with a delivery. It commits nobody.',
        confirm: (mm) => act(mm, { type: 'askForGoods', project: id, from: seat.seat, good: q.good, amount: asked ? FIXED_ZERO : q.short }, asked ? 'In your draft: the request is withdrawn.' : `In your draft: a request to ${seatName(env, seat.seat)}.`),
      }, on, { end: goods(env, asked ? asked.amount : q.short, q.good), small: seat.stock > 0 ? `It has ${fig(seat.stock)} in store` : 'It makes this' }));
    }
    const kitOrder = needsKit(env, p) ? w.orders.find((o) => o.terms.kind === 'kit' && o.status !== 'ended' && (o.lastRound === null || o.lastRound >= env.state.clock.round)) : undefined;
    if (kitOrder) rows.push(row('kit', kitOrder.title, { id: 'kit', x: 0, y: y++, target: { kind: 'order', order: kitOrder.id }, confirm: (mm) => openPanel(mm, { kind: 'order', order: kitOrder.id }) }, on, { goes: true, small: kitOrder.terms.kind === 'kit' && kitOrder.terms.project === id ? 'This kit comes here' : kitOrder.terms.kind === 'kit' && kitOrder.terms.site !== null ? `It goes to ${siteName(env, kitOrder.terms.site)}` : 'Nobody has decided where it goes' }));
    if (placed) rows.push(picks('Work begins', BEGINS, placed.start, { id: 'start', x: 0, y: y++ }, (mm, start) => change(mm, placed, { ...placed, start }), on));
    const more = w.works!.projects.filter((x) => env.scenario.sites[x.site]!.region === region && x.id !== id);
    if (!command && more.length > 0) {
      const first = p.rank <= Math.min(...more.map((x) => x.rank));
      rows.push(picks('Gets goods and crews', [{ value: true, word: 'Before the others', sign: 'go', hint: 'The project first in the queue gets goods and crews first.' }, { value: false, word: 'After them', sign: 'round' }], first, { id: 'rank', x: 0, y: y++ },
        (mm, yes) => act(mm, { type: 'rankProject', project: id, rank: yes ? Math.min(...more.map((x) => x.rank)) - 1 : Math.max(...more.map((x) => x.rank)) + 1 }, yes ? 'In your draft: this project comes first.' : 'In your draft: the others come first.'), on));
    }
    rows.push(h('div.row', null,
      command ? null : p.status === 'surveyed' || p.status === 'paused' ? press(p.status === 'surveyed' ? 'Start work' : 'Resume', { id: 'go', x: 0, y: 40, confirm: (mm) => act(mm, { type: 'startProject', project: id }, 'In your draft: work starts.') }, on, { sign: 'go' })
        : press('Pause', { id: 'pause', x: 0, y: 40, hint: 'Delivered goods stay on the site. Crews stay assigned until you move them.', confirm: (mm) => act(mm, { type: 'pauseProject', project: id }, 'In your draft: the work is paused.') }, on, { sign: 'pause' }),
      press(command ? 'Remove from draft' : 'Abandon it', {
        id: 'cancel', x: 20, y: 40, hint: command ? 'It was never sent, so nothing is lost.' : 'Unused goods go back to the store. What is built is lost.',
        confirm: (mm) => { if (command) { const r = change(mm, command, null); return { ...r, model: { ...r.model, panels: [], selection: null, notice: 'Removed from your draft.' } }; } return act(mm, { type: 'cancelProject', project: id }, 'In your draft: the work is abandoned.'); },
      }, on, { sign: 'down' })));
  }
  const at = stages[Math.min(p.stage, stages.length - 1)]!;
  const short = card && binds ? (binds.kind === 'project' ? cap(stallLine(env, binds.reason)) : `${linkLine(names, binds).what} ${linkLine(names, binds).figure}`.trim()) : p.stalled ? cap(stallLine(env, p.stalled)) : null;
  return side(`project:${id}`, 'thing', head(projectSign(env, p), cap(projectName(names, id)), [siteName(env, p.site), foreign(env, p.seat)], key(`${Math.min(p.stage + 1, stages.length)} of ${stages.length}`, at.name, null)),
    short ? h('div.row', null, tag('stopped', short), card && binds ? press('Why', { id: 'card', x: 0, y: -1, hint: 'Why, and what can be done.', confirm: (mm) => openPanel(mm, { kind: 'shortage', index: id, of: 'stalls' }) }, on, { goes: true }) : null) : fact('round', cap(statusLine(env, p))),
    command ? fact('plan', 'Only in your draft. Send it to start.') : null,
    h('ol.stages-of', null, ...stages.map((s, n) => h('li', { class: n < p.stage ? 'past' : n === p.stage ? 'now' : '' }, h('b', null, n < p.stage ? sign('tick') : String(n + 1)), h('span', null, s.name),
      n < p.stage ? null : h('span.costs', null, ...s.goods.map((q) => { const has = Math.min(q.amount, p.delivered.find((d) => d.good === q.good)?.amount ?? 0) as Fixed; return h('span', { class: has < q.amount && n === p.stage ? 'lacks' : null }, sign(goodSign(env.scenario, q.good)), `${fig(has)} of ${fig(q.amount)} ${uncap(goodName(env, q.good))}`); }),
        ...s.shifts.map((x) => h('span', null, sign(x.skill === null ? 'shifts' : 'trained'), `${fig(x.shifts)} ${x.skill === null ? '' : 'trained '}shifts a week`)), h('span', null, sign('round'), n === p.stage && p.status !== 'surveyed' ? `${fig(p.done)} of ${plural(s.rounds, 'round')}` : plural(s.rounds, 'round')), s.season.length > 0 ? h('span', null, sign('heat'), `only round ${list(s.season.map(roman))}`) : null)))),
    ...p.asks.map((a) => fact(goodSign(env.scenario, a.good), a.seat === env.seat ? `${seatName(env, p.seat)} asks you` : `${seatName(env, a.seat)} was asked`, goods(env, a.amount, a.good))),
    ...p.asks.some((a) => a.seat === env.seat) ? [row('out', 'Offer a delivery', { id: 'offer', x: 0, y: 30, hint: 'Opens a delivery from you to them, with the amount they asked for.', confirm: (mm) => offerFor(mm, env, p) }, on, { goes: true })] : [],
    ...rows, ends(on));
}
const BEGINS = [{ value: true, word: 'At once', sign: 'go' as const }, { value: false, word: 'Later', sign: 'round' as const }];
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
  if (!train) return { model: { ...m, notice: `No freight train runs from your district to ${regionName(env, to)}.` }, sound: 'refuse' };
  const i = thisRound(env);
  return openPanel(m, { kind: 'offer', recipient: p.seat, terms: { kind: 'delivery', good: a.good, from: train.from, to: train.to, service: train.id, byRound: roundsOfYear(env).map((n) => (n === i ? a.amount : FIXED_ZERO)) } });
}

/** What a train does in this round, and what is in its way. */
export function trainStatus(env: Game, m: Model, id: ServiceId): VNode[] {
  const w = planned(env, m);
  const live = env.state.works?.trains.find((t) => t.service === id);
  const i = thisRound(env);
  // A train held behind nobody waits for a closed line to open.
  const behind = live?.status === 'held' ? live.behind : waitsBehind(env, w, id, env.state.clock.round - i, i)?.behind ?? null;
  const held = live?.status === 'held' && live.behind === null;
  const shut = held ? shutFor(env, id) : null;
  const status: [Sign, string] = live ? ({ standing: ['round', 'Not left yet'], loading: ['into', 'Being loaded'], running: ['freight', 'On its way'], held: ['stopped', 'Held at a signal'], unloading: ['out', 'Being unloaded'], arrived: ['tick', 'Arrived'] } as const)[live.status] as [Sign, string] : w.services[id]!.runs ? ['round', 'Not left yet'] : ['stopped', 'Does not run'];
  return [
    held || behind !== null ? null : fact(...status),
    held ? trouble(`It waits for the line to open${shut === null ? '' : ` between ${env.scenario.map!.stretches[shut.stretch]!.name}. ${shut.by}`}.`) : null,
    behind !== null ? trouble(live?.status === 'held' ? `Waits behind ${serviceName(env, behind)}` : `Will wait behind ${serviceName(env, behind)}`) : null,
  ].filter((x) => x !== null);
}

function train(env: Game, m: Model, id: ServiceId, on: string | null): VNode {
  const w = planned(env, m);
  const s = env.scenario.services[id]!;
  const start = env.state.clock.round - thisRound(env);
  const i = thisRound(env);
  const orders = w.orders.filter((o) => serviceOf(o) === id && roundsOfYear(env).some((n) => { const l = loadIn(env, o, start, n); return l.slots > 0 || l.seats > 0; }));
  const now = orders.map((o) => loadIn(env, o, start, i));
  const loads = sum(now.map((l) => l.slots));
  const seats = sum(now.map((l) => l.seats));
  const freight = s.freightSlots > 0;
  const [used, room] = freight ? [loads, s.freightSlots] : [seats, s.passengerSeats];
  return side(`service:${id}`, 'thing', head(trainSign(env.scenario, id), s.name, `${regionName(env, s.from)} to ${regionName(env, s.to)}`, key(`${fig(used)} of ${fig(room)}`, freight ? 'loads this round' : 'seats this round', freight ? repeated('freight', used / 1000, 0) : null, used > room)),
    ...trainStatus(env, m, id),
    ...trainAsks(env, m, id, on),
    freight && s.passengerSeats > 0 ? fact('seats', 'seats this round', `${fig(seats)} of ${fig(s.passengerSeats)}`) : null,
    h('div.rows', null, ...orders.map((o, n) => { const l = now[n]!; return row(orderSign(env.scenario, o), o.title, { id: `order:${o.id}`, x: 0, y: n, target: { kind: 'order', order: o.id }, confirm: (mm) => openPanel(mm, { kind: 'order', order: o.id }) }, on, { end: l.slots > 0 ? [fig(l.slots), h('small', null, 'loads')] : l.seats > 0 ? [fig(l.seats), h('small', null, 'seats')] : h('small', null, 'not now'), goes: true }); })),
    orders.length === 0 ? h('p', null, 'No order uses it this year.') : null,
    ...trainControls(env, m, id, on), ends(on));
}

/** Trains of a path in a line each: what they carry over it, round by round. */
/** How full a line is this round. */
function lineUse(env: Game, m: Model, path: PathId): VNode {
  const i = thisRound(env);
  const b = booked(env, planned(env, m), path, env.state.clock.round - i, i);
  return key(`${fig(b.slots)} of ${fig(b.openSlots)}`, 'loads booked this round', null, b.slots > b.openSlots, 'freight');
}
function pathRows(env: Game, m: Model, path: PathId): VNode {
  const w = planned(env, m);
  const start = env.state.clock.round - thisRound(env);
  const trains = env.scenario.services.filter((s) => w.services[s.id]!.runs && routeOf(env, w, s.id).includes(path));
  return h('table.kind', null, h('thead', null, h('tr', null, h('th', { 'data-t': 'load' }, 'Loads'), ...roundsOfYear(env).map((i) => h('th.n.round', { class: i === thisRound(env) ? 'now' : '' }, roman(i + 1))))),
    h('tbody', null, ...trains.map((s) => h('tr', null, h('th', null, sign(trainSign(env.scenario, s.id)), h('span', null, s.name)), ...roundsOfYear(env).map((i) => h('td.n', null, fig(sum(w.orders.filter((o) => serviceOf(o) === s.id).map((o) => loadIn(env, o, start, i).slots))))))),
      h('tr.good', null, h('th', { 'data-t': 'freight' }, 'Booked / can pass'), ...roundsOfYear(env).map((i) => { const b = booked(env, w, path, start, i); return h('td.n', { class: b.slots > b.openSlots ? 'over' : '' }, `${fig(b.slots)}/${fig(b.openSlots)}`); }))));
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
  const start = env.state.clock.round - thisRound(env);
  const atRisk = now.damage || shut !== null || outlooks(env).some((o) => o.now.step === null && stretchesOf(o.worst.effects).includes(id)) || roundsOfYear(env).some((i) => { const b = booked(env, w, def.path, start, i); return i >= thisRound(env) && b.slots > b.openSlots; });
  const narrow = tight?.stretch === id;
  return side(`stretch:${id}`, 'thing', head('rail', def.name, [`${pathName(env, def.path)}${def.km === null ? '' : `, ${def.km} km`}`, own ? null : foreign(env, w.regions[env.scenario.sites[def.site]!.region]!.seat)], key(fig(slots), slots === 1000 ? 'load a round' : 'loads a round', null, now.damage !== undefined && now.damage > 0)),
    now.damage ? trouble(`Damaged: ${fig(now.damage)} fewer loads a round until it is repaired`) : null,
    shut === null ? null : fact('closed', `No train can pass now. ${shut}.`, null, 'warn'),
    fact('rail', now.tracks === 2 ? 'Two tracks' : now.loops === 0 ? 'One track, and nowhere for trains to pass' : `One track, ${plural(now.loops, 'passing loop')}`),
    narrow ? fact('limit', 'The narrowest stretch. It limits the whole line', null, 'warn') : fact('limit', `The narrowest stretch is ${env.scenario.map!.stretches[tight!.stretch]!.name}. Building here lets no more through`),
    pathRows(env, m, def.path),
    h('div.rows', null,
      mending ? goTo('gang', 'Track crews are repairing it', 'mending', -1, { kind: 'project', project: mending.id }, on, statusLine(env, mending)) : null,
      busy ? goTo(projectSign(env, busy), cap(projectName({ ...env, state: w }, busy.id)), 'project', 0, { kind: 'project', project: busy.id }, on, statusLine(env, busy)) : null),
    own && !busy && now.tracks === 1 ? h('div.tiles', null, h('div', null, ...works.map((x, n) => { const then = stretchSlots(def, x.kind === 'loop' ? { ...now, loops: now.loops + 1 } : { ...now, tracks: 2 }); return press([h('b', null, x.name), becomes('freight', fig(slots), fig(then), 'loads')], { id: `line:${x.id}`, x: n * 10, y: 1, hint: x.note, confirm: (mm) => enterLine(mm, env, x.id, env.cursor, id) }, on, { sign: 'rail', kind: 'tile' }); }))) : null,
    ...(atRisk ? roundIt(env, m, [id], 10, on) : []),
    ends(on, 95, now.damage && own && !mending && mends ? press('Send track crews', { id: 'mend', x: 10, y: 95, hint: mends.note, confirm: (mm) => sendGangs(mm, env, mends.id, id) }, on, { sign: 'gang', kind: 'main' }) : null));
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
  if (!inFull(m)) return plotCard(env, m, p, seat === env.seat ? null : foreign(env, seat), on);
  const inside = (x: number, y: number): boolean => x >= p.x && x < p.x + p.w && y >= p.y && y < p.y + p.d;
  const here = w.works!.buildings.filter((b) => b.spot.ground === p.ground && inside(b.spot.x, b.spot.y));
  const works = w.works!.projects.filter((x) => (x.what.kind === 'building' && x.what.spot.ground === p.ground && inside(x.what.spot.x, x.what.spot.y)) || (x.what.kind === 'line' && x.what.place.kind === 'ground' && x.what.place.spot.ground === p.ground && inside(x.what.place.spot.x, x.what.place.spot.y)));
  let y = 0;
  return side(`plot:${id}`, 'thing', head(siteSign(env.scenario, p.site), plotName(env, id), [`${holderLine(env, p.holder)}`, foreign(env, seat)], key(`${metres(env, p.w, p.ground).replace(/ m$/, '')} by ${metres(env, p.d, p.ground)}`, 'of ground')),
    p.serves.length === 0 ? h('p', null, 'Nobody lives near enough to use a building here.') : [part('Who lives near'), h('ul.without', null, ...p.serves.map((g) => h('li', null, sign(groupSign(env.scenario, g)), h('span.small', null, groupName(env, g)))))],
    ...p.yields.map((x) => fact(processSign(env.scenario, x.process), `Each ${metres(env, 1, p.ground)} square gives ${fig(x.runs)} of "${uncap(env.scenario.processes[x.process]!.name)}" a round. A building here ends that`)),
    h('div.rows', null, ...here.map((b) => goTo(buildingSign(env.scenario, b.type), standingName(env, b.id), `building:${b.id}`, y++, { kind: 'building', building: b.id }, on, 'Built here')),
      ...works.map((x) => goTo(projectSign(env, x), cap(projectName({ ...env, state: w }, x.id)), `project:${x.id}`, y++, { kind: 'project', project: x.id }, on, statusLine(env, x))),
      goTo(siteSign(env.scenario, p.site), siteName(env, p.site), 'site', y++, { kind: 'site', site: p.site }, on, 'The work done here')),
    seat === env.seat ? [part('What can be built here', 'build'), ...menuRows(env, m, null, id, on, 20)] : null, ends(on));
}

function region(env: Game, id: number, on: string | null): VNode {
  const r = env.scenario.regions[id]!;
  const seat = env.scenario.seats[env.state.regions[id]!.seat]!;
  const gifts = giftsOf(env.scenario, seat);
  return side(`region:${id}`, 'thing', head(regionSign(env.scenario, env.state, id), r.name, foreign(env, seat.id), note(...gifts.map((g) => h('span.gift', null, sign(g), SIGN_NAMES[g])))), h('p', null, `${seat.gives} ${seat.contradiction}`),
    h('div.rows', null, ...env.scenario.sites.filter((s) => s.region === id).map((s, n) => goTo(siteSign(env.scenario, s.id), s.name, `site:${s.id}`, n, { kind: 'site', site: s.id }, on, kindUnder(env, s.id, s.name) ?? undefined))), ends(on));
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
  const can = (n: number): VNode => becomes('freight', fig(l.can), fig((l.can + n) as Fixed), 'a round');
  const tile = (what: Sign, name: string, where: Kid, changes: Kid, focus: Focus): VNode => press([h('b', null, name), where ? h('small', null, where) : null, changes], { ...focus, x: (y % 2) * 10, y: Math.floor(y++ / 2) }, on, { sign: what, kind: 'tile' });
  const at = { x: 0, y: 0 };
  return side(`loading:${ground}`, 'thing', head('crew', total > leaves ? 'Too much to load' : 'All of it can be loaded', [g.name, own ? null : foreign(env, w.regions[g.region]!.seat)], key(`${fig(leaves)} of ${fig(total)}`, 'loads can leave this year', repeated('freight', leaves / 1000, (total - leaves) / 1000), total > leaves, 'loading')),
    h('table.kind', null, h('thead', null, h('tr', null, h('th', null, 'Loads'), ...roundsOfYear(env).map((i) => h('th.n.round', { class: i === thisRound(env) ? 'now' : '' }, roman(i + 1))))),
      h('tbody', null, h('tr', null, h('th', null, sign('freight'), h('span', null, 'Booked')), ...l.rounds.map((v) => h('td.n', { class: v > l.can ? 'over' : '' }, fig(v)))), h('tr', null, h('th', null, sign('crew'), h('span', null, 'Can be loaded')), ...l.rounds.map(() => h('td.n', null, fig(l.can)))))),
    own ? [part('What can be done', 'remedy'), h('div.tiles', null, h('div', null,
      ...sidings.map((x) => tile('rail', x.name, null, can(x.loading), { ...at, id: `line:${x.id}`, hint: x.note, confirm: (mm) => take(mm, env, { kind: 'line', work: x.id }, env.cursor) })),
      // What a building waits for is the step to take: choosing the remedy begins with it.
      ...types.map((t) => {
        const step = firstStep(env, m, t.id, ground);
        const against = step?.words ?? rows.find((r) => r.id === `type:${t.id}`)?.against ?? null;
        return tile(buildingSign(env.scenario, t.id), t.name, against, can(more(t.id)), {
          ...at, id: `type:${t.id}`, hint: t.note,
          confirm: (mm) => (step?.project != null ? select(mm, { kind: 'project', project: step.project }) : take(mm, env, step?.take ?? { kind: 'building', building: t.id }, env.cursor)),
        });
      }),
      ...orders.map((o) => tile(orderSign(env.scenario, o), o.title, o.giver === env.seat ? 'You can send less' : 'Open the order', null, { ...at, id: `order:${o.id}`, target: { kind: 'order', order: o.id }, confirm: (mm) => openPanel(mm, { kind: 'order', order: o.id }) })),
      ...reserves.map((r) => tile('store', 'Use the reserve', siteName(env, r.site), becomes(goodSign(env.scenario, r.good), fig(r.amount), '0', 'kept'), { ...at, id: `reserve:${r.site}:${r.good}`, hint: r.purpose === 'seed' ? 'Seed that is sent cannot be sown. It loads no train sooner.' : 'A reserve can be used once.', target: { kind: 'site', site: r.site }, confirm: (mm) => lay(mm, env, { type: 'setReserve', site: r.site, good: r.good, purpose: r.purpose, amount: FIXED_ZERO }, 'In your draft: the reserve is released.') }))))] : null, ends(on));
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
    case 'path': return side(`path:${t.path}`, 'thing', head('rail', pathName(env, t.path), 'Railway line', lineUse(env, m, t.path)), pathRows(env, m, t.path), h('div.rows', null, row('timetable', 'Open the timetable', { id: 'open', x: 0, y: 0, confirm: (mm) => go(mm, { screen: 'timetable', panels: [] }, 'paper') }, on, { goes: true })), ends(on));
    case 'kit': {
      const k = env.state.kits.find((x) => x.id === t.kit);
      if (!k) break;
      const [what, words] = ({ inStore: ['store', 'In store'], moving: ['freight', 'On its way'], waitingForCrew: ['trained', 'Waits for a trained crew'], fitting: ['fitter', 'Being fitted'], inUse: ['tick', 'In use'], wornOut: ['stopped', 'Worn out'] } as const)[k.status];
      return side(`kit:${t.kit}`, 'thing', head('kit', env.scenario.kitTypes[k.kitType]!.name, siteName(env, k.site), note(tag(what, words, k.status === 'inUse' ? 'sound' : k.status === 'wornOut' ? 'bad' : 'plain'))),
        k.technique === null ? null : h('div.rows', null, row(siteSign(env.scenario, k.site), techniqueName(env, k.technique), { id: 'card', x: 0, y: 0, confirm: (mm) => openPanel(mm, { kind: 'technique', order: null, site: k.site, technique: k.technique! }) }, on, { goes: true })), ends(on));
    }
    case 'band': if (t?.kind === 'band') { const b = env.state.bands.find((x) => x.id === t.band); if (b) return side('band', 'thing', head('warn', b.name, regionName(env, b.region), key(fig(sum([b.core, ...b.followers.map((f) => f.count)])), 'people')), h('p', null, `${fig(b.core)} officers, owners and paid men, and ${fig(sum(b.followers.map((f) => f.count)))} who follow them for a grievance that can be answered.`), ends(on)); } break;
    default: break;
  }
  return gone('none', 'Nothing is selected', on);
}
