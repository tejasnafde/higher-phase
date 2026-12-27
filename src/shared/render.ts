// The renderer as src/main.ts drives it. It draws the world and the view; it
// owns no panels and sends no commands.
import type { Frame } from './net';
import type { PickResult, ScreenPoint, Target, ViewState } from './view';

/** What src/render offers. */
export interface GameRenderer {
  /** Draws one frame. A null frame draws the scene behind the title. */
  update(frame: Frame | null, view: ViewState, dtSec: number): void;
  /** What lies under a point, for the pointer. */
  pick(at: ScreenPoint): PickResult;
  /** The nearest thing from a point in a direction, in degrees clockwise from the top, for the snapping cursor. */
  pickToward(at: ScreenPoint, degrees: number): PickResult;
  /** Where a thing is on the screen, or null when it is out of sight. The ui hangs labels on it. */
  project(target: Target): ScreenPoint | null;
  /** Fits a new size, in CSS pixels. */
  resize(width: number, height: number, pixelRatio: number): void;
  /** Frees everything. */
  dispose(): void;
}

/** Starts a renderer on a canvas. */
export type CreateRenderer = (canvas: HTMLCanvasElement) => GameRenderer;
