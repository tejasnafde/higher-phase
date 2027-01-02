// What the monitor does in one frame, without the game: microseconds for each frame, and what its rarer work takes.
import { createMonitor } from '../../src/monitor';
import { Timers } from '../../src/monitor/figures';

const FRAMES = 20_000;
function frames(monitor) {
  const cost = { calls: 300, triangles: 900_000 };
  const none = [];
  const from = performance.now();
  for (let i = 0; i < FRAMES; i++) {
    monitor.frame(i * 16);
    for (const part of ['input', 'session', 'screens', 'sound']) { monitor.begin(part); monitor.end(part); }
    monitor.see(1, i, none);
    monitor.beforeMap();
    monitor.afterMap(cost, i);
    monitor.end('script');
  }
  return ((performance.now() - from) / FRAMES) * 1000;
}
export function calls() {
  const canvas = document.createElement('canvas');
  canvas.getContext('webgl2');
  const make = (on) => { const m = createMonitor({ version: '0', protocol: 0, on }); m.graphics(canvas); frames(m); return m; };
  const [on, off] = [make(true), make(false)];
  const onUs = frames(on);
  const offUs = frames(off);
  const from = performance.now();
  for (let i = 0; i < 50; i++) on.report();
  const reportMs = (performance.now() - from) / 50;
  // A turn of an engine with twenty-four named parts.
  const names = Array.from({ length: 24 }, (_, i) => `system ${i}`);
  const probe = new Timers(256);
  const start = performance.now();
  for (let i = 0; i < FRAMES; i++) for (const n of names) { probe.begin(n); probe.end(n); }
  const turnUs = ((performance.now() - start) / FRAMES) * 1000;
  const told = performance.now();
  for (let i = 0; i < 200; i++) structuredClone(probe.lines());
  const round = (x) => Math.round(x * 100) / 100;
  return { onUs: round(onUs), offUs: round(offUs), reportMs: round(reportMs), turnOf24Us: round(turnUs), tellMs: round((performance.now() - told) / 200) };
}
