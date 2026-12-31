// The papers laid over a sheet: a shortage in full, an order, a receipt, an
// offer, an emergency power, the changes on the desk, the menu, a word to type.
import type { PlanningAct, PlanningCommand } from '../../shared/commands';
import { FIXED_ONE, FIXED_ZERO, sum } from '../../shared/fixed';
import type { OrderId, ReceiptId, SeatId } from '../../shared/ids';
import type { ShortageCard } from '../../shared/state';
import { cards, deskOf, gapOf, keeper, localRegions, planned, stalls, thisRound } from '../look';
import { changePanel, closePanel, go, openPanel, refuse, send, type Game, type Model, type Panel, type Result } from '../model';
import { h, type VNode } from '../vnode';
import {
  kitOrCropReason, buildingName, cap, crewCount, fig, goodName, goods, groupName, linkLine, list, pathName, plural, projectName, regionName, remedyLine, roman, roundName, seatName, serviceName, siteName, standingName, stretchName, techniqueName, termsLine, theSeat,
  uncap,
} from '../words';
import { firstThesis } from './congress';
import { button, caption, choice, lay, setting, stepped } from './parts';
import { asksTrains, rememberAsks, theTrain, waitsFor, wishWords } from '../asks';
import { restsLines } from './forecast';
import { tooLong } from './weeks';
import { enterKit, select } from '../modes';
import { basisWord, forced, remedy, setAmount } from './plan';

const close = (y: number, on: string | null, word = 'Close'): VNode => button(word, { id: 'close', x: 0, y, confirm: closePanel }, on);

const projectOf = (c: ShortageCard): number => c.project ?? c.chain.flatMap((l) => (l.kind === 'project' ? [l.project] : []))[0] ?? -1;

export function shortagePanel(env: Game, m: Model, index: number, on: string | null, of?: 'stalls'): VNode {
  const all = of === 'stalls' ? stalls(env, m) : cards(env, m);
  // A card of a project is asked for by the project: which place it has in the list changes with the desk.
  const keys = all.map((c, k) => (of === 'stalls' ? projectOf(c) : k));
  const place = Math.max(0, keys.indexOf(index));
  const c: ShortageCard | undefined = of === 'stalls' && !keys.includes(index) ? undefined : all[place];
  if (!c) return h('div.panel', { key: 'shortage' }, caption('Nothing is short now', 'With this draft, nobody goes without.'), close(0, on));
  const last = c.chain.length - 1;
  const names = { ...env, state: planned(env, m) };
  const halts = c.chain.find((l) => l.kind === 'project');
  return h('div.panel.shortage', { key: `shortage:${index}` },
    halts?.kind === 'project' && of ? caption(cap(projectName(names, halts.project)), `${regionName(env, c.region)}, ${roundName(env.scenario.length, c.round)}. ${c.round > env.state.clock.round ? 'It will stop then.' : 'It has stopped.'}`)
      : caption(`${cap(goods(env, c.short, c.good))} short`, `${regionName(env, c.region)}, ${roundName(env.scenario.length, c.round)}. ${fig(c.shortInAll)} short in all over the next ${plural(env.scenario.rules.previewRounds, 'round')}.`),
    h('ol.chain', null, ...c.chain.map((l, n) => {
      const line = linkLine(names, l);
      return h('li', { class: n === last ? 'binds' : '' }, h('span', null, line.what), h('b', null, line.figure), n === last ? h('em', null, 'It starts here') : null);
    })),
    of ? null : h('p.worth', { 'data-t': 'one-more' }, 'One more of that would give ', h('b', null, goods(env, c.oneMore.worth, c.oneMore.good)), '.'),
    c.goesWithout.length === 0 ? null : h('h4', { 'data-t': 'short' }, 'Who goes without if nothing changes'),
    c.goesWithout.length === 0 ? null : h('ul.without', null, ...c.goesWithout.map((g) => h('li', null, h('b', null, fig(g.short)), ` ${groupName(env, g.group)}`))),
    h('h4', { 'data-t': 'remedy' }, 'What can be done'),
    ...c.remedies.map((r, n) => {
      const line = remedyLine(names, r);
      return button([h('b', null, line.what), h('small', null, line.cost)], { id: `remedy:${n}`, x: 0, y: n, hint: 'Adds it to your draft. Nothing takes effect until you send the draft.', confirm: (mm) => remedy(mm, env, c, n) }, on, 'remedy');
    }),
    ...restsLines(env, c.restsOn, on),
    all.length > 1 ? setting('Shortage', `${place + 1} of ${all.length}`, { id: 'which', x: 0, y: 50, ...choice(keys, keys[place]!, (mm, k) => changePanel(mm, { kind: 'shortage', index: k, ...(of ? { of } : {}) })) }, on) : null,
    close(51, on));
}

