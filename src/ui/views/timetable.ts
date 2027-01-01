// The trains of one round, drawn on the railway they run on: the places in a
// row, each line between them with its room as wagons, and under it every train
// over the ground it covers, with what it carries. Beside it stands the train
// that is chosen, with all that can be changed about it.
import { FIXED_ONE, type Fixed } from '../../shared/fixed';
import { tightestStretch } from '../../shared/ground';
import type { PathId, ServiceId } from '../../shared/ids';
import type { OrderState, WorldState } from '../../shared/state';
import { press, picks, tag } from '../controls';
import { booked, gapOf, holds, loadIn, planned, receiptIn, roundsOfYear, routeOf, serviceOf, shownTrain, thisRound, waitsBehind, yearStart } from '../look';
import { go, openPanel, refuse, type Game, type Held, type Model, type Result } from '../model';
import { shutBy } from '../outlook';
import { sign, type Sign } from '../pictograms';
import { orderSign, regionSign, trainSign } from '../signs';
import { h, type Focus, type Kid, type VNode } from '../vnode';
import { fig, pathName, regionName, roman, seatName, serviceName, uncap } from '../words';
import { askedLine, trainAsks, trainControls } from './asks';
import { cell, lay, stepped } from './parts';
import { forced, setAmount } from './plan';
import { part, row } from './sides';
import { trainStatus } from './things';

/** Puts a wagon down where it hangs: one load leaves one round and joins another, or stays off. */
export function putDown(m: Model, env: Game, held: Held): Result {
  const w = planned(env, m);
  const o = w.orders.find((x) => x.id === held.order);
  const model = { ...m, held: null };
  if (!o || (o.terms.kind !== 'delivery' && o.terms.kind !== 'travel')) return { model };
  if (held.over === held.from) return { model, sound: 'back' };
  if (held.over === null) return setAmount(model, env, o, held.from, (o.terms.byRound[held.from]! - held.amount) as Fixed);
  const byRound = o.terms.byRound.map((v, i) => (i === held.from ? v - held.amount : i === held.over ? v + held.amount : v) as Fixed);
  if (env.seat !== o.giver && env.seat !== o.recipient) return refuse(model, `This order is between ${seatName(env, o.giver)} and ${seatName(env, o.recipient)}.`);
  return lay(model, env, { type: 'setOrder', order: o.id, terms: { ...o.terms, byRound } });
}

/** Moves the wagon in the hand. Down takes it off the timetable, up puts it back over its round. */
export function carry(m: Model, env: Game, direction: 'up' | 'down' | 'left' | 'right'): Result {
  const held = m.held!;
  if (direction === 'down') return go(m, { held: { ...held, over: null } }, 'move');
  if (direction === 'up') return go(m, { held: { ...held, over: held.over ?? held.from } }, 'move');
  const at = (held.over ?? held.from) + (direction === 'right' ? 1 : -1);
  if (at < 0 || at >= env.scenario.length.roundsPerYear) return { model: m };
  return go(m, { held: { ...held, over: at } }, 'move');
}

export function pickUp(m: Model, env: Game, o: OrderState, i: number): Result {
  if (o.terms.kind !== 'delivery' && o.terms.kind !== 'travel') return go(m, { screen: 'kits', kit: o.id }, 'paper');
  if (env.seat !== o.giver && env.seat !== o.recipient) return refuse(m, `This order is between ${seatName(env, o.giver)} and ${seatName(env, o.recipient)}.`);
  const there = o.terms.byRound[i] ?? 0;
  if (there === 0) return refuse(m, 'This order sends nothing in this round.');
  return go(m, { held: { order: o.id, from: i, over: i, amount: Math.min(there, FIXED_ONE) as Fixed }, notice: null }, 'confirm');
}

// Where things stand.

