// The world state: everything that changes during play and nothing that does
// not. Plain JSON data, whole numbers and Fixed only, so a snapshot is exact.
//
// Three states are kept apart and never copied into one another:
// - actual: what is there. Only src/sim reads it to run the world. The ui may
//   show it only where a person could go and look (the map, a work team).
// - reported: what workplaces say. Plans, previews and bots read this one.
// - planned: what was decided.
import type { Fixed } from './fixed';
import type {
  AccusedId, AmendmentId, AppealId, BandId, CauseId, ClaimId, ColumnId, CrisisId, DraftId, ForceId, GoodId,
  GroupId, KitId, KitTypeId, LineId, OfficeId, OrderId, PathId, PledgeId, PowerId, ProcessId, ProjectId, ProposalId,
  ReceiptId, RegionId, RunId, SeatId, ServiceId, SiteId, SkillId, StockId, StretchId, TechniqueId, ThesisId,
  BuildingTypeId, LineWorkId,
} from './ids';
import type { CauseKind, OrderBasis, ReserveDef } from './scenario';
import type {
  Burden, BySex, ComparisonRow, Custody, FittingWay, ForceInstrument, Governance, MandateTerms, OrderChange,
  OrderTerms, PlanningAccess, PlanningReach, PledgeTerms, PowerFunction, Quantity, RotaLine, SettlementOffer,
  SkilledCrews, SocialProductCut, SupplyMode, ThesisTerms, VotingRule,
} from './terms';
import type { StallReason, WorksState, WorkWhat } from './works';

/** Where the game stands. The clock runs only in dispatch; every other phase waits for ready commands. */
export type Phase = 'revision' | 'dispatch' | 'congress' | 'ended';

/** The stages of a Congress session, in order. */
export type CongressStage = 'readback' | 'dispute' | 'drafts' | 'amendments' | 'draftVote' | 'finalVote';

/**
 * A condition of one round. There is no hidden answer in the state: until `step` is set it has not been decided. The
 * likelihoods are those of the scenario at first and narrow one round before it comes.
 */
export interface ConditionState {
  /** Which, as an index into Scenario.conditions. */
  condition: number;
  /** The round it is about. */
  round: number;
  /** How likely each step is, in thousandths that add up to one. A step at zero is ruled out. likelihoodOf in forecast.ts puts it in words. */
  weights: Fixed[];
  /** Whether later signs have narrowed the likelihoods. */
  narrowed: boolean;
  /** What came, or null while nobody knows. */
  step: number | null;
}

/** The whole world at one moment. */
export interface WorldState {
  /** Which scenario this is, by key and version. */
  scenario: { key: string; version: number };
  /** The clock and the phase. */
  clock: ClockState;
  /** The state of the one seeded random generator. */
  rng: number;
  /** The next number for each kind of thing made during play. */
  nextIds: NextIds;
  /** Delegations, by seat id. */
  seats: SeatState[];
  /** What is really there. */
  actual: ActualState;
  /** What workplaces and regions report. */
  reported: ReportedState;
  /** What has been decided. */
  planned: PlannedState;
  /** Regions, by region id. */
  regions: RegionState[];
  /** Sites, by site id. */
  sites: SiteState[];
  /** Population groups, by group id. */
  groups: GroupState[];
  /** Paths, by path id. */
  paths: PathState[];
  /** The timetable, by service id. */
  services: ServiceState[];
  /** Ecological stocks, by stock id. */
  stocks: StockState[];
  /** Goods and how they are shared, by good id. */
  goods: GoodState[];
  /** Commitments, the ended ones included until the next Congress has read them back. */
  orders: OrderState[];
  /** Signed promises. */
  pledges: PledgeState[];
  /** Shipments of the current and the previous plan period: the double entry. */
  receipts: ReceiptState[];
  /** Shortage cards for the plan as it stands. */
  shortages: ShortageCard[];
  /** Forecasts, judged and open. */
  theses: ThesisState[];
  /** Machine kits that are not yet fitted, and those in use. */
  kits: KitState[];
  /** Inherited claims, by claim id. */
  claims: ClaimState[];
  /** The planners' own technique. */
  planning: PlanningState;
  /** Proposals on the table or refused. */
  proposals: ProposalState[];
  /** The Congress in session, or null between sessions. */
  congress: CongressState | null;
  /** Appeals brought between sessions, oldest first. They move into the next session when it opens. */
  waitingAppeals?: AppealState[];
  /** Rules a Congress has set for everyone. */
  commonRules: CommonRules;
  /** Emergency powers, in force or retired. */
  powers: PowerState[];
  /** Offices, open or closed. */
  offices: OfficeState[];
  /** Militias, standing forces and relief corps. */
  forces: ForceState[];
  /** Columns out on the map. */
  columns: ColumnState[];
  /** Armed bands. */
  bands: BandState[];
  /** Causes, open and settled. */
  causes: CauseState[];
  /** Groups captured or accused. */
  accused: AccusedState[];
  /** Crises, running and past. */
  crises: CrisisState[];
  /** Projects, buildings, sidings and trains. Present only when the scenario has a map. */
  works?: WorksState;
  /** Weather and the like, for this round and the next ones, by round and then by condition. Left out where the scenario has none. */
  conditions?: ConditionState[];
  /** Every harvest since the opening, oldest first. Left out where the scenario has no crop that weather bears on, and before the first. */
  harvests?: HarvestRecord[];
  /** What was sent on to other cities, by round. Only where the scenario has Scenario.spare. */
  sentOn?: { round: number; amount: Fixed }[];
  /** What people went without, all goods of a round together, by year from the first. Only where the scenario has a map. */
  missedByYear?: Fixed[];
  /** Progress towards winning and towards defeat. */
  verdict: VerdictState;
  /** The minutes: append only. */
  minutes: MinuteEntry[];
  /** Set when the game is over. */
  end: EndState | null;
}

