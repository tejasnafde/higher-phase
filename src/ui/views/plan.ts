// The delegation sheet: the goods in kind, with the orders and the work under
// each one, changed where they stand.
import { inSeason, roundOfYear, yearOf } from '../../shared/calendar';
import { add, fx, sum, type Fixed } from '../../shared/fixed';
import { MAX_GOODS_ON_SHEET } from '../../shared/constants';
import type { GoodId, RegionId } from '../../shared/ids';
import type { GoodDef } from '../../shared/scenario';
import type { OrderState, WorldState } from '../../shared/state';
import {
  booked, cards, deskOf, gapOf, holds, inStore, localRegions, planned, receiptIn, roundsOfYear, seed, skilled, sown, unpaid, yearStart,
} from '../look';
import { go, openPanel, refuse, send, type Game, type Model, type Result } from '../model';
import { h, type Kid, type VNode } from '../vnode';
import { cap, fig, goodName, linkLine, list, plural, regionName, remedyLine, roman, roundName, seatName, siteName } from '../words';
import { button, cell, lay, stepped } from './parts';

/** New terms for the amounts of an order: anyone on it may ask for less, the giver alone for more. */
export function setAmount(m: Model, env: Game, o: OrderState, i: number, value: Fixed): Result {
  const t = o.terms;
  if (t.kind !== 'delivery' && t.kind !== 'travel') return refuse(m, 'This order has no amounts by round.');
  if (env.seat !== o.giver && env.seat !== o.recipient) return refuse(m, `This order is between ${seatName(env, o.giver)} and ${seatName(env, o.recipient)}.`);
  const standing = env.state.orders.find((x) => x.id === o.id)?.terms;
  const was = standing && (standing.kind === 'delivery' || standing.kind === 'travel') ? standing.byRound : t.byRound;
  const byRound = t.byRound.map((v, at) => (at === i ? value : v));
  if (env.seat !== o.giver && (sum(byRound) > sum(was))) return refuse(m, `Only ${seatName(env, o.giver)} can raise this order. You may ask for less.`);
  return lay(m, env, { type: 'setOrder', order: o.id, terms: { ...t, byRound } });
}

export function basisWord(o: OrderState): string {
  if (o.basis === 'compulsory') return 'Compulsory';
  if (o.basis === 'emergency') return 'Emergency';
  if (o.status === 'unsettled') return 'Not settled';
  if (o.status === 'suspended') return 'Suspended';
  if (o.basis === 'adopted' || o.basis === 'pledged') return cap(o.basis);
  return o.recipient === null || (o.signedBy.includes(o.giver) && o.signedBy.includes(o.recipient)) ? 'Agreed' : 'One signature';
}
export const forced = (o: OrderState): boolean => o.basis === 'compulsory' || o.basis === 'emergency';

