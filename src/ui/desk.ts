// The plan on the desk. It is a list of unsent commands; adopting it sends them.
// withDesk shows the world as those commands would leave the plan. It works out
// no consequences: shortages come from the planner.
import { isBuildAct, type BuildAct, type PlanDraft, type PlanningAct, type PlanningCommand, type ProjectCrew } from '../shared/commands';
import { FIXED_ZERO } from '../shared/fixed';
import { plotAt } from '../shared/ground';
import type { ProjectId, SeatId, SiteId } from '../shared/ids';
import { weekPerCrew } from '../shared/opening';
import type { Scenario } from '../shared/scenario';
import type { OrderState, WorldState } from '../shared/state';
import type { ProjectState, WorkWhat } from '../shared/works';

/** What a command settles. A later command about the same thing takes the place of the earlier one. */
function subject(c: PlanningAct, scenario: Scenario): string {
  switch (c.type) {
    case 'setFinalUse': case 'setFloor': case 'freeGood': return `${c.type}:${c.region}:${c.good}`;
    case 'setLimit': return `${c.type}:${limitSubject(c.limit)}`;
    case 'setReserve': return `${c.type}:${c.site}:${c.good}:${c.purpose}`;
    case 'setRuns': return `${c.type}:${c.site}:${c.process}`;
    case 'setRota': return `${c.type}:${c.group}`;
    case 'setSpare': return `${c.type}:${c.to}`;
    case 'train': return `${c.type}:${c.group}:${c.skill}`;
    case 'setOrder': case 'signOrder': case 'setKit': return `order:${c.order}`;
    case 'offerOrder': return `${c.type}:${c.title}:${c.recipient}`;
    case 'setService': return `${c.type}:${c.service}`;
    case 'askForTrain': return `${c.type}:${c.service}`;
    case 'answerTrain': return `${c.type}:${c.service}:${c.from}`;
    case 'setTechnique': case 'setGovernance': return `${c.type}:${c.site}`;
    case 'setSocialProduct': return c.type;
    case 'placeBuilding': return `place:${c.spot.ground}:${c.spot.x}:${c.spot.y}`;
    case 'placeLineWork': return c.place.kind === 'stretch' ? `stretch:${c.place.stretch}:${scenario.map?.lineWorks[c.work]?.kind === 'repair' ? 'repair' : 'work'}` : `place:${c.place.spot.ground}:${c.place.spot.x}:${c.place.spot.y}`;
    case 'startProject': case 'pauseProject': case 'cancelProject': return `project:${c.project}`;
    case 'demolish': return c.what.kind === 'building' ? `demolish:building:${c.what.building}` : `demolish:track:${c.what.track}`;
    case 'rankProject': return `${c.type}:${c.project}`;
    case 'assignCrews': return `${c.type}:${c.project}:${c.group}:${c.sex}`;
    case 'setBuildingUse': return `${c.type}:${c.building}`;
    case 'setRoute': return `${c.type}:${c.service}`;
    case 'askForGoods': return `${c.type}:${c.project}:${c.from}:${c.good}`;
  }
}
function limitSubject(l: Extract<PlanningAct, { type: 'setLimit' }>['limit']): string {
  return l.kind === 'week' ? `week:${l.group}` : l.kind === 'ecology' ? `ecology:${l.region}:${l.stock}` : `good:${l.region}:${l.good}`;
}

