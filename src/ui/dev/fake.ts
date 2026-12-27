// A stand-in for the planner and the Congress, for the dev pages and the tests
// of the interface. It replays stocks roughly and returns answers of the
// contract's shape. It is NOT the simulation: src/sim is, and nothing outside
// src/ui/dev and tests/ui may import this file.
import { isBuildAct, type Command, type PlanningCommand } from '../../shared/commands';
import { inSeason, roundOfYear } from '../../shared/calendar';
import { FIXED_ONE, FIXED_ZERO, sum, type Fixed } from '../../shared/fixed';
import { id, type AmendmentId, type AppealId, type DraftId, type ReceiptId, type TechniqueId } from '../../shared/ids';
import type { ProcessDef, Scenario } from '../../shared/scenario';
import type { SimApi } from '../../shared/sim';
import type { BotReason, Comparison, CongressStage, DraftTerms, Remedy, ShortageCard, ShortageLink, WorldState } from '../../shared/state';
import { applyPlanning, withDesk } from '../desk';
import { forecastWorks, readWorks, workRound } from './building';

const f = (n: number): Fixed => Math.round(n) as Fixed;

interface Replay { cards: ShortageCard[]; missed: number; stockAtEnd: number[]; carbon: number }

/** Replays the plan round by round on reported stocks, region by region. */
function replay(state: WorldState, s: Scenario): Replay {
  const rounds = s.rules.previewRounds;
  const start = state.clock.round;
  const R = s.regions.length; const G = s.goods.length;
  const stock = s.regions.map(() => new Array<number>(G).fill(0));
  const seedOf = s.regions.map(() => new Array<number>(G).fill(0));
  const heldOf = s.regions.map(() => new Array<number>(G).fill(0));
  s.sites.forEach((x) => (state.reported.stock[x.id] ?? []).forEach((q) => { stock[x.region]![q.good]! += q.amount; }));
  s.sites.forEach((x) => state.sites[x.id]!.reserves.forEach((r) => { (r.purpose === 'seed' ? seedOf : heldOf)[x.region]![r.good]! += r.amount; }));
  const technique: (TechniqueId | null)[] = state.sites.map((x) => x.technique);
  const later: { round: number; region: number; good: number; amount: number }[] = [];
  const found = new Map<string, ShortageCard>();
  let missed = 0; let carbon = 0;
  const limit = s.length.years === null ? Infinity : s.length.years * s.length.roundsPerYear;

  for (let r = start; r < start + rounds && r < limit; r++) {
    const i = roundOfYear(s.length, r) - 1;
    for (const l of later) if (l.round === r) stock[l.region]![l.good]! += l.amount;
    if (i === 0 && r > start) s.sites.forEach((x) => x.reserves.forEach((q) => { if (q.purpose === 'seed') seedOf[x.region]![q.good] = q.amount; }));
    const free = (region: number, good: number): number => Math.max(0, stock[region]![good]! - seedOf[region]![good]! - heldOf[region]![good]!);
    const at = (site: number): { p: ProcessDef; runs: number }[] => {
      const t = technique[site];
      return [...s.sites[site]!.capacity, ...(t === null || t === undefined ? [] : s.techniques[t]!.processes)].map((x) => ({ p: s.processes[x.process]!, runs: x.runs }));
    };
    for (const site of s.sites) for (const { p } of at(site.id)) if (p.kind === 'loss' && inSeason(s.length, p.season, r)) for (const q of p.inputs) stock[site.region]![q.good]! -= Math.min(q.amount, free(site.region, q.good));
    // Meals and other needs of the round.
    for (const use of state.planned.finalUses) {
      let left = use.perRound as number;
      let wants: number | null = null;
      const makers = s.sites.filter((x) => x.region === use.region).flatMap((x) => at(x.id)).filter(({ p }) => p.outputs.some((o) => o.good === use.good)).sort((a, b) => Number(a.p.kind === 'household') - Number(b.p.kind === 'household'));
      for (const { p, runs } of makers) {
        let n = Math.min(runs, left);
        for (const q of p.inputs) { const can = (free(use.region, q.good) * FIXED_ONE) / q.amount; if (can < n) { n = can; wants = q.good; } }
        for (const q of p.inputs) stock[use.region]![q.good]! -= (n * q.amount) / FIXED_ONE;
        left -= n;
      }
      const need = s.groups.filter((g) => g.region === use.region).reduce((a, g) => a + (g.needs.find((x) => x.good === use.good)?.perRound ?? 0), 0);
      const short = Math.round(Math.max(0, left) + Math.max(0, need - use.perRound));
      if (short <= 5) continue;
      missed += short;
      const key = `${use.region}:${use.good}`;
      const had = found.get(key);
      if (had) { had.shortInAll = f(had.shortInAll + short); continue; }
      found.set(key, card(state, s, r, use.region, use.good, short, wants));
    }
    // Trains, then work that takes stored goods, in the order of their ids.
    for (const o of state.orders) {
      if (r < o.firstRound || (o.lastRound !== null && r > o.lastRound) || o.status === 'ended') continue;
      const t = o.terms;
      const service = t.kind === 'delivery' || t.kind === 'kit' ? t.service : null;
      const stretches = service === null ? 0 : s.services[service]!.route.length;
      if (t.kind === 'delivery' && state.services[t.service]!.runs) {
        const want = t.byRound[i] ?? 0;
        // A levy does not stop at the seed. That is what is wrong with it.
        const can = o.basis === 'compulsory' ? stock[t.from]![t.good]! - heldOf[t.from]![t.good]! : free(t.from, t.good);
        const go = Math.max(0, Math.min(want, can));
        stock[t.from]![t.good]! -= go;
        later.push({ round: r + 1, region: t.to, good: t.good, amount: go });
        carbon += go * stretches;
      }
      if (t.kind === 'kit' && t.site !== null && t.technique !== null && r === o.firstRound) { technique[t.site] = t.technique; carbon += FIXED_ONE * stretches; }
    }
    for (const run of state.planned.runs) {
      const p = s.processes[run.process]!; const region = s.sites[run.site]!.region;
      let n = run.byRound[i] ?? 0;
      if (n === 0 || !p.inputs.some((q) => s.goods[q.good]!.lasts === 'stored') || state.planned.finalUses.some((u) => u.region === region && p.outputs.some((o) => o.good === u.good))) continue;
      for (const q of p.inputs) n = Math.min(n, (Math.max(0, stock[region]![q.good]! - heldOf[region]![q.good]!) * FIXED_ONE) / q.amount);
      for (const q of p.inputs) {
        stock[region]![q.good]! -= (n * q.amount) / FIXED_ONE;
        // Sowing takes the seed reserve, so there is none to hold back until the harvest is in.
        seedOf[region]![q.good] = Math.max(0, seedOf[region]![q.good]! - (n * q.amount) / FIXED_ONE);
      }
      for (const o of p.outputs) if (s.goods[o.good]!.lasts === 'stored') later.push({ round: r + p.takes, region, good: o.good, amount: (n * o.amount) / FIXED_ONE });
    }
  }
  const stockAtEnd = Array.from({ length: G }, (_, g) => Array.from({ length: R }, (_, region) => stock[region]![g]!).reduce((a, b) => a + b, 0));
  return { cards: [...found.values()].sort((a, b) => a.round - b.round || a.region - b.region || a.good - b.good), missed, stockAtEnd, carbon };
}

