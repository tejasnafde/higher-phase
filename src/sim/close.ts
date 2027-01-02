// The close of a round and the opening of the next: who was served, what is
// posted to the stores, what falls due, and what is new when the year turns.
import { inSeason, planPeriodOf, roundOfYear, yearOf } from '../shared/calendar';
import { shareOut, type Fixed } from '../shared/fixed';
import { id, type AppealId, type GoodId, type KitId, type ProcessId, type ProposalId, type RegionId, type SeatId, type SiteId, type TechniqueId } from '../shared/ids';
import { weekPerCrew } from '../shared/opening';
import type { AppealState, HarvestRecord, OrderState, PledgeState, SiteReport } from '../shared/state';
import type { GroupDef } from '../shared/scenario';
import type { RotaLine } from '../shared/terms';
import { addStock, at, copy, depotOf, F, holds, homeShare, minute, ONE, recipesAt, shiftsOf, stockAt, stopsOf, trainedCrews, type Ctx } from './base';
import { isOpenBuilding, needsBuilding, typeOf } from './buildings';
import { yieldTimes } from './conditions';
import { judge } from './measure';
import { finishWorks } from './projects';
import { staffRegion } from './rota';
import { yieldOf, type RoundWork } from './round';
import { judgeGame } from './verdict';

/** The part of a need of people who come for the season that is felt here now. Residents need all of it wherever they work. */
export function hereOf(c: Ctx, g: GroupDef, amount: number): number {
  if (!g.comes || !c.w.works) return amount;
  const { here, all } = homeShare(c, g.id);
  return Math.floor((amount * here) / all);
}

