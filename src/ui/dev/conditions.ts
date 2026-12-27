// Edited copies of the opening state, one for each thing a screen has to show.
import { FIXED_ZERO, fx } from '../../shared/fixed';
import { id, type AmendmentId, type AppealId, type DraftId, type KitId, type OrderId, type PledgeId, type ProposalId, type ReceiptId, type SeatId, type ThesisId } from '../../shared/ids';
import { openingState, weekPerCrew } from '../../shared/opening';
import type { Scenario } from '../../shared/scenario';
import { corridor, GOOD, GROUP, ORDER, PROCESS, REGION, SEAT, SERVICE, SITE, TECHNIQUE } from '../../shared/scenarios/corridor';
import type { CongressStage, DraftTerms, WorldState } from '../../shared/state';
import type { DeliveryTerms, KitTerms } from '../../shared/terms';
import type { Sim } from '../../shared/sim';
import { fakeApply, refresh } from './fake';

export interface Condition { key: string; name: string; make(seat: SeatId): { scenario: Scenario; state: WorldState; /** The real simulation, where the condition was played in it. */ sim?: Sim } }

export const eight: DeliveryTerms = { kind: 'delivery', good: GOOD.grain, from: REGION.plain, to: REGION.harbour, service: SERVICE.grainTrain, byRound: [fx(3), fx(3), fx(2), fx(0)] };
const kitTerms = (site: KitTerms['site'], technique: KitTerms['technique'], service: KitTerms['service'], custody: KitTerms['custody'] = 'commonPlan'): KitTerms => ({ kind: 'kit', kitType: corridor.kitTypes[0]!.id, site, technique, way: 'fitter', custody, service });

function opened(seat: SeatId, change: (s: WorldState) => void = () => {}): { scenario: Scenario; state: WorldState } {
  const state = openingState(corridor, 1, [seat]);
  change(state);
  refresh(state, corridor);
  return { scenario: corridor, state };
}
function agreed(s: WorldState, order: OrderId, terms: DeliveryTerms | KitTerms): void {
  const o = s.orders.find((x) => x.id === order)!;
  o.terms = terms; o.basis = 'voluntary'; o.status = 'running';
  o.recipient ??= terms.kind === 'kit' && terms.site !== null ? s.regions[corridor.sites[terms.site]!.region]!.seat : null;
  o.signedBy = [o.giver, ...(o.recipient === null ? [] : [o.recipient])].sort((a, b) => a - b);
}
function receipt(s: WorldState, round: number, sent: number, received: number, late = 0): void {
  s.receipts.push({ id: id<ReceiptId>(s.nextIds.receipt++), order: ORDER.grain, pledge: null, good: GOOD.grain, from: REGION.plain, to: REGION.harbour, service: SERVICE.grainTrain, round, ordered: fx(sent), sent: fx(sent), received: fx(received), receivedLate: fx(late), teamSent: late > 0, finding: late > 0 ? 'waitingWagon' : null });
}
const grain = (s: WorldState, site: number, amount: number): void => { s.reported.stock[site] = amount === 0 ? [] : [{ good: GOOD.grain, amount: fx(amount) }]; s.actual.stock[site] = [...s.reported.stock[site]!]; };
/** Four loads stand in the ground from the sowing to the harvest, and the seed store is empty. */
const crop = (s: WorldState): void => { s.reported.stock[SITE.fields] = [{ good: GOOD.crop, amount: fx(4) }]; s.sites[SITE.barn]!.reserves[0]!.amount = FIXED_ZERO; };
const dispatch = (s: WorldState, round: number, stage: number): void => { s.clock = { ...s.clock, round, stage, phase: 'dispatch', progress: 210 }; };

