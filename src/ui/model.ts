// What the interface remembers between frames, and what it can see. The model
// is replaced and never changed in place, so a step from intents to commands
// can be tested on its own.
import type { SaveEvery } from './autosave';
import type { UiSound } from '../shared/audio';
import type { Act, Command, PlanDraft, ProjectCrew } from '../shared/commands';
import { FIXED_ZERO, type Fixed } from '../shared/fixed';
import type { BuildingTypeId, DraftId, GroundId, GroupId, LineId, LineWorkId, OrderId, PlotId, PowerId, ReceiptId, SeatId, SiteId, TechniqueId } from '../shared/ids';
import type { IntentType } from '../shared/input';
import type { KeyAction, Keys } from '../shared/keys';
import type { FindScenario, Lobby } from '../shared/net';
import type { RenderQuality } from '../shared/render';
import type { Scenario } from '../shared/scenario';
import type { Asker } from '../shared/ask';
import type { SimApi } from '../shared/sim';
import type { AmendmentTerms, DraftTerms, WorldState } from '../shared/state';
import type { MandateTerms, OrderTerms, ThesisTerms } from '../shared/terms';
import type { CameraScale, MapMode, MapOverlay, PickFor, PickResult, ScreenPoint, Target } from '../shared/view';
import type { News, NewsKind, Tell } from './news';
import { DEFAULTS, type SettingsTab } from './settings';
import type { Heard } from './adviser';
import type { Over, Tip } from './tips';
import type { BuildingSpot, BuildingTypeDef, LinePlace, TrackSpot } from '../shared/works';

/** The full tables of a game, in the order they turn. They open from the strip; the map lies under them. */
export const SHEETS = ['plan', 'timetable', 'weeks', 'kits', 'congress', 'minutes'] as const;
export type Sheet = typeof SHEETS[number];
export type Screen = 'title' | 'new' | 'scenarios' | 'solo' | 'lobby' | 'saves' | 'settings' | 'map' | 'end' | Sheet;

/** An entry of the build menu. */
export type Menu = BuildingTypeDef['menu'];
export const MENUS: readonly Menu[] = ['rail', 'stores', 'kitchens', 'care', 'homes', 'water', 'works'];
/** What is being placed. */
export type Placing = { kind: 'building'; building: BuildingTypeId; spot: BuildingSpot } | { kind: 'line'; work: LineWorkId; place: LinePlace };

/** A sheet laid over the page. Only its cells can be reached while it lies there. */
export type Panel =
  /** A card: of missed needs, or of projects that stand still. */
  | { kind: 'shortage'; index: number; of?: 'stalls' }
  /** What is selected on the map. */
  | { kind: 'thing' }
  /** What can be built, under one entry of the menu. */
  | { kind: 'build'; menu: Menu; plot: PlotId | null; /** Also what fits nowhere here, with the reason. */ all?: boolean }
  /** A ghost that was put down: who builds it, and whether it is sent now. */
  | { kind: 'place'; what: Placing; start: boolean; crews: readonly ProjectCrew[] }
  /** What a district can load against what is booked there. */
  | { kind: 'loading'; ground: GroundId }
  | { kind: 'technique'; order: OrderId | null; site: SiteId; technique: TechniqueId }
  | { kind: 'receipt'; receipt: ReceiptId; group: number }
  | { kind: 'order'; order: OrderId }
  | { kind: 'rota'; group: GroupId }
  | { kind: 'offer'; terms: OrderTerms; recipient: SeatId }
  | { kind: 'draft'; role: 'repair' | 'alternative'; terms: DraftTerms }
  | { kind: 'amend'; draft: DraftId; version: number; terms: AmendmentTerms }
  | { kind: 'thesis'; order: OrderId; terms: ThesisTerms }
  | { kind: 'line'; line: LineId }
  | { kind: 'power'; power: PowerId; mandate: MandateTerms }
  /** What may come in a round, and what can be done about it. */
  | { kind: 'forecast'; condition: number; round: number }
  | { kind: 'desk' }
  /** What the game opened with beside what holds now. */
  | { kind: 'record' }
  | { kind: 'menu' }
  /** Waits for the key that an action is to have. */
  | { kind: 'key'; action: KeyAction }
  /** Asks once before something is lost: leaving, closing, loading a save by its number, or putting a tab of the settings back. */
  | { kind: 'sure'; of: 'quit' | 'shut' | 'reset' | number }
  | { kind: 'typing'; field: 'name' | 'code' | 'save'; value: string };