/** Writes one planning act into a state. Only for copies the ui owns. */
export function applyPlanning(state: WorldState, scenario: Scenario, c: PlanningCommand): void {
  const order = 'order' in c ? state.orders.find((o) => o.id === c.order) : undefined;
  const upsert = <T extends { region: number; good: number }>(rows: T[], row: T): void => {
    const at = rows.findIndex((r) => r.region === row.region && r.good === row.good);
    if (at < 0) rows.push(row); else rows[at] = row;
  };
  switch (c.type) {
    case 'setFinalUse': upsert(state.planned.finalUses, { region: c.region, good: c.good, perRound: c.perRound }); break;
    case 'setFloor': upsert(state.planned.floors, { region: c.region, good: c.good, perRound: c.perRound }); break;
    case 'setLimit':
      state.planned.limits = state.planned.limits.filter((l) => limitSubject(l) !== limitSubject(c.limit));
      if (!c.remove) state.planned.limits.push(c.limit);
      break;
    case 'setReserve': {
      const site = state.sites[c.site];
      if (!site) break;
      const row = site.reserves.find((r) => r.good === c.good && r.purpose === c.purpose);
      if (row) row.amount = c.amount; else site.reserves.push({ good: c.good, amount: c.amount, purpose: c.purpose });
      break;
    }
    case 'setRuns': {
      const row = state.planned.runs.find((r) => r.site === c.site && r.process === c.process);
      if (row) row.byRound = [...c.byRound]; else state.planned.runs.push({ site: c.site, process: c.process, byRound: [...c.byRound] });
      // A reason goes with the choice it was given for.
      if (row) delete row.why;
      break;
    }
    case 'setRota': {
      const group = state.groups[c.group];
      const def = scenario.groups[c.group];
      if (!group || !def) break;
      group.week = c.week.map((l) => ({ ...l }));
      group.weekPerCrew = weekPerCrew(group.week, def.crews);
      break;
    }
    case 'setOrder':
      if (!order) break;
      order.terms = c.terms;
      order.signedBy = [c.seat];
      if (c.seat === order.giver && (order.basis === 'compulsory' || order.basis === 'emergency')) order.basis = 'voluntary';
      break;
    case 'signOrder':
      if (!order) break;
      if (!order.signedBy.includes(c.seat)) order.signedBy = [...order.signedBy, c.seat].sort((a, b) => a - b);
      if (c.seat === order.giver && (order.basis === 'compulsory' || order.basis === 'emergency')) order.basis = 'voluntary';
      break;
    case 'offerOrder':
      state.orders.push({
        id: state.nextIds.order++ as OrderState['id'], title: c.title, giver: c.seat, recipient: c.recipient, terms: c.terms, basis: 'voluntary',
        signedBy: [c.seat], firstRound: c.firstRound, lastRound: c.lastRound, status: 'running', claim: null, author: { seat: c.seat, round: c.round },
      });
      break;
    case 'setService': {
      const s = state.services[c.service];
      if (s) { s.runs = c.runs; s.window = c.window; s.priority = c.priority; }
      break;
    }
    case 'askForTrain': {
      const s = state.services[c.service];
      if (!s) break;
      // An answer that was given can still be read. Only an open ask is taken back.
      const asks = [...(s.asks ?? []).filter((x) => x.seat !== c.seat || (c.wish === null && x.answer !== undefined)), ...(c.wish ? [{ seat: c.seat, wish: c.wish, round: c.round }] : [])];
      if (asks.length > 0) s.asks = asks.sort((a, b) => a.seat - b.seat); else delete s.asks;
      break;
    }
    case 'answerTrain': {
      const s = state.services[c.service];
      const ask = s?.asks?.find((x) => x.seat === c.from && x.answer === undefined);
      if (!s || !ask) break;
      ask.answer = c.agree ? 'agreed' : 'refused';
      if (c.agree) { s.runs = ask.wish.runs; s.window = ask.wish.window; s.priority = ask.wish.priority; if (ask.wish.route) s.route = [...ask.wish.route]; }
      break;
    }
    case 'setKit':
      if (!order || order.terms.kind !== 'kit') break;
      order.terms = { kind: 'kit', kitType: order.terms.kitType, site: c.site, technique: c.technique, way: c.way, custody: c.custody, service: c.service, ...(c.project === undefined ? {} : { project: c.project }) };
      order.status = 'running';
      delete order.why;
      order.signedBy = [c.seat];
      break;
    case 'setTechnique': { const s = state.sites[c.site]; if (s) s.technique = c.technique; break; }
    case 'setGovernance': { const s = state.sites[c.site]; if (s) s.governance = c.governance; break; }
    case 'setSpare': if (state.planned.spare) state.planned.spare[c.to] = c.amount; break;
    case 'setSocialProduct': state.planned.socialProduct = c.cut; break;
    case 'freeGood': {
      const g = state.goods[c.good];
      if (g) g.freeIn = c.free ? [...new Set([...g.freeIn, c.region])].sort((a, b) => a - b) : g.freeIn.filter((r) => r !== c.region);
      break;
    }
    case 'train': break; // Shown in the list of changes; the class itself is the sim's work.
    default: applyBuild(state, scenario, c);
  }
}

/** The site a piece of work stands under, or null where there is none. */
export function siteOfWork(state: WorldState, scenario: Scenario, what: WorkWhat): SiteId | null {
  switch (what.kind) {
    case 'building': return plotAt(scenario, what.spot.ground, what.spot.x, what.spot.y)?.site ?? null;
    case 'line': return what.place.kind === 'stretch' ? scenario.map?.stretches[what.place.stretch]?.site ?? null : plotAt(scenario, what.place.spot.ground, what.place.spot.x, what.place.spot.y)?.site ?? null;
    case 'demolish': return state.works?.buildings.find((b) => b.id === what.building)?.site ?? null;
    case 'lift': { const t = state.works?.tracks.find((x) => x.id === what.track); return t ? plotAt(scenario, t.spot.ground, t.spot.x, t.spot.y)?.site ?? null : null; }
  }
}

function putCrew(state: WorldState, scenario: Scenario, project: ProjectId, site: SiteId, crew: ProjectCrew): void {
  const group = state.groups[crew.group];
  const def = scenario.groups[crew.group];
  if (!group || !def) return;
  group.week = group.week.filter((l) => !(l.project === project && l.sex === crew.sex));
  if (crew.shifts > 0) group.week.push({ sex: crew.sex, kind: 'assigned', site, process: null, shifts: crew.shifts, project });
  group.weekPerCrew = weekPerCrew(group.week, def.crews);
}

