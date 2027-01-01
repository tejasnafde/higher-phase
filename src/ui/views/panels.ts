// The papers laid over a sheet: a shortage in full, an order, a receipt, an
// offer, an emergency power, the changes on the desk, the menu, a word to type.
import type { PlanningAct, PlanningCommand } from '../../shared/commands';
import { FIXED_ONE, FIXED_ZERO, sum, type Fixed } from '../../shared/fixed';
import type { OrderId, ReceiptId, SeatId } from '../../shared/ids';
import type { OrderState, ShortageCard } from '../../shared/state';
import { cards, deskOf, gapOf, keeper, localRegions, planned, stalls, thisRound } from '../look';
import { changePanel, go, openPanel, placeOf, refuse, send, type Game, type Model, type Panel, type Result } from '../model';
import { amount, press, tag } from '../controls';
import { buildingSign, goodSign, sign, type Sign } from '../pictograms';
import { actSign, groupSign, linkSign, orderSign, regionSign, seatSign, trainSign } from '../signs';
import { h, type Focus, type VNode } from '../vnode';
import {
  kitOrCropReason, buildingName, cap, crewCount, fig, goodName, goods, groupName, linkLine, list, pathName, plural, projectName, regionName, roman, roundName, seatName, serviceName, siteName, stallLine, standingName, stretchName, techniqueName, termsLine, theSeat,
  uncap, unitOf,
} from '../words';
import { firstThesis } from './congress';
import { button, caption, lay, stepped } from './parts';
import { flow, type Part } from './place';
import { remedyTiles } from './remedies';
import { choose, ends, fact, head, key, note, part, row, side, trouble } from './sides';
import { asksTrains, rememberAsks, theTrain, waitsFor, wishWords } from '../asks';
import { restsLines } from './forecast';
import { tooLong } from './weeks';
import { enterKit, select } from '../modes';
import { basisWord, forced, setAmount } from './plan';

const projectOf = (c: ShortageCard): number => c.project ?? c.chain.flatMap((l) => (l.kind === 'project' ? [l.project] : []))[0] ?? -1;
/** The main thing a panel is for, in the lower right corner. */
const main = (word: string, focus: Focus, on: string | null, what: Sign, danger = false): VNode => press(word, focus, on, { sign: what, kind: danger ? 'main.danger' : 'main' });
const gone = (name: string, words: string, on: string | null): VNode => side(name, '', head('tick', words, '', null), ends(on));
/** The amounts of a year, one for each round, two beside each other. */
const byRounds = (rounds: readonly Fixed[], on: string | null, y: number, hint: (i: number) => string, adjust: (m: Model, i: number, steps: number, large: boolean) => Result, past: (i: number) => boolean = () => false): VNode =>
  h('div.by-rounds', { 'data-t': 'round' }, ...rounds.map((v, i) => amount([h('b', null, roman(i + 1)), past(i) ? h('small', null, 'already sent') : null], fig(v), { id: `round:${i}`, x: (i % 2) * 10, y: y + Math.floor(i / 2), hint: hint(i), adjust: (mm, n, large) => adjust(mm, i, n, large) }, on)));

/** From the cause to the people, a picture with its number and a word for each link. */
function chainPicture(env: Game, c: ShortageCard): VNode {
  const links = [...c.chain].reverse();
  return h('ol.links', null, ...links.map((l, n) => {
    const { sign: what, word } = linkSign(env.scenario, l);
    return h('li', { class: n === 0 ? 'cause' : l.kind === 'need' ? 'people' : null }, sign(what), h('b', null, l.kind === 'need' ? fig(sum(c.goesWithout.map((g) => g.short))) : linkLine(env, l).figure), h('span.small', null, word));
  }));
}