/** The next number for each kind of thing made during play. */
export interface NextIds {
  /** Next order. */
  order: number;
  /** Next pledge. */
  pledge: number;
  /** Next forecast. */
  thesis: number;
  /** Next draft. */
  draft: number;
  /** Next amendment. */
  amendment: number;
  /** Next appeal. */
  appeal: number;
  /** Next shipment. */
  receipt: number;
  /** Next kit. */
  kit: number;
  /** Next run of work. */
  run: number;
  /** Next office. */
  office: number;
  /** Next power. */
  power: number;
  /** Next band. */
  band: number;
  /** Next cause. */
  cause: number;
  /** Next force. */
  force: number;
  /** Next column. */
  column: number;
  /** Next accused group. */
  accused: number;
  /** Next crisis. */
  crisis: number;
  /** Next proposal. */
  proposal: number;
}

/** The clock. It counts turns and rounds and never reads a wall clock. */
export interface ClockState {
  /** Lockstep turns stepped since the game began. */
  turn: number;
  /** The running number of the dispatch round, from 0. In revision and Congress, the round about to be dispatched. */
  round: number;
  /** Progress through the round, from 0 to TURNS_PER_ROUND. */
  progress: number;
  /** Shared speed, an index into SPEEDS. */
  speed: number;
  /** What is going on. */
  phase: Phase;
  /** Rises by one each time the game moves to a new round, revision or Congress stage. A ready command names it. */
  stage: number;
}

/** A delegation in play. */
export interface SeatState {
  /** Its seat. */
  id: SeatId;
  /** Who plays it. A bot that holds an absent player's seat keeps to the standing orders. */
  control: 'player' | 'bot' | 'botHolding';
  /** The line it holds now. */
  line: LineId;
  /** Every line it has held, with the round each was taken. */
  lineHistory: { line: LineId; round: number }[];
  /** The stage it has declared itself ready for, or -1. */
  readyStage: number;
  /** Whether it takes part in the common plan. */
  standing: 'member' | 'withdrawn' | 'restored';
  /** Whether it can vote. A withdrawn seat speaks and does not vote; a restored seat's votes are directed by the coalition. */
  votes: boolean;
  /** Its public record. */
  record: SeatRecord;
  /** How each other delegation has found its word, by seat id. */
  trust: TrustRow[];
}

/** A delegation's record, shown whole and never added up into points. */
export interface SeatRecord {
  /** Forecasts that came true. */
  confirmed: ThesisId[];
  /** Forecasts that did not. */
  refuted: ThesisId[];
  /** Forecasts that could not be judged. */
  void: ThesisId[];
  /** Forecasts it corrected in public, with the order each correction saved, or null. */
  corrected: { thesis: ThesisId; saved: OrderId | null }[];
  /** Improvements that began here and that others have reproduced. */
  replicated: ProposalId[];
}

/** What one delegation has seen another do. Counts, not a score, and never capped. */
export interface TrustRow {
  /** Whose view this is. */
  by: SeatId;
  /** Pledges kept. */
  kept: number;
  /** Pledges broken. */
  broken: number;
  /** Broken pledges made good since. */
  madeGood: number;
}

// The three states.

/** What is really there. */
export interface ActualState {
  /** Goods in store, by site id: one row per good, sorted by good. */
  stock: Quantity[][];
  /** Work begun and not finished. */
  runs: RunState[];
  /** Goods and people under way, including wagons that wait. */
  transit: TransitState[];
  /** Whole-number remainders carried to the next round, as pairs of a stable key and a remainder, sorted by key. */
  remainders: { key: string; value: number }[];
}

/** Work begun and not finished. */
export interface RunState {
  /** Its id. */
  id: RunId;
  /** Where. */
  site: SiteId;
  /** What. */
  process: ProcessId;
  /** How many runs. */
  runs: Fixed;
  /** The round it began. */
  startedRound: number;
  /** The round at whose start its output is in store. */
  postsRound: number;
}

/** A shipment on its way. */
export interface TransitState {
  /** The receipt it will settle. */
  receipt: ReceiptId;
  /** What is still on its way. */
  amount: Fixed;
  /** The round in which it arrives. */
  arrivesRound: number;
  /** Why it waits, or null when it runs to time. */
  waits: 'behindPassengerTrain' | 'pathClosed' | 'noSlot' | null;
}

/** What workplaces and regions say. It lags, and it leans towards what the centre asked for. */
export interface ReportedState {
  /** The round these reports describe. */
  asOfRound: number;
  /** Goods in store as reported, by site id. */
  stock: Quantity[][];
  /** What each site says it can do and needs. */
  sites: SiteReport[];
  /** What each group says it was served, by group id. */
  served: Quantity[][];
}

/** A site's answer to the plan. A report is worth having only if it lets someone change the plan. */
export interface SiteReport {
  /** The site. */
  site: SiteId;
  /** Runs it says it can manage. */
  canRun: { process: ProcessId; runs: Fixed }[];
  /** Inputs it says it needs. */
  needs: Quantity[];
  /** Shifts it says it needs. */
  shifts: Fixed;
  /** What it proposes instead, or null when it accepts the plan. */
  counteroffer: { process: ProcessId; runs: Fixed; reason: string } | null;
}

/** What was decided. */
export interface PlannedState {
  /** Final uses set by the plan, for a region and a plan year. */
  finalUses: { region: RegionId; good: GoodId; perRound: Fixed }[];
  /** Needs that are served before anything else. */
  floors: { region: RegionId; good: GoodId; perRound: Fixed }[];
  /** Limits the plan keeps to. */
  limits: PlanLimit[];
  /** Runs planned at each site for each round of the year. */
  runs: {
    site: SiteId; process: ProcessId; byRound: Fixed[];
    /** Why a bot chose it in place of another way of doing the same work; left out otherwise. */
    why?: SowingReason | SowingNeed;
  }[];
  /** How the social product is cut, or null while no one has set it. */
  socialProduct: SocialProductCut | null;
  /** Loads that go on to other cities in every round, and how far the store is kept filled. Only where the scenario has Scenario.spare. */
  spare?: { cities: Fixed; store: Fixed };
}