export interface Ground { places: number[]; lines: { path: PathId; from: number; to: number; lane: number }[]; lanes: number }
/** The places in a row, so that lines are short and trains seldom turn back, the first of them least of all, and each line between two of them. A line that passes over a place, or over another line, takes the next lane. */
export function groundOf(env: Game): Ground {
  const { paths, services } = env.scenario;
  const all = [...new Set(paths.flatMap((p) => p.ends as readonly number[]))].sort((a, b) => a - b);
  const stops = services.map((s) => stopsOf(env, s.id, s.route));
  const cost = (row: readonly number[]): number => {
    const at = (r: number): number => row.indexOf(r);
    const turns = stops.reduce((n, x, s) => n + (s === 0 ? 2 : 1) * x.slice(2).filter((r, i) => (at(r) - at(x[i + 1]!)) * (at(x[i + 1]!) - at(x[i]!)) < 0).length, 0);
    return paths.reduce((n, p) => n + Math.abs(at(p.ends[0]) - at(p.ends[1])), 0) + 3 * turns;
  };
  let best: number[] = all;
  let least = cost(all);
  const turn = (done: readonly number[], left: readonly number[]): void => {
    if (left.length === 0) { const c = cost(done); if (c < least) { least = c; best = [...done]; } return; }
    for (const r of left) turn([...done, r], left.filter((x) => x !== r));
  };
  if (all.length <= 6) turn([], all);
  // The row reads from where the first train starts.
  if (services[0] && best.indexOf(services[0].from) > best.indexOf(services[0].to)) best = [...best].reverse();
  const spans = paths.map((p) => { const [a, b] = p.ends.map((r) => best.indexOf(r)) as [number, number]; return { path: p.id, from: Math.min(a, b), to: Math.max(a, b), lane: 0 }; })
    .sort((a, b) => (a.to - a.from) - (b.to - b.from) || a.path - b.path);
  spans.forEach((s, n) => { while (spans.slice(0, n).some((x) => x.lane === s.lane && x.from < s.to && s.from < x.to)) s.lane += 1; });
  return { places: best, lines: spans, lanes: Math.max(0, ...spans.map((s) => s.lane)) + 1 };
}
/** The places a train comes to, in order. */
function stopsOf(env: Game, service: ServiceId, route: readonly PathId[]): number[] {
  const out: number[] = [env.scenario.services[service]!.from];
  for (const p of route) { const { ends } = env.scenario.paths[p]!; out.push(ends[0] === out[out.length - 1] ? ends[1] : ends[0]); }
  return out;
}
/** How far across the picture a place stands, in hundredths. */
const across = (g: Ground, at: number): number => 8 + (84 * at) / Math.max(1, g.places.length - 1);

/** The plan with the load in the hand where it hangs, so that the picture shows what putting it down would do. */
function withHeld(w: WorldState, held: Held | null): WorldState {
  if (!held || held.over === held.from) return w;
  return { ...w, orders: w.orders.map((o) => (o.id !== held.order || (o.terms.kind !== 'delivery' && o.terms.kind !== 'travel') ? o
    : { ...o, terms: { ...o.terms, byRound: o.terms.byRound.map((v, i) => (i === held.from ? v - held.amount : i === held.over ? v + held.amount : v) as Fixed) } })) };
}

// The sheet.

export function timetableSheet(env: Game, m: Model, on: string | null): VNode {
  const now = thisRound(env);
  const start = yearStart(env, { ...m, yearAhead: 0 });
  const w = withHeld(planned(env, m), m.held);
  const i = m.held ? m.held.over ?? m.held.from : m.trainRound ?? now;
  const ground = groundOf(env);
  const id = shownTrain(env, m);
  const tooFull = (n: number): boolean => env.scenario.paths.some((p) => { const b = booked(env, w, p.id, start, n); return b.slots > b.openSlots || b.seats > b.openSeats; });
  return h('section.sheet.timetable', { key: 'timetable' },
    h('header.trainhead', null, h('h2', null, `Trains in round ${roman(i + 1)}`),
      picks(null, roundsOfYear(env).map((n) => ({
        value: n, sign: tooFull(n) ? 'warn' as const : null, word: n === now ? [h('b', null, roman(n + 1)), h('small', null, 'now')] : h('b', null, roman(n + 1)),
        hint: tooFull(n) ? 'More is booked on a line in this round than can pass.' : 'Shows the trains of this round.',
      })), i, { id: 'when', x: 0, y: 100 }, (mm, n) => go(mm, { trainRound: n === now ? null : n }, 'move'), on)),
    h('div.trains', null,
      h('div.overland', null,
        network(env, w, ground, start, i, on),
        h('div.runs', null, h('div.guides', { 'aria-hidden': 'true' }, ...ground.places.map((_, n) => h('i', { style: `left: ${across(ground, n)}%` }))),
          ...env.scenario.services.map((s, n) => trainRow(env, m, w, ground, s.id, start, i, n, s.id === id, on)))),
      card(env, m, w, id, start, i, on)));
}