export function orderPanel(env: Game, m: Model, id: OrderId, on: string | null): VNode {
  const o = planned(env, m).orders.find((x) => x.id === id);
  if (!o) return h('div.panel', { key: 'order' }, caption('That order has ended'), close(0, on));
  const party = env.seat === o.giver || env.seat === o.recipient;
  const signed = env.seat !== null && o.signedBy.includes(env.seat) && !forced(o);
  const claim = o.claim === null ? undefined : env.scenario.claims[o.claim];
  const adopted = env.state.orders.find((x) => x.id === id)?.basis === 'adopted';
  const registered = env.state.theses.filter((t) => t.seat === env.seat && t.order === id).length;
  const rounds = o.terms.kind === 'delivery' || o.terms.kind === 'travel' ? o.terms.byRound : [];
  const start = env.state.clock.round - thisRound(env);
  const sign = env.seat === o.giver && forced(o) ? 'Sign it as your own delivery' : 'Sign these terms';
  return h('div.panel', { key: `order:${id}` }, caption(o.title, termsLine(env, o.terms)),
    h('p.basis', { 'data-t': forced(o) ? 'compulsory' : 'signature', class: forced(o) ? 'forced' : '' }, basisWord(o)), o.why ? h('p.note', null, kitOrCropReason(env, o.why)) : null,
    forced(o) ? h('p', null, claim?.endedAtStart || (o.claim !== null && env.state.claims[o.claim]?.ended) ? 'The old right to this delivery has ended, but the schedule still runs. It stops being compulsory when the delegation that gives signs for it, at this amount or a smaller one.' : 'It stops being compulsory when the delegation that gives signs for it.') : null,
    h('ul.signatures', { 'data-t': 'signature' }, ...[o.giver, ...(o.recipient !== null && o.recipient !== o.giver ? [o.recipient] : [])].map((s) => h('li', { class: o.signedBy.includes(s) ? 'signed' : 'unsigned' }, h('b', null, seatName(env, s)), s === o.giver ? ' gives' : ' receives', h('em', null, o.signedBy.includes(s) ? ' signed' : ' not signed')))),
    ...(party ? rounds.map((v, i) => setting(`Round ${roman(i + 1)}`, start + i < env.state.clock.round ? [fig(v), h('small', null, 'already sent')] : fig(v), { id: `round:${i}`, x: 0, y: -10 + i, hint: env.seat === o.giver ? 'How much you send in this round.' : 'You can ask for less. Only the delegation that gives can send more.', adjust: (mm, n, large) => (start + i < env.state.clock.round ? refuse(mm, 'That round is over. Its trains have left.') : setAmount(mm, env, o, i, stepped(v, n, large, 1, 5))) }, on)) : []),
    party && !signed ? button(sign, {
      id: 'sign', x: 0, y: 0, hint: 'Once both delegations have signed, the order is agreed and no longer compulsory.',
      confirm: (mm) => {
        const r = lay(mm, env, { type: 'signOrder', order: id }, 'In your draft: your signature. It counts when you send the draft.');
        return { ...r, model: { ...r.model, panels: r.model.panels.slice(0, -1) }, sound: 'stamp' };
      },
    }, on, 'strong') : null,
    button('Appeal to the Congress', { id: 'appeal', x: 0, y: 1, hint: 'Sent at once. The Congress hears one appeal a session, the oldest first.', confirm: (mm) => send(mm, env, [{ type: 'appeal', about: { order: id } }], { close: true, notice: 'Your appeal is in. The Congress hears the oldest first.' }) }, on),
    adopted && registered < env.scenario.congress.thesesPerSeat ? button('Register a prediction', { id: 'thesis', x: 0, y: 2, hint: 'Say in public what this order will do, with a number and a date. It is judged when the date comes.', confirm: (mm) => openPanel(mm, { kind: 'thesis', order: id, terms: firstThesis(env, o) }) }, on) : null,
    o.terms.kind === 'kit' && o.giver === env.seat && env.scenario.map && env.state.works ? button('Choose its place on the map', { id: 'putdown', x: 0, y: 2.5, hint: 'Pick the building site that gets the kit. Every delegation sees the choice.', confirm: (mm) => enterKit(mm, env, id) }, on, 'strong') : null,
    env.seat !== null ? button('Offer a new delivery', { id: 'offer', x: 0, y: 3, hint: 'A delivery you choose to make to another delegation.', confirm: (mm) => offer(mm, env) }, on) : null,
    close(4, on));
}

