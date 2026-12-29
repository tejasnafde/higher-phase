// The bench for made grounds: a kind and a seed, the ground as the present
// renderer draws it, and a plain map beside it. For pictures:
// ?kind=andeanMine&seed=3&view=low&hour=night&bare, or &at=x,z,distance,heading,slant in
// metres from the north-west corner. window.ready is set when all of it stands.
import { BufferAttribute, BufferGeometry, Mesh, SphereGeometry, type Vector3, type Vector4 } from 'three';
import { clearSlant } from '../../render/headroom';
import { eyeOf, slantAt, type Pose } from '../../render/camera';
import { District } from '../../render/district';
import { isHour, setHour } from '../../render/hours';
import { Land } from '../../render/land';
import { skyMaterial, waterMaterial } from '../../render/material';
import { Palette } from '../../render/palette';
import { NearCrop } from '../../render/plain/crop';
import { ParcelMap } from '../../render/plain/parcels';
import { meanOf } from '../../render/season';
import { Stage } from '../../render/stage';
import type { GroundId, PathId, RegionId } from '../../shared/ids';
import { DEEP, generateGround, PROFILES, WIDE, type MadeGround, type ProfileName } from '..';
import { layAny, type Laid } from './lay';
import { drawPlan, tell } from './plan';
import { OUT } from './wide';

const canvas = document.getElementById('ground') as HTMLCanvasElement;
const plan = document.getElementById('plan') as HTMLCanvasElement;
const words = document.getElementById('words') as HTMLElement;
const kindOf = document.getElementById('kind') as HTMLSelectElement;
const seedOf = document.getElementById('seed') as HTMLInputElement;
const views = document.getElementById('views') as HTMLElement;
const query = new URLSearchParams(location.search);
document.body.classList.toggle('bare', query.has('bare'));
document.body.classList.toggle('planonly', query.has('plan'));

// Where the renderer's fields take their season from the whole year.
const AT = { x: -12000, y: 12000 };
const [ox, oz] = [AT.x, -AT.y];

const stage = new Stage(canvas);
const sky = new Mesh(new SphereGeometry(1, 32, 24), skyMaterial(stage.light));
sky.frustumCulled = false;
sky.renderOrder = 10;
stage.ground.add(sky);
const palette = new Palette(stage);
// Without one it is the renderer's own morning.
const hour = query.get('hour');
if (isHour(hour)) setHour(stage, hour);
const sea = waterMaterial(stage.light, { flow: 0.35, colour: [0.06, 0.11, 0.105] });
const river = waterMaterial(stage.light, { flow: 0.7, colour: [0.095, 0.12, 0.085] });

interface Shown { made: MadeGround; laid: Laid; land: Land; district: District; crop: NearCrop; water: Mesh[] }
let shown: Shown | null = null;
let pose: Pose = { at: { x: ox + 2400, z: oz + 1600 }, distance: 4200, heading: 0, slant: 40 };

function away(): void {
  if (!shown) return;
  shown.land.dispose();
  shown.district.dispose();
  shown.crop.dispose();
  for (const w of shown.water) { w.removeFromParent(); w.geometry.dispose(); }
  shown = null;
}
const sheet = (pos: readonly number[], uv: readonly number[], index?: readonly number[]): BufferGeometry => {
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  if (index) g.setIndex([...index]);
  g.computeBoundingSphere();
  return g;
};

