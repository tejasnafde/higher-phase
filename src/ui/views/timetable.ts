// The timetable, drawn as a railway graph: distance runs down the page, time
// runs across it, and a train is a slanted line. Each load is one mark on it.
import { yearOf } from '../../shared/calendar';
import { FIXED_ONE, sum, wholeUnits, type Fixed } from '../../shared/fixed';
import type { PathId, ServiceId } from '../../shared/ids';
import type { OrderState, WorldState } from '../../shared/state';
import { booked, gapOf, holds, keeper, loadIn, planned, receiptIn, roundsOfYear, routeOf, serviceOf, setsTrains, waitsBehind, yearStart } from '../look';
import { go, openPanel, refuse, type Game, type Held, type Model, type Result } from '../model';
import { sign, type Sign } from '../pictograms';
import { trainSign } from '../signs';
import { focusable, h, type Focus, type VNode } from '../vnode';
import { fig, regionName, roman, seatName } from '../words';
import { askFor, asksTrains, wishOf } from '../asks';
import { askedLine } from './asks';
import { caption, cell, choice, lay, stepped } from './parts';
import { forced, setAmount } from './plan';

const W = 1232;
const LEFT = 138;
const TOP = 40;

/** Lines of stations: paths in an order in which neighbours share a station as often as they can. */
export function bandsOf(env: Game): { path: PathId; top: number; bottom: number }[] {
  const left = [...env.scenario.paths];
  const out: { path: PathId; top: number; bottom: number }[] = [];
  while (left.length > 0) {
    const last = out[out.length - 1]?.bottom;
    const at = last === undefined ? 0 : left.findIndex((p) => p.ends.includes(last as never));
    const [p] = left.splice(Math.max(0, at), 1);
    const flip = last !== undefined && p!.ends[1] === last;
    out.push({ path: p!.id, top: flip ? p!.ends[1] : p!.ends[0], bottom: flip ? p!.ends[0] : p!.ends[1] });
  }
  return out;
}

/** A station's name on its line, cut short when it would run into the graph. */
const station = (name: string, y: number): VNode => h('foreignObject', { x: 0, y: y - 24, width: LEFT - 6, height: 24 }, h('p.stationname', null, name));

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

