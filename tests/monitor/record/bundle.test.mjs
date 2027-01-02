// Builds the game both ways and looks into the files: a version without the switch may hold nothing that records.
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, expect, test } from 'vitest';

const root = join(import.meta.dirname, '../../..');
const out = mkdtempSync(join(tmpdir(), 'higher-phase-bundle-'));
afterAll(() => rmSync(out, { recursive: true, force: true }));
const build = (name, flag) => {
  const { VITEST: _, HP_TEST_BUILD: __, NODE_ENV: ___, ...env } = process.env;
  const to = join(out, name);
  execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', to, '--logLevel', 'error'], { cwd: root, env: { ...env, ...(flag ? { HP_TEST_BUILD: flag } : {}) }, stdio: 'pipe' });
  return to;
};
const look = (folder) => spawnSync(process.execPath, [join(root, 'desktop/release.mjs'), 'clean', folder], { encoding: 'utf8' });

test('the release check finds the recorder in a test version and nothing in any other', () => {
  const plain = look(build('plain', undefined));
  expect(plain.stderr).toBe('');
  expect(plain.status).toBe(0);
  const recording = look(build('test', '1'));
  expect(recording.status).toBe(1);
  expect(recording.stderr).toMatch(/records games/);
});