function kitchenRuns(s: WorldState): void {
  agreed(s, ORDER.grain, eight); agreed(s, ORDER.kitYear1, kitTerms(SITE.kitchen, TECHNIQUE.commonKitchen, SERVICE.worksFreight));
  s.sites[SITE.kitchen]!.technique = TECHNIQUE.commonKitchen;
  s.kits.push({ id: id<KitId>(s.nextIds.kit++), kitType: corridor.kitTypes[0]!.id, status: 'inUse', site: SITE.kitchen, technique: TECHNIQUE.commonKitchen, readyRound: 4, way: 'fitter', custody: 'commonPlan', lamps: { noClaimRenewed: null, localNeedFirst: null, localCrew: null, localParts: SEAT.works, openDrawings: SEAT.works } });
  for (const g of [GROUP.dockers, GROUP.fishCrews]) {
    const group = s.groups[g]!;
    group.week = group.week.filter((l) => l.process !== PROCESS.cookAtHome);
    if (g === GROUP.dockers) group.week.splice(1, 0, { sex: 'women', kind: 'assigned', site: SITE.kitchen, process: null, shifts: fx(2) });
    group.weekPerCrew = weekPerCrew(group.week, corridor.groups[g]!.crews);
  }
  s.sites[SITE.store]!.reserves[0]!.amount = FIXED_ZERO;
  receipt(s, 0, 3, 3); receipt(s, 1, 3, 2, 1); receipt(s, 2, 2, 2);
}

/** Long names, other scripts and ten seats: what a real map will bring. */
function crowded(seat: SeatId): { scenario: Scenario; state: WorldState } {
  const names = ['Gurdaspur and the upper Bari Doab canal districts', 'ਮਾਝਾ ਅਤੇ ਦੁਆਬਾ ਦੇ ਪਿੰਡਾਂ ਦੀ ਕੌਂਸਲ', 'मुंबई बंदरगाह और गोदी मज़दूर परिषद', 'Объединённый совет железнодорожных узлов'];
  const scenario = JSON.parse(JSON.stringify(corridor)) as Scenario;
  scenario.regions.forEach((r, n) => { r.name = names[n % 4]!; });
  for (let n = 0; n < 10; n++) {
    const from = scenario.seats[n % 4]!;
    if (n >= 4) scenario.seats.push({ ...from, id: id<SeatId>(n), key: `s${n}`, regions: [] });
    scenario.seats[n]!.name = names[n % 4]!;
  }
  scenario.groups.forEach((g, n) => { g.name = n % 2 === 0 ? 'Agricultural and canal maintenance brigades of the northern tahsils' : 'गोदी और मछली मज़दूरों की टोलियाँ'; });
  scenario.sites.forEach((s, n) => { if (n % 3 === 0) s.name = `Cooperative grain market and godown of ${s.name}`; });
  const state = openingState(scenario, 1, [seat]);
  refresh(state, scenario);
  return { scenario, state };
}

export const PLANNER: Condition[] = [
  { key: 'opening', name: 'The opening: ten loads, by compulsion', make: (seat) => opened(seat) },
  { key: 'eight', name: 'Eight loads and no kit', make: (seat) => opened(seat, (s) => agreed(s, ORDER.grain, eight)) },
  {
    key: 'waiting', name: 'A wagon waits: three sent, two received', make: (seat) => opened(seat, (s) => {
      agreed(s, ORDER.grain, eight); agreed(s, ORDER.kitYear1, kitTerms(SITE.kitchen, TECHNIQUE.commonKitchen, SERVICE.worksFreight));
      dispatch(s, 2, 3); receipt(s, 0, 3, 3); receipt(s, 1, 3, 2);
      s.services[SERVICE.grainTrain]!.window = 1;
      grain(s, SITE.barn, 5); grain(s, SITE.quay, 2.5); crop(s);
      s.proposals.push({ id: id<ProposalId>(s.nextIds.proposal++), key: 'westGate', site: SITE.quay, round: 2, status: 'open', replicatedAt: [], critic: null });
    }),
  },
  { key: 'kitchen', name: 'Year two: the common kitchen runs', make: (seat) => opened(seat, (s) => { kitchenRuns(s); dispatch(s, 5, 7); grain(s, SITE.barn, 13.5); grain(s, SITE.quay, 3.25); grain(s, SITE.store, 0); }) },
  { key: 'crowded', name: 'Ten seats, long names, four scripts', make: crowded },
];

