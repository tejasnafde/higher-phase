// The bench for the map: a real scenario, a mouse, and a row of places to jump
// to. ?shot=wide draws one still place without the controls, for a picture.
import type { Frame } from '../../shared/net';
import { openingState } from '../../shared/opening';
import { corridor } from '../../shared/scenarios/corridor';
import { grainLine } from '../../shared/scenarios/grain-line';
import { SEAT } from '../../shared/scenarios/grain-line-ids';
import type { WorldState } from '../../shared/state';
import type { ViewState } from '../../shared/view';
import { createMap } from '..';
import { madeScenario } from './made';
import { roll, STATES } from './states';
import { VIEWS } from './views';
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
  train: [1720, 950, 210, 62, 14],
  held: [6240, 1840, 260, 20, 14],
  railhead: [1360, 1190, 520, -28, 20],
  mill: [-200, 21800, 420, -28, 20],
  school: [100, 22200, 330, 30, 18],
  jigshop: [9400, 7650, 380, -25, 18],
  village2: [1050, 1440, 330, 30, 18],
  unload: [5100, 10150, 260, -35, 18],
  signal: [6330, 1785, 70, 70, 12],
  secondTrack: [4400, 1250, 260, 40, 18],
  corridor: [4000, 9000, 9000, 0],
  region: [3000, 10000, 26000, 0],
  leaving: [5100, 10000, 75000, 0],
  opened: [5100, 10000, 210000, 0],
  globe: [5100, 10000, 520000, 0],
};

const canvas = document.getElementById('map') as HTMLCanvasElement;
const query = new URLSearchParams(location.search);
const started = performance.now();
// ?made=andeanMine.3: a made ground in the place of the grain line.
const made = query.has('made') ? madeScenario(query.get('made') ?? '') : null;
const map = createMap(canvas, made?.scenario);
Object.assign(window, { bench: map });
// ?scenario=corridor: a scenario that has points and no ground.
const plain = query.get('scenario') === 'corridor';
const named = STATES[query.get('state') ?? (query.has('measure') ? 'full' : 'opening')] ?? (STATES.opening as () => WorldState);
const frame: Frame = { scenario: made ? made.scenario : plain ? corridor : grainLine, state: made ? made.state : plain ? openingState(corridor, 1, [SEAT.plain]) : named(), events: [], sessionEvents: [], localSeat: SEAT.plain, alpha: 0 };
Object.assign(window, { benchFrame: frame });
const nudge = { x: 0, y: 0, zoom: 0, turn: 0 };
const view: ViewState = { scale: 'district', focus: null, selection: null, highlights: [], overlay: 'none', nudge };
const looked = VIEWS[query.get('view') ?? ''];
if (looked) Object.assign(view, looked(frame));

function jump(name: string): void {
  const s = SHOTS[name];
  if (!s) return;
  const [x, z, distance, heading, slant] = s;
  map.look({ x: -5100 + x, z: -10000 + z }, distance, heading, slant);
}
const custom = query.get('at');
if (made) { const [x = 2400, z = 1600, d = 2300, h = -24, s = 24] = (custom ?? '').split(',').filter(Boolean).map(Number); map.look({ x: -2400 + x, z: -1600 + z }, d, h, s); } else if (custom) { const [x = 0, z = 0, d = 1000, h = 0, s] = custom.split(',').map(Number); map.look({ x: -5100 + x, z: -10000 + z }, d, h, s); } else if (!plain) jump(query.get('shot') ?? 'wide');

