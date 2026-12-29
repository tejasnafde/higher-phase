// The bench for made grounds: a kind and a seed, the ground as the present
// renderer draws it, and a plain map beside it. For pictures:
// ?kind=andeanMine&seed=3&view=low&hour=night&bare, ?region=tarim for the ground of
// one region of the world map, or &at=x,z,distance,heading,slant in
// metres from the north-west corner. window.ready is set when all of it stands.
import { Mesh, SphereGeometry, type Vector3, type Vector4 } from 'three';
import { clearSlant } from '../../render/headroom';
import { slantAt, type Pose } from '../../render/camera';
import { District } from '../../render/district';
import { isHour, setHour } from '../../render/hours';
import { Land } from '../../render/land';
import { skyMaterial } from '../../render/material';
import { Palette } from '../../render/palette';
import { NearCrop } from '../../render/plain/crop';
import { unbent } from '../../render/lay';
import { ParcelMap } from '../../render/plain/parcels';
import { meanOf } from '../../render/season';
import { Stage } from '../../render/stage';
import type { GroundId, PathId, RegionId } from '../../shared/ids';
import { ATLAS, generateGround, kindIn, PROFILES, type GroundProfile, type MadeGround, type ProfileName } from '..';
import { layMade, reachOf } from '../../render/grounds/made';
import type { Laid } from '../../render/grounds/made/lay';
import { drawPlan, tell } from './plan';

const canvas = document.getElementById('ground') as HTMLCanvasElement;
const plan = document.getElementById('plan') as HTMLCanvasElement;
const words = document.getElementById('words') as HTMLElement;
const kindOf = document.getElementById('kind') as HTMLSelectElement;
const regionOf = document.getElementById('region') as HTMLSelectElement;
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

interface Shown { made: MadeGround; laid: Laid; land: Land; district: District; crop: NearCrop }
let shown: Shown | null = null;
let pose: Pose = { at: { x: ox + 2400, z: oz + 1600 }, distance: 4200, heading: 0, slant: 40 };

function away(): void {
  if (!shown) return;
  shown.land.dispose();
  shown.district.dispose();
  shown.crop.dispose();
  shown = null;
}
/** The kind that is chosen, or the region if one is: its kind with its own houses and sky. */
function chosen(): GroundProfile {
  const own = ATLAS.get(regionOf.value);
  return own ? kindIn(own.kind, own.homes, own.climate) : PROFILES[kindOf.value as ProfileName];
}
function show(profile: GroundProfile, seed: number): void {
  away();
  Object.assign(window, { ready: false, bench: { stage } });
  const t = performance.now();
  const made = generateGround(profile, seed, { ground: 0 as GroundId, region: 0 as RegionId, at: AT, plot: 0, site: 0, stretch: 0, paths: [0 as PathId, 1 as PathId], groups: {} });
  const ms = performance.now() - t;
  drawPlan(plan, made, query.has('plan') ? innerWidth - 24 : 624, Math.min(2, devicePixelRatio));
  words.replaceChildren(tell(made, ms));
  if (query.has('plan')) { Object.assign(window, { ready: true, made }); return; }

  const laid = layMade(made);
  const area = reachOf(laid);
  const land = new Land(stage);
  land.paint(0, laid.layout.map);
  land.reach(0, area);
  if (laid.layout.hills) land.raise(0, laid.layout.hills);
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
  crop.sow(new ParcelMap(laid.layout.parcels.near, laid.layout.map.area, 2, unbent(laid.layout.hills)));
  crop.year(year);
  for (const r of laid.layout.floods ?? []) land.flood(r);
  shown = { made, laid, land, district, crop };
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
  const { district, land } = shown;
  const p = { ...pose, slant: clearSlant(pose, (x, z) => district.need(x, z), { at: (x, z) => stage.heights.at(x, z), lift: stage.lift(pose) }) };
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
regionOf.add(new Option('Any region', ''));
for (const id of [...ATLAS.keys()].sort()) regionOf.add(new Option(id.replaceAll('-', ' '), id));
for (const [key, [name]] of Object.entries(VIEWS)) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => jump(key); views.append(b); }
const go = (): void => {
  const seed = Math.max(0, Math.floor(Number(seedOf.value) || 0));
  query.set('kind', kindOf.value); query.set('seed', String(seed)); query.delete('at');
  if (regionOf.value) query.set('region', regionOf.value); else query.delete('region');
  history.replaceState(null, '', `?${query}`);
  show(chosen(), seed);
};
kindOf.onchange = () => { regionOf.value = ''; go(); };
regionOf.onchange = () => { kindOf.value = ATLAS.get(regionOf.value)?.kind ?? kindOf.value; go(); };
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
regionOf.value = query.get('region') ?? '';
if (regionOf.selectedIndex < 0) regionOf.value = '';
if (regionOf.value) kindOf.value = ATLAS.get(regionOf.value)?.kind ?? kindOf.value;
seedOf.value = query.get('seed') ?? '3';
void document.fonts.load('700 12px "PT Sans Narrow"').then(() => { show(chosen(), Number(seedOf.value)); frame(); });
