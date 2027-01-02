// The monitor in a real browser, one at a time, on the game itself. Not part of `pnpm test`.
//   BROWSER=<executable> PLAYWRIGHT=<folder of playwright-core> node tests/monitor/browser.mjs check [folder for the panel's picture]
//   ... node tests/monitor/browser.mjs cost <seconds> <pairs>
//   ... node tests/monitor/browser.mjs builds <seconds> <pairs>
// check: breaks the page and the worker on purpose, saves a report with F8 and reads it.
// cost: one game with the monitor on and off by turns, with the card's clock and without, and then what its calls cost by themselves.
// builds: the built game with HP_TEST_BUILD and without it.
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { cpus, loadavg, tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const [mode = 'check', a, b = '3'] = process.argv.slice(2);
// Before vite reads its settings: with the recorder, unless the caller says 0.
process.env.HP_TEST_BUILD ??= '1';
const root = new URL('../..', import.meta.url).pathname;
const { chromium } = await import(pathToFileURL(join(process.env.PLAYWRIGHT, 'index.mjs')).href);
const { createServer } = await import('vite');
const server = await createServer({ root, logLevel: 'error', cacheDir: join(root, 'node_modules/.vite-monitor'), optimizeDeps: { entries: ['index.html', 'tests/monitor/blank.html'] }, server: { port: 5317, strictPort: true, hmr: false, watch: null } });
await server.listen();
const unheld = mode !== 'check' ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [];
const browser = await chromium.launch({ executablePath: process.env.BROWSER, args: ['--headless=new', '--use-angle=metal', ...unheld] });

let failed = 0;
const say = (name, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail === '' ? '' : `: ${detail}`}`); };

async function play(query = '', card = true, site = 'http://localhost:5317/') {
  const page = await (await browser.newContext({ viewport: { width: 1280, height: 720 } })).newPage();
  await page.addInitScript((timed) => {
    // Without the card's clock, and what the calls to it take in the game itself.
    const gl = WebGL2RenderingContext.prototype;
    const ext = gl.getExtension;
    gl.getExtension = function (name) { return !timed && name.startsWith('EXT_disjoint') ? null : ext.call(this, name); };
    window.asked_ = 0;
    for (const name of ['beginQuery', 'endQuery', 'getQueryParameter', 'getParameter']) {
      const call = gl[name];
      gl[name] = function (...args) { const from = performance.now(); const out = call.apply(this, args); window.asked_ += performance.now() - from; return out; };
    }
    const real = window.requestAnimationFrame.bind(window);
    window.frames_ = null;
    window.requestAnimationFrame = (fn) => real((now) => {
      if (window.hold_) { window.go_ = () => { window.go_ = null; window.requestAnimationFrame(fn); }; return; }
      const from = performance.now(); fn(now); window.frames_?.push([from, performance.now() - from]); });
  }, card);
  await page.goto(`${site}${query}`);
  // The first start of a profile waits for a hand when the map is ready.
  await page.waitForSelector('.dawn.ready', { timeout: 120_000, state: 'attached' });
  await page.mouse.click(5, 5);
  const cell = (id) => page.locator(`[data-f="${id}"]`).first();
  await cell('new').waitFor({ timeout: 120_000 });
  for (const id of ['new', 'scenarios', 'place']) await cell(id).click();
  await cell('begin').click();
  await cell('ready').waitFor({ timeout: 120_000 });
  return page;
}
async function saved(page) {
  const file = page.waitForEvent('download', { timeout: 10_000 });
  await page.keyboard.press('F8');
  return JSON.parse(readFileSync(await (await file).path(), 'utf8'));
}

async function check() {
  const page = await play();
  const outside = [];
  page.on('request', (r) => { if (!/^(http:\/\/localhost:5317|blob:|data:)/.test(r.url())) outside.push(r.url()); });
  await page.evaluate(() => {
    const s = JSON.parse(localStorage.getItem('higher-phase:settings') ?? '{}');
    localStorage.setItem('higher-phase:settings', JSON.stringify({ ...s, name: 'Rosa Diaz' }));
  });
  // A walk over the screens, and presses that do nothing.
  for (const key of ['1', '1', '2', '2', 'm', 'Escape']) { await page.keyboard.press(key); await page.waitForTimeout(600); }
  await page.locator('.builds .entry').first().click();
  await page.waitForTimeout(500);
  // The first thing in that menu, put where it may not stand.
  await page.locator('.leaf .cell:not([data-f="close"])').first().click();
  for (const [x, y] of [[640, 300], [300, 250], [900, 480]]) { await page.mouse.move(x, y); await page.waitForTimeout(200); await page.mouse.click(x, y); await page.waitForTimeout(300); }
  await page.keyboard.press('Escape');
  // Taking down where nothing stands is refused, whatever the delegation has.
  for (let i = 0; i < 4 && !(await page.locator('.builds .entry').last().isVisible()); i += 1) { await page.keyboard.press('Escape'); await page.waitForTimeout(500); }
  await page.locator('.builds .entry').last().click();
  await page.waitForTimeout(500);
  await page.mouse.click(500, 560);
  await page.waitForTimeout(500);
  await page.keyboard.press('Escape');
  await page.keyboard.press('t');
  await page.waitForTimeout(13_000);
  await page.keyboard.press('F9');
  await page.waitForTimeout(700);
  if (a) { mkdirSync(a, { recursive: true }); await page.screenshot({ path: join(a, 'panel.jpg'), type: 'jpeg', quality: 88 }); }
  say('F9 shows the panel', await page.locator('.monitor').isVisible());
  const sizes = await page.locator('.monitor').evaluate((el) => [el.getBoundingClientRect().bottom, innerHeight]);
  say('the panel fits the window', sizes[0] <= sizes[1], sizes.join(' of '));

  await page.evaluate(() => {
    setTimeout(() => { throw new Error('forced on the page for Rosa Diaz at wss://10.0.0.9:8787/higher-phase/room/KX7M2Q?token=abc'); });
    void Promise.reject(new Error('forced promise'));
  });
  const [worker] = page.workers().filter((w) => w.url().includes('/sim/worker'));
  await worker.evaluate(() => void Promise.reject(new Error('forced worker promise')));
  await worker.evaluate(() => void setTimeout(() => { throw new Error('forced in the worker'); }));
  await page.waitForTimeout(1500);
  const r = await saved(page);
  const names = (lines) => lines.map((l) => l.name).join(' ');
  say('the report names the machine and the game', r.machine.cores > 0 && r.machine.card !== 'unknown' && Number.isInteger(r.game.seed) && r.game.turn > 0 && r.version && r.protocol > 0, JSON.stringify({ ...r.machine, browser: undefined, ...r.game }));
  say('the parts of a frame', ['frame', 'script', 'input', 'session', 'screens', 'map', 'sound'].every((n) => r.figures.frames.some((l) => l.name === n)), names(r.figures.frames));
  say('draw calls and triangles', r.figures.drawCalls.mean > 0 && r.figures.triangles.mean > 0, `${r.figures.drawCalls.mean}, ${r.figures.triangles.mean}`);
  say('the card is timed where the browser can', r.figures.card !== null || !r.machine.cardTimed, JSON.stringify(r.figures.card));
  say('the worker and the way there and back', r.figures.worker.some((l) => l.name === 'play') && r.figures.roundTrips.some((l) => l.name === 'turn'), names(r.figures.worker));
  say('a history', r.history.rows.length > 0 && r.history.rows[0].length === r.history.columns.length, JSON.stringify(r.history.rows.at(-1)));
  for (const [where, words] of [['page', 'forced on the page'], ['page', 'forced promise'], ['worker', 'forced worker promise'], ['worker', 'forced in the worker']]) {
    const f = r.faults.find((x) => x.where === where && x.message.includes(words));
    say(`${words}`, f !== undefined && f.stack !== '' && f.turn > 0 && f.figures.frames.length > 0 && f.before.length > 0, f && `${f.kind}, ${f.times}, ${f.message}`);
  }
  const text = JSON.stringify(r);
  const found = ['Rosa', 'Diaz', '10.0.0.9', 'KX7M2Q', 'token=', '/Users/', 'localhost'].filter((w) => text.includes(w));
  say('no name, room, address or folder', found.length === 0, found.join());
  say('nothing went out', outside.length === 0, outside.join());
  console.log(`      ${Math.round(text.length / 1024)} KB`);

  await page.evaluate(() => { location.hash = ''; });
  const games = await page.evaluate(() => window.recordings.last());
  const [head, ...lines] = games[0].trim().split('\n').map((l) => JSON.parse(l));
  const count = {};
  for (const l of lines) count[l[0]] = (count[l[0]] ?? 0) + 1;
  say('the game was recorded by itself', games.length === 1 && head.kind === 'higher-phase-recording' && ['turn', 'hash', 'machine', 'press', 'screen', 'refused', 'note', 'figures', 'fault'].every((k) => count[k] > 0), JSON.stringify(count));
  console.log(`      ${lines.filter((l) => ['press', 'screen', 'refused', 'pause'].includes(l[0])).map((l) => l.join(' ')).join(' | ')}`);
  const no = lines.find((l) => l[0] === 'refused')?.[3];
  say('a refused press has the words the player saw', /^[A-Z][^.]+\.$/.test(no), no);
  const leaks = ['Rosa', 'Diaz', '10.0.0.9', 'KX7M2Q', 'token=', '/Users/', 'localhost'].filter((w) => games[0].includes(w));
  say('no name, room, address or folder in the recording', leaks.length === 0, leaks.join());
  if (a) writeFileSync(join(a, 'recording.ndjson'), games[0]);
  console.log(`      ${Math.round(games[0].length / 1024)} KB for ${Math.round(r.atSec)} s`);

  await page.reload();
  await page.locator('[data-f="new"]').first().waitFor({ timeout: 120_000 });
  const next = await saved(page);
  say('the next run holds the last one', next.lastRun?.closed === true && next.lastRun.faults.length > 0);
  const title = await page.locator('.records').textContent();
  say('the title page says that it records', /records/.test(title), title);
  if (a) await page.screenshot({ path: join(a, 'title.jpg'), type: 'jpeg', quality: 88 });
  // The page dies in the middle of a game. What was written lies in the next page of the same browser.
  for (const id of ['new', 'scenarios', 'place', 'begin']) await page.locator(`[data-f="${id}"]`).first().click();
  await page.locator('[data-f="ready"]').first().waitFor({ timeout: 120_000 });
  await page.waitForTimeout(1000);
  await page.keyboard.press('t');
  await page.waitForTimeout(14_000);
  const died = await page.evaluate(() => performance.timeOrigin + performance.now());
  const cdp = await page.context().newCDPSession(page);
  void cdp.send('Page.crash').catch(() => {});
  await new Promise((ok) => page.once('crash', ok));
  const after = await page.context().newPage();
  await after.goto('http://localhost:5317/');
  await after.waitForFunction(() => window.recordings, null, { timeout: 120_000 });
  const left = (await after.evaluate(() => window.recordings.unfiled())).filter((p) => p.number === 0);
  const made = (text) => Date.parse(JSON.parse(text.split('\n')[0]).made);
  const last = left.sort((x, y) => made(x.text) - made(y.text)).at(-1).text;
  const newest = Math.max(...last.trim().split('\n').slice(1).map((l) => JSON.parse(l)).filter((l) => ['press', 'screen', 'figures', 'note'].includes(l[0])).map((l) => l[1]));
  const hashes = last.trim().split('\n').map((l) => JSON.parse(l)).filter((l) => l[0] === 'hash');
  // A checkpoint comes every 25 turns of 200 ms.
  say('a page that dies loses only the last seconds', left.length === 2 && hashes.length > 0 && died - made(last) - newest < 6000, `${left.length} recordings, lived ${Math.round(died - made(last))} ms, last entry with a time at ${newest} ms, last checkpoint after turn ${hashes.at(-1)?.[1]}`);
  if (a) writeFileSync(join(a, 'crashed.ndjson'), last);
  await after.close();
}

const at = (list, q) => list[Math.min(list.length - 1, Math.floor(list.length * q))];
const two = (n) => Math.round(n * 1000) / 1000;
/** One game: the monitor goes off and on by turns, and each pair is compared with itself. What else the machine does then falls on both. */
async function cost() {
  const turn = Number(a ?? 10) * 1000;
  for (const clock of [true, false]) {
    const page = await play('', clock);
    await page.waitForTimeout(12_000);
    const one = async (on) => {
      await page.evaluate((yes) => { window.monitorOn(yes); }, on);
      await page.waitForTimeout(500);
      await page.evaluate(() => { window.frames_ = []; window.asked_ = 0; });
      await page.waitForTimeout(turn);
      const [all, asked] = await page.evaluate(() => [window.frames_, window.asked_]);
      const work = all.map((x) => x[1]).sort((x, y) => x - y);
      return { script: work.reduce((x, y) => x + y, 0) / work.length, p95: at(work, 0.95), frame: (all.at(-1)[0] - all[0][0]) / (all.length - 1), asked: asked / all.length };
    };
    const pairs = [];
    for (let i = 0; i < Number(b); i += 1) {
      const first = i % 2 === 0;
      const x = await one(first);
      const y = await one(!first);
      const [on, off] = first ? [x, y] : [y, x];
      pairs.push({ on, off });
      console.log(`BENCH ${JSON.stringify({ part: 'pair', cpu: cpus()[0]?.model, browser: browser.version(), cardClock: clock, load: two(loadavg()[0]), on: Object.values(on).map(two), off: Object.values(off).map(two) })}`);
    }
    const spread = (name) => { const d = pairs.map((p) => p.on[name] - p.off[name]).sort((x, y) => x - y); return { median: two(at(d, 0.5)), from: two(d[0]), to: two(d.at(-1)) }; };
    console.log(`BENCH ${JSON.stringify({ part: 'on less off, ms', cardClock: clock, pairs: pairs.length, script: spread('script'), frame: spread('frame') })}`);
    await page.close();
  }
  const page = await browser.newPage();
  await page.goto('http://localhost:5317/tests/monitor/blank.html');
  for (let i = 0; i < 3; i += 1) console.log(`BENCH ${JSON.stringify({ part: 'calls', ...await page.evaluate(async () => (await import('/tests/monitor/calls.js')).calls()) })}`);
}
/** The built game with the recorder and without it, side by side in one browser: one runs while the other is held, by turns. */
async function builds() {
  const { preview } = await import('vite');
  const made = [];
  for (const [flag, port] of [['1', 5318], ['0', 5319]]) {
    const out = mkdtempSync(join(tmpdir(), 'higher-phase-cost-'));
    execFileSync(process.execPath, [join(root, 'node_modules/vite/bin/vite.js'), 'build', '--outDir', out, '--logLevel', 'error'], { cwd: root, env: { ...process.env, HP_TEST_BUILD: flag } });
    const served = await preview({ root, logLevel: 'error', build: { outDir: out }, preview: { port, strictPort: true } });
    const page = await play('', true, `http://localhost:${port}/`);
    say(`build ${flag}`, await page.evaluate(() => 'recordings' in window) === (flag === '1'));
    await page.keyboard.press('t');
    await page.waitForTimeout(12_000);
    await page.evaluate(() => { window.hold_ = true; });
    made.push({ out, served, page });
  }
  const one = async ({ page }) => {
    await page.bringToFront();
    await page.evaluate(() => { window.hold_ = false; window.go_?.(); });
    await page.waitForTimeout(1500);
    await page.evaluate(() => { window.frames_ = []; });
    await page.waitForTimeout(Number(a ?? 10) * 1000);
    const all = await page.evaluate(() => { window.hold_ = true; return window.frames_; });
    const work = all.map((x) => x[1]).sort((x, y) => x - y);
    return { script: work.reduce((x, y) => x + y, 0) / work.length, p95: at(work, 0.95), frame: (all.at(-1)[0] - all[0][0]) / (all.length - 1), over16: work.filter((w) => w > 16.7).length };
  };
  const pairs = [];
  for (let i = 0; i < Number(b); i += 1) {
    const first = i % 2;
    const x = await one(made[first]);
    const y = await one(made[1 - first]);
    const [on, off] = first === 0 ? [x, y] : [y, x];
    pairs.push({ on, off });
    console.log(`BENCH ${JSON.stringify({ part: 'builds', cpu: cpus()[0]?.model, browser: browser.version(), load: two(loadavg()[0]), on: Object.values(on).map(two), off: Object.values(off).map(two) })}`);
  }
  for (const name of ['script', 'p95', 'frame']) {
    const d = pairs.map((p) => p.on[name] - p.off[name]).sort((x, y) => x - y);
    const mean = d.reduce((x, y) => x + y, 0) / d.length;
    const error = Math.sqrt(d.reduce((x, y) => x + (y - mean) ** 2, 0) / (d.length - 1) / d.length);
    const of = (which) => { const l = pairs.map((p) => p[which][name]).sort((x, y) => x - y); return [two(at(l, 0.5)), two(l.at(-1))]; };
    console.log(`BENCH ${JSON.stringify({ part: 'recorder and all less none, ms', name, pairs: d.length, on: of('on'), off: of('off'), mean: two(mean), error: two(error), median: two(at(d, 0.5)) })}`);
  }
  for (const { out, served, page } of made) { await page.close(); await served.close(); rmSync(out, { recursive: true, force: true }); }
}
try { await { cost, builds, check }[mode](); } finally {
  await browser.close();
  await server.close();
}
if (failed) process.exit(1);