export function planSheet(env: Game, m: Model, on: string | null): VNode {
  const w = planned(env, m);
  const regions = localRegions(env);
  const start = yearStart(env, m);
  const year = yearOf(env.scenario.length, start);
  const rows = roundsOfYear(env);
  let y = 100;
  const body: VNode[] = [];
  const shown = env.scenario.goods.filter((g) => g.onSheet).slice(0, MAX_GOODS_ON_SHEET);
  const placed = new Set<string>();

  for (const region of regions) {
    if (regions.length > 1) body.push(h('tr.region', null, h('th', { colspan: 7 + rows.length }, regionName(env, region))));
    for (const g of shown) {
      const main = goodRow(env, m, w, region, g, start, y, on);
      body.push(main); y += 1;
      for (const s of env.scenario.sites.filter((x) => x.region === region)) {
        for (const r of w.sites[s.id]!.reserves.filter((x) => x.good === g.id)) {
          const was = env.state.sites[s.id]!.reserves.find((x) => x.good === g.id && x.purpose === r.purpose)?.amount ?? 0;
          const opening = s.reserves.find((x) => x.good === g.id && x.purpose === r.purpose)?.amount ?? r.amount;
          const purpose = { seed: 'Seed', emergency: 'Emergency reserve', working: 'Working stock' }[r.purpose];
          body.push(h('tr.sub', null,
            h('th', null, `${purpose}, ${siteName(env, s.id)}`), h('td', null),
            cell('td.n.edit', { class: r.amount !== was ? 'changed' : '' }, {
              id: `reserve:${s.id}:${g.id}:${r.purpose}`, x: 20, y,
              hint: r.purpose === 'seed' ? 'Seed released now is missing from the next sowing.' : 'Zero opens the store. It can be spent once.',
              adjust: (mm, n, large) => lay(mm, env, { type: 'setReserve', site: s.id, good: g.id, purpose: r.purpose, amount: stepped(r.amount, n, large, 1, 4, 0, Math.max(opening, was)) }),
              target: { kind: 'site', site: s.id },
            }, on, fig(r.amount)), h('td', { colspan: 2 + rows.length + 1 }), h('td.standing', null, r.amount >= opening ? 'Whole' : r.purpose === 'seed' && sown(env, w, region, g.id) > 0 ? 'Sown' : 'Opened')));
          y += 1;
        }
      }
      for (const o of ordersOn(env, w, region, g.id, start)) { body.push(orderRow(env, w, region, o, start, y, on)); y += 1; }
      for (const r of w.planned.runs) {
        const key = `${r.site}:${r.process}`;
        const p = env.scenario.processes[r.process]!;
        if (env.scenario.sites[r.site]!.region !== region || placed.has(key)) continue;
        const touches = [...p.outputs, ...p.inputs].some((q) => q.good === g.id) || p.shifts.some((x) => x.skill !== null && env.scenario.skills[x.skill]?.good === g.id);
        if (!touches) continue;
        placed.add(key); body.push(runRow(env, r.site, r.process, r.byRound, y, on)); y += 1;
      }
    }
    const rest = w.planned.runs.filter((r) => env.scenario.sites[r.site]!.region === region && !placed.has(`${r.site}:${r.process}`));
    if (rest.length > 0) {
      body.push(h('tr.region', null, h('th', { colspan: 7 + rows.length }, 'Other work, in runs a round')));
      for (const r of rest) { body.push(runRow(env, r.site, r.process, r.byRound, y, on)); y += 1; }
    }
  }
  const lastYear = env.scenario.length.years;
  const nowYear = yearOf(env.scenario.length, env.state.clock.round);
  const table = h('table.kind', null,
    h('thead', null, h('tr', null,
      h('th', null, 'In kind'), h('th.n', null, 'In store'), h('th.n', null, 'Held back'), h('th.n', null, 'Use a round'), h('th.n', null, 'Floor'),
      ...rows.map((i) => h('th.n.round', { class: start + i === env.state.clock.round ? 'now' : '' }, roman(i + 1))), h('th.n', null, 'Year'), h('th', null, 'Standing'))),
    h('tbody', null, ...body));
  return h('section.sheet.plan', { key: 'plan' },
    h('div.main', null,
      h('header.caption', null, h('h2', null, `The plan of ${list(regions.map((r) => regionName(env, r)))}`),
        cell('p.year', null, {
          id: 'year', x: 60, y: 90, hint: 'Look at this plan year or the next.',
          adjust: (mm, n) => {
            const to = mm.yearAhead + n;
            return to < 0 || to > 1 || (lastYear !== null && nowYear + to > lastYear) ? { model: mm } : go(mm, { yearAhead: to }, 'move');
          },
          confirm: (mm) => go(mm, { yearAhead: mm.yearAhead === 0 && (lastYear === null || nowYear < lastYear) ? 1 : 0 }, 'move'),
        }, on, `Year ${year}`)),
      h('div.scroll', null, table),
      powers(env, m, on)),
    dock(env, m, on));
}

/** Orders that show under a good: what is carried, and the kits due this year. */
function ordersOn(env: Game, w: WorldState, region: RegionId, good: GoodId, start: number): OrderState[] {
  const years = roundsOfYear(env);
  return w.orders.filter((o) => {
    if (!years.some((i) => holds(o, start + i))) return false;
    const t = o.terms;
    if (t.kind === 'delivery') return t.good === good && (t.from === region || t.to === region);
    if (t.kind === 'travel') return env.scenario.goods[good]!.source === 'passengerSeats' && (t.from === region || t.to === region);
    if (t.kind === 'kit') return env.scenario.kitTypes[t.kitType]?.good === good;
    return false;
  });
}

