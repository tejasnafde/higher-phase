// The plan on the desk. It is a list of unsent commands; adopting it sends them.
// withDesk shows the world as those commands would leave the plan. It works out
// no consequences: shortages come from the planner.
import { isBuildAct, type PlanDraft, type PlanningAct, type PlanningCommand } from '../shared/commands';
import { weekPerCrew } from '../shared/opening';
import type { Scenario } from '../shared/scenario';
import type { OrderState, WorldState } from '../shared/state';

/** What a command settles. A later command about the same thing takes the place of the earlier one. */
function subject(c: PlanningAct): string {
  switch (c.type) {
    case 'setFinalUse': case 'setFloor': case 'freeGood': return `${c.type}:${c.region}:${c.good}`;
    case 'setLimit': return `${c.type}:${limitSubject(c.limit)}`;
    case 'setReserve': return `${c.type}:${c.site}:${c.good}:${c.purpose}`;
    case 'setRuns': return `${c.type}:${c.site}:${c.process}`;
    case 'setRota': return `${c.type}:${c.group}`;
    case 'train': return `${c.type}:${c.group}:${c.skill}`;
    case 'setOrder': case 'signOrder': case 'setKit': return `order:${c.order}`;
    case 'offerOrder': return `${c.type}:${c.title}:${c.recipient}`;
    case 'setService': return `${c.type}:${c.service}`;
    case 'setTechnique': case 'setGovernance': return `${c.type}:${c.site}`;
    case 'setSocialProduct': return c.type;
    case 'placeBuilding': return `place:${c.spot.ground}:${c.spot.x}:${c.spot.y}`;
    case 'placeLineWork': return c.place.kind === 'stretch' ? `stretch:${c.place.stretch}` : `place:${c.place.spot.ground}:${c.place.spot.x}:${c.place.spot.y}`;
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
    case 'setKit':
      if (!order || order.terms.kind !== 'kit') break;
      order.terms = { ...order.terms, site: c.site, technique: c.technique, way: c.way, custody: c.custody, service: c.service };
      order.status = 'running';
      order.signedBy = [c.seat];
      break;
    case 'setTechnique': { const s = state.sites[c.site]; if (s) s.technique = c.technique; break; }
    case 'setGovernance': { const s = state.sites[c.site]; if (s) s.governance = c.governance; break; }
    case 'setSocialProduct': state.planned.socialProduct = c.cut; break;
    case 'freeGood': {
      const g = state.goods[c.good];
      if (g) g.freeIn = c.free ? [...new Set([...g.freeIn, c.region])].sort((a, b) => a - b) : g.freeIn.filter((r) => r !== c.region);
      break;
    }
    case 'train': break; // Shown in the list of changes; the class itself is the sim's work.
    default: break; // Building acts are listed too; showing them on the desk's copy is job 4b of docs/BUILD_PLAN.md.
  }
}

export function withDesk(state: WorldState, scenario: Scenario, desk: PlanDraft): WorldState {
  if (desk.commands.length === 0) return state;
  const copy = JSON.parse(JSON.stringify(state)) as WorldState;
  for (const c of desk.commands) applyPlanning(copy, scenario, c);
  return copy;
}

/** Lays a command on the desk. One that only restores what stands takes the change off again. */
export function putOnDesk(state: WorldState, scenario: Scenario, desk: PlanDraft, c: PlanningCommand): PlanDraft {
  const others = desk.commands.filter((d) => subject(d) !== subject(c));
  if (!isBuildAct(c) && c.type !== 'train' && c.type !== 'offerOrder' && c.type !== 'signOrder') {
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
      default: return [s.planned, s.sites, s.services, s.goods, s.groups];
    }
  };
  return JSON.stringify(pick(a)) === JSON.stringify(pick(b));
}
