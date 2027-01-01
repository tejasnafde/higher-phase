// The renderer as src/main.ts drives it. It draws the world and the view; it
// owns no panels and sends no commands.
import type { Frame } from './net';
import type { GroundId } from './ids';
import type { CameraScale, PickFor, PickResult, ScreenPoint, Target, ViewState } from './view';

/** Where the camera really is. Zoom is continuous, so it can cross from one scale to the next without the ui asking. */
export interface CameraReport {
  /** The scale it is in now. The ui takes it over into ViewState.scale. */
  scale: CameraScale;
  /** How near it is inside the whole zoom: 0 is the globe from space, 1 is street height. */
  nearness: number;
  /** The ground nearest the middle of the clear part of the window, or null above district scale. */
  ground: GroundId | null;
  /** Metres of ground that one CSS pixel stands for at that middle. */
  metresPerPixel: number;
  /** Still on its way to what ViewState asks for. */
  moving: boolean;
}

/** How much the picture may cost, for the settings screen. Within a level the renderer lowers its resolution by itself when frames run over. */
export type RenderQuality = 'low' | 'medium' | 'high';

/** What src/render offers. */
export interface GameRenderer {
  /** Draws one frame. A null frame draws the scene behind the title. */
  update(frame: Frame | null, view: ViewState, dtSec: number): void;
  /** What lies under a point, for the pointer. What is wanted decides what wins where things overlap; things, if not given. */
  pick(at: ScreenPoint, wanted?: PickFor): PickResult;
  /** The nearest thing from a point in a direction, in degrees clockwise from the top, for the snapping cursor. */
  pickToward(at: ScreenPoint, degrees: number, wanted?: PickFor): PickResult;
  /** Where a thing is on the screen, or null when it is out of sight. The ui hangs labels on it. */
  project(target: Target): ScreenPoint | null;
  /** Where the middle of a cell is on the screen, or null when it is out of sight. The ghost of a controller jumps by it. */
  projectCell?(ground: GroundId, x: number, y: number): ScreenPoint | null;
  /** The way to a thing out of sight, in degrees clockwise from the top, or null when it is in sight. For alerts at the edge. */
  bearing?(target: Target): number | null;
  /** The camera as it was last drawn. The optional members are missing only in the stub and in tests. */
  readonly camera?: CameraReport;
  /** The level it draws at. Missing in the stub and in tests, like setQuality. */
  readonly quality?: RenderQuality;
  /** Sets the level; it takes effect with the next frame. */
  setQuality?(level: RenderQuality): void;
  /** What the player sets apart from the level. `fps` is the most pictures a second, or 0, so that fewer of them are not taken for a slow machine. */
  setDetail?(detail: { shadows: boolean; fps: number }): void;
  /** How far the map has got with loading, from 0 to 1. Below 1 `update` goes on loading and draws nothing. Missing in the stub and in tests, which need no loading. */
  readonly loaded?: number;
  /** Fits a new size, in CSS pixels. */
  resize(width: number, height: number, pixelRatio: number): void;
  /** Frees everything. */
  dispose(): void;
}

/** Starts a renderer on a canvas. */
export type CreateRenderer = (canvas: HTMLCanvasElement) => GameRenderer;
