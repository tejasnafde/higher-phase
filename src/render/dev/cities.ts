// The page of the cities. ?place=mumbai&view=street|hill|high picks a place and how it is seen, ?region=kanto asks what a region
// of the game gets, ?sheet=kinds|trees|landmarks shows all kinds side by side, ?bare leaves the panel out, ?look=lon,lat,away,heading,down
// looks anywhere.
import { Color, DataTexture, LinearFilter, LinearMipmapLinearFilter, Matrix4, NoToneMapping, PerspectiveCamera, RepeatWrapping, RGBAFormat, Scene, UnsignedByteType, WebGLRenderer } from 'three';
import { KINDS, LANDMARKS, PLACES, TREES } from '../cities/all';
import { answerFor } from '../cities/answer';
import { City } from '../cities/draw';
import { place as placeOf, type Mark, type Place } from '../cities/place';
import { landOf } from '../cities/sketch';
import { Stock } from '../cities/stock';
import { metresFrom } from '../cities/town';
import { NOISE, paintNoise } from '../place/fabric';
import { SUN } from '../place/sheet';
import regions from '../planet/regions.json';
import { groundMesh, HIGH_AT, lieTexture } from './cities-ground';

const query = new URLSearchParams(location.search), canvas = document.getElementById('map') as HTMLCanvasElement, el = (id: string): HTMLElement => document.getElementById(id)!;
if (query.has('bare')) document.body.classList.add('bare');
const started = performance.now(), sheet = query.get('sheet'), RAD = Math.PI / 180;

/** All kinds of a folder in rows on bare ground, as a place of their own. */
function shelf(what: string): { place: Place; names: { text: string; x: number; z: number; h: number }[] } {
  const all = { kinds: KINDS, trees: TREES, landmarks: LANDMARKS }[what] ?? KINDS, like = PLACES[query.get('place') ?? 'mumbai']!, marks: Mark[] = [], names: { text: string; x: number; z: number; h: number }[] = [];
  const one = query.get('kind'), list = Object.entries(all).filter(([n]) => !one || one.split(',').includes(n)), wide = what === 'landmarks' ? 520 : what === 'trees' ? 110 : 230;
  let x = -wide / 2, z = 0, deep = 0;
  for (const [name, k] of list) {
    const s = new Stock(like).few({ kind: k, share: 1, how: {} })[0]!.model, w = s.w + 7 + Math.min(20, s.w * 0.3);
    if (x + w > wide / 2) { x = -wide / 2; z -= deep + 9 + Math.min(40, s.h * 0.45); deep = 0; }
    marks.push({ kind: k, at: [like.at[0] + (x + w / 2) / (111_320 * Math.cos(like.at[1] * RAD)), like.at[1] - (z - s.d / 2) / 110_574], free: 0, inks: { roof: [like.inks.roof[marks.length % like.inks.roof.length]!], wall: [like.inks.wall[marks.length % like.inks.wall.length]!] } });
    names.push({ text: name, x: x + w / 2, z: z + 2, h: 0 });
    x += w; deep = Math.max(deep, s.d);
  }
  return { place: placeOf({ ...like, quarters: [], known: [], marks, sketch: { ...like.sketch, town: 0.001, hills: [], water: [], rivers: [] }, wood: { ...like.wood, thick: 0, fields: 0, ground: ['#a79f8a', '#a79f8a'] } }), names };
}
const asked = query.get('region'), got = asked ? answerFor(asked) : null, shown = sheet ? shelf(sheet) : null, place = shown?.place ?? got?.place ?? PLACES[query.get('place') ?? 'mumbai']!;

