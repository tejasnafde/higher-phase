// The vocabulary that the scenario, the state and the commands share: what an
// order can commit people to, what a promise says, how a site is directed, how
// a column eats. Additive changes only: a new system adds a variant here.
//
// Conventions used everywhere in src/shared:
// - `round` is the running number of a dispatch round, from 0. A `season` or
//   `byRound` pattern counts rounds inside a plan year (see calendar.ts).
// - Labour is counted in shifts a week, held for every week of the round. One
//   shift is one crew working one shift; a crew is `rules.crewSize` people.
// - A list indexed by static id has one entry per row of the scenario. Every
//   other list is sorted by id and holds only the rows that exist.
import type { Fixed } from './fixed';
import type {
  ClaimId, GoodId, GroupId, KitTypeId, OfficeId, OrderId, PathId, PowerId, ProcessId, ProjectId, RegionId, SeatId,
  ServiceId, SiteId, SkillId, StockId, TechniqueId,
} from './ids';

/** An amount of one good. */
export interface Quantity {
  /** Which good. */
  good: GoodId;
  /** How much, in the good's unit. */
  amount: Fixed;
}

/** Statistics on work are kept by sex, so that work moved into the home stays visible. */
export type Sex = 'women' | 'men';

/** One value for women and one for men. */
export interface BySex<T> {
  /** The value for women. */
  women: T;
  /** The value for men. */
  men: T;
}

/** Work on the public rota, unpaid work in the home, or unpaid care of people. */
export type WorkKind = 'assigned' | 'household' | 'care';

/** A number of trained crews in one trade. */
export interface SkilledCrews {
  /** The trade. */
  skill: SkillId;
  /** How many crews hold it. */
  crews: Fixed;
}

/** One entry of a group's week. A group's week is the sum of its lines. */
export interface RotaLine {
  /** Who works it. */
  sex: Sex;
  /** Assigned, household or care. */
  kind: WorkKind;
  /** Where assigned work is done; null for work in the home. */
  site: SiteId | null;
  /** The household process it belongs to (cooking at home), or null. Assigned work follows what the site runs that season. */
  process: ProcessId | null;
  /** Total shifts a week for the group's crews of that sex together. */
  shifts: Fixed;
  /** For assigned work on a building project: which one. The shifts count in the week like any others and serve that project alone. */
  project?: ProjectId;
}

/** Who gives the orders at a complex. */
export type Direction = 'director' | 'directorUnderCommittee' | 'jointTeam' | 'council';

/** How a complex is run. */
export interface Governance {
  /** Who directs it. */
  direction: Direction;
  /** How they came to direct it. */
  chosenBy: 'appointed' | 'elected' | 'lot';
  /** Whether the workforce can recall them. */
  recallable: boolean;
  /** Shifts a week each of them works on the floor. */
  floorShifts: Fixed;
  /** What draws people to scarce posts here. */
  incentive: 'none' | 'premium' | 'training' | 'betterWork' | 'collectiveBonus' | 'appeal';
  /** Whether pay is by the piece, which lowers the chance of workers' proposals. */
  pieceRates: boolean;
}

/** What a body does to people, whatever it is called. Retirement is audited against these. */
export type PowerFunction =
  | 'requisition' | 'compulsoryDelivery' | 'labourConscription' | 'ruleByDecree'
  | 'arrest' | 'search' | 'detention' | 'collection';

/** The four terms without which no emergency power and no force may exist. */
export interface MandateTerms {
  /** The region it covers. */
  region: RegionId;
  /** Its size: crews for a force, units of the good for a levy. */
  size: Fixed;
  /** The last round it holds. */
  endRound: number;
  /** The body that takes the work over: the council of this seat. */
  successor: SeatId;
  /** What it may do, by function. */
  functions: PowerFunction[];
}

/** A militia is drawn from the rota and recalled by its council; a standing force is neither. */
export type ForceInstrument = 'militia' | 'standing' | 'relief';

/** How a column eats. Taking costs nothing now and opens a cause at once. */
export type SupplyMode = 'train' | 'fairExchange' | 'work' | 'taking';

/** Who holds a kit: the common plan replaces it when worn; the local council decides its use and carries the replacement. */
export type Custody = 'commonPlan' | 'localCouncil';

/** A fitter comes with the kit, or drawings are sent and a local crew is trained first. */
export type FittingWay = 'fitter' | 'drawings';

/** The two cuts of the social product, as shares. Each cut adds up to one. */
export interface SocialProductCut {
  /** First cut, from the whole: making good what was used up. */
  replacement: Fixed;
  /** First cut: expanding production. */
  expansion: Fixed;
  /** First cut: reserves against bad harvests and accidents. */
  reserves: Fixed;
  /** First cut: what is left to consume. */
  consumption: Fixed;
  /** Second cut, from what is left to consume: administration, which should shrink. */
  administration: Fixed;
  /** Second cut: common services, which should grow. */
  commonServices: Fixed;
  /** Second cut: support for those unable to work. */
  support: Fixed;
  /** Second cut: personal shares by labour. */
  shares: Fixed;
  /** Of expansion, the part that goes to making means of production. */
  toMeansOfProduction: Fixed;
}

