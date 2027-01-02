// The static definition of a game. A Scenario is plain data: it never changes
// during play, every peer holds the same copy, and a new scenario or the
// campaign is a new object of this type, not a new type. Every list is indexed
// by its id. A system a scenario does not use has an empty list here.
import type { Length } from './calendar';
import type { Fixed } from './fixed';
import type {
  BandId, CauseId, ClaimId, ForceId, GoodId, GroupId, KitTypeId, LineId, OfficeId, OrderId, PathId, PowerId,
  ProcessId, RegionId, SeatId, ServiceId, SiteId, SkillId, StockId, StretchId, TechniqueId,
} from './ids';
import type {
  BySex, ComparisonRow, ForceInstrument, Governance, MandateTerms, Measure, OrderTerms,
  PlanningAccess, PlanningReach, PowerFunction, Quantity, RotaLine, Sex, SkilledCrews, SocialProductCut, VotingRule,
} from './terms';
import type { MapDef } from './works';

/** A game, whole: the corridor, a later scenario or the campaign. */
export interface Scenario {
  /** Stable name for saves and lobbies, for example 'corridor'. */
  key: string;
  /** Raised when the data changes in a way that breaks old saves. */
  version: number;
  /** The title on the poster. */
  title: string;
  /** Two or three sentences that set the problem. */
  premise: string;
  /** A sitting of 30 to 90 minutes, or the campaign. */
  mode: 'scenario' | 'campaign';
  /** Played alone and on screens of its own (src/places): the menus then offer no room and no lines. */
  alone?: true;
  /** Rounds, years and plan period. */
  length: Length;
  /** Delegations, two to ten. */
  seats: SeatDef[];
  /** Lines a delegation can hold. */
  lines: LineDef[];
  /** Planning regions. */
  regions: RegionDef[];
  /** Complexes, stores, home districts and stations. */
  sites: SiteDef[];
  /** Goods and services counted in kind. */
  goods: GoodDef[];
  /** Ways of making them. */
  processes: ProcessDef[];
  /** Trades that take training. */
  skills: SkillDef[];
  /** Population groups, each with its own week. */
  groups: GroupDef[];
  /** Rail, road, river, sea and air between regions. */
  paths: PathDef[];
  /** The timetable that is running when the game opens. */
  services: ServiceDef[];
  /** Technique cards. */
  techniques: TechniqueDef[];
  /** Sorts of machine kit. */
  kitTypes: KitTypeDef[];
  /** Commitments already standing when the game opens, the unjust ones included. */
  orders: OrderDef[];
  /** Planetary and local ecological stocks with published limits. */
  stocks: StockDef[];
  /** Claims inherited from the old world. */
  claims: ClaimDef[];
  /** Offices that exist when the game opens. */
  offices: OfficeDef[];
  /** Emergency powers that can be invoked or are in force. */
  powers: PowerDef[];
  /** Forces that exist when the game opens. */
  forces: ForceDef[];
  /** Armed bands, with the round each appears. */
  bands: BandDef[];
  /** Causes that are open when the game opens. */
  causes: CauseDef[];
  /** Workers' and institutes' proposals that can arise. */
  proposals: ProposalDef[];
  /** How the social product is cut at the start, or null when the scenario does not ask. */
  socialProduct: SocialProductCut | null;
  /** The planners' own technique at the start. */
  planning: PlanningDef;
  /** When and how the Congress sits. */
  congress: CongressDef;
  /** What everyone wins by, together. */
  win: WinDef;
  /** What ends the game in defeat; any one is enough. */
  defeat: DefeatCondition[];
  /** Numbers that govern the systems. */
  rules: RulesDef;
  /** The ground, the lines in detail and what can be built. Left out in a scenario played without building. */
  map?: MapDef;
  /** Weather and other things that differ from game to game. Left out where every game is the same. */
  conditions?: ConditionDef[];
  /** Grain that nobody here needs: other cities may have it, or a store keeps it. Left out where there is no such choice. */
  spare?: SpareDef;
  /** The one delegation that sets the timetable: when a service runs, what goes first and by which line. Left out, any council on its way may. */
  timetable?: SeatId;
}

/**
 * What may be done with a good beyond what the people of the scenario eat. Cities that no delegation speaks for fetch it
 * with their own gangs and wagons; or it is kept in a store for a bad round.
 */