/** Shares out what there is: floors first, then the rest of each need, by need. */
function serve(c: Ctx, rw: RoundWork): void {
  const { s, w, ix, scope, rec } = c;
  const dirtyList = scope?.dirtyList ?? null;
  if (dirtyList) {
    for (let i = 0; i < dirtyList.length; i += 1) {
      for (const gid of ix.groupsOf[dirtyList[i]!]!) {
        const g = w.groups[gid]!;
        g.served = [];
        g.missed = [];
      }
    }
  } else {
    for (let i = 0; i < w.groups.length; i += 1) { w.groups[i]!.served = []; w.groups[i]!.missed = []; }
    for (let i = 0; i < w.goods.length; i += 1) w.goods[i]!.uptake = { attended: F(0), unmet: F(0), leftOver: F(0) };
  }
  const regionCount = dirtyList ? dirtyList.length : s.regions.length;
  for (let ri = 0; ri < regionCount; ri += 1) {
    const r = dirtyList ? dirtyList[ri]! : ri;
    const regionId = r as RegionId;
    const regionNeeds = ix.needsOf[r]!;
    let below = false;
    for (let ni = 0; ni < regionNeeds.length; ni += 1) {
      const entry = regionNeeds[ni]!;
      const goodId = entry.good;
      const gs = entry.groups;
      const nGroups = gs.length;
      const pool = at(entry.stored ? rw.drawn : rw.pool, r)[goodId]!;
      let totalNeeds = 0;
      let totalFloors = 0;
      const needs = new Array<number>(nGroups);
      const floors = new Array<number>(nGroups);
      for (let i = 0; i < nGroups; i += 1) {
        const g = gs[i]!;
        const need = g.comes && w.works ? hereOf(c, g.def, g.perRound) : g.perRound;
        const fl = g.comes && w.works ? Math.min(need, hereOf(c, g.def, g.floor)) : Math.min(need, g.floor);
        needs[i] = need;
        floors[i] = fl;
        totalNeeds += need;
        totalFloors += fl;
      }
      if (totalNeeds === 0) continue;
      let first: number[];
      let second: number[];
      if (pool >= totalNeeds) {
        first = floors;
        second = new Array<number>(nGroups);
        for (let i = 0; i < nGroups; i += 1) second[i] = needs[i]! - floors[i]!;
      } else if (pool >= totalFloors) {
        first = floors;
        const rest = new Array<Fixed>(nGroups);
        for (let i = 0; i < nGroups; i += 1) rest[i] = F(needs[i]! - floors[i]!);
        second = shareOut(F(pool - totalFloors), rest);
      } else {
        const flFixed = new Array<Fixed>(nGroups);
        for (let i = 0; i < nGroups; i += 1) flFixed[i] = F(floors[i]!);
        first = shareOut(F(pool), flFixed);
        second = new Array<number>(nGroups).fill(0);
      }
      let eaten = 0;
      for (let i = 0; i < nGroups; i += 1) {
        const g = gs[i]!;
        const need = needs[i]!;
        const state = at(w.groups, g.id);
        let share = ONE;
        for (let ai = 0; ai < state.access.length; ai += 1) {
          if (state.access[ai]!.good === goodId) { share = state.access[ai]!.share; break; }
        }
        const reach = share === ONE ? need : Math.floor((need * share) / ONE);
        const alloc = first[i]! + second[i]!;
        const served = alloc < reach ? alloc : reach;
        const short = need - served;
        eaten += served;
        if (served > 0) state.served.push({ good: goodId, amount: F(served) });
        if (served < floors[i]!) below = true;
        if (short <= 0) continue;
        state.missed.push({ good: goodId, amount: F(short) });
        if (rec) rec.missedByRegion[r] = rec.missedByRegion[r]! + short;
        if (scope) scope.dirtyMissed += short;
        else if (w.missedByYear) {
          const year = Math.floor(rw.round / s.length.roundsPerYear);
          while (w.missedByYear.length <= year) w.missedByYear.push(F(0));
          w.missedByYear[year] = F(at(w.missedByYear, year) + short);
        }
        c.ev.push({ type: 'shortage', group: g.id, region: regionId, good: goodId, short: F(short) });
        c.trace?.missed.push({ round: rw.round, group: g.id, region: regionId, good: goodId, short });
      }
      const row = at(w.goods, goodId);
      if (row.freeIn.includes(regionId)) {
        const att = eaten;
        const unm = totalNeeds - eaten;
        const left = Math.max(0, pool - eaten);
        if (scope) {
          if (scope.dirtyUptake) {
            const du = scope.dirtyUptake[goodId]!;
            du.attended += att;
            du.unmet += unm;
            du.leftOver += left;
          }
        } else {
          row.uptake.attended = F(row.uptake.attended + att);
          row.uptake.unmet = F(row.uptake.unmet + unm);
          row.uptake.leftOver = F(row.uptake.leftOver + left);
          if (rec?.uptakeByGoodRegion) {
            const ru = rec.uptakeByGoodRegion[goodId]![r]!;
            ru.attended += att;
            ru.unmet += unm;
            ru.leftOver += left;
          }
        }
      }
      // What people drew and could not reach goes back to the store.
      if (entry.stored && pool > eaten) addStock(w, depotOf(c, regionId, goodId, null), goodId, pool - eaten);
    }
    const state = at(w.regions, r);
    state.roundsBelowFloor = below ? state.roundsBelowFloor + 1 : 0;
  }
}