/** A limit the plan keeps to. */
export type PlanLimit =
  /** Longest assigned week asked of a group, in shifts per crew. */
  | { kind: 'week'; group: GroupId; shifts: Fixed }
  /** Use of an ecological stock by a region in a year. */
  | { kind: 'ecology'; region: RegionId; stock: StockId; perYear: Fixed }
  /** Use of a good, so that it is not planned away. */
  | { kind: 'good'; region: RegionId; good: GoodId; perRound: Fixed };

// Places and people.

/** A region in play. */
export interface RegionState {
  /** The region. */
  id: RegionId;
  /** The delegation that leads it. */
  seat: SeatId;
  /** Takes part in the plan, has left it, or is under a restored coalition. */
  standing: 'member' | 'withdrawn' | 'restored';
  /** Popular authority: how many of its sites and offices people can recall. It should grow. */
  popularAuthority: Fixed;
  /** Coercive reach. It must shrink. */
  coerciveReach: Fixed;
  /** What a restored coalition would need, and who has it. All three together direct the seat's votes. */
  control: RestorationControl;
  /** The state of the district when an armed band has been here. */
  district: DistrictState | null;
  /** Rounds on end below a published floor. */
  roundsBelowFloor: number;
  /** The round until which no offer of amnesty works here, after a broken one, or null. */
  amnestyClosedUntil: number | null;
  /** The dead, by cause. They stay in the record. */
  dead: { hunger: number; fighting: number; disease: number; accident: number };
  /** Who holds the land now, in shares. */
  tenure: { form: 'public' | 'cooperative' | 'smallholder' | 'unsettled'; share: Fixed }[];
}

/** The three holds of a restored coalition. Break any one and the councils win the vote back. */
export interface RestorationControl {
  /** Officials and managers who dispose of the surplus, as a share of it. */
  disposesOfSurplus: Fixed;
  /** Managers can dismiss labour without a council. */
  dismissesLabour: boolean;
  /** Posts are filled from above. */
  controlsSuccession: boolean;
  /** Trade in means of production that a local group commands, as a share: the second road. */
  tradesMeansOfProduction: Fixed;
}

/** The four states of a district. Cleared is not won. */
export interface DistrictState {
  /** Held by a band, contested, cleared of it, or won. */
  state: 'held' | 'contested' | 'cleared' | 'won';
  /** Rounds on end in which all four tests held. */
  roundsWinning: number;
  /** Meals at the floor. */
  mealsAtFloor: boolean;
  /** An elected council sits and can recall its militia. */
  councilSits: boolean;
  /** Nothing is taken by order. */
  nothingTaken: boolean;
  /** The outside column has gone. */
  outsideColumnGone: boolean;
}

/** A site in play. */
export interface SiteState {
  /** The site. */
  id: SiteId;
  /** The technique in use, or null. */
  technique: TechniqueId | null;
  /** How far it is mastered: trained rounds worked, and its rate now as a share of the rated output. */
  mastery: { roundsWorked: number; rate: Fixed };
  /** Goods held back, and why. */
  reserves: ReserveDef[];
  /** How it is run. */
  governance: Governance;
  /** Something is wrong here, or null. */
  trouble: 'noCrew' | 'noInputs' | 'noParts' | 'damaged' | 'closedByBand' | null;
}

/** A population group in play. */
export interface GroupState {
  /** The group. */
  id: GroupId;
  /** Its week, line by line. */
  week: RotaLine[];
  /** Combined week per crew, unpaid work included, in shifts. */
  weekPerCrew: BySex<Fixed>;
  /** Trained crews among it. */
  skills: SkilledCrews[];
  /** Crews away on loan, in a force or in training. */
  away: {
    crews: Fixed; where: 'loan' | 'force' | 'training'; until: number | null;
    /** For crews in training: the trade, and the site that holds the class. */
    class?: { skill: SkillId; site: SiteId };
  }[];
  /** What it was served last round. */
  served: Quantity[];
  /** What it went without last round. */
  missed: Quantity[];
  /** Labour certificates it holds, in hours worked and not yet drawn on. They do not circulate. */
  certificates: Fixed;
  /** Its reach of basic services, as a share of full access. */
  access: { good: GoodId; share: Fixed }[];
  /** Free time gained since the opening week, in shifts per crew. */
  freeTime: BySex<Fixed>;
  /** How willing it is to answer a voluntary call. Emergency orders sour it. */
  goodwill: Fixed;
  /** For people who come for the season: crews that are here in the open round. Left out for residents. */
  here?: Fixed;
  /** Its week was set by a player's own hand. The council leaves it as it is. */
  byHand?: boolean;
}

/** A path in play. */
export interface PathState {
  /** The path. */
  id: PathId;
  /** Freight slots open this round. */
  freightSlots: Fixed;
  /** Seats open this round. */
  passengerSeats: Fixed;
  /** Slots reserved, by the order or pledge that holds them. */
  reserved: { order: OrderId | null; pledge: PledgeId | null; slots: Fixed; seats: Fixed; round: number }[];
  /** What closes it, or null. */
  closedBy: { kind: 'band'; band: BandId } | { kind: 'damage' } | { kind: 'weather' } | null;
}

