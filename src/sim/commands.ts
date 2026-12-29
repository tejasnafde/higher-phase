// Every command enters here. It is worked or refused with a reason, and a
// refusal leaves the world as it was: anything that throws halfway is undone.
import { SPEEDS } from '../shared/constants';
import { isBuildAct, type Command, type DefenceAct, type PlanningAct, type RefusalReason, type WordAct } from '../shared/commands';
import type { SeatId } from '../shared/ids';
import { id, type ThesisId } from '../shared/ids';
import type { BotReason } from '../shared/state';
import type { Reason } from './desk';
import { at, cloneWorld, F, homeShare, leads, minute, ONE, seatOf, type Ctx } from './base';
import { checkMandate, checkPledge, checkThesis, isRound, isText, known, oneOf, refused } from './check';
import { settlePledge } from './close';
import { applyCongress } from './congress';
import { invoke, makePledge } from './enact';
import { atControl, measure } from './measure';
import { applyPlanning } from './planning';
import { retirePower } from './verdict';

const PLANNING: ReadonlySet<string> = new Set<PlanningAct['type']>([
  'setFinalUse', 'setFloor', 'setLimit', 'setReserve', 'setRuns', 'setSpare', 'setRota', 'train', 'setOrder', 'offerOrder', 'signOrder', 'setService', 'askForTrain', 'answerTrain', 'setKit',
  'setTechnique', 'setGovernance', 'setSocialProduct', 'freeGood',
]);
const CONGRESS: ReadonlySet<string> = new Set(['appeal', 'tableDraft', 'endorseDraft', 'amend', 'answerAmendment', 'signBurden', 'vote']);