function show(kind: ProfileName, seed: number): void {
  away();
  Object.assign(window, { ready: false, bench: { stage } });
  const t = performance.now();
  const made = generateGround(PROFILES[kind], seed, { ground: 0 as GroundId, region: 0 as RegionId, at: AT, plot: 0, site: 0, stretch: 0, paths: [0 as PathId, 1 as PathId], groups: {} });
  const ms = performance.now() - t;
  drawPlan(plan, made, query.has('plan') ? innerWidth - 24 : 624, Math.min(2, devicePixelRatio));
  words.replaceChildren(tell(made, ms));
  if (query.has('plan')) { Object.assign(window, { ready: true, made }); return; }

  const laid = layAny(made);
  const reach = OUT * 100;
  const area = { x0: ox - reach, z0: oz - reach, x1: ox + WIDE * 100 + reach, z1: oz + DEEP * 100 + reach };
  const land = new Land(stage);
  land.paint(0, laid.layout.map);
  land.reach(0, area);
  const district = new District(stage, palette, area);
  for (const _ of district.raise(laid.layout)) void _;
  const year = { rounds: 0, at: laid.look.year[0], paddy: laid.look.year[1], rows: laid.look.year[2], wheat: laid.look.year[3] };
  district.turn(year.at);
  const u = stage.light.uniforms;
  (u.uYear!.value as Vector4).set(...laid.look.year);
  const mean = meanOf({ ...year, paddy: 1, wheat: 1, rows: 0, at: 0 });
  const far = laid.look.far;
  (u.uMean!.value as Vector3).set(mean[0] * far[0], mean[1] * far[1], mean[2] * far[2]);
  u.uLush!.value = laid.look.lush;
  const crop = new NearCrop(stage, palette.pair('stalks').picture);
  crop.sow(new ParcelMap(laid.layout.parcels.near, laid.layout.map.area));
  crop.year(year);
  const water: Mesh[] = [];
  const add = (g: BufferGeometry, m: typeof sea): void => { const w = new Mesh(g, m); w.renderOrder = 6; stage.ground.add(w); water.push(w); };
  add(sheet(laid.water.pos, laid.water.uv), made.survey.sea === null ? river : sea);
  if (laid.canal.index.length > 0) add(sheet(laid.canal.pos, laid.canal.uv, laid.canal.index), palette.canal);
  if (made.survey.sea !== null) {
    // The sea goes on to the edge of sight.
    const k = made.survey.sea;
    const deep = 60000;
    const r = { x0: k === 0 ? area.x1 - 40 : area.x0 - deep, x1: k === 2 ? area.x0 + 40 : area.x1 + deep, z0: k === 1 ? area.z1 - 40 : area.z0 - deep, z1: k === 3 ? area.z0 + 40 : area.z1 + deep };
    land.flood(r);
    const [pos, uv, index]: [number[], number[], number[]] = [[], [], []];
    for (let j = 0; j <= 24; j += 1) for (let i = 0; i <= 24; i += 1) { pos.push(r.x0 + ((r.x1 - r.x0) * i) / 24, 0.05, r.z0 + ((r.z1 - r.z0) * j) / 24); uv.push(0, 0); if (i > 0 && j > 0) { const a = j * 25 + i; index.push(a - 1, a, a - 25, a - 1, a - 25, a - 26); } }
    add(sheet(pos, uv, index), sea);
  }
  shown = { made, laid, land, district, crop, water };
  Object.assign(window, { made });
  jump(query.get('view') ?? 'above');
  const own = query.get('at');
  if (own) { const [x = 2400, z = 1600, d = 1500, h = 0, s] = own.split(',').map(Number); look(x, z, d, h, s); }
  still = 0;
}

function look(x: number, z: number, distance: number, heading: number, slant = slantAt(distance)): void { pose = { at: { x: ox + x, z: oz + z }, distance, heading, slant }; still = 0; }
/** Places to look from that every ground has. */
const VIEWS: Readonly<Record<string, readonly [string, (m: MadeGround) => void]>> = {
  above: ['From above', (m) => look(2400, 1720, 5600, m.survey.sea === 1 ? 0 : m.survey.sea === 3 ? 180 : 0, 50)],
  slant: ['Across the land', (m) => { const c = m.survey.centre; look(c.x * 100, c.y * 100 + 100, 2300, m.survey.sea === 3 ? 160 : -24, 24); }],
  low: ['From low down', (m) => { const c = m.survey.centre; look(c.x * 100 + 50, c.y * 100 + 50, 420, -40, 13); }],
  works: ['The works', (m) => at(m, 'works', 760, 35, 17)],
  poor: ['Where the poorest live', (m) => { const p = m.places.find((k) => k.mark === 'p'); if (p) at(m, p.key, 420, -30, 16); }],
  station: ['The station', (m) => { const s = m.survey.station; if (s) look(s.x * 100 + 50, s.y * 100 + 50, 330, 40, 13); else VIEWS.low![1](m); }],
};
function at(m: MadeGround, key: string, distance: number, heading: number, slant: number): void {
  const p = m.places.find((k) => k.key === key);
  if (!p) return;
  const [x, y] = [p.cells.reduce((n, c) => n + c.x, 0) / p.cells.length, p.cells.reduce((n, c) => n + c.y, 0) / p.cells.length];
  look(x * 100 + 50, y * 100 + 50, distance, heading, slant);
}
function jump(name: string): void { if (shown) (VIEWS[name] ?? VIEWS.above!)[1](shown.made); }

