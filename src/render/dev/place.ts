// The bench for the map of the four places, with the engine behind it. ?at=place,x,z,distance,heading opens a view, in
// metres from the north-west corner of the place; ?bare leaves the panel out. Every word here is a working name.
import { type Act, catalogue, createCampaign, grainForMumbai, type Part } from '../../engine/index';
import { PLACES, readGround, type PlaceId, type RealGround } from '../../ground/real';
import coast from '../../ground/real/mumbai-coast.json';
import faridabad from '../../ground/real/faridabad.ground?url';
import malwa from '../../ground/real/malwa.ground?url';
import mumbai from '../../ground/real/mumbai.ground?url';
import rewari from '../../ground/real/rewari.ground?url';
import { type Look, PlaceMap } from '../place/index';
import type { Hand } from '../place/placing';
import { sampleResidents } from './place-sample';

const query = new URLSearchParams(location.search), canvas = document.getElementById('map') as HTMLCanvasElement, el = (id: string): HTMLElement => document.getElementById(id)!;
if (query.has('bare')) document.body.classList.add('bare');
const files: Record<PlaceId, string> = { faridabad, malwa, mumbai, rewari }, NAMES: Record<PlaceId, string> = { faridabad: 'Faridabad', malwa: 'Malwa', mumbai: 'Mumbai', rewari: 'Rewari' };
const started = performance.now();
const grounds = await Promise.all(PLACES.map(async (id) => readGround(new Uint8Array(await (await fetch(files[id])).arrayBuffer()))));
const sheets = Object.fromEntries(grounds.map((g) => [g.id, g])) as Record<PlaceId, RealGround>;
const map = await PlaceMap.open(canvas, grounds, coast), { eye } = map;
const world = grainForMumbai(undefined, 'player', sheets), sim = createCampaign(world, Number(query.get('seed') ?? 7)), offers = catalogue();

/** Looks at a place: all of it, or a point of it. */
function go(id: string, x?: number, z?: number, distance?: number, heading = 0, now = false): void {
  const p = map.places.find((o) => o.ground.id === id);
  if (!p) { eye.look({ x: 0, z: -40_000 }, 3_300_000, 0, 0, now); return; }
  const { origin, wide, deep } = p.site;
  eye.look({ x: origin.x + (x ?? wide / 2), z: origin.z + (z ?? deep / 2) }, distance ?? Math.max(deep * 1.95, wide * 1.2), heading, 0, now);
}
/** Tells the map the state, and the made-up journeys of residents beside it. */
function tellMap(): void { map.tell(sim.state, NAMES); for (const id of PLACES) map.live(id, sampleResidents(sim.state, NAMES[id])); }
const resize = (): void => map.resize(innerWidth, innerHeight, Number(query.get('pixel') ?? Math.min(devicePixelRatio, 1.5)));
addEventListener('resize', resize);
resize();

// What the engine is told. A closing turn takes no acts, so they wait for the one after it.
let n = 1, said = '', waiting: Act[] = [], until = 0, readied = -1;
const seatOf = (at: string): number => world.seats.findIndex((s) => s.regions.includes(at));
function turn(): void {
  const acts = sim.state.next === 'close' ? [] : waiting;
  if (acts.length > 0) waiting = [];
  for (const e of sim.step(acts)) if (e.type === 'refused') said = `refused: ${e.reason}${e.missing ? `, ${e.missing.what}` : ''}`;
}
function act(part: Part & { at: string }): void { waiting.push({ seat: seatOf(part.at), n: n++, parts: [part] }); turn(); if (waiting.length > 0) turn(); tellMap(); }
/** Plays so many rounds, one turn to a picture. */
function rounds(many: number): void { until = Math.max(until, sim.state.round) + many; }
function playOn(): void {
  if (sim.state.round >= until && sim.state.next === 'play') return;
  const was = sim.state.round;
  if (sim.state.next === 'play' && readied !== was) { readied = was; waiting.push(...world.seats.map((_, seat): Act => ({ seat, n: n++, parts: [{ type: 'ready', on: true }] }))); }
  turn();
  if (sim.state.round !== was) tellMap();
}
turn();
while (sim.state.next !== 'play') turn();
tellMap();

/** The place under the middle of the picture, or the nearest. */
const here = (): PlaceId => map.places.reduce((a, b) => { const far = (o: typeof a): number => Math.hypot(Math.max(o.site.origin.x - eye.to.x, 0, eye.to.x - o.site.origin.x - o.site.wide), Math.max(o.site.origin.z - eye.to.z, 0, eye.to.z - o.site.origin.z - o.site.deep)); return far(b) < far(a) ? b : a; }).ground.id;
const things: readonly [string, NonNullable<Hand['thing']>][] = offers.filter((o) => o.kind !== 44).map((o) => [o.name, o.perKilometre ? { way: (['road', 'bus', 'rail'] as const)[o.kind - 41]!, many: 1 } : { kind: o.kind, lines: 1 }]);
let chosen = things.findIndex(([name]) => name === 'machine building'), look: Look = 'plain';
function take(i: number | null): void { if (i === null) map.hold(here(), null); else { chosen = (i + things.length) % things.length; map.hold(here(), { ...things[chosen]![1] }); } pick.selectedIndex = chosen; }
function put(): void { const at = map.hand?.at, part = map.put(); if (part && at) { said = ''; act(part as Part & { at: string }); } }
function ask(l: Look): void { look = l; map.ask(l); for (const b of el('looks').children) b.setAttribute('aria-pressed', String(b.textContent === l)); }
const button = (into: string, text: string, does: () => void): void => { const b = document.createElement('button'); b.textContent = text; b.onclick = () => { does(); b.blur(); }; el(into).append(b); };
for (const name of [...PLACES, 'all']) button('places', name, () => go(name));
const pick = document.createElement('select');
things.forEach(([name]) => pick.add(new Option(name)));
pick.onchange = () => { take(pick.selectedIndex); pick.blur(); };
el('acts').append(pick);
button('acts', 'hold', () => take(chosen)); button('acts', 'next round', () => rounds(1));
for (const l of ['plain', 'travel', 'missing'] as const) button('looks', l, () => ask(l));
ask('plain');

