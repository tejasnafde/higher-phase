// What the ui and the renderer share. The ui owns the ViewState and changes it;
// the renderer draws it and reports what lies under a point. Nothing here is
// part of the world or travels between peers.
import type {
  BandId, ColumnId, GroupId, KitId, OrderId, PathId, ReceiptId, RegionId, ServiceId, SiteId,
} from './ids';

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
  | { kind: 'column'; column: ColumnId };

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
  | 'mismatch';

/** What the map is asked to show over the land. */
export type MapOverlay = 'none' | 'freight' | 'weeks' | 'needs' | 'ecology' | 'authority' | 'causes' | 'technique';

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
}

/** What lies under a point on the screen. */
export interface PickResult {
  /** The thing picked, or null for open ground. */
  target: Target | null;
  /** Where the snapping cursor should settle, in CSS pixels. */
  snap: ScreenPoint;
}

/** A point on the screen in CSS pixels. */
export interface ScreenPoint {
  /** From the left. */
  x: number;
  /** From the top. */
  y: number;
}