/** A wagon in the hand, on its way to another round. */
export interface Held {
  order: OrderId;
  from: number;
  /** The round it hangs over, or null when it is off the timetable. */
  over: number | null;
  amount: Fixed;
}

export interface Settings {
  /** When the game saves itself. */
  autosave: SaveEvery;
  /** How many autosaves stay. */
  keepSaves: number;
  /** The secretary who shows a new player the screen. */
  adviser: Heard;
  /** What is done with each kind of news. */
  tell: Readonly<Record<NewsKind, Tell>>;
  /** How large the interface is drawn, as a share of its first size. */
  size: number;
  /** Null where the map has no levels to choose from. */
  quality: RenderQuality | null;
  /** Whether the sun throws shadows on the map. */
  shadows: boolean;
  /** The most pictures a second; 0 is as many as the screen shows. */
  fps: number;
  master: number; score: number; effects: number;
  /** No sound while another window is in front. */
  hush: boolean;
  /** The key of each action. */
  keys: Keys;
  /** Whether the controller shakes. */
  buzz: boolean;
  panSpeed: number;
  /** Whether the map moves while the mouse is at the edge of the window. */
  edge: boolean;
  stillness: boolean;
  /** Seconds the pointer rests before a tooltip opens. */
  tipWait: number;
}

export interface Model {
  screen: Screen;
  /** The cell in focus on each page and panel, by its name. */
  focus: Record<string, string>;
  panels: readonly Panel[];
  desks: readonly [PlanDraft, PlanDraft];
  desk: 0 | 1;
  held: Held | null;
  /** The round of the year whose trains are shown, or null for the one that runs. */
  trainRound: number | null;
  /** The radial menu: what is aimed at, the ring that is open, and the plot it was opened over. */
  radial: { aim: number | null; menu?: Menu; plot?: PlotId | null } | null;
  notice: string | null;
  /** What happened and has not been read yet: one sentence at a time, the next when it was opened or put away. */
  news: readonly News[];
  /** What this seat last asked for each train, and in what words an agreement to it is told. */
  asked: Readonly<Record<number, { wish: string; words: string }>>;
  /** The stage for which a first press of ready has already been answered with a warning. */
  warnedStage: number | null;
  /** Plan years ahead of the present one on the delegation sheet. */
  yearAhead: number;
  /** The kit order open on the kits sheet. */
  kit: OrderId | null;
  settings: Settings;
  /** The tab of the settings that is open. */
  tab: SettingsTab;
  /** Where settings and saves were opened from in a game, and where they lead back to. */
  from: Screen;
  setup: {
    scenario: number; seat: number; line: LineId | null; name: string; code: string;
    /** Whether the game that is being set up opens a room for friends. */
    friends: boolean;
    /** The screen the open room was entered from, where leaving it leads back to. */
    door: 'title' | 'solo' | 'saves';
  };
  selection: Target | null;
  /** The alert the cursor stands on, by its key. */
  alert: string | null;
  /** What confirm and back mean on the map. */
  mode: MapMode;
  /** The siding as it was when the button went down on it, while it is held and can be drawn out longer. */
  laid: TrackSpot | null;
  overlay: MapOverlay;
  /** Open tooltips, each hanging on a word of the one before. */
  tips: readonly Tip[];
  /** The button of the adviser's card that the keys stand on, or null while they are elsewhere. */
  secretary: 'next' | 'skip' | null;
  /** What was asked about a step of the first year: to mark the control, or the reason. */
  taught?: { step: string; how: boolean; why: boolean };
  /** A place of the Congress that is being looked at. The next press goes back to the hall. */
  shown: Target | null;
}

