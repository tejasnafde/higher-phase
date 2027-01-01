// The Congress, stage by stage: what was promised, what is disputed, the drafts
// against carrying on as now, the amendments with their signatures, the vote.
import { roundAt } from '../../shared/calendar';
import { FIXED_ONE, FIXED_ZERO, fx, sub, sum, type Fixed } from '../../shared/fixed';
import type { AmendmentId, DraftId, OrderId, SeatId } from '../../shared/ids';
import type { AmendmentTerms, Comparison, CongressStage, CongressState, DraftState, DraftTerms, PledgeState } from '../../shared/state';
import type { Burden, Fallback, Measure, OrderChange, OrderTerms, PledgeTerms, PledgeThing, ThesisTerms } from '../../shared/terms';
import type { Target } from '../../shared/view';
import { compare, voteIf } from '../look';
import { showOnMap } from '../modes';
import { changePanel, openPanel, refuse, send, type Game, type Model, type Panel, type Result } from '../model';
import { h, type Focus, type Kid, type VNode } from '../vnode';
import {
  cap, carbonUnit, fallbackLine, fig, goods, goodName, groupName, list, measureLine, orderTitle, plural, reasonLine, regionName, roman, roundName, ROWS, seatName,
  siteName, STAGES, techniqueName, termsLine, thingLine, uncap,
} from '../words';
import type { TermKey } from '../terms';
import { amount, picks, press, tag, toggle, type Option } from '../controls';
import { goodSign, sign, siteSign, type Sign } from '../pictograms';
import { groupSign, orderSign, seatSign } from '../signs';
import { cell, stepped } from './parts';
import { choose, ends, fact, head, key, note, part, row, side, trouble } from './sides';
import { places, trainsFor } from './kits';

const ORDER: CongressStage[] = ['readback', 'dispute', 'drafts', 'amendments', 'draftVote', 'finalVote'];
type Row = 'needsMissed' | 'longestWeek' | 'reserves' | 'carbon';

const STAGE_SIGNS: Record<CongressStage, Sign> = { readback: 'signature', dispute: 'warn', drafts: 'plan', amendments: 'ask', draftVote: 'ballot', finalVote: 'ballot' };
/** What a paper or a column is for. */
const main = (word: string, focus: Focus, on: string | null, what: Sign): VNode => press(word, focus, on, { sign: what, kind: 'main' });
const placeOf = (m: Model): string => m.panels.at(-1)?.kind ?? m.screen;

export function congressSheet(env: Game, m: Model, on: string | null): VNode {
  const c = env.state.congress;
  if (!c) return between(env, m, on);
  const stage = STAGES[c.stage];
  const named = c.dispute !== null && c.stage !== 'readback';
  return h('section.sheet.congress', { key: 'congress' },
    h('ol.stages', { 'data-t': 'stages' }, ...ORDER.map((s) => { const past = ORDER.indexOf(s) < ORDER.indexOf(c.stage); return h('li', { class: s === c.stage ? 'now' : past ? 'past' : '' }, sign(past ? 'tick' : STAGE_SIGNS[s]), h('span', null, STAGES[s].name)); })),
    h('div.main', null, h('header.opening', null,
      h('div', null, h('h2', null, named ? orderTitle(env, c.dispute!.order) : stage.name), h('p.small', null, stage.task)), named && c.stage !== 'dispute' ? shortLine(env, c) : null, lineCell(env, on)),
      c.stage === 'readback' ? readback(env, m, c, on) : c.stage === 'dispute' ? dispute(env, m, c, on)
        : c.stage === 'drafts' || c.stage === 'amendments' ? drafts(env, m, c, on) : ballot(env, m, c, on)));
}

function lineCell(env: Game, on: string | null): VNode | null {
  if (env.seat === null) return null;
  const line = env.scenario.lines[env.state.seats[env.seat]!.line]!;
  return row('ask', line.name, {
    id: 'line', x: 90, y: -1, hint: 'You can change your line here, in public. Predictions you registered under the old line are still judged.',
    confirm: (mm) => openPanel(mm, { kind: 'line', line: line.id }),
  }, on, { small: 'Your line', goes: true });
}

/** Who goes short, and when, if nothing is changed. */
function shortLine(env: Game, c: CongressState): VNode | null {
  const d = c.dispute!;
  return d.region === null || d.dueRound === null ? null : trouble(`${regionName(env, d.region)} may go short in ${roundName(env.scenario.length, d.dueRound)}`);
}
const seat = (env: Game, id: SeatId): Kid[] => [sign(seatSign(env.scenario, id)), h('b', null, seatName(env, id))];

function promise(env: Game, p: PledgeState): VNode[] {
  return [h('td.who', null, h('div', null, ...seat(env, p.terms.giver), h('i.onward', null), ...seat(env, p.terms.recipient))), h('td', null, thingLine(env, p.terms.thing)), h('td', null, cap(roundName(env.scenario.length, p.terms.dueRound))), h('td', null, fallbackLine(env, p.terms.fallback))];
}
const promiseHead = (): VNode => h('thead', null, h('tr', null, ...['Promise', 'What', 'Due', 'If missed', 'Received', ''].map((x) => h(x === 'Received' ? 'th.n' : 'th', x === 'Promise' ? { 'data-t': 'promise' } : null, x))));
const verdict = (good: boolean, word: string): VNode => tag(good ? 'tick' : 'warn', word, good ? 'sound' : 'bad');
const STATUS = { open: 'Open', kept: 'Kept', missed: 'Missed', madeGood: 'Made good', released: 'Released' } as const;
const STATUS_SIGNS: Record<PledgeState['status'], Sign> = { open: 'round', kept: 'tick', missed: 'warn', madeGood: 'back', released: 'signature' };

function readback(env: Game, m: Model, c: CongressState, on: string | null): VNode {
  const rows = c.readback.map((r) => ({ r, p: env.state.pledges.find((p) => p.id === r.pledge) })).filter((x) => x.p !== undefined);
  return h('div', null,
    rows.length === 0 ? h('p.plain', null, 'No promise fell due since the last session.') : h('table.readback', null,
      promiseHead(),
      h('tbody', null, ...rows.map(({ r, p }) => h('tr', { class: r.kept ? '' : 'missed' }, ...promise(env, p!), h('td.n', null, fig(r.received)), h('td.verdict', null, verdict(r.kept, r.kept ? 'Kept' : 'Missed')))))),
    receipts(env),
    c.audit.length === 0 ? null : h('table.readback', null, h('thead', null, h('tr', null, h('th', { 'data-t': 'emergency' }, 'Emergency powers'), h('th', null, 'Still in use for'), h('th', null, ''))),
      h('tbody', null, ...c.audit.map((a) => h('tr', { class: a.retired ? '' : 'missed' }, h('td', null, a.power !== null ? env.scenario.powers[a.power]?.name : env.state.forces.find((f) => f.id === a.force)?.name),
        h('td', null, a.stillDone.length === 0 ? 'Nothing' : list(a.stillDone.map(functionWord))), h('td.verdict', null, verdict(a.retired, a.retired ? 'Ended' : 'Not ended')))))),
    appeals(env, m, c, on));
}
const functionWord = (f: string): string => f.replace(/[A-Z]/g, (x) => ` ${x.toLowerCase()}`);