export function shortagePanel(env: Game, m: Model, index: number, on: string | null, of?: 'stalls'): VNode {
  const all = of === 'stalls' ? stalls(env, m) : cards(env, m);
  // A card of a project is asked for by the project: which place it has in the list changes with the desk.
  const keys = all.map((c, k) => (of === 'stalls' ? projectOf(c) : k));
  const place = Math.max(0, keys.indexOf(index));
  const c: ShortageCard | undefined = of === 'stalls' && !keys.includes(index) ? undefined : all[place];
  if (!c) return gone('shortage', 'Nobody goes without', on);
  const names = { ...env, state: planned(env, m) };
  const halts = c.chain.find((l) => l.kind === 'project');
  const cause = c.chain[c.chain.length - 1];
  const good = env.scenario.goods[c.good]!;
  const when = `${regionName(env, c.region)}, ${roundName(env.scenario.length, c.round)}`;
  const name = (x: ShortageCard): VNode => { const p = of ? names.state.works?.projects.find((q) => q.id === projectOf(x)) : undefined; return h('span.which', null, h('b', null, p ? cap(projectName(names, p.id)) : fig(x.short)), h('small', null, regionName(env, x.region))); };
  const stopped = halts?.kind === 'project' && of ? names.state.works?.projects.find((p) => p.id === halts.project) : undefined;
  return side(`shortage:${index}`, 'shortage',
    all.length > 1 ? choose(null, all.map((x, k) => ({ value: keys[k]!, word: name(x), sign: goodSign(env.scenario, x.good) })), keys[place]!, { id: 'which', x: 0, y: -60 }, (mm, k) => changePanel(mm, { kind: 'shortage', index: k, ...(of ? { of } : {}) }), on, placeOf(m)) : null,
    stopped ? head(stopped.what.kind === 'building' ? buildingSign(env.scenario, stopped.what.type) : 'rail', cap(projectName(names, stopped.id)), when, key(tag('stopped', c.round > env.state.clock.round ? 'Will stop' : 'Stopped'), halts?.kind === 'project' ? cap(stallLine(names, halts.reason)) : ''))
      : head(goodSign(env.scenario, c.good), `${good.name} short`, when, key(fig(c.short), `${unitOf(env, c.good, c.short)} short. ${fig(c.shortInAll)} over ${plural(env.scenario.rules.previewRounds, 'round')}`, null, true, 'short')),
    chainPicture(names, c),
    cause ? h('p.starts', null, h('b', null, 'It starts here'), ' ', linkLine(names, cause).what) : null,
    of ? null : h('p.worth', { 'data-t': 'one-more' }, '1 more there gives ', sign(goodSign(env.scenario, c.oneMore.good)), h('b', null, goods(env, c.oneMore.worth, c.oneMore.good))),
    c.goesWithout.length === 0 ? null : [part('Who goes without', 'short'), h('ul.without', null, ...c.goesWithout.map((g) => h('li', null, sign(groupSign(env.scenario, g.group)), h('b', null, fig(g.short)), h('span.small', null, groupName(env, g.group)))))],
    c.remedies.length === 0 ? null : [part('What can be done', 'remedy'), remedyTiles(env, m, c, on, { x: 0, y: 0 })],
    ...restsLines(env, c.restsOn, on), ends(on));
}

/** Who gives and who receives, with what each has signed. */
function sides(env: Game, o: OrderState): VNode {
  const one = (seat: SeatId, does: string): VNode => h('div', null, sign(seatSign(env.scenario, seat)), h('b', null, seatName(env, seat)), h('span.small', null, does), o.signedBy.includes(seat) ? tag('tick', 'signed', 'sound') : tag('signature', 'not signed', 'plain'));
  return h('div.parties', { 'data-t': 'signature' }, one(o.giver, 'gives'), o.recipient !== null && o.recipient !== o.giver ? [h('i.onward', { 'aria-hidden': 'true' }), one(o.recipient, 'receives')] : null);
}

