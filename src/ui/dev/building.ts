// A stand-in for building work, for the dev pages and the tests of the
// interface: goods are drawn, shifts are counted, stages follow one another.
// It is NOT the simulation. Nothing outside src/ui/dev and tests/ui may import it.
import { roundOfYear } from '../../shared/calendar';
import { fx, minFixed, mul, sub, sum, type Fixed } from '../../shared/fixed';
import { weekPerCrew } from '../../shared/opening';
import type { BuildingId, GoodId, ProjectId, RegionId, TrackId } from '../../shared/ids';
import type { Scenario } from '../../shared/scenario';
import type { Remedy, ShortageCard, WorldState } from '../../shared/state';
import type { ProjectState, StageDef, StallReason } from '../../shared/works';

const ZERO = fx(0);
const ONE = fx(1);

/** The stages of a project, with the goods of a siding counted for its whole length. */
function stagesOf(s: Scenario, w: WorldState, p: ProjectState): StageDef[] {
  const map = s.map!;
  const down = (shifts: StageDef['shifts']): StageDef[] => [{ key: 'down', name: 'Taking it down', goods: [], shifts, rounds: 1, season: [] }];
  switch (p.what.kind) {
    case 'building': return map.buildingTypes[p.what.type]!.stages;
    case 'line': { const n = p.what.place.kind === 'ground' ? p.what.place.spot.length : 1; return map.lineWorks[p.what.work]!.stages.map((x) => ({ ...x, goods: x.goods.map((q) => ({ ...q, amount: mul(q.amount, fx(n)) })) })); }
    case 'demolish': { const b = w.works!.buildings.find((x) => x.id === (p.what as { building: number }).building); return down(b ? map.buildingTypes[b.type]!.demolition : []); }
    case 'lift': return down([]);
  }
}
const siteRegion = (s: Scenario, p: ProjectState): RegionId => s.sites[p.site]!.region;

function free(w: WorldState, s: Scenario, region: RegionId, good: GoodId): Fixed {
  const here = s.sites.filter((x) => x.region === region);
  return sub(sum(here.flatMap((x) => (w.reported.stock[x.id] ?? []).filter((q) => q.good === good).map((q) => q.amount))), sum(here.flatMap((x) => w.sites[x.id]!.reserves.filter((r) => r.good === good).map((r) => r.amount))));
}
function take(w: WorldState, s: Scenario, region: RegionId, good: GoodId, amount: Fixed): void {
  let left = amount;
  for (const x of s.sites) if (x.region === region) for (const q of w.reported.stock[x.id] ?? []) if (q.good === good && left > 0) { const n = minFixed(left, q.amount); q.amount = sub(q.amount, n); left = sub(left, n); }
}
const shiftsOf = (w: WorldState, p: ProjectState): Fixed => sum(w.groups.flatMap((g) => g.week.filter((l) => l.project === p.id).map((l) => l.shifts)));

function why(w: WorldState, s: Scenario, p: ProjectState, stage: StageDef, round: number): StallReason | null {
  const region = siteRegion(s, p);
  if (p.done === 0) for (const q of stage.goods) {
    const have = (free(w, s, region, q.good) + (p.delivered.find((x) => x.good === q.good)?.amount ?? 0)) as Fixed;
    if (have < q.amount) return { kind: 'goods', good: q.good, short: sub(q.amount, have) };
  }
  const last = p.stage === stagesOf(s, w, p).length - 1;
  if (last && p.kit === null && p.what.kind === 'building' && s.map!.buildingTypes[p.what.type]!.kit) {
    const order = w.orders.find((o) => o.terms.kind === 'kit' && o.terms.project === p.id && o.status !== 'ended') ?? null;
    if (!order || round < order.firstRound) return { kind: 'kit', order: order?.id ?? null };
  }
  const inYear = roundOfYear(s.length, round);
  if (stage.season.length > 0 && !stage.season.includes(inYear)) {
    const n = s.length.roundsPerYear;
    const wait = Math.min(...stage.season.map((x) => (x - inYear + n) % n));
    return { kind: 'season', nextRound: round + wait };
  }
  const asked = sum(stage.shifts.map((x) => x.shifts));
  if (asked > 0 && shiftsOf(w, p) === 0) return { kind: 'crew', skill: stage.shifts.find((x) => x.skill !== null)?.skill ?? null, short: asked };
  return null;
}

