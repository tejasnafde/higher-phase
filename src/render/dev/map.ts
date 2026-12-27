// The bench for the map: a real scenario, a mouse, and a row of places to jump
// to. ?shot=wide draws one still place without the controls, for a picture.
import { openingState } from '../../shared/opening';
import type { Frame } from '../../shared/net';
import { grainLine } from '../../shared/scenarios/grain-line';
import { SEAT } from '../../shared/scenarios/grain-line-ids';
import type { ViewState } from '../../shared/view';
import { createMap } from '..';
import { createFlight, type Measured } from './flight';
import type { RenderQuality } from '../../shared/render';

/** Places by name: metres from the north-west corner of the Plain's ground, distance, heading, and slant. */
const SHOTS: Record<string, [x: number, z: number, distance: number, heading: number, slant?: number]> = {
  wide: [1650, 1290, 1400, -50, 13],
  mandi: [1428, 1290, 135, -35],
  village: [480, 1560, 230, 24],
  canal: [1010, 270, 300, 62],
  field: [1520, 640, 55, 50],
  people: [1420, 1200, 38, -20],
  whole: [1600, 1000, 3000, -20],
  works: [9700, 7750, 900, -28, 24],
  sawtooth: [10500, 7640, 260, 30],
  steel: [9500, 7620, 160, -20],
  rewari: [5300, 10150, 900, 20, 24],
  platform: [5250, 10055, 120, 60],
  colony: [5500, 10620, 170, 30],
  harbour: [1000, 22000, 1300, 40, 26],
  quay: [1080, 21700, 300, 20, 18],
  lanes: [-820, 21790, 130, 30],
  mills: [-400, 21600, 420, -30],
  ambala: [6100, 1800, 420, 20],
  corridor: [4000, 9000, 9000, 0],
  region: [3000, 10000, 26000, 0],
};

const canvas = document.getElementById('map') as HTMLCanvasElement;
const query = new URLSearchParams(location.search);
const started = performance.now();
const map = createMap(canvas);
Object.assign(window, { bench: map });
const state = openingState(grainLine, 1, [SEAT.plain]);
const frame: Frame = { scenario: grainLine, state, events: [], sessionEvents: [], localSeat: SEAT.plain, alpha: 0 };
const nudge = { x: 0, y: 0, zoom: 0, turn: 0 };
const view: ViewState = { scale: 'district', focus: null, selection: null, highlights: [], overlay: 'none', nudge };

function jump(name: string): void {
  const s = SHOTS[name];
  if (!s) return;
  const [x, z, distance, heading, slant] = s;
  map.look({ x: -5100 + x, z: -10000 + z }, distance, heading, slant);
}
const custom = query.get('at');
if (custom) { const [x = 0, z = 0, d = 1000, h = 0, s] = custom.split(',').map(Number); map.look({ x: -5100 + x, z: -10000 + z }, d, h, s); } else jump(query.get('shot') ?? 'wide');

// For profiling: a place with one part of the work left out.
Object.assign(window, {
  benchVariant(name: string, without: string): void {
    jump(name);
    const { stage } = map;
    stage.scene.traverse((o) => o.layers.set(0));
    stage.without.clear();
    if (without !== 'all') stage.without.add(without);
  },
});

const resize = (): void => map.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2));
addEventListener('resize', resize);
resize();

const places = document.getElementById('places') as HTMLElement;
for (const name of Object.keys(SHOTS)) {
  const b = document.createElement('button');
  b.textContent = name;
  b.onclick = () => jump(name);
  places.append(b);
}
const held = new Set<string>();
addEventListener('keydown', (e) => held.add(e.key.toLowerCase()));
addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
const drag = { x: 0, y: 0, turn: 0, zoom: 0 };
canvas.addEventListener('pointermove', (e) => {
  if (e.buttons === 1) { drag.x -= e.movementX; drag.y += e.movementY; }
  if (e.buttons === 2) drag.turn += e.movementX;
});
canvas.addEventListener('contextmenu', (e) => e.preventDefault());
canvas.addEventListener('wheel', (e) => { drag.zoom -= e.deltaY; e.preventDefault(); }, { passive: false });

const cost = document.getElementById('cost') as HTMLElement;
const level = query.get('quality');
if (level === 'low' || level === 'medium' || level === 'high') map.setQuality?.(level satisfies RenderQuality);
if (query.has('lock')) map.stage.pace.locked = true;
const flight = query.has('measure') ? createFlight(map, Number(query.get('measure')) || 60, (m: Measured) => {
  Object.assign(window, { measured: m });
  cost.textContent = Object.entries(m).map(([k, v]) => `${k.padEnd(10)} ${typeof v === 'number' ? Math.round(v * 100) / 100 : v}`).join('\n');
}) : null;
const times = new Float32Array(120);
let n = 0;
let last = performance.now();
const key = (a: string, b: string): number => (held.has(a) ? 1 : 0) - (held.has(b) ? 1 : 0);
function step(now: number): void {
  const dt = Math.min(0.1, Math.max(0, now - last) / 1000) || 0.016;
  times[n % 120] = now - last;
  last = now;
  const reach = (map.camera?.metresPerPixel ?? 1) / ((map.camera ? distance() : 1000) * dt * 0.62);
  nudge.x = key('d', 'a') + drag.x * reach;
  nudge.y = key('w', 's') + drag.y * reach * 1.8;
  nudge.zoom = key('r', 'f') + (drag.zoom * 0.0011) / dt;
  nudge.turn = key('q', 'e') + (drag.turn * 0.0045) / dt;
  drag.x = 0;
  drag.y = 0;
  drag.turn = 0;
  drag.zoom = 0;
  flight?.step(now);
  map.update(frame, view, dt);
  flight?.drawn();
  if (map.camera) view.scale = map.camera.scale;
  if (n === 0) document.title = `first picture after ${Math.round(performance.now() - started)} ms`;
  n += 1;
  if (n % 30 === 0 && !flight) {
    const sorted = Array.from(times.slice(0, Math.min(n, 120))).sort((a, b) => a - b);
    cost.textContent = `${sorted[sorted.length >> 1]?.toFixed(1)} ms   ${map.cost.calls} calls   ${Math.round(map.cost.triangles / 1000)}k triangles`;
  }
  document.body.dataset.frames = map.whole ? String(n) : '0';
  document.body.dataset.cost = `${map.cost.calls} calls, ${map.cost.triangles} triangles`;
  requestAnimationFrame(step);
}
function distance(): number { return ((map.camera?.metresPerPixel ?? 1) * innerHeight) / (2 * Math.tan((27 * Math.PI) / 360)); }
if (query.has('shot') || query.has('at')) document.body.classList.add('bare');
requestAnimationFrame(step);
