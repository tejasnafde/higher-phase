// The shape of every command, checked before one from a peer reaches the sim.
// Only the shape: whether an id exists or an act is allowed now is for the sim
// to say.
import type { Act, Command, CommandHeader, HostAct, ProjectCrew } from '../shared/commands';
import type { PathId, ProjectId } from '../shared/ids';
import type { BotAct } from '../shared/sim';
import type { AppealState, AmendmentTerms, BotReason, DraftTerms, KitReason, PlanLimit, Ruling, SowingNeed, SowingReason, TrainRefusal, TrainWish } from '../shared/state';
import type {
  Burden, ComparisonRow, Custody, Direction, Fallback, FittingWay, ForceInstrument, Governance, MandateTerms, Measure, OrderChange,
  OrderTerms, PlanningAccess, PlanningReach, PledgeTerms, PledgeThing, PowerFunction, Quantity, RotaLine, SettlementOffer, Sex,
  SocialProductCut, SupplyMode, ThesisTerms, VotingRule, WorkKind,
} from '../shared/terms';
import type { BuildingSpot, LinePlace, TrackSpot, Turn } from '../shared/works';
import { type Check, count, countOrNull, counts, either, flag, list, obj, optional, orNull, tagged, text, twoCounts, whole, wholes, word } from './check';

const quantity = obj<Quantity>({ good: count, amount: whole });
const quantities = list(quantity);
const custody = word<Custody>({ commonPlan: true, localCouncil: true });
const way = word<FittingWay>({ fitter: true, drawings: true });
const instrument = word<ForceInstrument>({ militia: true, standing: true, relief: true });
const ballot = word<'draftVote' | 'finalVote'>({ draftVote: true, finalVote: true });

const rotaLine = obj<RotaLine>({
  sex: word<Sex>({ women: true, men: true }),
  kind: word<WorkKind>({ assigned: true, household: true, care: true }),
  site: countOrNull, process: countOrNull, shifts: whole, project: optional<ProjectId>(count),
});
const governance = obj<Governance>({
  direction: word<Direction>({ director: true, directorUnderCommittee: true, jointTeam: true, council: true }),
  chosenBy: word<Governance['chosenBy']>({ appointed: true, elected: true, lot: true }),
  recallable: flag, floorShifts: whole,
  incentive: word<Governance['incentive']>({ none: true, premium: true, training: true, betterWork: true, collectiveBonus: true, appeal: true }),
  pieceRates: flag,
});
const mandate = obj<MandateTerms>({
  region: count, size: whole, endRound: count, successor: count,
  functions: list(word<PowerFunction>({
    requisition: true, compulsoryDelivery: true, labourConscription: true, ruleByDecree: true,
    arrest: true, search: true, detention: true, collection: true,
  })),
});
const cut = obj<SocialProductCut>({
  replacement: whole, expansion: whole, reserves: whole, consumption: whole, administration: whole,
  commonServices: whole, support: whole, shares: whole, toMeansOfProduction: whole,
});
const offer = tagged<SettlementOffer, 'kind'>('kind', {
  amnesty: {}, land: {}, restitution: { goods: quantities }, posts: { crews: whole }, nationalConcession: {},
});
const orderTerms = tagged<OrderTerms, 'kind'>('kind', {
  delivery: { good: count, from: count, to: count, service: count, byRound: wholes },
  travel: { who: text, from: count, to: count, service: count, byRound: wholes },
  kit: { kitType: count, site: countOrNull, technique: countOrNull, way, custody, service: countOrNull, project: optional<ProjectId>(count) },
  crewLoan: { group: count, skill: countOrNull, to: count, crews: whole },
  exchange: { between: twoCounts, gives: quantities, receives: quantities, route: counts },
  freeGood: { good: count, regions: counts },
  workingDay: { maxShifts: whole },
  socialProduct: { cut },
  tradeRule: { good: count, allowed: flag },
  custodyRule: { custody },
  cancelClaim: { claim: count },
  power: { power: count, action: word<'invoke' | 'extend' | 'retire'>({ invoke: true, extend: true, retire: true }), mandate },
  force: { instrument, action: word<'raise' | 'extend' | 'retire'>({ raise: true, extend: true, retire: true }), mandate },
  settlement: { region: count, offer },
  collectionBan: { region: count },
  relief: { region: count, goods: quantities, mandate },
  ecologyLimit: { stock: count, region: count, perYear: whole },
  planning: {
    reach: word<PlanningReach>({ handBalances: true, office: true, linkedCentres: true }),
    access: obj<PlanningAccess>({ read: flag, addVariable: flag, tableRival: flag }),
    handover: list(obj<{ office: Extract<OrderTerms, { kind: 'planning' }>['handover'][number]['office']; dueRound: number }>({ office: count, dueRound: count })),
  },
  office: { action: word<'open' | 'close'>({ open: true, close: true }), office: countOrNull, region: count, purpose: text },
  votingRule: { rule: word<VotingRule>({ onePerDelegation: true, byPopulation: true }) },
  review: { region: count },
  returnTerms: { region: count, restoresVote: flag },
});
const pledgeTerms = obj<PledgeTerms>({
  giver: count, recipient: count, dueRound: count,
  thing: tagged<PledgeThing, 'kind'>('kind', {
    goods: { good: count, amount: whole, from: count, to: count, service: count },
    shifts: { skill: countOrNull, shifts: whole, to: count },
    seats: { seats: whole, service: count },
    training: { skill: count, crews: whole, region: count },
    kit: { kitType: count, site: count },
    settlement: { region: count, offer },
  }),
  fallback: tagged<Fallback, 'kind'>('kind', {
    openReserve: { site: count, good: count, amount: whole }, shifts: { shifts: whole, to: count }, nextKit: { site: count }, firstAppeal: {},
  }),
});
const measure = tagged<Measure, 'kind'>('kind', {
  needsMissed: { region: count, good: count }, longestWeek: { region: count }, stock: { region: count, good: count },
  output: { site: count, good: count }, shiftsNeeded: { site: count }, ecology: { stock: count },
});
const thesisTerms = obj<ThesisTerms>({
  measure, change: whole, dueRound: count, protects: orNull(measure), control: countOrNull, forecastsFailure: flag,
});
const orderChange = obj<OrderChange>({
  order: countOrNull, terms: orNull(orderTerms), giver: count, recipient: countOrNull, firstRound: count, lastRound: countOrNull,
});
const burdens = list(obj<Burden>({ seat: count, group: countOrNull, shifts: whole, goods: quantities }));
const draftTerms = obj<DraftTerms>({ title: text, changes: list(orderChange), burdens, pledges: list(pledgeTerms) });
const amendmentTerms = obj<AmendmentTerms>({ change: orNull(orderChange), burdens, pledges: list(pledgeTerms) });
const planLimit = tagged<PlanLimit, 'kind'>('kind', {
  week: { group: count, shifts: whole }, ecology: { region: count, stock: count, perYear: whole }, good: { region: count, good: count, perRound: whole },
});
type About = AppealState['about'];
const about: Check<About> = either(
  either(obj<Extract<About, { order: unknown }>>({ order: count }), obj<Extract<About, { pledge: unknown }>>({ pledge: count })),
  obj<Extract<About, { accused: unknown }>>({ accused: count }),
);

