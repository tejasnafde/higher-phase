// The Congress: one disputed order, the affected council's repair, one
// alternative, amendments, signatures and two ballots.
import { yearOf } from '../shared/calendar';
import type { CongressAct, RefusalReason } from '../shared/commands';
import { id, type AmendmentId, type DraftId, type SeatId } from '../shared/ids';
import type { AmendmentTerms, BotReason, CongressStage, CongressState, DraftState, DraftTerms } from '../shared/state';
import type { Scenario } from '../shared/scenario';
import { at, minute, type Ctx } from './base';
import { textOf } from './codec';
import { checkAmendment, checkDraft, known, refused } from './check';
import { bringAppeal } from './close';
import { enactDraft } from './enact';
import { compareDraft } from './planner';
import { raises } from './planning';

const STAGES: readonly CongressStage[] = ['readback', 'dispute', 'drafts', 'amendments', 'draftVote', 'finalVote'];

/** The number of the session that sits before a round is dispatched, or null. */
export function sessionAt(s: Scenario, round: number): number | null {
  const { firstYear, everyYears, beforeRound, sessions } = s.congress;
  if ((round % s.length.roundsPerYear) + 1 !== beforeRound) return null;
  const years = yearOf(s.length, round) - firstYear;
  if (years < 0 || (everyYears > 0 ? years % everyYears !== 0 : years !== 0)) return null;
  const session = everyYears > 0 ? years / everyYears + 1 : 1;
  return sessions !== null && session > sessions ? null : session;
}

/** The unresolved order that threatens a need soonest, else the unsettled one due soonest. */
function dispute(c: Ctx): CongressState['dispute'] {
  const { w } = c;
  const affected = (o: (typeof w.orders)[number]) => o.recipient ?? o.giver;
  const open = w.orders.filter((o) => o.status === 'unsettled' || o.status === 'suspended'
    || (o.status === 'running' && (o.basis === 'compulsory' || (o.recipient !== null && !o.signedBy.includes(o.recipient)))));
  const need = (region: number, good: number) => c.w.planned.finalUses.find((f) => f.region === region && f.good === good)?.perRound ?? 1;
  const cards = [...w.shortages].sort((a, b) => a.round - b.round
    || b.short * Math.max(1, need(a.region, a.good)) - a.short * Math.max(1, need(b.region, b.good)) || a.region - b.region);
  for (const card of cards) {
    const goods = card.chain.flatMap((l) => ('good' in l ? [l.good] : []));
    const guilty = open.find((o) => o.terms.kind === 'delivery' && goods.includes(o.terms.good) && (o.terms.from === card.region || o.terms.to === card.region));
    if (guilty) return { order: guilty.id, region: card.region, dueRound: card.round, affected: affected(guilty) };
  }
  const next = open.filter((o) => o.status !== 'running').sort((a, b) => a.firstRound - b.firstRound || a.id - b.id)[0];
  return next ? { order: next.id, region: null, dueRound: next.firstRound, affected: affected(next) } : null;
}

/** Opens a session: last session's promises against receipts, the audit, the dispute and the oldest appeal. */
export function openCongress(c: Ctx, session: number): void {
  const { w } = c;
  const appeals = w.waitingAppeals ?? [];
  delete w.waitingAppeals;
  const heard = [...appeals].sort((a, b) => (a.first === b.first ? a.round - b.round || a.id - b.id : a.first ? -1 : 1))[0] ?? null;
  w.congress = {
    session, stage: 'readback',
    readback: w.pledges.filter((p) => p.status !== 'open' && p.status !== 'released').map((p) => ({ pledge: p.id, kept: p.status !== 'missed', received: p.received })),
    audit: [
      ...w.powers.filter((p) => p.mandate !== null).map((p) => {
        const by = w.offices.find((o) => o.open && o.region === p.mandate?.region && o.functions.some((f) => p.mandate?.functions.includes(f)));
        const still = p.status === 'retired' ? (p.mandate?.functions ?? []).filter((f) => by?.functions.includes(f)) : p.mandate?.functions ?? [];
        return { power: p.id, force: null, stillDone: still, by: by?.id ?? null, retired: p.status === 'retired' && still.length === 0 };
      }),
      ...w.forces.map((f) => ({
        power: null, force: f.id, stillDone: f.status === 'serving' || f.status === 'expired' ? f.mandate.functions : [], by: null,
        retired: f.status === 'disbanded',
      })),
    ],
    dispute: dispute(c), appeal: heard?.id ?? null, appeals, drafts: [], amendments: [], ballots: [], surviving: null,
  };
  c.ev.push({ type: 'congressStage', session, stage: 'readback' });
}

