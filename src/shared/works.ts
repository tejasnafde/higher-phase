// The ground, what stands on it and what is being built. The first half is the
// static part (Scenario.map), the second half is the part that changes
// (WorldState.works). A scenario without a map has neither.
//
// How the ground works:
// - Each district has one Ground: a grid of square cells, written as rows of
//   letters. Cell (0, 0) is the north-west corner, x runs east, y runs SOUTH, as
//   the rows are read. MapPoint.y runs north; ground.ts converts.
// - A Plot is a named rectangle of cells with somebody who holds it. It belongs
//   to one site. A building stands wholly inside one plot and WORKS UNDER THAT
//   PLOT'S SITE: its processes, crews, stocks and technique are the site's.
//   A building therefore never makes a new SiteId, and rota lines, runs, stores
//   and orders go on naming sites as before.
// - Nothing is bought. A place command makes a Project, which draws goods and
//   crew shifts by the same rules as other work until its stages are done.
import type { Fixed } from './fixed';
import type {
  BuildingId, BuildingTypeId, GoodId, GroundId, GroupId, KitId, KitTypeId, LineWorkId, OrderId, PathId, PlotId, ProcessId,
  PledgeId, ProjectId, RegionId, SeatId, ServiceId, SiteId, SkillId, StockId, StretchId, TechniqueId, TrackId,
} from './ids';
import type { MapPoint, ShiftNeed, SiteKind } from './scenario';
import type { ShortageCard } from './state';
import type { Quantity } from './terms';

// ---------------------------------------------------------------- the ground

/** What a cell of ground is before anyone builds on it. */
export type Terrain =
  /** Bare ground, free to build on. */
  | 'open'
  /** Land under crops. */
  | 'field'
  /** Village common land. */
  | 'common'
  /** A paved yard: a mandi, a dock, a works. */
  | 'yard'
  /** A road or lane. */
  | 'road'
  /** The running line of a railway. */
  | 'line'
  /** Sea, creek or river. */
  | 'water'
  /** An irrigation canal. */
  | 'canal'
  /** Houses and works that are already there and are not the player's to clear. */
  | 'built';

/** The letters a ground's rows are written in. */
export const TERRAIN: Readonly<Record<string, Terrain>> = {
  '.': 'open', f: 'field', c: 'common', y: 'yard', r: 'road', l: 'line', w: 'water', k: 'canal', h: 'built',
};

/** One cell of a ground. */
export interface Cell {
  /** Cells east of the west edge, from 0. */
  x: number;
  /** Cells south of the north edge, from 0. */
  y: number;
}

/** Quarter turns clockwise. For a track: 0 runs east, 1 south, 2 west, 3 north. A building's front faces south at 0. */
export type Turn = 0 | 1 | 2 | 3;

/** The ground of one district. */
export interface GroundDef {
  /** Its index. */
  id: GroundId;
  /** Stable name for code and saves. */
  key: string;
  /** Name on the map. */
  name: string;
  /** The region it lies in. */
  region: RegionId;
  /** Its north-west corner, in the frame of RegionDef.at. */
  at: MapPoint;
  /** Side of a cell in metres; an even number. */
  cell: number;
  /** One string for each row from the north, one letter of TERRAIN for each cell. All the same length. */
  rows: string[];
  /** Wagon loads the district can load or unload in a round at the opening. A load past it stays on the plinth. */
  loading: Fixed;
}

/** Who holds a piece of land. Building on held land is entered in the minutes. */
export interface Holder {
  /** Public land, village commons, a cooperative's land or the land of households. */
  kind: 'public' | 'commons' | 'cooperative' | 'households';
  /** The group that holds or uses it, or null for the public as a whole. */
  group: GroupId | null;
}