/** What a step asks of the world outside the model. */
export type Effect =
  | { type: 'playOffline'; scenarioKey: string; seat: SeatId; line: LineId | null }
  | { type: 'host'; name: string; scenarioKey: string; save: number | null; /** The place that was chosen before the room was opened. */ seat?: SeatId; line?: LineId | null }
  | { type: 'join'; code: string; name: string }
  | { type: 'resume'; save: number }
  | { type: 'save'; name: string }
  | { type: 'eraseSave'; save: number }
  | { type: 'lobby'; act: (lobby: Lobby) => void }
  | { type: 'leaveLobby' }
  | { type: 'settings'; settings: Settings }
  /** Puts the packaged game on the full screen, or in a window. */
  | { type: 'full'; on: boolean }
  | { type: 'quit' }
  /** Closes the packaged game itself. */
  | { type: 'shut' }
  /** Goes over to the new version that the packaged game has fetched. */
  | { type: 'update' };

export interface Result {
  model: Model;
  commands?: Command[];
  effects?: Effect[];
  sound?: UiSound;
  /** Where the camera should go. */
  look?: { target: Target; scale: CameraScale };
  /** Where the cursor jumps to. */
  cursor?: ScreenPoint;
}

/** A save as the list shows it. */
export interface SaveRow { name: string; scenario: string; seats: string; /** Made by the game itself. */ auto?: boolean; /** Made as the player left the game. */ left?: boolean; /** The day and the time, where they are known. */ when?: string; /** The year and the round, where they are known. */ round?: string; /** Made by another version of the game or of its scenario, or of a scenario that has left the game. It cannot be played. */ old?: boolean; /** Of a scenario that is played alone: no room can be opened on it. */ alone?: boolean }

/** Everything a page is built from beside the model. */
export interface Env {
  scenario: Scenario | null;
  /** The world as it stands. Null in the menus. */
  state: WorldState | null;
  /** Null for a spectator. */
  seat: SeatId | null;
  /** Changes whenever the state may have changed in a way that alters a preview. */
  epoch: string;
  /** Whether a costly trial of what is in the hand may be worked now. Not while the hand moves: what it held before is still known. */
  calm: boolean;
  sim: Omit<SimApi, 'createSim'>;
  /** Asks the simulation without waiting for it. Without one, `sim` answers at once. */
  asker?: Asker | undefined;
  label(intent: IntentType): string;
  scenarioKeys: readonly string[];
  findScenario: FindScenario;
  lobby: Lobby | null;
  saves: readonly SaveRow[];
  /** Something the room or the session has to say, or null. */
  problem: string | null;
  /** What the packaged game says of a new version, or null. */
  update?: string | null;
  /** Nobody else is in this game, so it can wait. */
  alone?: boolean;
  /** Whether leaving now would lose something that no save holds. */
  loses?(): boolean;
  /** Name of the button for an intent on the connected controller, or null without one. */
  padLabel?(intent: IntentType): string | null;
  /** Whether the packaged game has the full screen. Missing where there is no window to change. */
  full?: boolean | null;
  /** Seats the game waits for. */
  waitingFor: readonly SeatId[];
  /** What lies under a point: a cell, one of its two steps, bare paper, or null for the open map. */
  hit(at: ScreenPoint): Hit | null;
  /** What lies under a point that can be explained, on the page or in a tooltip. */
  tipAt?(at: ScreenPoint): Over | null;
  /** Whether a thing that can be explained is on the screen at all. */
  seen?(at: string): boolean;
  /** Width of each pin, including any words beside its mark. */
  pinWidths?: ReadonlyMap<string, number>;
  pick(at: ScreenPoint, wanted?: PickFor): PickResult;
  pickToward(at: ScreenPoint, degrees: number, wanted?: PickFor): PickResult;
  /** Where things and cells are on the screen, or null when out of sight or not known. */
  project(target: Target): ScreenPoint | null;
  projectCell(ground: GroundId, x: number, y: number): ScreenPoint | null;
  bearing(target: Target): number | null;
  /** The ground in the middle of the window, or null. */
  ground: GroundId | null;
  /** The part of the window that no strip covers. */
  clear: { left: number; top: number; right: number; bottom: number };
  /** The cursor on the map. */
  cursor: ScreenPoint;
}