export function orderPanel(env: Game, m: Model, id: OrderId, on: string | null): VNode {
  const o = planned(env, m).orders.find((x) => x.id === id);
  if (!o) return gone('order', 'That order has ended', on);
  const party = env.seat === o.giver || env.seat === o.recipient;
  const signed = env.seat !== null && o.signedBy.includes(env.seat) && !forced(o);
  const claim = o.claim === null ? undefined : env.scenario.claims[o.claim];
  const adopted = env.state.orders.find((x) => x.id === id)?.basis === 'adopted';
  const registered = env.state.theses.filter((t) => t.seat === env.seat && t.order === id).length;
  const t = o.terms;
  const rounds = t.kind === 'delivery' || t.kind === 'travel' ? t.byRound : [];
  const start = env.state.clock.round - thisRound(env);
  const way = t.kind === 'delivery' || t.kind === 'travel' ? [`${regionName(env, t.from)} to ${regionName(env, t.to)}`, t.service === null ? '' : serviceName(env, t.service)].filter(Boolean).join(', ') : termsLine(env, t);
  const total = sum(rounds);
  const over = (i: number): boolean => start + i < env.state.clock.round;
  const status = h('p.basis', { 'data-t': forced(o) ? 'compulsory' : 'signature' }, forced(o) ? tag('order', basisWord(o)) : o.status === 'unsettled' ? tag('ask', basisWord(o), 'plain') : o.status === 'suspended' ? tag('pause', basisWord(o), 'plain') : basisWord(o) === 'One signature of two' ? tag('signature', basisWord(o), 'plain') : tag('tick', basisWord(o), 'sound'));
  const putsDown = t.kind === 'kit' && o.giver === env.seat && env.scenario.map && env.state.works;
  return side(`order:${id}`, '', head(orderSign(env.scenario, o), o.title, way, rounds.length > 0 ? key(fig(total), t.kind === 'delivery' ? `${unitOf(env, t.good, total)} a year`.trim() : 'seats a year') : note(status)),
    rounds.length > 0 ? status : null, sides(env, o),
    forced(o) ? h('p.small', null, claim?.endedAtStart || (o.claim !== null && env.state.claims[o.claim]?.ended) ? 'The right to take this has ended, but it is still taken. It stops being compulsory when the giver signs it, at this amount or less.' : 'It stops being compulsory when the giver signs it.') : null,
    o.why ? h('p.small', null, kitOrCropReason(env, o.why)) : null,
    party && rounds.length > 0 ? [part('Each round', 'amount'), byRounds(rounds, on, -10, (i) => (over(i) ? 'That round is over. Its trains have left.' : env.seat === o.giver ? 'How much you send in this round.' : 'You can ask for less. Only the giver can send more.'), (mm, i, n, large) => (over(i) ? refuse(mm, 'That round is over. Its trains have left.') : setAmount(mm, env, o, i, stepped(rounds[i]!, n, large, 1, 5))), over)] : null,
    h('div.rows', null,
      putsDown ? row('kit', 'Choose its place', { id: 'putdown', x: 0, y: 0.5, hint: 'Pick the building site that gets the kit. Every delegation sees the choice.', confirm: (mm) => enterKit(mm, env, id) }, on, { goes: true }) : null,
      env.seat !== null ? row('out', 'Offer a new delivery', { id: 'offer', x: 0, y: 1, hint: 'A delivery you choose to make to another delegation.', confirm: (mm) => offer(mm, env) }, on, { goes: true }) : null,
      adopted && registered < env.scenario.congress.thesesPerSeat ? row('minutes', 'Register a prediction', { id: 'thesis', x: 0, y: 2, hint: 'Say in public what this order will do, with a number and a date. It is judged when the date comes.', confirm: (mm) => openPanel(mm, { kind: 'thesis', order: id, terms: firstThesis(env, o) }) }, on, { goes: true }) : null,
      row('appeal', 'Appeal to the Congress', { id: 'appeal', x: 0, y: 3, hint: 'Sent at once. The Congress hears one appeal a session, the oldest first.', confirm: (mm) => send(mm, env, [{ type: 'appeal', about: { order: id } }], { close: true, notice: 'Your appeal is in. The Congress hears the oldest first.' }) }, on)),
    ends(on, 95, party && !signed ? main('Sign', {
      id: 'sign', x: 10, y: 95, hint: 'When the giver signs, the delivery is no longer compulsory. When both have signed, it is agreed.',
      confirm: (mm) => {
        const r = lay(mm, env, { type: 'signOrder', order: id }, 'In your draft: your signature. It counts when you send the draft.');
        return { ...r, model: { ...r.model, panels: r.model.panels.slice(0, -1) }, sound: 'stamp' };
      },
    }, on, 'signature') : null));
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
  if (t.kind !== 'delivery') return side('offer', '', ends(on));
  const from = localRegions(env);
  const trains = env.scenario.services.filter((s) => from.includes(s.from) && s.freightSlots > 0);
  const stored = env.scenario.goods.filter((g) => g.lasts === 'stored' && g.onSheet);
  const set = (mm: Model, change: Partial<typeof t>): Result => { const terms = { ...t, ...change }; return changePanel(mm, { kind: 'offer', terms, recipient: env.state.regions[terms.to]!.seat }); };
  const total = sum(t.byRound);
  return side('offer', '', head(goodSign(env.scenario, t.good), `${goodName(env, t.good)} for ${seatName(env, p.recipient)}`, 'A new delivery', key(fig(total), `${unitOf(env, t.good, total)} a year`.trim())),
    choose('What to send', stored.map((g) => ({ value: g.id, word: g.name, sign: goodSign(env.scenario, g.id) })), t.good, { id: 'good', x: 0, y: 0 }, (mm, good) => set(mm, { good }), on, placeOf(m)),
    choose('By which train', trains.map((s) => ({ value: s.id, word: [h('b', null, s.name), h('small', null, `to ${regionName(env, s.to)}`)], sign: trainSign(env.scenario, s.id) })), t.service, { id: 'service', x: 0, y: 1 }, (mm, id) => { const s = trains.find((x) => x.id === id)!; return set(mm, { service: s.id, from: s.from, to: s.to }); }, on, placeOf(m)),
    part('Each round', 'amount'), byRounds(t.byRound, on, 2, () => 'How much you send in this round.', (mm, i, n, large) => set(mm, { byRound: t.byRound.map((b, k) => (k === i ? stepped(b, n, large, 1, 5) : b)) })),
    ends(on, 41, main('Add to draft', {
      id: 'lay', x: 10, y: 41, hint: 'It is offered, with your signature, when you send the draft.',
      confirm: (mm) => (total === 0 ? refuse(mm, 'Enter an amount for at least one round.') : lay({ ...mm, panels: [] }, env, { type: 'offerOrder', title: `${goodName(env, t.good)} for ${seatName(env, p.recipient)}`, recipient: p.recipient, terms: t, firstRound: env.state.clock.round, lastRound: null }, 'In your draft: the offer.')),
    }, on, 'tick'), 'Cancel'));
}