function receipts(env: Game): VNode | null {
  const rows = env.state.receipts.slice(-6);
  if (rows.length === 0) return null;
  return h('table.readback', null, h('thead', null, h('tr', null, h('th', { 'data-t': 'receipt' }, 'Deliveries'), h('th', null, 'Round'), h('th.n', null, 'Ordered'), h('th.n', null, 'Sent'), h('th.n', null, 'Received'), h('th.n', null, 'Late'))),
    h('tbody', null, ...rows.map((r) => h('tr', { class: r.received + r.receivedLate < r.ordered ? 'missed' : '' }, h('th', null, sign(goodSign(env.scenario, r.good)), h('span', null, r.order !== null ? orderTitle(env, r.order) : goodName(env, r.good))), h('td', null, cap(roundName(env.scenario.length, r.round))),
      ...[r.ordered, r.sent, r.received, r.receivedLate].map((v) => h('td.n', null, fig(v)))))));
}

function about(env: Game, a: CongressState['appeals'][number]['about']): string {
  if ('order' in a) return orderTitle(env, a.order);
  if ('pledge' in a) { const p = env.state.pledges.find((x) => x.id === a.pledge); return p ? `A missed promise: ${thingLine(env, p.terms.thing)}` : 'A missed promise'; }
  return 'A ruling on people who were accused';
}
function appeals(env: Game, _m: Model, c: CongressState | null, on: string | null): VNode {
  const waiting = c?.appeals ?? [];
  const mine = env.state.orders.filter((o) => o.status !== 'ended' && !waiting.some((a) => a.seat === env.seat && 'order' in a.about && a.about.order === o.id) && (o.lastRound === null || o.lastRound >= env.state.clock.round));
  return h('div.floor', null, part('Appeals', 'appeal', waiting.length === 0 ? null : String(waiting.length)),
    ...waiting.map((a) => h('p.fact', null, sign(seatSign(env.scenario, a.seat)), h('span', null, h('b', null, seatName(env, a.seat)), `: ${about(env, a.about)}`, h('small', null, a.first ? 'Heard first because a promise to it was missed' : `Made in ${roundName(env.scenario.length, a.round)}`)), c?.appeal === a.id ? tag('appeal', 'Heard now', 'plain') : null)),
    waiting.length === 0 ? h('p.small', null, 'No appeal is waiting.') : null,
    env.seat === null ? null : h('div.plates', null, ...mine.slice(0, 6).map((o, n) => row(orderSign(env.scenario, o), o.title, {
      id: `appeal:${o.id}`, x: 20 + (n % 3) * 20, y: 300 + Math.floor(n / 3), hint: 'Asks the Congress to take up this order. It hears one appeal a session, the oldest first.', target: { kind: 'order', order: o.id },
      confirm: (mm) => send(mm, env, [{ type: 'appeal', about: { order: o.id } }], { notice: 'Your appeal is entered. The Congress hears the oldest first.' }),
    }, on, { small: 'Appeal' }))));
}

/** Shows the ground an order is about, with the hall put aside. */
const where = (env: Game, order: OrderId, id: string, x: number, y: number, on: string | null): VNode =>
  press('Show on the map', { id, x, y, hint: 'Shows the place this order is about. Any button returns to the Congress.', target: { kind: 'order', order }, confirm: (m) => showOnMap(m, env, { kind: 'order', order }) }, on, { sign: 'route', goes: true });
/** The order a draft changes first, so that its cells can show the place as well. */
const subjectOf = (t: DraftTerms | undefined): { target?: Target } => { const order = t?.changes.find((c) => c.order !== null)?.order ?? null; return order === null ? {} : { target: { kind: 'order', order } }; };

function dispute(env: Game, m: Model, c: CongressState, on: string | null): VNode {
  const d = c.dispute;
  const o = d ? env.state.orders.find((x) => x.id === d.order) : undefined;
  if (!d || !o) return h('div', null, h('p.plain', null, 'No order is in dispute. Every order continues as it is.'), appeals(env, m, c, on));
  const party = (id: SeatId | null, word: string): VNode => h('div', null, sign(id === null ? 'people' : seatSign(env.scenario, id)), h('b', null, id === null ? 'Nobody yet' : seatName(env, id)), h('span.small', null, word));
  const basis = { compulsory: 'Compulsion. The giver has not signed', emergency: 'An emergency power', voluntary: 'The giver\'s signature', pledged: 'A promise', adopted: 'A vote of the Congress' }[o.basis];
  return h('div', null, h('div.disputed', { 'data-t': 'dispute' },
    h('div.parties', null, party(o.giver, 'gives'), h('i.onward', null), h('div', null, sign(orderSign(env.scenario, o)), h('b', null, termsLine(env, o.terms))), h('i.onward', null), party(o.recipient, 'receives')),
    h('div.facts-of', null,
      fact(o.basis === 'compulsory' || o.basis === 'emergency' ? 'order' : 'signature', [h('small', null, 'In force by'), basis], null, o.basis === 'compulsory' || o.basis === 'emergency' ? 'warn' : ''),
      fact(d.region === null ? 'round' : 'warn', [h('small', null, 'Who goes short'), d.region === null ? 'Nobody yet. This order is due soonest' : `${regionName(env, d.region)}${d.dueRound === null ? '' : `, ${roundName(env.scenario.length, d.dueRound)}`}`], null, d.region === null ? '' : 'warn'),
      fact(seatSign(env.scenario, d.affected), [h('small', null, 'Proposes first'), h('b', null, seatName(env, d.affected))])),
    h('div.row', null, where(env, o.id, 'where', 20, 200, on))),
  appeals(env, m, c, on));
}

// Drafts and amendments.