/** How much of the economy the planners can compute. */
export type PlanningReach = 'handBalances' | 'office' | 'linkedCentres';

/** Who can use the plan: read it, add a variable to it, or table a rival plan. */
export interface PlanningAccess {
  /** Councils can read the whole plan. */
  read: boolean;
  /** Councils can add a variable to it. */
  addVariable: boolean;
  /** Councils can table a rival plan. */
  tableRival: boolean;
}

/** A good carried from one region to another. */
export interface DeliveryTerms {
  /** Tells it from the other terms. */
  kind: 'delivery';
  /** What is carried. */
  good: GoodId;
  /** The region that gives it up. */
  from: RegionId;
  /** The region that receives it. */
  to: RegionId;
  /** The train or ship it goes by. */
  service: ServiceId;
  /** How much in each round of the plan year; as long as the year has rounds. */
  byRound: Fixed[];
}

/** People carried from one region to another: an instructor, a fitter, a class. */
export interface TravelTerms {
  /** Tells it from the other terms. */
  kind: 'travel';
  /** Who travels, in one or two words for the timetable. */
  who: string;
  /** Where they leave from. */
  from: RegionId;
  /** Where they are needed. */
  to: RegionId;
  /** The service they ride. */
  service: ServiceId;
  /** Seats in each round of the plan year. */
  byRound: Fixed[];
}

/** One machine kit sent to one site and not to another. */
export interface KitTerms {
  /** Tells it from the other terms. */
  kind: 'kit';
  /** The sort of kit. */
  kitType: KitTypeId;
  /** The site it is for, or null while that is unsettled. */
  site: SiteId | null;
  /** The technique it brings into use, or null while unsettled. */
  technique: TechniqueId | null;
  /** With a fitter, or with drawings and local training. */
  way: FittingWay;
  /** Who holds it once fitted. */
  custody: Custody;
  /** The service it travels by, or null when it stays in its region. */
  service: ServiceId | null;
  /** The building project it is for, at the same site and for the same technique. Left out when the site has a room ready for it. */
  project?: ProjectId;
}

/** Everything an order can commit people to. */
export type OrderTerms =
  | DeliveryTerms
  | TravelTerms
  | KitTerms
  /** Crews of one group work in another region while the order runs. */
  | { kind: 'crewLoan'; group: GroupId; skill: SkillId | null; to: RegionId; crews: Fixed }
  /** Products-exchange: a standing swap of manufactures for crops, each year. */
  | { kind: 'exchange'; between: [RegionId, RegionId]; gives: Quantity[]; receives: Quantity[]; route: PathId[] }
  /** A good is free in these regions; an empty list means everywhere. */
  | { kind: 'freeGood'; good: GoodId; regions: RegionId[] }
  /** The longest assigned week the plan may ask of anyone, in shifts per crew. */
  | { kind: 'workingDay'; maxShifts: Fixed }
  /** How the social product is cut. */
  | { kind: 'socialProduct'; cut: SocialProductCut }
  /** Whether this good may be traded between public and cooperative property. */
  | { kind: 'tradeRule'; good: GoodId; allowed: boolean }
  /** Who holds machine kits from now on, unless a kit order says otherwise. */
  | { kind: 'custodyRule'; custody: Custody }
  /** An inherited claim is ended. */
  | { kind: 'cancelClaim'; claim: ClaimId }
  /** An emergency power is invoked, extended or retired. */
  | { kind: 'power'; power: PowerId; action: 'invoke' | 'extend' | 'retire'; mandate: MandateTerms }
  /** A force is raised, extended or retired. Forces that exist are named by the region of the mandate. */
  | { kind: 'force'; instrument: ForceInstrument; action: 'raise' | 'extend' | 'retire'; mandate: MandateTerms }
  /** Terms offered to the people in a district: they bind every seat. */
  | { kind: 'settlement'; region: RegionId; offer: SettlementOffer }
  /** No collection of any kind in a region; the giver covers the gap. */
  | { kind: 'collectionBan'; region: RegionId }
  /** Relief for a region in flood, famine or pandemic. */
  | { kind: 'relief'; region: RegionId; goods: Quantity[]; mandate: MandateTerms }
  /** A local limit on an ecological stock, stricter than the published one. */
  | { kind: 'ecologyLimit'; stock: StockId; region: RegionId; perYear: Fixed }
  /** What the plan can compute, who can use it, and when offices hand over their data. */
  | { kind: 'planning'; reach: PlanningReach; access: PlanningAccess; handover: { office: OfficeId; dueRound: number }[] }
  /** An office is opened for a named problem, or closed because it is solved. */
  | { kind: 'office'; action: 'open' | 'close'; office: OfficeId | null; region: RegionId; purpose: string }
  /** How the Congress votes. */
  | { kind: 'votingRule'; rule: VotingRule }
  /** A public review of detentions and deaths in a region. */
  | { kind: 'review'; region: RegionId }
  /** The terms on which a region that left may take part again. */
  | { kind: 'returnTerms'; region: RegionId; restoresVote: boolean };

