// The bench for the pieces of the global campaign: each on its own ground with
// its name and its triangles, a street of three traditions, three hours of the
// day, and a slider that takes a plant from one place to another.
// ?view=street&hour=night&stage=3&plant=cement&at=x,z,distance,heading,slant&bare
import { BufferAttribute, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, SphereGeometry, Vector3, type Color, type BufferGeometry, type ShaderMaterial } from 'three';
import type { Pose } from '../camera';
import { slantAt } from '../camera';
import { sunDirection } from '../light';
import { skyMaterial } from '../material';
import type { Dress, Plume } from '../models/campaign';
import { wires } from '../models/landmarks';
import { STAGES } from '../models/moving';
import { pieceOf, PIECE_KEYS, type PieceKey } from '../models/pieces';
import { Palette } from '../palette';
import { modelOf, type ModelKey } from '../registry';
import { Scatter, type Stand } from '../scatter';
import { Solid } from '../solid';
import { Stage } from '../stage';
import { journeyScene, VIEWS, type Scene } from './models-scenes';

type Rgb = readonly [number, number, number];
interface Hour { sun: readonly [heading: number, height: number]; light: Rgb; top: Rgb; edge: Rgb; off: Rgb; glow: Rgb; bounce: Rgb; haze: number; lamps: boolean }
const HOURS: Record<string, Hour> = {
  day: { sun: [122, 25], light: [4.3, 3.25, 2.2], top: [0.27, 0.4, 0.56], edge: [0.86, 0.8, 0.68], off: [0.5, 0.63, 0.77], glow: [1.3, 0.95, 0.6], bounce: [0.4, 0.31, 0.2], haze: 0.00012, lamps: false },
  dusk: { sun: [268, 7], light: [3.1, 1.25, 0.5], top: [0.12, 0.17, 0.3], edge: [0.62, 0.4, 0.29], off: [0.22, 0.27, 0.4], glow: [2.2, 0.85, 0.3], bounce: [0.17, 0.13, 0.12], haze: 0.00022, lamps: true },
  night: { sun: [152, 36], light: [0.42, 0.55, 0.78], top: [0.055, 0.085, 0.15], edge: [0.1, 0.125, 0.17], off: [0.075, 0.1, 0.15], glow: [0.08, 0.1, 0.13], bounce: [0.06, 0.065, 0.08], haze: 0.00012, lamps: true },
};

const query = new URLSearchParams(location.search);
const canvas = document.getElementById('models') as HTMLCanvasElement;
const names = document.getElementById('names') as HTMLElement;
const cost = document.getElementById('cost') as HTMLElement;
const stage = new Stage(canvas);
const palette = new Palette(stage);
const scatter = new Scatter(stage, palette);
const sky = new Mesh(new SphereGeometry(1, 32, 24), skyMaterial(stage.light));
sky.frustumCulled = false;
sky.renderOrder = 10;
stage.ground.add(sky);

let view = query.get('view') ?? 'journey';
let hour = query.get('hour') ?? 'day';
let plant: 'hall' | 'cement' = query.get('plant') === 'cement' ? 'cement' : 'hall';
let at = Number(query.get('stage') ?? 0);
const pose: Pose = { at: { x: 0, z: 0 }, distance: 300, heading: -28, slant: 24 };

function plumes(list: readonly Plume[]): InstancedBufferGeometry {
  const rows = list.flatMap((p) => Array.from({ length: p.many }, (_, i) => ({ p, share: (i + 0.5) / p.many })));
  const g = new InstancedBufferGeometry();
  const put = (name: string, size: number, of: (r: (typeof rows)[number]) => readonly number[]): void => { g.setAttribute(name, new InstancedBufferAttribute(new Float32Array(rows.flatMap((r) => [...of(r)])), size)); };
  g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  g.setIndex([0, 1, 2, 0, 2, 3]);
  put('iFrom', 4, ({ p, share }) => [p.x, p.y, p.z, share]);
  put('iWay', 4, () => [0, 0, 0, 0]);
  put('iPuff', 4, ({ p }) => [p.life, p.size, p.rise, p.thick]);
  put('iWhen', 2, () => [-1, 9]);
  put('iInk', 3, ({ p }) => p.ink);
  g.instanceCount = rows.length;
  return g;
}