function card(state: WorldState, s: Scenario, round: number, region: number, good: number, short: number, wants: number | null): ShortageCard {
  const groups = s.groups.filter((g) => g.region === region && g.needs.some((n) => n.good === good));
  const total = groups.reduce((a, g) => a + g.needs.find((n) => n.good === good)!.perRound, 0);
  const goesWithout = groups.map((g) => ({ group: g.id, short: f((short * g.needs.find((n) => n.good === good)!.perRound) / total) }));
  const maker = s.sites.filter((x) => x.region === region).flatMap((x) => x.capacity.map((c) => ({ site: x, p: s.processes[c.process]! }))).find(({ p }) => p.outputs.some((o) => o.good === good));
  const per = maker?.p.inputs.find((q) => q.good === wants)?.amount ?? FIXED_ONE;
  const need = f((short * per) / FIXED_ONE);
  const chain: ShortageLink[] = [{ kind: 'need', group: goesWithout[0]!.group, good: s.goods[good]!.id, short: goesWithout[0]!.short }];
  if (maker) chain.push({ kind: 'process', site: maker.site.id, process: maker.p.id, short: f(short) });
  const remedies: Remedy[] = [{ kind: 'cutUse', region: s.regions[region]!.id, good: s.goods[good]!.id, by: f(short) }];
  if (wants !== null) {
    const g = s.goods[wants]!.id;
    chain.push({ kind: 'good', region: s.regions[region]!.id, good: g, short: need });
    const order = state.orders.find((o) => o.terms.kind === 'delivery' && o.terms.to === region && o.terms.good === wants);
    const from = order?.terms.kind === 'delivery' ? order.terms.from : region;
    for (const x of s.sites) for (const r of state.sites[x.id]!.reserves) {
      if (r.good !== wants || r.amount === 0 || (x.region !== region && x.region !== from)) continue;
      if (r.purpose === 'seed' || x.region === region) remedies.push({ kind: 'drawReserve', site: x.id, good: g, amount: f(Math.min(need, r.amount)), costsLater: r.purpose === 'seed' ? [{ good: g, amount: f(Math.min(need, r.amount) * 5) }] : [] });
      if (r.purpose === 'seed') chain.push({ kind: 'reserve', site: x.id, good: g, held: r.amount });
    }
    if (order) remedies.push({ kind: 'askSeat', seat: order.giver, good: g, amount: need });
  }
  for (const x of s.sites) for (const t of x.techniques) {
    const d = s.techniques[t]!;
    if (d.kits.count > 0 && d.makes.forRegions.includes(s.regions[region]!.id) && (wants === null || d.makes.goods.includes(s.goods[wants]!.id) || d.makes.goods.includes(s.goods[good]!.id))) {
      remedies.push({ kind: 'fitKit', site: x.id, technique: t, readyRound: (Math.floor(state.clock.round / s.length.roundsPerYear) + 1) * s.length.roundsPerYear });
    }
  }
  return { round, good: s.goods[good]!.id, region: s.regions[region]!.id, short: f(short), shortInAll: f(short), chain, oneMore: { worth: f((FIXED_ONE * FIXED_ONE) / per), good: s.goods[good]!.id }, goesWithout, remedies };
}

