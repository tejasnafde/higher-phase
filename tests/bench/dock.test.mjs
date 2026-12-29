import { execFileSync } from 'node:child_process';
import { it } from 'vitest';

// Runs scripts/bench/run.mjs where only the tests may be started, such as the owner's Windows laptop. BENCH=parts-4-2,play-16-5 names
// the parts, each with its regions and minutes; without it nothing is timed.
const parts = (process.env['BENCH'] ?? '').split(',').filter(Boolean);
it.skipIf(parts.length === 0)('times the sim', { timeout: 2400000 }, () => {
  for (const [part, regions, minutes] of parts.map((x) => x.split('-'))) {
    console.log(execFileSync(process.execPath, ['--expose-gc', 'scripts/bench/run.mjs', part, regions, minutes], { encoding: 'utf8', maxBuffer: 1e8 }));
  }
});
