import type { CreateAudio } from '../shared/audio';

/** Stub: silent. Job 7 of docs/BUILD_PLAN.md writes the score and the effects. */
export const createAudio: CreateAudio = () => ({
  resume() {},
  update() {},
  play() {},
  setVolume() {},
  setIntensity() {},
  dispose() {},
});
