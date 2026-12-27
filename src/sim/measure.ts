// Things that can be measured at one place, and the judging of forecasts.
import { inSeason } from '../shared/calendar';
import type { SiteId } from '../shared/ids';
import type { ThesisState } from '../shared/state';
import type { Measure } from '../shared/terms';
import { at, F, minute, ONE, rateOf, recipesAt, shiftsOf, stockIn, wantedRuns, type Ctx } from './base';

/** Its value now. Output and shifts are those of the round last worked. */
export function measure(c: Ctx, m: Measure, round = Math.max(0, c.w.clock.round)): number {
  switch (m.kind) {
    case 'needsMissed':
      return at(c.ix.groupsOf, m.region).reduce((n, g) => n + (at(c.w.groups, g).missed.find((q) => q.good === m.good)?.amount ?? 0), 0);
    case 'longestWeek':
      return at(c.ix.groupsOf, m.region).reduce((n, g) => Math.max(n, at(c.w.groups, g).weekPerCrew.women, at(c.w.groups, g).weekPerCrew.men), 0);
    case 'stock':
      return stockIn(c, m.region, m.good);
    case 'output':
      return recipesAt(c, m.site).reduce((n, r) => n + r.def.outputs.filter((o) => o.good === m.good)
        .reduce((k, o) => k + Math.floor((Math.floor((wantedRuns(c, r, round) * rateOf(c, r)) / ONE) * o.amount) / ONE), 0), 0);
    case 'shiftsNeeded':
      return recipesAt(c, m.site).filter((r) => r.def.kind === 'work' && inSeason(c.s.length, r.def.season, round))
        .reduce((n, r) => n + Math.ceil((shiftsOf(c, r).assigned * wantedRuns(c, r, round)) / ONE), 0);
    case 'ecology':
      return at(c.w.stocks, m.stock).level;
  }
}

/** The same thing measured at the control site. */
export function atControl(c: Ctx, m: Measure, control: SiteId): Measure {
  if ('site' in m) return { ...m, site: control };
  return 'region' in m ? { ...m, region: at(c.s.sites, control).region } : m;
}

/** Whether a rise of this measure is a harm. */
function riseHarms(c: Ctx, m: Measure): boolean {
  if (m.kind === 'ecology') return at(c.s.stocks, m.stock).dangerIs === 'above';
  return m.kind === 'needsMissed' || m.kind === 'longestWeek' || m.kind === 'shiftsNeeded';
}

/** Judges the forecasts that fall due at the end of a round. */
export function judge(c: Ctx, round: number): void {
  for (const t of c.w.theses) {
    if (t.verdict !== 'open' || t.terms.dueRound !== round) continue;
    const value = measure(c, t.terms.measure, round);
    t.outcome = F(value);
    t.verdict = verdictOf(c, t, value, round);
    const record = at(c.w.seats, t.seat).record;
    record[t.verdict === 'open' ? 'void' : t.verdict].push(t.id);
    c.ev.push({ type: 'thesisJudged', thesis: t.id, seat: t.seat, verdict: t.verdict === 'open' ? 'void' : t.verdict });
    minute(c, t.seat, { kind: 'thesisJudged', thesis: t.id });
  }
}

function verdictOf(c: Ctx, t: ThesisState, value: number, round: number): ThesisState['verdict'] {
  const { measure: m, protects, control, change, forecastsFailure } = t.terms;
  // Changed treatment or missing receipts void the comparison.
  const order = c.w.orders.find((o) => o.id === t.order);
  if (!order || order.status === 'suspended' || order.status === 'unsettled') return 'void';
  if (c.w.receipts.some((r) => r.order === t.order && r.round >= t.frozenRound && r.sent !== r.received + r.receivedLate)) return 'void';
  let moved = value - t.baseline.place;
  if (control !== null && t.baseline.control !== null) moved -= measure(c, atControl(c, m, control), round) - t.baseline.control;
  let held = change < 0 ? moved <= change : moved >= change;
  if (protects && t.baseline.protected !== null) {
    const shift = measure(c, protects, round) - t.baseline.protected;
    if (riseHarms(c, protects) ? shift > 0 : shift < 0) held = false;
  }
  return held !== forecastsFailure ? 'confirmed' : 'refuted';
}
