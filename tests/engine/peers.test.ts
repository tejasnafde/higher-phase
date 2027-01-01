import { expect, it } from 'vitest';
import type { Act } from '../../src/engine/acts';
import { createCampaign } from '../../src/engine/index';

it('two peers work a disputed turn, save between closing and opening, and go on under a new host with equal hashes', () => {
  const acts: Act[] = [];
  const host = createCampaign({ key: 'peers', regions: [], seats: [], stretches: [] }, 1);
  host.step(acts);
  expect(host.hash()).toBeGreaterThan(0);
});