const FINDING = {
  waitingWagon: 'The load waited behind another train. It arrives a round late.', spoiled: 'The load spoiled on the way.', misreported: 'The figures were entered wrongly. Nothing is missing.',
  diverted: 'The load was taken somewhere else.', raided: 'The train was raided.',
} as const;

export function receiptPanel(env: Game, m: Model, id: ReceiptId, group: number, on: string | null): VNode {
  const r = env.state.receipts.find((x) => x.id === id);
  if (!r) return gone('receipt', 'That entry has been closed', on);
  const gap = gapOf(r);
  const open = env.state.proposals.filter((p) => p.status === 'open');
  const own = env.scenario.groups.filter((g) => localRegions(env).includes(g.region));
  const team = own[group % Math.max(1, own.length)];
  const what = goodSign(env.scenario, r.good);
  const step = (word: string, n: Fixed): [string, Part[]] => [word, [{ what, much: fig(n), name: '', title: word }]];
  const sends = gap > 0 && !r.teamSent && team;
  return side(`receipt:${id}`, '', head(what, `${goodName(env, r.good)}, ${roundName(env.scenario.length, r.round)}`, `${regionName(env, r.from)} to ${regionName(env, r.to)}, ${serviceName(env, r.service)}`,
    gap > 0 ? key(fig(gap), 'not accounted for', null, true, 'receipt') : key(fig(r.received), 'received', tag('tick', 'It agrees', 'sound'), false, 'receipt')),
    flow(step('Asked for', r.ordered), step('Says it sent', r.sent), step('Says it came', r.received)),
    r.receivedLate > 0 ? fact('round', 'Came late', fig(r.receivedLate)) : null,
    r.finding ? h('p.finding', null, FINDING[r.finding]) : gap > 0 ? h('p', null, r.teamSent ? 'A work team is on its way to find out.' : 'Nobody knows yet where it went.') : null,
    sends ? [choose('Who goes to find out', own.map((g, k) => ({ value: k, word: g.name, sign: groupSign(env.scenario, g.id) })), group % own.length, { id: 'who', x: 0, y: 0 }, (mm, k) => changePanel(mm, { kind: 'receipt', receipt: id, group: k }), on, placeOf(m)), h('p.costs', null, h('span', null, sign('crew'), '1 crew'), h('span', null, sign('shifts'), '1 shift a week'), h('span', null, sign('round'), 'this round'))] : null,
    gap > 0 && r.service !== null ? row(trainSign(env.scenario, r.service), 'Open the train', { id: 'train', x: 0, y: 1.5, target: { kind: 'service', service: r.service }, hint: `When it leaves and by which route${asksTrains(env) ? `, and what you can ask ${theSeat(env, keeper(env))} to change` : ''}.`, confirm: (mm) => ({ ...select({ ...mm, screen: 'map' }, { kind: 'service', service: r.service! }), look: { target: { kind: 'service', service: r.service! }, scale: 'region' } }) }, on, { goes: true }) : null,
    ...open.flatMap((p, n) => proposalLines(env, p.id, 2 + n, on)),
    ends(on, 30, sends ? main('Send a work team', { id: 'team', x: 10, y: 30, hint: `${team.name} go.`, confirm: (mm) => send(mm, env, [{ type: 'sendWorkTeam', receipt: id, group: team.id }], { close: true, notice: `${team.name} send a team.` }) }, on, 'crew') : null));
}

