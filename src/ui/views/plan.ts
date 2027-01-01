// The delegation sheet: the goods in kind, with the orders and the work under
// each one, changed where they stand.
import { inSeason, roundOfYear, yearOf } from '../../shared/calendar';
import { fx, sum, type Fixed } from '../../shared/fixed';
import { MAX_GOODS_ON_SHEET } from '../../shared/constants';
import type { GoodId, RegionId, SiteId } from '../../shared/ids';
import type { GoodDef } from '../../shared/scenario';
import type { OrderState, WorldState } from '../../shared/state';
import {
  booked, cards, deskOf, gapOf, holds, inStore, localRegions, planned, receiptIn, roundsOfYear, skilled, sown, yearStart,
} from '../look';
import { go, openPanel, refuse, send, type Game, type Model, type Result } from '../model';
import { h, type Kid, type VNode } from '../vnode';
import { head, key } from './place';
import { cap, fig, linkLine, list, plural, regionName, remedyLine, roman, roundName, seatName, siteName, theSeat, uncap, unitOf } from '../words';
import { TERMS } from '../terms';
import { enterBuild, enterLine, select } from '../modes';
import { picks, press, tag } from '../controls';
import { goodSign, sign, type Sign } from '../pictograms';
import { cell, lay, stepped } from './parts';

/** New terms for the amounts of an order: anyone on it may ask for less, the giver alone for more. */
export function setAmount(m: Model, env: Game, o: OrderState, i: number, value: Fixed): Result {
  const t = o.terms;
  if (t.kind !== 'delivery' && t.kind !== 'travel') return refuse(m, 'This order has no amounts to change.');
  if (env.seat !== o.giver && env.seat !== o.recipient) return refuse(m, `This order is between ${seatName(env, o.giver)} and ${seatName(env, o.recipient)}.`);
  const standing = env.state.orders.find((x) => x.id === o.id)?.terms;
  const was = standing && (standing.kind === 'delivery' || standing.kind === 'travel') ? standing.byRound : t.byRound;
  const byRound = t.byRound.map((v, at) => (at === i ? value : v));
  if (env.seat !== o.giver && (sum(byRound) > sum(was))) return refuse(m, `Only ${seatName(env, o.giver)} can raise this order. You can ask for less.`);
  return lay(m, env, { type: 'setOrder', order: o.id, terms: { ...t, byRound } });
}

export function basisWord(o: OrderState): string {
  if (o.basis === 'compulsory') return 'Compulsory';
  if (o.basis === 'emergency') return 'Emergency';
  if (o.status === 'unsettled') return 'Not decided';
  if (o.status === 'suspended') return 'Suspended';
  if (o.basis === 'adopted' || o.basis === 'pledged') return cap(o.basis);
  return o.recipient === null || (o.signedBy.includes(o.giver) && o.signedBy.includes(o.recipient)) ? 'Agreed' : 'One signature of two';
}
export const forced = (o: OrderState): boolean => o.basis === 'compulsory' || o.basis === 'emergency';

/** Goods that are room on a train or a trained crew's time: what is used stands against what there is. */
const ROOM: readonly GoodDef['source'][] = ['freightSlots', 'passengerSeats', 'trainedShifts'];
/** What a good is counted in, beside its name. A name that already says it stands alone. */
const counted = (g: GoodDef): VNode | null => (g.short && !g.name.toLocaleLowerCase().endsWith(`${g.short}s`) ? h('small', null, `in ${g.short}s`) : null);
/** Under the table, as in a yearbook: how large a load or a share is, and what the hatching means. */
function notes(env: Game, shown: readonly GoodDef[]): string {
  const sizes = shown.flatMap((g) => (g.short && g.unit.startsWith(`${g.short} `) && counted(g) ? [`${g.name}: ${g.short}s${g.unit.slice(g.short.length)}.`] : []));
  return [env.state.planned.runs.length > 0 ? 'Hatched: out of season.' : '', ...sizes].filter(Boolean).join(' ');
}