function goodRow(env: Game, m: Model, w: WorldState, region: RegionId, g: GoodDef, start: number, y: number, on: string | null): VNode {
  const rows = roundsOfYear(env);
  const use = w.planned.finalUses.find((u) => u.region === region && u.good === g.id);
  const floor = w.planned.floors.find((u) => u.region === region && u.good === g.id);
  const wasUse = env.state.planned.finalUses.find((u) => u.region === region && u.good === g.id)?.perRound;
  const wasFloor = env.state.planned.floors.find((u) => u.region === region && u.good === g.id)?.perRound;
  const { stock, held } = inStore(env, w, region, g.id);
  const free = w.goods[g.id]!.freeIn.includes(region);
  const short = cards(env, m).filter((c) => c.region === region && c.good === g.id);
  const paths = env.scenario.paths.filter((p) => p.ends.includes(region));
  const cells = rows.map((i): VNode => {
    const now = start + i === env.state.clock.round ? 'now' : '';
    const missing = short.find((c) => c.round === start + i);
    if (missing) {
      const index = cards(env, m).indexOf(missing);
      return cell('td.n.short', { class: now }, {
        id: `short:${region}:${g.id}:${i}`, x: 40 + i * 6, y, hint: 'People go without here. Open the card to see why.',
        confirm: (mm) => openPanel(mm, { kind: 'shortage', index }), inspect: (mm) => openPanel(mm, { kind: 'shortage', index }),
      }, on, `${fig(missing.short)} short`);
    }
    if (use) return h('td.n', { class: now }, fig(use.perRound));
    if (g.source === 'freightSlots' || g.source === 'passengerSeats') {
      const freight = g.source === 'freightSlots';
      const b = paths.map((p) => booked(env, w, p.id, start, i));
      const taken = sum(b.map((x) => (freight ? x.slots : x.seats)));
      const open = sum(b.map((x) => (freight ? x.openSlots : x.openSeats)));
      const over = b.some((x) => (freight ? x.slots > x.openSlots : x.seats > x.openSeats));
      return h('td.n', { class: `${now} ${over ? 'over' : ''}` }, `${fig(taken)}/${fig(open)}`, over ? h('b', null, ' over') : null);
    }
    if (g.source === 'trainedShifts') {
      const k = skilled(env, w, region, g.id, i);
      if (k.have === 0 && k.asked === 0) return h('td.n.none', { class: now }, '0');
      return h('td.n', { class: `${now} ${k.asked > k.have ? 'over' : ''}` }, `${fig(k.asked)}/${fig(k.have)}`, k.asked > k.have ? h('b', null, ' over') : null);
    }
    const net = w.orders.filter((o) => holds(o, start + i) && o.terms.kind === 'delivery' && o.terms.good === g.id).reduce((a, o) => {
      const t = o.terms as Extract<OrderState['terms'], { kind: 'delivery' }>;
      const v = t.byRound[i] ?? 0;
      return a + (t.to === region ? v : 0) - (t.from === region ? v : 0);
    }, 0) as Fixed;
    return h('td.n', { class: now }, net === 0 ? '' : net > 0 ? `+${fig(net)}` : fig(net));
  });
  const edit = (kind: 'setFinalUse' | 'setFloor', value: Fixed | undefined, was: Fixed | undefined, x: number, hint: string): VNode =>
    (value === undefined ? h('td.n', null) : cell('td.n.edit', { class: value !== was ? 'changed' : '' }, {
      id: `${kind}:${region}:${g.id}`, x, y, hint,
      adjust: (mm, n, large) => lay(mm, env, { type: kind, region, good: g.id, perRound: stepped(value, n, large, 1, 5) }),
    }, on, fig(value)));
  return h('tr.good', null,
    use ? cell('th', null, {
      id: `free:${region}:${g.id}`, x: 0, y, hint: free ? 'Free to all here. Confirm to go back to shares by labour.' : 'Shared by labour. Confirm to make it free to all here.',
      confirm: (mm) => lay(mm, env, { type: 'freeGood', region, good: g.id, free: !free }),
    }, on, g.name, h('small', null, g.unit)) : h('th', null, g.name, h('small', null, g.unit)),
    h('td.n', null, g.lasts === 'stored' ? fig(stock) : ''), h('td.n', null, held > 0 ? fig(held) : ''),
    edit('setFinalUse', use?.perRound, wasUse, 26, 'What people here are to have in each round.'),
    edit('setFloor', floor?.perRound, wasFloor, 32, 'Served before any other use.'),
    ...cells, h('td.n', null, ''), h('td.standing', null, use ? (free ? 'Free to all' : 'By labour') : ''));
}