function withDraft(state: WorldState, s: Scenario, draft: DraftTerms | null): WorldState {
  const w = JSON.parse(JSON.stringify(state)) as WorldState;
  for (const c of draft?.changes ?? []) {
    const o = w.orders.find((x) => x.id === c.order);
    if (o && c.terms) { o.terms = c.terms; o.recipient = c.recipient; o.status = 'running'; } else if (o) o.status = 'ended';
  }
  // Hours a new technique returns, for the groups its card names.
  for (const o of w.orders) if (o.terms.kind === 'kit' && o.terms.technique !== null && o.status !== 'ended') {
    for (const c of s.techniques[o.terms.technique]!.weeks) { const g = w.groups[c.group]!; const crews = s.groups[c.group]!.crews[c.sex]; if (crews > 0) g.weekPerCrew[c.sex] = f(g.weekPerCrew[c.sex] + (c.change * FIXED_ONE) / crews); }
  }
  return w;
}

const compareDraft: SimApi['compareDraft'] = (state, s, draft): Comparison => {
  const w = withDraft(state, s, draft);
  const loses: Comparison['losesShift'] = [];
  for (const b of draft?.burdens ?? []) {
    if (b.group === null || b.shifts === 0) continue;
    const g = s.groups[b.group]!; const sex = g.crews.men >= g.crews.women ? 'men' : 'women';
    loses.push({ group: b.group, sex, shifts: b.shifts });
    w.groups[b.group]!.weekPerCrew[sex] = f(w.groups[b.group]!.weekPerCrew[sex] + (b.shifts * FIXED_ONE) / g.crews[sex]);
  }
  const r = replay(w, s);
  return {
    needsMissed: f(r.missed), longestWeek: w.groups.flatMap((g) => [g.weekPerCrew.women, g.weekPerCrew.men]).reduce((a, b) => (a > b ? a : b), FIXED_ZERO),
    reserves: s.goods.filter((g) => g.onSheet && g.lasts === 'stored' && r.stockAtEnd[g.id]! > 0).map((g) => ({ good: g.id, amount: f(r.stockAtEnd[g.id]!) })), carbon: f(r.carbon), losesShift: loses,
  };
};