/** Finished work goes into store, and is there when the next round opens. */
function post(c: Ctx, rw: RoundWork): void {
  const { s, w, scope } = c;
  const dirty = scope?.dirty ?? null;
  const done: typeof w.actual.runs = [];
  const keep: typeof w.actual.runs = [];
  for (let i = 0; i < w.actual.runs.length; i += 1) {
    const r = w.actual.runs[i]!;
    if (dirty && !dirty[at(s.sites, r.site).region]) { keep.push(r); continue; }
    if (r.postsRound <= rw.round + 1) done.push(r);
    else keep.push(r);
  }
  w.actual.runs = keep;
  const harvests = c.trace ? null : harvestsOf(c, rw.round);
  for (let di = 0; di < done.length; di += 1) {
    const run = done[di]!;
    const def = at(s.processes, run.process);
    const recipe = recipesAt(c, run.site).find((r) => r.process === run.process)
      ?? { site: run.site, region: at(s.sites, run.site).region, process: run.process, def, cap: 0, technique: false, inputs: [], ecology: [] };
    for (const o of def.outputs) {
      if (at(s.goods, o.good).lasts !== 'stored') continue;
      const depot = depotOf(c, recipe.region, o.good, run.site);
      const ordinary = yieldOf(c, recipe, o.good, o.amount, run.runs);
      let made = ordinary;
      if (c.ix.isCrop[def.id]?.[o.good]) {
        if (harvests) {
          const harvest = harvests.find((h) => h.site === run.site && h.good === o.good);
          if (harvest) {
            const grown = Math.floor((ordinary * yieldTimes(c, def.id, o.good)) / ONE);
            harvest.crops.push({ process: def.id, runs: run.runs, ordinary: F(ordinary), grown: F(grown) });
            made = grown;
          }
        } else if (c.ix.crops.some((x) => x.site === run.site && x.good === o.good && x.seasons.some((n) => inSeason(s.length, n, rw.round)))) {
          made = Math.floor((ordinary * yieldTimes(c, def.id, o.good)) / ONE);
        }
      }
      // The next seed is laid by from the harvest first, where it is kept in a store of its own.
      for (const x of at(c.ix.sitesOf, recipe.region)) {
        if (x === depot) continue;
        const res = at(w.sites, x).reserves;
        if (res.length === 0) continue;
        let wants = 0;
        for (let ri = 0; ri < res.length; ri += 1) {
          const q = res[ri]!;
          if (q.good === o.good && q.purpose === 'seed') wants += q.amount;
        }
        if (wants <= 0) continue;
        const lay = Math.min(made, Math.max(0, wants - stockAt(w, x, o.good)));
        if (lay > 0) {
          addStock(w, x, o.good, lay);
          made -= lay;
        }
      }
      addStock(w, depot, o.good, made);
    }
    if (def.takes > 1) for (const t of def.trains) rw.classes.push({ site: run.site, skill: t.skill, crews: Math.floor((t.crews * run.runs) / ONE) });
  }
  if (harvests) {
    for (const harvest of harvests) {
      if (harvest.crops.length === 0) continue;
      (w.harvests ??= []).push(harvest);
      c.ev.push({ type: 'harvested', harvest });
    }
  }
  countKits(c);
}

/** An empty record for every crop that could be brought in this round. */
const harvestsOf = (c: Ctx, round: number): HarvestRecord[] => c.ix.crops.filter((x) => x.seasons.some((n) => inSeason(c.s.length, n, round)))
  .map(({ site, good }) => ({ round, site, good, crops: [] }));

/** Keeps one kit in the books for each whole kit in a store. */
export function countKits(c: Ctx): void {
  const { s, w, scope } = c;
  const stocks = w.actual.stock;
  const dirtyList = scope?.dirtyList ?? null;
  for (let ti = 0; ti < s.kitTypes.length; ti += 1) {
    const type = s.kitTypes[ti]!;
    const good = type.good;
    const checkSite = (si: number) => {
      const rows = stocks[si]!;
      let amount = 0;
      for (let qi = 0; qi < rows.length; qi += 1) {
        if (rows[qi]!.good === good) { amount = rows[qi]!.amount; break; }
      }
      if (amount < ONE) return;
      const whole = Math.floor(amount / ONE);
      let booked = 0;
      for (let ki = 0; ki < w.kits.length; ki += 1) {
        const k = w.kits[ki]!;
        if (k.kitType === type.id && k.status === 'inStore' && k.site === si) booked += 1;
      }
      for (let n = booked; n < whole; n += 1) {
        w.kits.push({
          id: id<KitId>(w.nextIds.kit), kitType: type.id, status: 'inStore', site: si as SiteId, technique: null, readyRound: null, way: 'fitter',
          custody: w.commonRules.custody, lamps: { noClaimRenewed: null, localNeedFirst: null, localCrew: null, localParts: null, openDrawings: null },
        });
        w.nextIds.kit += 1;
      }
    };
    if (dirtyList) {
      for (let i = 0; i < dirtyList.length; i += 1) {
        for (const si of c.ix.sitesOf[dirtyList[i]!]!) checkSite(si);
      }
    } else {
      for (let si = 0; si < s.sites.length; si += 1) checkSite(si);
    }
  }
}