/** A named piece of ground inside a district: what a player selects before a cell. Plots never overlap. */
export interface PlotDef {
  /** Its index. */
  id: PlotId;
  /** Stable name for code and saves. */
  key: string;
  /** Name on the map. */
  name: string;
  /** The ground it lies on. */
  ground: GroundId;
  /** The site everything built here works under. */
  site: SiteId;
  /** Westernmost cell. */
  x: number;
  /** Northernmost cell. */
  y: number;
  /** Cells from west to east. */
  w: number;
  /** Cells from north to south. */
  d: number;
  /** Who holds it. */
  holder: Holder;
  /** Groups who live near enough to use what is built here. Siting decides whose week gets shorter. */
  serves: GroupId[];
  /** Work each cell carries now, which is lost while something is built on it: runs a round for one cell. */
  yields: { site: SiteId; process: ProcessId; runs: Fixed }[];
}

// ---------------------------------------------------------------- what can be built

/** One stage of a construction. The map draws each stage differently. */
export interface StageDef {
  /** Stable name for code and for the model that is drawn: 'ground', 'frame', 'fitting'. */
  key: string;
  /** Name on the project's panel. */
  name: string;
  /** Goods that must have been delivered before the stage can start. */
  goods: Quantity[];
  /** Shifts a week it takes, held for every round of the stage. */
  shifts: ShiftNeed[];
  /** Rounds of full work it takes. With half the shifts it moves half as fast; it never moves faster. */
  rounds: number;
  /** Rounds of the year (from 1) in which it can be worked; empty for all. Kits are fitted in the last. */
  season: number[];
}

/** Something a building must stand beside. */
export interface TouchRule {
  /** What it must be near. 'track' is a finished siding; 'line' is the running line. */
  what: 'road' | 'line' | 'track' | 'canal' | 'water' | 'building';
  /** Which building, when what is 'building'; else null. */
  type: BuildingTypeId | null;
  /** Steps from cell to cell, edge by edge: 1 is side by side. */
  within: number;
  /** For 'track': cells the siding must have at least; else 0. */
  length: number;
}

/** What a finished building does while it is open and staffed. Everything is a count in kind; none is a bonus in percent. */
export type BuildingEffect =
  /** Its site can run this process, so many runs a round more. The process says what crews and goods it needs. */
  | { kind: 'process'; process: ProcessId; runs: Fixed }
  /** It ends so many runs of an older way of doing the work. Whose shifts those were is shown before it is placed. */
  | { kind: 'takesOver'; process: ProcessId; runs: Fixed }
  /** The district can load or unload so many wagon loads a round more. */
  | { kind: 'loading'; slots: Fixed }
  /**
   * Unpaid work of the groups its plot serves that no longer has to be done, in shifts a week, all together.
   * It lowers what a rota must hold; which group's week falls is set by the player and stays visible.
   */
  | { kind: 'relieves'; work: 'household' | 'care'; process: ProcessId | null; shifts: Fixed }
  /** What it does to an ecological stock in each round it is open. */
  | { kind: 'ecology'; stock: StockId; amount: Fixed }
  /** Crews it can house. A group that comes for the season needs a roof before it can bring all its crews. */
  | { kind: 'houses'; crews: Fixed };

/** One thing a building can be used for. */
export interface UseDef {
  /** Stable name for code and saves. */
  key: string;
  /** Name on the panel. */
  name: string;
  /** What it does in that use. */
  effects: BuildingEffect[];
}

/** A sort of building. */
export interface BuildingTypeDef {
  /** Its index. */
  id: BuildingTypeId;
  /** Stable name for code, saves and the model that is drawn. */
  key: string;
  /** Name on the build menu. */
  name: string;
  /** What it is for and what it costs somebody, in a sentence or two. */
  note: string;
  /** The entry of the build menu it stands under. */
  menu: 'rail' | 'stores' | 'kitchens' | 'care' | 'homes' | 'water' | 'works';
  /** Cells it covers: across and deep, before it is turned. */
  size: { w: number; d: number };
  /** Whether it can be placed. False for what the old world left, which can only be taken down. */
  buildable: boolean;
  /** Kinds of site whose plots it may stand on; empty for all. */
  siteKinds: SiteKind[];
  /** Ground it may stand on. */
  terrain: Terrain[];
  /** What it must stand beside; all of them. */
  touches: TouchRule[];
  /** Delegations that can build it on their own ground; empty for all. */
  seats: SeatId[];
  /** How many one site may have, those under construction included; 0 for no limit. */
  most: number;
  /** Machine kits that must arrive before its last stage, or null. */
  kit: { kitType: KitTypeId; count: number } | null;
  /** The technique its site takes into use when it is finished, with its card, its mastery and its lamps; or null. */
  technique: TechniqueId | null;
  /** Its stages, in order; at least one when it can be placed. */
  stages: StageDef[];
  /** What it can be used for, at least one; the first is what it opens as. */
  uses: UseDef[];
  /** Taking it down: shifts a week for one round. */
  demolition: ShiftNeed[];
  /** Goods that come back when it is taken down. */
  salvage: Quantity[];
}