export interface SpareDef {
  /** The good. */
  good: GoodId;
  /** The site where it lies. Its delegation decides. */
  from: SiteId;
  /** The line by which other cities fetch it. It takes the slots that the trains of the scenario leave over. */
  path: PathId;
  /** How much they need by the end of the game. */
  need: Fixed;
  /** What stands in the plan when nobody chooses: loads sent on in a round, and how far the store is kept filled. */
  opening: { cities: Fixed; store: Fixed };
  /** People whom one load feeds for a year. */
  peoplePerLoad: number;
  /** The store: where, the train that goes there, and how much it holds. It opens by itself when a kitchen would stand without. */
  store: { site: SiteId; service: ServiceId; holds: Fixed };
  /** Where the figures are from. */
  source: string;
}

/**
 * Something that comes in some games and not in others, and is forecast. Its steps run from the mildest to the worst.
 * Until it comes nobody knows which it will be, and nothing in the state says: only the likelihoods are kept.
 */
export interface ConditionDef {
  /** Stable name for code and saves. */
  key: string;
  /** What people call it. */
  name: string;
  /** Rounds of the year in which it may come, from 1. */
  season: number[];
  /** The first round of the game, from 0, in which it may come, so that it is always forecast. */
  firstRound: number;
  /** Whether it is known when its round opens, so that the round can still be changed, or only when the round has been worked. */
  known: 'opening' | 'close';
  /** At least two, from the mildest to the worst. The weights are thousandths and add up to one. */
  steps: { key: string; name: string; weight: Fixed; effects: ConditionEffect[] }[];
  /** What can be done before it comes, in words for a player. */
  prepare: string[];
  /** What can be done after it. */
  repair: string;
  /** Where the facts come from, or that they are the scenario's own. */
  source: string;
}

/** What a step of a condition does in its round. */
export type ConditionEffect =
  /** So many runs more of a loss, wherever that loss goes on, in or out of its season. */
  | { kind: 'loss'; process: ProcessId; more: Fixed }
  /** A work moves only this share of its loads, at sites where the named loss still goes on. */
  | { kind: 'slowsLoading'; process: ProcessId; to: Fixed; while: ProcessId }
  /** A process draws this many times as much on a stock. */
  | { kind: 'draw'; process: ProcessId; stock: StockId; times: Fixed }
  /** A crop gives this many times as much of a good as in an ordinary year. Counted in the round it is brought in. */
  | { kind: 'yield'; process: ProcessId; good: GoodId; times: Fixed }
  /** What stands on the ground does this many times as much for a stock. */
  | { kind: 'recharge'; stock: StockId; times: Fixed }
  /** Nothing may enter a stretch between two moments of the round, counted in clock.progress. */
  | { kind: 'closes'; stretch: StretchId; from: number; until: number }
  /** A stretch loses freight slots until it has been repaired. */
  | { kind: 'damages'; stretch: StretchId; slots: Fixed };

/** A place on the maps, in whole numbers so that every peer agrees. */
export interface MapPoint {
  /** Metres east of the district's origin. */
  x: number;
  /** Metres north of the district's origin. */
  y: number;
}

/** A place on the globe. */
export interface GlobePoint {
  /** Latitude in ten-thousandths of a degree, north positive. */
  latE4: number;
  /** Longitude in ten-thousandths of a degree, east positive. */
  lonE4: number;
}

/** A delegation to the Congress. */
export interface SeatDef {
  /** Its index. */
  id: SeatId;
  /** Stable name for code and saves. */
  key: string;
  /** Name on the sheet, for example 'Punjab'. */
  name: string;
  /** Regions it leads. */
  regions: RegionId[];
  /** The line it opens with if the player picks none, and its bot's line. */
  openingLine: LineId;
  /** The one thing it has that the others need. */
  gives: string;
  /** The one contradiction no transfer can solve. */
  contradiction: string;
  /** Something it can achieve early. */
  earlySuccess: string;
  /**
   * What the first year holds, one entry for each round: the fact, then what it means. Shown before a game starts, and for
   * display only: no rule reads it.
   */
  firstYear?: readonly (readonly [fact: string, detail: string])[];
  /** What the camera opens on: the first decision. */
  firstSite: SiteId;
}