/** What is laid under and between the pieces, to be taken up again. */
let laid: Mesh[] = [];
const lay = (g: BufferGeometry, material: ShaderMaterial, order = 0, casts = false): void => {
  for (const [scene, m] of casts ? [[stage.ground, material], [stage.shades[0], palette.pair('solid').shadow]] as const : [[stage.ground, material]] as const) { const mesh = new Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = order; scene.add(mesh); laid.push(mesh); }
};
let tags: { el: HTMLElement; x: number; y: number; z: number }[] = [];
const triangles = (key: ModelKey, lod: number): number => (modelOf(key).lods[lod]?.geometry.index?.count ?? 0) / 3;

function show(scene: Scene): void {
  scatter.clear();
  for (const m of laid) { m.removeFromParent(); m.geometry.dispose(); }
  laid = [];
  names.replaceChildren();
  tags = [];
  const stands = new Map<ModelKey, Stand[]>();
  const smoke: Plume[] = [];
  const add = (key: ModelKey, s: Stand): void => { const list = stands.get(key); if (list) list.push(s); else stands.set(key, [s]); };
  const { lamps } = HOURS[hour] as Hour;
  for (const s of scene.stands) {
    add(s.key, s);
    if (!(PIECE_KEYS as readonly string[]).includes(s.key)) continue;
    const piece = pieceOf(s.key as PieceKey);
    if (lamps && !s.dark) add(`lit.${s.key as PieceKey}`, { ...s, colour: '#ffffff', own: 0.5 });
    // What belongs to a piece turns with it.
    const a = ((s.turn ?? 0) * Math.PI) / 180;
    const to = (x: number, z: number): { x: number; z: number } => ({ x: s.x + x * Math.cos(a) - z * Math.sin(a), z: s.z + x * Math.sin(a) + z * Math.cos(a) });
    for (const d of (piece.dress ?? []) as readonly Dress[]) add(d.key as ModelKey, { ...to(d.x, d.z), y: (s.y ?? 0) + (d.y ?? 0), turn: (d.turn ?? 0) + (s.turn ?? 0), size: d.size ?? 1, colour: d.colour ?? '#ffffff', own: Math.abs(Math.sin(d.x * 12.9 + d.z * 7.1)), ...(d.walk ? { walk: d.walk } : {}) });
    for (const p of piece.plumes ?? []) smoke.push({ ...p, ...to(p.x, p.z), y: p.y + (s.y ?? 0) });
    if (s.tag === false) continue;
    const el = document.createElement('span');
    const n = triangles(s.key, 0);
    el.textContent = piece.name;
    const small = document.createElement('small');
    small.textContent = `${n.toLocaleString('en')} / ${triangles(s.key, 1).toLocaleString('en')} far`;
    el.append(small);
    if (n > 3000) el.className = 'over';
    names.append(el);
    tags.push({ el, ...to(0, piece.d / 2 + 4), y: s.y ?? 0 });
  }
  for (const [key, list] of stands) scatter.add(key, modelOf(key), list);
  const ground = new Solid();
  scene.ground(ground);
  lay(ground.build(), palette.pair('solid').picture, 0, true);
  if (scene.water) { const g = new Solid(); scene.water(g); lay(g.build(), palette.sea, 1); }
  if (scene.spans && scene.spans.length > 0) lay(wires(scene.spans), palette.wire, 20);
  if (smoke.length > 0) lay(plumes(smoke), palette.puff, 21);
  scatter.stir();
}

function light(): void {
  const h = HOURS[hour] as Hour;
  const u = stage.light.uniforms;
  (u.uSun?.value as Vector3).copy(sunDirection(...h.sun));
  for (const [name, c] of [['uSunColour', h.light], ['uSkyTop', h.top], ['uSkyEdge', h.edge], ['uFarOff', h.off], ['uGlow', h.glow], ['uBounce', h.bounce]] as const) (u[name]?.value as Color).setRGB(...c);
  (u.uHaze as { value: number }).value = h.haze;
  for (const s of stage.shadows) { s.radius = 0; s.stale = true; }
}
const scene = (): Scene => (view === 'journey' ? journeyScene(plant, STAGES[at] as (typeof STAGES)[number]) : (VIEWS[view] ?? VIEWS[Object.keys(VIEWS)[0] as string])?.() ?? journeyScene('hall', 'stands'));
function press(): void {
  for (const b of document.querySelectorAll<HTMLButtonElement>('nav button')) b.setAttribute('aria-pressed', String(b.dataset.view === view || b.dataset.hour === hour || b.dataset.plant === plant));
  (document.getElementById('journey') as HTMLElement).hidden = view !== 'journey';
}
function open(look = true): void {
  const s = scene();
  light();
  show(s);
  (document.getElementById('said') as HTMLElement).textContent = s.said ?? '';
  if (look) { const [x, z, distance, heading, slant] = s.look; pose.at = { x, z }; pose.distance = distance; pose.heading = heading; pose.slant = slant ?? slantAt(distance); }
  press();
}