const renderer = new WebGLRenderer({ canvas, antialias: true, stencil: true, powerPreference: 'high-performance' });
renderer.toneMapping = NoToneMapping; renderer.info.autoReset = false;
const air = new Color(place.air ?? '#d5cdb9'), scene = new Scene();
scene.matrixAutoUpdate = false;
renderer.setClearColor(air, 1);
const noise = new DataTexture(paintNoise(), NOISE, NOISE, RGBAFormat, UnsignedByteType);
noise.wrapS = RepeatWrapping; noise.wrapT = RepeatWrapping; noise.magFilter = LinearFilter; noise.minFilter = LinearMipmapLinearFilter; noise.generateMipmaps = true; noise.needsUpdate = true;
const lie = landOf(place), own = { uLie: { value: lieTexture(lie) }, uHalf: { value: lie.half } };
const city = new City(scene, new Stock(place), lie, { highAt: HIGH_AT, uniforms: own, noise, sun: SUN, air: [air.r, air.g, air.b] });
scene.add(groundMesh(place, lie, city.uniforms));
// ?once writes the lists all at one time, as they were at first: to measure against.
if (query.has('once')) { city.patience = Infinity; city.slack = 1; }
// ?all draws even what is too small to see.
if (query.has('all')) { city.fine = 46; city.least = 0; }
for (const k of (query.get('hide') ?? '').split(',').filter(Boolean)) city.meshes[Number(k)]!.visible = false;
const camera = new PerspectiveCamera(30, 16 / 9, 1, 200_000);

/** The eye: where it is, where it looks, and how wide. */
const eye = { x: 0, y: 200, z: 0, heading: 0, down: 10, lens: 30 };
let view = query.get('view') ?? 'hill';
function around(x: number, z: number, away: number, heading: number, down: number, lens: number): void { const h = heading * RAD, d = down * RAD, y = Math.max(0, lie.high(x, z)); Object.assign(eye, { x: x - Math.sin(h) * Math.cos(d) * away, y: y + Math.sin(d) * away, z: z + Math.cos(h) * Math.cos(d) * away, heading, down, lens }); eye.y = Math.max(eye.y, Math.max(0, lie.high(eye.x, eye.z)) + 3); }
function look(v: string): void {
  view = v;
  const { street, hill } = place.sketch, yard = place.sketch.yard ?? [street[0], street[1], 420, street[2], 14] as const, q = query.get('look')?.split(',').map(Number);
  if (sheet) { const d = Number(query.get('away') ?? 330); around(0, -Number(query.get('deep') ?? 55), d, Number(query.get('turn') ?? 18), Number(query.get('down') ?? 24), 28); } else if (q) { const [x, z] = metresFrom(place, [q[0]!, q[1]!]); around(x, z, q[2]!, q[3]!, q[4]!, Number(query.get('lens') ?? 30)); } else if (v === 'street') {
    // One stands in the middle of the nearest street and looks along it.
    const [x, z] = metresFrom(place, [street[0], street[1]]);
    city.ensure(x, z, 1500);
    const way = city.nearestWay(x, z, street[2]);
    Object.assign(eye, { x: way.x, z: way.z, y: Math.max(0, lie.high(way.x, way.z)) + Number(query.get('up') ?? 2.7), heading: way.heading, down: -3, lens: 52 });
  } else if (v === 'yard') { const [x, z] = metresFrom(place, [yard[0], yard[1]]); around(x, z, yard[2], yard[3], yard[4], 32); } else if (v === 'high') around(0, 0, 6800, hill[3], 50, 30); else { const [x, z] = metresFrom(place, [hill[0], hill[1]]); around(x, z, hill[2], hill[3], hill[4], 32); }
}
const all = new Matrix4(), zero = { x: 0, y: 0, z: 0 };
let px = 1000;
function draw(dt: number): void {
  const h = eye.heading * RAD, d = eye.down * RAD, above = eye.y - Math.max(0, lie.high(eye.x, eye.z));
  camera.fov = eye.lens; camera.near = Math.max(0.3, above * 0.12); camera.far = 150_000; camera.updateProjectionMatrix();
  camera.position.set(0, 0, 0); camera.lookAt(Math.sin(h) * Math.cos(d), -Math.sin(d), -Math.cos(h) * Math.cos(d)); camera.updateMatrixWorld();
  all.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse);
  px = innerHeight / (2 * Math.tan((eye.lens / 2) * RAD));
  const haze = city.uniforms.uHaze!.value as { set(a: number, b: number): void };
  haze.set(sheet ? 4000 : above < 40 ? 1500 : Math.max(2200, above * 3), sheet ? 9000 : above < 40 ? 26_000 : Math.max(26_000, above * 12));
  city.reach = sheet ? 2000 : above < 40 ? 2800 : Math.min(12_000, Math.max(6500, above * 2.1));
  zero.x = -eye.x; zero.y = -eye.y; zero.z = -eye.z;
  city.turn(eye, zero, all, px, dt);
  renderer.info.reset();
  renderer.render(scene, camera);
  for (const [k, n] of (shown?.names ?? []).entries()) { const s = el('names').children[k] as HTMLElement, e = all.elements, X = n.x + zero.x, Y = zero.y + 1, Z = n.z + 3 + zero.z, w = e[3]! * X + e[7]! * Y + e[11]! * Z + e[15]!; s.style.transform = `translate(${((e[0]! * X + e[4]! * Y + e[8]! * Z + e[12]!) / w + 1) * 0.5 * innerWidth - s.offsetWidth / 2}px, ${(1 - (e[1]! * X + e[5]! * Y + e[9]! * Z + e[13]!) / w) * 0.5 * innerHeight}px)`; s.hidden = w < 0; }
}
const resize = (): void => { renderer.setPixelRatio(Number(query.get('pixel') ?? 1)); renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; };
resize(); addEventListener('resize', () => { resize(); draw(0); });
for (const n of shown?.names ?? []) { const s = document.createElement('span'); s.textContent = n.text; el('names').append(s); }

