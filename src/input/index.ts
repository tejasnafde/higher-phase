import type { CreateInput } from '../shared/input';

/** Stub: reports nothing. Job 6 of docs/BUILD_PLAN.md reads the devices. */
export const createInput: CreateInput = () => ({
  device: 'mouse',
  padFamily: null,
  poll: () => [],
  setContext() {},
  label: () => '',
  rumble() {},
  dispose() {},
});
