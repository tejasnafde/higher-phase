// Writes which commit the package is made from, for the log, and where it looks
// for new versions. A check bakes in a server and a key of its own by naming
// another file in UPDATES_CONFIG; the finished application takes no such orders.
import { execFileSync } from 'node:child_process';
import { readFileSync, writeFileSync } from 'node:fs';

const git = (...args) => execFileSync('git', args, { cwd: import.meta.dirname, encoding: 'utf8' }).trim();
const commit = git('rev-parse', '--short', 'HEAD') + (git('status', '--porcelain') ? ' with changes' : '');
const { app, releases, publicKey } = JSON.parse(readFileSync(process.env.UPDATES_CONFIG || new URL('updates.json', import.meta.url), 'utf8'));
writeFileSync(new URL('build-info.json', import.meta.url), JSON.stringify({ commit, updates: { app, releases, publicKey } }));