/** A service in the timetable now. */
export interface ServiceState {
  /** The service. */
  id: ServiceId;
  /** Whether it runs. */
  runs: boolean;
  /** Its unloading window. */
  window: number;
  /** Whether it goes first in a shared window. */
  priority: boolean;
  /** The paths it runs now, in order, when a council has sent it another way; left out while it keeps to the scenario's route. */
  route?: PathId[];
  /** What other delegations have asked of the timetable's keeper for it, in the order of the seats; left out while there is nothing. */
  asks?: TrainAsk[];
}

/** How a delegation would have a service run. */
export interface TrainWish {
  /** Whether it runs. */
  runs: boolean;
  /** Its unloading window. */
  window: number;
  /** Whether it goes first in a shared window. */
  priority: boolean;
  /** The paths it should take, in order, or null to leave its way as it is. */
  route: PathId[] | null;
}

/** A wish put to the keeper of the timetable. One of a seat for a service; it stays until it is answered or taken back. */
export interface TrainAsk {
  /** Who asks. */
  seat: SeatId;
  /** For what. */
  wish: TrainWish;
  /** The round it was put. */
  round: number;
  /** The keeper's answer. It can be read until the round closes, and then the ask goes. */
  answer?: 'agreed' | 'refused';
  /** Why a bot refused. Left out when a person did. */
  why?: TrainRefusal;
}
/** People would go short; a train that matters more would be late; another wish for the train was agreed; it has left; the seat is only held. */
export type TrainRefusal = 'hunger' | 'late' | 'other' | 'gone' | 'holds';

/** An ecological stock in play. */
export interface StockState {
  /** The stock. */
  id: StockId;
  /** Its level, or what has been used of this year's budget. */
  level: Fixed;
  /** Use since the year began, by the region of final use, by region id. */
  byRegion: Fixed[];
  /** Whether it is inside its published limit. */
  insideLimit: boolean;
  /** Whether the irreversible threshold has been crossed. */
  crossed: boolean;
}

/** How a good is shared, by good id. */
export interface GoodState {
  /** The good. */
  id: GoodId;
  /** Regions where it is free. */
  freeIn: RegionId[];
  /** Whether it may be traded between public and cooperative property. */
  traded: boolean;
  /** Its token price in certificate hours where it is not free, or null when unused. */
  tokenPrice: Fixed | null;
  /** What the plan counts once the demand signal is off: people who came, asked in vain, and what was left over. */
  uptake: { attended: Fixed; unmet: Fixed; leftOver: Fixed };
}

// Commitments and the double entry.

/** A commitment in play. */
export interface OrderState {
  /** Its id. */
  id: OrderId;
  /** Title on the timetable. */
  title: string;
  /** The delegation that carries it. */
  giver: SeatId;
  /** The delegation it is owed to, or null when it serves all. */
  recipient: SeatId | null;
  /** What it commits them to now. */
  terms: OrderTerms;
  /** On what footing it stands. */
  basis: OrderBasis;
  /** Delegations that have signed the present terms. New terms clear every signature but the author's. */
  signedBy: SeatId[];
  /** First round it holds. */
  firstRound: number;
  /** Last round it holds, or null to run on. */
  lastRound: number | null;
  /** Runs, waits to be settled, was suspended by a Congress that agreed nothing, or has ended. */
  status: 'running' | 'unsettled' | 'suspended' | 'ended';
  /** The inherited claim it still serves, or null. */
  claim: ClaimId | null;
  /** The delegation whose command last changed it, and when. */
  author: { seat: SeatId; round: number } | null;
  /** For a kit that a bot settled while a railhead was proposed: why it went there or not. Left out otherwise. */
  why?: KitReason;
}

/** A promise in play. */
export interface PledgeState {
  /** Its id. */
  id: PledgeId;
  /** Giver, recipient, what, when and what if not. */
  terms: PledgeTerms;
  /** The delegations that signed it. */
  signedBy: SeatId[];
  /** The draft it was adopted with, or null when made between sessions. */
  draft: DraftId | null;
  /** Open, kept, missed with its fallback running, made good later, or released by the creditor. */
  status: 'open' | 'kept' | 'missed' | 'madeGood' | 'released';
  /** What has been received of it. */
  received: Fixed;
}

/** One shipment, entered twice: once by the sender and once by the user. */
export interface ReceiptState {
  /** Its id. */
  id: ReceiptId;
  /** The order it fulfils, or null. */
  order: OrderId | null;
  /** The pledge it fulfils, or null. */
  pledge: PledgeId | null;
  /** What was carried. */
  good: GoodId;
  /** The region it left. */
  from: RegionId;
  /** The region it was for. */
  to: RegionId;
  /** The service it went by. */
  service: ServiceId;
  /** The round it was sent. */
  round: number;
  /** What the order asked for. */
  ordered: Fixed;
  /** What the sender says it sent. */
  sent: Fixed;
  /** What the user says it received in that round. */
  received: Fixed;
  /** What arrived in later rounds. */
  receivedLate: Fixed;
  /** Whether a work team has gone to find the gap. */
  teamSent: boolean;
  /** The store it goes to on arrival, where it is to be kept and not eaten. */
  store?: SiteId;
  /** What the team found, or null. */
  finding: 'waitingWagon' | 'spoiled' | 'misreported' | 'diverted' | 'raided' | null;
}

/** What to do about a shortage. The planner proposes and the player chooses. */
export type Remedy =
  /** Ask for less of a final use. */
  | { kind: 'cutUse'; region: RegionId; good: GoodId; by: Fixed }
  /** Make it another way. */
  | { kind: 'switchTechnique'; site: SiteId; technique: TechniqueId; readyRound: number }
  /** Draw on a reserve. Seed is offered with what it does to the next harvest. */
  | { kind: 'drawReserve'; site: SiteId; good: GoodId; amount: Fixed; costsLater: Quantity[] }
  /** Ask another delegation. */
  | { kind: 'askSeat'; seat: SeatId; good: GoodId; amount: Fixed }
  /** Lengthen a week. */
  | { kind: 'lengthenWeek'; group: GroupId; shifts: Fixed }
  /** Build and wait. */
  | { kind: 'fitKit'; site: SiteId; technique: TechniqueId; readyRound: number }
  /** Put up a building. The player picks the spot on the map. */
  | { kind: 'build'; building: BuildingTypeId; region: RegionId; readyRound: number }
  /** Work on the line, at the stretch that binds. */
  | { kind: 'lineWork'; work: LineWorkId; stretch: StretchId; readyRound: number }
  /** Put more crews on a project. */
  | { kind: 'staffProject'; project: ProjectId; shifts: Fixed };

