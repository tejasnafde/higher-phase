import type { SimApi } from '../shared/sim';

// Stub. Job 1 of docs/BUILD_PLAN.md builds the world behind these signatures.
function notImplemented(what: string): never {
  throw new Error(`sim.${what}: not implemented`);
}

/** The deterministic world: rounds, planner, Congress and bots. */
export const simApi: SimApi = {
  createSim: () => notImplemented('createSim'),
  previewPlan: () => notImplemented('previewPlan'),
  botCommands: () => notImplemented('botCommands'),
  compareDraft: () => notImplemented('compareDraft'),
  previewVote: () => notImplemented('previewVote'),
  valueKits: () => notImplemented('valueKits'),
};
