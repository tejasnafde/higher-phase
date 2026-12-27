// What adopting a draft does to the standing commitments. A comparison enacts
// the draft on a copy, so what was compared is what is adopted.
import type { DraftId } from '../shared/ids';
import { id, type OrderId, type PledgeId, type SeatId } from '../shared/ids';
import type { DraftTerms, OrderState, PledgeState } from '../shared/state';
import type { OrderChange, OrderTerms, PledgeTerms } from '../shared/terms';
import { at, F, minute, type Ctx } from './base';
import { pledgeRoom } from './check';
import { setFree } from './planning';
import { retirePower } from './verdict';

/** Rules take hold at once; orders to work take hold in their round. */
function enactRule(c: Ctx, t: OrderTerms): void {
  const { s, w } = c;
  switch (t.kind) {
    case 'freeGood':
      for (const r of s.regions) if (t.regions.length === 0 || t.regions.includes(r.id)) setFree(c, t.good, r.id, true);
      return;
    case 'workingDay': w.commonRules.workingDay = t.maxShifts; return;
    case 'socialProduct': w.planned.socialProduct = t.cut; return;
    case 'tradeRule': at(w.goods, t.good).traded = t.allowed; return;
    case 'custodyRule': w.commonRules.custody = t.custody; return;
    case 'votingRule': w.commonRules.votingRule = t.rule; return;
    case 'collectionBan':
      if (!w.commonRules.noCollectionIn.includes(t.region)) w.commonRules.noCollectionIn = [...w.commonRules.noCollectionIn, t.region].sort((a, b) => a - b);
      return;
    case 'cancelClaim':
      at(w.claims, t.claim).ended = true;
      for (const o of w.orders) if (o.claim === t.claim && o.basis === 'compulsory' && o.status !== 'ended') { o.status = 'ended'; c.ev.push({ type: 'orderEnded', order: o.id }); }
      return;
    case 'ecologyLimit':
      w.planned.limits = w.planned.limits.filter((l) => l.kind !== 'ecology' || l.region !== t.region || l.stock !== t.stock);
      w.planned.limits.push({ kind: 'ecology', region: t.region, stock: t.stock, perYear: t.perYear });
      return;
    case 'power':
      if (t.action === 'retire') retirePower(c, t.power);
      else invoke(c, null, t.power, t.mandate);
      return;
    default:
  }
}

/** Puts an emergency power in force. It works at once; the cost comes later. */
export function invoke(c: Ctx, seat: SeatId | null, power: number, mandate: Extract<OrderTerms, { kind: 'power' }>['mandate']): void {
  const { s, w } = c;
  const p = at(w.powers, power);
  if (p.status === 'unused' || p.status === 'retired') {
    const row = at(w.regions, mandate.region);
    row.coerciveReach = F(row.coerciveReach + at(s.powers, power).coerciveReach);
  }
  p.mandate = mandate;
  p.invokedBy = seat;
  p.since = w.clock.round;
  p.status = 'inForce';
  // The next voluntary call is soured.
  for (const g of at(c.ix.groupsOf, mandate.region)) at(w.groups, g).goodwill = F(Math.max(0, at(w.groups, g).goodwill - 300));
  c.ev.push({ type: 'powerInvoked', power: p.id, region: mandate.region, by: seat });
  minute(c, seat, { kind: 'powerInvoked', power: p.id });
}

/** Enters a promise and reserves its slots. */
export function makePledge(c: Ctx, terms: PledgeTerms, signedBy: SeatId[], draft: DraftId | null): PledgeState {
  const { w } = c;
  const pledge: PledgeState = { id: id<PledgeId>(w.nextIds.pledge), terms, signedBy, draft, status: 'open', received: F(0) };
  w.nextIds.pledge += 1;
  w.pledges.push(pledge);
  const room = pledgeRoom(c, terms);
  if (room) for (const path of room.legs) at(w.paths, path).reserved.push({ order: null, pledge: pledge.id, slots: F(room.slots), seats: F(room.seats), round: terms.dueRound });
  c.ev.push({ type: 'pledgeMade', pledge: pledge.id, giver: terms.giver, recipient: terms.recipient });
  minute(c, terms.giver, { kind: 'pledgeMade', pledge: pledge.id });
  return pledge;
}

function enactChange(c: Ctx, x: OrderChange, signed: readonly SeatId[], title: string): void {
  const { w } = c;
  const old = x.order === null ? undefined : w.orders.find((o) => o.id === x.order);
  if (x.terms === null) {
    if (!old) return;
    old.status = 'ended';
    c.ev.push({ type: 'orderEnded', order: old.id });
    minute(c, old.giver, { kind: 'orderEnded', order: old.id });
    return;
  }
  const parties = [x.giver, ...(x.recipient === null || x.recipient === x.giver ? [] : [x.recipient])];
  const next: OrderState = {
    id: old?.id ?? id<OrderId>(w.nextIds.order), title: old?.title ?? title, giver: x.giver, recipient: x.recipient, terms: x.terms, basis: 'adopted',
    signedBy: parties.filter((p) => p === x.giver || signed.includes(p)).sort((a, b) => a - b),
    firstRound: x.firstRound, lastRound: x.lastRound, status: 'running', claim: old?.claim ?? null, author: { seat: x.giver, round: w.clock.round },
  };
  if (old) w.orders[w.orders.indexOf(old)] = next;
  else {
    w.nextIds.order += 1;
    w.orders.push(next);
  }
  enactRule(c, x.terms);
  c.ev.push({ type: 'orderAdopted', order: next.id });
  minute(c, x.giver, { kind: 'orderAdopted', order: next.id });
}

/** Adopts a draft: its changes, then its promises. */
export function enactDraft(c: Ctx, terms: DraftTerms, signed: readonly SeatId[], draft: DraftId | null): void {
  for (const x of terms.changes) enactChange(c, x, signed, terms.title);
  for (const p of terms.pledges) makePledge(c, p, [p.giver, ...(signed.includes(p.recipient) ? [p.recipient] : [])].sort((a, b) => a - b), draft);
}
