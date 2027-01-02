// The whole monitor on stand-ins for the page, a worker and a room of three. The real page is checked by browser.mjs.
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { createMonitor, type Monitor } from '../../src/monitor';
import { brokenBy } from '../../src/monitor/worker';
import { Table } from '../net/table';

let page: EventTarget;
let kept: Map<string, string>;
beforeEach(() => {
  vi.useFakeTimers();
  page = new EventTarget();
  kept = new Map();
  const element = () => ({ append() {}, replaceChildren() {}, remove() {} });
  vi.stubGlobal('window', page);
  vi.stubGlobal('document', Object.assign(new EventTarget(), { hidden: false, createElement: element, querySelector: () => null, body: element() }));
  vi.stubGlobal('localStorage', { getItem: (k: string) => kept.get(k) ?? null, setItem: (k: string, v: string) => void kept.set(k, v) });
  vi.stubGlobal('navigator', { userAgent: 'test', hardwareConcurrency: 4 });
  vi.stubGlobal('screen', { width: 1, height: 1 });
  for (const n of ['innerWidth', 'innerHeight', 'devicePixelRatio']) vi.stubGlobal(n, 1);
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); });

const made = (): Monitor => createMonitor({ version: '0.1.0', protocol: 7, hidden: () => ['Ana'] });
const fail = (error: unknown): void => void page.dispatchEvent(Object.assign(new Event('error'), { error, message: String(error) }));
const game = { scenario: 'grain-line', scenarioVersion: 3, seed: 12, role: 'offline' };

test('an error is kept with the game, the part it was in and what came before', () => {
  const m = made();
  m.play(game);
  m.frame(0);
  m.see(2, 77, [{ type: 'waitingFor' }, { type: 'peerLeft', seat: 1 }]);
  m.note('order ready');
  m.begin('session');
  const error = new TypeError('no row 4');
  fail(error);
  fail(error);
  const { faults, game: g } = m.report();
  expect(g).toEqual({ ...game, round: 2, turn: 77 });
  expect(faults).toHaveLength(1);
  expect(faults[0]).toMatchObject({ where: 'page', message: 'TypeError: no row 4', times: 2, inside: ['script', 'session'], round: 2, turn: 77 });
  expect(faults[0]!.before.map((l) => l.replace(/^.*? s: /, ''))).toEqual(['game begins: grain-line, offline', 'round 2, turn 77', 'waitingFor', 'peerLeft seat 1', 'order ready']);
});

test('only the first eight different errors are kept, and the rest are counted', () => {
  const m = made();
  for (let i = 0; i < 11; i++) fail(new Error(`number ${i}`));
  expect(m.report()).toMatchObject({ faultsLeftOut: 3 });
  expect(m.report().faults.map((f) => f.message)).toEqual(Array.from({ length: 8 }, (_, i) => `Error: number ${i}`));
});

test('the run before is in the next report, and says whether it was closed', () => {
  made();
  fail(new Error('the end of Ana'));
  expect(made().report().lastRun).toMatchObject({ closed: false, faults: [{ message: 'Error: the end of <hidden>' }] });
  page.dispatchEvent(new Event('pagehide'));
  expect(made().report().lastRun).toMatchObject({ closed: true });
});

test('a worker is timed, and its figures and errors do not reach the game', () => {
  const m = made();
  const sent: unknown[] = [];
  const real = { postMessage: (x: unknown) => void sent.push(x), onmessage: null as ((e: never) => void) | null, onerror: null as ((e: never) => void) | null, terminate() {} };
  const own = m.thread(real);
  const heard: unknown[] = [];
  own.onmessage = (e: never) => void heard.push((e as MessageEvent).data);
  const say = (data: unknown): void => real.onmessage!({ data } as never);
  own.postMessage({ t: 'play' });
  say({ t: 'played' });
  const line = { name: 'grant', mean: 1, p95: 2, worst: 3, ever: 3, count: 9 };
  const error = new RangeError('stock below zero');
  say({ t: 'watched', lines: [line], broken: brokenBy(error, 'error', ['play', 'grant']) });
  say({ t: 'failed' });
  // The session throws it again on the page.
  fail(error);
  real.onerror!({ message: 'Uncaught RangeError: stock below zero' } as never);
  expect(sent).toEqual([{ t: 'play' }]);
  expect(heard).toEqual([{ t: 'played' }, { t: 'failed' }]);
  const r = m.report();
  expect(r.figures.worker).toEqual([line]);
  expect(r.figures.roundTrips).toMatchObject([{ name: 'turn', count: 1 }]);
  expect(r.faults).toHaveLength(1);
  expect(r.faults[0]).toMatchObject({ where: 'worker', inside: ['play', 'grant'], times: 3 });
});

test('a room: delay, turns behind and a split on both sides, and nobody can be told from the report', async () => {
  const table = new Table({ delay: 40 });
  // One clock for the table and for the monitors, which ask for the time.
  vi.spyOn(performance, 'now').mockImplementation(() => table.net.now);
  const monitors = new Map(['Rosa Diaz', 'Ivo', 'Li'].map((name) => [name, made()]));
  table.watch = (name) => monitors.get(name)!.net!;
  await table.open([...monitors.keys()]);
  table.start();
  table.run(12_000);
  const of = (name: string) => monitors.get(name)!.report();
  const { peers } = of('Rosa Diaz').figures;
  expect(peers.map((p) => p.seat).sort()).toEqual([1, 2]);
  for (const p of peers) {
    // There and back is 80 ms, and frames are 50 ms long.
    expect(p.delayMs!.mean).toBeGreaterThanOrEqual(80);
    expect(p.delayMs!.mean).toBeLessThan(200);
    expect(p.behindTurns!.worst).toBeLessThan(5);
  }
  expect(of('Ivo').figures.peers.map((p) => p.seat)).toEqual([0]);
  expect(of('Ivo').splits).toEqual([]);

  // Ivo's world goes wrong by itself.
  (table.players[1]!.sim.state as { rng: number }).rng ^= 1;
  table.run(12_000);
  const [host] = of('Rosa Diaz').splits;
  const [guest] = of('Ivo').splits;
  expect(host).toMatchObject({ seat: 1, tables: null });
  expect(host!.here).not.toBe(host!.there);
  expect(guest).toEqual({ turn: host!.turn, seat: 0, here: host!.there, there: host!.here, tables: null });

  fail(new Error(`lost ${table.players.map((p) => `${p.name} `).join()} in ${table.code} at ws://10.0.0.4:8787`));
  for (const m of monitors.values()) {
    const text = JSON.stringify(m.report());
    for (const word of ['Rosa', 'Ivo', 'Li ', table.code, '10.0.0.4', ...table.players.map((p) => `"${p.transport.selfId}"`)]) expect(text).not.toContain(word);
  }
});