/** One link in the chain behind a shortage, from the need back to the limit. */
export type ShortageLink =
  /** A group goes without. */
  | { kind: 'need'; group: GroupId; good: GoodId; short: Fixed }
  /** A good is short. */
  | { kind: 'good'; region: RegionId; good: GoodId; short: Fixed }
  /** A process runs below plan. */
  | { kind: 'process'; site: SiteId; process: ProcessId; short: Fixed }
  /** A new crew has not mastered its kit. */
  | { kind: 'mastery'; site: SiteId; rate: Fixed }
  /** Shifts are short. */
  | { kind: 'shifts'; site: SiteId; short: Fixed }
  /** Slots or seats are short. */
  | { kind: 'path'; path: PathId; short: Fixed; what: 'freight' | 'seats' }
  /** A reserve is protected. */
  | { kind: 'reserve'; site: SiteId; good: GoodId; held: Fixed }
  /** An ecological limit binds. */
  | { kind: 'ecology'; stock: StockId; over: Fixed }
  /** A building project stands still, and why. */
  | { kind: 'project'; project: ProjectId; reason: StallReason }
  /** One stretch sets what the whole path can carry. */
  | { kind: 'stretch'; stretch: StretchId; short: Fixed }
  /** The district cannot load or unload fast enough. */
  | { kind: 'loading'; region: RegionId; short: Fixed };

/** Why the plan does not close. It never says 'infeasible'. */
export interface ShortageCard {
  /** The round in which people first go without. */
  round: number;
  /** The good they go without, and where. */
  good: GoodId;
  /** The region they live in. */
  region: RegionId;
  /** How much is missing in that round. */
  short: Fixed;
  /** How much is missing over the rounds looked at. */
  shortInAll: Fixed;
  /** The chain from the need back to the first binding limit, which is the last link. */
  chain: ShortageLink[];
  /** What one more unit of that limit is worth, in kind. */
  oneMore: { worth: Fixed; good: GoodId };
  /** Who goes without as the plan stands. */
  goesWithout: { group: GroupId; short: Fixed }[];
  /** What can be done about it, in a fixed order. */
  remedies: Remedy[];
  /** Forecasts the card rests on: conditions that have not come yet, up to its round. Left out when there are none. */
  restsOn?: { condition: number; round: number }[];
  /** The project that stands still, on a card in WorksState.stalls. Then good and short are what it waits for. */
  project?: ProjectId;
}

// Technique.

/** A machine kit in play. */
export interface KitState {
  /** Its id. */
  id: KitId;
  /** Its sort. */
  kitType: KitTypeId;
  /** Its way from the workshop to use. */
  status: 'inStore' | 'moving' | 'waitingForCrew' | 'fitting' | 'inUse' | 'wornOut';
  /** Where it is, or where it is going. */
  site: SiteId;
  /** The technique it brings, or null in store. */
  technique: TechniqueId | null;
  /** The round from which it can be used, or null while unknown. */
  readyRound: number | null;
  /** How it is being fitted. */
  way: FittingWay;
  /** Who holds it. */
  custody: Custody;
  /** The five lamps of a transfer that equalises. */
  lamps: TransferLamps;
  /** The building project it is for. Left out when it goes into a site as it is. */
  project?: ProjectId;
}

/** The five lamps. An unlit lamp names the delegation that holds the dependency; null means lit. */
export interface TransferLamps {
  /** No claim is renewed by accepting it. */
  noClaimRenewed: SeatId | null;
  /** What it makes meets a local need first. */
  localNeedFirst: SeatId | null;
  /** A local crew runs it. */
  localCrew: SeatId | null;
  /** A local shop makes or stocks its parts. */
  localParts: SeatId | null;
  /** The drawings are open. */
  openDrawings: SeatId | null;
}

/** An inherited claim in play. */
export interface ClaimState {
  /** The claim. */
  id: ClaimId;
  /** Whether the right to it has been ended. */
  ended: boolean;
  /** What has been drawn on it since the game opened. */
  drawn: Quantity[];
}

/** The planners' own technique in play. */
export interface PlanningState {
  /** What the plan can compute. */
  reach: PlanningReach;
  /** What the Congress has opened to councils. */
  access: PlanningAccess;
  /** Shifts of training each council has had, by region id. Without them the right goes unused. */
  readersTrained: Fixed[];
  /** Offices that owe their data, and when. An unkept date leaves a hole in the network. */
  handover: { office: OfficeId; dueRound: number; done: boolean }[];
}

/** A proposal in play. An ignored one stays on the card with its date. */
export interface ProposalState {
  /** Its id. */
  id: ProposalId;
  /** The proposal it follows in the scenario, by key. */
  key: string;
  /** Where it was made. */
  site: SiteId;
  /** The round it was made. */
  round: number;
  /** Waiting for an answer, accepted, or refused. */
  status: 'open' | 'accepted' | 'refused';
  /** Sites that have reproduced it. */
  replicatedAt: SiteId[];
  /** The delegation whose objection improved it, or null. */
  critic: SeatId | null;
}

// Theses.

