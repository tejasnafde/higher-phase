// Numeric ids. Two kinds, and both keep the iteration order fixed:
// - Static ids name rows of a Scenario. The id IS the index in its array, so
//   scenario.goods[id] is the good. Arrays are never reordered.
// - Dynamic ids name things made during play. Each kind has its own counter in
//   WorldState.nextIds, starts at 0, never reuses a number, and its list in
//   state stays sorted by id.

type Id<Kind extends string> = number & { readonly __id: Kind };

// Static: rows of the scenario.
/** A delegation to the Congress. */
export type SeatId = Id<'seat'>;
/** A planning region. */
export type RegionId = Id<'region'>;
/** A complex, store, home district or station inside a region. */
export type SiteId = Id<'site'>;
/** A good or service counted in kind. */
export type GoodId = Id<'good'>;
/** One way of turning inputs and shifts into outputs. */
export type ProcessId = Id<'process'>;
/** A trade that takes training. */
export type SkillId = Id<'skill'>;
/** A population group with its own week. */
export type GroupId = Id<'group'>;
/** A stretch of rail, road, river, sea or air between two regions. */
export type PathId = Id<'path'>;
/** A train, ship or convoy in the timetable. */
export type ServiceId = Id<'service'>;
/** A technique card. */
export type TechniqueId = Id<'technique'>;
/** A sort of machine kit. */
export type KitTypeId = Id<'kitType'>;
/** A planetary or local ecological stock with a published limit. */
export type StockId = Id<'stock'>;
/** A line: a public argument about the road to communism. */
export type LineId = Id<'line'>;
/** An inherited claim on another region's labour or goods. */
export type ClaimId = Id<'claim'>;

/** The ground of a district: a grid of cells to build on. */
export type GroundId = Id<'ground'>;
/** A named piece of ground that somebody holds. */
export type PlotId = Id<'plot'>;
/** A sort of building. */
export type BuildingTypeId = Id<'buildingType'>;
/** A sort of work on the railway: a siding, a loop, a second track. */
export type LineWorkId = Id<'lineWork'>;
/** A stretch of a path between two stations. */
export type StretchId = Id<'stretch'>;

// Dynamic: made during play. Some lists open with rows from the scenario,
// which keep their ids; the counters start after them.
/** A commitment between councils: a delivery, a kit, a loan of crews, a rule. */
export type OrderId = Id<'order'>;
/** A signed promise with a due round and a fallback. */
export type PledgeId = Id<'pledge'>;
/** A frozen forecast attached to an adopted order. */
export type ThesisId = Id<'thesis'>;
/** A draft before the Congress. */
export type DraftId = Id<'draft'>;
/** An amendment to one version of a draft. */
export type AmendmentId = Id<'amendment'>;
/** An appeal from the floor. */
export type AppealId = Id<'appeal'>;
/** One shipment, with what was sent and what was received. */
export type ReceiptId = Id<'receipt'>;
/** A machine kit, from its workshop to the site where it is fitted. */
export type KitId = Id<'kit'>;
/** Work begun and not finished. */
export type RunId = Id<'run'>;
/** An office with a named problem to solve. */
export type OfficeId = Id<'office'>;
/** An emergency power. */
export type PowerId = Id<'power'>;
/** An armed restorationist band. */
export type BandId = Id<'band'>;
/** One open or settled cause that people follow a band for. */
export type CauseId = Id<'cause'>;
/** A workers' militia, a standing force or a relief corps. */
export type ForceId = Id<'force'>;
/** A column: the part of a force that is out on the map. */
export type ColumnId = Id<'column'>;
/** A captured or accused group waiting for a ruling. */
export type AccusedId = Id<'accused'>;
/** A crisis that is played through. */
export type CrisisId = Id<'crisis'>;
/** A workers' or institute's proposal to change a technique. */
export type ProposalId = Id<'proposal'>;
/** A construction project, from the survey to the day it is in use. Counted in WorksState.nextIds, as are the next two. */
export type ProjectId = Id<'project'>;
/** A building that stands. */
export type BuildingId = Id<'building'>;
/** A siding that lies on the ground. */
export type TrackId = Id<'track'>;

/** Any id above. */
export type AnyId =
  | SeatId | RegionId | SiteId | GoodId | ProcessId | SkillId | GroupId | PathId | ServiceId
  | TechniqueId | KitTypeId | StockId | LineId | ClaimId | OrderId | PledgeId | ThesisId | DraftId
  | AmendmentId | AppealId | ReceiptId | KitId | RunId | OfficeId | PowerId | BandId | CauseId
  | ForceId | ColumnId | AccusedId | CrisisId | ProposalId | GroundId | PlotId | BuildingTypeId | LineWorkId
  | StretchId | ProjectId | BuildingId | TrackId;

/** Names a number as an id: id<GoodId>(0). */
export function id<T extends AnyId>(n: number): T {
  if (!Number.isSafeInteger(n) || n < 0) throw new RangeError(`not an id: ${n}`);
  return n as T;
}
