// The bench for the world map. Drag turns the Earth, the wheel comes nearer,
// a click chooses a region. For a picture: ?at=lat,lon,distance ?layer=seats
// ?pick=<region id> ?bare. ?measure=10 flies about for ten seconds and writes
// down what it cost.
import { Globe, type Layer } from '../planet/globe';
import { CROWDS, MILLIONS } from '../planet/figures';
import type { Place } from '../planet/orbit';
import { indexOf, NONE, REGIONS, regionNear, SEAT_OF, type Region } from '../planet/planet';
import { SEATS } from '../planet/seats';
import { swatch } from '../planet/swatch';

const by = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
const canvas = by<HTMLCanvasElement>('world');
const query = new URLSearchParams(location.search);
const globe = new Globe(canvas);
const { orbit } = globe;
Object.assign(window, { bench: globe });

let hover = NONE;
let picked = indexOf(query.get('pick') ?? '');
let layer: Layer = 'relief';
let told = NONE;
const LAYERS: readonly (readonly [Layer, string])[] = [['relief', 'Land'], ['seats', 'Seats'], ['people', 'People']];

function el(tag: string, text = '', ...inside: (Node | string)[]): HTMLElement {
  const e = document.createElement(tag);
  e.append(text, ...inside);
  return e;
}
function patch(seat: number, w: number, h: number, unit: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = w * 2;
  c.height = h * 2;
  const s = SEATS[seat];
  const at = c.getContext('2d');
  if (s && at) swatch(at, s.mark, s.ink, 0, 0, w * 2, h * 2, unit * 2);
  return c;
}

function key(): void {
  const list = by('key');
  list.replaceChildren();
  if (layer === 'seats') {
    SEATS.forEach((s, i) => list.append(el('li', '', patch(i, 34, 20, 6.5), el('b', s.name), el('span', String(s.regions.length)))));
  } else if (layer === 'people') {
    const names = ['under 2', ...CROWDS.map((c, i) => (i + 1 < CROWDS.length ? `${c} to ${CROWDS[i + 1]}` : `${c} and more`))];
    names.forEach((n, i) => {
      const c = document.createElement('canvas');
      c.width = 68;
      c.height = 40;
      const at = c.getContext('2d') as CanvasRenderingContext2D;
      at.fillStyle = '#e0d1ab';
      at.fillRect(0, 0, 68, 40);
      at.fillStyle = '#b8513c';
      // The same dots as on the land, for the same crowds.
      if (i > 0) for (let y = 0, r = 0; y < 48; y += 7, r += 1) for (let x = (r % 2) * 7; x < 76; x += 14) { at.beginPath(); at.arc(x, y, (0.17 + i * 0.085) * 9.9, 0, 7); at.fill(); }
      list.append(el('li', '', c, el('b', n)));
    });
    list.append(el('p', `People on a square kilometre. One figure stands for ${MILLIONS} million.`));
  }
}
function show(next: Layer, now = false): void {
  layer = next;
  globe.show(next, now);
  for (const b of by('layers').children) b.setAttribute('aria-pressed', String((b as HTMLElement).dataset.layer === next));
  key();
}

const FROM: Readonly<Record<Region['peopleFrom'], string>> = {
  country: 'Whole countries, Natural Earth',
  share: 'Country totals of Natural Earth, shared by unit after Wikidata',
  guess: 'Partly our own guess',
};
const millions = (m: number): string => (m >= 1 ? `${m >= 10 ? Math.round(m) : m.toFixed(1)} million` : `${Math.round(m * 1000)} thousand`);
function tell(i: number): void {
  if (i === told) return;
  told = i;
  const card = by('card');
  const r = REGIONS[i];
  card.hidden = !r;
  if (!r) return;
  const seat = SEAT_OF[i] as number;
  const row = (name: string, ...what: (Node | string)[]): HTMLElement[] => [el('dt', name), el('dd', '', ...what)];
  const people = row('People', el('b', millions(r.people)), el('small', `${FROM[r.peopleFrom]}, ${r.peopleYear}`));
  people[1]?.classList.toggle('guess', r.peopleFrom === 'guess');
  card.replaceChildren(
    el('header', '', patch(seat, 56, 80, 9), el('div', '', el('h2', r.name), el('p', SEATS[seat]?.name ?? 'No seat'))),
    el('dl', '',
      ...people,
      ...row('Land', `${r.terrain[0]?.toUpperCase()}${r.terrain.slice(1)}, ${r.km2.toLocaleString('en')} km²`),
      ...row('River', r.basin),
      ...row('Sea', r.sea ? 'Has a coast' : 'No coast'),
      ...row('Meets', r.near.length ? r.near.map((n) => REGIONS[indexOf(n)]?.name ?? n).join(', ') : 'No region by land')),
  );
}