/** A forecast in play. It is frozen before the first dispatch it affects. */
export interface ThesisState {
  /** Its id. */
  id: ThesisId;
  /** Who made it. */
  seat: SeatId;
  /** The adopted order it is attached to. */
  order: OrderId;
  /** The line its author held. A change of line does not release it. */
  line: LineId;
  /** What it says. */
  terms: ThesisTerms;
  /** The round it was frozen. */
  frozenRound: number;
  /** The measured value then, for the place and for the control. */
  baseline: { place: Fixed; control: Fixed | null; protected: Fixed | null };
  /** Its verdict. A correction never changes it. */
  verdict: 'open' | 'confirmed' | 'refuted' | 'void';
  /** The value when it was judged, or null. */
  outcome: Fixed | null;
  /** Public corrections, oldest first. */
  corrections: { round: number; text: string; saved: OrderId | null }[];
}

// Congress.

/** A session of the Congress. */
export interface CongressState {
  /** Which session, from 1. */
  session: number;
  /** Where it has got to. */
  stage: CongressStage;
  /** Last session's promises, read against receipts. */
  readback: { pledge: PledgeId; kept: boolean; received: Fixed }[];
  /** Powers and forces audited by function: what is still being done, and by whom. */
  audit: { power: PowerId | null; force: ForceId | null; stillDone: PowerFunction[]; by: OfficeId | null; retired: boolean }[];
  /**
   * The unresolved order that threatens a need soonest; when none threatens a need, the unsettled
   * order due soonest, then the lowest id; null when none is open. The affected council is the
   * recipient's, or the giver's when the order has no recipient.
   */
  dispute: { order: OrderId; region: RegionId | null; dueRound: number | null; affected: SeatId } | null;
  /** The appeal heard this session, or null. */
  appeal: AppealId | null;
  /** Appeals waiting, oldest first; they carry over to later sessions. */
  appeals: AppealState[];
  /** The affected council's draft and one alternative. */
  drafts: DraftState[];
  /** Amendments offered this session. */
  amendments: AmendmentState[];
  /** Ballots cast so far, by seat. */
  ballots: BallotState[];
  /** The draft that goes against carrying on, or null before the first vote. */
  surviving: DraftId | null;
}

/** An appeal from the floor. */
export interface AppealState {
  /** Its id. */
  id: AppealId;
  /** Who brings it. */
  seat: SeatId;
  /** What it is about: an order, a missed pledge, or a ruling. */
  about: { order: OrderId } | { pledge: PledgeId } | { accused: AccusedId };
  /** The round it was made. */
  round: number;
  /** A creditor whose pledge was missed goes first. */
  first: boolean;
}

/** What a draft says. */
export interface DraftTerms {
  /** Its title in the minutes. */
  title: string;
  /** What it does to the standing commitments. */
  changes: OrderChange[];
  /** What it newly asks of councils. Each needs that council's signature. */
  burdens: Burden[];
  /** Promises it is tied to. */
  pledges: PledgeTerms[];
}

/** A draft before the Congress. */
export interface DraftState {
  /** Its id. */
  id: DraftId;
  /** The delegation that tabled it. */
  sponsor: SeatId;
  /** The affected council's own repair, or the alternative. */
  role: 'repair' | 'alternative';
  /** Starts at 1 and rises by one with each accepted amendment, which clears the signatures: everyone votes on the same version. */
  version: number;
  /** What it says now. */
  terms: DraftTerms;
  /** Delegations that support tabling it, when several alternatives arrive. */
  endorsedBy: SeatId[];
  /** Councils that have signed their burdens and pledges in this version. */
  signedBy: SeatId[];
  /** How it compares with carrying on as now. */
  comparison: Comparison;
}

/** An amendment: one order and its compensation, changed together. */
export interface AmendmentTerms {
  /** The change to one order, or null when it only adds compensation. */
  change: OrderChange | null;
  /** Burdens it adds. */
  burdens: Burden[];
  /** Compensation it adds. */
  pledges: PledgeTerms[];
}

/** An amendment in play. */
export interface AmendmentState {
  /** Its id. */
  id: AmendmentId;
  /** Who offers it. */
  seat: SeatId;
  /** The draft it amends. */
  draft: DraftId;
  /** The version it was written against. */
  version: number;
  /** What it says. */
  terms: AmendmentTerms;
  /** The sponsor's answer. */
  answer: 'open' | 'accepted' | 'declined';
}

/** One vote. The first ballot is between drafts, the second between the survivor and carrying on. */
export interface BallotState {
  /** Whose vote. */
  seat: SeatId;
  /** Which ballot. */
  ballot: 'draftVote' | 'finalVote';
  /** The draft it is for, or null for carrying on as now (or for neither draft). */
  choice: DraftId | null;
  /** The mandate behind it: the first difference that decided a bot, or null for a player. */
  reason: BotReason | null;
}

/** The first difference that decided a bot, in its fixed order. */
export interface BotReason {
  /** Unmet needs, then broken signed obligations, then the line's priority, then the lower draft id. */
  decidedBy: 'unmetNeeds' | 'brokenObligations' | 'linePriority' | 'draftOrder';
  /** The row that differed, when a row decided it. */
  row: ComparisonRow | null;
  /** The difference in that row between the choice and the next best. */
  difference: Fixed;
}

/** What decided a bot to sow one thing in place of another: where the water, or another ecological stock, would stand when the game ends. */
export interface SowingReason {
  /** Tells it from the reasons for a vote. */
  decidedBy: 'ecology';
  /** The stock that was looked at. Its limit is in the scenario. */
  stock: StockId;
  /** What is sown now. */
  process: ProcessId;
  /** What is given up. */
  instead: ProcessId;
  /** The level forecast for the end of the game as things were sown before. */
  before: Fixed;
  /** The level forecast with the new choice. */
  after: Fixed;
  /** Shifts a week it takes more in the busiest round, below zero for fewer. */
  shifts: Fixed;
}

