// Times how long the thread that draws is held up, in one browser window (scripts/bench/stall/page.js).
//   BROWSER=<executable> PLAYWRIGHT=<folder of playwright-core> node scripts/bench/stall.mjs <regions> <runs> [folder of another src/]
// For a before and an after, unpack the older src/ somewhere: git archive <commit> src | tar -x -C <folder>
import { cpus } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createServer } from 'vite';

const [regions = '4', runs = '3', src] = process.argv.slice(2);
const root = new URL('../..', import.meta.url).pathname;
const from = src ? resolve(src) : join(root, 'src');
const { chromium } = await import(pathToFileURL(join(process.env.PLAYWRIGHT, 'index.mjs')).href);
const server = await createServer({
  root, configFile: false, logLevel: 'error', cacheDir: join(root, 'node_modules/.vite-stall'),
  server: { port: 5314, strictPort: true, hmr: false, watch: null, fs: { allow: [root, from] } }, resolve: { alias: { '@src': from } },
});
await server.listen();
const browser = await chromium.launch({ executablePath: process.env.BROWSER, args: ['--headless=new'] });
try {
  for (let i = 0; i < Number(runs); i += 1) {
    const page = await browser.newPage();
    page.on('pageerror', (e) => console.error(String(e)));
    await page.goto(`http://localhost:5314/scripts/bench/stall/index.html?regions=${regions}`);
    const out = await page.waitForFunction(() => window.result, null, { timeout: 600_000 }).then((h) => h.jsonValue());
    const round = (x) => JSON.parse(JSON.stringify(x, (_, v) => (typeof v === 'number' ? Math.round(v * 10) / 10 : v)));
    console.log(`BENCH ${JSON.stringify({ part: 'stall', cpu: cpus()[0]?.model, browser: browser.version(), src: src ?? 'src', ...round(out) })}`);
    await page.close();
  }
} finally {
  await browser.close();
  await server.close();
}
