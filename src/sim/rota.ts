// Fits a region's rota to its work: takes off shifts that nothing needs any
// more, staffs what is short, and then moves work away from the longest week.
// Bots send the result as commands; forecasts use it when a kit comes into use.
import type { GroupId, ProcessId, RegionId, SiteId } from '../shared/ids';
import type { RotaLine, Sex } from '../shared/terms';
import { at, F, ONE, rateOf, recipesAt, shiftsOf, wantedRuns, zeros, type Ctx } from './base';
import { textOf } from './codec';
import { demandFor } from './round';

/** Work moves in half shifts, so a rota stays readable. */
const STEP = 500;

interface Row { group: GroupId; line: RotaLine }

/** Shifts a site needs in its busiest round of the year ahead, and the trained part of them. */
export function siteNeeds(c: Ctx, site: SiteId): { assigned: number; trained: number[] } {
  const most = { assigned: 0, trained: zeros(c.s.skills.length) };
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

/** New weeks for the groups of a region whose rota no longer fits; empty when all is well. */
export function balanceRota(c: Ctx, region: RegionId): { group: GroupId; week: RotaLine[] }[] {
  const { s, w } = c;
  const groups = at(c.ix.groupsOf, region);
  const sites = at(c.ix.sitesOf, region);
  const rows: Row[] = groups.flatMap((g) => at(w.groups, g).week.map((line) => ({ group: g, line: { ...line } })));
  const crews = (g: GroupId, sex: Sex): number => at(s.groups, g).crews[sex];
  const total = (g: GroupId, sex: Sex, list: readonly RotaLine[]) => list.reduce((n, l) => n + (l.sex === sex ? l.shifts : 0), 0);
  const opening = new Map(groups.flatMap((g) => (['women', 'men'] as const).map((x) => [`${g}${x}`, total(g, x, at(s.groups, g).week)] as const)));
  const now = (g: GroupId, sex: Sex) => rows.reduce((n, r) => n + (r.group === g && r.line.sex === sex ? r.line.shifts : 0), 0);
  const perCrew = (g: GroupId, sex: Sex, shifts: number) => Math.floor((shifts * ONE) / crews(g, sex));
  const people = groups.flatMap((g) => (['women', 'men'] as const).filter((x) => crews(g, x) > 0).map((sex) => ({ group: g, sex })));

  const put = (g: GroupId, proto: Omit<RotaLine, 'shifts' | 'sex'>, sex: Sex, shifts: number) => {
    const same = rows.find((r) => r.group === g && r.line.sex === sex && r.line.kind === proto.kind && r.line.site === proto.site && r.line.process === proto.process);
    if (same) same.line.shifts = F(same.line.shifts + shifts);
    else rows.push({ group: g, line: { ...proto, sex, shifts: F(shifts) } });
  };
  /** Takes shifts off the longest weeks that carry this work. */
  const takeOff = (match: (r: Row) => boolean, amount: number) => {
    let left = amount;
    while (left > 0) {
      let best: Row | null = null;
      for (const r of rows) {
        if (r.line.shifts <= 0 || !match(r)) continue;
        if (!best || perCrew(r.group, r.line.sex, now(r.group, r.line.sex)) > perCrew(best.group, best.line.sex, now(best.group, best.line.sex))) best = r;
      }
      if (!best) return;
      const step = Math.min(STEP, left, best.line.shifts);
      best.line.shifts = F(best.line.shifts - step);
      left -= step;
    }
  };
  /** Gives shifts to the shortest weeks, and lengthens no one's past the opening while it can be helped. */
  const giveOut = (proto: Omit<RotaLine, 'shifts' | 'sex'>, amount: number) => {
    let left = amount;
    while (left > 0 && people.length > 0) {
      const step = Math.min(STEP, left);
      const rank = (p: { group: GroupId; sex: Sex }) => {
        const after = now(p.group, p.sex) + step;
        return { over: after > (opening.get(`${p.group}${p.sex}`) ?? 0) ? 1 : 0, week: perCrew(p.group, p.sex, after) };
      };
      const best = people.reduce((a, b) => {
        const x = rank(a);
        const y = rank(b);
        return y.over < x.over || (y.over === x.over && y.week < x.week) ? b : a;
      });
      put(best.group, proto, best.sex, step);
      left -= step;
    }
  };

  const needs = new Map(sites.map((x) => [x, siteNeeds(c, x)] as const));
  const skilled = (g: GroupId, skill: number) => at(w.groups, g).skills.some((k) => k.skill === skill && k.crews > 0);
  // Trained crews first: a site that lacks them gets them from one that has them to spare.
  for (const skill of s.skills) {
    const give = (site: SiteId): number => rows.reduce((n, r) => n + (r.line.kind === 'assigned' && r.line.site === site && skilled(r.group, skill.id) ? r.line.shifts : 0), 0);
    const pool = new Map(groups.map((g) => [g, Math.floor(at(w.groups, g).skills.reduce((n, k) => n + (k.skill === skill.id ? k.crews : 0), 0) * skill.shiftsPerCrew / ONE)] as const));
    const wants = (site: SiteId) => at(needs.get(site)?.trained ?? [], skill.id);
    for (const site of sites) {
      let short = wants(site) - Math.min(give(site), [...pool.values()].reduce((n, x) => n + x, 0));
      for (const r of [...rows]) {
        if (short <= 0) break;
        const other = r.line.site;
        if (r.line.kind !== 'assigned' || other === null || other === site || !skilled(r.group, skill.id)) continue;
        const spare = Math.min(r.line.shifts, give(other) - wants(other), (pool.get(r.group) ?? 0));
        if (spare <= 0) continue;
        const move = Math.min(short, spare);
        r.line.shifts = F(r.line.shifts - move);
        put(r.group, { kind: 'assigned', site, process: null }, r.line.sex, move);
        short -= move;
      }
    }
  }
  /** Those who hold a post that takes training stay in it. */
  const bound = (r: Row) => r.line.site !== null && (needs.get(r.line.site)?.trained ?? []).some((n, skill) => n > 0 && skilled(r.group, skill));
  for (const site of sites) {
    const staff = rows.reduce((n, r) => n + (r.line.kind === 'assigned' && r.line.site === site ? r.line.shifts : 0), 0);
    const need = needs.get(site)?.assigned ?? 0;
    if (staff > need) takeOff((r) => r.line.kind === 'assigned' && r.line.site === site && !bound(r), staff - need);
  }
  const home = homeNeeds(c, region);
  for (const [process, need] of home) {
    const done = rows.reduce((n, r) => n + (r.line.kind === 'household' && r.line.process === process ? r.line.shifts : 0), 0);
    if (done > need) takeOff((r) => r.line.kind === 'household' && r.line.process === process, done - need);
    if (done < need) giveOut({ kind: 'household', site: null, process }, need - done);
  }
  for (const site of sites) {
    const staff = rows.reduce((n, r) => n + (r.line.kind === 'assigned' && r.line.site === site ? r.line.shifts : 0), 0);
    const need = needs.get(site)?.assigned ?? 0;
    if (staff < need) giveOut({ kind: 'assigned', site, process: null }, need - staff);
  }

  // Then the longest week hands work on, housework that a process covers before paid work.
  for (let turn = 0; turn < 200 && people.length > 1; turn += 1) {
    const longest = people.reduce((a, b) => (perCrew(b.group, b.sex, now(b.group, b.sex)) > perCrew(a.group, a.sex, now(a.group, a.sex)) ? b : a));
    const before = perCrew(longest.group, longest.sex, now(longest.group, longest.sex));
    const movable = rows.filter((r) => r.group === longest.group && r.line.sex === longest.sex && r.line.shifts > 0
      && ((r.line.kind === 'household' && r.line.process !== null) || (r.line.kind === 'assigned' && r.line.site !== null && !bound(r))))
      .sort((a, b) => (a.line.kind === 'household' ? 0 : 1) - (b.line.kind === 'household' ? 0 : 1));
    const line = movable[0];
    if (!line) break;
    const step = Math.min(STEP, line.line.shifts);
    const to = people.filter((p) => (p.group !== longest.group || p.sex !== longest.sex)
      && now(p.group, p.sex) + step <= (opening.get(`${p.group}${p.sex}`) ?? 0) && perCrew(p.group, p.sex, now(p.group, p.sex) + step) < before)
      .reduce<{ group: GroupId; sex: Sex } | null>((a, b) => (!a || perCrew(b.group, b.sex, now(b.group, b.sex)) < perCrew(a.group, a.sex, now(a.group, a.sex)) ? b : a), null);
    if (!to) break;
    line.line.shifts = F(line.line.shifts - step);
    put(to.group, { kind: line.line.kind, site: line.line.site, process: line.line.process }, to.sex, step);
  }

  return groups.map((g) => ({ group: g, week: rows.filter((r) => r.group === g && r.line.shifts > 0).map((r) => r.line) }))
    .filter((x) => textOf(x.week) !== textOf(at(w.groups, x.group).week));
}