/** What decided a bot to sow one thing in place of another when the water did not: how many meals would be missed over the rounds looked at. */
export interface SowingNeed {
  /** Tells it from the other reasons. With 'others' it was what other cities would lack, in loads: Scenario.spare. */
  decidedBy: 'needs' | 'others';
  /** What is sown most of now. */
  process: ProcessId;
  /** What there was most of before. */
  instead: ProcessId;
  /** Needs missed as things were sown before. */
  before: Fixed;
  /** Needs missed with the new choice. */
  after: Fixed;
  /** Shifts a week it takes more in the busiest round, below zero for fewer. */
  shifts: Fixed;
}

/** Why a bot sent a kit to a railhead that somebody proposed, or kept it back from there and sent it elsewhere. */
export interface KitReason {
  /** Tells it from the other reasons. */
  decidedBy: 'kit';
  /** The site of the railhead that was proposed. */
  railhead: SiteId;
  /** Whether the kit goes there. */
  sent: boolean;
  /** What decided it. */
  because: BotReason;
}

/** What one harvest gave, and where it went before anything was stored. */
export interface HarvestRecord {
  /** The round in which it was brought in. */
  round: number;
  /** Where it grew. */
  site: SiteId;
  /** What it gave. */
  good: GoodId;
  /** Each crop: how many runs, what they give in an ordinary year, and what they gave. The difference is the weather's. */
  crops: { process: ProcessId; runs: Fixed; ordinary: Fixed; grown: Fixed }[];
}

/** The four rows every draft is compared on, against carrying on as now. */
export interface Comparison {
  /** Needs missed over the rounds looked at. */
  needsMissed: Fixed;
  /** The longest combined week in them, in shifts per crew. */
  longestWeek: Fixed;
  /** Reserves at the end of them, by good. */
  reserves: Quantity[];
  /** Carbon, or the freight budget, used in them. */
  carbon: Fixed;
  /** Crews whose week grows, with the shifts each gains. */
  losesShift: { group: GroupId; sex: 'women' | 'men'; shifts: Fixed }[];
}

/** Rules a Congress has set for everyone. */
export interface CommonRules {
  /** How votes count. */
  votingRule: VotingRule;
  /** The longest assigned week the plan may ask, in shifts per crew, or null. */
  workingDay: Fixed | null;
  /** Who holds kits unless an order says otherwise. */
  custody: Custody;
  /** Regions where no collection of any kind is allowed. */
  noCollectionIn: RegionId[];
  /** New starts are suspended because the last Congress agreed nothing. */
  startsSuspended: boolean;
}

// The state and its withering.

/** An emergency power in play. */
export interface PowerState {
  /** Its id. */
  id: PowerId;
  /** Its mandate, or null when it has never been invoked. */
  mandate: MandateTerms | null;
  /** The delegation that asked for it, or null when inherited. */
  invokedBy: SeatId | null;
  /** The round it was invoked, or null. */
  since: number | null;
  /** Unused, in force, past its end date, or retired. Expired and still exercised is not retired. */
  status: 'unused' | 'inForce' | 'expired' | 'retired';
  /** How often it was used. */
  uses: number;
}

/** An office in play. */
export interface OfficeState {
  /** Its id. */
  id: OfficeId;
  /** Its name. */
  name: string;
  /** Where it sits. */
  region: RegionId;
  /** The problem it exists for. */
  purpose: string;
  /** What it does to people now. The audit reads this and not the name. */
  functions: PowerFunction[];
  /** Whether a council can recall it. */
  recallable: boolean;
  /** Crews that staff it. */
  crews: Fixed;
  /** Whether its problem is solved. */
  solved: boolean;
  /** Open or closed. */
  open: boolean;
  /** A band it shelters. Never shown until a work team or a ruling finds it. */
  shelters: BandId | null;
}

// Armed defence and relief.

/** A force in play. */
export interface ForceState {
  /** Its id. */
  id: ForceId;
  /** Its name. */
  name: string;
  /** Militia, standing or relief. */
  instrument: ForceInstrument;
  /** The delegation whose council commands and can recall it, or null for the Congress. */
  commandedBy: SeatId | null;
  /** District, size, end date, successor and functions. */
  mandate: MandateTerms;
  /** Where its crews came from: shifts that left named groups. */
  drawnFrom: { group: GroupId; crews: Fixed }[];
  /** Who trained its commanders. Old officers are quicker and may turn. */
  commanders: 'fromTheRanks' | 'oldOfficers';
  /** Serving, past its date, or disbanded with posts found for its crews or without. */
  status: 'serving' | 'expired' | 'disbanded' | 'disbandedWithoutPosts';
}

/** A column out on the map. */
export interface ColumnState {
  /** Its id. */
  id: ColumnId;
  /** The force it belongs to. */
  force: ForceId;
  /** The region it is in. */
  region: RegionId;
  /** The path it stands on, or null inside a district. */
  onPath: PathId | null;
  /** Where it is going and when it arrives, or null. */
  moving: { to: RegionId; route: PathId[]; arrivesRound: number } | null;
  /** Its crews. */
  crews: Fixed;
  /** How it eats this round. */
  supply: SupplyMode;
  /** Rounds without supply. At the limit it must withdraw. */
  unsupplied: number;
  /** What it is doing. */
  task: 'guard' | 'hold' | 'break' | 'harvest' | 'repair' | 'relief';
}

/** A band in play: a core, and followers who each have a cause. */
export interface BandState {
  /** Its id. */
  id: BandId;
  /** What people call it. */
  name: string;
  /** The inherited remnant, or the wave our own errors made. */
  wave: 'remnant' | 'ownErrors';
  /** Where it is. */
  region: RegionId;
  /** The path it holds shut, or null. */
  holds: PathId | null;
  /** Freight slots it closes on that path. */
  slotsClosed: Fixed;
  /** Officers, owners and paid men. */
  core: Fixed;
  /** Followers, every one filed under a cause; sorted by cause. */
  followers: { cause: CauseId; count: Fixed }[];
  /** Under arms, dispersed for lack of followers, or dissolved. */
  status: 'active' | 'coreOnly' | 'dissolved';
}