/** The places and the lines between them, each with its room in this round. */
function network(env: Game, w: WorldState, g: Ground, start: number, i: number, on: string | null): VNode {
  const from = (p: PathId) => booked(env, env.state, p, start, i);
  return h('div.network', { style: `--lanes: ${g.lanes}` }, ...g.lines.map(({ path, from: a, to: b, lane }) => {
    const k = booked(env, w, path, start, i);
    const was = from(path);
    const over = k.slots > k.openSlots;
    const full = k.openSlots > 0 && k.slots >= k.openSlots;
    const people = k.seats > k.openSeats;
    const map = env.scenario.map;
    const shut = i === thisRound(env) ? map?.stretches.filter((s) => s.path === path).map((s) => shutBy(env, s.id)).find((x) => x !== null) ?? null : null;
    const narrow = env.state.works ? tightestStretch(env.scenario, env.state.works.stretches, path) : null;
    const focus: Focus = {
      id: `room:${path}`, x: a * 10 + 5, y: 110 - lane,
      hint: narrow ? `${pathName(env, path)}. ${map!.stretches[narrow.stretch]!.name} is its narrowest stretch. Opens it: another track or a passing loop there lets more through.` : `${fig(k.seats)} of ${fig(k.openSeats)} seats taken on it in this round.`,
      ...(narrow ? { target: { kind: 'stretch' as const, stretch: narrow.stretch }, confirm: (mm: Model) => openPanel({ ...mm, selection: { kind: 'stretch', stretch: narrow.stretch } }, { kind: 'thing' }) } : {}),
    };
    const words: Kid[] = [
      h('small', null, pathName(env, path).split(',')[0]!),
      h('span.space', null, wagons(k.slots, k.openSlots), h('b', null, was.slots === k.slots ? null : [fig(was.slots), h('i.onward', { 'aria-label': 'becomes' })], `${fig(k.slots)} of ${fig(k.openSlots)}`)),
    ];
    // It stands on the rails, outside the plate, whose corner is cut.
    const state = shut !== null ? tag('closed', 'Closed') : over ? tag('warn', `${fig((k.slots - k.openSlots) as Fixed)} too many`) : people ? tag('warn', `${fig(k.seats)} travellers, ${fig(k.openSeats)} seat${k.openSeats === FIXED_ONE ? '' : 's'}`) : full ? tag('warn', 'Full') : null;
    const attrs = { class: full || people || shut !== null ? 'nomore' : null, style: `left: ${across(g, a)}%; width: ${across(g, b) - across(g, a)}%; --lane: ${lane}` };
    return h('div.reach', attrs, h('i.rails', { 'aria-hidden': 'true' }), narrow ? cell('div.press.go.lineroom', { role: 'button' }, focus, on, ...words) : cell('div.lineroom', null, focus, on, ...words), state);
  }), ...g.places.map((r, n) => h('div.town', { style: `left: ${across(g, n)}%` }, h('i', { 'aria-hidden': 'true' }), h('b', null, sign(regionSign(env.scenario, w, r)), regionName(env, r as never)))));
}
/** Room on a line: a wagon for each load that can pass, dark where it is taken, and those too many after them. */
function wagons(used: Fixed, open: Fixed): VNode | null {
  const taken = Math.ceil(used / FIXED_ONE);
  const room = Math.floor(open / FIXED_ONE);
  const all = Math.max(taken, room);
  if (all === 0 || all > 12) return null;
  return h('span.wagons', { 'aria-hidden': 'true', class: all > 6 ? 'many' : all > 3 ? 'some' : null }, ...Array.from({ length: all }, (_, n) => h('i', { class: n >= room ? 'much' : n < taken ? 'used' : 'free' }, sign('freight'))));
}

