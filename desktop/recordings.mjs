// In a test version only: writes the recordings of the page (src/monitor/record) into files, in the folder of the saves and
// the log. build-info.mjs lays this file into the package only with HP_TEST_BUILD=1.
//   recordings/<game>/own-<recording>.ndjson     what was recorded here
//   recordings/<game>/player-<number>.ndjson     what another player's machine sent, numbered here
import { closeSync, existsSync, mkdirSync, openSync, readdirSync, rmSync, statSync, writeSync } from 'node:fs';
import path from 'node:path';

const EVERY_MS = 3000;
const GAMES_KEPT = 20;
const MAX_FILE = 16 * 2 ** 20;
const ID = /^[0-9a-f]{16}$/;
const whole = (v, most) => Number.isSafeInteger(v) && v >= 0 && v <= most;

/** Writes one piece at its place, so that the same piece twice does no harm. False when it is not in order. */
export function writePiece(folder, { game, number, id, at, text }) {
  if (!ID.test(game) || !ID.test(id) || !whole(number, 1e6) || !whole(at, MAX_FILE) || typeof text !== 'string' || at + text.length > MAX_FILE || /[^\x00-\x7f]/.test(text)) return false;
  const home = path.join(folder, game);
  const file = path.join(home, number === 0 ? `own-${id}.ndjson` : `player-${number}.ndjson`);
  const there = existsSync(file);
  if (at > (there ? statSync(file).size : 0)) return false;
  mkdirSync(home, { recursive: true });
  const f = openSync(file, there ? 'r+' : 'w');
  try { writeSync(f, text, at, 'latin1'); } finally { closeSync(f); }
  return true;
}
/** Keeps the newest games. */
export function prune(folder, keep = GAMES_KEPT) {
  if (!existsSync(folder)) return;
  const games = readdirSync(folder).filter((n) => ID.test(n)).map((n) => ({ n, at: Math.max(...readdirSync(path.join(folder, n)).map((f) => statSync(path.join(folder, n, f)).mtimeMs), 0) })).sort((a, b) => b.at - a.at);
  for (const { n } of games.slice(keep)) rmSync(path.join(folder, n), { recursive: true, force: true });
}

/** `page` runs a script in the page that is shown, or gives null. */
export function startRecordings(folder, page, log) {
  log('Test version: games are recorded');
  let busy = false;
  const look = async () => {
    if (busy) return;
    busy = true;
    try {
      const pieces = (await page('globalThis.recordings?.unfiled() ?? []')) ?? [];
      const written = pieces.filter((p) => writePiece(folder, p)).map(({ game, number, id, at, text }) => ({ game, number, id, at: at + text.length }));
      // What is not in order here, for example after the folder was emptied, comes again from its beginning.
      const again = pieces.filter((p) => !written.some((w) => w.id === p.id && w.number === p.number && w.game === p.game) && p.at > 0).map(({ game, number, id }) => ({ game, number, id, at: 0 }));
      if (written.length + again.length > 0) await page(`globalThis.recordings?.filed(${JSON.stringify([...written, ...again])})`);
    } catch (error) {
      log(`Recording not written: ${error}`);
    } finally {
      busy = false;
    }
  };
  try { prune(folder); } catch (error) { log(`Old recordings not removed: ${error}`); }
  setInterval(look, EVERY_MS);
}