/** A cause in play. While it is open it adds followers; settled, it sends them home. */
export interface CauseState {
  /** Its id. */
  id: CauseId;
  /** What sort it is. */
  kind: CauseKind;
  /** Where it is felt. */
  region: RegionId;
  /** One line: who did what, and when. */
  text: string;
  /** The delegation whose order opened it, or null when inherited. */
  openedBy: SeatId | null;
  /** The round it opened. */
  openedRound: number;
  /** The round it was settled, or null while open. */
  settledRound: number | null;
}

/** What a player can rule about people captured or accused. There is no execution order. */
export type Ruling = 'neighbour' | 'offender' | 'enemy' | 'notYetKnown';

/** A captured or accused group. */
export interface AccusedState {
  /** Its id. */
  id: AccusedId;
  /** Where. */
  region: RegionId;
  /** How many people. */
  people: number;
  /** What they are accused of. */
  charge: string;
  /** What evidence there is, as found so far. */
  evidence: string[];
  /** What they really are. Never shown to a player or a bot before evidence settles it. */
  truth: 'neighbour' | 'offender' | 'enemy';
  /** The ruling, or null while they wait. */
  ruling: Ruling | null;
  /** Who ruled. */
  ruledBy: SeatId | null;
  /** The round of the ruling. */
  ruledRound: number | null;
  /** Repair since: release, restitution and exoneration as public as the charge. */
  repaired: { released: boolean; restituted: boolean; exonerated: boolean };
}

// Crises and the end.

/** A crisis that is played through. The delegation that suffers it keeps playing. */
export interface CrisisState {
  /** Its id. */
  id: CrisisId;
  /** Which of the four, or a relief front. */
  kind: 'famine' | 'breakdown' | 'withdrawal' | 'restoration' | 'flood' | 'pandemic';
  /** Where. */
  region: RegionId;
  /** The round it opened. */
  openedRound: number;
  /** The round it closed, or null. */
  closedRound: number | null;
  /** Rounds towards its end that have gone well so far. */
  roundsRecovering: number;
  /** Famine: what is behind it. Supply, procurement and access are kept apart. */
  famine: { supplyShort: Fixed; procured: Fixed; accessShort: Fixed } | null;
  /** Breakdown: the stock that failed, and what of the land stays lost. */
  breakdown: { stock: StockId; lostForGood: Fixed } | null;
  /** Withdrawal: the terms on which it would return, once agreed. */
  returnTerms: OrderId | null;
}

/** Progress towards winning and towards defeat. */
export interface VerdictState {
  /** Each winning condition, in the order of the scenario: does it hold now, and for how many rounds on end. */
  win: { holds: boolean; rounds: number }[];
  /** Each way to lose, in the order of the scenario: for how many plan periods on end. */
  defeat: { planPeriods: number }[];
  /** The longest combined week at the opening, in shifts per crew: the mark to beat. */
  openingLongestWeek: Fixed;
  /** Whether an offer to reconvene is open. */
  reconveneOffered: boolean;
}

/** One entry in the minutes. Entries are added and never changed. */
export interface MinuteEntry {
  /** The round. */
  round: number;
  /** The delegation it concerns, or null for the whole Congress. */
  seat: SeatId | null;
  /** What was done. */
  what:
    | { kind: 'orderAdopted' | 'orderChanged' | 'orderEnded'; order: OrderId }
    | { kind: 'draftAdopted' | 'draftFell'; draft: DraftId; title: string; votes: { seat: SeatId; choice: DraftId | null }[] }
    | { kind: 'pledgeMade' | 'pledgeKept' | 'pledgeMissed' | 'pledgeReleased'; pledge: PledgeId }
    | { kind: 'thesisFrozen' | 'thesisJudged' | 'thesisCorrected'; thesis: ThesisId }
    | { kind: 'lineChanged'; from: LineId; to: LineId; reason: string }
    | { kind: 'goodFreed'; good: GoodId }
    | { kind: 'powerInvoked' | 'powerRetired' | 'powerNotRetired'; power: PowerId }
    /** A standing force is entered as a departure from State and Revolution, ch. 3, with the date it disbands. */
    | { kind: 'forceRaised' | 'forceRetired'; force: ForceId; endRound: number }
    | { kind: 'ruling'; accused: AccusedId; ruling: Ruling }
    | { kind: 'exoneration'; accused: AccusedId }
    | { kind: 'settlementOffered' | 'settlementBroken'; region: RegionId; offer: SettlementOffer }
    | { kind: 'withdrew' | 'returned'; region: RegionId }
    | { kind: 'crisisOpened' | 'crisisClosed'; crisis: CrisisId }
    | { kind: 'deaths'; region: RegionId; people: number; cause: 'hunger' | 'fighting' | 'disease' | 'accident' }
    /** Something was begun, finished, given up or taken down. Building on land that somebody holds is entered with its holder. */
    | { kind: 'workBegun' | 'workFinished' | 'workGivenUp'; site: SiteId; work: WorkWhat; landOf: GroupId | null };
}

/** How the game ended. */
export interface EndState {
  /** The round it ended. */
  round: number;
  /** Everyone wins or everyone loses. */
  outcome: 'won' | 'lost';
  /** The defeat condition that was met, as an index into the scenario's list, or null. */
  defeat: number | null;
  /** The honour for a replicated improvement: its originator, critic and replicating council. There may be none. */
  honour: { proposal: ProposalId; originator: SeatId; critic: SeatId | null; replicator: SeatId } | null;
}