interface Cargo { sign: Sign; amount: Fixed; forced: boolean }
/** What a train carries in a round. Once it has left, what it was loaded with. */
function cargoOf(env: Game, w: WorldState, id: ServiceId, start: number, i: number): Cargo[] {
  return w.orders.filter((o) => serviceOf(o) === id).flatMap((o) => {
    const l = loadIn(env, o, start, i);
    const live = i === thisRound(env) ? env.state.works?.trains.find((t) => t.service === id) : undefined;
    const left = live && live.status !== 'standing' && live.status !== 'loading' ? live.loads.find((x) => x.order === o.id) : undefined;
    const slots = left && l.slots > 0 ? left.amount : l.slots;
    return [...(slots > 0 ? [{ sign: orderSign(env.scenario, o), amount: slots, forced: forced(o) }] : []), ...(l.seats > 0 ? [{ sign: orderSign(env.scenario, o), amount: l.seats, forced: forced(o) }] : [])];
  });
}
const freight = (c: Cargo): Kid[] => {
  const n = Math.ceil(c.amount / FIXED_ONE);
  return n > 5 ? [sign(c.sign), h('b', null, fig(c.amount))] : Array.from({ length: n }, () => sign(c.sign));
};

/** How far a train of this round has come, from 0 to 1 over its whole way. */
export function comeAlong(env: Game, id: ServiceId): number {
  const live = env.state.works?.trains.find((t) => t.service === id);
  if (!live || live.status === 'standing' || live.status === 'loading') return 0;
  if (live.status === 'unloading' || live.status === 'arrived') return 1;
  const way = routeOf(env, env.state, id);
  const k = live.path === null ? -1 : way.indexOf(live.path);
  if (k < 0) return 0;
  const stops = stopsOf(env, id, way);
  const parts = (env.scenario.map?.stretches ?? []).filter((s) => s.path === live.path).map((s) => s.id);
  if (stops[k] !== env.scenario.paths[live.path!]!.ends[0]) parts.reverse();
  const n = live.stretch === null ? 0 : Math.max(0, parts.indexOf(live.stretch));
  return Math.min(1, (k + (n + live.along / FIXED_ONE) / Math.max(1, parts.length)) / way.length);
}

