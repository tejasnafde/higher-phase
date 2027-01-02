// Pictures and frame times of the page of cities, in one browser.
//   PLAYWRIGHT=<folder of playwright-core> BROWSER=<headless shell> node scripts/cities.mjs <folder> <shot>...
// A shot is the query of the page: "place=mumbai&view=street" or "sheet=kinds&kind=chawl,slab". With MEASURE=300 each is also
// timed three times over so many frames. The size is 1920 by 1080, or SIZE=1280x720. It waits for the lock of this Mac.
import { mkdirSync, rmdirSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const LOCK = '/tmp/hp-heavy.lock', [out, ...shots] = process.argv.slice(2), root = new URL('..', import.meta.url).pathname, [width, height] = (process.env.SIZE ?? '1920x1080').split('x').map(Number);
const { chromium } = await import(pathToFileURL(join(process.env.PLAYWRIGHT, 'index.mjs')).href);
let mine = false;
for (const until = Date.now() + 600_000; !mine;) { try { mkdirSync(LOCK); mine = true; } catch { if (Date.now() > until) { console.error('the lock was held for ten minutes'); process.exit(3); } await new Promise((r) => setTimeout(r, 2000)); } }
const free = () => { if (mine) { mine = false; rmdirSync(LOCK); } };
process.on('exit', free); for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(1));
const server = await createServer({ root, logLevel: 'error', cacheDir: join(root, '.vite-frames'), server: { port: 5312, strictPort: true, hmr: false, watch: null } });
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.BROWSER, args: ['--use-angle=metal', '--enable-gpu', '--disable-gpu-vsync', '--disable-frame-rate-limit'] });
try {
  mkdirSync(out, { recursive: true });
  const page = await browser.newPage({ viewport: { width, height } });
  page.on('pageerror', (e) => console.error(String(e).slice(0, 600)));
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) console.error(m.text().slice(0, 1500)); });
  for (const shot of shots) {
    await page.goto(`http://localhost:5312/dev/cities.html?bare&still&${shot}`);
    try { await page.waitForFunction(() => window.ready !== undefined, null, { timeout: 60_000 }); } catch { console.error(`${shot}: the page did not come up`); continue; }
    const q = new URLSearchParams(shot), name = [q.get('name') ?? q.get('place') ?? q.get('region') ?? q.get('sheet'), q.get('name') ? '' : q.get('view') ?? q.get('kind')?.split(',')[0] ?? ''].filter(Boolean).join('-');
    await page.evaluate(() => window.draw(0));
    await page.screenshot({ path: join(out, `${name}.jpg`), type: 'jpeg', quality: 84 });
    const cost = await page.evaluate(() => ({ ready: window.ready, ...window.cost() }));
    console.log(name, JSON.stringify(cost));
    if (process.env.MEASURE && await page.evaluate(() => 'measure' in window)) for (let i = 0; i < 3; i += 1) { const all = (await page.evaluate((n) => window.measure(n), Number(process.env.MEASURE))).sort((a, b) => a - b); console.log(`  ${name} run ${i + 1}: median ${all[all.length >> 1].toFixed(2)} ms, 95 of 100 ${all[Math.floor(all.length * 0.95)].toFixed(2)}, worst ${all.at(-1).toFixed(2)}, lists ${JSON.stringify(await page.evaluate(() => window.split()))}`); }
  }
} finally { await browser.close(); await server.close(); free(); }