export function proposalLines(env: Game, id: number, y: number, on: string | null): VNode[] {
  const p = env.state.proposals.find((x) => x.id === id)!;
  const def = env.scenario.proposals.find((x) => x.key === p.key);
  if (!def || p.status !== 'open') return [];
  const own = localRegions(env).includes(env.scenario.sites[p.site]!.region);
  const say = (accept: boolean) => (mm: Model): Result => send(mm, env, [{ type: 'answerProposal', proposal: p.id, accept }], { notice: accept ? 'Agreed. They start on it.' : 'Refused. The proposal stays on record with your refusal and its date.' });
  return [h('blockquote.proposal', null, h('p.small', null, sign(def.from === 'workers' ? 'crew' : 'school'), `${def.from === 'workers' ? 'The crew' : 'The institute'} at ${siteName(env, p.site)}`), h('p', null, def.text), h('p.costs', null, h('span', null, sign('shifts'), `${fig(def.shifts)} shifts a week`))),
    ...(own ? [h('div.row', null, press('Agree', { id: `yes:${id}`, x: 60, y, confirm: say(true) }, on, { sign: 'tick' }), press('Refuse', { id: `no:${id}`, x: 80, y, confirm: say(false) }, on, { sign: 'stopped' }))] : [])];
}

/** How far ahead the last round of a power can be set. */
const LATEST = 8;
export function powerPanel(env: Game, m: Model, p: Extract<Panel, { kind: 'power' }>, on: string | null): VNode {
  const def = env.scenario.powers[p.power]!;
  const t = p.mandate;
  const set = (mm: Model, change: Partial<typeof t>): Result => changePanel(mm, { ...p, mandate: { ...t, ...change } });
  const rules = env.scenario.win.conditions.some((c) => c.kind === 'noEmergencyOrders');
  const now = env.state.clock.round;
  const rounds = Array.from({ length: Math.max(LATEST, t.endRound - now + 1) }, (_, i) => now + i);
  return side('power', 'forced', head('warn', def.name, 'It takes effect at once', key(fig(t.size), `${t.size === FIXED_ONE ? 'load' : 'loads'} a round`)),
    h('p', null, def.delayedCost), rules ? trouble('To win, no emergency order may be used. This is an emergency order.') : null,
    choose('Where', env.scenario.regions.map((r) => ({ value: r.id, word: r.name, sign: regionSign(env.scenario, env.state, r.id) })), t.region, { id: 'region', x: 0, y: 0 }, (mm, region) => set(mm, { region }), on, placeOf(m)),
    amount('Loads a round', fig(t.size), { id: 'size', x: 0, y: 1, adjust: (mm, n, large) => set(mm, { size: stepped(t.size, n, large, 1, 5, 1000) }) }, on, 'freight'),
    choose('Last round in force', rounds.map((r) => ({ value: r, word: cap(roundName(env.scenario.length, r)), sign: 'round' as const })), t.endRound, { id: 'end', x: 0, y: 2 }, (mm, endRound) => set(mm, { endRound }), on, placeOf(m)),
    choose('Who takes over the work after', env.state.seats.map((s) => ({ value: s.id, word: seatName(env, s.id), sign: seatSign(env.scenario, s.id) })), t.successor, { id: 'successor', x: 0, y: 3 }, (mm, successor: SeatId) => set(mm, { successor }), on, placeOf(m)),
    ends(on, 50, main('Use this power', { id: 'invoke', x: 10, y: 50, hint: 'Takes effect at once. The minutes record it under your delegation\'s name.', confirm: (mm) => send(mm, env, [{ type: 'invokePower', power: p.power, mandate: t }], { close: true, notice: `${def.name} is in force, by your order.` }) }, on, 'warn', true), 'Cancel'));
}