/** A line: a public argument, with no bonus and no penalty. */
export interface LineDef {
  /** Its index. */
  id: LineId;
  /** Stable name for code and saves. */
  key: string;
  /** Named by its argument, never by a person. */
  name: string;
  /** The argument in a sentence or two. */
  argument: string;
  /** What its bot says when it argues its case. */
  bestArgument: string;
  /** What would change its mind. */
  changesMindWhen: string;
  /** What it argues for when a kit is on the table. */
  onKits: string;
  /** The comparison row it opens with. */
  view: ComparisonRow;
  /** The order in which its bot breaks a tie, after needs and signed obligations. */
  tieBreak: ComparisonRow[];
  /** Forecasts it suggests, as starting points for a thesis. */
  theses: ThesisTemplate[];
}

/** A forecast a line suggests before anyone has filled in the place. */
export interface ThesisTemplate {
  /** The claim in one sentence. */
  text: string;
  /** What it would measure. */
  measures: Measure['kind'];
  /** What it promises not to harm, or null. */
  protects: Measure['kind'] | null;
}

/** A planning region. */
export interface RegionDef {
  /** Its index. */
  id: RegionId;
  /** Stable name for code and saves. */
  key: string;
  /** Name on the map. */
  name: string;
  /** The delegation that leads it when the game opens. */
  seat: SeatId;
  /** What the old world did with it. */
  inheritance: 'formerCore' | 'drained' | 'mixed';
  /** Nationalities with a question of their own; empty when the scenario raises none. */
  nationalities: string[];
  /** Who holds the land, in shares that add up to one. */
  tenure: { form: 'public' | 'cooperative' | 'smallholder' | 'unsettled'; share: Fixed }[];
  /** Ecological stocks that belong to its watershed or soil. */
  localStocks: StockId[];
  /** Place in the district diorama. */
  at: MapPoint;
  /** Place on the globe, or null for an invented corridor. */
  globe: GlobePoint | null;
}

/** What a site is, for the map and the rules. */
export type SiteKind =
  | 'farm' | 'store' | 'homes' | 'kitchen' | 'school' | 'clinic' | 'creche' | 'port' | 'yard' | 'works'
  | 'mine' | 'power' | 'waterworks' | 'restoration' | 'institute' | 'office' | 'repairShop';

/** Goods held back from ordinary use. */
export interface ReserveDef {
  /** The good held back. */
  good: GoodId;
  /** How much. */
  amount: Fixed;
  /** Seed for sowing, a store for emergencies, or a working stock. */
  purpose: 'seed' | 'emergency' | 'working';
}

/** A complex, store, home district or station. */
export interface SiteDef {
  /** Its index. */
  id: SiteId;
  /** Stable name for code and saves. */
  key: string;
  /** Name on the map. */
  name: string;
  /** The region it stands in. */
  region: RegionId;
  /** What it is. */
  kind: SiteKind;
  /** Work it can do whatever its technique, and how many runs a round. */
  capacity: {
    process: ProcessId; runs: Fixed;
    /** It can be done here and is not in the opening plan. */
    idleAtStart?: boolean;
  }[];
  /** Machine kits it has room for. */
  kitSlots: number;
  /** Techniques that can be in use here; empty when there is no choice. */
  techniques: TechniqueId[];
  /** The technique in use at the start, or null. */
  openingTechnique: TechniqueId | null;
  /** Goods in store at the start. */
  stock: Quantity[];
  /** What of that is held back. */
  reserves: ReserveDef[];
  /** How it is run at the start. */
  governance: Governance;
  /** Place in the district diorama. */
  at: MapPoint;
}

/** The eight sectors goods fold into when the sheet is full. */
export type Sector =
  | 'energy' | 'extraction' | 'basicIndustry' | 'machineBuilding' | 'land' | 'water' | 'consumption' | 'services';

