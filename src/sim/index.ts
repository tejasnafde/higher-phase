import type { SimApi } from '../shared/sim';
import { botCommands, previewVote } from './bots';
import { createSim } from './clock';
import { compareDraft, previewPlan, valueKits } from './planner';

/** The deterministic world: rounds, planner, Congress and bots. */
export const simApi: SimApi = { createSim, previewPlan, botCommands, compareDraft, previewVote, valueKits };