/** Trained crews leave the class: first those who were sent first. */
function graduate(c: Ctx, rw: RoundWork): void {
  const scope = c.scope;
  for (const k of rw.classes) {
    let left = k.crews;
    for (const g of c.w.groups) {
      for (const row of g.away) {
        if (left <= 0 || row.where !== 'training' || row.class?.site !== k.site || row.class.skill !== k.skill) continue;
        if (scope && !scope.dirty[at(c.s.groups, g.id).region]) {
          scope.addRegion(at(c.s.groups, g.id).region);
          return;
        }
        const crews = Math.min(left, row.crews);
        row.crews = F(row.crews - crews);
        left -= crews;
        const have = g.skills.find((x) => x.skill === k.skill);
        if (have) have.crews = F(have.crews + crews);
        else {
          g.skills.push({ skill: row.class.skill, crews: F(crews) });
          g.skills.sort((a, b) => a.skill - b.skill);
        }
        c.ev.push({ type: 'crewsTrained', group: g.id, crews: F(crews) });
      }
      g.away = g.away.filter((row) => row.crews > 0);
    }
  }
}

/** Crews close the mastery gap by working the kit. Time alone does not. */
function master(c: Ctx, rw: RoundWork): void {
  const { s, w } = c;
  for (const site of new Set(rw.worked)) {
    const row = at(w.sites, site);
    if (row.technique === null) continue;
    const card = at(s.techniques, row.technique).mastery;
    if (row.mastery.roundsWorked >= card.rounds) continue;
    const region = at(s.sites, site).region;
    const fitter = card.fitterTeaches && row.mastery.roundsWorked === 0
      && w.kits.some((k) => k.status === 'inUse' && k.site === site && k.technique === row.technique && k.way === 'fitter');
    if (!fitter && !card.crews.every((k) => trainedCrews(c, region, k.skill) >= k.crews)) continue;
    row.mastery.roundsWorked += 1;
    row.mastery.rate = F(card.startRate + Math.floor(((ONE - card.startRate) * row.mastery.roundsWorked) / card.rounds));
    if (row.mastery.roundsWorked === card.rounds) c.ev.push({ type: 'mastered', site, technique: row.technique });
  }
}

/** Stocks recover, and are held against their published limits. */
function limits(c: Ctx): void {
  for (const def of c.s.stocks) {
    const row = at(c.w.stocks, def.id);
    const above = def.dangerIs === 'above';
    if (def.recovery > 0) row.level = F(above ? Math.max(Math.min(row.level, 0), row.level - def.recovery) : row.level + def.recovery);
    const inside = above ? row.level <= def.limit : row.level >= def.limit;
    if (inside !== row.insideLimit) c.ev.push({ type: 'limitCrossed', stock: def.id, inside });
    row.insideLimit = inside;
    if (def.irreversible !== null && (above ? row.level >= def.irreversible : row.level <= def.irreversible)) row.crossed = true;
  }
}

/** Whether what was promised is there at the end of the due round. */
function kept(c: Ctx, p: PledgeState, rw: RoundWork): boolean {
  const { s, w } = c;
  const t = p.terms.thing;
  switch (t.kind) {
    case 'goods': return p.received >= t.amount;
    case 'shifts': {
      const lent = w.orders.reduce((n, o) => n + (o.giver === p.terms.giver && o.terms.kind === 'crewLoan' && o.terms.to === t.to && o.terms.skill === t.skill
        && holds(o, rw.round) ? Math.floor((o.terms.crews * (t.skill === null ? 5 * ONE : at(s.skills, t.skill).shiftsPerCrew)) / ONE) : 0), 0);
      return lent >= t.shifts;
    }
    case 'seats': return at(w.services, t.service).runs && at(rw.serviceSeats, t.service).every((n) => n >= t.seats);
    case 'training': {
      const opening = at(c.ix.groupsOf, t.region).reduce((n, g) => n + at(s.groups, g).skills.reduce((m, k) => m + (k.skill === t.skill ? k.crews : 0), 0), 0);
      return trainedCrews(c, t.region, t.skill) >= opening + t.crews;
    }
    case 'kit':
      return w.kits.some((k) => k.kitType === t.kitType && k.site === t.site && k.status !== 'inStore')
        // A forecast does not call a promise broken while the kit for it is still to be settled.
        || (c.trace !== null && w.orders.some((o) => o.giver === p.terms.giver && o.status === 'unsettled' && o.terms.kind === 'kit' && o.firstRound <= p.terms.dueRound));
    case 'settlement': return false;
  }
}

