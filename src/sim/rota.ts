// Fits a region's rota to its work: takes off shifts that nothing needs any
// more, staffs what is short, and then moves work away from the longest week.
// Bots send the result as commands; forecasts use it when a kit comes into use.
import type { GroupId, ProcessId, RegionId, SiteId } from '../shared/ids';
import type { RotaLine, Sex } from '../shared/terms';
import { roundOfYear } from '../shared/calendar';
import { at, F, ONE, rateOf, recipesAt, shiftsOf, wantedRuns, zeros, type Ctx } from './base';
import { homeOwed, sheltered } from './buildings';
import { setWeek } from './close';
import { tooLong } from './planning';
import { demandFor } from './round';

/** Work moves in half shifts, so a rota stays readable. */
const STEP = 500;

interface Row { group: GroupId; line: RotaLine }

/** Shifts a site needs in its busiest round of the year ahead, and the trained part of them. */
export function siteNeeds(c: Ctx, site: SiteId): { assigned: number; trained: number[]; byRound: number[] } {
  const most = { assigned: 0, trained: zeros(c.s.skills.length), byRound: zeros(c.s.length.roundsPerYear) };
  const { roundsPerYear } = c.s.length;
  for (let k = 0; k < roundsPerYear; k += 1) {
    let assigned = 0;
    const trained = zeros(c.s.skills.length);
    for (const r of recipesAt(c, site)) {
      if (r.def.kind !== 'work') continue;
      const need = shiftsOf(c, r);
      // A run that takes several rounds needs its crew in each of them.
      for (let back = 0; back < Math.min(r.def.takes, roundsPerYear); back += 1) {
        const runs = wantedRuns(c, r, c.w.clock.round + k + roundsPerYear - back);
        assigned += Math.ceil((need.assigned * runs) / ONE);
        need.trained.forEach((n, skill) => { trained[skill] = at(trained, skill) + Math.ceil((n * runs) / ONE); });
      }
    }
    most.assigned = Math.max(most.assigned, assigned);
    most.byRound[k] = assigned;
    trained.forEach((n, skill) => { most.trained[skill] = Math.max(at(most.trained, skill), n); });
  }
  return most;
}

/** Household shifts a region needs for each process, once the common kitchens have done their part. */
function homeNeeds(c: Ctx, region: RegionId): Map<ProcessId, number> {
  const recipes = at(c.ix.sitesOf, region).flatMap((x) => recipesAt(c, x));
  const needs = new Map<ProcessId, number>();
  for (const r of recipes) {
    if (r.def.kind !== 'household') continue;
    const shifts = shiftsOf(c, r).household;
    let runs = r.cap;
    for (const o of r.def.outputs) {
      if (!c.ix.servedInRound[o.good] || o.amount <= 0) continue;
      const common = recipes.filter((x) => x.def.kind === 'work').reduce((n, x) => n + x.def.outputs.filter((y) => y.good === o.good)
        .reduce((m, y) => m + Math.floor((Math.floor((wantedRuns(c, x, c.w.clock.round) * rateOf(c, x)) / ONE) * y.amount) / ONE), 0), 0);
      runs = Math.min(runs, Math.ceil((Math.max(0, demandFor(c, region, o.good) - common) * ONE) / o.amount));
    }
    needs.set(r.process, (needs.get(r.process) ?? 0) + Math.ceil((runs * shifts) / ONE));
  }
  return needs;
}

function sameWeek(a: readonly RotaLine[], b: readonly RotaLine[]): boolean {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i += 1) {
    const x = a[i]!;
    const y = b[i]!;
    if (x.sex !== y.sex || x.kind !== y.kind || x.site !== y.site || x.process !== y.process || x.shifts !== y.shifts || x.project !== y.project) return false;
  }
  return true;
}

/**
 * The council of a region fits its weeks to its work by itself, unless a bot leads it and does so with its own acts.
 * Weeks that a player set by hand stay. It takes all the new weeks or none: where people are too few, the work stands still and says so.
 */
export function staffRegion(c: Ctx, region: RegionId): void {
  const bot = !c.w.works || at(c.w.seats, at(c.w.regions, region).seat).control === 'bot';
  if (bot && !c.trace) return;
  const weeks = balanceRota(c, region, (g) => !bot && at(c.w.groups, g).byHand === true);
  if (!bot && weeks.some((m) => tooLong(c, m.group, m.week) !== null)) return;
  for (const m of weeks) setWeek(c, m.group, m.week);
}