export function timetableSheet(env: Game, m: Model, on: string | null): VNode {
  const w = planned(env, m);
  const start = yearStart(env, { ...m, yearAhead: 0 });
  const rounds = roundsOfYear(env);
  const windows = env.scenario.rules.windows;
  const bands = bandsOf(env);
  // Room for the table below shrinks the graph, never the type.
  const bandH = Math.max(46, Math.min(112, Math.floor(300 / Math.max(1, bands.length))));
  const gapH = 22;
  let at = TOP;
  const placed = bands.map((b, i) => {
    const joined = i > 0 && bands[i - 1]!.bottom === b.top;
    if (i > 0 && !joined) at += gapH;
    const y0 = at; at += bandH;
    return { ...b, y0, y1: at, joined };
  });
  const H = at + 34;
  const colW = (W - LEFT) / rounds.length;
  const winW = colW / Math.max(1, windows.length);
  const svg: VNode[] = [];

  for (const i of rounds) {
    const x = LEFT + i * colW;
    if (start + i === env.state.clock.round) svg.push(h('rect.nowband', { x, y: 0, width: colW, height: H - 34 }));
    svg.push(h('text.roundname', { x: x + 6, y: 19 }, roman(i + 1)));
    windows.forEach((name, n) => {
      svg.push(h('line', { class: n === 0 ? 'rule heavy' : 'rule', x1: x + n * winW, x2: x + n * winW, y1: n === 0 ? 0 : 24, y2: H - 34 }));
      svg.push(h('text.window', { x: x + n * winW + 4, y: 35 }, name));
    });
  }
  svg.push(h('line.rule.heavy', { x1: W, x2: W, y1: 0, y2: H - 34 }));
  for (const b of placed) {
    if (!b.joined) svg.push(h('line.station', { x1: 0, x2: W, y1: b.y0, y2: b.y0 }), station(regionName(env, b.top), b.y0));
    svg.push(h('line.station', { x1: 0, x2: W, y1: b.y1, y2: b.y1 }), station(regionName(env, b.bottom), b.y1));
    svg.push(h('text.pathname', { x: 0, y: (b.y0 + b.y1) / 2 }, env.scenario.paths[b.path]!.name));
    for (const i of rounds) {
      const k = booked(env, w, b.path, start, i);
      const over = k.slots > k.openSlots || k.seats > k.openSeats;
      if (over) {
        svg.push(h('text.over', { x: LEFT + (i + 1) * colW - 4, y: b.y1 - 5, 'text-anchor': 'end' },
          k.slots > k.openSlots ? `${fig(k.slots)} loads for ${fig(k.openSlots)} slots` : `${fig(k.seats)} parties for ${fig(k.openSeats)} seat${k.openSeats === FIXED_ONE ? '' : 's'}`));
      }
    }
  }

  // Trains.
  for (const s of env.scenario.services) {
    const now = w.services[s.id]!;
    const same = env.scenario.services.filter((x) => w.services[x.id]!.window === now.window);
    const lane = same.findIndex((x) => x.id === s.id) - (same.length - 1) / 2;
    const orders = w.orders.filter((o) => serviceOf(o) === s.id);
    for (const i of rounds) {
      const x0 = LEFT + i * colW + now.window * winW;
      const inner = winW - 16;
      const route = routeOf(env, w, s.id);
      const each = inner / route.length;
      const wait = waitsBehind(env, w, s.id, start, i);
      const receipt = orders.map((o) => receiptIn(env.state, o.id, start + i)).find((r) => r && gapOf(r) > 0);
      let from: number = s.from;
      let prev: { x: number; y: number } | null = null;
      route.forEach((path, k) => {
        const b = placed.find((p) => p.path === path)!;
        const down = b.top === from;
        const xa = x0 + 8 + k * each + lane * 7;
        const xb = xa + each;
        const ya = down ? b.y0 : b.y1;
        const yb = down ? b.y1 : b.y0;
        if (prev && Math.abs(prev.y - ya) > 1) svg.push(h('line.change', { x1: prev.x, x2: xa, y1: prev.y, y2: ya, class: now.runs ? '' : 'idle' }));
        const loads = orders.map((o) => ({ o, l: loadIn(env, o, start, i) })).filter(({ l }) => l.slots > 0 || l.seats > 0);
        const red = loads.some(({ o }) => forced(o));
        svg.push(h('line.train', { x1: xa, y1: ya, x2: xb, y2: yb, class: `${now.runs ? '' : 'idle'} ${loads.length === 0 ? 'empty' : ''} ${red ? 'forced' : ''}` }));
        // Wagons ride on the first stretch that is theirs alone to show; people ride on the last.
        if (k === (loads.some(({ l }) => l.slots > 0) || (loads.length === 0 && s.freightSlots > 0) ? 0 : route.length - 1)) {
          svg.push(...loadMarks(env, m, w, s.id, orders, start, i, { xa, ya, xb, yb }, on));
        }
        if (wait && wait.path === path) svg.push(h('path.wait', { d: `M${xa} ${ya - 9} h${Math.min(winW * 1.4, W - xa - 4)}` }), h('text.waitname', { x: xa + 4, y: ya - 16 }, 'last load waits a round'));
        if (receipt && k === route.length - 1) svg.push(h('circle.gap', { cx: xb, cy: yb, r: 6 }));
        prev = { x: xb, y: yb };
        from = down ? b.bottom : b.top;
      });
    }
  }
  svg.push(...legend(H));

  const held = m.held;
  // With a wagon in the hand the whole width of a round takes it, so a pointer need not find the train.
  const carried = held && w.orders.find((o) => o.id === held.order);
  if (carried) for (const i of rounds) if (holds(carried, start + i)) svg.push(h('rect.landing', { x: LEFT + i * colW, y: 0, width: colW, height: H - 30, 'data-f': `load:${carried.id}:${i}` }));
  return h('section.sheet.timetable', { key: 'timetable' },
    caption(`Timetable of year ${yearOf(env.scenario.length, start)}`, held
      ? held.over === null ? 'The load is off the timetable. Put it down to leave it off.' : `One load of round ${roman(held.from + 1)}, over round ${roman(held.over + 1)}.`
      : 'Each slanted line is a train. Each mark on it is one load. Pick a load up to move it to another round.', !held && !setsTrains(env) ? `${seatName(env, keeper(env))} sets when trains leave and which goes first.${asksTrains(env) ? ' A change you make in the table below is sent to it as a request.' : ''}` : null),
    h('svg', { viewBox: `0 0 ${W} ${H}`, class: 'graph', role: 'img', 'aria-label': 'Train graph' }, ...svg),
    services(env, m, w, start, on));
}

