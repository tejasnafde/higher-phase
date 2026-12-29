// Times the sim on made-up worlds (tests/bench/world.ts). It bundles the sim as the game does, with a few marks set in, and
// prints one line of JSON for each thing measured, each with BENCH in front, as soon as it is known.
//   node --expose-gc scripts/bench/run.mjs <part> <regions> [minutes] [ring|mesh]
// Parts: parts (a round without bots), bots (each bot's decision), play (rounds with bots), long (state after 40 and 160 rounds),
// profile (where the time of a whole bot game goes), hashes (of a bot game, to compare two versions of the sim),
// game (whole games between bots: the real grain line at 4 regions, five seeds; time, longest turn and hashes),
// peers (the same games on a host and on a guest that is sent what the bots did: the time of each),
// same (how many replays start from a world already replayed), touch (how much of the world one act changes),
// kernel (the proof: one inner loop on flat arrays and in WebAssembly, from the folder BENCH_KERNELS).
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { Session } from 'node:inspector';
import { cpus, tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { build } from 'vite';

const [part = 'parts', regions = '4', minutes = '10', links = 'ring'] = process.argv.slice(2);
const root = new URL('../..', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1');
const say = (row) => console.log(`BENCH ${JSON.stringify({ part, regions: Number(regions), ...row })}`);

/** Marks set into the bundle and nowhere else. A mark that no longer finds its place stops the run. */
const MARKS = [
  ['sim/clock.ts', ['if (changed || !settled) {'], 'if (changed || !settled) { globalThis.__marks.thought = true;'],
  ['sim/clock.ts', ['botActs(c.w, s, seat.id)'], 'globalThis.__bot(() => botActs(c.w, s, seat.id))'],
  ['sim/clock.ts', ['if (!settled) refresh(c);'], 'if (!settled) globalThis.__forecast(() => refresh(c));'],
  ['sim/planner.ts', ['// The minutes and old receipts have no part in a forecast.'], 'globalThis.__marks.replays += 1; if (globalThis.__marks.inBot) globalThis.__marks.botReplays += 1;'],
  ['sim/buildings.ts', ['  const given = rows.map(', '  const hook = (globalThis as { __owed?:'], (hit) => (hit.includes('__owed') ? hit : `  const other = globalThis.__owed?.(rows, all, room); if (other) return other;\n${hit}`)],
  ['sim/planner.ts', ['  return { c, trace, from, rounds };'], '  globalThis.__ended?.(c); return { c, trace, from, rounds };'],
  ['sim/planner.ts', ['  prepare(c);\n  const from'], '  prepare(c);\n  globalThis.__asked(w, bump);\n  const from'],
];
const marks = globalThis.__marks = { replays: 0, botReplays: 0, botMs: 0, forecastMs: 0, thought: false, inBot: false };
globalThis.__bot = (f) => { const t = performance.now(); marks.inBot = true; try { return f(); } finally { marks.inBot = false; marks.botMs += performance.now() - t; } };
globalThis.__forecast = (f) => { const t = performance.now(); f(); marks.forecastMs += performance.now() - t; };

// With BENCH_SAME=1: how many replays start from a world, limits and all, that has been replayed before. It costs time of its own.
const asked = new Set();
let same = 0;
globalThis.__asked = process.env.BENCH_SAME || part === 'same' ? (w, bump) => { const key = createHash('sha1').update(JSON.stringify([w, bump])).digest('base64'); if (asked.has(key)) same += 1; asked.add(key); } : () => {};

const out = mkdtempSync(join(tmpdir(), 'bench-'));
const placed = new Set();
await build({
  root, configFile: false, logLevel: 'error',
  build: { ssr: join(root, 'tests/bench/measure.ts'), outDir: out, minify: false, target: 'es2022' },
  plugins: [{
    name: 'marks', enforce: 'pre',
    transform(code, id) {
      let text = code;
      for (const m of MARKS) {
        if (!id.replaceAll('\\', '/').endsWith(m[0])) continue;
        const hit = m[1].find((s) => text.includes(s));
        if (!hit) continue;
        text = text.replace(hit, () => (typeof m[2] === 'function' ? m[2](hit) : m[2]));
        placed.add(m);
      }
      return text === code ? null : { code: text, map: null };
    },
  }],
});
if (placed.size !== MARKS.length) throw new Error('a mark did not find its place in the sim');
const m = await import(pathToFileURL(join(out, 'measure.js')).href);
rmSync(out, { recursive: true });

const s = (part === 'profile' || part === 'game' || part === 'peers') && regions === '4' ? m.grainLine : m.madeWorld({ ...m.SIZES[regions], links, ...(part === 'long' ? { years: 40 } : {}) });
const until = performance.now() + Number(minutes) * 60000;
say({
  what: 'world', cpu: cpus()[0]?.model.trim(), cores: cpus().length, node: process.version, links, seats: s.seats.length, goods: s.goods.length, processes: s.processes.length, sites: s.sites.length,
  groups: s.groups.length, services: s.services.length, paths: s.paths.length, orders: s.orders.length,
});
const round3 = (x) => JSON.parse(JSON.stringify(x, (_, v) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v)));
const sayRow = (row) => say(round3(row));

if (part === 'parts') {
  const t = performance.now();
  const sim = m.createSim(s, 1);
  say(round3({ what: 'open', median: performance.now() - t }));
  m.toDispatch(sim, 2);
  m.measureParts(s, sim.state, sayRow);
} else if (part === 'bots') {
  const sim = m.createSim(s, 1);
  m.toDispatch(sim, 2);
  // One bot of each sort first, so that a run that is cut short has seen them all.
  m.measureBots(s, sim.state, s.seats.map((x) => x.id), (row) => { sayRow({ ...row, replays: marks.replays }); marks.replays = 0; });
} else if (part === 'play' || part === 'hashes' || part === 'same') {
  m.playOn(s, null, part === 'play' ? 16 : 1000, until, part !== 'play', (seen, sim) => sayRow(part === 'hashes' ? { what: 'hash', round: seen.round, hash: sim.hash() } : { what: 'round', ...seen }));
  say({ what: 'done', cut: performance.now() >= until, ...(process.env.BENCH_SAME || part === 'same' ? { replays: asked.size + same, same } : {}) });
} else if (part === 'game') {
  m.playGames(s, regions === '4' ? [1, 2, 3, 4, 5] : [1], until, sayRow);
} else if (part === 'peers') {
  m.playPeers(s, regions === '4' ? [1, 2, 3, 4, 5] : [1], regions === '4' ? 1000 : 6, until, sayRow);
} else if (part === 'long') {
  // Heap is what a copy read back from its bytes holds, as a peer that joins would have it: the mean of enough copies to stand out.
  const heap = (sim) => {
    const bytes = sim.snapshot();
    const copies = [];
    const n = Math.max(2, Math.ceil(2e7 / bytes.length));
    for (let i = 0; i < 3; i += 1) gc();
    const before = process.memoryUsage().heapUsed;
    for (let i = 0; i < n; i += 1) copies.push(m.decode(bytes));
    for (let i = 0; i < 3; i += 1) gc();
    const heapBytes = Math.round((process.memoryUsage().heapUsed - before) / n);
    const w = copies[0];
    return { bytes: bytes.length, heap: heapBytes, minutes: w.minutes.length, orders: w.orders.length, receipts: w.receipts.length };
  };
  const weigh = (sim, round, bots) => say({ what: 'state', bots, round, ...heap(sim), rss: process.memoryUsage().rss });
  const idle = m.createSim(s, 1);
  weigh(idle, 0, false);
  for (const round of [40, 159]) { m.toDispatch(idle, round); if (idle.state.clock.round >= round) weigh(idle, round, false); }
  m.playOn(s, null, 1000, until, true, (seen, sim) => { if ([1, 4, 8, 16, 40, 80, 120, 159].includes(sim.state.clock.round)) weigh(sim, sim.state.clock.round, true); });
  say({ what: 'done', cut: performance.now() >= until });
} else if (part === 'touch') {
  // How much of the world one act changes: after its eight rounds each replay of a bot is set beside the replay before it, region
  // by region (the region's row, its sites with their stocks and reports, its groups). Things without a region are left out.
  const shares = [];
  let before = null;
  globalThis.__ended = (c) => {
    if (!marks.inBot) return;
    const w = c.w;
    const parts = w.regions.map((r) => [r]);
    s.sites.forEach((x, i) => parts[x.region].push(w.sites[i], w.actual.stock[i], w.reported.stock[i]));
    s.groups.forEach((x, i) => parts[x.region].push(w.groups[i]));
    const now = parts.map((x) => JSON.stringify(x));
    if (before) shares.push(now.filter((x, i) => x !== before[i]).length / now.length);
    before = now;
  };
  const inside = globalThis.__bot;
  globalThis.__bot = (f) => { before = null; return inside(f); };
  m.playOn(s, null, 8, until, true, () => {});
  shares.sort((a, b) => a - b);
  const at = (q) => shares[Math.floor(q * (shares.length - 1))];
  sayRow({ what: 'touched', n: shares.length, none: shares.filter((x) => x === 0).length / shares.length, mean: shares.reduce((a, b) => a + b, 0) / shares.length, median: at(0.5), nine: at(0.9), worst: at(1) });
} else if (part === 'kernel') {
  // Built by scripts/bench/kernel/build.sh; whatever it could not build is left out and shows as missing.
  const dir = process.env.BENCH_KERNELS;
  const kernels = new Map([['flat', m.flatKernel()]]);
  for (const name of ['rust', 'c', 'blood']) {
    const file = join(dir ?? '', `${name}.wasm`);
    if (!dir || !existsSync(file)) { say({ what: 'missing', name }); continue; }
    try { kernels.set(name, m.wasmKernel(readFileSync(file))); say({ what: 'size', name, bytes: statSync(file).size }); } catch (e) { say({ what: 'missing', name, why: String(e) }); }
  }
  const laid = m.proveKernel(s, kernels, until, sayRow);
  if (dir) {
    const file = join(dir, 'questions.bin');
    writeFileSync(file, Buffer.concat(laid.flatMap((q) => [Buffer.from(Int32Array.of(q.length).buffer), Buffer.from(q.buffer, q.byteOffset, q.byteLength)])));
    const passes = execFileSync(join(dir, 'rust-native'), [file], { encoding: 'utf8' }).trim().split('\n').map((x) => Number(x.split(' ')[0])).slice(5).sort((a, b) => a - b);
    say(round3({ what: 'kernel', name: 'rust as a program', median: passes[passes.length >> 1], worst: passes.at(-1), n: passes.length }));
  }
} else if (part === 'profile') {
  const session = new Session();
  session.connect();
  const ask = (method, params) => new Promise((done, fail) => { session.post(method, params, (e, r) => (e ? fail(e) : done(r))); });
  const games = regions === '4' ? 3 : 1;
  const rounds = { 4: 1000, 16: 4, 64: 2 }[regions] ?? 1;
  const times = [];
  if (games > 1) m.playOn(s, null, 1000, until, true, () => {});
  await ask('Profiler.enable');
  await ask('Profiler.setSamplingInterval', { interval: 500 });
  await ask('Profiler.start');
  for (let i = 0; i < games; i += 1) { const t = performance.now(); m.playOn(s, null, rounds, until, true, () => {}); times.push(performance.now() - t); }
  const { profile } = await ask('Profiler.stop');
  say(round3({ what: 'game', times }));
  const node = new Map(profile.nodes.map((n) => [n.id, { name: n.callFrame.functionName || '(anonymous)', up: null }]));
  for (const n of profile.nodes) for (const c of n.children ?? []) node.get(c).up = n.id;
  const own = new Map();
  const within = new Map();
  const under = { bots: 0, botReplays: 0, forecast: 0, forecastReplays: 0 };
  let total = 0;
  profile.samples.forEach((id, i) => {
    const took = profile.timeDeltas[i];
    const names = [];
    for (let at = id; at !== null; at = node.get(at).up) names.push(node.get(at).name);
    if (names[0] === '(idle)' || names[0] === '(program)') return;
    total += took;
    own.set(names[0], (own.get(names[0]) ?? 0) + took);
    for (const name of new Set(names)) within.set(name, (within.get(name) ?? 0) + took);
    const [bot, replay] = [names.includes('botActs'), names.includes('replay')];
    if (bot) under.bots += took;
    if (bot && replay) under.botReplays += took;
    if (!bot && names.includes('refresh')) under.forecast += took;
    if (!bot && replay) under.forecastReplays += took;
  });
  const share = (x) => Math.round((x / total) * 1000) / 10;
  say({ what: 'shares', ...Object.fromEntries(Object.entries(under).map(([k, v]) => [k, share(v)])) });
  const top = (map, n) => [...map].sort((a, b) => b[1] - a[1]).slice(0, n).map(([name, v]) => `${name} ${share(v)}`);
  say({ what: 'own', top: top(own, 40) });
  say({ what: 'within', top: top(within, 70) });
}