/** Settles a pledge, and enters it in the giver's record with the recipient. */
export function settlePledge(c: Ctx, p: PledgeState, as: 'kept' | 'missed' | 'madeGood' | 'released'): void {
  p.status = as;
  const row = at(c.w.seats, p.terms.giver).trust.find((t) => t.by === p.terms.recipient);
  if (row && as === 'kept') row.kept += 1;
  if (row && as === 'missed') row.broken += 1;
  if (row && as === 'madeGood') row.madeGood += 1;
  c.ev.push({ type: 'pledgeSettled', pledge: p.id, as });
  if (as !== 'madeGood') minute(c, p.terms.giver, { kind: as === 'kept' ? 'pledgeKept' : as === 'missed' ? 'pledgeMissed' : 'pledgeReleased', pledge: p.id });
  if (as !== 'missed') return;
  if (c.trace) {
    c.trace.broken.push({ seat: p.terms.giver });
    if (c.rec) c.rec.brokenOwners.push({ kind: 'pledge', key: '', id: p.id });
  }
  // The creditor is always first for the next appeal.
  bringAppeal(c, p.terms.recipient, { pledge: p.id }, true);
  const f = p.terms.fallback;
  if (f.kind === 'nextKit') {
    const next = c.w.orders.find((o) => o.giver === p.terms.giver && o.status === 'unsettled' && o.terms.kind === 'kit');
    const technique = at(c.s.sites, f.site).techniques.find((t) => at(c.s.techniques, t).kits.kitType !== null);
    const from = at(at(c.s.seats, p.terms.giver).regions, 0);
    const to = at(c.s.sites, f.site).region;
    const service = c.s.services.find((v) => {
      const stops = stopsOf(c, v.id);
      return v.freightSlots > 0 && stops.indexOf(from) >= 0 && stops.indexOf(to) > stops.indexOf(from);
    });
    if (next && next.terms.kind === 'kit' && technique !== undefined && (service || from === to)) {
      next.terms = { ...next.terms, site: f.site, technique, service: from === to ? null : service?.id ?? null };
      next.status = 'running';
      next.recipient = p.terms.recipient;
      c.ev.push({ type: 'orderChanged', order: next.id, by: p.terms.giver });
    }
  }
}

/** Enters an appeal: in the session that is open, or on the floor until the next one. */
export function bringAppeal(c: Ctx, seat: SeatId, about: AppealState['about'], first: boolean): void {
  const { w } = c;
  const appeal = { id: id<AppealId>(w.nextIds.appeal), seat, about, round: w.clock.round, first };
  w.nextIds.appeal += 1;
  if (w.congress) w.congress.appeals.push(appeal);
  else (w.waitingAppeals ??= []).push(appeal);
  c.ev.push({ type: 'appealBrought', appeal: appeal.id, seat });
}

function pledges(c: Ctx, rw: RoundWork): void {
  const { scope, rec } = c;
  for (const p of c.w.pledges) {
    if (scope) {
      if (p.status === 'open' && p.terms.dueRound <= rw.round) {
        const nextStatus = kept(c, p, rw) ? 'kept' : 'missed';
        if (nextStatus !== scope.baseRound.pledgeStatusAfter.get(p.id)) { scope.fallbackFull = true; return; }
      } else if (p.status === 'missed' && kept(c, p, rw)) {
        if ('madeGood' !== scope.baseRound.pledgeStatusAfter.get(p.id)) { scope.fallbackFull = true; return; }
      }
      continue;
    }
    if (p.status === 'open' && p.terms.dueRound <= rw.round) settlePledge(c, p, kept(c, p, rw) ? 'kept' : 'missed');
    else if (p.status === 'missed' && kept(c, p, rw)) settlePledge(c, p, 'madeGood');
    if (rec) rec.pledgeStatusAfter.set(p.id, p.status);
  }
}

