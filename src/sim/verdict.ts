// Winning and losing. Everyone wins or everyone loses, and the opening
// population is counted throughout.
import { inSeason, planPeriodOf, yearOf } from '../shared/calendar';
import type { RegionId } from '../shared/ids';
import { weekPerCrew, weeksOver } from '../shared/opening';
import type { GroupState, OrderState } from '../shared/state';
import type { DefeatCondition, WinCondition } from '../shared/scenario';
import { at, F, longestWeek, minute, recipesAt, recipesOf, stockAt, type Ctx } from './base';
import type { RoundWork } from './round';

const deliveries = (o: OrderState) => o.terms.kind === 'delivery' || o.terms.kind === 'exchange';

/** Whether the work a region owes to others was done this round, by whichever way it is done now. */
function owedDone(c: Ctx, rw: RoundWork, region: RegionId): boolean {
  for (const site of at(c.ix.sitesOf, region)) {
    const base = recipesOf(c.s, site, at(c.w.sites, site).technique);
    const owed = new Map<string, { asked: number; done: number }>();
    for (const r of recipesAt(c, site)) {
      if (!r.def.owed || !inSeason(c.s.length, r.def.season, rw.round)) continue;
      const row = owed.get(r.def.owed) ?? { asked: 0, done: 0 };
      // Room for more than the card is worth having, and nobody owes it.
      row.asked = Math.max(row.asked, Math.min(r.cap, base.find((x) => x.process === r.process)?.cap ?? 0));
      row.done += rw.runs.get(`${site}:${r.process}`) ?? 0;
      owed.set(r.def.owed, row);
    }
    if ([...owed.values()].some((x) => x.done < x.asked)) return false;
  }
  return true;
}

/** Whether a winning condition held in the round just worked. */
function holdsNow(c: Ctx, rw: RoundWork, k: WinCondition, atTheEnd: boolean): boolean {
  const { s, w } = c;
  const reach = (g: GroupState, good: number) => g.access.find((a) => a.good === good)?.share ?? 1000;
  switch (k.kind) {
    case 'needMet': return w.groups.every((g) => !g.missed.some((m) => m.good === k.good && m.amount > 0));
    case 'goodsFree': return k.goods.every((g) => at(w.goods, g).freeIn.length === s.regions.length);
    case 'reserveKept': {
      const site = at(s.sites, k.site);
      const seed = [...site.reserves, ...at(w.sites, k.site).reserves].some((r) => r.good === k.good && r.purpose === 'seed');
      if (!seed) return stockAt(w, k.site, k.good) >= k.amount;
      // Seed is wanted when it is sown, and only then.
      return at(at(rw.sowing, site.region), k.good) === 0 || at(at(rw.sown, k.site), k.good) >= k.amount;
    }
    // It is owed by the end, not in any one round.
    case 'othersFed': return !atTheEnd || (w.sentOn ?? []).reduce((n, x) => n + x.amount, 0) >= (s.spare?.need ?? 0);
    case 'insideLimits': return k.stocks.every((x) => at(w.stocks, x).insideLimit);
    case 'longestWeekCut':
      return longestWeek(w).perCrew <= w.verdict.openingLongestWeek - k.shifts && w.groups.every((g) => g.freeTime.women >= 0 && g.freeTime.men >= 0);
    case 'groupWeekCut': return k.groups.some(({ group, sex }) => {
      const def = at(s.groups, group);
      return at(w.groups, group).weekPerCrew[sex] <= weekPerCrew(def.week, def.crews)[sex] - k.shifts && owedDone(c, rw, def.region);
    }) && (!atTheEnd || weeksOver(s, w.groups).length === 0);
    case 'hoursPerDay': return longestWeek(w).perCrew * s.rules.shiftHours <= k.hours * 1000 * 7;
    case 'deliveriesVoluntary':
      return w.orders.every((o) => !deliveries(o) || o.status !== 'running' || o.firstRound > rw.round
        || (o.basis !== 'compulsory' && o.basis !== 'emergency' && o.signedBy.includes(o.giver)));
    case 'noEmergencyOrders':
      return w.powers.every((p) => p.status === 'unused' || p.status === 'retired') && w.orders.every((o) => o.basis !== 'emergency' || o.status !== 'running');
    case 'equalAccess': return k.goods.every((good) => w.groups.every((g) => reach(g, good) === reach(at(w.groups, 0), good)));
    case 'noPowerOverPersons':
      return w.regions.every((r) => r.coerciveReach === 0) && w.powers.every((p) => p.status === 'unused' || p.status === 'retired')
        && w.offices.every((o) => !o.open || o.functions.length === 0);
    case 'noArmedBodyApart':
      return w.forces.every((f) => f.instrument !== 'standing' || f.status === 'disbanded' || f.status === 'disbandedWithoutPosts')
        && w.offices.every((o) => !o.open || o.functions.length === 0 || o.recallable);
    case 'administrationInTurn':
      return w.sites.every((x) => x.governance.recallable && x.governance.chosenBy !== 'appointed' && x.governance.incentive !== 'premium')
        && w.offices.every((o) => !o.open || o.recallable);
    case 'districtWon': return at(w.regions, k.region).district?.state === 'won';
    case 'neverBelowFloor': return at(w.regions, k.region).roundsBelowFloor < k.rounds;
  }
}