const ROW_TERMS: Record<Row, TermKey> = { needsMissed: 'needs-missed', longestWeek: 'longest-week', reserves: 'reserves', carbon: 'carbon' };
const ROW_SIGNS: Record<Row, Sign> = { needsMissed: 'meals', longestWeek: 'shifts', reserves: 'store', carbon: 'carbon' };
/** The rows of words above the figures: what each choice says, who has to sign it, and what one can do with it. */
export interface Above { name: string; term: TermKey | null; sign: Sign | null; cells: Kid[]; kind?: string }
/** The four rows for carrying on and for each draft, with the best figure in each row marked by a word and not by colour alone. */
export function comparison(env: Game, cols: { title: Kid; c: Comparison | null; mark?: string }[], above: readonly Above[] = []): VNode {
  const now = cols[0]!.c;
  const value = (c: Comparison, row: Row): number => (row === 'reserves' ? sum(c.reserves.map((q) => q.amount)) : c[row]);
  const view = env.seat === null ? null : env.scenario.lines[env.state.seats[env.seat]!.line]?.view;
  const line = (row: Row): VNode => {
    const base = now && value(now, row);
    const unit = (c: Comparison, v: Fixed): string => (row === 'needsMissed' ? needUnit(env, v) : row === 'longestWeek' ? v === FIXED_ONE ? 'shift' : 'shifts' : row === 'carbon' ? carbonUnit(env)
      : c.reserves.length === 1 ? goods(env, v, c.reserves[0]!.good).replace(/^\S+ /, '') : 'in all');
    return h('tr', { class: view === row ? 'view' : '' }, h('th', { 'data-t': ROW_TERMS[row] }, sign(ROW_SIGNS[row]), h('span', null, ROWS[row], view === row ? h('small', null, 'first for your line') : null)), ...cols.map((x, n) => {
      if (!x.c) return worked();
      const v = value(x.c, row);
      const d = (base === null ? 0 : v - base) as Fixed;
      const good = row === 'reserves' ? d > 0 : d < 0;
      return h('td', null, h('b.big', null, fig(v as Fixed)), h('span.unit', null, ` ${unit(x.c, v as Fixed)}`), row === 'reserves' && x.c.reserves.length > 1 ? h('small', null, ` ${x.c.reserves.map((q) => goods(env, q.amount, q.good)).join(', ')}`) : null,
        n > 0 && d !== 0 ? h('small', { class: good ? 'better' : 'worse' }, good ? sign('tick') : sign('warn'), ` ${fig(Math.abs(d) as Fixed)} ${d > 0 ? 'more' : 'less'}`) : null);
    }));
  };
  return h('table.compare', null,
    h('thead', null, h('tr', null, h('th', null, `Over the next ${plural(env.scenario.rules.previewRounds, 'round')}`), ...cols.map((x, n) => h('th', n === 0 ? { 'data-t': 'no-change' } : null, x.mark ? h('small', null, x.mark) : null, x.title)))),
    h('tbody', null, ...above.map((a) => h('tr', { class: `says ${a.kind ?? ''}` }, h('th', a.term ? { 'data-t': a.term } : null, a.sign ? sign(a.sign) : null, h('span', null, a.name)), ...a.cells.map((x) => h('td', null, x)))),
      line('needsMissed'), line('longestWeek'), line('reserves'), line('carbon'),
      h('tr.loses', null, h('th', { 'data-t': 'longer' }, sign('people'), h('span', null, 'Longer weeks')), ...cols.map((x) => !x.c ? worked() : h('td', null, x.c.losesShift.length === 0 ? h('span.none', null, 'Nobody')
        : x.c.losesShift.map((l) => h('div.longer', null, h('b.big', null, signedShifts(l.shifts)), h('span.unit', null, l.shifts === FIXED_ONE ? ' shift a week' : ' shifts a week'), h('p', null, sign(groupSign(env.scenario, l.group)), sign(l.sex), h('span', null, `${groupName(env, l.group)}, ${l.sex}`)))))))));
}
/** What the needs that are looked at are counted in: shares of meals, or shares alone where they differ. */
function needUnit(env: Game, v: Fixed): string {
  const all = [...new Set(env.scenario.groups.flatMap((g) => g.needs.map((x) => x.good)))];
  return all.length === 1 ? goods(env, v, all[0]!).replace(/^\S+ /, '') : 'in all';
}
/** Stands where a figure will be that the simulation still works out. */
const worked = (): VNode => h('td', null, h('span.none', null, 'Still being worked out'));
const signedShifts = (v: Fixed): string => `+${fig(v)}`;

const columns = (env: Game, c: CongressState): { title: Kid; c: Comparison | null; mark?: string; draft: DraftState | null }[] => [
  { title: 'No change', c: compare(env, null), draft: null },
  ...c.drafts.map((d) => ({ title: d.terms.title, c: d.comparison, draft: d, mark: `${d.role === 'repair' ? 'First proposal' : 'Alternative'} by ${seatName(env, d.sponsor)}, version ${d.version}` })),
];

/** Councils that a version of a draft still needs. */
export const asked = (t: DraftTerms): SeatId[] => [...new Set([...t.burdens.map((b) => b.seat), ...t.pledges.map((p) => p.giver)])].sort((a, b) => a - b);

function drafts(env: Game, m: Model, c: CongressState, on: string | null): VNode {
  const cols = columns(env, c);
  const canTable = env.seat !== null && c.stage === 'drafts' && c.dispute !== null;
  const role = c.dispute?.affected === env.seat ? 'repair' : 'alternative';
  const mine = c.drafts.find((d) => d.sponsor === env.seat);
  const amend = c.stage === 'amendments';
  const offered = c.amendments.filter((a) => a.seat === env.seat).length;
  const left = env.scenario.congress.amendmentsPerSeat - offered;
  const acts = cols.map((_, n): Kid => {
      const d = cols[n]!.draft;
      if (!d) return canTable && !mine ? press(role === 'repair' ? 'Write the first proposal' : 'Write an alternative', {
        id: 'table', x: 20, y: 200, hint: role === 'repair' ? 'The order in dispute affects your delegation, so you propose first.' : 'Each delegation may write one alternative to the first proposal.',
        confirm: (mm) => openPanel(mm, { kind: 'draft', role, terms: firstDraft(env, c) }),
      }, on, { sign: 'plan', kind: 'main' }) : null;
      const signs = env.seat !== null && asked(d.terms).includes(env.seat);
      const signed = env.seat !== null && d.signedBy.includes(env.seat);
      return h('div.stack', null,
        signs ? press(signed ? 'Signed' : `Sign version ${d.version}`, {
          id: `sign:${d.id}`, ...subjectOf(d.terms), x: 20 + n * 25, y: 200, hint: 'This proposal asks more of your delegation. Without your signature it is dropped before the vote.',
          confirm: (mm) => (signed ? { model: mm } : send(mm, env, [{ type: 'signBurden', draft: d.id, version: d.version }], { notice: `Signed: version ${d.version}.` })),
        }, on, { sign: signed ? 'tick' : 'signature', ...(signed ? { off: 'Your delegation has signed this version.' } : { kind: 'main' }) }) : null,
        amend && env.seat !== null ? press(left > 0 ? 'Offer an amendment' : 'Amendment offered', {
          id: `amend:${d.id}`, ...subjectOf(d.terms), x: 20 + n * 25, y: 201, hint: 'Changes one order in this proposal, and what is given in return.',
          confirm: (mm) => (left > 0 ? openPanel(mm, { kind: 'amend', draft: d.id, version: d.version, terms: firstAmendment(env, d) }) : refuse(mm, 'Your delegation has no amendment left this session.')),
        }, on, { sign: 'ask', ...(left > 0 ? {} : { off: 'Your delegation has no amendment left this session.' }) }) : null,
        !amend && env.seat !== null && d.role === 'alternative' && d.sponsor !== env.seat ? press(d.endorsedBy.includes(env.seat) ? 'Supported' : 'Support it', {
          id: `endorse:${d.id}`, ...subjectOf(d.terms), x: 20 + n * 25, y: 201, hint: 'Of several alternatives, the one with most support goes to the vote.',
          confirm: (mm) => (d.endorsedBy.includes(env.seat!) ? { model: mm } : send(mm, env, [{ type: 'endorseDraft', draft: d.id }])),
        }, on, { sign: 'tick', ...(d.endorsedBy.includes(env.seat) ? { chosen: true } : {}) }) : null, ...shown(env, d, n, on));
  });
  return h('div', null,
    comparison(env, cols, [...texts(env, cols), { name: '', term: null, sign: null, cells: acts, kind: 'acts-of' }]),
    c.amendments.length === 0 ? null : h('div.amendments', null, part('Amendments', 'amendment', String(c.amendments.length)), ...c.amendments.map((a, n) => {
      const d = c.drafts.find((x) => x.id === a.draft);
      const answers = d?.sponsor === env.seat && a.answer === 'open';
      return h('div.amendment', { class: a.answer }, sign(seatSign(env.scenario, a.seat)), h('div', null, h('p', null, h('b', null, seatName(env, a.seat)), ` to "${d?.terms.title ?? ''}", version ${a.version}`), h('p', null, amendmentLine(env, a.terms))),
        answers ? h('div.row', null,
          press('Accept', { id: `accept:${a.id}`, x: 20, y: 220 + n, hint: 'The proposal becomes a new version. Every delegation that signed must sign again.', confirm: (mm) => answer(mm, env, a.id, true) }, on, { sign: 'tick' }),
          press('Refuse', { id: `decline:${a.id}`, x: 40, y: 220 + n, confirm: (mm) => answer(mm, env, a.id, false) }, on, { sign: 'stopped' }))
          : { open: tag('ask', 'No answer yet', 'plain'), accepted: tag('tick', 'Accepted', 'sound'), declined: tag('stopped', 'Refused', 'plain') }[a.answer]);
    })),
    c.drafts.length > 0 ? botsLine(env, c, null, on) : null);
}
const answer = (m: Model, env: Game, amendment: AmendmentId, accept: boolean): Result =>
  send(m, env, [{ type: 'answerAmendment', amendment, accept }], { notice: accept ? 'Accepted. The new version needs every signature again.' : 'Refused.' });