// ?train=5,120,30,12 looks at the engine of service 5 from 120 metres, 30 degrees off its way and 12 down.
const followed = query.get('train')?.split(',').map(Number);
function follow(): void {
  const [service = 0, distance = 120, off = 30, slant = 12] = followed ?? [];
  const at = followed ? map.train(service) : null;
  if (at) map.look(at, distance, at.heading + off, slant);
}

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
const states = document.createElement('div');
places.after(states);
for (const name of Object.keys(SHOTS)) {
  const b = document.createElement('button');
  b.textContent = name;
  b.onclick = () => jump(name);
  places.append(b);
}
for (const name of Object.keys(STATES)) {
  const b = document.createElement('button');
  b.textContent = name;
  b.onclick = () => { frame.state = (STATES[name] as () => WorldState)(); };
  states.append(b);
}
const shown = document.createElement('div');
states.after(shown);
for (const name of Object.keys(VIEWS)) {
  const b = document.createElement('button');
  b.textContent = name;
  b.onclick = () => { Object.assign(view, { selection: null, highlights: [], mode: undefined, alerts: [], overlay: 'none' }, (VIEWS[name] as (f: Frame) => Partial<ViewState>)(frame)); };
  shown.append(b);
}
// A click selects; the arrow keys send the cursor to the next thing.
let cursor = { x: innerWidth / 2, y: innerHeight / 2 };
canvas.addEventListener('click', (e) => { cursor = { x: e.clientX, y: e.clientY }; view.selection = map.pick(cursor).target; });
addEventListener('keydown', (e) => {
  const way = { ArrowUp: 0, ArrowRight: 90, ArrowDown: 180, ArrowLeft: 270 }[e.key];
  if (way === undefined) return;
  const hit = map.pickToward(cursor, way);
  cursor = hit.snap;
  view.selection = hit.target;
});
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
// ?visit goes to one place after another, as many seconds at each as it says, and writes down how long frames took there.
const VISIT = ['lanes', 'wide', 'mandi', 'village', 'field', 'corridor', 'lanes', 'lanes'];
const visit = query.has('visit') ? { stay: Number(query.get('visit')) || 6, at: -1, since: 0, sum: 0, n: 0, worst: 0, gap: 0, drawn: 0, out: [] as string[] } : null;
function goRound(now: number, ms: number): void {
  if (!visit || !map.whole || visit.at >= VISIT.length) return;
  // From picture to picture: a frame that drew none belongs to the next.
  visit.gap += ms;
  if (map.stage.drawn !== visit.drawn) {
    visit.drawn = map.stage.drawn;
    if (visit.at >= 0) { visit.sum += visit.gap; visit.n += 1; visit.worst = Math.max(visit.worst, visit.gap); }
    visit.gap = 0;
  }
  if (visit.at >= 0 && now - visit.since < visit.stay * 1000) return;
  if (visit.at >= 0) visit.out.push(`${(VISIT[visit.at] as string).padEnd(9)} mean ${(visit.sum / Math.max(1, visit.n)).toFixed(1).padStart(6)}   worst ${visit.worst.toFixed(0).padStart(5)}`);
  Object.assign(visit, { at: visit.at + 1, since: now, sum: 0, n: 0, worst: 0 });
  const next = VISIT[visit.at];
  if (next) jump(next); else Object.assign(window, { visited: visit.out });
  cost.textContent = visit.out.join('\n');
}
if (level === 'low' || level === 'medium' || level === 'high') map.setQuality?.(level satisfies RenderQuality);
if (query.has('lock')) map.stage.pace.locked = true;
const flight = query.has('measure') ? createFlight(map, Number(query.get('measure')) || 60, (m: Measured) => {
  Object.assign(window, { measured: m });
  cost.textContent = Object.entries(m).map(([k, v]) => `${k.padEnd(10)} ${typeof v === 'number' ? Math.round(v * 100) / 100 : v}`).join('\n');
}, query.has('hold') ? Number(query.get('hold')) : null) : null;
const times = new Float32Array(120);
let n = 0;
let turned = 0;
let last = performance.now();
const key = (a: string, b: string): number => (held.has(a) ? 1 : 0) - (held.has(b) ? 1 : 0);
function step(now: number): void {
  const dt = Math.min(0.1, Math.max(0, now - last) / 1000) || 0.016;
  times[n % 120] = now - last;
  goRound(now, now - last);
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
  // With ?run the trains of the state go on, five turns a second.
  if (query.has('run') || flight) { turned += dt / 0.2; if (turned >= 1) { turned %= 1; roll(frame.state, 1); } frame.alpha = turned; }
  flight?.step(now);
  if (followed) follow();
  map.update(frame, view, dt);
  flight?.drawn();
  if (map.camera) view.scale = map.camera.scale;
  if (n === 0) document.title = `first picture after ${Math.round(performance.now() - started)} ms`;
  n += 1;
  if (n % 30 === 0 && !flight && !visit) {
    const sorted = Array.from(times.slice(0, Math.min(n, 120))).sort((a, b) => a - b);
    cost.textContent = `${sorted[sorted.length >> 1]?.toFixed(1)} ms   ${map.cost.calls} calls   ${Math.round(map.cost.triangles / 1000)}k triangles`;
  }
  document.body.dataset.frames = map.whole ? String(n) : '0';
  document.body.dataset.cost = `${map.cost.calls} calls, ${map.cost.triangles} triangles`;
  requestAnimationFrame(step);
}
function distance(): number { return ((map.camera?.metresPerPixel ?? 1) * innerHeight) / (2 * Math.tan((27 * Math.PI) / 360)); }
if (query.has('shot') || query.has('at') || plain || followed) document.body.classList.add('bare');
requestAnimationFrame(step);
