// Frame times of the real game, the grain line on its map, in one browser window: with no tooltip open, and with
// three nested ones. The frame rate is not held to the screen. Frames then come in bunches, so compare the mean and
// the slow end; the middle gap (p50) says little.
//   BROWSER=<executable> PLAYWRIGHT=<folder of playwright-core> node scripts/bench/frames.mjs <seconds> <runs> <tips: 0 or 3> [folder of another checkout]
// For a before and an after, unpack the older commit and link node_modules into it: git archive <commit> | tar -x -C <folder>
import { cpus } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const [seconds = '20', runs = '3', tips = '0', other] = process.argv.slice(2);
const root = other ? resolve(other) : new URL('../..', import.meta.url).pathname;
const { chromium } = await import(pathToFileURL(join(process.env.PLAYWRIGHT, 'index.mjs')).href);
const server = await createServer({ root, logLevel: 'error', cacheDir: join(root, '.vite-frames'), server: { port: 5315, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.BROWSER, args: ['--headless=new', '--use-angle=metal', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
try {
  for (let i = 0; i < Number(runs); i += 1) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
    page.on('pageerror', (e) => console.error(String(e)));
    await page.addInitScript(() => {
      const real = window.requestAnimationFrame.bind(window);
      window.frames_ = null;
      window.requestAnimationFrame = (fn) => real((now) => {
        const from = performance.now();
        fn(now);
        window.frames_?.push([from, performance.now() - from]);
      });
    });
    await page.goto('http://localhost:5315/');
    const cell = (id) => page.locator(`[data-f="${id}"]`).first();
    await cell('solo').waitFor({ timeout: 120_000 });
    await cell('solo').click();
    for (let n = 0; n < 6 && !(await page.locator('h2').allInnerTexts()).join(' ').match(/grain/i); n += 1) await cell('scenario').click();
    await cell('begin').click();
    await cell('ready').waitFor({ timeout: 120_000 });
    await page.waitForTimeout(12_000);
    const open = () => page.locator('.tip').count();
    if (Number(tips) > 0) {
      await cell('row:0').hover();
      for (let n = 1; n <= Number(tips); n += 1) {
        await page.waitForFunction((k) => document.querySelectorAll('.tip').length >= k, n, { timeout: 10_000 });
        if (n < Number(tips)) await page.locator('.tip').nth(n - 1).locator('.term').first().hover();
      }
    }
    const before = Number(tips) > 0 ? await open() : 0;
    await page.evaluate(() => { window.frames_ = []; });
    await page.waitForTimeout(Number(seconds) * 1000);
    const all = await page.evaluate(() => window.frames_);
    const gaps = all.slice(1).map((x, n) => x[0] - all[n][0]).sort((a, b) => a - b);
    const work = all.map((x) => x[1]).sort((a, b) => a - b);
    const at = (list, q) => Math.round(list[Math.min(list.length - 1, Math.floor(list.length * q))] * 100) / 100;
    const card = await page.evaluate(() => { const g = document.createElement('canvas').getContext('webgl2'); const x = g?.getExtension('WEBGL_debug_renderer_info'); return x ? g.getParameter(x.UNMASKED_RENDERER_WEBGL) : ''; });
    console.log(`BENCH ${JSON.stringify({ part: 'frames', cpu: cpus()[0]?.model, card, browser: browser.version(), src: other ?? '.', tips: [before, Number(tips) > 0 ? await open() : 0], frames: all.length, frame: { mean: Math.round((all[all.length - 1][0] - all[0][0]) / (all.length - 1) * 100) / 100, p50: at(gaps, 0.5), p95: at(gaps, 0.95), p99: at(gaps, 0.99) }, script: { p50: at(work, 0.5), p95: at(work, 0.95), p99: at(work, 0.99) } })}`);
    if (process.env.SHOT) await page.screenshot({ path: process.env.SHOT });
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