/** Whether a way to lose is present at the end of a plan period, counting towards its length. */
function losing(c: Ctx, k: DefeatCondition): boolean {
  const { s, w } = c;
  if (k.kind === 'restoration') {
    const held = w.regions.filter((r) => r.standing === 'restored').map((r) => r.id);
    const seats = w.seats.filter((x) => x.standing === 'restored').length;
    const people = (own: boolean) => s.groups.filter((g) => !own || held.includes(g.region)).reduce((n, g) => n + g.crews.women + g.crews.men + g.dependants, 0);
    return seats * 2 > w.seats.length && people(true) * 1000 > people(false) * k.populationShare;
  }
  if (k.kind === 'commonPlanLost') return w.verdict.reconveneOffered && w.seats.filter((x) => x.standing === 'member').length * 1000 < w.seats.length * k.seatShare;
  return false;
}

/** Counts the round just worked towards winning and losing, and ends the game when it is time. */
export function judgeGame(c: Ctx, rw: RoundWork): void {
  const { s, w } = c;
  const { through } = s.win;
  const year = yearOf(s.length, rw.round);
  const counted = through.kind === 'planPeriods' || through.years.includes(year);
  const last = through.kind === 'years' ? Math.max(...through.years) * s.length.roundsPerYear - 1 : null;
  s.win.conditions.forEach((k, i) => {
    const row = at(w.verdict.win, i);
    row.holds = holdsNow(c, rw, k, last === null || rw.round === last);
    if (counted) row.rounds = row.holds ? row.rounds + 1 : 0;
  });
  const needed = through.kind === 'years' ? through.years.length * s.length.roundsPerYear
    : through.count * s.length.planPeriodYears * s.length.roundsPerYear;
  const won = w.verdict.win.every((x) => x.rounds >= needed) && (last === null || rw.round === last);
  if (won) return end(c, rw.round, 'won', null);

  const periodEnds = planPeriodOf(s.length, rw.round + 1) !== planPeriodOf(s.length, rw.round);
  const over = s.length.years !== null && rw.round === s.length.years * s.length.roundsPerYear - 1;
  let lost: number | null = null;
  s.defeat.forEach((k, i) => {
    const row = at(w.verdict.defeat, i);
    let met = false;
    if (k.kind === 'irreversibleThreshold') met = w.stocks.some((x) => x.crossed);
    else if (k.kind === 'mandateFailed') met = over;
    else {
      if (periodEnds) row.planPeriods = losing(c, k) ? row.planPeriods + 1 : 0;
      met = row.planPeriods >= k.planPeriods;
    }
    if (met && lost === null) lost = i;
  });
  if (lost !== null || over) end(c, rw.round, 'lost', lost);
}

function end(c: Ctx, round: number, outcome: 'won' | 'lost', defeat: number | null): void {
  const { w } = c;
  const repeated = outcome === 'won' ? w.proposals.find((p) => p.status === 'accepted' && p.replicatedAt.length > 0) : undefined;
  const by = (site: number) => at(w.regions, at(c.s.sites, site).region).seat;
  w.end = {
    round, outcome, defeat,
    honour: repeated ? { proposal: repeated.id, originator: by(repeated.site), critic: repeated.critic, replicator: by(at(repeated.replicatedAt, 0)) } : null,
  };
  c.ev.push({ type: 'gameEnded', end: w.end });
}

/** Retires a power, and audits by function whether anyone still does what it did. */
export function retirePower(c: Ctx, power: number): boolean {
  const { s, w } = c;
  const p = at(w.powers, power);
  const region = p.mandate?.region;
  if (region === undefined) return false;
  const still = w.offices.some((o) => o.open && o.region === region && o.functions.some((f) => at(s.powers, power).functions.includes(f)));
  if (still) {
    p.status = 'expired';
    c.ev.push({ type: 'powerNotRetired', power: p.id, region });
    minute(c, null, { kind: 'powerNotRetired', power: p.id });
    return false;
  }
  p.status = 'retired';
  const row = at(w.regions, region);
  row.coerciveReach = F(Math.max(0, row.coerciveReach - at(s.powers, power).coerciveReach));
  c.ev.push({ type: 'powerRetired', power: p.id, region });
  minute(c, null, { kind: 'powerRetired', power: p.id });
  return true;
}