const to = (change: Record<string, string>): void => { const q = new URLSearchParams(location.search); for (const k of ['place', 'region', 'sheet', 'look']) if (!(k in change)) q.delete(k); for (const [k, v] of Object.entries(change)) q.set(k, v); location.search = q.toString(); };
const button = (where: string, text: string, pressed: boolean, act: () => void): void => { const b = document.createElement('button'); b.textContent = text; b.ariaPressed = String(pressed); b.onclick = act; el(where).append(b); };
for (const [id, p] of Object.entries(PLACES)) button('places', p.name, !sheet && p.id === place.id, () => to({ place: id, view }));
const views = (): void => { el('views').textContent = ''; for (const [v, text] of [['street', 'From the street'], ['yard', 'Between the houses'], ['hill', 'From a hill'], ['high', 'From high up']] as const) button('views', text, !sheet && v === view, () => { look(v); views(); }); button('views', 'Four towns of slabs', false, () => { location.search = `side=moscow,vladivostok,pyongyang,beijing&view=${view}`; }); for (const s of ['kinds', 'trees', 'landmarks']) button('views', `All ${s}`, sheet === s, () => to({ sheet: s })); };
views();
const select = el('region') as HTMLSelectElement;
for (const r of regions) { const o = document.createElement('option'); o.value = r.id; o.textContent = r.name; o.selected = r.id === (asked ?? place.region); select.append(o); }
select.onchange = () => to({ region: select.value, view });
el('said').textContent = got ? `${regions.find((r) => r.id === asked)!.name}: ${got.why}` : place.name;

look(view);
{ const on = view === 'high' ? 3600 : 2600, far = view === 'high' ? 8500 : view === 'hill' ? 6800 : view === 'yard' ? 4200 : 2600, [x, z] = (view === 'hill' || view === 'high') && !sheet ? [eye.x + Math.sin(eye.heading * RAD) * on, eye.z - Math.cos(eye.heading * RAD) * on] : [eye.x, eye.z]; if (!sheet) city.ensure(x, z, far); }
draw(0);
const ready = Math.round(performance.now() - started);