/** Councils that must sign: those who carry a burden, a promise, or more of an order than now. */
export function mustSign(c: Pick<Ctx, 'w'>, terms: DraftTerms): SeatId[] {
  const seats = new Set<SeatId>([...terms.burdens.map((b) => b.seat), ...terms.pledges.map((p) => p.giver)]);
  for (const x of terms.changes) {
    if (x.terms === null) continue;
    const old = c.w.orders.find((o) => o.id === x.order);
    if (!old || old.giver !== x.giver || raises(old.terms, x.terms)) seats.add(x.giver);
  }
  return [...seats].sort((a, b) => a - b);
}
/** Whether everyone who carries a draft has signed this version of it. */
export const qualifies = (c: Pick<Ctx, 'w'>, d: DraftState): boolean => mustSign(c, d.terms).every((x) => d.signedBy.includes(x));

/** Votes a delegation has under the present rule. */
function weight(c: Ctx, seat: SeatId): number {
  const { s, w } = c;
  if (!at(w.seats, seat).votes) return 0;
  if (w.commonRules.votingRule === 'onePerDelegation') return 1;
  return s.groups.reduce((n, g) => n + (at(w.regions, g.region).seat === seat ? g.crews.women + g.crews.men + g.dependants : 0), 0);
}
/** Votes that carry: more than half of all, cast or not. */
export const majorityOf = (c: Ctx): number => Math.floor(c.w.seats.reduce((n, x) => n + weight(c, x.id), 0) / 2) + 1;

/** The terms of a draft with an amendment in it: its change replaces the one to the same order. */
export function amended(terms: DraftTerms, a: AmendmentTerms): DraftTerms {
  const { change } = a;
  const i = change === null || change.order === null ? -1 : terms.changes.findIndex((x) => x.order === change.order);
  const changes = change === null ? terms.changes : i < 0 ? [...terms.changes, change] : terms.changes.map((x, k) => (k === i ? change : x));
  return { title: terms.title, changes, burdens: [...terms.burdens, ...a.burdens], pledges: [...terms.pledges, ...a.pledges] };
}

/** Nobody has read a draft that has just changed, so nobody is ready to leave it. */
function reopen(c: Ctx): void {
  for (const x of c.w.seats) x.readyStage = -1;
}

