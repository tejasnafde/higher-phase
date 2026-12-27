// Everything a player or a bot can do, as data. Only commands travel between
// peers, so a command must say all there is to say and must survive JSON.
//
// - A command is applied in the step it arrives in, in seat order and then in
//   the order it was sent. One that is out of place is refused with an event
//   and changes nothing; it never throws.
// - Drafts of a plan stay on the player's machine (PlanDraft below). Adopting
//   a plan means sending its commands.
import type { Fixed } from './fixed';
import type {
  AccusedId, AmendmentId, ColumnId, CrisisId, DraftId, ForceId, GoodId, GroupId, LineId, OfficeId,
  OrderId, PathId, PledgeId, PowerId, ProcessId, ProposalId, ReceiptId, RegionId, SeatId, ServiceId, SiteId, SkillId,
  StockId, TechniqueId, ThesisId,
} from './ids';
import type { AmendmentTerms, AppealState, DraftTerms, PlanLimit, Ruling } from './state';
import type {
  Custody, FittingWay, ForceInstrument, Governance, MandateTerms, OrderTerms, PledgeTerms, RotaLine,
  SettlementOffer, SocialProductCut, SupplyMode, ThesisTerms,
} from './terms';

/** Who sends a command, and for when. */
export interface CommandHeader {
  /** The delegation that acts. The session refuses a command for a seat its sender does not hold. */
  seat: SeatId;
  /** The round the sender was looking at. The sim refuses a command for a round that has gone. */
  round: number;
}

/** Practice: free to change in every plan year. These are what a local draft is made of. */
export type PlanningAct =
  /** Sets a final use in one of the seat's regions, for each round. */
  | { type: 'setFinalUse'; region: RegionId; good: GoodId; perRound: Fixed }
  /** Sets a floor that is served before other uses. */
  | { type: 'setFloor'; region: RegionId; good: GoodId; perRound: Fixed }
  /** Sets a limit, or lifts the one of the same kind and place when remove is true. */
  | { type: 'setLimit'; limit: PlanLimit; remove: boolean }
  /** Sets how much of a good a site holds back. Zero releases it. */
  | { type: 'setReserve'; site: SiteId; good: GoodId; amount: Fixed; purpose: 'seed' | 'emergency' | 'working' }
  /** Sets the runs of a process at a site for each round of the year. */
  | { type: 'setRuns'; site: SiteId; process: ProcessId; byRound: Fixed[] }
  /** Replaces a group's assigned and household lines. Care lines can move between the sexes and not vanish. */
  | { type: 'setRota'; group: GroupId; week: RotaLine[] }
  /** Sends crews of a group to a class. */
  | { type: 'train'; group: GroupId; skill: SkillId; crews: Fixed; site: SiteId }
  /**
   * New terms for a standing order the seat gives or receives. Either may lower it; only the giver may
   * raise it. The author's signature is on the new terms. A giver's signature ends compulsion.
   */
  | { type: 'setOrder'; order: OrderId; terms: OrderTerms }
  /** A new voluntary order from this seat. */
  | { type: 'offerOrder'; title: string; recipient: SeatId | null; terms: OrderTerms; firstRound: number; lastRound: number | null }
  /** Signs the present terms of an order. Signed by giver and recipient, it counts as adopted between them. */
  | { type: 'signOrder'; order: OrderId }
  /** Changes a service in the timetable. */
  | { type: 'setService'; service: ServiceId; runs: boolean; window: number; priority: boolean }
  /** Settles where a kit goes, what for, how it is fitted, who holds it and how it travels. */
  | {
      type: 'setKit'; order: OrderId; site: SiteId; technique: TechniqueId; way: FittingWay; custody: Custody;
      service: ServiceId | null;
    }
  /** Puts a technique into use that needs no kit, or goes back to an older one. */
  | { type: 'setTechnique'; site: SiteId; technique: TechniqueId }
  /** How a complex is run. */
  | { type: 'setGovernance'; site: SiteId; governance: Governance }
  /** The seat's proposal for cutting the social product at home. */
  | { type: 'setSocialProduct'; cut: SocialProductCut }
  /** Makes a good free, or ends that, in the seat's own regions. */
  | { type: 'freeGood'; region: RegionId; good: GoodId; free: boolean };

/** Acts in a session of the Congress. */
export type CongressAct =
  /** Brings an appeal from the floor. Allowed at any time; heard at the next session. */
  | { type: 'appeal'; about: AppealState['about'] }
  /** Tables a draft: the affected council's repair, or an alternative any seat may sponsor. */
  | { type: 'tableDraft'; role: 'repair' | 'alternative'; draft: DraftTerms }
  /** Supports an alternative when several arrive. */
  | { type: 'endorseDraft'; draft: DraftId }
  /** Offers an amendment to a named version of a draft. */
  | { type: 'amend'; draft: DraftId; version: number; amendment: AmendmentTerms }
  /** The sponsor's answer to an amendment. */
  | { type: 'answerAmendment'; amendment: AmendmentId; accept: boolean }
  /** Signs what a draft asks of this seat, in a named version. */
  | { type: 'signBurden'; draft: DraftId; version: number }
  /** A vote. Null is for carrying on as now, or for neither draft in the first ballot. It also counts as ready. */
  | { type: 'vote'; ballot: 'draftVote' | 'finalVote'; choice: DraftId | null };