/** Opens a new order on the first train that leaves the seat's region with freight. */
export function offer(m: Model, env: Game): Result {
  const from = localRegions(env);
  const service = env.scenario.services.find((s) => from.includes(s.from) && s.freightSlots > 0);
  const good = env.scenario.goods.find((g) => g.onSheet && g.lasts === 'stored' && !g.meansOfProduction);
  if (!service || !good) return refuse(m, 'No freight train leaves from your district.');
  const byRound = Array.from({ length: env.scenario.length.roundsPerYear }, (_, i) => (i === 0 ? FIXED_ONE : FIXED_ZERO));
  return openPanel(m, { kind: 'offer', recipient: env.state.regions[service.to]!.seat, terms: { kind: 'delivery', good: good.id, from: service.from, to: service.to, service: service.id, byRound } });
}

export function offerPanel(env: Game, m: Model, p: Extract<Panel, { kind: 'offer' }>, on: string | null): VNode {
  const t = p.terms;
  if (t.kind !== 'delivery') return h('div.panel', { key: 'offer' }, close(0, on));
  const from = localRegions(env);
  const trains = env.scenario.services.filter((s) => from.includes(s.from) && s.freightSlots > 0);
  const stored = env.scenario.goods.filter((g) => g.lasts === 'stored' && g.onSheet);
  const set = (mm: Model, change: Partial<typeof t>): Result => { const terms = { ...t, ...change }; return changePanel(mm, { kind: 'offer', terms, recipient: env.state.regions[terms.to]!.seat }); };
  return h('div.panel', { key: 'offer' }, caption('A new delivery', `${regionName(env, t.from)} to ${regionName(env, t.to)}`),
    setting('Good', goodName(env, t.good), { id: 'good', x: 0, y: 0, ...choice(stored.map((g) => g.id), t.good, (mm, good) => set(mm, { good })) }, on),
    setting('Train', serviceName(env, t.service), { id: 'service', x: 0, y: 1, ...choice(trains, trains.find((s) => s.id === t.service)!, (mm, s) => set(mm, { service: s.id, from: s.from, to: s.to })) }, on),
    ...t.byRound.map((v, i) => setting(`Round ${roman(i + 1)}`, fig(v), { id: `round:${i}`, x: 0, y: 2 + i, adjust: (mm, n, large) => set(mm, { byRound: t.byRound.map((b, k) => (k === i ? stepped(b, n, large, 1, 5) : b)) }) }, on)),
    button('Add to draft', {
      id: 'lay', x: 0, y: 40, hint: 'It is offered, with your signature, when you send the draft.',
      confirm: (mm) => (sum(t.byRound) === 0 ? refuse(mm, 'Enter an amount for at least one round.') : lay({ ...mm, panels: [] }, env, { type: 'offerOrder', title: `${goodName(env, t.good)} for ${seatName(env, p.recipient)}`, recipient: p.recipient, terms: t, firstRound: env.state.clock.round, lastRound: null }, 'In your draft: the offer.')),
    }, on, 'strong'), close(41, on, 'Cancel'));
}

