// What the interface remembers between frames, and what it can see. The model
// is replaced and never changed in place, so a step from intents to commands
// can be tested on its own.
import type { UiSound } from '../shared/audio';
import type { Act, Command, PlanDraft } from '../shared/commands';
import { FIXED_ZERO, type Fixed } from '../shared/fixed';
import type { DraftId, GroupId, LineId, OrderId, PowerId, ReceiptId, SeatId, SiteId, TechniqueId } from '../shared/ids';
import type { IntentType } from '../shared/input';
import type { FindScenario, Lobby } from '../shared/net';
import type { Scenario } from '../shared/scenario';
import type { SimApi } from '../shared/sim';
import type { AmendmentTerms, DraftTerms, WorldState } from '../shared/state';
import type { MandateTerms, OrderTerms, ThesisTerms } from '../shared/terms';
import type { PickResult, ScreenPoint, Target } from '../shared/view';

/** The sheets of a game, in the order the shoulder buttons turn them. */
export const SHEETS = ['plan', 'timetable', 'weeks', 'kits', 'congress', 'minutes'] as const;
export type Sheet = typeof SHEETS[number];
export type Screen = 'title' | 'solo' | 'lobby' | 'saves' | 'settings' | 'map' | 'end' | Sheet;

/** A sheet laid over the page. Only its cells can be reached while it lies there. */
export type Panel =
  | { kind: 'shortage'; index: number }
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
  | { kind: 'desk' }
  | { kind: 'menu' }
  | { kind: 'typing'; field: 'name' | 'code' | 'save'; value: string };

/** A wagon in the hand, on its way to another round. */
export interface Held {
  order: OrderId;
  from: number;
  /** The round it hangs over, or null when it is off the timetable. */
  over: number | null;
  amount: Fixed;
}

export interface Settings { master: number; score: number; effects: number; largeText: boolean; stillness: boolean }

export interface Model {
  screen: Screen;
  /** The cell in focus on each page and panel, by its name. */
  focus: Record<string, string>;
  panels: readonly Panel[];
  desks: readonly [PlanDraft, PlanDraft];
  desk: 0 | 1;
  held: Held | null;
  radial: { aim: number | null } | null;
  notice: string | null;
  /** The stage for which a first press of ready has already been answered with a warning. */
  warnedStage: number | null;
  /** Plan years ahead of the present one on the delegation sheet. */
  yearAhead: number;
  /** The kit order open on the kits sheet. */
  kit: OrderId | null;
  settings: Settings;
  setup: { scenario: number; seat: number; line: LineId | null; name: string; code: string };
  selection: Target | null;
}

/** What a step asks of the world outside the model. */
export type Effect =
  | { type: 'playOffline'; scenarioKey: string; seat: SeatId; line: LineId | null }
  | { type: 'host'; name: string; scenarioKey: string; save: number | null }
  | { type: 'join'; code: string; name: string }
  | { type: 'resume'; save: number }
  | { type: 'save'; name: string }
  | { type: 'eraseSave'; save: number }
  | { type: 'lobby'; act: (lobby: Lobby) => void }
  | { type: 'leaveLobby' }
  | { type: 'settings'; settings: Settings }
  | { type: 'quit' };

export interface Result {
  model: Model;
  commands?: Command[];
  effects?: Effect[];
  sound?: UiSound;
}

/** A save as the list shows it. */
export interface SaveRow { name: string; scenario: string; seats: string }

/** Everything a page is built from beside the model. */
export interface Env {
  scenario: Scenario | null;
  /** The world as it stands. Null in the menus. */
  state: WorldState | null;
  /** Null for a spectator. */
  seat: SeatId | null;
  /** Changes whenever the state may have changed in a way that alters a preview. */
  epoch: string;
  sim: Omit<SimApi, 'createSim'>;
  label(intent: IntentType): string;
  scenarioKeys: readonly string[];
  findScenario: FindScenario;
  lobby: Lobby | null;
  saves: readonly SaveRow[];
  /** Something the room or the session has to say, or null. */
  problem: string | null;
  /** Seats the game waits for. */
  waitingFor: readonly SeatId[];
  /** What lies under a point: a cell, one of its two steps, bare paper, or null for the open map. */
  hit(at: ScreenPoint): Hit | null;
  pick(at: ScreenPoint): PickResult;
  pickToward(at: ScreenPoint, degrees: number): PickResult;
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
    screen: 'title', focus: {}, panels: [], desks: [emptyDesk(s, 'A'), emptyDesk(s, 'B')], desk: 0, held: null, radial: null,
    notice: null, warnedStage: null, yearAhead: 0, kit: null, selection: null,
    settings: { master: 8, score: 8, effects: 8, largeText: false, stillness: false },
    setup: { scenario: 0, seat: 0, line: null, name: 'Delegate', code: '' },
  };
}

/** A command from this seat, for the round it is looking at. */
export function command<A extends Act>(env: Game, act: A): Command {
  return { seat: env.seat ?? (0 as SeatId), round: env.state.clock.round, ...act } as Command;
}

export const go = (model: Model, change: Partial<Model>, sound: UiSound = 'confirm'): Result => ({ model: { ...model, ...change }, sound });
export const refuse = (model: Model, notice: string): Result => ({ model: { ...model, notice }, sound: 'refuse' });
export const openPanel = (model: Model, panel: Panel): Result => go(model, { panels: [...model.panels, panel] }, 'paper');
export const closePanel = (model: Model): Result => go(model, { panels: model.panels.slice(0, -1) }, 'back');
/** Replaces the panel on top, for example when one of its terms changed. */
export const changePanel = (model: Model, panel: Panel): Result => go(model, { panels: [...model.panels.slice(0, -1), panel] }, 'move');
/** Sends acts that bind at once and clears the panel they came from. */
export function send(model: Model, env: Game, acts: Act[], options: { close?: boolean; notice?: string; sound?: UiSound } = {}): Result {
  if (env.seat === null) return refuse(model, 'You are watching. A seat acts for itself.');
  return {
    model: { ...model, panels: options.close ? model.panels.slice(0, -1) : model.panels, notice: options.notice ?? null },
    commands: acts.map((a) => command(env, a)), sound: options.sound ?? 'stamp',
  };
}
export const clampAt = (v: number, low: Fixed = FIXED_ZERO, high: number = Number.MAX_SAFE_INTEGER): Fixed => Math.max(low, Math.min(high, v)) as Fixed;