/** A good or service counted in kind. */
export interface GoodDef {
  /** Its index. */
  id: GoodId;
  /** Stable name for code and saves. */
  key: string;
  /** Name on the sheet. */
  name: string;
  /** What one whole unit is. */
  unit: string;
  /** The word an amount is counted in on screen, for one: 'load', 'share'. For display only: no rule reads it. Left out, amounts print with the name alone. */
  short?: string;
  /** Its sector. */
  sector: Sector;
  /** Kept in store, or gone at the end of the round like a seat on a train. */
  lasts: 'stored' | 'round';
  /** Made by a process, or counted off the timetable or off the trained crews. */
  source: 'process' | 'freightSlots' | 'passengerSeats' | 'trainedShifts';
  /** One of the rows on screen. */
  onSheet: boolean;
  /** Free from the first day, out of the common fund. */
  freeAtStart: boolean;
  /** A basic means of production, which widens restoration's second road if traded. */
  meansOfProduction: boolean;
  /** May be traded between public and cooperative property when the game opens. */
  tradedAtStart: boolean;
}

/** Shifts a process needs each week of the round, for one run. */
export interface ShiftNeed {
  /** On the public rota, or unpaid in the home. */
  kind: 'assigned' | 'household';
  /** The trade it takes, or null for any crew. */
  skill: SkillId | null;
  /** Shifts a week. */
  shifts: Fixed;
}

/** What a process does to an ecological stock. Never converted into hours. */
export interface EcologyLine {
  /** The stock. */
  stock: StockId;
  /** Change per run: positive adds to it, negative draws it down. */
  amount: Fixed;
}

/** One way of turning inputs and shifts into outputs. All amounts are for one run. */
export interface ProcessDef {
  /** Its index. */
  id: ProcessId;
  /** Stable name for code and saves. */
  key: string;
  /** Name on the chain view. */
  name: string;
  /**
   * 'work' is chosen. 'household' is unpaid work that covers what 'work' leaves
   * over. 'loss' happens by itself while its technique is in use, before
   * anything else is served.
   */
  kind: 'work' | 'household' | 'loss';
  /** Goods used, from unreserved stocks in the site's region. A good that lasts one round must arrive in that round. */
  inputs: Quantity[];
  /** Goods made. Stored goods post at the start of the next round; goods that last a round are used in it. */
  outputs: Quantity[];
  /** Shifts a week, for each round the run takes. */
  shifts: ShiftNeed[];
  /** Effects on ecological stocks. */
  ecology: EcologyLine[];
  /** Rounds of the year in which a run may start; empty for all. */
  season: number[];
  /** Rounds a run takes. */
  takes: number;
  /** Crews that finish training by one run. */
  trains: SkilledCrews[];
  /** What a player should know that the rows do not say, or ''. */
  note: string;
  /**
   * Whether it may take the seed reserve of its inputs. Left out, the sim works it
   * out: a process sows when what it makes leads, through stores, back to its input.
   */
  sows?: boolean;
  /** Whether it sows from the seed reserve and nothing else. Seed drawn for something else is then not sown. */
  seedOnly?: boolean;
  /** Wagon loads one run puts on trains or takes off them. Where a region has such work, its trains wait for these hands. */
  loads?: Fixed;
  /**
   * Work that others count on, by a name that goes for all ways of doing it. A week that is short because this
   * was left undone is not a week cut: see 'groupWeekCut'.
   */
  owed?: string;
}

/** A trade that takes training. */
export interface SkillDef {
  /** Its index. */
  id: SkillId;
  /** Stable name for code and saves. */
  key: string;
  /** Name on the rota. */
  name: string;
  /** The row on the sheet that counts its shifts, or null. */
  good: GoodId | null;
  /** Shifts a week one trained crew can give. */
  shiftsPerCrew: Fixed;
}

/** A population group with its own week. */
export interface GroupDef {
  /** Its index. */
  id: GroupId;
  /** Stable name for code and saves. */
  key: string;
  /** Name on the rota. */
  name: string;
  /** Where it lives. */
  region: RegionId;
  /** Adults, counted in crews. */
  crews: BySex<Fixed>;
  /** People who do not work: children, the old, the sick. Counted in crews' worth of people. */
  dependants: Fixed;
  /** Trained crews among them. */
  skills: SkilledCrews[];
  /** The opening week, paid and unpaid, line by line. */
  week: RotaLine[];
  /** What it needs each round, and the published floor below which it goes hungry or without. */
  needs: { good: GoodId; perRound: Fixed; floor: Fixed }[];
  /** Nationality, caste or other division the scenario tracks, or null. */
  division: string | null;
  /** How far it can reach basic services: one is full access. */
  access: { good: GoodId; share: Fixed }[];
  /**
   * For people who come for the season: the rounds of the year (from 1) in which they are here, the home they come
   * from, the service that brings them and the seats it takes. Crews without a seat stay away. Left out for residents.
   */
  comes?: {
    rounds: number[]; from: string; service: ServiceId; seats: Fixed;
    /** Crews there is a roof for at the opening. Housing makes room for more; the rest stay at home. Left out when there is room for all. */
    sheltered?: Fixed;
  };
}