const FINDING = {
  waitingWagon: 'The load waited behind another train. It arrives a round late.', spoiled: 'The load spoiled on the way.', misreported: 'The figures were entered wrongly. Nothing is missing.',
  diverted: 'The load was taken somewhere else.', raided: 'The train was raided.',
} as const;

export function receiptPanel(env: Game, m: Model, id: ReceiptId, group: number, on: string | null): VNode {
  const r = env.state.receipts.find((x) => x.id === id);
  if (!r) return h('div.panel', { key: 'receipt' }, caption('That entry has been closed'), close(0, on));
  const gap = gapOf(r);
  const open = env.state.proposals.filter((p) => p.status === 'open');
  const own = env.scenario.groups.filter((g) => localRegions(env).includes(g.region));
  const team = own[group % Math.max(1, own.length)];
  return h('div.panel', { key: `receipt:${id}` },
    caption(`${goodName(env, r.good)}, ${roundName(env.scenario.length, r.round)}`, `${regionName(env, r.from)} to ${regionName(env, r.to)}, by ${serviceName(env, r.service)}`),
    h('table.entry', { 'data-t': 'receipt' }, h('tbody', null,
      h('tr', null, h('th', null, 'The order asked for'), h('td.n', null, fig(r.ordered))),
      h('tr', null, h('th', null, `${regionName(env, r.from)} says it sent`), h('td.n', null, fig(r.sent))),
      h('tr', null, h('th', null, `${regionName(env, r.to)} says it received`), h('td.n', null, fig(r.received))),
      r.receivedLate > 0 ? h('tr', null, h('th', null, 'Arrived late'), h('td.n', null, fig(r.receivedLate))) : null,
      gap > 0 ? h('tr.missed', null, h('th', null, 'Not accounted for'), h('td.n', null, fig(gap))) : null)),
    r.finding ? h('p.finding', null, FINDING[r.finding]) : gap > 0 ? h('p', null, r.teamSent ? 'A work team is on its way to find out.' : 'Nobody knows yet where it went. Finding out takes one crew, one shift a week, this round.') : h('p', null, 'What was sent and what was received agree.'),
    gap > 0 && !r.teamSent && team ? [
      setting('Who goes', team.name, { id: 'who', x: 0, y: 0, ...choice(own.map((_, k) => k), group % own.length, (mm, k) => changePanel(mm, { kind: 'receipt', receipt: id, group: k })) }, on),
      button('Send a work team', { id: 'team', x: 0, y: 1, confirm: (mm) => send(mm, env, [{ type: 'sendWorkTeam', receipt: id, group: team.id }], { close: true, notice: `${team.name} send a team.` }) }, on, 'strong'),
    ] : null,
    gap > 0 && r.service !== null ? button('Open the train', { id: 'train', x: 0, y: 1.5, target: { kind: 'service', service: r.service }, hint: `When it leaves and by which route${asksTrains(env) ? `, and what you can ask ${theSeat(env, keeper(env))} to change` : ''}.`, confirm: (mm) => ({ ...select({ ...mm, screen: 'map' }, { kind: 'service', service: r.service! }), look: { target: { kind: 'service', service: r.service! }, scale: 'region' } }) }, on) : null,
    ...open.flatMap((p, n) => proposalLines(env, p.id, 2 + n, on)), close(30, on));
}