/** Writes a building act into a copy: what is only on the desk shows as marked out, and nothing is worked yet. */
function applyBuild(state: WorldState, scenario: Scenario, c: BuildAct & { seat: SeatId; round: number }): void {
  const { works } = state;
  if (!works) return;
  const place = (what: WorkWhat, crews: readonly ProjectCrew[]): void => {
    const site = siteOfWork(state, scenario, what);
    if (site === null) return;
    const id = works.nextIds.project++ as ProjectId;
    const made: ProjectState = {
      id, what, site, seat: c.seat, placedRound: c.round, status: 'surveyed', stage: 0, done: FIXED_ZERO, delivered: [], used: [], kit: null, shiftsLast: FIXED_ZERO,
      rank: 0, stalled: null, readyRound: null, asks: [],
    };
    works.projects.push(made);
    for (const crew of crews) putCrew(state, scenario, id, site, crew);
  };
  const project = 'project' in c ? works.projects.find((p) => p.id === c.project) : undefined;
  switch (c.type) {
    case 'placeBuilding': place({ kind: 'building', type: c.building, spot: c.spot }, c.crews); break;
    case 'placeLineWork': place({ kind: 'line', work: c.work, place: c.place }, c.crews); break;
    case 'demolish': {
      place(c.what.kind === 'building' ? { kind: 'demolish', building: c.what.building } : { kind: 'lift', track: c.what.track }, []);
      const b = c.what.kind === 'building' ? works.buildings.find((x) => x.id === (c.what as { building: number }).building) : undefined;
      if (b) b.idle = 'comingDown';
      break;
    }
    case 'startProject': if (project) { project.status = project.stalled ? 'stalled' : 'building'; } break;
    case 'pauseProject': if (project) project.status = 'paused'; break;
    case 'cancelProject':
      works.projects = works.projects.filter((p) => p.id !== c.project);
      for (const g of state.groups) if (g.week.some((l) => l.project === c.project)) {
        g.week = g.week.filter((l) => l.project !== c.project);
        g.weekPerCrew = weekPerCrew(g.week, scenario.groups[g.id]!.crews);
      }
      break;
    case 'rankProject': if (project) project.rank = c.rank; break;
    case 'assignCrews': if (project) putCrew(state, scenario, project.id, project.site, c); break;
    case 'setBuildingUse': { const b = works.buildings.find((x) => x.id === c.building); if (b) { b.use = c.use; b.idle = c.use === null ? 'shut' : null; } break; }
    case 'setRoute': { const s = state.services[c.service]; if (s) s.route = [...c.route]; break; }
    case 'askForGoods':
      if (project) project.asks = [...project.asks.filter((a) => a.seat !== c.from || a.good !== c.good), ...(c.amount > 0 ? [{ seat: c.from, good: c.good, amount: c.amount, round: c.round }] : [])];
      break;
  }
}

/** The command on a desk that made a project which is not yet in the world, or null when the project stands there. */
export function placedBy(state: WorldState, desk: PlanDraft, project: ProjectId): PlanningCommand | null {
  const first = state.works?.nextIds.project ?? 0;
  if (project < first) return null;
  return desk.commands.filter((c) => c.type === 'placeBuilding' || c.type === 'placeLineWork' || c.type === 'demolish')[project - first] ?? null;
}

export function withDesk(state: WorldState, scenario: Scenario, desk: PlanDraft): WorldState {
  if (desk.commands.length === 0) return state;
  const copy = JSON.parse(JSON.stringify(state)) as WorldState;
  for (const c of desk.commands) applyPlanning(copy, scenario, c);
  return copy;
}

/** Lays a command on the desk. One that only restores what stands takes the change off again. */
export function putOnDesk(state: WorldState, scenario: Scenario, desk: PlanDraft, c: PlanningCommand): PlanDraft {
  const others = desk.commands.filter((d) => subject(d, scenario) !== subject(c, scenario));
  const makes = c.type === 'placeBuilding' || c.type === 'placeLineWork' || c.type === 'demolish';
  if (!makes && c.type !== 'train' && c.type !== 'offerOrder' && c.type !== 'signOrder') {
    const before = withDesk(state, scenario, { ...desk, commands: others });
    const after = withDesk(state, scenario, { ...desk, commands: [...others, c] });
    if (sameEffect(before, after, c)) return { ...desk, commands: others };
  }
  return { ...desk, commands: [...others, c] };
}

/** Whether a command would leave the plan as it is. Signatures aside: setting an order to its standing terms changes nothing. */
function sameEffect(a: WorldState, b: WorldState, c: PlanningCommand): boolean {
  const pick = (s: WorldState): unknown => {
    switch (c.type) {
      case 'setOrder': case 'setKit': return s.orders.find((o) => o.id === c.order)?.terms;
      case 'setReserve': return [...(s.sites[c.site]?.reserves ?? [])].filter((r) => r.amount !== 0);
      case 'assignCrews': return [...s.groups.map((g) => [...g.week].filter((l) => l.project === c.project).map((l) => [l.sex, l.shifts].join()).sort())];
      default: return isBuildAct(c) ? [s.works, s.services, s.groups] : [s.planned, s.sites, s.services, s.goods, s.groups];
    }
  };
  return JSON.stringify(pick(a)) === JSON.stringify(pick(b));
}