/** A stretch of rail, road, river, sea or air. */
export interface PathDef {
  /** Its index. */
  id: PathId;
  /** Stable name for code and saves. */
  key: string;
  /** Name on the timetable. */
  name: string;
  /** What runs on it. */
  kind: 'rail' | 'road' | 'river' | 'sea' | 'air';
  /** The two regions it joins. */
  ends: [RegionId, RegionId];
  /** Wagon loads it can carry in a round, all services together. */
  freightSlots: Fixed;
  /** Seats it can carry in a round, all services together. */
  passengerSeats: Fixed;
  /** Effect on ecological stocks of each freight slot used. */
  ecologyPerSlot: EcologyLine[];
}

/** A train, ship or convoy in the timetable. What it carries arrives in the round and can be used from the next. */
export interface ServiceDef {
  /** Its index. */
  id: ServiceId;
  /** Stable name for code and saves. */
  key: string;
  /** Name on the timetable. */
  name: string;
  /** Paths in the order it runs them. */
  route: PathId[];
  /** Where it starts. */
  from: RegionId;
  /** Where it ends. */
  to: RegionId;
  /** Its unloading window, an index into rules.windows. */
  window: number;
  /** Freight slots it takes on each path of its route. */
  freightSlots: Fixed;
  /** Passenger seats it takes on each path of its route. */
  passengerSeats: Fixed;
  /** Goes first when two services share a path and a window. The other's last wagon waits a round. */
  priority: boolean;
  /** Rolling stock that stands spare when the game opens. A council can put it on the line. */
  idleAtStart?: boolean;
}

/** A sort of machine kit. */
export interface KitTypeDef {
  /** Its index. */
  id: KitTypeId;
  /** Stable name for code and saves. */
  key: string;
  /** Name on the map. */
  name: string;
  /** The good that counts kits of this sort in store. */
  good: GoodId;
  /** Freight slots one kit takes. */
  freightSlots: Fixed;
}

/** The answers a Congress can give on technique. */
export type TechniqueAnswer = 'concentrate' | 'spread' | 'holdOutput' | 'holdTechnique';

/** A technique card: nine rows, each a physical count or a named holder, never a score. */
export interface TechniqueDef {
  /** Its index. */
  id: TechniqueId;
  /** Stable name for code and saves. */
  key: string;
  /** Title of the card. */
  name: string;
  /** Processes the site can run while it is in use, with runs a round. */
  processes: { process: ProcessId; runs: Fixed }[];
  /** Which answer it stands for, or null for what is already there. */
  answer: TechniqueAnswer | null;
  /** On the table from the start; otherwise an institute or a proposal must open it. */
  open: boolean;
  /** Row 1. What it makes, and for whom. */
  makes: { goods: GoodId[]; forRegions: RegionId[]; need: string };
  /** Row 2. Hours returned: shifts a week saved, then what it costs to build, staff, train and repair. */
  hours: { saved: Fixed; build: Fixed; staff: Fixed; train: Fixed; repair: Fixed };
  /** Row 3. Whose week falls or rises, in total shifts for those crews. */
  weeks: { group: GroupId; sex: Sex; change: Fixed }[];
  /** Row 3. What it does to the pace of the work. */
  pace: 'slower' | 'same' | 'faster';
  /** Row 4. Kits it takes; null kit type when it takes none. */
  kits: { kitType: KitTypeId | null; count: number };
  /** Row 4. Energy it uses in a round, as goods. */
  energy: Quantity[];
  /** Row 5. How long a new crew takes to master it. */
  mastery: MasteryDef;
  /** Row 6. Crews that can run it, and the site that trains the next. */
  operators: { crews: SkilledCrews[]; trainedAt: SiteId | null };
  /** Row 7. Where parts are made or stocked, who holds the drawings, and who alone can stop it. */
  upkeep: { partsAt: SiteId | null; drawingsHeldBy: SeatId | null; canStopIt: SeatId[] };
  /** Row 8. Soil, water and carbon per round, kept as separate rows. */
  ecology: EcologyLine[];
  /** Row 8. Materials it uses up in a round. */
  materials: Quantity[];
  /** Row 9. Whether the crew can change the process. */
  crewMayChange: boolean;
  /** What fitting it takes, or null when nothing has to be fitted. */
  fitting: FittingDef | null;
}