export function proposalLines(env: Game, id: number, y: number, on: string | null): VNode[] {
  const p = env.state.proposals.find((x) => x.id === id)!;
  const def = env.scenario.proposals.find((x) => x.key === p.key);
  if (!def || p.status !== 'open') return [];
  const own = localRegions(env).includes(env.scenario.sites[p.site]!.region);
  const say = (accept: boolean) => (mm: Model): Result => send(mm, env, [{ type: 'answerProposal', proposal: p.id, accept }], { notice: accept ? 'Agreed. They start on it.' : 'Refused. The proposal stays on record with your refusal and its date.' });
  return [h('blockquote.proposal', null, h('p', null, def.text), h('small', null, `${def.from === 'workers' ? 'The crew' : 'The institute'} at ${siteName(env, p.site)}. It costs ${fig(def.shifts)} shifts a week.`)),
    ...(own ? [h('div.row', null, button('Agree', { id: `yes:${id}`, x: 60, y, confirm: say(true) }, on, 'strong'), button('Refuse', { id: `no:${id}`, x: 80, y, confirm: say(false) }, on))] : [])];
}

export function powerPanel(env: Game, m: Model, p: Extract<Panel, { kind: 'power' }>, on: string | null): VNode {
  const def = env.scenario.powers[p.power]!;
  const t = p.mandate;
  const set = (mm: Model, change: Partial<typeof t>): Result => changePanel(mm, { ...p, mandate: { ...t, ...change } });
  const rules = env.scenario.win.conditions.some((c) => c.kind === 'noEmergencyOrders');
  return h('div.panel.forced', { key: 'power' }, caption(def.name, `It takes effect at once. ${def.delayedCost}`),
    setting('Where', regionName(env, t.region), { id: 'region', x: 0, y: 0, ...choice(env.scenario.regions.map((r) => r.id), t.region, (mm, region) => set(mm, { region })) }, on),
    setting('How much', `${plural(t.size / 1000, 'load')} a round`, { id: 'size', x: 0, y: 1, adjust: (mm, n, large) => set(mm, { size: stepped(t.size, n, large, 1, 5, 1000) }) }, on),
    setting('Last round in force', roundName(env.scenario.length, t.endRound), { id: 'end', x: 0, y: 2, adjust: (mm, n) => set(mm, { endRound: Math.max(env.state.clock.round, t.endRound + n) }) }, on),
    setting('Who takes over the work after', seatName(env, t.successor), { id: 'successor', x: 0, y: 3, ...choice(env.state.seats.map((s) => s.id), t.successor, (mm, successor: SeatId) => set(mm, { successor })) }, on),
    rules ? h('p.warn', null, 'To win, no emergency order may be used. This is an emergency order.') : null,
    button('Use this power', { id: 'invoke', x: 0, y: 4, hint: 'Takes effect at once. The minutes record it under your delegation\'s name.', confirm: (mm) => send(mm, env, [{ type: 'invokePower', power: p.power, mandate: t }], { close: true, notice: `${def.name} is in force, by your order.` }) }, on, 'danger'),
    close(5, on, 'Cancel'));
}

