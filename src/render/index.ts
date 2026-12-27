import type { CreateRenderer } from '../shared/render';

/** Stub: draws nothing. Job 5 of docs/BUILD_PLAN.md builds the diorama. */
export const createRenderer: CreateRenderer = () => ({
  update() {},
  pick: (at) => ({ target: null, snap: at }),
  pickToward: (at) => ({ target: null, snap: at }),
  project: () => null,
  resize() {},
  dispose() {},
});