/** A sort of work on the railway. */
export interface LineWorkDef {
  /** Its index. */
  id: LineWorkId;
  /** Stable name for code and saves. */
  key: string;
  /** Name on the build menu. */
  name: string;
  /** What it is for, and what it does not do. */
  note: string;
  /** A siding is laid on the ground of a district; the others belong to a stretch of line. A repair gives back what damage took. */
  kind: 'siding' | 'loop' | 'secondTrack' | 'repair';
  /** For a siding: cells it must have at least, so that a whole train fits; else 0. */
  minCells: number;
  /** For a siding: cells it may have at most; else 0. */
  maxCells: number;
  /** For a siding: ground it can be laid on; else empty. */
  terrain: Terrain[];
  /** Loads a round its district can load or unload more, once it is finished; zero for a loop or second track, whose gain is in StretchDef. */
  loading: Fixed;
  /** Its stages. For a siding the goods are for ONE CELL and the shifts are for the whole; else both are for the whole. */
  stages: StageDef[];
}

/** A stretch of a path between two stations. The tightest stretch sets how much the whole path can carry. */
export interface StretchDef {
  /** Its index. */
  id: StretchId;
  /** The path it is part of. */
  path: PathId;
  /** Name on the map, by its two stations. */
  name: string;
  /** Length in kilometres, or null when no source gives it. */
  km: number | null;
  /** Its ends in the frame of RegionDef.at, in the direction of the path. */
  at: [MapPoint, MapPoint];
  /** Tracks at the opening. */
  tracks: 1 | 2;
  /** Passing loops at the opening. */
  loops: number;
  /** Loops there is room for. */
  mostLoops: number;
  /** Freight slots a round: with one track and no loop, what each loop adds, and with two tracks. */
  slots: { single: Fixed; perLoop: Fixed; double: Fixed };
  /** The site whose stores and gangs do the work here. Its region's delegation decides on it. */
  site: SiteId;
}

/** The map of a scenario: ground, plots, lines, and everything that can be built. */
export interface MapDef {
  /** One ground for each district that can be built in. */
  grounds: GroundDef[];
  /** Plots of all grounds. */
  plots: PlotDef[];
  /** Stretches of all paths, along each path in order. */
  stretches: StretchDef[];
  /** Sorts of building, in the order of the build menu. */
  buildingTypes: BuildingTypeDef[];
  /** Sorts of line work. */
  lineWorks: LineWorkDef[];
  /** What stands when the game opens. It takes the first building ids. */
  buildings: { type: BuildingTypeId; spot: BuildingSpot }[];
  /** Sidings that lie there when the game opens. They take the first track ids. */
  tracks: { work: LineWorkId; spot: TrackSpot }[];
}

// ---------------------------------------------------------------- places

/** Where a building stands. */
export interface BuildingSpot {
  /** The ground. */
  ground: GroundId;
  /** Its westernmost cell. */
  x: number;
  /** Its northernmost cell. */
  y: number;
  /** How it is turned. An odd turn swaps across and deep. */
  turn: Turn;
}

/** Where a siding lies: a straight run of cells. */
export interface TrackSpot {
  /** The ground. */
  ground: GroundId;
  /** Its first cell. */
  x: number;
  /** Its first cell. */
  y: number;
  /** The way it runs from there. */
  turn: Turn;
  /** Cells, the first included. */
  length: number;
}