export function changeLine(env: Game, c: OrderChange): string {
  const name = c.order === null ? 'A new order' : orderTitle(env, c.order);
  const from = roundName(env.scenario.length, c.firstRound);
  return c.terms === null ? `${name} ends from ${from}.` : `${name}, from ${from}: ${termsLine(env, c.terms)}.`;
}
export const burdenLine = (env: Game, b: Burden): string => `${b.group === null ? 'The whole district' : groupName(env, b.group)}: ${[
  ...(b.shifts > 0 ? [`${fig(b.shifts)} shifts a week more`] : []), ...b.goods.map((q) => `${goods(env, q.amount, q.good)} more`),
].join(' and ') || 'nothing more'}`;
const pledgeLine = (env: Game, p: PledgeTerms): string => `${seatName(env, p.giver)} promises ${seatName(env, p.recipient)} ${uncap(thingLine(env, p.thing))} by ${roundName(env.scenario.length, p.dueRound)}. If it is missed: ${uncap(fallbackLine(env, p.fallback))}.`;
export const amendmentLine = (env: Game, t: AmendmentTerms): string => [t.change ? changeLine(env, t.change) : '', ...t.burdens.map((b) => `${seatName(env, b.seat)} is asked for more. ${burdenLine(env, b)}.`), ...t.pledges.map((p) => pledgeLine(env, p))].filter(Boolean).join(' ');

/** The places a proposal is about, each on the map. */
const shown = (env: Game, d: DraftState | null, n: number, on: string | null): Kid[] => (d?.terms.changes ?? []).map((x, k) => (x.order === null ? null : where(env, x.order, `where:${d!.id}:${k}`, 20 + n * 25, 210 + k, on)));
/** What each choice proposes, and who is asked for more by it. */
function texts(env: Game, cols: readonly { draft: DraftState | null }[]): Above[] {
  const says = ({ draft: d }: { draft: DraftState | null }): Kid => (d === null ? 'Every order continues as it is.' : h('div.text', null,
    ...d.terms.changes.map((x) => h('p', null, changeLine(env, x))),
    ...d.terms.pledges.map((p) => h('p', null, sign('signature'), h('span', null, pledgeLine(env, p))))));
  const gives = ({ draft: d }: { draft: DraftState | null }): Kid => (d === null ? h('span.none', null, 'Nobody') : asked(d.terms).length === 0 ? h('span.none', null, 'Nobody') : signatures(env, d.terms, d.signedBy));
  return [{ name: 'Proposed', term: null, sign: 'plan', cells: cols.map(says) }, { name: 'Who gives more', term: 'burden', sign: 'out', cells: cols.map(gives) }];
}
/** Who is asked for more, what it is, and whether it has signed. */
const signatures = (env: Game, t: DraftTerms, by: readonly SeatId[] | null): VNode => h('ul.signers', null, ...asked(t).map((s) => h('li', null, sign(seatSign(env.scenario, s)),
  h('div', null, h('b', null, seatName(env, s)), h('small', null, t.burdens.filter((b) => b.seat === s).map((b) => burdenLine(env, b)).join('; ') || 'a promise')), by === null ? null : by.includes(s) ? tag('tick', 'signed', 'sound') : tag('signature', 'not signed'))));

/** How each bot would vote as things stand, and the first difference that decides it. */
function botsLine(env: Game, c: CongressState, hypothetical: { draft: DraftId; terms: DraftTerms } | null, on: string | null): VNode | null {
  const bots = env.state.seats.filter((s) => s.control !== 'player' && s.votes);
  if (bots.length === 0) return null;
  const which = c.stage === 'finalVote' || c.drafts.length < 2 ? 'finalVote' : 'draftVote';
  return h('table.bots', null, h('thead', null, h('tr', null, h('th', { colspan: 3, 'data-t': 'bot-vote' }, hypothetical ? 'Bot votes if amended' : 'Bot votes now'))),
    h('tbody', null, ...bots.map((s, n) => {
      const v = voteIf(env, s.id, which, hypothetical?.draft ?? null, hypothetical?.terms ?? null);
      return h('tr', null, cell('th', null, { id: `bot:${s.id}`, x: 45, y: 40 + (hypothetical ? 0 : 200) + n, hint: 'A bot compares the choices row by row, in the order its line ranks the rows. The first row that differs decides its vote.' }, on, sign(seatSign(env.scenario, s.id)), h('span', null, seatName(env, s.id))), ...(v ? [h('td', null, choiceName(c, v.choice, which)), h('td', null, reasonLine(v.reason))] : [worked(), h('td', null)]));
    })));
}
const choiceName = (c: CongressState, id: DraftId | null, which: 'draftVote' | 'finalVote'): string =>
  (id === null ? (which === 'draftVote' ? 'Neither proposal' : 'No change') : c.drafts.find((d) => d.id === id)?.terms.title ?? 'A dropped proposal');

function ballot(env: Game, m: Model, c: CongressState, on: string | null): VNode {
  const which = c.stage === 'draftVote' ? 'draftVote' : 'finalVote';
  const options: (DraftId | null)[] = which === 'draftVote' ? [...c.drafts.map((d) => d.id), null] : [...(c.surviving === null ? [] : [c.surviving]), null];
  const mine = c.ballots.find((b) => b.ballot === which && b.seat === env.seat);
  const voters = env.state.seats.filter((s) => s.votes);
  const majority = Math.floor(voters.length / 2) + 1;
  const may = env.seat !== null && env.state.seats[env.seat]!.votes;
  const cols = columns(env, c).filter((x) => x.draft === null || options.includes(x.draft.id));
  const votes = cols.map(({ draft }, n): Kid => {
    const id = draft?.id ?? null;
    const cast = c.ballots.filter((b) => b.ballot === which && b.choice === id);
    return h('div.stack', null, press(choiceName(c, id, which), {
      id: `vote:${id ?? 'none'}`, ...subjectOf(draft?.terms), x: 20 + n * 25, y: 200, later: id === null, hint: may ? 'Casts your delegation\'s one vote for this. It also marks you ready.' : 'Your delegation can speak here and has no vote.',
      confirm: (mm) => (may ? { ...send(mm, env, [{ type: 'vote', ballot: which, choice: id }], { notice: 'Your vote is cast.' }), sound: 'ballot' } : refuse(mm, 'Your delegation can speak here and has no vote.')),
    }, on, { sign: 'ballot', kind: 'vote', chosen: mine !== undefined && mine.choice === id, ...(may ? {} : { off: 'Your delegation can speak here and has no vote.' }) }),
    cast.length === 0 ? h('p.small', null, 'No votes yet') : h('p.voters', null, ...cast.map((v) => h('span', null, sign(seatSign(env.scenario, v.seat)), seatName(env, v.seat)))), ...shown(env, draft, n, on));
  });
  const cast = c.ballots.filter((b) => b.ballot === which).length;
  return h('div.voting', null,
    h('div.rule', null, sign('ballot'), h('p', null, which === 'finalVote' ? [h('b', null, `${majority} of ${voters.length} votes adopt the proposal. `), 'Each delegation has one vote. Otherwise every order continues as it is. A compulsory delivery stays compulsory. No new building can start until the next Congress adopts a proposal.']
      : [h('b', null, 'The proposal with most votes goes to the final vote. '), `${plural(cast, 'vote')} of ${voters.length} cast.`])),
    comparison(env, cols, [{ name: 'Your vote', term: null, sign: null, cells: votes, kind: 'acts-of' }, ...texts(env, cols)]),
    c.ballots.some((b) => b.ballot === which && b.reason !== null) ? h('table.bots', null, h('thead', null, h('tr', null, h('th', { colspan: 3 }, 'What decided it'))),
      h('tbody', null, ...c.ballots.filter((b) => b.ballot === which && b.reason !== null).map((b, n) => h('tr', null, cell('th', null, { id: `bot:${b.seat}`, x: 45, y: 240 + n, hint: 'The first row on which the choices differed, in the order its line ranks them.' }, on, sign(seatSign(env.scenario, b.seat)), h('span', null, seatName(env, b.seat))), h('td', null, choiceName(c, b.choice, which)), h('td', null, reasonLine(b.reason!)))))) : botsLine(env, c, null, on));
}