/** The marks on a train, one cell for each order and round, and hollow ones for what the desk has taken off. */
function loadMarks(
  env: Game, m: Model, w: WorldState, service: ServiceId, orders: OrderState[], start: number, i: number,
  line: { xa: number; ya: number; xb: number; yb: number }, on: string | null,
): VNode[] {
  const dx = line.xb - line.xa;
  const dy = line.yb - line.ya;
  const length = Math.hypot(dx, dy);
  const angle = (Math.atan2(dy, dx) * 180) / Math.PI;
  const out: VNode[] = [];
  let used = 0;
  const step = Math.min(17, (length - 12) / 6);
  const place = (n: number): { x: number; y: number } => {
    const t = (11 + n * step) / length;
    return { x: line.xa + dx * t, y: line.ya + dy * t };
  };
  orders.forEach((o, n) => {
    if (!holds(o, start + i)) return;
    const t = o.terms;
    const held = m.held?.order === o.id ? m.held : null;
    const l = loadIn(env, o, start, i);
    let amount: number = t.kind === 'travel' ? l.seats : l.slots;
    if (held) amount += (held.over === i ? held.amount : 0) - (held.from === i ? held.amount : 0);
    const before = env.state.orders.find((x) => x.id === o.id);
    const wasLoad = before ? loadIn(env, before, start, i) : l;
    const was = t.kind === 'travel' ? wasLoad.seats : wasLoad.slots;
    const count = Math.ceil(amount / FIXED_ONE);
    const ghosts = Math.max(0, Math.ceil(was / FIXED_ONE) - count);
    const kids: VNode[] = [];
    for (let k = 0; k < count + ghosts; k++) {
      const p = place(used++);
      const part = k === count - 1 && amount % FIXED_ONE !== 0 ? wholeFraction(amount) : 1;
      const cls = k >= count ? 'wagon gone' : `wagon ${forced(o) ? 'forced' : ''} ${t.kind === 'travel' ? 'people' : t.kind === 'kit' ? 'kit' : ''} ${held && held.over === i && k === count - 1 ? 'held' : ''}`;
      kids.push(t.kind === 'travel'
        ? h('circle', { class: cls, cx: p.x, cy: p.y, r: 6 })
        : h('g', { transform: `translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${angle.toFixed(1)})` }, h('rect', { class: cls, x: -7, y: -5.5, width: 14 * part, height: 11 }),
          forced(o) && k < count ? h('line.notch', { x1: -5, y1: 6, x2: 5, y2: -6 }) : null));
    }
    const first = place(Math.max(0, used - count - ghosts));
    const last = place(Math.max(0, used - 1));
    const id = `load:${o.id}:${i}`;
    const focus: Focus = {
      id, x: 10 + i * 20 + w.services[service]!.window * 4, y: 100 + service * 10 + n, drag: true,
      target: { kind: 'order', order: o.id },
      hint: `${o.title}, round ${roman(i + 1)}: ${fig(amount as Fixed)}. Confirm picks one up.`,
      confirm: (mm) => pickUp(mm, env, o, i),
      inspect: (mm) => openPanel(mm, { kind: 'order', order: o.id }),
    };
    if (t.kind === 'delivery' || t.kind === 'travel') focus.adjust = (mm, k, large) => setAmount(mm, env, o, i, stepped(t.byRound[i] ?? (0 as Fixed), k, large, 1, 5));
    // The frame around the whole load is what one reaches; an empty round keeps a small one to put wagons on.
    const pad = 12;
    out.push(focusable(h('g', { class: `load cell ${on === id ? 'on' : ''}` },
      h('line.frame', { x1: first.x, y1: first.y, x2: last.x + 0.01, y2: last.y, 'stroke-width': pad * 2 }), ...kids), focus));
    used += 0.6;
  });
  return out;
}
const wholeFraction = (v: number): number => (v - wholeUnits(v as Fixed) * FIXED_ONE) / FIXED_ONE;

