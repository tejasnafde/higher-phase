// Writes which commit the package is made from, for the log, and where it looks
// for new versions. A check bakes in a server and a key of its own by naming
// another file in UPDATES_CONFIG; the finished application takes no such orders.
// With HP_TEST_BUILD=1 the package also gets the part that writes recorded games
// into files. Without it the folder test-build is empty, and so is the package of it.
import { execFileSync } from 'node:child_process';
import { copyFileSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';

const git = (...args) => execFileSync('git', args, { cwd: import.meta.dirname, encoding: 'utf8' }).trim();
const commit = git('rev-parse', '--short', 'HEAD') + (git('status', '--porcelain') ? ' with changes' : '');
const { app, releases, publicKey } = JSON.parse(readFileSync(process.env.UPDATES_CONFIG || new URL('updates.json', import.meta.url), 'utf8'));
writeFileSync(new URL('build-info.json', import.meta.url), JSON.stringify({ commit, updates: { app, releases, publicKey } }));

const extra = new URL('test-build/', import.meta.url);
rmSync(extra, { recursive: true, force: true });
mkdirSync(extra);
if (process.env.HP_TEST_BUILD === '1') copyFileSync(new URL('recordings.mjs', import.meta.url), new URL('recordings.mjs', extra));