let still = 0;
let was = '';
const started = performance.now();
function frame(): void {
  requestAnimationFrame(frame);
  const [w, h] = [canvas.clientWidth, canvas.clientHeight];
  if (!shown || w === 0) return;
  const size = `${w}x${h}`;
  if (size !== was) { was = size; stage.resize(w, h, Math.min(devicePixelRatio, Number(query.get('ratio') ?? 1.5))); }
  const time = query.has('bare') ? 40 : (performance.now() - started) / 1000;
  stage.light.uniforms.uTime!.value = time;
  stage.light.uniforms.uWind!.value = time;
  const { district, land, laid } = shown;
  // Hills are not on the renderer's list of high things as a whole, so the eye asks for their height as well.
  const need = (x: number, z: number): number => Math.max(district.need(x, z), laid.wide.rise(x - ox, z - oz) + 14);
  const p = { ...pose, slant: clearSlant(pose, need) };
  const eye = eyeOf(p);
  if (eye.y < need(eye.x, eye.z)) p.slant = Math.max(p.slant, 60);
  stage.aim(p, 0, 0);
  district.see();
  land.see(false);
  shown.crop.fill(p.heading);
  stage.draw();
  still += 1;
  // Both maps of the sun have to be drawn before a picture is worth taking.
  if (still === 8) { stage.finish(); Object.assign(window, { ready: true }); }
}

for (const p of Object.values(PROFILES)) kindOf.add(new Option(p.name, p.key));
for (const [key, [name]] of Object.entries(VIEWS)) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => jump(key); views.append(b); }
const go = (): void => {
  const [kind, seed] = [kindOf.value as ProfileName, Math.max(0, Math.floor(Number(seedOf.value) || 0))];
  query.set('kind', kind); query.set('seed', String(seed)); query.delete('at');
  history.replaceState(null, '', `?${query}`);
  show(kind, seed);
};
kindOf.onchange = go;
seedOf.onchange = go;
(document.getElementById('next') as HTMLButtonElement).onclick = () => { seedOf.value = String(Number(seedOf.value) + 1); go(); };
canvas.onpointerdown = (e) => canvas.setPointerCapture(e.pointerId);
canvas.onpointermove = (e) => {
  if (e.buttons === 0) return;
  if (e.buttons === 2 || e.shiftKey) { pose = { ...pose, heading: pose.heading + e.movementX * 0.25, slant: Math.min(88, Math.max(6, pose.slant + e.movementY * 0.2)) }; return; }
  const a = (pose.heading * Math.PI) / 180;
  const k = pose.distance / 1100;
  const [r, f] = [-e.movementX * k, e.movementY * k * 1.6];
  pose = { ...pose, at: { x: pose.at.x + r * Math.cos(a) + f * Math.sin(a), z: pose.at.z + r * Math.sin(a) - f * Math.cos(a) } };
};
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.addEventListener('wheel', (e) => { e.preventDefault(); const distance = Math.min(9000, Math.max(38, pose.distance * Math.exp(e.deltaY * 0.0012))); pose = { ...pose, distance, slant: pose.slant + (slantAt(distance) - slantAt(pose.distance)) }; }, { passive: false });

stage.resize(canvas.clientWidth || 800, canvas.clientHeight || 600, 1);
const grade = query.get('quality');
stage.setQuality(grade === 'low' || grade === 'medium' ? grade : 'high');
stage.prime();
kindOf.value = query.get('kind') ?? 'irrigatedPlain';
if (!(kindOf.value in PROFILES)) kindOf.value = 'irrigatedPlain';
seedOf.value = query.get('seed') ?? '3';
void document.fonts.load('700 12px "PT Sans Narrow"').then(() => { show(kindOf.value as ProfileName, Number(seedOf.value)); frame(); });