function finish(w: WorldState, s: Scenario, p: ProjectState, round: number): void {
  const works = w.works!;
  works.projects = works.projects.filter((x) => x.id !== p.id);
  for (const g of w.groups) if (g.week.some((l) => l.project === p.id)) { g.week = g.week.filter((l) => l.project !== p.id); g.weekPerCrew = weekPerCrew(g.week, s.groups[g.id]!.crews); }
  const { what } = p;
  if (what.kind === 'building') works.buildings.push({ id: works.nextIds.building++ as BuildingId, type: what.type, spot: what.spot, site: p.site, use: 0, builtRound: round + 1, idle: null });
  if (what.kind === 'line' && what.place.kind === 'ground') works.tracks.push({ id: works.nextIds.track++ as TrackId, work: what.work, spot: what.place.spot, builtRound: round + 1 });
  if (what.kind === 'line' && what.place.kind === 'stretch') { const x = works.stretches[what.place.stretch]!; if (s.map!.lineWorks[what.work]!.kind === 'loop') x.loops += 1; else x.tracks = 2; }
  if (what.kind === 'demolish') works.buildings = works.buildings.filter((b) => b.id !== what.building);
  if (what.kind === 'lift') works.tracks = works.tracks.filter((t) => t.id !== what.track);
}

/** One round of work on every project that runs, the lowest rank first. */
export function workRound(w: WorldState, s: Scenario, round: number): void {
  for (const p of [...w.works!.projects].sort((a, b) => a.rank - b.rank || a.id - b.id)) {
    if (p.status !== 'building' && p.status !== 'stalled') continue;
    const stages = stagesOf(s, w, p);
    const stage = stages[p.stage]!;
    p.stalled = why(w, s, p, stage, round);
    p.status = p.stalled ? 'stalled' : 'building';
    if (p.stalled) { p.shiftsLast = ZERO; continue; }
    if (p.done === 0) for (const q of stage.goods) { take(w, s, siteRegion(s, p), q.good, q.amount); p.used = [...p.used, { ...q }]; }
    const asked = sum(stage.shifts.map((x) => x.shifts));
    p.shiftsLast = shiftsOf(w, p);
    p.done = (p.done + (asked === 0 ? ONE : Math.min(ONE, Math.floor((p.shiftsLast * 1000) / asked)))) as Fixed;
    if (p.done < fx(stage.rounds)) continue;
    p.stage += 1; p.done = ZERO;
    if (p.stage >= stages.length) finish(w, s, p, round);
  }
}

/** Why a project stands still, as a card: the chain down to what binds, and what can be done. */
export function stallCard(w: WorldState, s: Scenario, p: ProjectState, reason: StallReason, round: number): ShortageCard {
  const region = siteRegion(s, p);
  const good = reason.kind === 'goods' ? reason.good : s.goods.find((g) => g.key === 'kits')?.id ?? s.goods[0]!.id;
  const short = reason.kind === 'goods' || reason.kind === 'crew' ? reason.short : ONE;
  const remedies: Remedy[] = [];
  if (reason.kind === 'goods') {
    const giver = s.regions.filter((r) => r.id !== region).map((r) => ({ r, n: free(w, s, r.id, reason.good) })).sort((a, b) => b.n - a.n)[0];
    if (giver && giver.n > 0) remedies.push({ kind: 'askSeat', seat: w.regions[giver.r.id]!.seat, good: reason.good, amount: short });
  }
  if (reason.kind === 'crew') remedies.push({ kind: 'staffProject', project: p.id, shifts: short });
  return {
    round, good, region, short, shortInAll: short, chain: [{ kind: 'project', project: p.id, reason }, ...(reason.kind === 'goods' ? [{ kind: 'good' as const, region, good: reason.good, short }] : [])],
    oneMore: { worth: ONE, good }, goesWithout: [], remedies, project: p.id,
  };
}

/** Plays the work on and says when each project is ready, and what would stop it first. */
export function forecastWorks(state: WorldState, s: Scenario): { project: ProjectId; what: ProjectState['what']; readyRound: number | null; card: ShortageCard | null }[] {
  const w = JSON.parse(JSON.stringify(state)) as WorldState;
  const out = w.works!.projects.map((p) => ({ project: p.id, what: p.what, readyRound: null as number | null, card: null as ShortageCard | null }));
  for (let r = state.clock.round; r < state.clock.round + s.rules.previewRounds; r++) {
    workRound(w, s, r);
    for (const f of out) {
      const p = w.works!.projects.find((x) => x.id === f.project);
      if (!p) f.readyRound ??= r + 1;
      else if (p.stalled && f.card === null && p.stalled.kind !== 'season') f.card = stallCard(w, s, p, p.stalled, r);
    }
  }
  return out;
}
/** Writes what the simulation would have worked out about the projects into a state. */
export function readWorks(state: WorldState, s: Scenario): void {
  if (!state.works) return;
  const all = forecastWorks(state, s);
  state.works.stalls = all.flatMap((f) => (f.card ? [f.card] : []));
  for (const f of all) state.works.projects.find((p) => p.id === f.project)!.readyRound = f.readyRound;
}
