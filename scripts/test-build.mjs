// A test version records whole games (src/monitor/record). Only HP_TEST_BUILD=1 makes one: without it that code is in no bundle
// (docs/BEFORE-RELEASE.md). The tests run with it, and tests/monitor/record/bundle.test.mjs builds both.
import { execFileSync } from 'node:child_process';

const { HP_TEST_BUILD, VITEST } = process.env;
export const testBuild = HP_TEST_BUILD === '1' || (VITEST === 'true' && HP_TEST_BUILD !== '0');
export const commit = testBuild ? execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8' }).trim() : '';