function orderRow(env: Game, w: WorldState, region: RegionId, o: OrderState, start: number, y: number, on: string | null): VNode {
  const rows = roundsOfYear(env);
  const t = o.terms;
  // An order between two regions on one sheet has a row in each. The first keeps the plain name.
  const first = localRegions(env).find((r) => (t.kind !== 'delivery' && t.kind !== 'travel') || t.from === r || t.to === r);
  const again = first === region ? '' : `:${region}`;
  const standing = env.state.orders.find((x) => x.id === o.id);
  const outward = 'from' in t && t.from === region;
  const other = o.giver === env.seat ? o.recipient : o.giver;
  const mayact = env.seat === o.giver || env.seat === o.recipient;
  const name = cell('th', null, {
    id: `order:${o.id}${again}`, x: 0, y, hint: 'Open the order: who carries it, who has signed, and what it rests on.',
    confirm: (mm) => openPanel(mm, { kind: 'order', order: o.id }), inspect: (mm) => openPanel(mm, { kind: 'order', order: o.id }), target: { kind: 'order', order: o.id },
  }, on, o.title, h('small', null, other === null ? 'not yet given to anyone' : `${env.seat === o.giver ? 'to' : 'from'} ${seatName(env, other)}`));
  const basis = h('td.standing', { class: forced(o) ? 'forced' : '' }, basisWord(o));
  const attrs = { class: forced(o) ? 'forced' : '' };
  if (t.kind === 'delivery' || t.kind === 'travel') {
    const was = standing && (standing.terms.kind === 'delivery' || standing.terms.kind === 'travel') ? standing.terms.byRound : t.byRound;
    return h('tr.sub.order', attrs, name, h('td', { colspan: 4 }),
      ...rows.map((i) => {
        const v = t.byRound[i] ?? (0 as Fixed);
        const past = start + i < env.state.clock.round;
        const r = receiptIn(env.state, o.id, start + i);
        const gap = r ? gapOf(r) : 0;
        return cell('td.n.edit', { class: `${v !== was[i] ? 'changed' : ''} ${start + i === env.state.clock.round ? 'now' : ''} ${past ? 'past' : ''}` }, {
          id: `amount:${o.id}:${i}${again}`, x: 40 + i * 6, y, target: { kind: 'order', order: o.id },
          hint: r && gap > 0 ? `${fig(r.sent)} sent, ${fig(r.received)} received. Open the receipt.` : mayact ? 'Raise or lower this round\'s load.' : 'Two other councils settle this one.',
          adjust: (mm, n, large) => setAmount(mm, env, o, i, stepped(v, n, large, 1, 5)),
          confirm: (mm) => openPanel(mm, r && gap > 0 ? { kind: 'receipt', receipt: r.id, group: 0 } : { kind: 'order', order: o.id }),
        }, on, r && past ? `${fig(r.received)}/${fig(r.sent)}` : `${outward && v > 0 ? '-' : ''}${fig(v)}`, v !== was[i] ? h('small.was', null, fig(was[i] ?? (0 as Fixed))) : null);
      }), h('td.n', null, `${outward ? '-' : ''}${fig(sum(t.byRound))}`), basis);
  }
  const kit = t.kind === 'kit' ? t : null;
  return h('tr.sub.order', attrs, name,
    cell('td.wide', { colspan: 5 + rows.length }, {
      id: `kit:${o.id}${again}`, x: 30, y, hint: 'Where one kit goes, another place goes without. Open the kits sheet.',
      confirm: (mm) => go(mm, { screen: 'kits', kit: o.id }, 'paper'),
    }, on, `Round ${roman(roundOfYear(env.scenario.length, o.firstRound))}. ${kit?.site == null ? 'No destination yet' : siteName(env, kit.site)}`), basis);
}

