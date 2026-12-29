// The state in plain words, for the sim's own pages. Every name comes from the scenario.
import type { SimEvent } from '../../shared/events';
import { formatFixed, type Fixed } from '../../shared/fixed';
import type { Scenario } from '../../shared/scenario';
import type { DraftState, DraftTerms, OrderState, Remedy, ShortageLink, WorldState } from '../../shared/state';
import type { OrderTerms, PledgeTerms, Quantity } from '../../shared/terms';
import type { StallReason, WorkWhat } from '../../shared/works';
import { at } from '../base';
import type { Reason } from '../desk';

type Child = Node | string | null;
/** An element with attributes and children. A function is listened to under its `on` name. */
export function h(tag: string, attrs: Record<string, string | number | boolean | ((e: Event) => void)> = {}, ...children: (Child | Child[])[]): HTMLElement {
  const el = document.createElement(tag);
  for (const [key, value] of Object.entries(attrs)) {
    if (typeof value === 'function') el.addEventListener(key.slice(2), value);
    else if (typeof value === 'boolean') el.toggleAttribute(key, value);
    else el.setAttribute(key, String(value));
  }
  el.append(...children.flat().filter((c) => c !== null));
  return el;
}

/** A table: the first column names the row, the others are figures unless `text` says otherwise. */
export function table(heads: string[], rows: (Child | Child[])[][], text = false): HTMLElement {
  const n = (i: number) => ({ class: i > 0 && !text ? 'n' : '' });
  return h('table', {}, h('thead', {}, h('tr', {}, heads.map((x, i) => h('th', { scope: 'col', ...n(i) }, x)))),
    h('tbody', {}, rows.map((r) => h('tr', {}, r.map((x, i) => (i === 0 ? h('th', { scope: 'row' }, x) : h('td', n(i), x)))))));
}

export const num = (n: number): string => formatFixed(Math.round(n) as Fixed);