/** One vote a delegation is the federal rule; a Congress may change it. */
export type VotingRule = 'onePerDelegation' | 'byPopulation';

/** An offer to people who followed a band, or suffered by us. */
export type SettlementOffer =
  /** No one who comes home is punished. Broken once, no such offer works here for a plan period. */
  | { kind: 'amnesty' }
  /** Title for those who work the land. */
  | { kind: 'land' }
  /** Seed, tools or homes returned by name. */
  | { kind: 'restitution'; goods: Quantity[] }
  /** Posts on the rota for soldiers released and workers laid off. */
  | { kind: 'posts'; crews: Fixed }
  /** Local language and command, and the right to leave. */
  | { kind: 'nationalConcession' };

/** What a pledge promises. */
export type PledgeThing =
  /** Goods in kind, by a named service. The slot is reserved when the pledge is adopted. */
  | { kind: 'goods'; good: GoodId; amount: Fixed; from: RegionId; to: RegionId; service: ServiceId }
  /** Shifts a week from trained or general crews, in the due round. */
  | { kind: 'shifts'; skill: SkillId | null; shifts: Fixed; to: RegionId }
  /** Seats on a service. */
  | { kind: 'seats'; seats: Fixed; service: ServiceId }
  /** Crews trained by the due round. */
  | { kind: 'training'; skill: SkillId; crews: Fixed; region: RegionId }
  /** The next kit goes to this site. */
  | { kind: 'kit'; kitType: KitTypeId; site: SiteId }
  /** An offer to people in a district. */
  | { kind: 'settlement'; region: RegionId; offer: SettlementOffer };

/** What happens by itself when a pledge is missed. The creditor is always first for the next appeal. */
export type Fallback =
  /** The giver opens a reserve and sends what is missing. */
  | { kind: 'openReserve'; site: SiteId; good: GoodId; amount: Fixed }
  /** The giver works the missing shifts at the recipient's site. */
  | { kind: 'shifts'; shifts: Fixed; to: RegionId }
  /** The next kit goes to the recipient's site. */
  | { kind: 'nextKit'; site: SiteId }
  /** Nothing more than the first appeal at the next Congress. */
  | { kind: 'firstAppeal' };

/** A promise: giver, recipient, what, when, and what if not. */
export interface PledgeTerms {
  /** The delegation that carries it. */
  giver: SeatId;
  /** The delegation it is owed to. Only this one can release it. */
  recipient: SeatId;
  /** What is promised. */
  thing: PledgeThing;
  /** The round by whose end it must have been received. */
  dueRound: number;
  /** What follows by itself if it is missed. */
  fallback: Fallback;
}

/** Something that can be measured at one place. Forecasts and comparisons use these. */
export type Measure =
  /** Meals or other needs missed in the round. */
  | { kind: 'needsMissed'; region: RegionId; good: GoodId }
  /** The longest week in a region, in shifts per crew, unpaid work included. */
  | { kind: 'longestWeek'; region: RegionId }
  /** The amount of a good in a region's stores. */
  | { kind: 'stock'; region: RegionId; good: GoodId }
  /** Output of a good at a site. */
  | { kind: 'output'; site: SiteId; good: GoodId }
  /** Shifts a site needs for its work. */
  | { kind: 'shiftsNeeded'; site: SiteId }
  /** Use of an ecological stock in the plan year so far. */
  | { kind: 'ecology'; stock: StockId };

/** A forecast: a measured change, a place, a deadline and an outcome it promises not to harm. */
export interface ThesisTerms {
  /** What is measured, and where. */
  measure: Measure;
  /** The change it forecasts, against the value when it is frozen. */
  change: Fixed;
  /** The round at whose end it is judged. */
  dueRound: number;
  /** An outcome it promises not to make worse, or null. */
  protects: Measure | null;
  /** The comparable site that serves as the control, or null when there is none. */
  control: SiteId | null;
  /** True for a minority forecast that the order will fail. */
  forecastsFailure: boolean;
}

/** One change to the standing commitments. */
export interface OrderChange {
  /** The order that changes, or null for a new one. */
  order: OrderId | null;
  /** The new terms, or null to end the order. */
  terms: OrderTerms | null;
  /** The delegation that carries it. */
  giver: SeatId;
  /** The delegation it is owed to, or null when it binds or serves all. */
  recipient: SeatId | null;
  /** First round the new terms hold. */
  firstRound: number;
  /** Last round they hold, or null to run on. */
  lastRound: number | null;
}

/** Something an order newly asks of a council. It needs that council's signature. */
export interface Burden {
  /** The delegation whose council must sign. */
  seat: SeatId;
  /** The group that carries it, or null when it is the whole region. */
  group: GroupId | null;
  /** Shifts a week it adds; zero when the burden is in goods. */
  shifts: Fixed;
  /** Goods it gives up. */
  goods: Quantity[];
}

/** The four rows every draft is compared on. */
export type ComparisonRow = 'needsMissed' | 'longestWeek' | 'reserves' | 'carbon';