function runRow(env: Game, site: number, process: number, byRound: readonly Fixed[], y: number, on: string | null): VNode {
  const p = env.scenario.processes[process]!;
  const s = env.scenario.sites[site]!;
  const was = env.state.planned.runs.find((r) => r.site === site && r.process === process)?.byRound ?? [];
  return h('tr.sub.run', null, h('th', { colspan: 5 }, p.name, h('small', null, s.name)),
    ...byRound.map((v, i) => {
      const open = inSeason(env.scenario.length, p.season, i);
      return open ? cell('td.n.edit', { class: v !== was[i] ? 'changed' : '' }, {
        id: `runs:${site}:${process}:${i}`, x: 40 + i * 6, y, hint: p.note || 'Runs of this work in the round.', target: { kind: 'site', site: s.id },
        adjust: (mm, n, large) => lay(mm, env, { type: 'setRuns', site: s.id, process: p.id, byRound: byRound.map((b, at) => (at === i ? stepped(b, n, large, 1, 4) : b)) }),
      }, on, fig(v)) : h('td.n.none', null, 'x');
    }), h('td.n', null, fig(sum(byRound))), h('td.standing', null, ''));
}

/** Emergency powers. They work at once, so what they cost later is printed beside them. */
function powers(env: Game, m: Model, on: string | null): VNode | null {
  if (env.scenario.powers.length === 0) return null;
  const region = localRegions(env)[0];
  return h('div.powers', null, ...env.scenario.powers.map((p, n) => {
    const s = env.state.powers[p.id]!;
    const mine = s.status === 'inForce' || s.status === 'expired';
    return cell('div.power', { class: mine ? 'forced' : '' }, {
      id: `power:${p.id}`, x: n * 30, y: 800, hint: p.delayedCost,
      confirm: (mm) => (region === undefined || env.seat === null ? { model: mm }
        : mine ? send(mm, env, [{ type: 'retirePower', power: p.id }], { notice: `${p.name} is given up.` })
          : openPanel(mm, { kind: 'power', power: p.id, mandate: { region, size: fx(1), endRound: env.state.clock.round, successor: env.seat, functions: [...p.functions] } })),
    }, on, h('b', null, p.name), h('span', null, mine ? ' in force. Confirm to give it up.' : ` not in use. ${p.delayedCost}`));
  }));
}

/** Right-hand column: the first shortage in short, or word that the plan closes. */
function dock(env: Game, m: Model, on: string | null): VNode {
  const all = cards(env, m);
  const card = all[0];
  if (!card) {
    return h('aside.dock.closes', null, h('h3', null, 'Everyone is served'),
      h('p', null, `The planner has replayed ${plural(env.scenario.rules.previewRounds, 'round')} on the stocks reported. No one goes without.`),
      deskOf(m).commands.length > 0 ? h('p', null, 'This holds for the plan on the desk. Until you adopt it, the old one runs.') : null);
  }
  const last = card.chain[card.chain.length - 1];
  return h('aside.dock.shortage', null,
    h('h3', null, `${fig(card.short)} ${goodName(env, card.good).toLocaleLowerCase()} short`),
    h('p.when', null, `${regionName(env, card.region)}, ${roundName(env.scenario.length, card.round)}`),
    last ? h('p.limit', null, h('span', null, 'What binds first'), h('b', null, linkLine(env, last).what)) : null,
    h('p.worth', null, `One more is worth ${fig(card.oneMore.worth)} ${goodName(env, card.oneMore.good).toLocaleLowerCase()}.`),
    h('h4', null, 'What can be done'),
    ...card.remedies.slice(0, 4).map((r, n) => {
      const line = remedyLine(env, r);
      return cell('div.remedy', null, { id: `remedy:${n}`, x: 100, y: 110 + n * 3, hint: line.cost, confirm: (mm) => remedy(mm, env, card, n) }, on, h('b', null, line.what), h('small', null, line.cost));
    }),
    button('Open the whole card', { id: 'card', x: 100, y: 140, confirm: (mm) => openPanel(mm, { kind: 'shortage', index: 0 }) }, on),
    all.length > 1 ? button(`${plural(all.length - 1, 'more shortage')} after this`, { id: 'card2', x: 100, y: 145, confirm: (mm) => openPanel(mm, { kind: 'shortage', index: 1 }) }, on) : null);
}