const turn: Check<Turn> = (v): v is Turn => v === 0 || v === 1 || v === 2 || v === 3;
const buildingSpot = obj<BuildingSpot>({ ground: count, x: count, y: count, turn });
const linePlace = tagged<LinePlace, 'kind'>('kind', {
  ground: { spot: obj<TrackSpot>({ ground: count, x: count, y: count, turn, length: count }) }, stretch: { stretch: count },
});

const projectCrews = list(obj<ProjectCrew>({ group: count, sex: word<Sex>({ women: true, men: true }), shifts: whole }));

const act = tagged<Act, 'type'>('type', {
  setFinalUse: { region: count, good: count, perRound: whole },
  setFloor: { region: count, good: count, perRound: whole },
  setLimit: { limit: planLimit, remove: flag },
  setReserve: { site: count, good: count, amount: whole, purpose: word<'seed' | 'emergency' | 'working'>({ seed: true, emergency: true, working: true }) },
  setRuns: { site: count, process: count, byRound: wholes },
  setSpare: { to: word<'cities' | 'store'>({ cities: true, store: true }), amount: whole },
  setRota: { group: count, week: list(rotaLine) },
  train: { group: count, skill: count, crews: whole, site: count },
  setOrder: { order: count, terms: orderTerms },
  offerOrder: { title: text, recipient: countOrNull, terms: orderTerms, firstRound: count, lastRound: countOrNull },
  signOrder: { order: count },
  setService: { service: count, runs: flag, window: count, priority: flag },
  askForTrain: { service: count, wish: orNull(obj<TrainWish>({ runs: flag, window: count, priority: flag, route: orNull<PathId[]>(counts) })) },
  answerTrain: { service: count, from: count, agree: flag, why: optional(word<TrainRefusal>({ hunger: true, late: true, other: true, gone: true, holds: true })) },
  setKit: { order: count, site: count, technique: count, way, custody, service: countOrNull, project: optional<ProjectId>(count) },
  setTechnique: { site: count, technique: count },
  setGovernance: { site: count, governance },
  setSocialProduct: { cut },
  freeGood: { region: count, good: count, free: flag },
  placeBuilding: { building: count, spot: buildingSpot, start: flag, crews: projectCrews },
  placeLineWork: { work: count, place: linePlace, start: flag, crews: projectCrews },
  startProject: { project: count },
  pauseProject: { project: count },
  cancelProject: { project: count },
  demolish: { what: tagged<Extract<Act, { type: 'demolish' }>['what'], 'kind'>('kind', { building: { building: count }, track: { track: count } }) },
  rankProject: { project: count, rank: count },
  assignCrews: { project: count, group: count, sex: word<Sex>({ women: true, men: true }), shifts: whole },
  setBuildingUse: { building: count, use: countOrNull },
  setRoute: { service: count, route: counts },
  askForGoods: { project: count, from: count, good: count, amount: whole },
  appeal: { about },
  tableDraft: { role: word<'repair' | 'alternative'>({ repair: true, alternative: true }), draft: draftTerms },
  endorseDraft: { draft: count },
  amend: { draft: count, version: count, amendment: amendmentTerms },
  answerAmendment: { amendment: count, accept: flag },
  signBurden: { draft: count, version: count },
  vote: { ballot, choice: countOrNull },
  pledge: { terms: pledgeTerms },
  releasePledge: { pledge: count },
  registerThesis: { order: count, terms: thesisTerms },
  correctThesis: { thesis: count, text, saves: countOrNull },
  changeLine: { line: count, reason: text },
  answerProposal: { proposal: count, accept: flag },
  sendWorkTeam: { receipt: count, group: count },
  invokePower: { power: count, mandate },
  retirePower: { power: count },
  raiseForce: {
    name: text, instrument, mandate, from: list(obj<Extract<Act, { type: 'raiseForce' }>['from'][number]>({ group: count, crews: whole })),
    commanders: word<'fromTheRanks' | 'oldOfficers'>({ fromTheRanks: true, oldOfficers: true }),
  },
  extendMandate: { force: count, endRound: count },
  retireForce: { force: count, posts: list(obj<Extract<Act, { type: 'retireForce' }>['posts'][number]>({ group: count, crews: whole })) },
  moveColumn: {
    force: count, column: countOrNull, crews: whole, to: count, route: counts,
    task: word<Extract<Act, { type: 'moveColumn' }>['task']>({ guard: true, hold: true, break: true, harvest: true, repair: true, relief: true }),
  },
  setSupply: { column: count, supply: word<SupplyMode>({ train: true, fairExchange: true, work: true, taking: true }) },
  rule: { accused: count, ruling: word<Ruling>({ neighbour: true, offender: true, enemy: true, notYetKnown: true }) },
  repairRuling: { accused: count, release: flag, restitute: flag, exonerate: flag },
  offerSettlement: { region: count, offer },
  settleOffice: { office: count, open: flag, recallable: flag },
  sendRelief: { crisis: count, good: count, amount: whole, service: count },
  limitStock: { stock: count, region: count, perYear: whole },
  withdraw: { region: count, reason: text },
  returnToPlan: { region: count, terms: count },
  offerReconvene: {},
  ready: { stage: count },
  notReady: { stage: count },
  setSpeed: { speed: count },
  closeStage: { stage: count },
  setControl: { target: count, control: word<'player' | 'bot' | 'botHolding'>({ player: true, bot: true, botHolding: true }) },
});
const header = obj<CommandHeader>({ seat: count, round: count });