/** Puts a technique into use at a site: its work, its mastery and its place in the plan. */
export function useTechnique(c: Ctx, site: SiteId, technique: TechniqueId | null): void {
  const { s, w } = c;
  const row = at(w.sites, site);
  row.technique = technique;
  const card = technique === null ? null : at(s.techniques, technique).mastery;
  row.mastery = { roundsWorked: 0, rate: card && card.rounds > 0 ? card.startRate : F(ONE) };
  const old = w.planned.runs.filter((r) => r.site === site);
  const { roundsPerYear } = s.length;
  const next = recipesAt(c, site).filter((r) => r.def.kind === 'work').map((r) => old.find((x) => x.process === r.process) ?? {
    site, process: r.process,
    byRound: Array.from({ length: roundsPerYear }, (_, i) => F(r.def.season.length === 0 || r.def.season.includes(i + 1) ? r.cap : 0)),
  });
  w.planned.runs = [...w.planned.runs.filter((r) => r.site < site), ...next, ...w.planned.runs.filter((r) => r.site > site)];
  if (technique !== null) c.ev.push({ type: 'techniqueInUse', site, technique });
}

/** Gives every work of a site a row in the plan. Rows that are there grow by what `more` says, inside the season and the capacity. */
export function planRuns(c: Ctx, site: SiteId, more: (process: ProcessId) => number): void {
  const { s, w } = c;
  const inYear = (season: readonly number[], i: number) => season.length === 0 || season.includes(i + 1);
  for (const r of recipesAt(c, site)) {
    if (r.def.kind !== 'work') continue;
    const row = w.planned.runs.find((x) => x.site === site && x.process === r.process);
    const of = (i: number, now: number) => F(inYear(r.def.season, i) ? Math.min(r.cap, now) : 0);
    if (row) {
      const add = more(r.process);
      if (add > 0) row.byRound = row.byRound.map((n, i) => of(i, n + add));
      continue;
    }
    w.planned.runs.push({ site, process: r.process, byRound: Array.from({ length: s.length.roundsPerYear }, (_, i) => of(i, r.cap)) });
  }
  w.planned.runs.sort((a, b) => a.site - b.site || a.process - b.process);
}

/** Takes into use the card a site has the kits for, and the building where it needs one. Returns whether it changed. */
export function takeUp(c: Ctx, site: SiteId): boolean {
  const { s, w } = c;
  let changed = false;
  for (const t of at(s.sites, site).techniques) {
    const card = at(s.techniques, t);
    const own = w.kits.filter((k) => k.status === 'inUse' && k.site === site && k.technique === t).length;
    if (card.kits.kitType === null || own < card.kits.count || at(w.sites, site).technique === t) continue;
    if (needsBuilding(c, t) && !w.works?.buildings.some((b) => b.site === site && isOpenBuilding(b) && typeOf(c, b).technique === t)) continue;
    useTechnique(c, site, t);
    changed = true;
  }
  return changed;
}

/** Kits that are ready come into use, once a site has as many as the card asks for. */
function readyKits(c: Ctx): void {
  const { s, w, scope } = c;
  const dirty = scope?.dirty ?? null;
  const sites = new Set<SiteId>();
  for (const k of w.kits) {
    if (dirty && !dirty[at(s.sites, k.site).region]) continue;
    if (k.status !== 'fitting' || k.readyRound === null || k.readyRound > w.clock.round) continue;
    k.status = 'inUse';
    c.ev.push({ type: 'kitMoved', kit: k.id, site: k.site, status: 'inUse' });
    sites.add(k.site);
  }
  for (const site of sites) {
    // Nobody can set a rota for a kit that is not there yet, so it is staffed from the work it ends.
    if (takeUp(c, site)) staffRegion(c, at(s.sites, site).region);
  }
}