const previewVote: SimApi['previewVote'] = (state, s, seat, ballot): { choice: DraftId | null; reason: BotReason } => {
  const c = state.congress;
  const now = { id: null as DraftId | null, c: compareDraft(state, s, null) };
  const drafts = (c?.drafts ?? []).filter((d) => ballot === 'draftVote' || c?.surviving === null || d.id === c?.surviving).map((d) => ({ id: d.id as DraftId | null, c: d.comparison }));
  const all = ballot === 'draftVote' ? drafts : [now, ...drafts];
  const line = s.lines[state.seats[seat]!.line]!;
  const value = (x: Comparison, row: string): number => (row === 'reserves' ? -sum(x.reserves.map((q) => q.amount)) : x[row as 'carbon']);
  let best = all[0] ?? now; let reason: BotReason = { decidedBy: 'draftOrder', row: null, difference: FIXED_ZERO };
  for (const x of all.slice(1)) {
    for (const row of ['needsMissed', ...line.tieBreak]) {
      const d = value(best.c, row) - value(x.c, row);
      if (d === 0) continue;
      reason = { decidedBy: row === 'needsMissed' ? 'unmetNeeds' : 'linePriority', row: row as BotReason['row'], difference: f(Math.abs(d)) };
      if (d > 0) best = x;
      break;
    }
  }
  return { choice: best.id, reason };
};

export const fakeSim: Omit<SimApi, 'createSim'> = {
  previewPlan: (state, s, draft) => replay(withDesk(state, s, draft), s).cards,
  compareDraft, previewVote, botCommands: () => [],
  previewWorks: (state, s, draft) => {
    const w = JSON.parse(JSON.stringify(withDesk(state, s, draft))) as WorldState;
    let next = state.works?.nextIds.project ?? 0;
    for (const c of draft.commands) if (c.type === 'placeBuilding' || c.type === 'placeLineWork' || c.type === 'demolish') begin(w, next++, c);
    return { projects: forecastWorks(w, s), withDraft: compareDraft(w, s, null), asNow: compareDraft(state, s, null) };
  },
  valueKits: (state, s) => {
    const now = replay(state, s).missed;
    const order = state.orders.find((o) => o.terms.kind === 'kit' && (o.lastRound ?? 0) >= state.clock.round);
    return s.sites.flatMap((x) => x.techniques.filter((t) => s.techniques[t]!.kits.count > 0).map((t) => {
      const w = JSON.parse(JSON.stringify(state)) as WorldState;
      const o = w.orders.find((q) => q.id === order?.id);
      if (o?.terms.kind === 'kit') { o.terms.site = x.id; o.terms.technique = t; }
      const d = s.techniques[t]!.hours;
      return { site: x.id, technique: t, shifts: f(d.saved - d.staff - d.train - d.repair), needsMet: f(Math.max(0, now - replay(w, s).missed)) };
    }));
  },
};

/** Work that was sent to start at once is under way as soon as it is placed. */
function begin(w: WorldState, id: number, c: PlanningCommand): void {
  const p = w.works?.projects.find((x) => x.id === id);
  if (p && !('start' in c && !c.start)) p.status = 'building';
}

const STAGES: CongressStage[] = ['readback', 'dispute', 'drafts', 'amendments', 'draftVote', 'finalVote'];