let held: { x: number; y: number; turn: boolean } | null = null;
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); held = { x: e.clientX, y: e.clientY, turn: e.button === 2 || view === 'street' }; };
canvas.onpointermove = (e) => { if (!held) return; const dx = e.clientX - held.x, dy = e.clientY - held.y, h = eye.heading * RAD, s = Math.max(4, eye.y - lie.high(eye.x, eye.z)) / px / Math.max(0.2, Math.sin(Math.max(8, eye.down) * RAD)); if (held.turn) { eye.heading -= dx * 0.12; eye.down = Math.min(88, Math.max(-30, eye.down - dy * 0.1)); } else { eye.x -= (Math.cos(h) * dx + Math.sin(h) * dy * -1.6) * s; eye.z -= (Math.sin(h) * dx + Math.cos(h) * dy * 1.6) * s; } held.x = e.clientX; held.y = e.clientY; };
canvas.onpointerup = () => { held = null; };
canvas.addEventListener('wheel', (e) => { e.preventDefault(); const h = eye.heading * RAD, d = eye.down * RAD, above = Math.max(3, eye.y - lie.high(eye.x, eye.z)), s = -e.deltaY * 0.002 * above * (view === 'street' ? 0.8 : 2); eye.x += Math.sin(h) * Math.cos(d) * s; eye.z -= Math.cos(h) * Math.cos(d) * s; eye.y = Math.max(lie.high(eye.x, eye.z) + 2, eye.y - Math.sin(d) * s); }, { passive: false });

/** Frames in which the lists were written anew against those in which they were not. */
let split = {};
/** Draws so many pictures while the eye moves, each waited for, and gives the milliseconds of each. */
function measure(n: number): number[] {
  const gl = renderer.getContext(), one = new Uint8Array(4), out: number[] = [], wrote: number[] = [], kept: number[] = [], h0 = eye.heading, x0 = eye.x, above = eye.y - Math.max(0, lie.high(eye.x, eye.z));
  let seen = city.rewrites;
  // It turns by ten degrees to each side and glides by half its height, as a player would.
  for (let i = 0; i < n + 10; i += 1) { const t = performance.now(); eye.heading = h0 + Math.sin(i * 0.02) * 10; eye.x = x0 + Math.sin(i * 0.02) * above * 0.5; draw(0.008); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); if (i >= 10) { const ms = performance.now() - t; out.push(ms); (city.rewrites > seen ? wrote : kept).push(ms); } seen = city.rewrites; }
  eye.heading = h0; eye.x = x0;
  const mid = (a: number[]): number => [...a].sort((p, q) => p - q)[a.length >> 1] ?? 0;
  split = { wrote: wrote.length, wroteMs: +mid(wrote).toFixed(2), keptMs: +mid(kept).toFixed(2) };
  return out;
}
let last = performance.now(), count = 0, since = last;
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (!sheet) city.ensure(eye.x + Math.sin(eye.heading * RAD) * city.reach * 0.3, eye.z - Math.cos(eye.heading * RAD) * city.reach * 0.3, city.reach * 0.8, 3);
  draw(dt); count += 1;
  if (now - since > 500) { const d = city.drawn; el('cost').textContent = `${Math.round((count * 1000) / (now - since))} a second, ${renderer.info.render.calls} draws, ${(renderer.info.render.triangles / 1000).toFixed(0)}k faces, ${d.pieces} pieces laid`; count = 0; since = now; }
  if (!still) requestAnimationFrame(frame);
}
let still = query.has('still');
Object.assign(window, { city, eye, look, measure, split: () => split, draw, ready, stop: () => { still = true; }, cost: () => ({ ...city.drawn, calls: renderer.info.render.calls, all: renderer.info.render.triangles }) });
if (!still) requestAnimationFrame(frame);