/** Where a line work is done: on the ground of a district, or on a stretch of line. */
export type LinePlace = { kind: 'ground'; spot: TrackSpot } | { kind: 'stretch'; stretch: StretchId };

/** Why something cannot be placed where the cursor is. The ui has the words; the map marks the cells. */
export type PlacementReason =
  /** No such building, work, ground or stretch, or it cannot be built any more. */
  | { kind: 'unknown' }
  /** These cells are off the edge. */
  | { kind: 'offTheGround'; cells: Cell[] }
  /** Another delegation leads this region. */
  | { kind: 'notYourRegion'; seat: SeatId }
  /** This delegation cannot build this. */
  | { kind: 'notYourWork' }
  /** These cells are the wrong ground for it. */
  | { kind: 'wrongGround'; cells: Cell[] }
  /** Something stands or is being built on these cells. */
  | { kind: 'occupied'; cells: Cell[] }
  /** It does not lie inside one plot. */
  | { kind: 'outsidePlot' }
  /** It does not belong at a site of this kind. */
  | { kind: 'wrongSite'; site: SiteId }
  /** It stands too far from something it needs. */
  | { kind: 'notTouching'; rule: TouchRule }
  /** The siding is too short for a train, or longer than allowed. */
  | { kind: 'wrongLength'; least: number; most: number }
  /** Neither end of the siding meets the line. */
  | { kind: 'notJoined' }
  /** The site or the stretch has as many as it can take, or the work is under way there. */
  | { kind: 'tooMany' }
  /** The last Congress agreed nothing, so nothing new may be started. */
  | { kind: 'startsSuspended' };

// ---------------------------------------------------------------- state

/** What a project is for. */
export type WorkWhat =
  /** A building goes up. */
  | { kind: 'building'; type: BuildingTypeId; spot: BuildingSpot }
  /** A siding, a loop or a second track. */
  | { kind: 'line'; work: LineWorkId; place: LinePlace }
  /** A building comes down. It does nothing from the moment the work starts. */
  | { kind: 'demolish'; building: BuildingId }
  /** A siding is lifted. */
  | { kind: 'lift'; track: TrackId };

/** Why a project stands still. The first that holds, in this order. */
export type StallReason =
  /** The last Congress suspended new starts. */
  | { kind: 'startsSuspended' }
  /** This good has not been delivered. */
  | { kind: 'goods'; good: GoodId; short: Fixed }
  /** Its machine kit has not come; the order that would bring it, or null when none names this project. */
  | { kind: 'kit'; order: OrderId | null }
  /** The stage can only be worked in another round of the year. */
  | { kind: 'season'; nextRound: number }
  /** Nobody is there, or too few with the trade it takes. */
  | { kind: 'crew'; skill: SkillId | null; short: Fixed };

/** A construction project. It leaves the list when it is finished or given up; the minutes keep it. */
export interface ProjectState {
  /** Its id. */
  id: ProjectId;
  /** What it is for. */
  what: WorkWhat;
  /** The site it works under: its stores feed it and its rota lines staff it. */
  site: SiteId;
  /** The delegation that placed it. */
  seat: SeatId;
  /** The round it was placed. */
  placedRound: number;
  /** Marked out and not begun, being built, standing still though it should run, or paused by its council. Only 'building' and 'stalled' draw goods and shifts. */
  status: 'surveyed' | 'building' | 'stalled' | 'paused';
  /** The present stage, an index into the stages of its type. A demolition has one. */
  stage: number;
  /** Rounds of full work done in the present stage. */
  done: Fixed;
  /** Goods brought to the ground for this stage and those after it, and not yet built in; sorted by good. */
  delivered: Quantity[];
  /** Goods already built in; they are lost if it is given up. Sorted by good. */
  used: Quantity[];
  /** The kit that has come for it, or null. */
  kit: KitId | null;
  /** Shifts a week it had in the round last worked. The gang on the map is drawn from this. */
  shiftsLast: Fixed;
  /** Served before projects with a higher rank in the same region, then by id. */
  rank: number;
  /** Why it stands still, or null. */
  stalled: StallReason | null;
  /** The round from which it would be in use if the plan stays as it is, or null when that is past the rounds looked at. */
  readyRound: number | null;
  /** What its council has asked other delegations for, oldest first. An ask binds nobody. */
  asks: { seat: SeatId; good: GoodId; amount: Fixed; round: number }[];
}