/** Whether this is a command of a known type with every field in place. */
export const isCommand: Check<Command> = (v): v is Command => header(v) && act(v);

/** Whether only the host may send it. */
export const isHostAct = (c: Command): c is CommandHeader & HostAct => c.type === 'closeStage' || c.type === 'setControl';

const botReason = obj<BotReason>({
  decidedBy: word<BotReason['decidedBy']>({ unmetNeeds: true, brokenObligations: true, linePriority: true, draftOrder: true }),
  row: orNull(word<ComparisonRow>({ needsMissed: true, longestWeek: true, reserves: true, carbon: true })), difference: whole,
});
const reason = either(botReason, either(
  obj<KitReason>({ decidedBy: word<'kit'>({ kit: true }), railhead: count, sent: flag, because: botReason }),
  either(
    obj<SowingReason>({ decidedBy: word<'ecology'>({ ecology: true }), stock: count, process: count, instead: count, before: whole, after: whole, shifts: whole }),
    obj<SowingNeed>({ decidedBy: word<SowingNeed['decidedBy']>({ needs: true, others: true }), process: count, instead: count, before: whole, after: whole, shifts: whole }),
  ),
));

/** Whether this is something a bot can do. A bot never hands out seats or closes a stage. */
export const isBotAct: Check<BotAct> = (v): v is BotAct => botAct(v) && !isHostAct(v.command);
const botAct = obj<BotAct>({ command: isCommand, reason: optional(reason) });