const shed: DraftTerms = {
  title: 'The second kit repairs the drying shed',
  changes: [{ order: ORDER.kitYear2, terms: kitTerms(SITE.barn, TECHNIQUE.repairedShed, SERVICE.plainMixed, 'localCouncil'), giver: SEAT.works, recipient: SEAT.plain, firstRound: 7, lastRound: 7 }],
  burdens: [{ seat: SEAT.works, group: GROUP.fitters, shifts: fx(2), goods: [] }], pledges: [],
};
const jig: DraftTerms = {
  title: 'The second kit stays at the Works as a jig',
  changes: [{ order: ORDER.kitYear2, terms: kitTerms(SITE.kitShop, TECHNIQUE.jig, null), giver: SEAT.works, recipient: SEAT.works, firstRound: 7, lastRound: 7 }],
  burdens: [{ seat: SEAT.works, group: GROUP.fitters, shifts: fx(2), goods: [] }], pledges: [],
};

function sitting(stage: CongressStage, more: (s: WorldState) => void = () => {}): (seat: SeatId) => { scenario: Scenario; state: WorldState } {
  return (seat) => opened(seat, (s) => {
    kitchenRuns(s); receipt(s, 4, 3, 3); receipt(s, 5, 3, 3); receipt(s, 6, 2, 2);
    grain(s, SITE.barn, 1.5); crop(s); grain(s, SITE.quay, 4.25); grain(s, SITE.store, 0);
    s.clock = { ...s.clock, round: 7, stage: 9, phase: 'congress' };
    const pledge = (giver: SeatId, recipient: SeatId, status: 'kept' | 'missed', thing: WorldState['pledges'][number]['terms']['thing'], received: number): void => {
      const pid = id<PledgeId>(s.nextIds.pledge++);
      s.pledges.push({ id: pid, terms: { giver, recipient, thing, dueRound: 6, fallback: { kind: 'firstAppeal' } }, signedBy: [giver, recipient], draft: null, status, received: fx(received) });
    };
    pledge(SEAT.plain, SEAT.harbour, 'kept', { kind: 'goods', good: GOOD.grain, amount: fx(2), from: REGION.plain, to: REGION.harbour, service: SERVICE.grainTrain }, 2);
    pledge(SEAT.harbour, SEAT.junction, 'missed', { kind: 'training', skill: corridor.skills[0]!.id, crews: fx(1), region: REGION.harbour }, 0.5);
    const appeal = id<AppealId>(s.nextIds.appeal++);
    s.congress = {
      session: 1, stage, readback: s.pledges.map((p) => ({ pledge: p.id, kept: p.status === 'kept', received: p.received })), audit: [],
      dispute: { order: ORDER.kitYear2, region: null, dueRound: 7, affected: SEAT.works }, appeal,
      appeals: [{ id: appeal, seat: SEAT.junction, about: { pledge: s.pledges[1]!.id }, round: 6, first: true }], drafts: [], amendments: [], ballots: [], surviving: null,
    };
    more(s);
  });
}
const table = (s: WorldState): void => {
  fakeApply(s, corridor, { seat: SEAT.plain, round: 7, type: 'tableDraft', role: 'alternative', draft: shed });
  fakeApply(s, corridor, { seat: SEAT.works, round: 7, type: 'tableDraft', role: 'repair', draft: jig });
  fakeApply(s, corridor, { seat: SEAT.works, round: 7, type: 'signBurden', draft: s.congress!.drafts[1]!.id, version: 1 });
};
export const CONGRESS: Condition[] = [
  { key: 'readback', name: 'Readback', make: sitting('readback') },
  { key: 'dispute', name: 'The dispute', make: sitting('dispute') },
  { key: 'drafts', name: 'Drafts: none tabled yet', make: sitting('drafts') },
  { key: 'compared', name: 'Drafts: two compared', make: sitting('drafts', table) },
  {
    key: 'amendments', name: 'Amendments: one waits for its sponsor', make: sitting('amendments', (s) => {
      table(s);
      const d = s.congress!.drafts[0]!;
      const change = { ...shed.changes[0]!, terms: kitTerms(SITE.barn, TECHNIQUE.repairedShed, SERVICE.plainMixed) };
      s.congress!.amendments.push({
        id: id<AmendmentId>(s.nextIds.amendment++), seat: SEAT.junction, draft: d.id, version: 1, answer: 'open',
        terms: { change, burdens: [{ seat: SEAT.plain, group: null, shifts: FIXED_ZERO, goods: [{ good: GOOD.grain, amount: fx(2) }] }], pledges: [{ giver: SEAT.plain, recipient: SEAT.harbour, thing: { kind: 'goods', good: GOOD.grain, amount: fx(2), from: REGION.plain, to: REGION.harbour, service: SERVICE.grainTrain }, dueRound: 10, fallback: { kind: 'firstAppeal' } }] },
      });
    }),
  },
  { key: 'draftVote', name: 'First ballot', make: sitting('draftVote', table) },
  { key: 'finalVote', name: 'Final ballot', make: sitting('finalVote', (s) => { table(s); s.congress!.surviving = id<DraftId>(0); }) },
  {
    key: 'after', name: 'After the session, year three', make: (seat) => {
      const made = sitting('finalVote', (s) => {
        agreed(s, ORDER.kitYear2, kitTerms(SITE.barn, TECHNIQUE.repairedShed, SERVICE.plainMixed));
        s.orders.find((o) => o.id === ORDER.kitYear2)!.basis = 'adopted';
        s.congress = null; dispatch(s, 9, 18); grain(s, SITE.barn, 15.5); s.reported.stock[SITE.fields] = []; s.sites[SITE.barn]!.reserves[0]!.amount = fx(4);
        s.theses.push({ id: id<ThesisId>(s.nextIds.thesis++), seat: SEAT.harbour, order: ORDER.kitYear2, line: s.seats[SEAT.harbour]!.line, terms: { measure: { kind: 'longestWeek', region: REGION.harbour }, change: fx(-1), dueRound: 12, protects: { kind: 'needsMissed', region: REGION.harbour, good: GOOD.meals }, control: null, forecastsFailure: false }, frozenRound: 7, baseline: { place: fx(12), control: null, protected: fx(0) }, verdict: 'open', outcome: null, corrections: [] });
        const votes = s.seats.map((x) => ({ seat: x.id, choice: x.id === SEAT.works ? null : id<DraftId>(0) }));
        s.minutes.push({ round: 4, seat: SEAT.works, what: { kind: 'orderAdopted', order: ORDER.kitYear1 } }, { round: 6, seat: SEAT.harbour, what: { kind: 'pledgeMissed', pledge: s.pledges[1]!.id } },
          { round: 7, seat: SEAT.plain, what: { kind: 'draftAdopted', draft: id<DraftId>(0), title: shed.title, votes } }, { round: 7, seat: SEAT.harbour, what: { kind: 'thesisFrozen', thesis: s.theses[0]!.id } });
        s.seats[SEAT.plain]!.trust[1]!.kept = 1; s.seats[SEAT.harbour]!.trust[3]!.broken = 1;
      })(seat);
      return made;
    },
  },
  {
    key: 'won', name: 'The end: won', make: (seat) => {
      const made = opened(seat, (s) => { kitchenRuns(s); s.clock = { ...s.clock, round: 15, stage: 30, phase: 'ended' }; });
      made.state.end = { round: 15, outcome: 'won', defeat: null, honour: null };
      made.state.verdict.win = made.state.verdict.win.map(() => ({ holds: true, rounds: 8 }));
      return made;
    },
  },
  {
    key: 'lost', name: 'The end: the mandate failed', make: (seat) => {
      const made = opened(seat, (s) => { s.clock = { ...s.clock, round: 15, stage: 30, phase: 'ended' }; });
      made.state.end = { round: 15, outcome: 'lost', defeat: 0, honour: null };
      made.state.verdict.win = made.state.verdict.win.map((_, n) => ({ holds: n % 2 === 0, rounds: n }));
      return made;
    },
  },
];