/** The mastery gap: a kit runs below its rated output until trained crews close it. Time alone does not. */
export interface MasteryDef {
  /** Share of rated output on the first day. */
  startRate: Fixed;
  /** Rounds that trained crews must work it to reach the rated output. */
  rounds: number;
  /** Crews that must be there in those rounds. */
  crews: SkilledCrews[];
  /** A fitter who came with the kit counts as those crews for the first round. */
  fitterTeaches: boolean;
}

/** What it takes to fit a kit. */
export interface FittingDef {
  /** Shifts a week by trained crews, in the fitting round. */
  shifts: ShiftNeed[];
  /** Seats the fitter needs to get there. */
  seats: Fixed;
  /** Rounds of delay when drawings are sent and a local crew is trained instead. */
  drawingsDelay: number;
}

/** A commitment that stands when the game opens. */
export interface OrderDef {
  /** Its id in play; opening orders take the first numbers. */
  id: OrderId;
  /** Title on the timetable. */
  title: string;
  /** The delegation that carries it. */
  giver: SeatId;
  /** The delegation it is owed to, or null when it serves all. */
  recipient: SeatId | null;
  /** What it commits them to. */
  terms: OrderTerms;
  /** On what footing it stands. */
  basis: OrderBasis;
  /** First round it holds. */
  firstRound: number;
  /** Last round it holds, or null to run on. */
  lastRound: number | null;
  /** The inherited claim it still serves, or null. */
  claim: ClaimId | null;
}

/** Compulsory orders are what the game is about ending. */
export type OrderBasis = 'compulsory' | 'emergency' | 'voluntary' | 'pledged' | 'adopted';

/** A planetary or local ecological stock. */
export interface StockDef {
  /** Its index. */
  id: StockId;
  /** Stable name for code and saves. */
  key: string;
  /** Name on the sheet. */
  name: string;
  /** What one whole unit is. */
  unit: string;
  /** Regions that share it; empty for the whole planet. */
  regions: RegionId[];
  /** A budget starts again every plan year; a level carries on. */
  counts: 'yearlyBudget' | 'level';
  /** Its level when the game opens. */
  opening: Fixed;
  /** The published limit. */
  limit: Fixed;
  /** On which side of the limit the danger lies. */
  dangerIs: 'above' | 'below';
  /** The published threshold that cannot be uncrossed, or null when there is none. */
  irreversible: Fixed | null;
  /** What it recovers by itself in a round. */
  recovery: Fixed;
  /** Counted by final use, so that importing hides nothing. */
  byFinalUse: boolean;
  /** For a level: by how much it moved in a year before the game opened, and where that is from. The end of the game is held against it. */
  before?: { perYear: Fixed; source: string };
  /** Where the limit is published, or 'invented' in an invented place. */
  source: string;
}

/** A claim one region inherited on another. */
export interface ClaimDef {
  /** Its index. */
  id: ClaimId;
  /** What it is called in the minutes. */
  name: string;
  /** The region that used to pay. */
  from: RegionId;
  /** The region that used to draw. */
  to: RegionId;
  /** What was drawn in a plan year. */
  perYear: Quantity[];
  /** Whether the revolution has already ended the right to it. A schedule may still serve it. */
  endedAtStart: boolean;
}

/** An office with a named problem to solve. */
export interface OfficeDef {
  /** Its id in play; opening offices take the first numbers. */
  id: OfficeId;
  /** Its name. */
  name: string;
  /** Where it sits. */
  region: RegionId;
  /** The problem it exists for. */
  purpose: string;
  /** What it does to people, by function; empty for plain administration. */
  functions: PowerFunction[];
  /** Whether a council can recall it. */
  recallable: boolean;
  /** Crews that staff it. */
  crews: Fixed;
  /** A band it warns and supplies, or null. Hidden from the reported state. */
  shelters: BandId | null;
}