/** Lays a remedy on the desk, or opens the sheet where it is settled. */
export function remedy(m: Model, env: Game, card: ReturnType<typeof cards>[number], n: number): Result {
  const r = card.remedies[n]!;
  const w = planned(env, m);
  const own = localRegions(env);
  const away = 'That is for the council there to settle. Bring it an order or an appeal.';
  switch (r.kind) {
    case 'cutUse': {
      if (!own.includes(r.region)) return refuse(m, away);
      const now = w.planned.finalUses.find((u) => u.region === r.region && u.good === r.good)?.perRound ?? 0;
      return lay(m, env, { type: 'setFinalUse', region: r.region, good: r.good, perRound: Math.max(0, now - r.by) as Fixed }, 'On the desk: less is asked for.');
    }
    case 'drawReserve': {
      if (!own.includes(env.scenario.sites[r.site]!.region)) return refuse(m, away);
      const row = w.sites[r.site]!.reserves.find((x) => x.good === r.good);
      if (!row) return refuse(m, 'Nothing is held back there any more.');
      return lay(m, env, { type: 'setReserve', site: r.site, good: r.good, purpose: row.purpose, amount: Math.max(0, row.amount - r.amount) as Fixed }, 'On the desk: the reserve is released.');
    }
    case 'switchTechnique':
      if (!own.includes(env.scenario.sites[r.site]!.region)) return refuse(m, away);
      return lay(m, env, { type: 'setTechnique', site: r.site, technique: r.technique }, 'On the desk: the work is done another way.');
    case 'fitKit': {
      const order = w.orders.find((o) => o.terms.kind === 'kit' && o.status !== 'ended' && o.lastRound !== null && o.lastRound >= env.state.clock.round);
      return go(m, { screen: 'kits', kit: order?.id ?? null, panels: [] }, 'paper');
    }
    case 'askSeat': {
      const order = w.orders.find((o) => o.giver === r.seat && o.recipient === env.seat && o.terms.kind === 'delivery' && o.terms.good === r.good);
      if (order) return openPanel({ ...m, notice: `Only ${seatName(env, r.seat)} can raise it. An appeal puts it before the Congress.` }, { kind: 'order', order: order.id });
      return refuse(m, `There is no order from ${seatName(env, r.seat)} to build on. Ask at the table.`);
    }
    // Reached from the map only: job 4b of docs/BUILD_PLAN.md.
    case 'build': case 'lineWork': case 'staffProject': return refuse(m, 'That is done on the map.');
    case 'lengthenWeek': return openPanel(go(m, { screen: 'weeks', panels: [] }).model, { kind: 'rota', group: r.group });
  }
}

/** The strip that never leaves the screen: seed, and the work no rota shows. */
export function alwaysInSight(env: Game, m: Model): VNode {
  const w = planned(env, m);
  const own = localRegions(env);
  const mine = seed(env, w, own);
  const all = mine.length > 0 ? mine : seed(env, w, env.scenario.regions.map((r) => r.id));
  const now = { women: unpaid(env, 'now', w, own, 'women'), men: unpaid(env, 'now', w, own, 'men') };
  const was = { women: unpaid(env, 'opening', w, own, 'women'), men: unpaid(env, 'opening', w, own, 'men') };
  const change = now.women + now.men - was.women - was.men;
  const kids: Kid[] = [
    h('div.seed', { class: all.some((s) => s.held + s.sown < s.whole) ? 'broken' : '' }, h('span.label', null, 'Seed'),
      ...all.map((s) => h('span', null, h('b', null, `${fig(add(s.held, s.sown))} of ${fig(s.whole)}`), ` ${siteName(env, s.site)}`, s.sown > 0 ? `, ${fig(s.sown)} in the ground` : null, s.held + s.sown < s.whole ? h('em', null, ' drawn on') : null))),
    h('div.home', null, h('span.label', null, 'Unpaid work at home'),
      h('span', null, 'women ', h('b', null, fig(now.women)), ', men ', h('b', null, fig(now.men)), ' shifts a week',
        change === 0 ? null : h('em', null, `, ${fig(Math.abs(change) as Fixed)} ${change < 0 ? 'fewer' : 'more'} than at the opening`))),
  ];
  return h('div.sight', null, ...kids);
}