/** A command on the desk in one line. */
export function actLine(env: Game, c: PlanningAct): string {
  switch (c.type) {
    case 'setFinalUse': return `${goodName(env, c.good)} at ${regionName(env, c.region)}: ${fig(c.perRound)} a round`;
    case 'setFloor': return `${goodName(env, c.good)} at ${regionName(env, c.region)}: at least ${fig(c.perRound)} a round, before any other use`;
    case 'setLimit': return c.limit.kind === 'week' ? `${groupName(env, c.limit.group)}: ${c.remove ? 'no limit on assigned shifts' : `no more than ${fig(c.limit.shifts)} assigned shifts`}` : 'A limit of the plan';
    case 'setReserve': return `${siteName(env, c.site)} holds back ${goods(env, c.amount, c.good)}`;
    case 'setRuns': return `${env.scenario.processes[c.process]!.name}: ${c.byRound.map(fig).join(', ')}`;
    case 'setSpare': return c.to === 'cities' ? `Sent on to other cities: ${fig(c.amount)} a round` : `${siteName(env, env.scenario.spare?.store.site ?? 0)} is kept filled to ${fig(c.amount)} loads`;
    case 'setRota': return `A changed week for ${groupName(env, c.group)}`;
    case 'train': return `${crewCount(c.crews)} of ${groupName(env, c.group)} sent for training`;
    case 'setOrder': return `${env.state.orders.find((o) => o.id === c.order)?.title}: ${termsLine(env, c.terms)}`;
    case 'offerOrder': return `A new delivery offered: ${termsLine(env, c.terms)}`;
    case 'signOrder': return `Your signature on "${env.state.orders.find((o) => o.id === c.order)?.title}"`;
    case 'setService': return `${serviceName(env, c.service)}: ${c.runs ? `${env.scenario.rules.windows[c.window]}, ${c.priority ? 'goes first' : 'gives way'}` : 'does not run'}`;
    case 'askForTrain': return c.wish ? `Ask ${theSeat(env, keeper(env))} to ${wishWords(env, env.state, c.service, c.wish) ?? `keep ${theTrain(env, c.service)} as it is`}` : `Withdraw your request about ${theTrain(env, c.service)}`;
    case 'answerTrain': return `${c.agree ? 'Agree to' : 'Refuse'} the request from ${theSeat(env, c.from)} about ${theTrain(env, c.service)}`;
    case 'setKit': return `${env.state.orders.find((o) => o.id === c.order)?.title}: ${siteName(env, c.site)}`;
    case 'setTechnique': return `${siteName(env, c.site)}: ${techniqueName(env, c.technique)}`;
    case 'setGovernance': return `How ${siteName(env, c.site)} is run`;
    case 'setSocialProduct': return 'How the social product is divided';
    case 'freeGood': return `${goodName(env, c.good)} at ${regionName(env, c.region)}: ${c.free ? 'free to all' : 'shared by work done'}`;
    case 'placeBuilding': return `${buildingName(env, c.building)}: ${c.start ? 'work begins' : 'marked out'}`;
    case 'placeLineWork': return `${env.scenario.map?.lineWorks[c.work]?.name ?? ''}${c.place.kind === 'stretch' ? `, ${stretchName(env, c.place.stretch)}` : ''}: ${c.start ? 'work begins' : 'marked out'}`;
    case 'startProject': return `Start work on ${projectName(env, c.project)}`;
    case 'pauseProject': return `Pause ${projectName(env, c.project)}`;
    case 'cancelProject': return `Abandon ${projectName(env, c.project)}`;
    case 'demolish': return c.what.kind === 'track' ? 'Remove a siding' : `Take down ${uncap(standingName(env, c.what.building))}`;
    case 'rankProject': return `${cap(projectName(env, c.project))} moves in the building queue`;
    case 'assignCrews': return `${groupName(env, c.group)}, ${c.sex}: ${fig(c.shifts)} shifts on ${projectName(env, c.project)}`;
    case 'setBuildingUse': return `${standingName(env, c.building)}: ${c.use === null ? 'shut' : 'put to another use'}`;
    case 'setRoute': return `${serviceName(env, c.service)}: by ${list(c.route.map((p) => pathName(env, p)))}`;
    case 'askForGoods': return c.amount === 0 ? `Withdraw your request to ${seatName(env, c.from)}` : `Ask ${seatName(env, c.from)} for ${goods(env, c.amount, c.good)}`;
  }
}

/** A rota may show work brought down to nothing while it lies on the desk. It is not sent. */
const tidy = (c: PlanningCommand, standing: number): PlanningCommand => (c.type === 'setRota' ? { ...c, week: c.week.filter((l) => l.shifts > 0 && (l.project === undefined || l.project < standing)) } : c);

/** What is placed goes last. A rota that is sent after it would wipe out the lines of its crews, which nobody can name yet. */
const inOrder = (all: readonly PlanningCommand[]): PlanningCommand[] => { const last = (c: PlanningCommand): boolean => c.type === 'placeBuilding' || c.type === 'placeLineWork'; return [...all.filter((c) => !last(c)), ...all.filter(last)]; };