for (const [id, name] of LAYERS) {
  const b = el('button', name) as HTMLButtonElement;
  b.dataset.layer = id;
  b.onclick = () => show(id);
  by('layers').append(b);
}
show(LAYERS.find(([l]) => l === query.get('layer'))?.[0] ?? 'relief', true);
const [lat = 22, lon = 78, far = 4.9] = (query.get('at') ?? '').split(',').filter(Boolean).map(Number);
orbit.look(lat, lon, far, true);
if (query.has('bare')) document.body.classList.add('bare');

const resize = (): void => globe.resize(innerWidth, innerHeight, Math.min(devicePixelRatio, 2));
addEventListener('resize', resize);
resize();

const under: Place = { lat: 0, lon: 0 };
/** The region under a point of the picture; a finger's breadth of water does not lose a small isle. */
const at = (x: number, y: number): number => (orbit.under(x, y, under) ? regionNear(under.lat, under.lon, orbit.degreesPerPixel * 5) : NONE);
let pressed = false;
let moved = 0;
let mouse = { x: -1, y: -1 };
canvas.addEventListener('pointerdown', (e) => { if (e.button !== 0) return; pressed = true; moved = 0; canvas.setPointerCapture(e.pointerId); canvas.classList.add('held'); });
canvas.addEventListener('pointermove', (e) => {
  mouse.x = e.clientX;
  mouse.y = e.clientY;
  if (pressed) { moved += Math.abs(e.movementX) + Math.abs(e.movementY); orbit.drag(e.movementX, e.movementY); }
});
const release = (): void => { pressed = false; canvas.classList.remove('held'); };
canvas.addEventListener('pointerup', (e) => { if (pressed && moved < 5) { const i = at(e.clientX, e.clientY); picked = i === picked ? NONE : i; } release(); });
canvas.addEventListener('pointercancel', release);
canvas.addEventListener('pointerleave', () => { mouse.x = -1; });
canvas.addEventListener('wheel', (e) => { orbit.zoom(Math.exp(e.deltaY * 0.0014)); e.preventDefault(); }, { passive: false });
const held = new Set<string>();
addEventListener('keydown', (e) => { held.add(e.key.toLowerCase()); if (e.key === 'Escape') picked = NONE; });
addEventListener('keyup', (e) => held.delete(e.key.toLowerCase()));
addEventListener('blur', () => held.clear());
const push = (a: string, b: string, c: string, d: string): number => (held.has(a) || held.has(b) ? 1 : 0) - (held.has(c) || held.has(d) ? 1 : 0);

const measure = Number(query.get('measure')) || 0;
const times: number[] = [];
let last = performance.now();
let begun = 0;
let frames = 0;
function step(now: number): void {
  const gap = now - last;
  const dt = Math.min(0.1, Math.max(0.001, gap / 1000));
  last = now;
  const [x, y, z] = [push('arrowright', 'd', 'arrowleft', 'a'), push('arrowup', 'w', 'arrowdown', 's'), push('-', 'f', '+', 'r') + (held.has('=') ? -1 : 0)];
  if (x || y) orbit.drag(-x * 620 * dt, y * 620 * dt);
  if (z) orbit.zoom(Math.exp(z * 1.7 * dt));
  if (measure && globe.whole) {
    begun ||= now;
    const t = (now - begun) / 1000;
    if (t < measure) { orbit.look(Math.sin(t * 0.7) * 40, t * 40, 3.2 + Math.sin(t) * 2, true); if (t > 0.5) times.push(gap); } else if (times.length) {
      times.sort((a, b) => a - b);
      Object.assign(window, { measured: { mean: times.reduce((a, b) => a + b, 0) / times.length, middle: times[times.length >> 1], worst: times[times.length - 1], frames: times.length } });
      times.length = 0;
    }
  }
  hover = mouse.x < 0 || pressed ? NONE : at(mouse.x, mouse.y);
  globe.mark(hover, picked);
  tell(hover === NONE ? picked : hover);
  const drawn = globe.draw(dt);
  if (globe.whole && drawn) frames += 1;
  if (drawn) {
    const cost = `${globe.cost.calls} calls, ${globe.cost.triangles} triangles`;
    if (document.body.dataset.cost !== cost) { document.body.dataset.cost = cost; by('cost').textContent = cost; }
  }
  if (document.body.dataset.frames !== String(frames)) document.body.dataset.frames = String(frames);
  requestAnimationFrame(step);
}
requestAnimationFrame(step);
