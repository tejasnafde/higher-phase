// What src/sim offers. Interfaces only. Everything here is deterministic: the
// same scenario, seed and commands give the same bytes on every machine.
import type { Command, PlanDraft } from './commands';
import type { SimEvent } from './events';
import type { Fixed } from './fixed';
import type { DraftId, ProjectId, SeatId, SiteId, TechniqueId } from './ids';
import type { Scenario } from './scenario';
import type { BotReason, Comparison, DraftTerms, KitReason, ShortageCard, SowingNeed, SowingReason, WorldState } from './state';
import type { WorkWhat } from './works';

/** What one bot does in a turn, and for some acts what decided it. The state keeps the reason, so it travels with the act. */
export interface BotAct {
  /** The command, from the bot's own seat. */
  command: Command;
  /** What decided it, for a vote, a change of crop, a kit or help with a railhead. */
  reason?: BotReason | SowingReason | SowingNeed | KitReason;
}

/** A running world, whatever engine turns it: the grain line (`Sim` below) or the campaign (src/engine). */
export interface SimOf<State, Command, Event, Act> {
  /** The world now. Read only for everyone but the sim; a step may change it in place. */
  readonly state: State;
  /**
   * Advances one lockstep turn. Applies the commands in seat order and then in
   * the order given, moves the clock at the shared speed, and works a dispatch
   * round when it is full or every seat is ready.
   *
   * Without `bots` the sim works out what the bots do, and `acted` tells it. Only
   * the host of a game does that. With `bots`, the acts the host sent, it
   * applies those and asks no bot; the state is then the same as the host's.
   */
  step(commands: readonly Command[], bots?: readonly Act[]): Event[];
  /** What the bots did in the last step, as it was before it was worked. */
  readonly acted: readonly Act[];
  /** The whole state as bytes, equal for equal states. */
  snapshot(): Uint8Array;
  /** Replaces the whole state. Afterwards the same commands give the same results as before the snapshot. */
  restore(bytes: Uint8Array): void;
  /** An unsigned 32-bit hash of the state, for comparing peers. */
  hash(): number;
}

/** A running world of the grain line. */
export type Sim = SimOf<WorldState, Command, SimEvent, BotAct>;

/** Opens a scenario. The seed feeds the one random generator. */
export type CreateSim = (scenario: Scenario, seed: number) => Sim;

/**
 * Replays the plan on reported stocks for a fixed number of rounds, with the
 * draft's commands applied, and says where it does not close. Pure: it changes
 * nothing. Cards come soonest first, then by region, then by good.
 */
export type PreviewPlan = (state: WorldState, scenario: Scenario, draft: PlanDraft) => ShortageCard[];

/** What a bot in this seat would send now. Pure, and in the order it would send them. */
export type BotCommands = (state: WorldState, scenario: Scenario, seat: SeatId) => Command[];

/** Compares a Congress draft with carrying on as now, on the four rows. Null gives the row for carrying on. Pure. */
export type CompareDraft = (state: WorldState, scenario: Scenario, draft: DraftTerms | null) => Comparison;

/** How a seat's bot would vote now, and the first difference that decides it. Pure. */
export type PreviewVote = (
  state: WorldState, scenario: Scenario, seat: SeatId, ballot: 'draftVote' | 'finalVote',
) => { choice: DraftId | null; reason: BotReason };

/** What one more kit is worth at a site. It cannot see who can stop the machine, and the screen says so. */
export interface KitValue {
  /** The site. */
  site: SiteId;
  /** The technique the kit would bring. */
  technique: TechniqueId;
  /** Shifts a week it would return, net. */
  shifts: Fixed;
  /** Needs it would meet that are now missed, over the rounds looked at. */
  needsMet: Fixed;
}

/** Values one more kit at every site that has room, in site order. Pure. */
export type ValueKits = (state: WorldState, scenario: Scenario) => KitValue[];

/** What will become of one project if the plan stays as it is. */
export interface ProjectForecast {
  /** The project. One that is only on the desk has the number it would be given. */
  project: ProjectId;
  /** What it is for. */
  what: WorkWhat;
  /** The round from which it would be in use, or null when that is past the rounds looked at. */
  readyRound: number | null;
  /** Why it would stand still, or null when it would not. */
  card: ShortageCard | null;
}

/** What building something would change. */
export interface WorksPreview {
  /** Every project, those of the draft included, by id. */
  projects: ProjectForecast[];
  /** The four rows with the draft. */
  withDraft: Comparison;
  /** The four rows as the plan stands. */
  asNow: Comparison;
}

/**
 * Replays the plan with a draft's commands, its building acts among them, and says when each project would
 * be in use and what it would take from others. The build ghost shows it before the player confirms. Pure.
 */
export type PreviewWorks = (state: WorldState, scenario: Scenario, draft: PlanDraft) => WorksPreview;

/** All of src/sim, as one object that main.ts hands to net and ui. */
export interface SimApi {
  /** Opens a world. */
  createSim: CreateSim;
  /** Shortage cards for a plan on the desk. */
  previewPlan: PreviewPlan;
  /** A bot's commands. */
  botCommands: BotCommands;
  /** A Congress draft on four rows. */
  compareDraft: CompareDraft;
  /** A bot's vote before it is cast. */
  previewVote: PreviewVote;
  /** The most wanted kit. */
  valueKits: ValueKits;
  /** What building something would change. Missing until job 8 of docs/BUILD_PLAN.md has built it; the ghost then shows validity alone. */
  previewWorks?: PreviewWorks;
}