/** Gives a group a new week and counts it. */
export function setWeek(c: Ctx, group: number, week: RotaLine[]): void {
  const g = at(c.w.groups, group);
  const def = at(c.s.groups, group);
  g.week = week;
  g.weekPerCrew = weekPerCrew(week, def.crews);
  const opening = at(c.ix.openingWeekPerCrew, group);
  g.freeTime = { women: F(opening.women - g.weekPerCrew.women), men: F(opening.men - g.weekPerCrew.men) };
}

/** What workplaces and regions now say. */
export function report(c: Ctx): void {
  const { s, w } = c;
  const round = w.clock.round;
  if (round % (s.planning.reportLag + 1) !== 0) return;
  w.reported.asOfRound = round;
  w.reported.stock = copy(w.actual.stock);
  if (s.planning.reportLean > 0) {
    // Asked for more than they have, stores report part of the difference as if it were there.
    for (const o of w.orders) {
      if (o.terms.kind !== 'delivery' || !holds(o, round)) continue;
      const asked = o.terms.byRound[round % s.length.roundsPerYear] ?? 0;
      const site = depotOf(c, o.terms.from, o.terms.good, null);
      const has = stockAt(w, site, o.terms.good);
      if (asked <= has) continue;
      const rows = at(w.reported.stock, site).filter((q) => q.good !== (o.terms as { good: GoodId }).good);
      rows.push({ good: o.terms.good, amount: F(has + Math.floor(((asked - has) * s.planning.reportLean) / ONE)) });
      at(w.reported.stock, site).splice(0, Infinity, ...rows.sort((a, b) => a.good - b.good));
    }
  }
  w.reported.sites = w.sites.map((x): SiteReport => {
    const own = recipesAt(c, x.id).filter((r) => r.def.kind !== 'loss');
    const needs = new Map<GoodId, number>();
    for (const r of own) for (const l of r.inputs) needs.set(l.key, (needs.get(l.key) ?? 0) + Math.floor((r.cap * l.amount) / l.per));
    return {
      site: x.id, canRun: own.map((r) => ({ process: r.process, runs: F(r.cap) })),
      needs: [...needs].sort((a, b) => a[0] - b[0]).map(([good, amount]) => ({ good, amount: F(amount) })),
      shifts: F(own.reduce((n, r) => Math.max(n, 0) + (r.def.kind === 'work' && (r.def.season.length === 0 || r.def.season.includes(roundOfYear(s.length, round)))
        ? Math.ceil((shiftsOf(c, r).assigned * r.cap) / ONE) : 0), 0)),
      counteroffer: null,
    };
  });
  w.reported.served = w.groups.map((g) => copy(g.served));
}

/** Workers' proposals from a site's worst row, once a year, where the floor has a say and pay is not by the piece. */
function propose(c: Ctx): void {
  const { s, w } = c;
  for (const d of s.proposals) {
    if (d.when.kind !== 'worstRow' || w.proposals.some((p) => p.key === d.key)) continue;
    const g = at(w.sites, d.site).governance;
    if (g.pieceRates || (d.from === 'workers' && g.floorShifts === 0)) continue;
    const e = d.effect;
    if (e.kind === 'shiftsPerRun' && !recipesAt(c, d.site).some((r) => r.process === e.process)) continue;
    const made = id<ProposalId>(w.nextIds.proposal);
    w.nextIds.proposal += 1;
    w.proposals.push({ id: made, key: d.key, site: d.site, round: w.clock.round, status: 'open', replicatedAt: [], critic: null });
    c.ev.push({ type: 'proposal', proposal: made, site: d.site, what: 'made' });
  }
}

