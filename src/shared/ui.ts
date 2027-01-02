// The ui as src/main.ts drives it. It turns intents into commands and owns the
// panels, the plan on the desk and the ViewState. The canvas of the map fills
// the window; the ui's element lies over it, lets the pointer through wherever
// no panel is drawn, and says in ViewState.covered what it hides.
import type { Command } from './commands';
import type { Asker } from './ask';
import type { GameAudio } from './audio';
import type { InputSource, Intent } from './input';
import type { SeatId } from './ids';
import type { FindScenario, Frame, NetApi, SaveFile, Session } from './net';
import type { GameRenderer } from './render';
import type { SimApi } from './sim';
import type { ViewState } from './view';

/** What the ui is given. It imports no other module. */
export interface UiDeps {
  /** To open lobbies and games. */
  net: NetApi;
  /** For previews and comparisons of drafts on this machine. It never steps a sim. */
  sim: Omit<SimApi, 'createSim'>;
  /** To ask the same without waiting. Without one, `sim` answers at once. */
  asker?: Asker;
  /** To say what the player is doing, and to name buttons. */
  input: Pick<InputSource, 'device' | 'padFamily' | 'setContext' | 'setCursor' | 'label' | 'rumble' | 'setKeys' | 'nextKey' | 'padLabel'>;
  /** For sounds of the interface and the volume settings. */
  audio: Pick<GameAudio, 'play' | 'setVolume'>;
  /** To ask what is under the cursor and where to hang a label. */
  renderer: Pick<GameRenderer, 'pick' | 'pickToward' | 'project' | 'projectCell' | 'bearing' | 'camera' | 'quality' | 'setQuality' | 'setDetail'>;
  /** Finds a scenario by key. */
  findScenario: FindScenario;
  /** Keys of the scenarios that can be played, in the order of the menu. */
  scenarioKeys: readonly string[];
  /** A game is ready to play. */
  onSession(session: Session): void;
  /** The player has left the game. */
  onQuit(): void;
  /** A scenario that is played on its own screens: in a seat of its card, or from a save. `back` is called when it is left and the title comes again. */
  onAlone?(start: { seat: SeatId } | { save: SaveFile; seat: SeatId | null }, back: () => void): void;
}

/** What src/ui offers. */
export interface GameUi {
  /** Where the player is looking. The renderer and the audio read it. */
  readonly view: ViewState;
  /** A game played alone waits while its menu is open: no time passes for it. */
  readonly holds: boolean;
  /** The most pictures a second that the player wants; 0 is as many as the screen shows. */
  readonly fps: number;
  /** Takes the frame's intents and returns the commands they led to, to be sent in order. */
  handle(intents: readonly Intent[]): Command[];
  /** Draws the panels for a frame. A null frame shows the menus. */
  update(frame: Frame | null, dtSec: number): void;
  /** Removes everything. */
  dispose(): void;
}

/** Starts the ui in an element. */
export type CreateUi = (root: HTMLElement, deps: UiDeps) => GameUi;
