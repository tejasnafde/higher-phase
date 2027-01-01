// Starts the packaged app with a fresh profile, plays the first scenario with
// bots for a minute, and fails if anything is off.
// Usage: node check.mjs <the app's executable> [folder for pictures] [--full-screen]
// The window takes neither the mouse nor the keyboard. Only --full-screen does,
// for about 20 seconds at the end: use it where nobody is working.
import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { _electron } from 'playwright-core';

const takesScreen = process.argv.includes('--full-screen');
const [exe, shots = 'shots'] = process.argv.slice(2).filter((a) => !a.startsWith('--'));
if (!exe) throw new Error('Give the path to the executable of the packaged app');
mkdirSync(shots, { recursive: true });
const profile = mkdtempSync(path.join(tmpdir(), 'higher-phase-check-'));

let failed = 0;
function report(name, ok, detail = '') {
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail === '' ? '' : `: ${detail}`}`);
}
const wait = (ms) => new Promise((done) => setTimeout(done, ms));

async function start(...extra) {
  const app = await _electron.launch({ executablePath: exe, args: ['--mute-audio', `--user-data-dir=${profile}`, ...extra], timeout: 90_000 });
  const child = app.process();
  const exited = new Promise((done) => child.once('exit', (code, signal) => done(signal ?? code)));
  const page = await app.firstWindow();
  // The first run of a profile waits for a key when the map is ready. Later runs go on to the menu.
  await page.waitForSelector('.dawn.ready', { timeout: 120_000, state: 'attached' });
  await page.mouse.click(5, 5);
  await page.waitForSelector('.title', { timeout: 60_000, state: 'attached' });
  return {
    app, child, page,
    /** Through Electron's own way in: Playwright's keys go past the shell. */
    key: (keyCode, modifiers = []) => app.evaluate(({ BrowserWindow }, k) => {
      for (const type of ['keyDown', 'keyUp']) BrowserWindow.getAllWindows()[0].webContents.sendInputEvent({ type, ...k });
    }, { keyCode, modifiers }),
    ended: () => Promise.race([exited, wait(15_000).then(() => 'still running')]),
  };
}

let run = await start('--check');
try {
  const { app, page, key } = run;
  const bad = [];
  const asked = [];
  page.on('requestfailed', (r) => bad.push(`failed: ${r.url()} ${r.failure()?.errorText}`));
  page.on('response', (r) => {
    asked.push(r.url());
    if (r.status() >= 400) bad.push(`${r.status()} ${r.url()}`);
  });
  report('it is the packaged app', await app.evaluate(({ app: a }) => a.isPackaged));
  await wait(3000);
  await page.screenshot({ path: path.join(shots, '1-title.png') });
  report('the title page has a way out', await page.locator('[data-f="shut"]').isVisible());

  for (const step of ['new', 'scenarios', 'place']) { await page.click(`[data-f="${step}"]`); await wait(500); }
  await wait(500);
  await page.screenshot({ path: path.join(shots, '2-seats.png') });
  await page.click('[data-f="begin"]');
  await page.waitForSelector('.foot', { timeout: 60_000 });
  report('the grain line opens with its build menu', (await page.locator('.builds .entry').count()) > 3);
  report('Quit is out of the way in a game', !(await page.locator('[data-f="shut"]').isVisible()));
  await wait(5000);
  await page.screenshot({ path: path.join(shots, '3-map.png') });

  // Counts the colours of the picture between the strips. A missing map is one flat ground.
  const colours = await app.evaluate(async ({ BrowserWindow }) => {
    const shot = (await BrowserWindow.getAllWindows()[0].webContents.capturePage()).resize({ width: 320 });
    const { width, height } = shot.getSize();
    const bits = shot.toBitmap();
    const seen = new Set();
    for (let y = Math.round(height * 0.15); y < height * 0.8; y++) {
      for (let x = 0; x < width; x++) {
        const at = (y * width + x) * 4;
        seen.add(((bits[at] >> 4) << 8) | ((bits[at + 1] >> 4) << 4) | (bits[at + 2] >> 4));
      }
    }
    return seen.size;
  });
  report('the map is drawn', colours > 60, `${colours} colours`);

  const clock = () => page.evaluate(() => { const el = document.querySelector('.clock .now'); return el ? `${el.textContent} ${el.getAttribute('style')}` : ''; });
  // The bots are ready at once. The round runs when the player is too.
  await key('T');
  const before = await clock();
  await wait(25_000);
  await page.screenshot({ path: path.join(shots, '4-map-later.png') });
  report('the clock runs', before !== (await clock()), `${before} to ${await clock()}`);
  // Out to the region and the globe, and back.
  for (const name of ['5-region', '6-globe']) {
    await key('[');
    await wait(5000);
    await page.screenshot({ path: path.join(shots, `${name}.png`) });
  }
  await key(']');
  await key(']');
  await wait(20_000);

  await key('F8');
  await wait(4000);
  await page.screenshot({ path: path.join(shots, '7-report.png') });
  const zip = readdirSync(profile).find((f) => f.endsWith('.zip'));
  const inside = zip ? readFileSync(path.join(profile, zip)).toString('latin1') : '';
  report('F8 saves the log, a report and a picture', ['report.json', 'higher-phase.log', 'screenshot.png'].every((f) => inside.includes(f)), zip);

  report('no failed requests', bad.length === 0, bad.slice(0, 5).join(' ; '));
  const outside = asked.filter((u) => !/^(app|blob|data):/.test(u));
  report('nothing from the network', outside.length === 0, outside.join(', '));
  const log = readFileSync(path.join(profile, 'higher-phase.log'), 'utf8');
  const errors = log.split('\n').filter((l) => /Page (error|warning)|missing file|context lost|stopped|Shell error|did not start/.test(l));
  report('no errors in the log', errors.length === 0, errors.slice(0, 5).join(' ; '));
  report('the log names the card, the first frame and the map', ['Graphics card in use', 'First frame', 'Loaded', 'Map shown', 'Frames on the map'].every((w) => log.includes(w)));

  await page.click('[data-f="menu"]');
  await wait(500);
  await page.screenshot({ path: path.join(shots, '8-menu.png') });
  await page.click('[data-f="quit"]');
  report('leaving the game brings Quit back', await page.waitForSelector('[data-f="shut"]', { timeout: 5000 }).then(() => true, () => false));

  // After the log was read, because each refusal writes to it.
  const shut = await page.evaluate(async () => {
    const out = {
      node: typeof window.require === 'undefined' && typeof window.process === 'undefined',
      window: window.open('https://example.com') === null,
      request: await fetch('https://example.com').then(() => false, () => true),
      // From a timer: what Playwright runs itself is let past the policy.
      eval: await new Promise((done) => setTimeout(() => { try { done(!Function('return 1')()); } catch { done(true); } })),
      // Refused by nobody listening, and not by the policy.
      roomInTheHouse: await new Promise((done) => {
        try { const s = new WebSocket('ws://127.0.0.1:9'); document.addEventListener('securitypolicyviolation', (e) => e.blockedURI.startsWith('ws') && done(false)); s.onerror = () => setTimeout(done, 200, true); } catch { done(false); }
      }),
    };
    location.href = 'https://example.com';
    return out;
  });
  await wait(1000);
  report('the page is closed in, with sockets open', Object.values(shut).every(Boolean) && page.url().startsWith('app://game/'), JSON.stringify(shut));

  // Playwright waits for the refused navigation, so its own click would hang here.
  const at = await page.evaluate(() => { const r = document.querySelector('[data-f="shut"]').getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; });
  // The game listens for the mouse itself, and a closing page does not answer the click.
  void page.mouse.click(at[0], at[1]).catch(() => {});
  const end = await run.ended();
  report('Quit closes it', end === 0, String(end));
  console.log(`\n${readFileSync(path.join(profile, 'higher-phase.log'), 'utf8')}`);

  if (takesScreen) {
    const full = () => run.app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows()[0].isFullScreen());
    run = await start();
    await wait(3000);
    report('starts in full screen', await full());
    await run.page.screenshot({ path: path.join(shots, '9-full-screen.png') });
    await run.key('Escape');
    await wait(1500);
    report('Escape leaves full screen alone', await full());
    await run.key('F11');
    await wait(3000);
    report('F11 makes it a window', !(await full()));
    await run.page.click('[data-f="shut"]', { noWaitAfter: true });
    report('quits from the window', (await run.ended()) === 0);
    run = await start();
    await wait(3000);
    report('the window is remembered', !(await full()));
    await run.key('Enter', ['alt']);
    await wait(3000);
    report('Alt+Enter goes back to full screen', await full());
    await run.page.click('[data-f="shut"]', { noWaitAfter: true });
    report('quits from full screen', (await run.ended()) === 0);
    report('full screen is remembered', JSON.parse(readFileSync(path.join(profile, 'window.json'), 'utf8')).fullScreen === true);
  }
} finally {
  if (run.child.exitCode === null) run.child.kill('SIGKILL');
  rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 500 });
}
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