/** Promises, forecasts and lines. */
export type WordAct =
  /** Makes a promise outside a draft. */
  | { type: 'pledge'; terms: PledgeTerms }
  /** Releases a pledge. Only the creditor can. */
  | { type: 'releasePledge'; pledge: PledgeId }
  /** Registers a forecast on an adopted order. */
  | { type: 'registerThesis'; order: OrderId; terms: ThesisTerms }
  /** Publishes a correction. The first verdict stays; 'saves' names the order it rescues. */
  | { type: 'correctThesis'; thesis: ThesisId; text: string; saves: OrderId | null }
  /** Changes line, in public. Only during a Congress session. */
  | { type: 'changeLine'; line: LineId; reason: string }
  /** Answers a workers' or institute's proposal. */
  | { type: 'answerProposal'; proposal: ProposalId; accept: boolean }
  /** Sends a work team to find the gap between sent and received. Costs one crew shift a week that round. */
  | { type: 'sendWorkTeam'; receipt: ReceiptId; group: GroupId };

/** Force, law and relief. Those that bind other seats go through a draft as an OrderChange. */
export type DefenceAct =
  /** Uses an emergency power under its four terms. It works at once and is minuted. */
  | { type: 'invokePower'; power: PowerId; mandate: MandateTerms }
  /** Gives a power up before its date. */
  | { type: 'retirePower'; power: PowerId }
  /** Raises a force at home: a militia from named groups, or a relief corps. A standing force needs a Congress. */
  | { type: 'raiseForce'; name: string; instrument: ForceInstrument; mandate: MandateTerms; from: { group: GroupId; crews: Fixed }[]; commanders: 'fromTheRanks' | 'oldOfficers' }
  /** Renews a mandate the seat commands. */
  | { type: 'extendMandate'; force: ForceId; endRound: number }
  /** Disbands a force and says where its crews go. Crews without posts become a cause. */
  | { type: 'retireForce'; force: ForceId; posts: { group: GroupId; crews: Fixed }[] }
  /** Sends part of a force out, or on to another region. A null column makes a new one. */
  | { type: 'moveColumn'; force: ForceId; column: ColumnId | null; crews: Fixed; to: RegionId; route: PathId[]; task: 'guard' | 'hold' | 'break' | 'harvest' | 'repair' | 'relief' }
  /** Says how a column eats. */
  | { type: 'setSupply'; column: ColumnId; supply: SupplyMode }
  /** Rules on people captured or accused. */
  | { type: 'rule'; accused: AccusedId; ruling: Ruling }
  /** Repairs a wrong ruling. A death cannot be repaired. */
  | { type: 'repairRuling'; accused: AccusedId; release: boolean; restitute: boolean; exonerate: boolean }
  /** Offers amnesty, land, restitution, posts or a national concession in the seat's own region. */
  | { type: 'offerSettlement'; region: RegionId; offer: SettlementOffer }
  /** Settles a region's own office: closes it, or puts it under recall. */
  | { type: 'settleOffice'; office: OfficeId; open: boolean; recallable: boolean }
  /** Routes relief in a crisis. */
  | { type: 'sendRelief'; crisis: CrisisId; good: GoodId; amount: Fixed; service: ServiceId }
  /** Limits use of a damaged stock upstream, in the seat's own region. */
  | { type: 'limitStock'; stock: StockId; region: RegionId; perYear: Fixed }
  /** A region lawfully leaves the common plan. */
  | { type: 'withdraw'; region: RegionId; reason: string }
  /** A region that left accepts the revised terms and returns. */
  | { type: 'returnToPlan'; region: RegionId; terms: OrderId }
  /** Offers a session to seats that have left. */
  | { type: 'offerReconvene' };

/** The shared clock. */
export type ClockAct =
  /** Ready to leave the stage named in state.clock.stage. When every seat is, the game moves on. */
  | { type: 'ready'; stage: number }
  /** Takes readiness back. */
  | { type: 'notReady'; stage: number }
  /** Sets the shared speed, an index into SPEEDS; 0 pauses. */
  | { type: 'setSpeed'; speed: number };

/** Acts of the host for the table. The session accepts them from the host alone; they are in the log like the rest. */
export type HostAct =
  /** Closes a stage after the time the table agreed on. */
  | { type: 'closeStage'; stage: number }
  /** Hands a seat to a player or to a bot. */
  | { type: 'setControl'; target: SeatId; control: 'player' | 'bot' | 'botHolding' };

/** Any act. */
export type Act = PlanningAct | CongressAct | WordAct | DefenceAct | ClockAct | HostAct;
/** A command: who, for which round, and what. */
export type Command = CommandHeader & Act;
/** A command that a local draft can hold. */
export type PlanningCommand = CommandHeader & PlanningAct;
/** The word that names a command. */
export type CommandType = Act['type'];

/** A plan on one player's desk. It does not travel. */
export interface PlanDraft {
  /** Whose desk. */
  seat: SeatId;
  /** Its name, for the player. */
  name: string;
  /** What adopting it would send, in order. */
  commands: PlanningCommand[];
}

/** Why the sim refused a command. */
export type RefusalReason =
  | 'roundGone' | 'wrongPhase' | 'notYourSeat' | 'unknownId' | 'badAmount' | 'notSigned' | 'oldVersion'
  | 'noVote' | 'limitReached' | 'needsCongress' | 'notCreditor' | 'startsSuspended' | 'slotTaken' | 'notPossible';
