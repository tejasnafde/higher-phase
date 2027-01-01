// Keyboard, mouse and controller as one stream of intents. The ui never asks
// which device is in use, except to name a button.
import type { Keys } from './keys';
import type { ScreenPoint } from './view';

/** The device used last. */
export type InputDevice = 'mouse' | 'keyboard' | 'gamepad';
/** The family of the connected controller, for the shape of its button hints. */
export type PadFamily = 'xbox' | 'playstation' | 'switch' | 'generic';
/** One step in a menu, a table or the timetable. */
export type Direction4 = 'up' | 'down' | 'left' | 'right';

/** One thing the player means. */
export type Intent =
  /** Move the focus one step. Held keys and sticks repeat. */
  | { type: 'navigate'; direction: Direction4 }
  /** Yes, choose, pick up or put down. */
  | { type: 'confirm' }
  /** No, close or go back. */
  | { type: 'back' }
  /** Open the full card or more detail. */
  | { type: 'inspect' }
  /** Raise or lower the focused number by whole steps; large is a coarse step. */
  | { type: 'adjust'; steps: number; large: boolean }
  /** The next or previous sheet. */
  | { type: 'page'; by: -1 | 1 }
  /** Open one full table by its number, from 1, or put it away when it is open. */
  | { type: 'sheet'; number: number }
  /** Go in (1) or out (-1) one scale: globe, region, district. */
  | { type: 'changeScale'; by: -1 | 1 }
  /** Move the camera freely, -1 to 1 on each axis, once per frame while held. */
  | { type: 'pan'; x: number; y: number; turn: number; zoom: number }
  /** Open the radial menu at the cursor. */
  | { type: 'radialOpen' }
  /** Point into the radial menu: whole degrees clockwise from the top, and how far out from 0 to 1. */
  | { type: 'radialAim'; degrees: number; reach: number }
  /** Let the radial menu go: choose what is aimed at, or nothing. */
  | { type: 'radialClose'; choose: boolean }
  /** The pointer moved. */
  | { type: 'pointerMove'; at: ScreenPoint }
  /** The pointer went down. */
  | { type: 'pointerDown'; at: ScreenPoint; button: 'primary' | 'secondary' }
  /** The pointer came up. With a move in between it was a drag. */
  | { type: 'pointerUp'; at: ScreenPoint; button: 'primary' | 'secondary' }
  /** The controller's cursor jumps to the nearest thing in this direction, in whole degrees clockwise from the top. */
  | { type: 'snapCursor'; degrees: number }
  /** Change the shared speed by a step. */
  | { type: 'speed'; by: -1 | 1 }
  /** Pause, or go on. */
  | { type: 'pause' }
  /** Ready, or not ready after all. */
  | { type: 'ready' }
  /** Pin what is under the cursor for everyone at the table to see. */
  | { type: 'pin' }
  /** Open the menu. */
  | { type: 'menu' }
  /** Have the focused thing explained, or put its explanations away. */
  | { type: 'explain' }
  /** Turn to the adviser's card, or away from it. */
  | { type: 'advise' };

/** The word that names an intent. */
export type IntentType = Intent['type'];

/** A radialAim with less reach than this points at nothing, and radialClose then chooses nothing. */
export const RADIAL_REACH = 0.5;

/** What the player is doing, so the same stick can move a cursor or a list. */
export type InputContext = 'map' | 'sheet' | 'radial' | 'text';

/** What src/input offers. */
export interface InputSource {
  /** The device used last. */
  readonly device: InputDevice;
  /** Family of the controller in use, or null. */
  readonly padFamily: PadFamily | null;
  /** Intents since the last call, in order. Call once per rendered frame. */
  poll(dtSec: number): Intent[];
  /** The ui says what the player is doing. */
  setContext(
    context: InputContext,
    /** With 'radial': how many entries stand around the menu, the first at the top and the rest clockwise. The number keys need it; 8 if not given. */
    radialItems?: number,
  ): void;
  /** The ui says where the snapping cursor stands, so that the free pointer sets out from there. Call it when the cursor moves. */
  setCursor?(at: ScreenPoint): void;
  /** Puts the actions on the keys a player chose. */
  setKeys?(keys: Keys): void;
  /** Hands the next key that goes down to `take` and to nothing else; null takes the wish back. */
  nextKey?(take: ((code: string) => void) | null): void;
  /** Name of the button for an intent on the controller that is connected, or null without one. */
  padLabel?(intent: IntentType): string | null;
  /** Name of the key or button for an intent on the device in use, for example 'A' or 'Enter'. */
  label(intent: IntentType): string;
  /** Rumble, 0 to 1 for each motor; does nothing without support. */
  rumble(weak: number, strong: number, ms: number): void;
  /** Stops listening. */
  dispose(): void;
}

/** Listens for input on an element and on connected controllers. */
export type CreateInput = (target: HTMLElement) => InputSource;