/** Applies a command to a dev page's own state, near enough to see the interface answer. */
export function fakeApply(state: WorldState, s: Scenario, c: Command): void {
  const g = state.congress;
  switch (c.type) {
    case 'ready': state.seats[c.seat]!.readyStage = c.stage; advance(state, s); return;
    case 'notReady': state.seats[c.seat]!.readyStage = -1; return;
    case 'setSpeed': state.clock.speed = c.speed; return;
    case 'appeal': g?.appeals.push({ id: id<AppealId>(state.nextIds.appeal++), seat: c.seat, about: c.about, round: state.clock.round, first: false }); return;
    case 'tableDraft': g?.drafts.push({ id: id<DraftId>(state.nextIds.draft++), sponsor: c.seat, role: c.role, version: 1, terms: c.draft, endorsedBy: [], signedBy: [], comparison: compareDraft(state, s, c.draft) }); return;
    case 'endorseDraft': g?.drafts.find((d) => d.id === c.draft)?.endorsedBy.push(c.seat); return;
    case 'signBurden': g?.drafts.find((d) => d.id === c.draft && d.version === c.version)?.signedBy.push(c.seat); return;
    case 'amend': g?.amendments.push({ id: id<AmendmentId>(state.nextIds.amendment++), seat: c.seat, draft: c.draft, version: c.version, terms: c.amendment, answer: 'open' }); return;
    case 'answerAmendment': {
      const a = g?.amendments.find((x) => x.id === c.amendment); const d = g?.drafts.find((x) => x.id === a?.draft);
      if (!a || !d) return;
      a.answer = c.accept ? 'accepted' : 'declined';
      if (c.accept) {
        d.version += 1; d.signedBy = [];
        d.terms = { ...d.terms, changes: d.terms.changes.map((x) => (a.terms.change && x.order === a.terms.change.order ? a.terms.change : x)), burdens: [...d.terms.burdens, ...a.terms.burdens], pledges: [...d.terms.pledges, ...a.terms.pledges] };
        d.comparison = compareDraft(state, s, d.terms);
      }
      return;
    }
    case 'vote': {
      if (!g) return;
      g.ballots = g.ballots.filter((b) => !(b.seat === c.seat && b.ballot === c.ballot));
      g.ballots.push({ seat: c.seat, ballot: c.ballot, choice: c.choice, reason: null });
      for (const b of state.seats) if (b.control !== 'player' && !g.ballots.some((x) => x.seat === b.id && x.ballot === c.ballot)) g.ballots.push({ seat: b.id, ballot: c.ballot, ...previewVote(state, s, b.id, c.ballot) });
      return;
    }
    case 'changeLine': state.seats[c.seat]!.line = c.line; state.minutes.push({ round: state.clock.round, seat: c.seat, what: { kind: 'lineChanged', from: state.seats[c.seat]!.line, to: c.line, reason: c.reason } }); return;
    case 'releasePledge': { const p = state.pledges.find((x) => x.id === c.pledge); if (p) p.status = 'released'; return; }
    case 'sendWorkTeam': { const r = state.receipts.find((x) => x.id === c.receipt); if (r) { r.teamSent = true; r.finding = 'waitingWagon'; } return; }
    case 'answerProposal': { const p = state.proposals.find((x) => x.id === c.proposal); if (p) p.status = c.accept ? 'accepted' : 'refused'; return; }
    case 'invokePower': { const p = state.powers[c.power]!; p.status = 'inForce'; p.mandate = c.mandate; p.invokedBy = c.seat; p.since = state.clock.round; return; }
    case 'retirePower': state.powers[c.power]!.status = 'retired'; return;
    default:
      if (isBuildAct(c)) {
        const id = state.works?.nextIds.project ?? 0;
        applyPlanning(state, s, c);
        begin(state, id, c);
        refresh(state, s);
      } else if (['setFinalUse', 'setFloor', 'setLimit', 'setReserve', 'setRuns', 'setRota', 'train', 'setOrder', 'offerOrder', 'signOrder', 'setService', 'setKit', 'setTechnique', 'freeGood'].includes(c.type)) {
        applyPlanning(state, s, c as Parameters<typeof applyPlanning>[2]);
        // The bots sign what is put to them, so that the page answers at once.
        if ('order' in c) { const o = state.orders.find((x) => x.id === c.order); for (const b of [o?.giver, o?.recipient]) if (o && b !== undefined && b !== null && state.seats[b]!.control === 'bot' && b !== o.giver && !o.signedBy.includes(b)) o.signedBy.push(b); }
        state.shortages = replay(state, s).cards;
      }
  }
}

