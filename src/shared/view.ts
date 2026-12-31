// What the ui and the renderer share. The ui owns the ViewState and changes it;
// the renderer draws it and reports what lies under a point. Nothing here is
// part of the world or travels between peers.
//
// The map is where the game is played. The ui says what the player is doing
// (MapMode) and what is known about it; the renderer draws the ghost, the
// overlay and the lit things, and says what lies under a point.
import type {
  BandId, BuildingId, BuildingTypeId, ColumnId, GroundId, GroupId, KitId, LineWorkId, OrderId, PathId, PlotId, ProjectId, ReceiptId,
  RegionId, ServiceId, SiteId, StretchId, TrackId,
} from './ids';
import type { BuildingSpot, Cell, LinePlace, PlacementReason, Turn } from './works';

/** The three scales of one continuous zoom. */
export type CameraScale = 'globe' | 'region' | 'district';

/** Something on the map that can be selected. */
export type Target =
  | { kind: 'region'; region: RegionId }
  | { kind: 'site'; site: SiteId }
  | { kind: 'path'; path: PathId }
  | { kind: 'service'; service: ServiceId }
  /** One wagon of a shipment: the unit people argue about. */
  | { kind: 'wagon'; receipt: ReceiptId; index: number }
  | { kind: 'order'; order: OrderId }
  | { kind: 'kit'; kit: KitId }
  | { kind: 'group'; group: GroupId }
  | { kind: 'band'; band: BandId }
  | { kind: 'column'; column: ColumnId }
  /** A named piece of ground, with nothing on it under the cursor. */
  | { kind: 'plot'; plot: PlotId }
  /** A building that stands. */
  | { kind: 'building'; building: BuildingId }
  /** A building site, a siding being laid, a stretch being worked on. */
  | { kind: 'project'; project: ProjectId }
  /** A siding. */
  | { kind: 'track'; track: TrackId }
  /** A stretch of line between two stations. A train on it is picked as its service. */
  | { kind: 'stretch'; stretch: StretchId };

/** Why something is lit. The renderer picks the colour, so one meaning has one colour everywhere. */
export type HighlightReason =
  /** Part of the chain on the shortage card. */
  | 'shortageChain'
  /** The first binding limit. */
  | 'bindingLimit'
  /** The order under dispute. */
  | 'disputed'
  /** What an open draft would change. */
  | 'draftChange'
  /** Under the snapping cursor. */
  | 'cursor'
  /** Pinned by another player. */
  | 'pinned'
  /** A gap between sent and received. */
  | 'mismatch'
  /** Selected: the panel at the side belongs to it. */
  | 'selected'
  /** What a ghost must stand beside, or could be placed on. */
  | 'fits'
  /** Ground, crews or goods that a ghost would take from someone. */
  | 'displaced'
  /** Part of the route being drawn. */
  | 'route';

/**
 * What the map is asked to show over the land. Freight is load against slots on every stretch; weeks is hours by
 * group; needs is who goes without; meals is where people eat and who cooked; water is the wells and the canal;
 * land is who holds each plot; works is every project and what it waits for.
 */
export type MapOverlay =
  | 'none' | 'freight' | 'weeks' | 'needs' | 'ecology' | 'authority' | 'causes' | 'technique' | 'meals' | 'water' | 'land' | 'works';

/** What the player is doing on the map. Confirm and back mean something else in each. */
export type MapMode =
  /** Look and select. */
  | { kind: 'inspect' }
  /** Place a building. The ghost follows the cursor; spot is null while the cursor is off the ground. */
  | { kind: 'build'; building: BuildingTypeId; turn: Turn; spot: BuildingSpot | null; reasons: readonly PlacementReason[] }
  /** Lay a siding, or pick a stretch for a loop or a second track. */
  | { kind: 'line'; work: LineWorkId; place: LinePlace | null; reasons: readonly PlacementReason[] }
  /** Send a train another way: the paths picked so far, and whether they join its two ends. */
  | { kind: 'route'; service: ServiceId; route: readonly PathId[]; joins: boolean }
  /** Put the kit of an order down on a project or a site. */
  | { kind: 'kit'; order: OrderId; onto: Target | null; allowed: boolean }
  /** Choose something to take down. */
  | { kind: 'demolish'; onto: Target | null; allowed: boolean };

/** What an alert is about. */
export type AlertKind =
  /** People go without, or will. */
  | 'needMissed'
  /** A project stands still. */
  | 'projectStalled'
  /** A train is held, or a wagon waits. */
  | 'trainHeld'
  /** A site or building stands idle. */
  | 'idle'
  /** A path or a district's loading is full. */
  | 'full'
  /** An order waits for this council's signature, or a delegation has asked it for something. */
  | 'asked'
  /** An ecological stock nears its limit. */
  | 'limit'
  /** Armed people, or a closed path. */
  | 'band';

/** An alert pinned to the place where the trouble is. The ui makes them from the state, and they go when it does. */
export interface MapAlert {
  /** Stable while the same trouble lasts, so that a pin does not jump: kind and place. */
  key: string;
  /** What it is about. */
  kind: AlertKind;
  /** Where it is pinned. */
  at: Target;
  /** Now, within the rounds looked at, or worth knowing. */
  urgency: 'now' | 'soon' | 'note';
}

/** Edges of the window that panels cover, in CSS pixels. What the camera centres on goes into the clear part. */
export interface Insets { left: number; top: number; right: number; bottom: number }

/** Where the player is looking and what is picked out. */
export interface ViewState {
  /** How far in the camera is. */
  scale: CameraScale;
  /** What it is centred on, or null for the whole. */
  focus: Target | null;
  /** What is selected, or null. */
  selection: Target | null;
  /** Everything that is lit, and why. */
  highlights: readonly { target: Target; reason: HighlightReason }[];
  /** What the map shows over the land. */
  overlay: MapOverlay;
  /** Free camera movement since the last frame, -1 to 1: right, up, zoom in and turn. The renderer reads it, the ui clears it. */
  nudge: { x: number; y: number; zoom: number; turn: number };
  /** What the player is doing on the map; left out means looking. */
  mode?: MapMode;
  /** Alerts, the most urgent first. The renderer lights the place; the ui draws the pin. */
  alerts?: readonly MapAlert[];
  /** Alert captions and other map labels drawn by the UI, in window pixels. */
  captionBoxes?: readonly Insets[];
  /** What panels cover. */
  covered?: Insets;
  /** Hold the camera and the weather still, for players who ask for less movement. Trains still run. */
  still?: boolean;
}

/** What a pick is for. Things first by default; in build mode the ground lies on top, in line and route modes the railway does. */
export type PickFor = 'things' | 'ground' | 'railway';

/** What lies under a point on the screen. */
export interface PickResult {
  /** The thing picked, or null for open ground. */
  target: Target | null;
  /** Where the snapping cursor should settle, in CSS pixels. */
  snap: ScreenPoint;
  /** The cell of ground under the point, whatever stands on it; null or left out off every ground. */
  cell?: { ground: GroundId } & Cell | null;
}

/** A point on the screen in CSS pixels. */
export interface ScreenPoint {
  /** From the left. */
  x: number;
  /** From the top. */
  y: number;
}