/** Sends what is on the desk, in order, for the round that is open now. */
export function adopt(m: Model, env: Game): Result {
  const desk = deskOf(m);
  if (desk.commands.length === 0) return refuse(m, 'This draft has no changes. Nothing was sent.');
  if (env.seat === null) return refuse(m, 'You are watching. Only a delegation can change things.');
  // A train that has left cannot be changed any more this round, nor can anybody be asked to. That stays on the desk.
  const stay = desk.commands.filter((c) => waitsFor(env, c) !== null);
  const sent = desk.commands.filter((c) => !stay.includes(c));
  const why = stay.length === 0 ? '' : `${cap(theTrain(env, waitsFor(env, stay[0]!)!))} has left. ${stay.length === 1 ? 'That change stays' : `${plural(stay.length, 'change')} stay`} in your draft until the next round opens.`;
  if (sent.length === 0) return refuse(m, why);
  const empty = { ...desk, commands: stay };
  return {
    model: { ...m, desks: m.desk === 0 ? [empty, m.desks[1]] : [m.desks[0], empty], panels: [], held: null, warnedStage: null, asked: rememberAsks(m, env, sent), notice: `Sent: ${plural(sent.length, 'change')}.${why ? ` ${why}` : ''}` },
    commands: inOrder(sent).map((c) => ({ ...tidy(c, env.state.works?.nextIds.project ?? 0), seat: env.seat!, round: env.state.clock.round })), sound: 'stamp',
  };
}

export function deskPanel(env: Game, m: Model, on: string | null): VNode {
  const desk = deskOf(m);
  return h('div.panel', { key: 'desk' }, caption(`Draft ${desk.name}`, desk.commands.length === 0 ? 'This draft has no changes.' : 'Not sent yet. Only you can see these changes.'),
    ...desk.commands.map((c, n) => button([h('span', null, actLine({ ...env, state: planned(env, m) }, c)), h('small', null, 'Remove')], {
      id: `drop:${n}`, x: 0, y: n, hint: 'Removes this change from the draft.',
      confirm: (mm) => { const next = { ...desk, commands: desk.commands.filter((_, k) => k !== n) }; return go(mm, { desks: mm.desk === 0 ? [next, mm.desks[1]] : [mm.desks[0], next] }, 'back'); },
    }, on, 'line')),
    ...tooLong(env, planned(env, m).groups, env.scenario.groups.filter((g) => localRegions(env).includes(g.region)).map((g) => g.id)),
    desk.commands.length > 0 ? button(`Send ${plural(desk.commands.length, 'change')}`, { id: 'adopt', x: 0, y: 90, hint: 'The changes take effect and every delegation sees them.', confirm: (mm) => adopt(mm, env) }, on, 'strong') : null,
    close(91, on));
}

const LETTERS = [...'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-.'];
/** Letters for those with a controller; the field takes a keyboard as it is. */
export function typingPanel(m: Model, p: Extract<Panel, { kind: 'typing' }>, done: (m: Model, value: string) => Result, on: string | null): VNode {
  const set = (mm: Model, value: string): Result => changePanel(mm, { ...p, value: value.slice(0, 24) });
  const word = { name: 'Your name', code: 'Room code or address', save: 'Name this save' }[p.field];
  return h('div.panel', { key: 'typing' }, caption(word), h('input.typed', { type: 'text', value: p.value, 'data-type': p.field, 'aria-label': word, spellcheck: 'false', autocomplete: 'off', maxlength: 24 }),
    h('div.letters', null, ...LETTERS.map((c, n) => button(c, { id: `letter:${c}`, x: (n % 10) * 5, y: Math.floor(n / 10), confirm: (mm) => set(mm, p.value + (p.field === 'code' ? c : p.value === '' ? c : c.toLocaleLowerCase())) }, on))),
    h('div.row', null, button('Delete', { id: 'rub', x: 0, y: 10, confirm: (mm) => set(mm, [...p.value].slice(0, -1).join('')) }, on), button('Space', { id: 'space', x: 15, y: 10, confirm: (mm) => set(mm, `${p.value} `) }, on),
      button('Done', { id: 'done', x: 30, y: 10, confirm: (mm) => (p.value.trim() === '' ? refuse(mm, 'Type something first.') : done({ ...mm, panels: mm.panels.slice(0, -1) }, p.value.trim())) }, on, 'strong')));
}