/** A building that stands. */
export interface BuildingState {
  /** Its id. */
  id: BuildingId;
  /** Its sort. */
  type: BuildingTypeId;
  /** Where. */
  spot: BuildingSpot;
  /** The site it works under. */
  site: SiteId;
  /** What it is used for, an index into its type's uses, or null while it is shut. */
  use: number | null;
  /** The round from which it stood, 0 for what was there at the opening. */
  builtRound: number;
  /** Why it did nothing in the round last worked, or null. */
  idle: 'shut' | 'noCrew' | 'noInputs' | 'comingDown' | null;
}

/** A siding that lies on the ground. */
export interface TrackState {
  /** Its id. */
  id: TrackId;
  /** Its sort of work. */
  work: LineWorkId;
  /** Where. */
  spot: TrackSpot;
  /** The round from which it lay there, 0 for the opening. */
  builtRound: number;
}

/** A stretch of line in play. */
export interface StretchState {
  /** The stretch. */
  id: StretchId;
  /** Tracks now. */
  tracks: 1 | 2;
  /** Passing loops now. */
  loops: number;
  /** Freight slots lost to damage until gangs have repaired it. Left out while there is none. */
  damage?: Fixed;
}

/**
 * A service as it runs through the round that is open. One drawn train stands
 * for all the trains of that service in the round. It leaves when its window
 * opens, and what it carries is fixed at that moment.
 */
export interface TrainState {
  /** The service. */
  service: ServiceId;
  /** Waiting for its window, at the platform or siding, on the line, held at a signal, unloading, or done for this round. */
  status: 'standing' | 'loading' | 'running' | 'held' | 'unloading' | 'arrived';
  /** The clock.progress at which it leaves. */
  leavesAt: number;
  /** The clock.progress at which it should be in. A train that is held comes in later, or in the next round. */
  arrivesAt: number;
  /** The path it is on, or null at either end. */
  path: PathId | null;
  /** The stretch it is on, or null. */
  stretch: StretchId | null;
  /** How far along that stretch it is, in the direction it runs, from 0 to one. */
  along: Fixed;
  /** The service it stands behind while it is held, or null. */
  behind: ServiceId | null;
  /** What it carries, fixed when it leaves: in the order it was loaded. */
  loads: {
    order: OrderId | null; good: GoodId; amount: Fixed;
    /** What was asked for; more than the amount when the train left short. */
    ordered?: Fixed;
    /** Where it was put on and where it gets off. */
    from?: RegionId; to?: RegionId;
    /** The promise it keeps, when it goes under one. */
    pledge?: PledgeId;
    /** The store it is for, when it is to be kept and not eaten. */
    store?: SiteId;
  }[];
  /** Seats taken. */
  seats: Fixed;
}

/** Everything built and being built. Present only when the scenario has a map. */
export interface WorksState {
  /** The next number for each kind. */
  nextIds: { project: number; building: number; track: number };
  /** Projects not yet finished, by id. */
  projects: ProjectState[];
  /** Buildings that stand, by id. */
  buildings: BuildingState[];
  /** Sidings, by id. */
  tracks: TrackState[];
  /** Stretches, by stretch id. */
  stretches: StretchState[];
  /** Trains of the open round, by service id. */
  trains: TrainState[];
  /**
   * A shortage card for each project that stands still or will, by project id. Its chain starts at the
   * project and goesWithout may be empty. Kept apart from WorldState.shortages, which counts missed needs.
   */
  stalls: ShortageCard[];
}