function advance(state: WorldState, s: Scenario): void {
  if (state.seats.some((x) => x.control === 'player' && x.readyStage !== state.clock.stage)) return;
  state.clock.stage += 1;
  if (state.congress) {
    const at = STAGES.indexOf(state.congress.stage);
    if (at < STAGES.length - 1) { state.congress.stage = STAGES[at + 1]!; if (state.congress.stage === 'finalVote') state.congress.surviving = state.congress.drafts[0]?.id ?? null; }
    return;
  }
  if (state.clock.phase === 'revision') { state.clock.phase = 'dispatch'; return; }
  const r = state.clock.round; const i = roundOfYear(s.length, r) - 1;
  if (state.works) { workRound(state, s, r); stores(state, s, i); }
  for (const o of state.orders) if (o.terms.kind === 'delivery' && (o.terms.byRound[i] ?? 0) > 0) {
    const n = o.terms.byRound[i]!;
    state.receipts.push({ id: id<ReceiptId>(state.nextIds.receipt++), order: o.id, pledge: null, good: o.terms.good, from: o.terms.from, to: o.terms.to, service: o.terms.service, round: r, ordered: n, sent: n, received: n, receivedLate: FIXED_ZERO, teamSent: false, finding: null });
  }
  state.clock.round += 1;
  if ((r + 1) % s.length.roundsPerYear === 0) state.clock.phase = 'revision';
  refresh(state, s);
}

/** Moves the stores by one round: what is eaten, sent, reaped and made. Roughly, and reported stock alone. */
function stores(state: WorldState, s: Scenario, i: number): void {
  const add = (region: number, good: number, amount: number): void => {
    const here = s.sites.filter((x) => x.region === region);
    const rows = here.flatMap((x) => state.reported.stock[x.id]!.filter((q) => q.good === good));
    if (amount < 0) { let left = -amount; for (const q of rows) { const n = Math.min(left, q.amount); q.amount = f(q.amount - n); left -= n; } } else if (rows[0]) rows[0].amount = f(rows[0].amount + amount);
    else state.reported.stock[s.regions[region]!.key === 'plain' ? here[1]!.id : here[0]!.id]!.push({ good: s.goods[good]!.id, amount: f(amount) });
  };
  for (const u of state.planned.finalUses) {
    const p = s.processes.find((x) => x.kind === 'household' && x.outputs.some((o) => o.good === u.good));
    const home = p && s.sites.some((x) => x.region === u.region && x.capacity.some((c) => c.process === p.id));
    if (p && home) for (const q of p.inputs) add(u.region, q.good, -(q.amount * u.perRound) / 1000);
  }
  for (const o of state.orders) if (o.terms.kind === 'delivery') { const n = o.terms.byRound[i] ?? 0; add(o.terms.from, o.terms.good, -n); add(o.terms.to, o.terms.good, n); }
  for (const run of state.planned.runs) {
    const p = s.processes[run.process]!; const n = run.byRound[i] ?? 0;
    if (n === 0 || p.kind === 'household') continue;
    for (const q of p.inputs) if (s.goods[q.good]!.lasts === 'stored') add(s.sites[run.site]!.region, q.good, -(q.amount * n) / 1000);
    for (const q of p.outputs) if (s.goods[q.good]!.lasts === 'stored') add(s.sites[run.site]!.region, q.good, (q.amount * n) / 1000);
  }
}

export const refresh = (state: WorldState, s: Scenario): void => { state.shortages = replay(state, s).cards; readWorks(state, s); };