/** An emergency power: it works at once and has a delayed cost. */
export interface PowerDef {
  /** Its id in play. */
  id: PowerId;
  /** Its name. */
  name: string;
  /** What it does to people, by function. */
  functions: PowerFunction[];
  /** What it costs later, in one sentence. */
  delayedCost: string;
  /** Coercive reach it adds until it is retired. */
  coerciveReach: Fixed;
  /** Its mandate if it is in force when the game opens, else null. */
  openingMandate: MandateTerms | null;
}

/** A force that exists when the game opens. */
export interface ForceDef {
  /** Its id in play. */
  id: ForceId;
  /** Its name. */
  name: string;
  /** Militia, standing or relief. */
  instrument: ForceInstrument;
  /** The delegation whose council commands it, or null for the Congress. */
  commandedBy: SeatId | null;
  /** Its mandate. */
  mandate: MandateTerms;
}

/** Why people follow a band. */
export type CauseKind =
  | 'seedTaken' | 'landUnsettled' | 'crewsLaidOff' | 'kinDetained' | 'nationalGrievance' | 'shelteringOffice'
  | 'blackMarket' | 'reliefTakenFrom';

/** A cause that is open when the game opens. */
export interface CauseDef {
  /** Its id in play. */
  id: CauseId;
  /** What sort of cause it is. */
  kind: CauseKind;
  /** Where it is felt. */
  region: RegionId;
  /** One line that says who did what, and when. */
  text: string;
  /** People already following a band for it. */
  followers: Fixed;
  /** The band they follow, or null when none has formed. */
  band: BandId | null;
}

/** An armed restorationist band. */
export interface BandDef {
  /** Its id in play. */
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
  /** Officers, owners and paid men. They do not replace themselves. */
  core: Fixed;
  /** The round it appears. */
  firstRound: number;
}

/** A proposal to change one row of a technique, from the site's worst row, by a fixed rule. */
export interface ProposalDef {
  /** Stable name for code and saves. */
  key: string;
  /** The site it can come from. */
  site: SiteId;
  /** Workers on the floor, or an institute. */
  from: 'workers' | 'institute';
  /** The proposal in their words. */
  text: string;
  /** What brings it up. */
  when: { kind: 'wagonWaits'; service: ServiceId } | { kind: 'worstRow' };
  /** Shifts a week it costs to carry out. */
  shifts: Fixed;
  /** What it changes. */
  effect:
    | { kind: 'clearsWaitingWagon'; service: ServiceId }
    | { kind: 'shiftsPerRun'; process: ProcessId; change: Fixed }
    | { kind: 'partsMadeHere'; technique: TechniqueId }
    | { kind: 'opensTechnique'; technique: TechniqueId };
}

/** The planners' own technique: reach and access come apart. */
export interface PlanningDef {
  /** What the plan can compute. */
  reach: PlanningReach;
  /** Who can use it. */
  access: PlanningAccess;
  /** Fixed number of tracing passes the planner makes. Never 'until converged'. */
  passes: number;
  /** Rounds the reports lag behind. */
  reportLag: number;
  /** How far reports may lean towards what the centre asked, as a share. */
  reportLean: Fixed;
}

/** When and how the Congress sits. */
export interface CongressDef {
  /** The plan year of the first session. */
  firstYear: number;
  /** Plan years between sessions. */
  everyYears: number;
  /** It sits just before this round of the year is dispatched. */
  beforeRound: number;
  /** Sessions in the game, or null for no end. */
  sessions: number | null;
  /** How votes count at the start. */
  votingRule: VotingRule;
  /** Alternatives any seat may sponsor beside the affected council's draft. */
  alternatives: number;
  /** Amendments each seat may attach in a session. */
  amendmentsPerSeat: number;
  /** Forecasts each seat may attach to an adopted order. */
  thesesPerSeat: number;
}

/** When the winning conditions must hold. */
export interface WinDef {
  /** In every round of these plan years, or through this many whole plan periods on end. */
  through: { kind: 'years'; years: number[] } | { kind: 'planPeriods'; count: number };
  /** All of them must hold. */
  conditions: WinCondition[];
}

