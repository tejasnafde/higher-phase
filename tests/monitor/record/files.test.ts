// Plays recorded games again, without a screen. Recordings never lie in this repository, so without a name it does nothing:
//   HP_RECORDINGS=<file, or folder with .ndjson files> corepack pnpm exec vitest run tests/monitor/record/files.test.ts
// @ts-expect-error There are no types of node here.
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { expect, test } from 'vitest';
import { playAgain, readRecording } from '../../../src/monitor/record/format';
import { open } from './open';

const from = (globalThis as unknown as { process: { env: Record<string, string | undefined> } }).process.env['HP_RECORDINGS'];
const files: string[] = !from ? [] : statSync(from).isDirectory() ? (readdirSync(from, { recursive: true }) as string[]).filter((f) => f.endsWith('.ndjson')).map((f) => `${from}/${f}`) : [from];

test.skipIf(files.length === 0)('recorded games play again', () => {
  for (const file of files) {
    const recording = readRecording(readFileSync(file, 'utf8'));
    const begun = performance.now();
    const played = playAgain(recording, open);
    const { version, commit, seat } = recording.head;
    console.log(JSON.stringify({ file, version, commit, seat, ...played, ms: Math.round(performance.now() - begun) }));
    expect(played.differs, file).toBeNull();
    expect(played.checked, file).toBeGreaterThan(0);
  }
});