function applyWord(c: Ctx, seat: SeatId, a: WordAct): RefusalReason | null {
  const { s, w } = c;
  switch (a.type) {
    case 'pledge': {
      if (a.terms.giver !== seat) return 'notYourSeat';
      const terms = checkPledge(c, a.terms);
      if (refused(terms)) return terms;
      if (w.pledges.filter((p) => p.status === 'open' && p.terms.giver === seat).length >= 20) return 'limitReached';
      makePledge(c, terms, [seat], null);
      return null;
    }
    case 'releasePledge': {
      const p = w.pledges.find((x) => x.id === a.pledge);
      if (!p) return 'unknownId';
      if (p.terms.recipient !== seat) return 'notCreditor';
      if (p.status !== 'open' && p.status !== 'missed') return 'notPossible';
      settlePledge(c, p, 'released');
      for (const path of w.paths) path.reserved = path.reserved.filter((r) => r.pledge !== p.id);
      return null;
    }
    case 'registerThesis': {
      const o = w.orders.find((x) => x.id === a.order);
      if (!o) return 'unknownId';
      const parties = [o.giver, ...(o.recipient === null ? [] : [o.recipient])];
      if (o.basis !== 'adopted' && !parties.every((p) => o.signedBy.includes(p))) return 'notSigned';
      // It is frozen before the first dispatch it affects.
      if (o.status !== 'running' || (o.firstRound < w.clock.round && o.author?.round !== w.clock.round)) return 'roundGone';
      const period = s.length.planPeriodYears * s.length.roundsPerYear;
      if (w.theses.filter((t) => t.seat === seat && Math.floor(t.frozenRound / period) === Math.floor(w.clock.round / period)).length >= s.congress.thesesPerSeat) return 'limitReached';
      const terms = checkThesis(c, a.terms);
      if (refused(terms)) return terms;
      const made = id<ThesisId>(w.nextIds.thesis);
      w.nextIds.thesis += 1;
      w.theses.push({
        id: made, seat, order: o.id, line: at(w.seats, seat).line, terms, frozenRound: w.clock.round,
        baseline: {
          place: F(measure(c, terms.measure)), control: terms.control === null ? null : F(measure(c, atControl(c, terms.measure, terms.control))),
          protected: terms.protects === null ? null : F(measure(c, terms.protects)),
        },
        verdict: 'open', outcome: null, corrections: [],
      });
      c.ev.push({ type: 'thesisFrozen', thesis: made, seat });
      minute(c, seat, { kind: 'thesisFrozen', thesis: made });
      return null;
    }
    case 'correctThesis': {
      const t = w.theses.find((x) => x.id === a.thesis);
      if (!t || (a.saves !== null && !w.orders.some((o) => o.id === a.saves))) return 'unknownId';
      if (t.seat !== seat) return 'notYourSeat';
      if (!isText(a.text) || t.corrections.length >= 10) return 'notPossible';
      t.corrections.push({ round: w.clock.round, text: a.text, saved: a.saves });
      at(w.seats, seat).record.corrected.push({ thesis: t.id, saved: a.saves });
      c.ev.push({ type: 'thesisCorrected', thesis: t.id, seat });
      minute(c, seat, { kind: 'thesisCorrected', thesis: t.id });
      return null;
    }
    case 'changeLine': {
      // Before the first dispatch it is the lobby's choice; after that it is made in session.
      const opening = w.clock.round === 0 && w.clock.phase === 'revision';
      if (w.clock.phase !== 'congress' && !opening) return 'needsCongress';
      if (!known(s.lines, a.line)) return 'unknownId';
      if (!isText(a.reason)) return 'notPossible';
      const row = at(w.seats, seat);
      if (row.line === a.line) return 'notPossible';
      const from = row.line;
      row.line = a.line;
      if (opening) row.lineHistory = [{ line: a.line, round: 0 }];
      else {
        row.lineHistory.push({ line: a.line, round: w.clock.round });
        minute(c, seat, { kind: 'lineChanged', from, to: a.line, reason: a.reason });
      }
      c.ev.push({ type: 'lineChanged', seat, from, to: a.line });
      return null;
    }
    case 'answerProposal': {
      const p = w.proposals.find((x) => x.id === a.proposal);
      if (!p) return 'unknownId';
      if (!leads(w, seat, at(s.sites, p.site).region)) return 'notYourSeat';
      if (p.status !== 'open') return 'notPossible';
      p.status = a.accept === true ? 'accepted' : 'refused';
      c.ev.push({ type: 'proposal', proposal: p.id, site: p.site, what: p.status });
      return null;
    }
    case 'sendWorkTeam': {
      const r = w.receipts.find((x) => x.id === a.receipt);
      if (!r || !known(s.groups, a.group)) return 'unknownId';
      const group = at(w.groups, a.group);
      const region = at(s.groups, a.group).region;
      if (!leads(w, seat, region) || (region !== r.from && region !== r.to)) return 'notYourSeat';
      if (r.teamSent || r.sent === r.received + r.receivedLate) return 'notPossible';
      const paid = group.week.reduce((n, l) => n + (l.kind === 'assigned' ? l.shifts : 0), 0);
      const { here, all } = homeShare(c, a.group);
      if (here === 0 || paid < ONE) return 'notPossible';
      r.teamSent = true;
      // One shift a week, as the part of a crew that works it.
      group.away.push({ crews: F(Math.ceil((all * ONE) / paid)), where: 'loan', until: w.clock.round });
      r.finding = w.actual.transit.some((t) => t.receipt === r.id && t.waits !== null) ? 'waitingWagon' : 'misreported';
      c.ev.push({ type: 'gapExplained', receipt: r.id, finding: r.finding });
      return null;
    }
    default: return 'notPossible';
  }
}

function applyDefence(c: Ctx, seat: SeatId, a: DefenceAct): RefusalReason | null {
  const { s, w } = c;
  if (a.type !== 'invokePower' && a.type !== 'retirePower') return 'notPossible';
  if (!known(s.powers, a.power)) return 'unknownId';
  const p = at(w.powers, a.power);
  if (a.type === 'invokePower') {
    const mandate = checkMandate(c, a.mandate);
    if (refused(mandate)) return mandate;
    if (seatOf(w, mandate.region) !== seat) return 'needsCongress';
    if (p.status === 'inForce' || mandate.functions.length === 0 || !mandate.functions.every((f) => at(s.powers, a.power).functions.includes(f))) return 'notPossible';
    invoke(c, seat, a.power, mandate);
    return null;
  }
  if (p.mandate === null || (p.status !== 'inForce' && p.status !== 'expired')) return 'notPossible';
  if (p.invokedBy !== seat && seatOf(w, p.mandate.region) !== seat) return 'notYourSeat';
  retirePower(c, a.power);
  return null;
}