// Between sessions.

function between(env: Game, m: Model, on: string | null): VNode {
  const k = env.scenario.congress;
  const l = env.scenario.length;
  let next: number | null = null;
  for (let s = 0, year = k.firstYear; (k.sessions === null || s < k.sessions) && (l.years === null || year <= l.years) && s < 99; s++, year += k.everyYears) {
    const at = roundAt(l, year, k.beforeRound);
    if (at > env.state.clock.round) { next = at; break; }
  }
  return h('section.sheet.congress.between', { key: 'between' }, h('div.main', null,
    h('header.opening', null, h('span.face', null, sign('people')), h('div', null, h('h2', null, next === null ? 'The Congress does not meet again' : `The Congress meets before ${roundName(l, next)}`), h('p.small', null, next === null ? 'Every promise still holds.' : 'Until then every promise holds. You can appeal at any time.'))),
    part('Promises', 'promise'),
    env.state.pledges.length === 0 ? h('p.small', null, 'No promise has been made. A promise names who gives, who receives, how much, by when, and what happens if it is missed.')
      : h('table.readback', null, promiseHead(), h('tbody', null, ...env.state.pledges.map((p, n) => h('tr', { class: p.status === 'missed' ? 'missed' : '' }, ...promise(env, p), h('td.n', null, fig(p.received)),
        h('td.verdict', null, tag(STATUS_SIGNS[p.status], STATUS[p.status], p.status === 'missed' ? 'bad' : p.status === 'kept' ? 'sound' : 'plain'), (p.status === 'open' || p.status === 'missed') && p.terms.recipient === env.seat ? press('Release it', {
          id: `release:${p.id}`, x: 80, y: 200 + n, hint: 'It is owed to you, so only you can release it. A released promise need not be kept.', confirm: (mm) => send(mm, env, [{ type: 'releasePledge', pledge: p.id }], { notice: 'The promise is released.' }),
        }, on, { kind: 'small' }) : null))))),
    forecasts(env, on),
    appeals(env, m, null, on)));
}

function forecasts(env: Game, on: string | null): VNode {
  return h('div', null, part('Predictions', 'prediction'), env.state.theses.length === 0 ? h('p.small', null, 'No prediction is registered. A prediction says what an order will do, with a number and a date. Open an order the Congress adopted to register one.')
    : h('table.readback', null, h('tbody', null, ...env.state.theses.map((t, n) => h('tr', { class: t.verdict === 'refuted' ? 'missed' : '' }, h('th', null, sign(seatSign(env.scenario, t.seat)), h('span', null, seatName(env, t.seat))), h('td', null, thesisLine(env, t.terms)), h('td', null, cap(roundName(env.scenario.length, t.terms.dueRound))),
      h('td.verdict', null, tag(t.verdict === 'open' ? 'round' : t.verdict === 'refuted' ? 'warn' : 'tick', cap(t.verdict), t.verdict === 'refuted' ? 'bad' : t.verdict === 'open' ? 'plain' : 'sound'), t.verdict === 'open' && t.seat === env.seat ? press('Correct it in public', {
        id: `correct:${t.id}`, x: 80, y: 250 + n, hint: 'The prediction stays on record, with your correction beside it.',
        confirm: (mm) => send(mm, env, [{ type: 'correctThesis', thesis: t.id, text: 'We were wrong about this, and we say so before the date.', saves: t.order }], { notice: 'The correction is in the minutes.' }),
      }, on, { kind: 'small' }) : null))))));
}
const thesisLine = (env: Game, t: ThesisTerms): string => `${measureLine(env, t.measure)}: ${t.change > 0 ? '+' : ''}${fig(t.change)}${t.protects ? `, without harm to: ${uncap(measureLine(env, t.protects))}` : ''}${t.forecastsFailure ? '. It says the order will fail' : ''}`;

// Writing a draft or an amendment.

/** What a change newly asks of councils: the crew that fits a kit, the loads a giver adds. */
export function burdensOf(env: Game, x: OrderChange): Burden[] {
  const t = x.terms;
  if (t === null) return [];
  if (t.kind === 'kit' && t.technique !== null && t.way === 'fitter') {
    const shifts = env.scenario.techniques[t.technique]!.fitting?.shifts ?? [];
    const total = sum(shifts.map((s) => s.shifts));
    if (total === 0) return [];
    const home = env.scenario.regions.filter((r) => env.state.regions[r.id]!.seat === x.giver).map((r) => r.id);
    const group = env.scenario.groups.find((g) => home.includes(g.region) && shifts.every((s) => s.skill === null || g.skills.some((k) => k.skill === s.skill)));
    return [{ seat: x.giver, group: group?.id ?? null, shifts: total, goods: [] }];
  }
  if (t.kind === 'delivery') {
    const now = env.state.orders.find((o) => o.id === x.order)?.terms;
    const more = sub(sum(t.byRound), now?.kind === 'delivery' ? sum(now.byRound) : FIXED_ZERO);
    return more > 0 ? [{ seat: x.giver, group: null, shifts: FIXED_ZERO, goods: [{ good: t.good, amount: more }] }] : [];
  }
  return [];
}
/** The recipient of a kit is the council of the place it goes to. */
function owedTo(env: Game, t: OrderTerms, now: SeatId | null): SeatId | null {
  return t.kind === 'kit' && t.site !== null ? env.state.regions[env.scenario.sites[t.site]!.region]!.seat : now;
}
function titleOf(env: Game, x: OrderChange): string {
  const name = x.order === null ? 'A new order' : orderTitle(env, x.order);
  if (x.terms === null) return `${name} ends`;
  if (x.terms.kind === 'kit') return x.terms.site === null || x.terms.technique === null ? `${name} waits` : `${name}: ${uncap(techniqueName(env, x.terms.technique))}`;
  if (x.terms.kind === 'delivery' || x.terms.kind === 'travel') return `${name}: ${fig(sum(x.terms.byRound))} a year`;
  return `${name} is changed`;
}
function withChange(env: Game, t: DraftTerms, x: OrderChange): DraftTerms {
  const change = { ...x, recipient: x.terms === null ? x.recipient : owedTo(env, x.terms, x.recipient) };
  return { ...t, title: titleOf(env, change), changes: [change, ...t.changes.slice(1)], burdens: burdensOf(env, change) };
}
export function firstDraft(env: Game, c: CongressState): DraftTerms {
  const o = env.state.orders.find((x) => x.id === c.dispute!.order)!;
  let terms = o.terms;
  if (terms.kind === 'kit' && terms.site === null) {
    // Opens on a place of the seat's own when it has one, as its first proposal.
    const all = places(env.scenario, terms.kitType);
    const own = all.find((p) => env.state.regions[env.scenario.sites[p.site]!.region]!.seat === env.seat) ?? all[0];
    if (own) terms = { ...terms, site: own.site, technique: own.technique.id, service: trainsFor(env, o.giver, own.site)[0] ?? null };
  }
  return withChange(env, { title: '', changes: [], burdens: [], pledges: [] }, { order: o.id, terms, giver: o.giver, recipient: o.recipient, firstRound: Math.max(o.firstRound, env.state.clock.round), lastRound: o.lastRound });
}
export function firstAmendment(env: Game, d: DraftState): AmendmentTerms {
  const giver = d.terms.changes[0]?.recipient ?? d.sponsor;
  return { change: d.terms.changes[0] ?? null, burdens: [], pledges: env.seat === null || giver === env.seat ? [] : [firstPledge(env, giver, env.seat)] };
}
const regionOf = (env: Game, seat: SeatId) => env.scenario.regions.find((r) => env.state.regions[r.id]!.seat === seat)!.id;