export function words(s: Scenario) {
  const seat = (i: number) => at(s.seats, i).name;
  const region = (i: number) => at(s.regions, i).name;
  const site = (i: number) => at(s.sites, i).name;
  const good = (i: number) => at(s.goods, i).name.toLowerCase();
  const group = (i: number) => at(s.groups, i).name;
  const technique = (i: number) => at(s.techniques, i).name;
  const process = (i: number) => at(s.processes, i).name;
  const service = (i: number) => at(s.services, i).name;
  const line = (i: number) => at(s.lines, i).name;
  const goods = (list: readonly Quantity[]) => list.map((q) => `${num(q.amount)} ${good(q.good)}`).join(', ') || 'nothing';
  const year = s.length.roundsPerYear;
  const when = (round: number) => `year ${Math.floor(round / year) + 1}, round ${(round % year) + 1}`;

  /** The date on the clock; when the last round is over it stays there. */
  const now = (round: number) => when(s.length.years === null ? round : Math.min(round, s.length.years * year - 1));

  function terms(t: OrderTerms): string {
    switch (t.kind) {
      case 'delivery': return `${t.byRound.map(num).join(', ')} ${good(t.good)} by the ${service(t.service)}`;
      case 'travel': return `${t.byRound.map(num).join(', ')} seats by the ${service(t.service)}`;
      case 'kit': return t.site === null ? 'a kit, not yet placed' : `a kit for ${site(t.site)}: ${t.technique === null ? 'no technique named' : technique(t.technique)}${t.service === null ? '' : `, by the ${service(t.service)}`}`;
      default: return t.kind;
    }
  }
  const promise = (p: PledgeTerms) => `${seat(p.giver)} promises ${seat(p.recipient)} ${p.thing.kind === 'kit' ? `a kit for ${site(p.thing.site)}` : p.thing.kind === 'goods' ? goods([p.thing]) : p.thing.kind} by the end of ${when(p.dueRound)}`;

  function draft(t: DraftTerms): string[] {
    return [
      ...t.changes.map((x) => `${seat(x.giver)}${x.recipient === null ? '' : ` for ${seat(x.recipient)}`}: ${x.terms === null ? 'the order ends' : terms(x.terms)}`),
      ...t.burdens.map((b) => `${seat(b.seat)} gives ${[b.shifts > 0 ? `${num(b.shifts)} shifts` : '', b.goods.length > 0 ? goods(b.goods) : ''].filter(Boolean).join(' and ')}`),
      ...t.pledges.map(promise),
    ];
  }

  /** What a building or a piece of line work is called, and where it is. */
  const work = (x: WorkWhat): string => (x.kind === 'building' ? s.map?.buildingTypes[x.type]?.name ?? ''
    : x.kind === 'line' ? `${s.map?.lineWorks[x.work]?.name ?? ''}${x.place.kind === 'stretch' ? `, ${s.map?.stretches[x.place.stretch]?.name ?? ''}` : ''}`
      : x.kind === 'demolish' ? 'Taking a building down' : 'Lifting a siding');
  function stall(r: StallReason): string {
    switch (r.kind) {
      case 'goods': return `${num(r.short)} ${good(r.good)}`;
      case 'crew': return `${num(r.short)} shifts${r.skill === null ? '' : ` of a ${at(s.skills, r.skill).name.toLowerCase()}`}`;
      case 'kit': return r.order === null ? 'a kit that nobody has sent' : 'its kit, which is ordered';
      case 'season': return `its season, ${when(r.nextRound)}`;
      case 'startsSuspended': return 'the Congress to allow new starts again';
    }
  }

  function link(l: ShortageLink): string {
    switch (l.kind) {
      case 'need': return `${group(l.group)} go without ${num(l.short)} ${good(l.good)}`;
      case 'good': return `${region(l.region)} is ${num(l.short)} ${good(l.good)} short`;
      case 'process': return `${process(l.process)} at ${site(l.site)} is ${num(l.short)} runs below plan`;
      case 'mastery': return `The crew at ${site(l.site)} is still learning: ${num(l.rate * 100)} percent of full output`;
      case 'shifts': return `${site(l.site)} lacks ${num(l.short)} shifts`;
      case 'path': return `${at(s.paths, l.path).name} lacks ${num(l.short)} ${l.what === 'freight' ? 'freight slots' : 'seats'}`;
      case 'reserve': return `${site(l.site)} holds back ${num(l.held)} ${good(l.good)}`;
      case 'ecology': return `${at(s.stocks, l.stock).name} would be ${num(l.over)} past its limit`;
      case 'project': return `Project ${l.project} waits for ${stall(l.reason)}`;
      case 'stretch': return `${s.map?.stretches[l.stretch]?.name ?? ''} lacks ${num(l.short)} freight slots`;
      case 'loading': return `${region(l.region)} cannot load or unload ${num(l.short)}`;
    }
  }

  function remedy(r: Remedy): string {
    switch (r.kind) {
      case 'cutUse': return `Use ${num(r.by)} less ${good(r.good)} in ${region(r.region)}`;
      case 'switchTechnique': return `Change ${site(r.site)} to ${technique(r.technique)}, ready in ${when(r.readyRound)}`;
      case 'drawReserve': return `Draw ${num(r.amount)} ${good(r.good)} from ${site(r.site)}${r.costsLater.length > 0 ? `. It costs ${goods(r.costsLater)} at the next harvest` : ''}`;
      case 'askSeat': return `Ask ${seat(r.seat)} for ${num(r.amount)} ${good(r.good)}`;
      case 'lengthenWeek': return `${group(r.group)} work ${num(r.shifts)} shifts more`;
      case 'fitKit': return `Fit a kit at ${site(r.site)}: ${technique(r.technique)}, ready in ${when(r.readyRound)}`;
      case 'build': return `Build at ${region(r.region)}: ${s.map?.buildingTypes[r.building]?.name ?? ''}, ready in ${when(r.readyRound)}`;
      case 'lineWork': return `${s.map?.lineWorks[r.work]?.name ?? ''}, ${s.map?.stretches[r.stretch]?.name ?? ''}, ready in ${when(r.readyRound)}`;
      case 'staffProject': return `Put ${num(r.shifts)} shifts more on project ${r.project}`;
    }
  }

  const ROWS = { needsMissed: 'needs missed', longestWeek: 'the longest week', reserves: 'reserves', carbon: 'the freight budget' } as const;
  function reason(r: Reason | null | undefined): string {
    if (!r) return 'a player\'s vote';
    if (r.decidedBy === 'kit') return `${r.sent ? 'sent to' : 'kept back from'} the railhead at ${site(r.railhead)}: ${reason(r.because)}`;
    if ('before' in r && r.decidedBy !== 'ecology') return `${r.decidedBy === 'needs' ? 'needs missed ahead' : 'loads other cities would lack'}: ${num(r.before)} before, ${num(r.after)} with more "${s.processes[r.process]!.name}" and less "${s.processes[r.instead]!.name}"; ${num(r.shifts)} shifts a week more`;
    if (r.decidedBy === 'ecology') {
      const x = s.stocks[r.stock]!;
      const [is, was] = [s.processes[r.process]!, s.processes[r.instead]!];
      const price = r.shifts === 0 ? 'The week stays as long' : `It takes ${num(Math.abs(r.shifts))} shifts a week ${r.shifts > 0 ? 'more' : 'less'}`;
      return `${x.name}, at the end: ${num(r.before)} with "${was.name}", ${num(r.after)} with "${is.name}", and the limit is ${num(x.limit)}. ${price}. ${is.name}: ${is.note} ${was.name}: ${was.note}`;
    }
    const by = `a difference of ${num(r.difference)}`;
    switch (r.decidedBy) {
      case 'unmetNeeds': return `fewer needs missed: ${by}`;
      case 'brokenObligations': return `fewer signed promises broken: ${num(r.difference)}`;
      case 'linePriority': return `needs and promises are equal; its line looks at ${r.row === null ? 'the rows' : ROWS[r.row]}: ${by}`;
      case 'draftOrder': return 'nothing differs, so the lower number';
    }
  }

  const choice = (id: number | null, drafts: readonly DraftState[]) => (id === null ? 'carry on as now' : `draft ${id}${drafts.some((d) => d.id === id) ? `, "${drafts.find((d) => d.id === id)?.terms.title}"` : ''}`);

  /** One line for an event, or null when the tables already show it. */
  function event(e: SimEvent, w: WorldState): string | null {
    const order = (i: number) => (w.orders.find((o) => o.id === i) as OrderState | undefined)?.title ?? `order ${i}`;
    switch (e.type) {
      case 'commandRefused': return `Refused: ${seat(e.seat)} cannot send ${e.command} (${e.reason})`;
      case 'worked': return `${process(e.process)} at ${site(e.site)}, runs: ${num(e.runs)}`;
      case 'stoodIdle': return `${process(e.process)} at ${site(e.site)} stood idle for want of ${e.want}`;
      case 'dispatched': return `Sent by the ${service(e.service)}: ${num(e.amount)} ${good(e.good)}`;
      case 'deliveryMissed': return `${region(e.to)} received ${num(e.short)} ${good(e.good)} less than was ordered`;
      case 'receiptMismatch': return `Sent ${num(e.sent)}, received ${num(e.received)}: a gap of ${num(e.gap)}`;
      case 'lateArrival': return `${num(e.amount)} that waited has arrived`;
      case 'shortage': return `${group(e.group)} went without ${num(e.short)} ${good(e.good)}`;
      case 'stockLost': return `${num(e.amount)} ${good(e.good)} was lost at ${site(e.site)}`;
      case 'reserveOpened': return `${site(e.site)} opened its reserve: ${num(e.amount)} ${good(e.good)}`;
      case 'longestWeekChanged': return `The longest week is now ${num(e.perCrew)} shifts, the ${e.sex} of ${group(e.group)} (it was ${num(e.before)})`;
      case 'sentOn': return `Other cities fetched ${num(e.amount)}; ${num(e.total)} since the opening`;
      case 'putAway': return `${num(e.amount)} ${good(e.good)} was put away at ${site(e.site)}`;
      case 'orderAdopted': return `Adopted: ${order(e.order)}`;
      case 'orderChanged': return `${seat(e.by)} changed the terms of ${order(e.order)}`;
      case 'pledgeMade': return `${seat(e.giver)} made a promise to ${seat(e.recipient)}`;
      case 'pledgeSettled': { const p = w.pledges.find((x) => x.id === e.pledge); return `Promise ${e.as === 'madeGood' ? 'made good' : e.as}: ${p ? promise(p.terms) : e.pledge}`; }
      case 'kitMoved': return `Kit for ${site(e.site)}: ${{ moving: 'on its way', waitingForCrew: 'waits for a fitter', fitting: 'being fitted', inUse: 'in use', wornOut: 'worn out' }[e.status]}`;
      case 'techniqueInUse': return `${site(e.site)} now works by: ${technique(e.technique)}`;
      case 'mastered': return `The crew at ${site(e.site)} has mastered ${technique(e.technique)}`;
      case 'crewsTrained': return `${num(e.crews)} crews of ${group(e.group)} finished their class`;
      case 'draftTabled': return `${seat(e.sponsor)} tabled draft ${e.draft}`;
      case 'amendment': return `Amendment ${e.amendment} to draft ${e.draft} was ${e.what}; the draft is at version ${e.version}`;
      case 'burdenSigned': return `${seat(e.seat)} signed draft ${e.draft}, version ${e.version}`;
      case 'draftDisqualified': return `Draft ${e.draft} falls: not signed by ${e.unsigned.map(seat).join(', ')}`;
      case 'voteResult': return `${e.ballot === 'draftVote' ? 'First' : 'Last'} ballot: ${e.winner === null ? 'no majority against carrying on' : `draft ${e.winner} goes forward`} (${e.votes.filter((v) => v.choice === e.winner).length} of ${e.votes.length}; a majority is ${e.majority})`;
      case 'carriedOn': return 'Nothing passed. Standing commitments run, and new starts are suspended';
      case 'appealBrought': return `${seat(e.seat)} brought an appeal`;
      case 'congressStage': return `The Congress moved to: ${STAGE[e.stage]}`;
      case 'limitCrossed': return `${at(s.stocks, e.stock).name} is ${e.inside ? 'back inside' : 'past'} its limit`;
      case 'projectPlaced': return `${seat(e.seat)} marked out: ${work(e.what)}, at ${site(e.site)} (project ${e.project})`;
      case 'constructionStarted': return `Work began on project ${e.project}, ${site(e.site)}`;
      case 'constructionStage': return `Project ${e.project} goes on to stage ${e.stage + 1}`;
      case 'goodsDelivered': return `Project ${e.project} was brought ${num(e.amount)} ${good(e.good)}`;
      case 'constructionStalled': return `Project ${e.project} stands still. It waits for ${stall(e.reason)}`;
      case 'constructionPaused': return `Project ${e.project} is paused`;
      case 'constructionCompleted': return `Finished: project ${e.project}, ${site(e.site)}`;
      case 'projectCancelled': return `Project ${e.project} is given up`;
      case 'goodsAsked': return `${seat(e.by)} asks ${seat(e.seat)} for ${num(e.amount)} ${good(e.good)}`;
      case 'forecastNarrowed': return `The forecast for round ${e.round + 1} is clearer: ${at(s.conditions ?? [], e.condition).name.toLowerCase()}`;
      case 'conditionCame': return at(at(s.conditions ?? [], e.condition).steps, e.step).name;
      case 'stretchDamaged': return `${at(s.map?.stretches ?? [], e.stretch).name}: the line is damaged and carries ${num(e.slots)} loads less until it is repaired`;
      case 'stretchRepaired': return `${at(s.map?.stretches ?? [], e.stretch).name}: the line is repaired`;
      case 'pathCapacity': return `${at(s.paths, e.path).name} now carries ${num(e.slots)} loads a round`;
      case 'gameEnded': return e.end.outcome === 'won' ? 'The plan is fulfilled' : 'The mandate has failed';
      default: return null;
    }
  }
  return { seat, region, site, good, group, technique, process, service, line, goods, when, now, terms, promise, draft, work, stall, link, remedy, reason, choice, event };
}

export const STAGE: Record<string, string> = {
  readback: 'reading back the last promises', dispute: 'the dispute', drafts: 'tabling drafts', amendments: 'amendments and signatures',
  draftVote: 'the vote between drafts', finalVote: 'the vote against carrying on',
};
export const PHASE: Record<string, string> = { revision: 'Yearly revision', dispatch: 'Dispatch', congress: 'Congress', ended: 'The end' };
