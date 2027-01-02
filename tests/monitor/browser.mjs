// The monitor in a real browser, one at a time, on the game itself. Not part of `pnpm test`.
//   BROWSER=<executable> PLAYWRIGHT=<folder of playwright-core> node tests/monitor/browser.mjs check [folder for the panel's picture]
//   ... node tests/monitor/browser.mjs cost <seconds> <runs>
// check: breaks the page and the worker on purpose, saves a report with F8 and reads it.
// cost: the same game with the monitor and without it, by turns, and then what its calls of one frame cost by themselves.
import { mkdirSync, readFileSync } from 'node:fs';
import { cpus, loadavg } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const [mode = 'check', a, b = '3'] = process.argv.slice(2);
const root = new URL('../..', import.meta.url).pathname;
const { chromium } = await import(pathToFileURL(join(process.env.PLAYWRIGHT, 'index.mjs')).href);
const server = await createServer({ root, logLevel: 'error', cacheDir: join(root, 'node_modules/.vite-monitor'), optimizeDeps: { entries: ['index.html', 'tests/monitor/blank.html'] }, server: { port: 5317, strictPort: true, hmr: false, watch: null } });
await server.listen();
const unheld = mode === 'cost' ? ['--disable-gpu-vsync', '--disable-frame-rate-limit'] : [];
const browser = await chromium.launch({ executablePath: process.env.BROWSER, args: ['--headless=new', '--use-angle=metal', ...unheld] });

let failed = 0;
const say = (name, ok, detail = '') => { if (!ok) failed += 1; console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail === '' ? '' : `: ${detail}`}`); };

async function play(query = '', card = true) {
  const page = await browser.newPage({ viewport: { width: 1280, height: 720 } });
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
    window.requestAnimationFrame = (fn) => real((now) => { const from = performance.now(); fn(now); window.frames_?.push([from, performance.now() - from]); });
  }, card);
  await page.goto(`http://localhost:5317/${query}`);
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

  await page.reload();
  await page.locator('[data-f="new"]').first().waitFor({ timeout: 120_000 });
  const next = await saved(page);
  say('the next run holds the last one', next.lastRun?.closed === true && next.lastRun.faults.length > 0);
  await page.close();
}

const at = (list, q) => list[Math.min(list.length - 1, Math.floor(list.length * q))];
const two = (n) => Math.round(n * 1000) / 1000;
async function cost() {
  for (let i = 0; i < Number(b); i += 1) {
    // The order changes, so that a machine that grows warm does not count against one of them.
    const kinds = ['on', 'without the card', 'off'];
    for (const kind of [...kinds.slice(i % 3), ...kinds.slice(0, i % 3)]) {
      const page = await play(kind === 'off' ? '?monitor=off' : '', kind === 'on');
      await page.waitForTimeout(12_000);
      await page.evaluate(() => { window.frames_ = []; window.asked_ = 0; });
      await page.waitForTimeout(Number(a ?? 20) * 1000);
      const [all, asked] = await page.evaluate(() => [window.frames_, window.asked_]);
      const work = all.map((x) => x[1]).sort((x, y) => x - y);
      const mean = work.reduce((x, y) => x + y, 0) / work.length;
      console.log(`BENCH ${JSON.stringify({ part: 'monitor', cpu: cpus()[0]?.model, browser: browser.version(), kind, load: two(loadavg()[0]), cardCallsMs: two(asked / all.length), frames: all.length, frame: two((all.at(-1)[0] - all[0][0]) / (all.length - 1)), script: { mean: two(mean), p50: two(at(work, 0.5)), p95: two(at(work, 0.95)), p99: two(at(work, 0.99)) } })}`);
      await page.close();
    }
  }
  const page = await browser.newPage();
  await page.goto('http://localhost:5317/tests/monitor/blank.html');
  for (let i = 0; i < Number(b); i += 1) console.log(`BENCH ${JSON.stringify({ part: 'calls', ...await page.evaluate(async () => (await import('/tests/monitor/calls.js')).calls()) })}`);
}
try { await (mode === 'cost' ? cost() : check()); } finally {
  await browser.close();
  await server.close();
}
if (failed) process.exit(1);