/** Works one act of a session. */
export function applyCongress(c: Ctx, seat: SeatId, a: CongressAct, reason: BotReason | null): RefusalReason | null {
  const { s, w } = c;
  if (a.type === 'appeal') {
    const about = a.about;
    if ('order' in about ? !w.orders.some((o) => o.id === about.order) : 'pledge' in about ? !w.pledges.some((p) => p.id === about.pledge) : true) return 'unknownId';
    const waiting = [...(w.waitingAppeals ?? []), ...(w.congress?.appeals ?? [])];
    if (waiting.some((x) => x.seat === seat && !x.first)) return 'limitReached';
    bringAppeal(c, seat, 'order' in about ? { order: about.order } : { pledge: (about as { pledge: never }).pledge }, false);
    return null;
  }
  const sitting = w.congress;
  if (w.clock.phase !== 'congress' || !sitting) return 'wrongPhase';
  const draftOf = (n: DraftId) => sitting.drafts.find((d) => d.id === n);
  switch (a.type) {
    case 'tableDraft': {
      if (sitting.stage !== 'drafts') return 'wrongPhase';
      if (a.role !== 'repair' && a.role !== 'alternative') return 'notPossible';
      if (a.role === 'repair' && sitting.dispute?.affected !== seat) return 'notYourSeat';
      if (sitting.drafts.some((d) => d.sponsor === seat && d.role === a.role)) return 'limitReached';
      const terms = checkDraft(c, a.draft);
      if (refused(terms)) return terms;
      // Two drafts that say the same are one draft: endorse it.
      if (sitting.drafts.some((d) => textOf({ ...d.terms, title: '' }) === textOf({ ...terms, title: '' }))) return 'notPossible';
      const draft: DraftState = {
        id: id<DraftId>(w.nextIds.draft), sponsor: seat, role: a.role, version: 1, terms, endorsedBy: [], signedBy: [], comparison: compareDraft(w, s, terms),
      };
      w.nextIds.draft += 1;
      sitting.drafts.push(draft);
      reopen(c);
      c.ev.push({ type: 'draftTabled', draft: draft.id, sponsor: seat });
      return null;
    }
    case 'endorseDraft': {
      if (sitting.stage !== 'drafts') return 'wrongPhase';
      const d = draftOf(a.draft);
      if (!d) return 'unknownId';
      if (d.role !== 'alternative' || d.sponsor === seat || d.endorsedBy.includes(seat)) return 'notPossible';
      for (const other of sitting.drafts) other.endorsedBy = other.endorsedBy.filter((x) => x !== seat);
      d.endorsedBy = [...d.endorsedBy, seat].sort((x, y) => x - y);
      return null;
    }
    case 'amend': {
      if (sitting.stage !== 'amendments') return 'wrongPhase';
      const d = draftOf(a.draft);
      if (!d) return 'unknownId';
      if (a.version !== d.version) return 'oldVersion';
      const own = sitting.amendments.filter((x) => x.seat === seat);
      // One overtaken by another version can be offered again.
      const counted = own.filter((x) => x.answer !== 'open' || draftOf(x.draft)?.version === x.version).length;
      const appellant = sitting.appeals.some((x) => x.id === sitting.appeal && x.seat === seat);
      if (counted >= s.congress.amendmentsPerSeat + (appellant ? 1 : 0)) return 'limitReached';
      const terms = checkAmendment(c, a.amendment);
      if (refused(terms)) return terms;
      const made = id<AmendmentId>(w.nextIds.amendment);
      w.nextIds.amendment += 1;
      sitting.amendments.push({ id: made, seat, draft: d.id, version: d.version, terms, answer: 'open' });
      at(w.seats, d.sponsor).readyStage = -1;
      c.ev.push({ type: 'amendment', amendment: made, draft: d.id, what: 'offered', version: d.version });
      return null;
    }
    case 'answerAmendment': {
      if (sitting.stage !== 'amendments') return 'wrongPhase';
      const m = sitting.amendments.find((x) => x.id === a.amendment);
      const d = m && draftOf(m.draft);
      if (!m || !d) return 'unknownId';
      if (d.sponsor !== seat) return 'notYourSeat';
      if (m.answer !== 'open') return 'notPossible';
      if (a.accept !== true) m.answer = 'declined';
      else {
        if (m.version !== d.version) return 'oldVersion';
        const terms = checkDraft(c, amended(d.terms, m.terms));
        if (refused(terms)) return terms;
        m.answer = 'accepted';
        d.terms = terms;
        d.version += 1;
        d.signedBy = [];
        d.comparison = compareDraft(w, s, terms);
        reopen(c);
      }
      c.ev.push({ type: 'amendment', amendment: m.id, draft: d.id, what: m.answer === 'accepted' ? 'accepted' : 'declined', version: d.version });
      return null;
    }
    case 'signBurden': {
      if (sitting.stage !== 'drafts' && sitting.stage !== 'amendments') return 'wrongPhase';
      const d = draftOf(a.draft);
      if (!d) return 'unknownId';
      if (a.version !== d.version) return 'oldVersion';
      const party = mustSign(c, d.terms).includes(seat) || d.terms.changes.some((x) => x.recipient === seat) || d.terms.pledges.some((p) => p.recipient === seat);
      if (!party || d.signedBy.includes(seat)) return 'notPossible';
      d.signedBy = [...d.signedBy, seat].sort((x, y) => x - y);
      c.ev.push({ type: 'burdenSigned', draft: d.id, version: d.version, seat });
      return null;
    }
    case 'vote': {
      if (sitting.stage !== a.ballot) return 'wrongPhase';
      if (!at(w.seats, seat).votes) return 'noVote';
      if (a.choice !== null) {
        const d = known(new Array(w.nextIds.draft), a.choice) ? draftOf(a.choice) : undefined;
        if (!d) return 'unknownId';
        if (a.ballot === 'draftVote' ? !qualifies(c, d) : sitting.surviving !== d.id) return 'notPossible';
      }
      sitting.ballots = sitting.ballots.filter((b) => b.seat !== seat || b.ballot !== a.ballot);
      sitting.ballots.push({ seat, ballot: a.ballot, choice: a.choice, reason });
      sitting.ballots.sort((x, y) => (x.ballot === y.ballot ? x.seat - y.seat : x.ballot === 'draftVote' ? -1 : 1));
      at(w.seats, seat).readyStage = w.clock.stage;
      return null;
    }
    default: return 'notPossible';
  }
}