function firstPledge(env: Game, giver: SeatId, recipient: SeatId): PledgeTerms {
  return { giver, recipient, thing: thingOf(env, 'goods', giver, recipient, fx(2)), dueRound: lastDue(env, env.state.clock.round + env.scenario.length.roundsPerYear - 1), fallback: { kind: 'firstAppeal' } };
}
function lastDue(env: Game, round: number): number {
  const l = env.scenario.length;
  return l.years === null ? round : Math.min(round, l.years * l.roundsPerYear - 1);
}
/** A thing one council can promise another, with a train that can carry it. */
function thingOf(env: Game, kind: 'goods' | 'shifts', giver: SeatId, recipient: SeatId, amount: Fixed): PledgeThing {
  const from = regionOf(env, giver); const to = regionOf(env, recipient);
  const service = env.scenario.services.find((s) => s.from === from && s.to === to && s.freightSlots > 0)?.id;
  const good = env.state.orders.find((o) => o.giver === giver && o.terms.kind === 'delivery')?.terms;
  // What it already sends, or something it has in store. A council with neither promises work.
  const stored = env.scenario.goods.find((g) => g.onSheet && g.lasts === 'stored' && !g.meansOfProduction && env.scenario.sites.some((s) => s.region === from && (env.state.reported.stock[s.id] ?? []).some((q) => q.good === g.id && q.amount > 0)));
  if (kind === 'shifts' || service === undefined || (!stored && !good)) return { kind: 'shifts', skill: null, shifts: amount, to };
  return { kind: 'goods', good: good?.kind === 'delivery' ? good.good : stored!.id, amount, from, to, service };
}
const amountOf = (t: PledgeThing): Fixed => (t.kind === 'goods' ? t.amount : t.kind === 'shifts' ? t.shifts : FIXED_ONE);

/** What a promise takes from the council that gives it, for its signature. */
export const burdenOfPledge = (p: PledgeTerms): Burden[] => (p.thing.kind === 'goods' ? [{ seat: p.giver, group: null, shifts: FIXED_ZERO, goods: [{ good: p.thing.good, amount: p.thing.amount }] }]
  : p.thing.kind === 'shifts' ? [{ seat: p.giver, group: null, shifts: p.thing.shifts, goods: [] }] : []);

function changeEditor(env: Game, m: Model, x: OrderChange, on: string | null, y: number, set: (m: Model, x: OrderChange) => Result): VNode[] {
  const o = env.state.orders.find((q) => q.id === x.order);
  const t = x.terms;
  const end = picks('The order', [{ value: false, word: 'Continues', sign: 'go' }, { value: true, word: 'Ends', sign: 'stopped' }], t === null, { id: 'end', x: 0, y }, (mm, ended) => set(mm, { ...x, terms: ended ? null : o?.terms ?? null }), on);
  if (t === null) return [end];
  if (t.kind === 'kit') {
    const all = places(env.scenario, t.kitType);
    const now = all.find((p) => p.site === t.site && p.technique.id === t.technique) ?? all[0]!;
    return [end,
      choose('The kit goes to', all.map((p) => ({ value: p, word: [siteName(env, p.site), h('small', null, p.technique.name)], sign: siteSign(env.scenario, p.site), hint: p.technique.makes.need })), now, { id: 'place', x: 0, y: y + 1 },
        (mm, p) => set(mm, { ...x, terms: { ...t, site: p.site, technique: p.technique.id, service: trainsFor(env, x.giver, p.site)[0] ?? null } }), on, placeOf(m)),
      picks('How it is fitted', [{ value: 'fitter' as const, word: 'A fitter comes', sign: 'seats' }, { value: 'drawings' as const, word: 'Drawings first', sign: 'plan' }], t.way, { id: 'way', x: 0, y: y + 2 }, (mm, way) => set(mm, { ...x, terms: { ...t, way } }), on),
      picks('Who holds it', [{ value: 'commonPlan' as const, word: 'The common plan', sign: 'people' }, { value: 'localCouncil' as const, word: 'The local council', sign: 'homes' }], t.custody, { id: 'custody', x: 0, y: y + 3 }, (mm, custody) => set(mm, { ...x, terms: { ...t, custody } }), on),
    ];
  }
  if (t.kind === 'delivery' || t.kind === 'travel') {
    return [end, h('div.rounds', null, part('Each round'), h('div', null, ...t.byRound.map((v, i) => amount(roman(i + 1), fig(v), {
      id: `round:${i}`, x: (i % 2) * 10, y: y + 1 + Math.floor(i / 2), adjust: (mm, n, large) => set(mm, { ...x, terms: { ...t, byRound: t.byRound.map((b, k) => (k === i ? stepped(b, n, large, 1, 5) : b)) } }),
    }, on))))];
  }
  return [end, h('p.plain', null, termsLine(env, t))];
}

/** Rounds from now on in which something can fall due: two years of them, and the one that holds. */
function dueRounds(env: Game, held: number): Option<number>[] {
  const from = env.state.clock.round;
  const last = Math.max(held, lastDue(env, from + 2 * env.scenario.length.roundsPerYear - 1));
  return Array.from({ length: last - from + 1 }, (_, i) => ({ value: from + i, word: cap(roundName(env.scenario.length, from + i)), sign: 'round' as const }));
}
const seatOptions = (env: Game, all: readonly SeatId[]): Option<SeatId>[] => all.map((s) => ({ value: s, word: seatName(env, s), sign: seatSign(env.scenario, s) }));