/** One train: its name and hour, and its way over the ground with the train on it. */
function trainRow(env: Game, m: Model, w: WorldState, g: Ground, id: ServiceId, start: number, i: number, n: number, chosen: boolean, on: string | null): VNode {
  const s = env.scenario.services[id]!;
  const now = w.services[id]!;
  const was = env.state.services[id]!;
  const stops = stopsOf(env, id, routeOf(env, w, id)).map((r) => g.places.indexOf(r));
  const [a, b] = [Math.min(...stops), Math.max(...stops)];
  const back = stops[stops.length - 1]! < stops[0]!;
  const load = cargoOf(env, w, id, start, i);
  const wait = waitsBehind(env, w, id, start, i);
  const gap = w.orders.some((o) => serviceOf(o) === id && gapOf(receiptIn(env.state, o.id, start + i) ?? { sent: 0, received: 0, receivedLate: 0 } as never) > 0);
  const live = i === thisRound(env) ? env.state.works?.trains.find((t) => t.service === id) : undefined;
  const held = live?.status === 'held';
  // What was asked for and what was there to load, once it has left.
  const gone = live && live.status !== 'standing' && live.status !== 'loading' ? live.loads.filter((x) => (x.ordered ?? x.amount) > x.amount) : [];
  const line = askedLine(env, m, id);
  const changed = now.window !== was.window || now.priority !== was.priority || now.runs !== was.runs;
  const bad = now.runs && (held || wait !== null || gap || gone.length > 0);
  const says = !now.runs ? 'Does not run' : held ? live.behind === null ? 'Held: line closed' : `Held behind ${uncap(serviceName(env, live.behind))}` : wait ? 'Last load waits a round' : gone[0] ? `Left with ${fig(gone[0].amount)} of ${fig(gone[0].ordered!)}` : gap ? 'Some did not arrive' : `${env.scenario.rules.windows[now.window] ?? ''}${now.priority ? ', goes first' : ''}`;
  // Along the way in the order it is run, as far as the picture goes: a way that turns back is shown by its reach.
  const t = live && now.runs ? comeAlong(env, id) : 0;
  const k = Math.min(stops.length - 2, Math.floor(t * (stops.length - 1)));
  const at = stops[k]! + (stops[k + 1]! - stops[k]!) * (t * (stops.length - 1) - k);
  const share = b === a ? 0 : (at - a) / (b - a);
  return h('div.trainrow', { class: `${now.runs ? '' : 'idle'}${chosen ? ' shown' : ''}` },
    press([h('span.what', null, h('b', null, s.name), h('small', { class: bad ? 'bad' : changed ? 'changed' : null }, bad ? sign('warn') : null, line === null ? says : `${says}; ${line}`))], {
      id: `train:${id}`, x: 0, y: 120 + n, target: { kind: 'service', service: id }, hint: `${regionName(env, s.from)} to ${regionName(env, s.to)}. Shows its loads and what can be changed.`,
      confirm: (mm) => ({ model: { ...mm, selection: { kind: 'service', service: id } }, sound: 'paper' }), inspect: (mm) => openPanel({ ...mm, selection: { kind: 'service', service: id } }, { kind: 'thing' }),
    }, on, { sign: trainSign(env.scenario, id), chosen, kind: 'trainname' }),
    h('div.way', null, h('div.track', { class: back ? 'back' : null, style: `left: ${across(g, a)}%; width: ${across(g, b) - across(g, a)}%` },
      ...[...new Set(stops.slice(0, -1))].map((x) => h('i.halt', { style: `left: ${b === a ? 0 : ((x - a) / (b - a)) * 100}%` })),
      !now.runs ? null : h('span.carries', { class: `${load.length === 0 ? 'empty' : ''}${load.some((c) => c.forced) ? ' forced' : ''}${held ? ' held' : ''}`, style: `left: ${(share * 100).toFixed(1)}%; transform: translateX(-${(share * 100).toFixed(1)}%)` },
        load.length === 0 ? h('small', null, 'Empty') : load.map(freight), held ? sign('stopped') : null))));
}

// The train that is chosen.

/** Puts the cells of a part that has its own count further down the page, after those before it. */
function below(y: number, kids: Kid[]): Kid[] {
  const walk = (n: Kid): void => { if (Array.isArray(n)) n.forEach(walk); else if (n && typeof n === 'object') { const v = n as VNode; if (v.focus) v.focus = { ...v.focus, x: v.focus.x + 40, y: v.focus.y + y }; v.kids.forEach(walk); } };
  kids.forEach(walk);
  return kids;
}