/** Counts a ballot. */
function count(c: Ctx, ballot: 'draftVote' | 'finalVote', among: readonly DraftState[]): { votes: { seat: SeatId; choice: DraftId | null }[]; winner: DraftId | null } {
  const { w } = c;
  const sitting = w.congress as CongressState;
  const votes = w.seats.filter((x) => x.votes).map((x) => ({
    seat: x.id, choice: sitting.ballots.find((b) => b.ballot === ballot && b.seat === x.id)?.choice ?? null,
  }));
  const got = among.map((d) => ({ d, n: votes.reduce((n, v) => n + (v.choice === d.id ? weight(c, v.seat) : 0), 0) }));
  let winner: DraftId | null = null;
  if (ballot === 'finalVote') winner = got.find((x) => x.n >= majorityOf(c))?.d.id ?? null;
  // A tied first ballot sends on the affected council's draft.
  else winner = [...got].sort((a, b) => b.n - a.n || (a.d.role === 'repair' ? -1 : b.d.role === 'repair' ? 1 : a.d.id - b.d.id))[0]?.d.id ?? null;
  c.ev.push({ type: 'voteResult', ballot, votes, winner, majority: majorityOf(c) });
  return { votes, winner };
}

/** Leaves the present stage. Returns true when the session is over. */
export function leaveCongressStage(c: Ctx): boolean {
  const { s, w } = c;
  const sitting = w.congress as CongressState;
  const go = (stage: CongressStage) => {
    sitting.stage = stage;
    c.ev.push({ type: 'congressStage', session: sitting.session, stage });
    return false;
  };
  if (sitting.stage === 'drafts') {
    // When several alternatives arrive, the most endorsed are heard; ties go by the rotating first seat.
    const turn = (seat: SeatId) => (seat - (w.clock.round % s.seats.length) + s.seats.length) % s.seats.length;
    const others = sitting.drafts.filter((d) => d.role === 'alternative').sort((a, b) => b.endorsedBy.length - a.endorsedBy.length || turn(a.sponsor) - turn(b.sponsor))
      .slice(0, s.congress.alternatives);
    sitting.drafts = sitting.drafts.filter((d) => d.role === 'repair' || others.includes(d));
    if (sitting.drafts.length === 0) return close(c, null);
  }
  if (sitting.stage === 'amendments') {
    for (const d of sitting.drafts) {
      const unsigned = mustSign(c, d.terms).filter((x) => !d.signedBy.includes(x));
      if (unsigned.length > 0) c.ev.push({ type: 'draftDisqualified', draft: d.id, unsigned });
    }
    const left = sitting.drafts.filter((d) => qualifies(c, d));
    if (left.length === 0) return close(c, null);
    if (left.length === 1) {
      sitting.surviving = at(left, 0).id;
      return go('finalVote');
    }
  }
  if (sitting.stage === 'draftVote') sitting.surviving = count(c, 'draftVote', sitting.drafts.filter((d) => qualifies(c, d))).winner;
  if (sitting.stage === 'finalVote') {
    const draft = sitting.drafts.find((d) => d.id === sitting.surviving);
    const { votes, winner } = count(c, 'finalVote', draft ? [draft] : []);
    if (draft) minute(c, draft.sponsor, { kind: winner === null ? 'draftFell' : 'draftAdopted', draft: draft.id, title: draft.terms.title, votes });
    return close(c, winner === null ? null : draft ?? null);
  }
  return go(at(STAGES, STAGES.indexOf(sitting.stage) + 1));
}

/** Ends the session: the draft is adopted, or standing commitments run and new starts are suspended. */
function close(c: Ctx, draft: DraftState | null): boolean {
  const { w } = c;
  const sitting = w.congress as CongressState;
  const open = sitting.appeals.filter((a) => a.id !== sitting.appeal);
  w.congress = null;
  if (open.length > 0) w.waitingAppeals = open;
  if (draft) enactDraft(c, draft.terms, [...draft.signedBy, draft.sponsor], draft.id);
  else if (sitting.dispute) {
    w.commonRules.startsSuspended = true;
    const order = w.orders.find((o) => o.id === sitting.dispute?.order);
    if (order?.status === 'unsettled') order.status = 'suspended';
    c.ev.push({ type: 'carriedOn' });
  } else c.ev.push({ type: 'carriedOn' });
  return true;
}