function apply(c: Ctx, m: Command, bot: Reason | true | null): RefusalReason | null {
  const { s, w } = c;
  const { seat } = m;
  if (m.type === 'setControl') {
    if (!known(s.seats, m.target)) return 'unknownId';
    if (!oneOf(m.control, 'player', 'bot', 'botHolding')) return 'notPossible';
    const row = at(w.seats, m.target);
    row.control = m.control;
    row.readyStage = -1;
    c.ev.push({ type: 'controlChanged', seat: m.target, control: m.control });
    return null;
  }
  if (m.type === 'closeStage') {
    if (m.stage !== w.clock.stage || w.clock.phase === 'ended') return 'wrongPhase';
    for (const x of w.seats) x.readyStage = m.stage;
    return null;
  }
  const row = at(w.seats, seat);
  if (row.control !== 'player' && bot === null) return 'notYourSeat';
  if (m.type === 'setSpeed') {
    if (!known(SPEEDS, m.speed)) return 'badAmount';
    if (w.clock.speed !== m.speed) c.ev.push({ type: 'speedChanged', speed: m.speed, by: seat });
    w.clock.speed = m.speed;
    return null;
  }
  if (w.clock.phase === 'ended') return 'wrongPhase';
  if (m.type === 'ready' || m.type === 'notReady') {
    if (m.stage !== w.clock.stage) return 'wrongPhase';
    const ready = m.type === 'ready';
    if ((row.readyStage === m.stage) !== ready) c.ev.push({ type: 'readyChanged', seat, ready });
    row.readyStage = ready ? m.stage : -1;
    return null;
  }
  if (!isRound(m.round)) return 'badAmount';
  if (m.round < w.clock.round) return 'roundGone';
  if (m.round > w.clock.round) return 'wrongPhase';
  const why = bot !== null && bot !== true && (bot.decidedBy === 'ecology' || bot.decidedBy === 'needs' || bot.decidedBy === 'others') ? bot : null;
  const kit = bot !== null && bot !== true && bot.decidedBy === 'kit' ? bot : null;
  if (PLANNING.has(m.type) || isBuildAct(m)) {
    const refused = applyPlanning(c, seat, m as PlanningAct);
    const run = refused === null && why && m.type === 'setRuns' ? w.planned.runs.find((r) => r.site === m.site && r.process === m.process) : undefined;
    if (run && why) run.why = why;
    const order = refused === null && kit && m.type === 'setKit' ? w.orders.find((o) => o.id === m.order) : undefined;
    if (order && kit) order.why = kit;
    return refused;
  }
  if (CONGRESS.has(m.type)) return applyCongress(c, seat, m as Extract<Command, { type: 'vote' }>, bot === true || why || kit ? null : bot as BotReason | null);
  const word = applyWord(c, seat, m as WordAct);
  return word === 'notPossible' && !isWord(m.type) ? applyDefence(c, seat, m as DefenceAct) : word;
}
const WORDS: ReadonlySet<string> = new Set<WordAct['type']>([
  'pledge', 'releasePledge', 'registerThesis', 'correctThesis', 'changeLine', 'answerProposal', 'sendWorkTeam',
]);
const isWord = (type: string) => WORDS.has(type);

/** Works a command. `bot` is null for one that came from a player, or what decided a bot. */
export function applyCommand(c: Ctx, m: Command, bot: Reason | true | null): RefusalReason | null {
  const quick = m.type === 'ready' || m.type === 'notReady' || m.type === 'setSpeed' || m.type === 'closeStage' || m.type === 'setControl';
  const before = quick ? null : cloneWorld(c.w);
  const events = c.ev.length;
  let reason: RefusalReason | null;
  try {
    if (!known(c.s.seats, m.seat)) reason = 'unknownId';
    else reason = apply(c, m, bot);
  } catch {
    // A command of the wrong shape: nobody's client sends one, but a peer's might.
    reason = 'notPossible';
  }
  if (reason !== null) {
    if (before) c.w = before;
    c.ev.length = events;
    c.ev.push({ type: 'commandRefused', seat: m.seat, command: m.type, reason });
  }
  return reason;
}
