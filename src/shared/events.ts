// What happened in a step. The ui, the renderer and the audio feed on these;
// none of them changes the world. An event says enough to be shown without
// looking back at the state before it.
import type { CommandType, RefusalReason } from './commands';
import type { Fixed } from './fixed';
import type {
  AccusedId, AmendmentId, AppealId, BandId, BuildingId, CauseId, ColumnId, CrisisId, DraftId, ForceId, GoodId, GroupId, KitId,
  LineId, OrderId, PathId, PledgeId, PowerId, ProcessId, ProjectId, ProposalId, ReceiptId, RegionId, SeatId, ServiceId,
  SiteId, StockId, StretchId, TechniqueId, ThesisId, TrackId,
} from './ids';
import type { CongressStage, DistrictState, EndState, HarvestRecord, Phase, Ruling } from './state';
import type { CauseKind } from './scenario';
import type { SettlementOffer } from './terms';
import type { StallReason, WorkWhat } from './works';

/** One thing that happened. Events of a step come in the order they happened. */
export type SimEvent =
  // The clock.
  /** A dispatch round has been worked and the next is open. */
  | { type: 'roundAdvanced'; round: number; year: number; roundOfYear: number }
  /** The game moved between revision, dispatch, Congress and the end. */
  | { type: 'phaseChanged'; phase: Phase; stage: number }
  /** The shared speed changed. */
  | { type: 'speedChanged'; speed: number; by: SeatId }
  /** A seat is ready, or no longer. */
  | { type: 'readyChanged'; seat: SeatId; ready: boolean }
  /** A command was refused and changed nothing. */
  | { type: 'commandRefused'; seat: SeatId; command: CommandType; reason: RefusalReason }
  /** A seat passed to a player or a bot. */
  | { type: 'controlChanged'; seat: SeatId; control: 'player' | 'bot' | 'botHolding' }

  // Work, freight and need.
  /** A process ran. */
  | { type: 'worked'; site: SiteId; process: ProcessId; runs: Fixed }
  /** A site stood idle for want of something: with 'inputs', of which good, and in which building when it was one that a player put up. */
  | { type: 'stoodIdle'; site: SiteId; process: ProcessId; want: 'crew' | 'inputs' | 'slots' | 'mastery'; good?: GoodId; building?: BuildingId }
  /** A shipment left. */
  | { type: 'dispatched'; receipt: ReceiptId; good: GoodId; amount: Fixed; service: ServiceId }
  /** All that was ordered arrived. */
  | { type: 'deliveryMade'; receipt: ReceiptId; order: OrderId | null; good: GoodId; amount: Fixed; to: RegionId }
  /** Less arrived than was ordered. */
  | { type: 'deliveryMissed'; receipt: ReceiptId; order: OrderId | null; good: GoodId; short: Fixed; to: RegionId }
  /** Sender and user entered different amounts. */
  | { type: 'receiptMismatch'; receipt: ReceiptId; sent: Fixed; received: Fixed; gap: Fixed }
  /** What waited has arrived after all. */
  | { type: 'lateArrival'; receipt: ReceiptId; amount: Fixed }
  /** A work team found out where a gap came from. */
  | { type: 'gapExplained'; receipt: ReceiptId; finding: 'waitingWagon' | 'spoiled' | 'misreported' | 'diverted' | 'raided' }
  /** A group went without. */
  | { type: 'shortage'; group: GroupId; region: RegionId; good: GoodId; short: Fixed }
  /** Stock was lost: damp, rot, leakage. */
  | { type: 'stockLost'; site: SiteId; good: GoodId; amount: Fixed }
  /** A reserve was opened. */
  | { type: 'reserveOpened'; site: SiteId; good: GoodId; amount: Fixed; purpose: 'seed' | 'emergency' | 'working' }
  /** The longest combined week changed. */
  | { type: 'longestWeekChanged'; group: GroupId; sex: 'women' | 'men'; perCrew: Fixed; before: Fixed }
  /** An ecological stock left its limit or came back inside. */
  | { type: 'limitCrossed'; stock: StockId; inside: boolean }

  // Building. Sent only in scenarios with a map.
  /** A project was marked out on the ground or the line. */
  | { type: 'projectPlaced'; project: ProjectId; site: SiteId; seat: SeatId; what: WorkWhat }
  /** Work began, or went on after a pause. */
  | { type: 'constructionStarted'; project: ProjectId; site: SiteId }
  /** The next stage of a project was reached. */
  | { type: 'constructionStage'; project: ProjectId; site: SiteId; stage: number }
  /** Goods were brought to a project. */
  | { type: 'goodsDelivered'; project: ProjectId; site: SiteId; good: GoodId; amount: Fixed }
  /** A project came to a stand, or stands for a new reason. */
  | { type: 'constructionStalled'; project: ProjectId; site: SiteId; reason: StallReason }
  /** Its council paused it. */
  | { type: 'constructionPaused'; project: ProjectId; site: SiteId }
  /** A project was finished. What it made is named; all three are null for a demolition. */
  | { type: 'constructionCompleted'; project: ProjectId; site: SiteId; building: BuildingId | null; track: TrackId | null; stretch: StretchId | null }
  /** A project was given up. */
  | { type: 'projectCancelled'; project: ProjectId; site: SiteId }
  /** A building was opened for a use, or shut with null. */
  | { type: 'buildingUse'; building: BuildingId; site: SiteId; use: number | null }
  /** A delegation was asked for what a project needs. */
  | { type: 'goodsAsked'; project: ProjectId; by: SeatId; seat: SeatId; good: GoodId; amount: Fixed }
  /** Crews came to a place of work: to a project, or to a district for the season. */
  | { type: 'crewArrived'; group: GroupId; crews: Fixed; site: SiteId; project: ProjectId | null }
  /** The likelihoods of a condition have narrowed: read WorldState.conditions. */
  | { type: 'forecastNarrowed'; condition: number; round: number }
  /** A condition has come, as this step of it. */
  | { type: 'conditionCame'; condition: number; round: number; step: number }
  /** A crop was brought in. The same record is added to WorldState.harvests. */
  | { type: 'harvested'; harvest: HarvestRecord }
  /** Other cities fetched grain. `total` is all they have had since the opening. */
  | { type: 'sentOn'; amount: Fixed; total: Fixed }
  /** Grain went into the store that keeps it. */
  | { type: 'putAway'; site: SiteId; good: GoodId; amount: Fixed }
  /** A stretch was damaged and has fewer slots until it is repaired. */
  | { type: 'stretchDamaged'; stretch: StretchId; slots: Fixed }
  /** Gangs have repaired a stretch. */
  | { type: 'stretchRepaired'; stretch: StretchId }
  /** A path can carry more or less than before, and this stretch sets it. */
  | { type: 'pathCapacity'; path: PathId; slots: Fixed; tightest: StretchId }

  // Trains, as the round runs. The books are still written when the round closes.
  /** A train left with this much on it. */
  | { type: 'trainDeparted'; service: ServiceId; region: RegionId; freight: Fixed; seats: Fixed }
  /** A train stands at a signal: behind another, or because the path is closed when behind is null. */
  | { type: 'trainHeld'; service: ServiceId; path: PathId; stretch: StretchId | null; behind: ServiceId | null }
  /** A train that was held goes on. */
  | { type: 'trainReleased'; service: ServiceId; path: PathId }
  /** A train came in. */
  | { type: 'trainArrived'; service: ServiceId; region: RegionId }
  /** A council sent a service another way. */
  | { type: 'trainRerouted'; service: ServiceId; route: PathId[] }
  /** A delegation asked for a change to a service or took that back, or the keeper of the timetable answered. */
  | { type: 'trainAsk'; service: ServiceId; seat: SeatId; what: 'asked' | 'withdrawn' | 'agreed' | 'refused' }

  // Orders and promises.
  /** Giver and recipient have both signed an order, or a Congress adopted it. */
  | { type: 'orderAdopted'; order: OrderId }
  /** An order has new terms. */
  | { type: 'orderChanged'; order: OrderId; by: SeatId }
  /** An order has ended. */
  | { type: 'orderEnded'; order: OrderId }
  /** A promise was made. */
  | { type: 'pledgeMade'; pledge: PledgeId; giver: SeatId; recipient: SeatId }
  /** A promise was kept, missed, made good or released. */
  | { type: 'pledgeSettled'; pledge: PledgeId; as: 'kept' | 'missed' | 'madeGood' | 'released' }

  // Technique.
  /** A kit left, arrived, was fitted or wore out. */
  | { type: 'kitMoved'; kit: KitId; site: SiteId; status: 'moving' | 'waitingForCrew' | 'fitting' | 'inUse' | 'wornOut' }
  /** A technique came into use. */
  | { type: 'techniqueInUse'; site: SiteId; technique: TechniqueId }
  /** Crews have mastered a technique. */
  | { type: 'mastered'; site: SiteId; technique: TechniqueId }
  /** Crews finished training. */
  | { type: 'crewsTrained'; group: GroupId; crews: Fixed }
  /** A proposal was made, answered or reproduced elsewhere. */
  | { type: 'proposal'; proposal: ProposalId; site: SiteId; what: 'made' | 'accepted' | 'refused' | 'replicated' }

  // Congress.
  /** The session moved to a new stage. */
  | { type: 'congressStage'; session: number; stage: CongressStage }
  /** An appeal was brought. */
  | { type: 'appealBrought'; appeal: AppealId; seat: SeatId }
  /** A draft was tabled. */
  | { type: 'draftTabled'; draft: DraftId; sponsor: SeatId }
  /** An amendment was offered or answered. */
  | { type: 'amendment'; amendment: AmendmentId; draft: DraftId; what: 'offered' | 'accepted' | 'declined'; version: number }
  /** A council signed what a draft asks of it. */
  | { type: 'burdenSigned'; draft: DraftId; version: number; seat: SeatId }
  /** A draft was struck out because a burden was not signed. */
  | { type: 'draftDisqualified'; draft: DraftId; unsigned: SeatId[] }
  /** A ballot was counted. A null winner is carrying on as now. */
  | {
      type: 'voteResult'; ballot: 'draftVote' | 'finalVote'; votes: { seat: SeatId; choice: DraftId | null }[];
      winner: DraftId | null; majority: number;
    }
  /** Nothing passed: standing commitments run and new starts are suspended. */
  | { type: 'carriedOn' }

  // Lines and theses.
  /** A forecast was frozen. */
  | { type: 'thesisFrozen'; thesis: ThesisId; seat: SeatId }
  /** A forecast was judged. */
  | { type: 'thesisJudged'; thesis: ThesisId; seat: SeatId; verdict: 'confirmed' | 'refuted' | 'void' }
  /** A delegation corrected itself in public. */
  | { type: 'thesisCorrected'; thesis: ThesisId; seat: SeatId }
  /** A delegation changed its line. */
  | { type: 'lineChanged'; seat: SeatId; from: LineId; to: LineId }
  /** A good became free, or stopped being so. */
  | { type: 'goodFreed'; good: GoodId; region: RegionId; free: boolean }

  // Powers, force and law.
  /** An emergency power was invoked. */
  | { type: 'powerInvoked'; power: PowerId; region: RegionId; by: SeatId | null }
  /** A power was retired, and the audit found nothing still being done. */
  | { type: 'powerRetired'; power: PowerId; region: RegionId }
  /** A power was retired in name only. */
  | { type: 'powerNotRetired'; power: PowerId; region: RegionId }
  /** A force was raised or disbanded. */
  | { type: 'force'; force: ForceId; what: 'raised' | 'disbanded' }
  /** A column moved, arrived, ran out of supply or went home. */
  | { type: 'column'; column: ColumnId; region: RegionId; what: 'left' | 'arrived' | 'unsupplied' | 'withdrew' }
  /** A band appeared, grew, shrank or dissolved. */
  | { type: 'band'; band: BandId; region: RegionId; what: 'appeared' | 'grew' | 'shrank' | 'dissolved'; followers: Fixed }
  /** A cause was opened or settled. */
  | { type: 'cause'; cause: CauseId; kind: CauseKind; region: RegionId; what: 'opened' | 'settled'; by: SeatId | null }
  /** Supplied strength was compared at a point, and one side holds it. The dead are named on both sides. */
  | { type: 'fight'; region: RegionId; path: PathId | null; band: BandId; column: ColumnId; held: 'band' | 'column'; dead: { ours: number; theirs: number } }
  /** A path was cut or opened. */
  | { type: 'pathChanged'; path: PathId; open: boolean }
  /** A district moved between held, contested, cleared and won. */
  | { type: 'districtChanged'; region: RegionId; state: DistrictState['state'] }
  /** People were captured or accused and wait for a ruling. */
  | { type: 'accused'; accused: AccusedId; region: RegionId }
  /** A ruling was made or repaired. */
  | { type: 'ruled'; accused: AccusedId; ruling: Ruling; repaired: boolean }
  /** An offer was made to people in a district, or broken. */
  | { type: 'settlement'; region: RegionId; offer: SettlementOffer; broken: boolean }

  // Crises and the end.
  /** A crisis opened. */
  | { type: 'crisisOpened'; crisis: CrisisId; kind: 'famine' | 'breakdown' | 'withdrawal' | 'restoration' | 'flood' | 'pandemic'; region: RegionId }
  /** A crisis closed. Its losses stay. */
  | { type: 'crisisClosed'; crisis: CrisisId; region: RegionId }
  /** People died. */
  | { type: 'deaths'; region: RegionId; people: number; cause: 'hunger' | 'fighting' | 'disease' | 'accident' }
  /** A region left the common plan or came back. */
  | { type: 'standingChanged'; region: RegionId; standing: 'member' | 'withdrawn' | 'restored' }
  /** The game is over. */
  | { type: 'gameEnded'; end: EndState };

/** The word that names an event. */
export type SimEventType = SimEvent['type'];