export function planSheet(env: Game, m: Model, on: string | null): VNode {
  const w = planned(env, m);
  const regions = localRegions(env);
  const start = yearStart(env, m);
  const rows = roundsOfYear(env);
  let y = 100;
  const body: VNode[] = [];
  const shown = env.scenario.goods.filter((g) => g.onSheet).slice(0, MAX_GOODS_ON_SHEET);
  const placed = new Set<string>();

  for (const region of regions) {
    if (regions.length > 1) body.push(h('tr.region', null, h('th', { colspan: 4 + rows.length }, regionName(env, region))));
    let room = false;
    for (const g of shown) {
      if (!room && ROOM.includes(g.source)) { room = true; body.push(h('tr.region', null, h('th', { colspan: 4 + rows.length }, 'Trains and trained crews, used / room'))); }
      for (const row of goodRows(env, m, w, region, g, start, y, on)) { body.push(row); y += 1; }
      for (const s of env.scenario.sites.filter((x) => x.region === region)) {
        for (const r of w.sites[s.id]!.reserves.filter((x) => x.good === g.id && s.id !== env.scenario.spare?.store.site)) {
          body.push(reserveRow(env, m, s.id, r, y, on));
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
      body.push(h('tr.region', null, h('th', { colspan: 4 + rows.length, 'data-t': 'work' }, 'Other work, in times done a round')));
      for (const r of rest) { body.push(runRow(env, r.site, r.process, r.byRound, y, on)); y += 1; }
    }
  }
  const lastYear = env.scenario.length.years;
  const nowYear = yearOf(env.scenario.length, env.state.clock.round);
  const table = h('table.kind', null,
    h('thead', null, h('tr', null,
      h('th', null, 'Goods'), h('th.n', { 'data-t': 'stored' }, 'In store'),
      ...rows.map((i) => h('th.n.round', { 'data-t': 'round', class: start + i === env.state.clock.round ? 'now' : '' }, roman(i + 1))), h('th.n', null, 'All year'), h('th', null, ''))),
    h('tbody', null, ...body));
  return h('section.sheet.plan', { key: 'plan' },
    h('div.main', null,
      h('header.caption', null, h('h2', null, `The plan of ${list(regions.map((r) => regionName(env, r).replace(/^The /, 'the ')))}`),
        picks(null, [0, 1].filter((n) => lastYear === null || nowYear + n <= lastYear).map((n) => ({ value: n, word: `Year ${nowYear + n}`, hint: 'Switch between this plan year and the next.' })), m.yearAhead, { id: 'year', x: 60, y: 90 }, (mm, n) => go(mm, { yearAhead: n }, 'move'), on)),
      h('div.scroll', null, table, h('p.sizes', null, notes(env, shown))),
      powers(env, m, on)),
    dock(env, m, on));
}

/** A number that can be changed: a plate in its cell, with a minus and a plus beside it while it is pointed at. */
const edited = (tag: string, attrs: Parameters<typeof h>[1], focus: Parameters<typeof cell>[2], on: string | null, ...kids: Kid[]): VNode => cell(tag, attrs, focus, on, h('span.num', null, ...kids));

/** What a site holds back of a good, changed where it stands. */
export function reserveRow(env: Game, m: Model, site: SiteId, r: WorldState['sites'][number]['reserves'][number], y: number, on: string | null): VNode {
  const same = (x: { good: GoodId; purpose: string }): boolean => x.good === r.good && x.purpose === r.purpose;
  const def = env.scenario.sites[site]!;
  const was = env.state.sites[site]!.reserves.find(same)?.amount ?? 0;
  const opening = def.reserves.find(same)?.amount ?? r.amount;
  const purpose = { seed: 'Seed kept back', emergency: 'Kept for an emergency', working: 'Kept to work with' }[r.purpose];
  return h('tr.sub', null,
    h('th', null, purpose, ' ', h('small', null, def.name)),
    edited('td.n.edit', { class: r.amount !== was ? 'changed' : '' }, {
      id: `reserve:${site}:${r.good}:${r.purpose}`, x: 20, y,
      hint: r.purpose === 'seed' ? 'Seed grain you release now cannot be sown next time.' : 'Lower it to release the reserve. A reserve can be used once.',
      adjust: (mm, n, large) => lay(mm, env, { type: 'setReserve', site, good: r.good, purpose: r.purpose, amount: stepped(r.amount, n, large, 1, 4, 0, Math.max(opening, was)) }),
      target: { kind: 'site', site },
    }, on, fig(r.amount)), h('td', { colspan: roundsOfYear(env).length + 1 }), h('td.standing', null, r.amount >= opening ? '' : r.purpose === 'seed' && sown(env, planned(env, m), def.region, r.good) > 0 ? 'Sown' : 'Part used'));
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

function goodRows(env: Game, m: Model, w: WorldState, region: RegionId, g: GoodDef, start: number, y: number, on: string | null): VNode[] {
  const rows = roundsOfYear(env);
  const use = w.planned.finalUses.find((u) => u.region === region && u.good === g.id);
  const floor = w.planned.floors.find((u) => u.region === region && u.good === g.id);
  const wasUse = env.state.planned.finalUses.find((u) => u.region === region && u.good === g.id)?.perRound;
  const wasFloor = env.state.planned.floors.find((u) => u.region === region && u.good === g.id)?.perRound;
  const { stock } = inStore(env, w, region, g.id);
  const free = w.goods[g.id]!.freeIn.includes(region);
  const short = cards(env, m).filter((c) => c.region === region && c.good === g.id);
  const paths = env.scenario.paths.filter((p) => p.ends.includes(region));
  const cells = rows.map((i): VNode => {
    const now = start + i === env.state.clock.round ? 'now' : '';
    const missing = short.find((c) => c.round === start + i);
    if (missing) {
      const index = cards(env, m).indexOf(missing);
      return cell('td.n.short', { class: now }, {
        id: `short:${region}:${g.id}:${i}`, x: 40 + i * 6, y, hint: 'People go without here. Open it to see why and what can be done.',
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
    return h('td.n', { class: now }, net === 0 ? '' : [fig(Math.abs(net) as Fixed), h('small', null, net > 0 ? ' in' : ' out')]);
  });
  // The same in every round, so one number stands across all four.
  const edit = (kind: 'setFinalUse' | 'setFloor', name: string, term: string, value: Fixed | undefined, was: Fixed | undefined, at: number, hint: string): VNode | null =>
    (value === undefined ? null : h('tr.sub', null, h('th', { 'data-t': term }, name), h('td', null), edited('td.n.edit.each', { colspan: rows.length, class: value !== was ? 'changed' : '' }, {
      id: `${kind}:${region}:${g.id}`, x: 40, y: at, hint,
      adjust: (mm, n, large) => lay(mm, env, { type: kind, region, good: g.id, perRound: stepped(value, n, large, 1, 5) }),
    }, on, fig(value)), h('td', { colspan: 2 })));
  const named = [sign(goodSign(env.scenario, g.id)), h('span', null, h('span', { 'data-t': g.key in TERMS ? g.key : null }, g.name), ' ', counted(g))];
  return [h('tr.good', null, h('th', null, ...named), h('td.n', null, g.lasts === 'stored' ? fig(stock) : ''), ...cells, h('td.n', null, ''),
    h('td.standing', null, use ? press(free ? 'Free to all' : 'Shared by work done', { id: `free:${region}:${g.id}`, x: 80, y, hint: free ? 'Free to all here. Confirm to share it by work done again.' : 'Shared by work done. Confirm to make it free to all here.', confirm: (mm) => lay(mm, env, { type: 'freeGood', region, good: g.id, free: !free }) }, on) : null)),
  edit('setFinalUse', `${g.name} people get each round`, 'used', use?.perRound, wasUse, y + 0.3, 'How much people here get in each round.'),
  edit('setFloor', 'Never less than', 'floor', floor?.perRound, wasFloor, y + 0.6, 'This much is given to people here before any other use.')].filter((x) => x !== null);
}

function orderRow(env: Game, w: WorldState, region: RegionId, o: OrderState, start: number, y: number, on: string | null): VNode {
  const rows = roundsOfYear(env);
  const t = o.terms;
  // An order between two regions on one sheet has a row in each. The first keeps the plain name.
  const first = localRegions(env).find((r) => (t.kind !== 'delivery' && t.kind !== 'travel') || t.from === r || t.to === r);
  const again = first === region ? '' : `:${region}`;
  const standing = env.state.orders.find((x) => x.id === o.id);
  const other = o.giver === env.seat ? o.recipient : o.giver;
  const mayact = env.seat === o.giver || env.seat === o.recipient;
  const name = h('th', null, press([o.title, ' ', h('small', null, other === null ? 'nobody receives it yet' : `${env.seat === o.giver ? 'sent to' : 'comes from'} ${theSeat(env, other)}`)], {
    id: `order:${o.id}${again}`, x: 0, y, hint: 'Open the order: who gives, who has signed, and whether it is compulsory.',
    confirm: (mm) => openPanel(mm, { kind: 'order', order: o.id }), inspect: (mm) => openPanel(mm, { kind: 'order', order: o.id }), target: { kind: 'order', order: o.id },
  }, on));
  const basis = h('td.standing', { 'data-t': forced(o) ? 'compulsory' : 'signature' }, forced(o) ? tag('order', basisWord(o)) : basisWord(o));
  const attrs = {};
  if (t.kind === 'delivery' || t.kind === 'travel') {
    const was = standing && (standing.terms.kind === 'delivery' || standing.terms.kind === 'travel') ? standing.terms.byRound : t.byRound;
    return h('tr.sub.order', attrs, name, h('td', null),
      ...rows.map((i) => {
        const v = t.byRound[i] ?? (0 as Fixed);
        const past = start + i < env.state.clock.round;
        const r = receiptIn(env.state, o.id, start + i);
        const gap = r ? gapOf(r) : 0;
        return edited('td.n.edit', { class: `${v !== was[i] ? 'changed' : ''} ${start + i === env.state.clock.round ? 'now' : ''} ${past ? 'past' : ''}` }, {
          id: `amount:${o.id}:${i}${again}`, x: 40 + i * 6, y, target: { kind: 'order', order: o.id },
          hint: r && gap > 0 ? `${fig(r.sent)} sent, ${fig(r.received)} received. Open the receipt.` : mayact ? 'Raise or lower what is sent in this round.' : 'This order is between two other delegations.',
          adjust: (mm, n, large) => setAmount(mm, env, o, i, stepped(v, n, large, 1, 5)),
          confirm: (mm) => openPanel(mm, r && gap > 0 ? { kind: 'receipt', receipt: r.id, group: 0 } : { kind: 'order', order: o.id }),
        }, on, r && past ? `${fig(r.received)}/${fig(r.sent)}` : fig(v), v !== was[i] ? h('small.was', null, fig(was[i] ?? (0 as Fixed))) : null);
      }), h('td.n', null, fig(sum(t.byRound))), basis);
  }
  const kit = t.kind === 'kit' ? t : null;
  return h('tr.sub.order', attrs, name,
    h('td.wide', { colspan: 2 + rows.length }, press(`Round ${roman(roundOfYear(env.scenario.length, o.firstRound))}. ${kit?.site == null ? 'Nobody has decided where it goes' : siteName(env, kit.site)}`, {
      id: `kit:${o.id}${again}`, x: 30, y, hint: 'There is one kit a year. The place that gets it means another place waits. Opens the kits table.',
      confirm: (mm) => go(mm, { screen: 'kits', kit: o.id }, 'paper'),
    }, on, { sign: 'kit' })), basis);
}

export function runRow(env: Game, site: number, process: number, byRound: readonly Fixed[], y: number, on: string | null): VNode {
  const p = env.scenario.processes[process]!;
  const s = env.scenario.sites[site]!;
  const was = env.state.planned.runs.find((r) => r.site === site && r.process === process)?.byRound ?? [];
  return h('tr.sub.run', null, h('th', { colspan: 2 }, p.name, ' ', h('small', null, `times done, ${uncap(s.name)}`)),
    ...byRound.map((v, i) => {
      const open = inSeason(env.scenario.length, p.season, i);
      return open ? edited('td.n.edit', { class: v !== was[i] ? 'changed' : '' }, {
        id: `runs:${site}:${process}:${i}`, x: 40 + i * 6, y, hint: p.note || 'How many times this work is done in the round.', target: { kind: 'site', site: s.id },
        adjust: (mm, n, large) => lay(mm, env, { type: 'setRuns', site: s.id, process: p.id, byRound: byRound.map((b, at) => (at === i ? stepped(b, n, large, 1, 4) : b)) }),
      }, on, fig(v)) : h('td.off', { title: 'Out of season', 'aria-label': 'Out of season' });
    }), h('td.n', null, fig(sum(byRound))), h('td.standing', null, ''));
}

/** Emergency powers. They work at once, so what they cost later is printed beside them. */
function powers(env: Game, m: Model, on: string | null): VNode | null {
  if (env.scenario.powers.length === 0) return null;
  const region = localRegions(env)[0];
  return h('div.powers', null, ...env.scenario.powers.map((p, n) => {
    const s = env.state.powers[p.id]!;
    const mine = s.status === 'inForce' || s.status === 'expired';
    return press([h('b', null, p.name), mine ? ' is in force. Confirm to end it.' : ' is not in use.'], {
      id: `power:${p.id}`, x: n * 30, y: 800, hint: p.delayedCost,
      confirm: (mm) => (region === undefined || env.seat === null ? { model: mm }
        : mine ? send(mm, env, [{ type: 'retirePower', power: p.id }], { notice: `${p.name} is ended.` })
          : openPanel(mm, { kind: 'power', power: p.id, mandate: { region, size: fx(1), endRound: env.state.clock.round, successor: env.seat, functions: [...p.functions] } })),
    }, on, { sign: 'warn' });
  }));
}

const REMEDY_SIGNS: Partial<Record<string, Sign>> = { cutUse: 'meals', drawReserve: 'store', switchTechnique: 'works', fitKit: 'kit', askSeat: 'ask', build: 'works' };

/** Right-hand column: the first shortage in short, or word that the plan closes. */
function dock(env: Game, m: Model, on: string | null): VNode {
  const all = cards(env, m);
  const card = all[0];
  if (!card) {
    return h('aside.dock.closes', null, h('h3', null, sign('tick'), h('span', null, 'Nobody goes without')),
      h('p', null, `The plan was worked through for the next ${plural(env.scenario.rules.previewRounds, 'round')}, from the stocks reported now. Every need is met.`),
      deskOf(m).commands.length > 0 ? h('p', null, 'This is true of your draft. Until you send it, the old plan runs.') : null);
  }
  const last = card.chain[card.chain.length - 1];
  // The same order as the panel of a place: what it is, one number, why, what can be done, and the details.
  const good = env.scenario.goods[card.good]!;
  return h('aside.dock.shortage.first', null,
    head(goodSign(env.scenario, card.good), `${good.name} will run short`, `${regionName(env, card.region)}, ${roundName(env.scenario.length, card.round)}`, key(fig(card.short), `${unitOf(env, card.good, card.short)} missing`.trim(), null, true)),
    last ? h('p.limit', null, h('span', null, 'Because'), h('b', null, linkLine(env, last).what)) : null,
    h('h4', { 'data-t': 'remedy' }, 'What can be done'),
    ...card.remedies.slice(0, 2).map((r, n) => {
      const line = remedyLine(env, r);
      return press([h('b', null, line.what), h('small', null, line.cost)], { id: `remedy:${n}`, x: 100, y: 110 + n * 3, hint: line.cost, confirm: (mm) => remedy(mm, env, card, n) }, on, { sign: REMEDY_SIGNS[r.kind] ?? null, kind: 'full' });
    }),
    h('div.ends', null, h('span', null), press('Details', { id: 'card', x: 100, y: 140, hint: 'Why, and who goes without.', confirm: (mm) => openPanel(mm, { kind: 'shortage', index: 0 }) }, on, { goes: true })),
    all.length > 1 ? press(`${plural(all.length - 1, 'more shortage')} after this`, { id: 'card2', x: 100, y: 145, confirm: (mm) => openPanel(mm, { kind: 'shortage', index: 1 }) }, on) : null);
}

/** Lays a remedy on the desk, or opens the sheet where it is settled. */
export function remedy(m: Model, env: Game, card: ReturnType<typeof cards>[number], n: number): Result {
  const r = card.remedies[n]!;
  const w = planned(env, m);
  const own = localRegions(env);
  const away = 'Another delegation decides that. Offer it a delivery, or appeal to the Congress.';
  switch (r.kind) {
    case 'cutUse': {
      if (!own.includes(r.region)) return refuse(m, away);
      const now = w.planned.finalUses.find((u) => u.region === r.region && u.good === r.good)?.perRound ?? 0;
      return lay(m, env, { type: 'setFinalUse', region: r.region, good: r.good, perRound: Math.max(0, now - r.by) as Fixed }, 'In your draft: people there get less.');
    }
    case 'drawReserve': {
      if (!own.includes(env.scenario.sites[r.site]!.region)) return refuse(m, away);
      const row = w.sites[r.site]!.reserves.find((x) => x.good === r.good);
      if (!row) return refuse(m, 'There is no reserve left there.');
      return lay(m, env, { type: 'setReserve', site: r.site, good: r.good, purpose: row.purpose, amount: Math.max(0, row.amount - r.amount) as Fixed }, 'In your draft: the reserve is released.');
    }
    case 'switchTechnique':
      if (!own.includes(env.scenario.sites[r.site]!.region)) return refuse(m, away);
      return lay(m, env, { type: 'setTechnique', site: r.site, technique: r.technique }, 'In your draft: the work is done another way.');
    case 'fitKit': {
      const order = w.orders.find((o) => o.terms.kind === 'kit' && o.status !== 'ended' && o.lastRound !== null && o.lastRound >= env.state.clock.round);
      return go(m, { screen: 'kits', kit: order?.id ?? null, panels: [] }, 'paper');
    }
    case 'askSeat': {
      const order = w.orders.find((o) => o.giver === r.seat && o.recipient === env.seat && o.terms.kind === 'delivery' && o.terms.good === r.good);
      const waits = card.chain.find((l) => l.kind === 'project');
      const project = waits?.kind === 'project' ? w.works?.projects.find((p) => p.id === waits.project) : undefined;
      if (project && project.id < env.state.works!.nextIds.project && project.seat === env.seat) return lay(m, env, { type: 'askForGoods', project: project.id, from: r.seat, good: r.good, amount: r.amount }, `In your draft: a request to ${seatName(env, r.seat)}.`);
      if (order) return openPanel({ ...m, notice: `Only ${seatName(env, r.seat)} can raise it. You can appeal to the Congress.` }, { kind: 'order', order: order.id });
      return refuse(m, `${seatName(env, r.seat)} has no order to you that could be raised. Ask the player directly.`);
    }
    case 'build': {
      if (!own.includes(r.region)) return refuse(m, away);
      return enterBuild(m, env, r.building, env.cursor);
    }
    case 'lineWork': return enterLine(m, env, r.work, env.cursor, r.stretch);
    case 'staffProject': return select(m, { kind: 'project', project: r.project });
    case 'lengthenWeek': return openPanel(m.screen === 'map' ? m : go(m, { screen: 'weeks', panels: [] }).model, { kind: 'rota', group: r.group });
  }
}