function pledgeEditor(env: Game, m: Model, p: PledgeTerms | undefined, on: string | null, y: number, set: (m: Model, p: PledgeTerms | null) => Result): VNode[] {
  const seats = env.state.seats.map((s) => s.id);
  const me = env.seat ?? seats[0]!;
  const given = toggle('A promise in return', p !== undefined, { id: 'pledge', x: 0, y, hint: 'What one delegation owes another in return, and by when.' }, (mm, yes) => set(mm, yes ? firstPledge(env, seats.find((s) => s !== me)!, me) : null), on);
  if (!p) return [given];
  const t = p.thing;
  const kind = t.kind === 'shifts' ? 'shifts' : 'goods';
  const renew = (giver: SeatId, recipient: SeatId, k: 'goods' | 'shifts' = kind): PledgeTerms => ({ ...p, giver, recipient, thing: thingOf(env, k, giver, recipient, amountOf(t)), fallback: { kind: 'firstAppeal' } });
  const mine = env.scenario.sites.filter((s) => env.state.regions[s.region]!.seat === p.giver);
  const theirs = env.scenario.sites.filter((s) => env.state.regions[s.region]!.seat === p.recipient);
  const fallbacks: Fallback[] = [{ kind: 'firstAppeal' }, { kind: 'shifts', shifts: fx(2), to: regionOf(env, p.recipient) },
    ...theirs.filter((s) => s.kitSlots > 0).slice(0, 1).map((s): Fallback => ({ kind: 'nextKit', site: s.id })),
    ...(t.kind === 'goods' ? mine.filter((s) => env.state.sites[s.id]!.reserves.some((r) => r.good === t.good && r.purpose !== 'seed')).slice(0, 1).map((s): Fallback => ({ kind: 'openReserve', site: s.id, good: t.good, amount: t.amount })) : [])];
  const at = Math.max(0, fallbacks.findIndex((f) => f.kind === p.fallback.kind));
  const SIGNS: Record<Fallback['kind'], Sign> = { firstAppeal: 'appeal', shifts: 'shifts', nextKit: 'kit', openReserve: 'store' };
  return [given,
    choose('Who promises', seatOptions(env, seats.filter((s) => s !== p.recipient)), p.giver, { id: 'giver', x: 0, y: y + 1 }, (mm, s) => set(mm, renew(s, p.recipient)), on, placeOf(m)),
    choose('To', seatOptions(env, seats.filter((s) => s !== p.giver)), p.recipient, { id: 'to', x: 0, y: y + 2 }, (mm, s) => set(mm, renew(p.giver, s)), on, placeOf(m)),
    picks('What', [{ value: 'goods' as const, word: 'Goods', sign: t.kind === 'goods' ? goodSign(env.scenario, t.good) : 'freight', hint: 'Goods can only be promised where a train runs from one to the other.' }, { value: 'shifts' as const, word: 'Shifts a week', sign: 'shifts' }], kind, { id: 'thing', x: 0, y: y + 3 }, (mm, k) => set(mm, renew(p.giver, p.recipient, k)), on),
    amount('How much', thingLine(env, t), { id: 'amount', x: 0, y: y + 4, adjust: (mm, n, large) => { const v = stepped(amountOf(t), n, large, 1, 5, 1000); return set(mm, { ...p, thing: t.kind === 'goods' ? { ...t, amount: v } : t.kind === 'shifts' ? { ...t, shifts: v } : t }); } }, on, t.kind === 'goods' ? goodSign(env.scenario, t.good) : 'shifts'),
    choose('By the end of', dueRounds(env, p.dueRound), p.dueRound, { id: 'due', x: 0, y: y + 5 }, (mm, dueRound) => set(mm, { ...p, dueRound }), on, placeOf(m)),
    h('div.stacked', null, picks('If it is missed', fallbacks.map((f) => ({ value: f, word: cap(fallbackLine(env, f)), sign: SIGNS[f.kind] })), fallbacks[at]!, { id: 'fallback', x: 0, y: y + 6 }, (mm, fallback) => set(mm, { ...p, fallback }), on)),
  ];
}

export function draftPanel(env: Game, m: Model, p: Extract<Panel, { kind: 'draft' }>, on: string | null): VNode {
  const x = p.terms.changes[0]!;
  const set = (mm: Model, terms: DraftTerms): Result => changePanel(mm, { ...p, terms });
  const pledge = p.terms.pledges[0];
  const own = burdensOf(env, x);
  const ready = x.terms === null || x.terms.kind !== 'kit' || x.terms.site !== null;
  return h('div.panel.wide.side.writing', { key: 'draft' }, h('header', null, h('h2', null, p.terms.title), h('p.small', null, p.role === 'repair' ? 'The first proposal' : 'An alternative')),
    h('div.two', null,
      h('div', null, ...changeEditor(env, m, x, on, 0, (mm, c) => { const t = withChange(env, p.terms, c); return set(mm, { ...t, burdens: [...t.burdens, ...t.pledges.flatMap(burdenOfPledge)] }); }),
        ...pledgeEditor(env, m, pledge, on, 20, (mm, q) => set(mm, { ...p.terms, pledges: q ? [q] : [], burdens: [...own, ...(q ? burdenOfPledge(q) : [])] }))),
      h('div', null, comparison(env, [{ title: 'No change', c: compare(env, null) }, { title: 'This proposal', c: compare(env, p.terms) }]),
        part('Who must sign', 'burden'), asked(p.terms).length === 0 ? h('p.small', null, 'Nobody. It asks no delegation for more.') : signatures(env, p.terms, null))),
    ends(on, 60, main('Put to the Congress', {
      id: 'tabled', x: 30, y: 60, hint: 'Every delegation will see it and can vote on it. So far only you can see it.',
      confirm: (mm) => (ready ? send(mm, env, [{ type: 'tableDraft', role: p.role, draft: p.terms }], { close: true, notice: 'Your proposal is before the Congress.' }) : refuse(mm, 'Choose where the kit goes first.')),
    }, on, 'people'), 'Cancel'));
}

/** A draft as it would read with an amendment accepted. */
export function amended(t: DraftTerms, a: AmendmentTerms): DraftTerms {
  return { ...t, changes: a.change === null ? t.changes : t.changes.map((c) => (c.order === a.change!.order ? a.change! : c)), burdens: [...t.burdens, ...a.burdens], pledges: [...t.pledges, ...a.pledges] };
}

export function amendPanel(env: Game, m: Model, p: Extract<Panel, { kind: 'amend' }>, on: string | null): VNode {
  const c = env.state.congress;
  const d = c?.drafts.find((x) => x.id === p.draft);
  if (!c || !d) return side('amend', 'amend', head('plan', 'That proposal was dropped', '', note('')), ends(on, 0));
  const set = (mm: Model, terms: AmendmentTerms): Result => changePanel(mm, { ...p, terms: { ...terms, burdens: terms.pledges.flatMap(burdenOfPledge) } });
  const terms = hypothetical(p, d.terms);
  const stale = d.version !== p.version;
  return h('div.panel.wide.side.writing', { key: 'amend' }, h('header', null, h('h2', null, d.terms.title), h('p.small', null, `An amendment to version ${p.version}`)),
    stale ? trouble(`The proposal is now at version ${d.version}. Close this and start a new amendment.`) : null,
    h('div.two', null, h('div', null,
      ...(p.terms.change ? changeEditor(env, m, p.terms.change, on, 0, (mm, change) => set(mm, { ...p.terms, change: { ...change, recipient: change.terms ? owedTo(env, change.terms, change.recipient) : change.recipient } })) : []),
      ...pledgeEditor(env, m, p.terms.pledges[0], on, 20, (mm, q) => set(mm, { ...p.terms, pledges: q ? [q] : [] }))),
    h('div', null, comparison(env, [{ title: 'No change', c: compare(env, null) }, { title: `Version ${d.version}`, c: d.comparison }, { title: 'As amended', c: compare(env, terms) }]),
      botsLine(env, c, { draft: d.id, terms }, on))),
    ends(on, 60, main('Offer the amendment', {
      id: 'offer', x: 30, y: 60, hint: 'The delegation that wrote the proposal accepts or refuses it. If accepted, every delegation asked for more must sign.',
      confirm: (mm) => (stale ? refuse(mm, 'The proposal has changed since you opened it.') : send(mm, env, [{ type: 'amend', draft: p.draft, version: p.version, amendment: p.terms }], { close: true, notice: 'Your amendment is offered. The delegation that wrote the proposal answers.' })),
    }, on, 'ask'), 'Cancel'));
}
/** One object for one panel, so that its preview is worked once. */
const drafted = new WeakMap<object, { base: DraftTerms; terms: DraftTerms }>();
function hypothetical(p: Extract<Panel, { kind: 'amend' }>, base: DraftTerms): DraftTerms {
  const had = drafted.get(p);
  if (had && had.base === base) return had.terms;
  const terms = amended(base, p.terms);
  drafted.set(p, { base, terms });
  return terms;
}

