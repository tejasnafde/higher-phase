// The names of the Punjab to Mumbai scenario. Jobs 5, 4b and 8 of
// docs/BUILD_PLAN.md build against these, so a number here is never reused.
import {
  id, type BuildingTypeId, type GoodId, type GroundId, type GroupId, type KitTypeId, type LineWorkId, type OrderId, type PathId,
  type PlotId, type ProcessId, type RegionId, type SeatId, type ServiceId, type SiteId, type SkillId, type StockId, type StretchId,
  type TechniqueId,
} from '../ids';

/** Delegations. */
export const SEAT = { plain: id<SeatId>(0), harbour: id<SeatId>(1), works: id<SeatId>(2), junction: id<SeatId>(3) } as const;
/** Regions; one for each delegation. */
export const REGION = { plain: id<RegionId>(0), harbour: id<RegionId>(1), works: id<RegionId>(2), junction: id<RegionId>(3) } as const;
/** Goods: the six rows, the wheat in the ground, and what things are built of. */
export const GOOD = {
  grain: id<GoodId>(0), meals: id<GoodId>(1), kits: id<GoodId>(2), freight: id<GoodId>(3), seats: id<GoodId>(4),
  trained: id<GoodId>(5), crop: id<GoodId>(6), steelwork: id<GoodId>(7), masonry: id<GoodId>(8),
} as const;
/** Sites. */
export const SITE = {
  fields: id<SiteId>(0), mandi: id<SiteId>(1), seedStore: id<SiteId>(2), villages: id<SiteId>(3), canalAndWells: id<SiteId>(4),
  plainBuilders: id<SiteId>(5), docks: id<SiteId>(6), borivali: id<SiteId>(7), harbourHomes: id<SiteId>(8), millLand: id<SiteId>(9),
  dockSchool: id<SiteId>(10), workshops: id<SiteId>(11), harbourBuilders: id<SiteId>(12), kitShop: id<SiteId>(13),
  worksCanteen: id<SiteId>(14), yard: id<SiteId>(15), colonyCanteen: id<SiteId>(16),
} as const;
/** Processes. */
export const PROCESS = {
  sowWheat: id<ProcessId>(0), harvestWheat: id<ProcessId>(1), paddy: id<ProcessId>(2), otherCrop: id<ProcessId>(3),
  loadByHand: id<ProcessId>(4), coverStacks: id<ProcessId>(5), plinthLoss: id<ProcessId>(6), runRailhead: id<ProcessId>(7),
  cookAtHome: id<ProcessId>(8), kitchen: id<ProcessId>(9), canteen: id<ProcessId>(10), creche: id<ProcessId>(11),
  workDocks: id<ProcessId>(12), unloadByHand: id<ProcessId>(13), workshops: id<ProcessId>(14), masonry: id<ProcessId>(15),
  benchClass: id<ProcessId>(16), workshopClass: id<ProcessId>(17), kitByHand: id<ProcessId>(18), kitWithJig: id<ProcessId>(19),
  refit: id<ProcessId>(20), steelwork: id<ProcessId>(21), localKitchen: id<ProcessId>(22), runYard: id<ProcessId>(23),
  stackHarvest: id<ProcessId>(24),
} as const;
/** The one trade. */
export const SKILL = { trained: id<SkillId>(0) } as const;
/** Population groups. The Plain is three, because it is not one class. */
export const GROUP = {
  owners: id<GroupId>(0), labourers: id<GroupId>(1), migrants: id<GroupId>(2), settlement: id<GroupId>(3), dockers: id<GroupId>(4),
  instructors: id<GroupId>(5), engineers: id<GroupId>(6), worksCooks: id<GroupId>(7), trainCrews: id<GroupId>(8), colony: id<GroupId>(9),
} as const;
/** The single line, the older line, and the double line on either side of Rewari. */
export const PATH = {
  singleLine: id<PathId>(0), oldLine: id<PathId>(1), trunkNorth: id<PathId>(2), trunkSouth: id<PathId>(3),
} as const;
/** The timetable. */
export const SERVICE = {
  grainTrain: id<ServiceId>(0), reliefGrain: id<ServiceId>(1), migrantsTrain: id<ServiceId>(2), morningTrain: id<ServiceId>(3),
  worksSouth: id<ServiceId>(4), worksNorth: id<ServiceId>(5), junctionLocal: id<ServiceId>(6),
} as const;
/** Technique cards. */
export const TECHNIQUE = {
  openPlinths: id<TechniqueId>(0), railhead: id<TechniqueId>(1), commonKitchen: id<TechniqueId>(2), benchClass: id<TechniqueId>(3),
  workshop: id<TechniqueId>(4), kitByHand: id<TechniqueId>(5), jig: id<TechniqueId>(6),
} as const;
/** The one sort of kit: a year of the Works' spare capacity. */
export const KIT = id<KitTypeId>(0);
/** Ecological stocks. */
export const STOCK = { freightBudget: id<StockId>(0), groundwater: id<StockId>(1) } as const;
/** Opening orders. The kits of the four years follow one another from kitYear1. */
export const ORDER = {
  schedule: id<OrderId>(0), instructor: id<OrderId>(1), harvestCrews: id<OrderId>(2), kitYear1: id<OrderId>(3), kitYear2: id<OrderId>(4),
  kitYear3: id<OrderId>(5), kitYear4: id<OrderId>(6),
} as const;