/** New weeks for the groups of a region whose rota no longer fits; empty when all is well. Groups that are held keep theirs. */
export function balanceRota(c: Ctx, region: RegionId, held: (g: GroupId) => boolean = () => false): { group: GroupId; week: RotaLine[] }[] {
  const { s, w, ix } = c;
  const groups = at(ix.groupsOf, region);
  const sites = at(ix.sitesOf, region);
  const rows: Row[] = groups.flatMap((g) => at(w.groups, g).week.map((line) => ({ group: g, line: { ...line } })));
  const crews = (g: GroupId, sex: Sex): number => at(s.groups, g).crews[sex];
  // On a map a shorter week may grow as far as the average of the opening weeks, to relieve a longer one.
  const average = w.works ? ix.averageOpeningWeek : 0;
  // Those whom the congress wants relieved have less room than that.
  const within = (g: GroupId, x: Sex, most: number) => Math.min(most, w.works ? Math.floor(((at(ix.relievedTo, g)[x] ?? Number.MAX_SAFE_INTEGER / ONE / ONE) * crews(g, x)) / ONE) : most);
  // Dense per-(groupIdx, sex) tables for O(1) lookup and incremental shift totals.
  const gIndex = new Map<GroupId, number>();
  groups.forEach((g, i) => gIndex.set(g, i));
  const slotOf = (g: GroupId, sex: Sex) => (gIndex.get(g)! << 1) + (sex === 'men' ? 1 : 0);
  const openingArr = new Float64Array(groups.length * 2);
  const beganArr = new Float64Array(groups.length * 2);
  const nowArr = new Float64Array(groups.length * 2);
  for (let gi = 0; gi < groups.length; gi += 1) {
    const g = groups[gi]!;
    const openShifts = at(ix.openingWeekShifts, g);
    for (const x of ['women', 'men'] as const) {
      const idx = (gi << 1) + (x === 'men' ? 1 : 0);
      openingArr[idx] = within(g, x, Math.max(openShifts[x], Math.floor((average * crews(g, x)) / ONE)));
      beganArr[idx] = within(g, x, openShifts[x]);
    }
  }
  for (let i = 0; i < rows.length; i += 1) {
    const r = rows[i]!;
    nowArr[slotOf(r.group, r.line.sex)]! += r.line.shifts;
  }
  const now = (g: GroupId, sex: Sex) => nowArr[slotOf(g, sex)]!;
  const perCrew = (g: GroupId, sex: Sex, shifts: number) => Math.floor((shifts * ONE) / crews(g, sex));
  const people = groups.filter((g) => !held(g)).flatMap((g) => (['women', 'men'] as const).filter((x) => crews(g, x) > 0).map((sex) => ({ group: g, sex, slot: slotOf(g, sex) })));

  const put = (g: GroupId, proto: Omit<RotaLine, 'shifts' | 'sex'>, sex: Sex, shifts: number) => {
    nowArr[slotOf(g, sex)]! += shifts;
    const same = rows.find((r) => r.group === g && r.line.sex === sex && r.line.kind === proto.kind && r.line.site === proto.site && r.line.process === proto.process && r.line.project === undefined);
    if (same) same.line.shifts = F(same.line.shifts + shifts);
    else rows.push({ group: g, line: { ...proto, sex, shifts: F(shifts) } });
  };
  /** Takes shifts off the longest weeks that carry this work. */
  const takeOff = (match: (r: Row) => boolean, amount: number) => {
    let left = amount;
    while (left > 0) {
      let best: Row | null = null;
      let bestPer = -1;
      for (let i = 0; i < rows.length; i += 1) {
        const r = rows[i]!;
        if (r.line.shifts <= 0 || held(r.group) || !match(r)) continue;
        const p = perCrew(r.group, r.line.sex, now(r.group, r.line.sex));
        if (!best || p > bestPer) { best = r; bestPer = p; }
      }
      if (!best) return;
      const step = Math.min(STEP, left, best.line.shifts);
      best.line.shifts = F(best.line.shifts - step);
      nowArr[slotOf(best.group, best.line.sex)]! -= step;
      left -= step;
    }
  };
  /** Work at a post of a site. A project keeps the crews it was given. */
  const post = (r: Row, site?: SiteId) => r.line.kind === 'assigned' && r.line.project === undefined && (site === undefined || r.line.site === site);
  /** Gives shifts to the shortest weeks, and lengthens no one's past the opening while it can be helped. */
  const giveOut = (proto: Omit<RotaLine, 'shifts' | 'sex'>, amount: number, among = people) => {
    let left = amount;
    while (left > 0 && among.length > 0) {
      const step = Math.min(STEP, left);
      let best = among[0]!;
      let bestOver = 3;
      let bestWeek = Infinity;
      for (let i = 0; i < among.length; i += 1) {
        const p = among[i]!;
        const after = nowArr[p.slot]! + step;
        const over = (after > openingArr[p.slot]! ? 1 : 0) + (after > beganArr[p.slot]! ? 1 : 0);
        const week = perCrew(p.group, p.sex, after);
        if (over < bestOver || (over === bestOver && week < bestWeek)) { best = p; bestOver = over; bestWeek = week; }
      }
      put(best.group, proto, best.sex, step);
      left -= step;
    }
  };

  const needs = new Map(sites.map((x) => [x, siteNeeds(c, x)] as const));
  const skilled = (g: GroupId, skill: number) => at(w.groups, g).skills.some((k) => k.skill === skill && k.crews > 0);
  // Trained crews first: a site that lacks them gets them from one that has them to spare.
  for (const skill of s.skills) {
    const give = (site: SiteId): number => rows.reduce((n, r) => n + (post(r, site) && skilled(r.group, skill.id) ? r.line.shifts : 0), 0);
    const pool = new Map(groups.map((g) => [g, Math.floor(at(w.groups, g).skills.reduce((n, k) => n + (k.skill === skill.id ? k.crews : 0), 0) * skill.shiftsPerCrew / ONE)] as const));
    const wants = (site: SiteId) => at(needs.get(site)?.trained ?? [], skill.id);
    for (const site of sites) {
      let short = wants(site) - Math.min(give(site), [...pool.values()].reduce((n, x) => n + x, 0));
      for (const r of [...rows]) {
        if (short <= 0) break;
        const other = r.line.site;
        if (!post(r) || held(r.group) || other === null || other === site || !skilled(r.group, skill.id)) continue;
        const spare = Math.min(r.line.shifts, give(other) - wants(other), (pool.get(r.group) ?? 0));
        if (spare <= 0) continue;
        const move = Math.min(short, spare);
        r.line.shifts = F(r.line.shifts - move);
        nowArr[slotOf(r.group, r.line.sex)]! -= move;
        put(r.group, { kind: 'assigned', site, process: null }, r.line.sex, move);
        short -= move;
      }
    }
  }
  /** Those who hold a post that takes training stay in it. */
  const bound = (r: Row) => r.line.site !== null && (needs.get(r.line.site)?.trained ?? []).some((n, skill) => n > 0 && skilled(r.group, skill));
  const seasonal = (g: GroupId) => w.works !== undefined && at(s.groups, g).comes !== undefined;
  /** The part of a group that is here in a round of the year ahead, precomputed once per group and round. */
  const rpy = s.length.roundsPerYear;
  const shareTable = new Int32Array(groups.length * rpy);
  for (let gi = 0; gi < groups.length; gi += 1) {
    const g = groups[gi]!;
    const { comes } = at(s.groups, g);
    if (!comes || !w.works) {
      shareTable.fill(ONE, gi * rpy, (gi + 1) * rpy);
    } else {
      const sh = Math.floor((sheltered(c, g) * ONE) / (crews(g, 'women') + crews(g, 'men')));
      for (let k = 0; k < rpy; k += 1) {
        shareTable[gi * rpy + k] = comes.rounds.includes(roundOfYear(s.length, w.clock.round + k)) ? sh : 0;
      }
    }
  }
  const share = (g: GroupId, k: number): number => shareTable[gIndex.get(g)! * rpy + k]!;
  /** Shifts a site has over what it needs, by round; below zero where it is short. */
  const over = (site: SiteId): number[] => {
    const byRound = needs.get(site)?.byRound ?? [];
    const out = new Array<number>(byRound.length);
    for (let k = 0; k < byRound.length; k += 1) {
      let sum = 0;
      for (let i = 0; i < rows.length; i += 1) {
        const r = rows[i]!;
        if (post(r, site)) {
          const sh = share(r.group, k);
          sum += sh === ONE ? r.line.shifts : Math.floor((r.line.shifts * sh) / ONE);
        }
      }
      out[k] = sum - byRound[k]!;
    }
    return out;
  };
  const least = (list: readonly number[]) => {
    let min = Number.MAX_SAFE_INTEGER;
    for (let i = 0; i < list.length; i += 1) if (list[i]! < min) min = list[i]!;
    return min;
  };
  for (const site of sites) {
    // Those who come for the season are let go first where they are not needed in any round they are here for.
    for (const g of groups.filter(seasonal)) {
      const spare = least(over(site).filter((_, k) => share(g, k) > 0));
      if (spare > 0) takeOff((r) => post(r, site) && r.group === g && !bound(r), spare);
    }
    const spare = least(over(site));
    if (spare > 0) takeOff((r) => post(r, site) && !seasonal(r.group) && !bound(r), spare);
  }
  // What a creche, a kitchen or better housing takes over leaves the weeks of those who live near, the longest first.
  if (w.works) {
    const weekOf = (g: GroupId) => (gIndex.has(g) ? rows.filter((r) => r.group === g).map((r) => r.line) : at(w.groups, g).week);
    for (const x of homeOwed(c, weekOf, null, true, region)) if (gIndex.has(x.group)) takeOff((r) => r.group === x.group && r.line.kind === x.work && r.line.process === x.process, x.shifts);
  }
  const home = homeNeeds(c, region);
  for (const [process, need] of home) {
    const done = rows.reduce((n, r) => n + (r.line.kind === 'household' && r.line.process === process ? r.line.shifts : 0), 0);
    if (done > need && !w.works) takeOff((r) => r.line.kind === 'household' && r.line.process === process, done - need);
    if (done < need) giveOut({ kind: 'household', site: null, process }, need - done);
  }
  for (const site of sites) {
    for (let list = over(site); least(list) < 0; list = over(site)) {
      const k = list.indexOf(least(list));
      const here = people.filter((p) => share(p.group, k) > 0);
      if (here.length === 0) break;
      giveOut({ kind: 'assigned', site, process: null }, Math.min(STEP, -at(list, k)), here);
    }
  }

  type Who = (typeof people)[number];
  const weekly = (p: Who) => perCrew(p.group, p.sex, nowArr[p.slot]!);
  /** Hands half a shift from one to whoever has the shortest week among those with room, housework that a process covers before paid work. Says whether it could. */
  const handOn = (who: Who, roomArr: Float64Array, fits: (p: Who, step: number) => boolean): boolean => {
    const lines = rows.filter((r) => r.group === who.group && r.line.sex === who.sex && r.line.shifts > 0
      && ((r.line.kind === 'household' && r.line.process !== null) || (post(r) && r.line.site !== null && !bound(r))))
      .sort((a, b) => (a.line.kind === 'household' ? 0 : 1) - (b.line.kind === 'household' ? 0 : 1));
    for (const { line } of lines) {
      const step = Math.min(STEP, line.shifts);
      // On a map nobody comes to cook in another's home, and those who are here for a season cannot take over a post for the year.
      const near = (g: GroupId) => !w.works || g === who.group || (line.kind === 'assigned' && !seasonal(g));
      let to: Who | null = null;
      let toWeek = Infinity;
      for (let i = 0; i < people.length; i += 1) {
        const p = people[i]!;
        if ((p.group === who.group && p.sex === who.sex) || !near(p.group)) continue;
        if (nowArr[p.slot]! + step > roomArr[p.slot]! || !fits(p, step)) continue;
        const wk = weekly(p);
        if (!to || wk < toWeek) { to = p; toWeek = wk; }
      }
      if (!to) continue;
      line.shifts = F(line.shifts - step);
      nowArr[who.slot]! -= step;
      put(to.group, { kind: line.kind, site: line.site, process: line.process }, to.sex, step);
      return true;
    }
    return false;
  };
  // Then the longest week hands work on, to those below where they began; and where a week is still too long for the end, to those below the average.
  const long = () => {
    let best = people[0]!;
    let bestWk = weekly(best);
    for (let i = 1; i < people.length; i += 1) {
      const p = people[i]!;
      const wk = weekly(p);
      if (wk > bestWk) { best = p; bestWk = wk; }
    }
    return best;
  };
  const shorter = (before: number) => (p: Who, step: number) => perCrew(p.group, p.sex, nowArr[p.slot]! + step) < before;
  for (let turn = 0; turn < 200 && people.length > 1; turn += 1) { const who = long(); if (!handOn(who, beganArr, shorter(weekly(who)))) break; }
  for (let turn = 0; turn < 200 && people.length > 1; turn += 1) {
    const who = long();
    if (nowArr[who.slot]! <= openingArr[who.slot]! || !handOn(who, openingArr, shorter(weekly(who)))) break;
  }
  // Last, those who work more than when they began, the furthest above it first.
  const above = (p: Who) => perCrew(p.group, p.sex, nowArr[p.slot]! - beganArr[p.slot]!);
  if (w.works) for (let turn = 0; turn < 200 && people.length > 1; turn += 1) {
    const over = people.filter((p) => !seasonal(p.group) && above(p) > 0).sort((a, b) => above(b) - above(a) || a.group - b.group);
    if (!over.some((p) => handOn(p, beganArr, () => true))) break;
  }

  return groups.map((g) => ({ group: g, week: rows.filter((r) => r.group === g && r.line.shifts > 0).map((r) => r.line) }))
    .filter((x) => !sameWeek(x.week, at(w.groups, x.group).week));
}