export type Hit = { cell: string; step: -1 | 0 | 1 } | { paper: 'panel' | 'page' };

/** Env with a game in it. */
export type Game = Env & { scenario: Scenario; state: WorldState };
export const inGame = (env: Env): env is Game => env.state !== null && env.scenario !== null;

const emptyDesk = (seat: SeatId, name: string): PlanDraft => ({ seat, name, commands: [] });

export function openingModel(seat: SeatId | null = null): Model {
  const s = seat ?? (0 as SeatId);
  return {
    screen: 'title', focus: {}, panels: [], desks: [emptyDesk(s, 'A'), emptyDesk(s, 'B')], desk: 0, held: null, trainRound: null, radial: null,
    notice: null, news: [], asked: {}, warnedStage: null, yearAhead: 0, kit: null, selection: null, alert: null, mode: { kind: 'inspect' }, laid: null, overlay: 'none', tips: [], secretary: null, shown: null,
    settings: DEFAULTS, tab: 'game', from: 'map',
    setup: { scenario: 0, seat: 0, line: null, name: 'Delegate', code: '', friends: false, door: 'title' },
  };
}

/** The name the focus of a page or panel is remembered by. */
export const placeOf = (m: Model): string => { const p = m.panels[m.panels.length - 1]; return p ? `${m.screen}/${m.panels.length}:${p.kind}` : m.screen; };

/** A command from this seat, for the round it is looking at. */
export function command<A extends Act>(env: Game, act: A): Command {
  return { seat: env.seat ?? (0 as SeatId), round: env.state.clock.round, ...act } as Command;
}

export const INSPECT: MapMode = { kind: 'inspect' };
/** Back to looking, with nothing in the hand. */
export const looking = (model: Model): Model => ({ ...model, mode: INSPECT, laid: null });
export const go = (model: Model, change: Partial<Model>, sound: UiSound = 'confirm'): Result => ({ model: { ...model, ...change }, sound });
export const refuse = (model: Model, notice: string): Result => ({ model: { ...model, notice }, sound: 'refuse' });
/** Screens that lie over a game and lead back to it. */
export const OVER_GAME: readonly Screen[] = ['settings', 'saves'];
/** Whether a game that is played alone waits: while its menu is open, or what the menu opened. */
export const waits = (m: Model): boolean => OVER_GAME.includes(m.screen) || m.panels.some((p) => p.kind === 'menu');
export const openPanel = (model: Model, panel: Panel): Result => go(model, { panels: [...model.panels, panel] }, 'paper');
export const closePanel = (model: Model): Result => go(model, { panels: model.panels.slice(0, -1) }, 'back');
/** Replaces the panel on top, for example when one of its terms changed. */
export const changePanel = (model: Model, panel: Panel): Result => go(model, { panels: [...model.panels.slice(0, -1), panel] }, 'move');
/** Sends acts that bind at once and clears the panel they came from. */
export function send(model: Model, env: Game, acts: Act[], options: { close?: boolean; notice?: string; sound?: UiSound } = {}): Result {
  if (env.seat === null) return refuse(model, 'You are watching. Only a delegation can change things.');
  return {
    model: { ...model, panels: options.close ? model.panels.slice(0, -1) : model.panels, notice: options.notice ?? null },
    commands: acts.map((a) => command(env, a)), sound: options.sound ?? 'stamp',
  };
}
export const clampAt = (v: number, low: Fixed = FIXED_ZERO, high: number = Number.MAX_SAFE_INTEGER): Fixed => Math.max(low, Math.min(high, v)) as Fixed;