/** Grounds, one for each district. */
export const GROUND = { plain: id<GroundId>(0), harbour: id<GroundId>(1), works: id<GroundId>(2), junction: id<GroundId>(3) } as const;
/** Plots. */
export const PLOT = {
  mandiYard: id<PlotId>(0), besideMandi: id<PlotId>(1), seedStore: id<PlotId>(2), villageEdge: id<PlotId>(3), labourersQuarter: id<PlotId>(4),
  commonLand: id<PlotId>(5), canalSide: id<PlotId>(6), dockside: id<PlotId>(7), borivali: id<PlotId>(8), laneGround: id<PlotId>(9),
  dockersGround: id<PlotId>(10), millLand: id<PlotId>(11), schoolGround: id<PlotId>(12), worksYard: id<PlotId>(13),
  worksCanteen: id<PlotId>(14), goodsYard: id<PlotId>(15), colony: id<PlotId>(16),
} as const;
/** Sorts of building. */
export const BUILDING = {
  railhead: id<BuildingTypeId>(0), commonKitchen: id<BuildingTypeId>(1), coveredStore: id<BuildingTypeId>(2), canteen: id<BuildingTypeId>(3),
  creche: id<BuildingTypeId>(4), housing: id<BuildingTypeId>(5), rechargeWell: id<BuildingTypeId>(6), linedCourse: id<BuildingTypeId>(7),
  schoolWorkshop: id<BuildingTypeId>(8), jig: id<BuildingTypeId>(9), openPlinth: id<BuildingTypeId>(10),
} as const;
/** Sorts of line work. */
export const LINE_WORK = { siding: id<LineWorkId>(0), loop: id<LineWorkId>(1), secondTrack: id<LineWorkId>(2), repair: id<LineWorkId>(3) } as const;
/** Stretches of line. */
export const STRETCH = {
  ludhianaAmbala: id<StretchId>(0), ambalaSaharanpur: id<StretchId>(1), saharanpurKhurja: id<StretchId>(2), khurjaDadri: id<StretchId>(3),
  bathindaHisar: id<StretchId>(4), hisarBhiwani: id<StretchId>(5), bhiwaniRewari: id<StretchId>(6), dadriRewari: id<StretchId>(7),
  rewariMadar: id<StretchId>(8), madarPalanpur: id<StretchId>(9), palanpurPort: id<StretchId>(10),
} as const;