const button = (into: string, text: string, data: Record<string, string>, act: () => void): void => { const b = document.createElement('button'); b.textContent = text; Object.assign(b.dataset, data); b.onclick = act; document.getElementById(into)?.append(b); };
for (const name of ['journey', ...Object.keys(VIEWS)]) button('views', name === 'journey' ? 'a plant on the move' : name, { view: name }, () => { view = name; open(); });
for (const name of Object.keys(HOURS)) button('hours', name, { hour: name }, () => { hour = name; open(false); });
for (const b of document.querySelectorAll<HTMLButtonElement>('[data-plant]')) b.onclick = () => { plant = b.dataset.plant as typeof plant; open(); };
const slider = document.getElementById('stage') as HTMLInputElement;
slider.value = String(at);
slider.oninput = () => { at = Number(slider.value); open(); };
if (query.has('bare')) document.body.classList.add('bare');
if (query.has('nameless')) names.hidden = true;

// The mouse: drag to move, drag with the right button to turn, wheel to come nearer.
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
canvas.onpointermove = (e) => {
  if (e.buttons === 0) return;
  if (e.buttons === 2 || e.shiftKey) { pose.heading -= e.movementX * 0.3; pose.slant = Math.min(88, Math.max(4, pose.slant + e.movementY * 0.2)); return; }
  const a = (pose.heading * Math.PI) / 180;
  const k = pose.distance * 0.0009;
  const [r, f] = [-e.movementX * k, (e.movementY * k) / Math.max(0.3, Math.sin((pose.slant * Math.PI) / 180))];
  pose.at = { x: pose.at.x + r * Math.cos(a) + f * Math.sin(a), z: pose.at.z + r * Math.sin(a) - f * Math.cos(a) };
};
canvas.onwheel = (e) => { e.preventDefault(); pose.distance = Math.min(6000, Math.max(25, pose.distance * Math.exp(e.deltaY * 0.0012))); };

open();
const custom = query.get('at')?.split(',').map(Number);
if (custom) { const [x = 0, z = 0, d = 300, h = -28, s] = custom; pose.at = { x, z }; pose.distance = d; pose.heading = h; pose.slant = s ?? slantAt(d); }
stage.setQuality('high');
const resize = (): void => stage.resize(innerWidth, innerHeight, devicePixelRatio);
addEventListener('resize', resize);
resize();
stage.prime();
const spot = new Vector3();
const started = performance.now();
let frames = 0;
function frame(now: number): void {
  const u = stage.light.uniforms;
  const t = query.has('still') ? 30 : (now - started) / 1000;
  (u.uTime as { value: number }).value = t;
  (u.uWind as { value: number }).value = t;
  stage.aim(pose, 0, 0);
  scatter.fill(stage.camera, 1);
  stage.draw();
  for (const t of tags) {
    spot.set(t.x, t.y, t.z).project(stage.camera);
    const seen = spot.z < 1 && Math.abs(spot.x) < 1.1 && Math.abs(spot.y) < 1.1;
    t.el.style.display = seen ? '' : 'none';
    if (seen) t.el.style.transform = `translate(${((spot.x + 1) / 2) * innerWidth}px, ${((1 - spot.y) / 2) * innerHeight}px) translate(-50%, 0)`;
  }
  frames += 1;
  if (frames % 20 === 1) cost.textContent = `${stage.cost.calls} calls, ${Math.round(stage.cost.triangles / 1000)}k triangles`;
  document.body.dataset.frames = String(frames);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
Object.assign(window, { bench: { stage, pose, open } });
