// The bench for the map of the four places. ?at=place,x,z,distance,heading opens a view, in metres from the north-west
// corner of the place; ?bare leaves the panel out.
import { PLACES, readGround, type PlaceId } from '../../ground/real';
import coast from '../../ground/real/mumbai-coast.json';
import faridabad from '../../ground/real/faridabad.ground?url';
import malwa from '../../ground/real/malwa.ground?url';
import mumbai from '../../ground/real/mumbai.ground?url';
import rewari from '../../ground/real/rewari.ground?url';
import { PlaceMap } from '../place/index';

const query = new URLSearchParams(location.search), canvas = document.getElementById('map') as HTMLCanvasElement;
if (query.has('bare')) document.body.classList.add('bare');
const files: Record<PlaceId, string> = { faridabad, malwa, mumbai, rewari };
const started = performance.now();
const grounds = await Promise.all(PLACES.map(async (id) => readGround(new Uint8Array(await (await fetch(files[id])).arrayBuffer()))));
const map = await PlaceMap.open(canvas, grounds, coast);
const { eye } = map;

/** Looks at a place: all of it, or a point of it. */
function go(id: string, x?: number, z?: number, distance?: number, heading = 0, now = false): void {
  const p = map.places.find((o) => o.ground.id === id);
  if (!p) { eye.look({ x: 0, z: 100_000 }, 3_000_000, 0, 0, now); return; }
  const { origin, wide, deep } = p.site;
  eye.look({ x: origin.x + (x ?? wide / 2), z: origin.z + (z ?? deep / 2) }, distance ?? Math.max(deep * 1.95, wide * 1.2), heading, 0, now);
}
const resize = (): void => map.resize(innerWidth, innerHeight, Number(query.get('pixel') ?? Math.min(devicePixelRatio, 1.5)));
addEventListener('resize', resize);
resize();
const [id = 'mumbai', ...where] = (query.get('at') ?? 'mumbai').split(',');
go(id, ...([0, 1, 2, 3].map((i) => (where[i] ? Number(where[i]) : undefined)) as [number?, number?, number?, number?]), true);

for (const name of [...PLACES, 'all']) { const b = document.createElement('button'); b.textContent = name; b.onclick = () => go(name); document.getElementById('places')!.append(b); }
let held: { x: number; y: number; turn: boolean } | null = null;
canvas.oncontextmenu = (e) => e.preventDefault();
canvas.onpointerdown = (e) => { canvas.setPointerCapture(e.pointerId); held = { x: e.clientX, y: e.clientY, turn: e.button === 2 }; };
canvas.onpointermove = (e) => { if (!held) return; const dx = e.clientX - held.x, dy = e.clientY - held.y; if (held.turn) { eye.turn(dx * 0.25); eye.to.lean = Math.max(-25, Math.min(40, eye.to.lean + dy * 0.15)); } else eye.drag(dx, dy); held.x = e.clientX; held.y = e.clientY; };
canvas.onpointerup = () => { held = null; };
canvas.addEventListener('wheel', (e) => { e.preventDefault(); eye.zoom(Math.exp(e.deltaY * 0.0016), e.clientX, e.clientY); }, { passive: false });

let last = performance.now(), count = 0, since = last;
const cost = document.getElementById('cost')!;
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  map.draw(dt);
  count += 1;
  if (now - since > 500) { cost.textContent = `${Math.round((count * 1000) / (now - since))} a second, ${map.cost.calls} draws, ${(map.cost.triangles / 1000).toFixed(0)}k faces, ${(eye.distance / 1000).toFixed(1)} km`; count = 0; since = now; }
  requestAnimationFrame(frame);
}
map.draw(0);
Object.assign(window, { map, go, ready: Math.round(performance.now() - started) });
requestAnimationFrame(frame);