/** One thing everyone wins by. The opening population is the denominator throughout. */
export type WinCondition =
  /** Every group is served its whole need of this good; it need not be free. */
  | { kind: 'needMet'; good: GoodId }
  /** These goods are free everywhere. */
  | { kind: 'goodsFree'; goods: GoodId[] }
  /** A reserve is whole when it is wanted, for example seed at sowing. */
  | { kind: 'reserveKept'; site: SiteId; good: GoodId; amount: Fixed }
  /** By the last round other cities have had what they need: Scenario.spare. */
  | { kind: 'othersFed' }
  /** These stocks are inside their published limits. */
  | { kind: 'insideLimits'; stocks: StockId[] }
  /** The longest combined week of any crews is this many shifts shorter than at the start, and no one's is longer. */
  | { kind: 'longestWeekCut'; shifts: Fixed }
  /**
   * The combined week of at least one of these named crews is this many shifts shorter than at the opening. More than
   * one is named so that a gain at either end of the line counts. In the last round no one's week may have grown past the
   * average of the opening weeks, nor at all where it opened above that average or where nobodyWorse is set: weeksOver in
   * opening.ts names who breaks it.
   */
  | { kind: 'groupWeekCut'; groups: { group: GroupId; sex: Sex }[]; shifts: Fixed; /** In the last round nobody at all may work more than at the opening. */ nobodyWorse?: boolean }
  /** Paid and unpaid work per adult per day, at most, in every group. */
  | { kind: 'hoursPerDay'; hours: Fixed }
  /** Every delivery runs on its giver's word. */
  | { kind: 'deliveriesVoluntary' }
  /** No emergency order is used. */
  | { kind: 'noEmergencyOrders' }
  /** Access to basic services is equal within and across regions. */
  | { kind: 'equalAccess'; goods: GoodId[] }
  /** No compulsory power over persons remains under any name. */
  | { kind: 'noPowerOverPersons' }
  /** No armed body stands apart from the people, and no security office is outside council recall. */
  | { kind: 'noArmedBodyApart' }
  /** Administration is done in turn, by recallable people on a worker's wage. */
  | { kind: 'administrationInTurn' }
  /** A district is won, not only cleared. */
  | { kind: 'districtWon'; region: RegionId }
  /** A region is never this many rounds on end below its floor. */
  | { kind: 'neverBelowFloor'; region: RegionId; rounds: number };

/** One way the game ends in defeat. */
export type DefeatCondition =
  /** A published, irreversible threshold is crossed. */
  | { kind: 'irreversibleThreshold' }
  /** Restored control holds a majority of founding seats and provisions over this share of the opening population. */
  | { kind: 'restoration'; populationShare: Fixed; planPeriods: number }
  /** Fewer than this share of founding seats take part for so long, despite an offer to reconvene. */
  | { kind: 'commonPlanLost'; seatShare: Fixed; planPeriods: number }
  /** The years ran out and the conditions did not hold. The table may retry from Congress or from year one. */
  | { kind: 'mandateFailed' };

/** Numbers that govern the systems. The campaign and each scenario set their own. */
export interface RulesDef {
  /** People in one crew. */
  crewSize: number;
  /** Hours in one shift. */
  shiftHours: Fixed;
  /** Names of the unloading windows, in the order of the day. */
  windows: string[];
  /** Rounds a preview replays. */
  previewRounds: number;
  /** Rounds on end below a floor before relief opens. */
  famineAfterRounds: number;
  /** Adequate rounds, seed restored, before relief ends. */
  famineEndsAfterRounds: number;
  /** Surveyed rounds above the mark before a damaged intake reopens. */
  breakdownEndsAfterRounds: number;
  /** Followers each open cause adds in a round. */
  followersPerCause: Fixed;
  /** Rounds over which a remedied cause sends its followers home. */
  followersLeaveOver: number;
  /** Rounds without supply before a column must withdraw. */
  columnStarvesAfter: number;
  /** Rounds the four tests must hold before a district is won. */
  districtWonAfter: number;
  /** Coercive reach of one standing force until it is retired. */
  standingForceReach: Fixed;
  /** Part of a column that may join the harvest. */
  columnWorkShare: Fixed;
}