function card(env: Game, m: Model, w: WorldState, id: ServiceId, start: number, i: number, on: string | null): VNode {
  const s = env.scenario.services[id]!;
  const orders = w.orders.filter((o) => serviceOf(o) === id && roundsOfYear(env).some((n) => holds(o, start + n)));
  const held = m.held;
  return h('aside.side.traincard', { key: `train:${id}` },
    h('header', null, h('h3', null, sign(trainSign(env.scenario, id)), s.name), h('p.small', null, `${regionName(env, s.from)} to ${regionName(env, s.to)}`)),
    ...(i === thisRound(env) ? trainStatus(env, m, id) : []),
    part('Loads in each round', 'load'),
    orders.length === 0 ? h('p', null, 'No order uses it this year.') : null,
    ...orders.map((o, n) => h('div.loads', null,
      row(orderSign(env.scenario, o), o.title, { id: `order:${o.id}`, x: 40, y: 200 + n * 2, target: { kind: 'order', order: o.id }, hint: 'Opens the order.', confirm: (mm) => openPanel(mm, { kind: 'order', order: o.id }) }, on, { goes: true, end: forced(o) ? tag('order', 'By order') : null }),
      h('div.four', null, ...roundsOfYear(env).map((k) => loadCell(env, m, w, o, start, k, 201 + n * 2, k === i, on))))),
    orders.some((o) => o.terms.kind !== 'kit') ? h('div.carry', { role: 'status' }, held ? [h('span', null, held.over === null ? 'One load left off' : held.over === held.from ? 'Now choose a round' : `One load from ${roman(held.from + 1)} to ${roman(held.over + 1)}`),
      press('Leave it off', { id: `load:${held.order}:off`, x: 60, y: 249, hint: 'The load is not sent this year.' }, on, { sign: 'less', kind: 'small', chosen: held.over === null })] : h('span', null, 'Press a round to pick up one load.')) : null,
    ...below(290, trainAsks(env, m, id, on)), ...below(330, trainControls(env, m, id, on)));
}

/** What an order sends in one round. A load is picked up here and put down here. */
function loadCell(env: Game, m: Model, w: WorldState, o: OrderState, start: number, i: number, y: number, shown: boolean, on: string | null): VNode {
  const name = h('small', null, roman(i + 1));
  const look = `round${shown ? ' shown' : ''}`;
  if (!holds(o, start + i)) return h('div.empty', { class: look }, name, h('b', null, '0'));
  const r = receiptIn(env.state, o.id, start + i);
  if (r) {
    const gap = gapOf(r) > 0;
    return cell('div.press.go', { role: 'button', class: `${look}${gap ? ' gap' : ''}` }, { id: `receipt:${r.id}`, x: 40 + i * 5, y, hint: gap ? 'The sender and the receiver report different amounts. Open it to see both.' : 'What was sent and what was received agree.', confirm: (mm) => openPanel(mm, { kind: 'receipt', receipt: r.id, group: 0 }), inspect: (mm) => openPanel(mm, { kind: 'receipt', receipt: r.id, group: 0 }) }, on,
      name, h('b', null, gap ? sign('warn') : null, fig(r.sent), gap ? [h('i.onward', { 'aria-label': 'arrived' }), fig(r.received)] : null));
  }
  const amount = (x: OrderState | undefined): Fixed => { const l = x ? loadIn(env, x, start, i) : { slots: 0, seats: 0 }; return (o.terms.kind === 'travel' ? l.seats : l.slots) as Fixed; };
  const now = amount(o);
  const was = amount(env.state.orders.find((x) => x.id === o.id));
  const t = o.terms;
  const held = m.held?.order === o.id ? m.held : null;
  const focus: Focus = {
    id: `load:${o.id}:${i}`, x: 40 + i * 5, y, drag: true, target: { kind: 'order', order: o.id },
    hint: t.kind === 'kit' ? `${o.title}, round ${roman(i + 1)}. Opens the kit.` : held ? `Puts the load down in round ${roman(i + 1)}.` : `${o.title}, round ${roman(i + 1)}: ${fig(now)}. Picks up one load to move it.`,
    confirm: (mm) => pickUp(mm, env, planned(env, mm).orders.find((x) => x.id === o.id)!, i), inspect: (mm) => openPanel(mm, { kind: 'order', order: o.id }),
  };
  if (t.kind === 'delivery' || t.kind === 'travel') focus.adjust = (mm, k, large) => { const real = planned(env, mm).orders.find((x) => x.id === o.id)!; return setAmount(mm, env, real, i, stepped((real.terms as typeof t).byRound[i] ?? (0 as Fixed), k, large, 1, 5)); };
  return cell('div.press', { role: 'button', class: `${look}${held?.over === i ? ' landing' : ''}${was !== now ? ' changed' : ''}` }, focus, on, name, h('b', null, was === now ? null : [fig(was), h('i.onward', { 'aria-label': 'becomes' })], fig(now)));
}