/** A command on the desk in one line. */
export function actLine(env: Game, c: PlanningAct): string {
  switch (c.type) {
    case 'setFinalUse': return `${goodName(env, c.good)} in ${regionName(env, c.region)}: ${fig(c.perRound)} a round`;
    case 'setFloor': return `${goodName(env, c.good)} in ${regionName(env, c.region)}: at least ${fig(c.perRound)} a round, before any other use`;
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
    case 'freeGood': return `${goodName(env, c.good)} in ${regionName(env, c.region)}: ${c.free ? 'free to all' : 'shared by work done'}`;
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
  const n = desk.commands.length;
  const names = { ...env, state: planned(env, m) };
  return side('desk', '', head('plan', `Draft ${desk.name}`, 'Not sent yet. Only you can see it', key(String(n), n === 1 ? 'change' : 'changes')),
    h('div.rows', null, ...desk.commands.map((c, k) => row(actSign(env.scenario, names.state, c), actLine(names, c), {
      id: `drop:${k}`, x: 0, y: k, hint: 'Removes this change from the draft.',
      confirm: (mm) => { const next = { ...desk, commands: desk.commands.filter((_, i) => i !== k) }; return go(mm, { desks: mm.desk === 0 ? [next, mm.desks[1]] : [mm.desks[0], next] }, 'back'); },
    }, on, { end: h('small', null, 'Remove') }))),
    ...tooLong(env, planned(env, m).groups, env.scenario.groups.filter((g) => localRegions(env).includes(g.region)).map((g) => g.id)),
    ends(on, 91, n > 0 ? main(`Send ${plural(n, 'change')}`, { id: 'adopt', x: 10, y: 91, hint: 'The changes take effect and every delegation sees them.', confirm: (mm) => adopt(mm, env) }, on, 'out') : null));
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