let held: { x: number; y: number; turn: boolean; far: number } | null = null;
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); held = { x: e.clientX, y: e.clientY, turn: e.button === 2, far: 0 }; };
canvas.onpointermove = (e) => {
  if (!held) { map.point(e.clientX, e.clientY); return; }
  const dx = e.clientX - held.x, dy = e.clientY - held.y;
  held.far += Math.abs(dx) + Math.abs(dy);
  if (held.turn) { eye.turn(dx * 0.25); eye.to.lean = Math.max(-25, Math.min(40, eye.to.lean + dy * 0.15)); } else if (held.far > 5) eye.drag(dx, dy);
  held.x = e.clientX; held.y = e.clientY;
};
canvas.onpointerup = (e) => { if (held && held.far <= 5 && !held.turn) { map.point(e.clientX, e.clientY); put(); } held = null; };
canvas.addEventListener('wheel', (e) => { e.preventDefault(); eye.zoom(Math.exp(e.deltaY * 0.0016), e.clientX, e.clientY); }, { passive: false });

// Keys and the controller: with a thing in the hand the arrows move it cell by cell, without one they move the map.
const down = new Set<string>();
const nudge: Record<string, readonly [number, number]> = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLSelectElement) return;
  const by = nudge[e.key];
  if (by && map.hand) { const k = e.shiftKey ? 8 : 1; map.nudge(by[0] * k, by[1] * k); e.preventDefault(); return; }
  const does: Record<string, () => void> = { Enter: put, Escape: () => take(null), b: () => take(chosen), '[': () => take(chosen - 1), ']': () => take(chosen + 1), n: () => rounds(1), 1: () => ask('plain'), 2: () => ask('travel'), 3: () => ask('missing') };
  if (does[e.key]) { does[e.key]!(); e.preventDefault(); } else down.add(e.key);
});
addEventListener('keyup', (e) => down.delete(e.key));
addEventListener('blur', () => down.clear());
let pads: readonly boolean[] = [], beat = 0;
function steer(dt: number): void {
  const on = (...k: string[]): number => (k.some((x) => down.has(x)) ? 1 : 0), pad = navigator.getGamepads?.().find((p) => p !== null), ax = (i: number): number => { const v = pad?.axes[i] ?? 0; return Math.abs(v) < 0.18 ? 0 : v; };
  let right = on('d', 'ArrowRight') - on('a', 'ArrowLeft'), up = on('w', 'ArrowUp') - on('s', 'ArrowDown');
  const pressed = pad?.buttons.map((b) => b.pressed) ?? [], hit = (i: number): boolean => pressed[i] === true && !pads[i];
  if (hit(0)) { if (map.hand) put(); else take(chosen); }
  if (hit(1)) take(null);
  if (hit(4)) take(chosen - 1);
  if (hit(5)) take(chosen + 1);
  if (hit(3)) ask(look === 'plain' ? 'travel' : look === 'travel' ? 'missing' : 'plain');
  if (hit(9)) rounds(1);
  pads = pressed;
  beat -= dt;
  if (map.hand && (ax(0) || ax(1))) { if (beat <= 0) { map.nudge(Math.round(ax(0)), Math.round(-ax(1))); beat = 0.09; } } else { right += ax(0); up -= ax(1); }
  if (right || up) eye.push(right * dt * 0.8, up * dt * 0.8);
  const near = on('+', '=') - on('-') - ax(3), round = on('e') - on('q') + ax(2);
  if (near) eye.zoom(Math.exp(-near * dt * 1.6));
  if (round) eye.turn(round * dt * 70);
}
function tell(): void {
  const g = map.hand?.ghost, d = map.hand?.drawn, name = (q: number | null): string => (q === null || !map.hand ? 'a new quarter' : sim.state.quarters(map.hand.at).find((x) => x.q === q)!.name);
  const text = g ? `${offers[g.kind]?.name ?? 'homes'}: ${g.why ?? 'may stand'}\n${name(g.quarter)}, ${g.hectares} ha of field` : d ? `${d.way}: ${d.why ?? `${d.stops.map(name).join(', ')} to ${d.to === null ? '...' : name(d.to)}, ${(d.metres / 1000).toFixed(1)} km`}` : '';
  el('said').textContent = [`round ${sim.state.round}`, text, said, look === 'travel' ? 'SAMPLE journeys, not the engine' : ''].filter(Boolean).join('\n');
}

const [id = 'mumbai', ...where] = (query.get('at') ?? 'mumbai').split(',');
go(id, ...([0, 1, 2, 3].map((i) => (where[i] ? Number(where[i]) : undefined)) as [number?, number?, number?, number?]), true);
let last = performance.now(), count = 0, since = last;
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  playOn();
  steer(dt);
  map.draw(dt);
  count += 1;
  if (now - since > 400) { tell(); el('cost').textContent = `${Math.round((count * 1000) / (now - since))} a second, ${map.cost.calls} draws, ${(map.cost.triangles / 1000).toFixed(0)}k faces, ${(eye.distance / 1000).toFixed(1)} km`; count = 0; since = now; }
  requestAnimationFrame(frame);
}
map.draw(0);
Object.assign(window, { map, go, sim, act, rounds, take, put, ask, things, offers, resting: () => sim.state.round >= until, ready: Math.round(performance.now() - started) });
requestAnimationFrame(frame);