/** Whether a kit for an order that nobody has settled still lies with its giver. The order waits for as long as the kit does. */
function waitsInStore(c: Ctx, o: OrderState): boolean {
  const { s, w } = c;
  const t = o.terms;
  const open = (x: OrderState) => x.status === 'unsettled' || x.status === 'suspended';
  if (!w.works || !open(o) || t.kind !== 'kit') return false;
  const before = w.orders.filter((x) => x.id < o.id && x.giver === o.giver && open(x) && x.terms.kind === 'kit' && x.terms.kitType === t.kitType).length;
  return w.kits.filter((k) => k.kitType === t.kitType && k.status === 'inStore' && at(w.regions, at(s.sites, k.site).region).seat === o.giver).length > before;
}

/** Closes the round that was worked and opens the next. In the real world it also judges the game. */
export function closeRound(c: Ctx, rw: RoundWork): void {
  const { s, w, scope } = c;
  const prevSnap = c.snap;
  c.snap = rw.snap;
  try {
    for (const p of w.powers) if (p.status === 'inForce') p.uses += 1;
    serve(c, rw);
    post(c, rw);
    graduate(c, rw);
    if (scope && (scope.restart || scope.fallbackFull)) return;
    master(c, rw);
    if (!scope) limits(c);
    pledges(c, rw);
    if (scope && (scope.restart || scope.fallbackFull)) return;
    if (!c.trace) {
      judge(c, rw.round);
      judgeGame(c, rw);
      if (w.end) return;
    }
  } finally {
    c.snap = prevSnap;
  }

  w.clock.round += 1;
  for (const v of w.services) if (v.asks) {
    v.asks = v.asks.filter((x) => x.answer === undefined);
    if (v.asks.length === 0) delete v.asks;
  }
  w.clock.progress = 0;
  const { round } = w.clock;
  const newYear = round % s.length.roundsPerYear === 0;
  for (const o of w.orders) {
    if (o.status === 'ended' || o.lastRound === null || o.lastRound >= round || (o.terms.kind === 'kit' && o.status === 'running')) continue;
    // What a sitting put off for the year can be settled again once the year is over.
    if (!c.trace && waitsInStore(c, o)) { o.status = 'unsettled'; continue; }
    o.status = 'ended';
    c.ev.push({ type: 'orderEnded', order: o.id });
    if (!c.trace) minute(c, o.giver, { kind: 'orderEnded', order: o.id });
  }
  for (const p of w.powers) if (p.status === 'inForce' && p.mandate && p.mandate.endRound < round) p.status = 'expired';
  if (scope) {
    for (let i = 0; i < scope.dirtyList.length; i += 1) {
      for (const gid of c.ix.groupsOf[scope.dirtyList[i]!]!) {
        const g = w.groups[gid]!;
        g.away = g.away.filter((a) => a.until === null || a.until >= round);
        if (g.goodwill < ONE) g.goodwill = F(Math.min(ONE, g.goodwill + 50));
      }
    }
  } else {
    for (const g of w.groups) {
      g.away = g.away.filter((a) => a.until === null || a.until >= round);
      if (g.goodwill < ONE) g.goodwill = F(Math.min(ONE, g.goodwill + 50));
    }
  }
  for (const p of w.paths) p.reserved = p.reserved.filter((r) => r.round >= round);
  if (newYear) {
    w.commonRules.startsSuspended = false;
    if (scope) {
      for (const x of w.stocks) {
        for (let i = 0; i < scope.dirtyList.length; i += 1) x.byRegion[scope.dirtyList[i]!] = F(0);
      }
    } else {
      for (const x of w.stocks) {
        x.byRegion = x.byRegion.map(() => F(0));
        const def = at(s.stocks, x.id);
        if (def.counts !== 'yearlyBudget') continue;
        x.level = def.opening as Fixed;
        x.insideLimit = def.dangerIs === 'above' ? x.level <= def.limit : x.level >= def.limit;
      }
    }
  }
  const period = planPeriodOf(s.length, round);
  w.receipts = w.receipts.filter((r) => period - planPeriodOf(s.length, r.round) <= 1);
  finishWorks(c, rw);
  readyKits(c);
  if (c.trace) return;
  if (newYear) propose(c);
  report(c);
  c.ev.push({ type: 'roundAdvanced', round, year: yearOf(s.length, round), roundOfYear: roundOfYear(s.length, round) });
}