function legend(H: number): VNode[] {
  const y = H - 12;
  const items: [string, VNode, number][] = [
    ['compulsory load, struck through', h('g', null, h('rect.wagon.forced', { x: 0, y: y - 9, width: 11, height: 9 }), h('line.notch', { x1: 1, y1: y, x2: 10, y2: y - 9 })), 206],
    ['load both sides signed for', h('rect.wagon', { x: 0, y: y - 9, width: 11, height: 9 }), 170],
    ['machine kit', h('rect.wagon.kit', { x: 0, y: y - 9, width: 11, height: 9 }), 100],
    ['travellers', h('circle.wagon.people', { cx: 5, cy: y - 4.5, r: 5 }), 92],
    ['removed in your draft', h('rect.wagon.gone', { x: 0, y: y - 9, width: 11, height: 9 }), 150],
    ['sent and received differ', h('circle.gap', { cx: 5, cy: y - 4.5, r: 5 }), 160],
  ];
  let x = LEFT;
  return items.map(([word, mark, width]) => {
    const g = h('g', { transform: `translate(${x} 0)` }, mark, h('text.legend', { x: 17, y }, word));
    x += width;
    return g;
  });
}

/** A choice in a row of the table: a plate inside the cell. */
const pick = (what: Sign, word: string): VNode => h('span.pick', null, sign(what), h('b', null, word));
/** The printed half: each train, its window, who goes first, and the double entry. */
function services(env: Game, m: Model, w: WorldState, start: number, on: string | null): VNode {
  const windows = env.scenario.rules.windows;
  const rounds = roundsOfYear(env);
  return h('div.scroll', null, h('table.services', null,
    h('thead', null, h('tr', null, h('th', { 'data-t': 'train' }, 'Train'), h('th', { 'data-t': 'route' }, 'From, to'), h('th', { 'data-t': 'departure' }, 'Leaves in the'), h('th', { 'data-t': 'goes-first' }, 'On a shared line'), h('th', { 'data-t': 'runs' }, 'This year'),
      ...rounds.map((i) => h('th.n.round', { class: start + i === env.state.clock.round ? 'now' : '' }, roman(i + 1))))),
    h('tbody', null, ...env.scenario.services.map((s, n) => {
      const now = w.services[s.id]!;
      const was = env.state.services[s.id]!;
      const y = 700 + n;
      const asks = asksTrains(env);
      // Whoever does not keep the timetable sees and changes here what it asks for.
      const shown = asks ? wishOf(env, m, s.id) : now;
      const base = asks ? now : was;
      const set = (mm: Model, change: { runs?: boolean; window?: number; priority?: boolean }): Result => (asks ? askFor(mm, env, s.id, { ...wishOf(env, mm, s.id), ...change })
        : lay(mm, env, { type: 'setService', service: s.id, runs: now.runs, window: now.window, priority: now.priority, ...change }));
      const line = askedLine(env, m, s.id);
      return h('tr', null,
        cell('th', null, { id: `train:${s.id}`, x: 20, y, hint: `Opens the train: its loads, its route${line === null ? '' : ', and what is requested'}.`, target: { kind: 'service', service: s.id }, confirm: (mm) => openPanel({ ...mm, selection: { kind: 'service', service: s.id } }, { kind: 'thing' }) }, on, sign(trainSign(env.scenario, s.id)), h('span', null, s.name), line === null ? null : h('small.asked', null, line)), h('td.way', null, `${regionName(env, s.from)}, ${regionName(env, s.to)}`),
        ...(!setsTrains(env) && !asks ? [h('td', null, windows[now.window] ?? ''), h('td', null, now.priority ? 'Goes first' : 'Gives way'), h('td', null, now.runs ? 'Runs' : 'Does not run')] : [cell('td.edit', { class: shown.window !== base.window ? 'changed' : '' }, {
          id: `window:${s.id}`, x: 30, y, hint: 'Two trains that leave at the same time of day on one line block each other.', target: { kind: 'service', service: s.id },
          ...choice(windows.map((_, k) => k), shown.window, (mm, window) => set(mm, { window })),
        }, on, pick('round', windows[shown.window] ?? '')),
        cell('td.edit', { class: shown.priority !== base.priority ? 'changed' : '' }, {
          id: `first:${s.id}`, x: 40, y, hint: 'When two trains leave at the same time on one line, the one that gives way delivers its last load a round late.', target: { kind: 'service', service: s.id },
          confirm: (mm) => set(mm, { priority: !shown.priority }), adjust: (mm) => set(mm, { priority: !shown.priority }),
        }, on, pick(shown.priority ? 'go' : 'stopped', shown.priority ? 'Goes first' : 'Gives way')),
        cell('td.edit', { class: shown.runs !== base.runs ? 'changed' : '' }, {
          id: `runs:${s.id}`, x: 48, y, hint: 'A train that does not run carries nothing this year.', target: { kind: 'service', service: s.id },
          confirm: (mm) => set(mm, { runs: !shown.runs }), adjust: (mm) => set(mm, { runs: !shown.runs }),
        }, on, pick(shown.runs ? 'tick' : 'pause', shown.runs ? 'Runs' : 'Does not run'))]),
        ...rounds.map((i) => {
          const orders = w.orders.filter((o) => serviceOf(o) === s.id);
          const receipts = orders.map((o) => receiptIn(env.state, o.id, start + i)).filter((r) => r !== undefined);
          if (receipts.length > 0) {
            const gap = receipts.find((r) => gapOf(r) > 0);
            const r = gap ?? receipts[0]!;
            return cell('td.double', { class: gap ? 'gap' : '' }, {
              id: `receipt:${r.id}`, x: 60 + i * 10, y, hint: gap ? 'The sender and the receiver report different amounts. Open it to see both.' : 'What was sent and what was received agree.',
              confirm: (mm) => openPanel(mm, { kind: 'receipt', receipt: r.id, group: 0 }), inspect: (mm) => openPanel(mm, { kind: 'receipt', receipt: r.id, group: 0 }),
            }, on, h('span.sent', null, fig(r.sent)), h('span.got', null, fig(r.received)));
          }
          const loads = orders.map((o) => loadIn(env, o, start, i));
          const slots = sum(loads.map((l) => l.slots));
          const seats = sum(loads.map((l) => l.seats));
          return h('td.n', { class: slots > s.freightSlots || seats > s.passengerSeats ? 'over' : '' },
            s.freightSlots > 0 ? `${fig(slots)} of ${fig(s.freightSlots)}` : '', s.freightSlots > 0 && (s.passengerSeats > 0 || seats > 0) ? ' + ' : '',
            s.passengerSeats > 0 || seats > 0 ? `${fig(seats)} of ${fig(s.passengerSeats)} seats` : '');
        }));
    }))));
}