// Lines and forecasts.

export function linePanel(env: Game, m: Model, p: Extract<Panel, { kind: 'line' }>, on: string | null): VNode {
  const now = env.scenario.lines[env.state.seats[env.seat ?? 0]!.line]!;
  const l = env.scenario.lines[p.line]!;
  const open = env.state.clock.phase === 'congress';
  return side('line', 'speaks', h('header', null, h('h2', null, 'Your line'), h('p.small', null, 'A line is the argument your delegation makes in public about what to do first. It gives no bonus and has no cost.')),
    h('div.stacked', null, picks(null, env.scenario.lines.map((x) => ({ value: x.id, word: x.name, sign: 'ask' as const })), p.line, { id: 'line', x: 0, y: 0 }, (mm, line) => changePanel(mm, { kind: 'line', line }), on)),
    h('p.argument', null, l.argument), h('dl.facts', null, h('dt', null, sign('kit'), 'Where kits should go'), h('dd', null, l.onKits), h('dt', null, sign('ask'), 'What would change its mind'), h('dd', null, l.changesMindWhen)),
    ends(on, 60, l.id === now.id ? tag('tick', 'This is your line now', 'plain') : main('Take this line', {
      id: 'take', x: 30, y: 60, hint: open ? 'The change goes in the minutes. Your open predictions are still judged.' : 'You can change your line only while the Congress is in session.',
      confirm: (mm) => (open ? send(mm, env, [{ type: 'changeLine', line: l.id, reason: now.changesMindWhen }], { close: true, notice: 'Your line is changed. The minutes record it.' }) : refuse(mm, 'You can change your line only while the Congress is in session.')),
    }, on, 'ask')));
}

export function firstThesis(env: Game, order: { terms: OrderTerms }): ThesisTerms {
  const line = env.scenario.lines[env.state.seats[env.seat ?? 0]!.line]!;
  const kind = line.theses[0]?.measures ?? 'longestWeek';
  const t = order.terms;
  const site = t.kind === 'kit' && t.site !== null ? t.site : env.scenario.sites[0]!.id;
  return { measure: measureOf(env, kind, site, t), change: kind === 'stock' || kind === 'output' ? fx(1) : fx(-1), dueRound: lastDue(env, env.state.clock.round + env.scenario.length.roundsPerYear), protects: line.theses[0]?.protects ? measureOf(env, line.theses[0].protects, site, t) : null, control: null, forecastsFailure: false };
}
function measureOf(env: Game, kind: Measure['kind'], site: number, t: OrderTerms): Measure {
  const s = env.scenario.sites[site]!;
  const region = t.kind === 'delivery' ? t.to : s.region;
  const need = env.state.planned.finalUses[0]?.good ?? env.scenario.goods[0]!.id;
  const made = t.kind === 'kit' && t.technique !== null ? env.scenario.techniques[t.technique]!.makes.goods[0] : undefined;
  const stored = env.scenario.goods.find((g) => g.lasts === 'stored' && g.onSheet)!.id;
  switch (kind) {
    case 'needsMissed': return { kind, region, good: need };
    case 'longestWeek': return { kind, region };
    case 'stock': return { kind, region, good: stored };
    case 'output': return { kind, site: s.id, good: made ?? need };
    case 'shiftsNeeded': return { kind, site: s.id };
    case 'ecology': return env.scenario.stocks[0] ? { kind, stock: env.scenario.stocks[0].id } : { kind: 'longestWeek', region };
  }
}
export function thesisPanel(env: Game, m: Model, p: Extract<Panel, { kind: 'thesis' }>, on: string | null): VNode {
  const o = env.state.orders.find((x) => x.id === p.order)!;
  const site = o.terms.kind === 'kit' && o.terms.site !== null ? o.terms.site : env.scenario.sites[0]!.id;
  const kinds: Measure['kind'][] = ['needsMissed', 'longestWeek', 'stock', 'output', 'shiftsNeeded', ...(env.scenario.stocks.length > 0 ? ['ecology' as const] : [])];
  const set = (mm: Model, t: Partial<ThesisTerms>): Result => changePanel(mm, { ...p, terms: { ...p.terms, ...t } });
  const t = p.terms;
  const MEASURES: Record<Measure['kind'], Sign> = { needsMissed: 'meals', longestWeek: 'shifts', stock: 'store', output: 'works', shiftsNeeded: 'crew', ecology: 'water' };
  const option = (k: Measure['kind']): Option<Measure['kind'] | null> => ({ value: k, word: measureLine(env, measureOf(env, k, site, o.terms)), sign: MEASURES[k] });
  return side('thesis', 'thesis', head(orderSign(env.scenario, o), 'A prediction', o.title, key(`${t.change > 0 ? '+' : ''}${fig(t.change)}`, measureLine(env, t.measure))),
    choose('What is measured', kinds.map(option), t.measure.kind as Measure['kind'] | null, { id: 'measure', x: 0, y: 0 }, (mm, k) => set(mm, { measure: measureOf(env, k!, site, o.terms) }), on, placeOf(m)),
    amount('It will change by', `${t.change > 0 ? '+' : ''}${fig(t.change)}`, { id: 'change', x: 0, y: 1, adjust: (mm, n, large) => set(mm, { change: stepped(t.change, n, large, 0.5, 5, -Infinity) }) }, on, MEASURES[t.measure.kind]),
    choose('By the end of', dueRounds(env, t.dueRound), t.dueRound, { id: 'due', x: 0, y: 2 }, (mm, dueRound) => set(mm, { dueRound }), on, placeOf(m)),
    choose<Measure['kind'] | null>('Without harm to', [{ value: null, word: 'Nothing named', sign: 'stopped' }, ...kinds.map(option)], t.protects?.kind ?? null, { id: 'protects', x: 0, y: 3 }, (mm, k) => set(mm, { protects: k === null ? null : measureOf(env, k, site, o.terms) }), on, placeOf(m)),
    picks('It says the order will', [{ value: false, word: 'Succeed', sign: 'go' }, { value: true, word: 'Fail', sign: 'stopped', hint: 'You can predict failure even if you were outvoted. It stays on record and is judged like any other.' }], t.forecastsFailure, { id: 'failure', x: 0, y: 4 }, (mm, forecastsFailure) => set(mm, { forecastsFailure }), on),
    ends(on, 60, main('Register it', { id: 'freeze', x: 30, y: 60, hint: 'Once registered it cannot be changed. You can only correct it in public.', confirm: (mm) => send(mm, env, [{ type: 'registerThesis', order: p.order, terms: t }], { close: true, notice: 'The prediction is registered.' }) }, on, 'signature'), 'Cancel'));
}
