// Names of places and the signs of districts. Far fewer than one could write:
// each has a range of heights in which it is of use, the important ones go
// first, and one that would lie on another gives way. From high up a district
// is its sign, a painted plate with what is made there. A sign stands beside or
// below its place, on a line that leads to it: the place itself and the air
// over it belong to the pins of the interface.
import { CanvasTexture, DoubleSide, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, LinearFilter, LinearMipmapLinearFilter, Mesh, ShaderMaterial, Vector2 } from 'three';
import type { Scenario } from '../shared/scenario';
import type { Insets, ScreenPoint } from '../shared/view';
import { ease, LENS } from './camera';
import type { RegionId } from '../shared/ids';
import { placedOn, unfold, type Fold } from './fold';
import { LIGHT_GLSL } from './light';
import { groundRect, middle, plotRect, flatOf, type Flat } from './place';
import { SHEET } from './region';
import type { Stage } from './stage';

export interface Name {
  text: string;
  at: Flat;
  /** Metres above the land that it hangs. */
  y: number;
  /** Metres of the camera's distance between which it is of use. */
  from: number;
  to: number;
  /** A district's sign carries a picture of what is done there; other names are only written. */
  sign: Emblem | null;
  /** How large it is written, in CSS pixels. */
  size: number;
  /** How it is written: on a board, as a map writes a town, a river or a landscape, or white over the land. */
  hand?: 'board' | 'town' | 'river' | 'land';
  /** The district a sign is for, and half the size of its ground in metres. */
  region?: RegionId;
  half?: { w: number; d: number };
}
export type Emblem = 'sheaf' | 'crane' | 'cog' | 'signal' | 'star';
const EMBLEMS: Readonly<Record<string, Emblem>> = { plain: 'sheaf', harbour: 'crane', works: 'cog', junction: 'signal' };

/** Towns, rivers and landscapes of the country round the line, by degrees north and east. */
const TOWNS: readonly (readonly [string, number, number])[] = [
  ['Delhi', 28.65, 77.2], ['Lahore', 31.55, 74.34], ['Amritsar', 31.63, 74.87], ['Chandigarh', 30.74, 76.78], ['Jaipur', 26.92, 75.8], ['Agra', 27.18, 78.02], ['Lucknow', 26.85, 80.95],
  ['Kanpur', 26.45, 80.33], ['Bikaner', 28.02, 73.31], ['Jodhpur', 26.28, 73.02], ['Udaipur', 24.58, 73.69], ['Kota', 25.18, 75.84], ['Ahmedabad', 23.03, 72.58], ['Vadodara', 22.31, 73.19],
  ['Surat', 21.18, 72.83], ['Indore', 22.72, 75.86], ['Bhopal', 23.25, 77.41], ['Rajkot', 22.3, 70.8], ['Multan', 30.2, 71.45],
];
const RIVERS: readonly (readonly [string, number, number])[] = [['Yamuna', 29.35, 77.12], ['Ganga', 28.6, 78.35], ['Ghaggar', 29.72, 75.55], ['Satluj', 30.25, 73.4], ['Chambal', 26.35, 77.3], ['Narmada', 22.15, 75.3], ['Tapi', 21.3, 75.2], ['Indus', 29.1, 70.8]];
const LANDS: readonly (readonly [string, number, number])[] = [['Thar', 27.1, 71.9], ['Aravalli', 25.6, 74.1], ['Doab', 28.0, 78.75], ['Deccan', 19.2, 75.9], ['Siwalik', 31.2, 76.9]];

/** Names of the country itself, where the scenario lies on the Earth. */
export function countryOf(scenario: Scenario, fold: Fold): Name[] {
  const frames = (scenario.map?.grounds ?? []).map(groundRect);
  const out: Name[] = [];
  const put = (list: typeof TOWNS, make: (text: string, at: Flat) => Name): void => {
    for (const [text, lat, lon] of list) {
      const at = placedOn(fold, lat, lon);
      if (!at || Math.max(Math.abs(at.x), Math.abs(at.z)) > SHEET.side * 0.42) continue;
      // Not on a district: its ground is an inset, and it has its own sign.
      if (frames.some((r) => at.x > r.x0 - 150 && at.x < r.x1 + 150 && at.z > r.z0 - 150 && at.z < r.z1 + 150)) continue;
      out.push(make(text, at));
    }
  };
  put(TOWNS, (text, at) => ({ text, at, y: 5, from: 9000, to: 50000, sign: null, size: 14, hand: 'town' }));
  put(RIVERS, (text, at) => ({ text, at, y: 5, from: 10000, to: 50000, sign: null, size: 14, hand: 'river' }));
  put(LANDS, (text, at) => ({ text, at, y: 5, from: 14000, to: 50000, sign: null, size: 15, hand: 'land' }));
  return out;
}

/** The names of a scenario, the most important first. */
export function namesOf(scenario: Scenario, stations: readonly { name: string; at: Flat }[], fold: Fold | null = null): Name[] {
  const { map } = scenario;
  const out: Name[] = [];
  for (const r of scenario.regions) {
    const g = map?.grounds.find((k) => k.region === r.id);
    const at = g ? middle(groundRect(g)) : flatOf(r.at);
    out.push({ text: g?.name ?? r.name, at, y: 30, from: map ? 4600 : 0, to: Infinity, sign: EMBLEMS[r.key] ?? 'star', size: 17, region: r.id, half: g ? { w: (g.rows[0]?.length ?? 0) * g.cell / 2, d: g.rows.length * g.cell / 2 } : { w: 0, d: 0 } });
  }
  for (const s of stations) out.push({ text: s.name, at: s.at, y: 20, from: 2600, to: 60000, sign: null, size: 13, hand: 'board' });
  for (const p of map?.plots ?? []) {
    const g = map?.grounds[p.ground];
    if (g) out.push({ text: p.name, at: middle(plotRect(g, p)), y: 26, from: 750, to: 4600, sign: null, size: 14 });
  }
  if (map && fold) out.push(...countryOf(scenario, fold));
  if (!map) for (const s of scenario.sites) out.push({ text: s.name, at: flatOf(s.at), y: 20, from: 0, to: 9000, sign: null, size: 14 });
  return out;
}

/** What is known of a name in a frame: where it falls on the window, its half size, and whether it is shown. */
export interface Spot { x: number; y: number; w: number; h: number; wanted: boolean; shown: boolean }
/** Map coordinates have their origin in the middle of the window and y pointing up. */
export function underCaption(s: Spot, boxes: readonly Insets[], width: number, height: number, size: number): boolean {
  const x = width / 2 + s.x * size;
  const y = height / 2 - s.y * size;
  const w = s.w * size + 2;
  const h = s.h * size + 2;
  return boxes.some((b) => x + w > b.left && x - w < b.right && y + h > b.top && y - h < b.bottom);
}

/** Decides which are shown: in their order, and none on another. One that is shown keeps its place unless it is truly in the way. */
export function thin(spots: readonly Spot[], size = 1): void {
  for (let i = 0; i < spots.length; i += 1) {
    const a = spots[i] as Spot;
    if (!a.wanted) { a.shown = false; continue; }
    const air = a.shown ? 0 : 8;
    let free = true;
    for (let j = 0; j < i && free; j += 1) {
      const b = spots[j] as Spot;
      if (b.shown && Math.abs(a.x - b.x) < (a.w + b.w) * size + air && Math.abs(a.y - b.y) < (a.h + b.h) * size + air) free = false;
    }
    a.shown = free;
  }
}

/** A sign to be set: where its place is, half the size of the place and of the sign, and which of its seats it has. In pixels, y upwards. */
export interface Post { x: number; y: number; pw: number; ph: number; w: number; h: number; seat: number }
/** Air between a place and its sign, and the column over a place in which pins hang: half as wide, and as high. */
const AIR = 13;
const PINS = { wide: 20, high: 84 } as const;
/** Seats of a sign round its place, the best first: how far its middle lies from the place. */
export function seatOf(p: Post, seat: number): Flat {
  const [side, down] = [p.pw + AIR + p.w, p.ph + AIR + p.h];
  // Level with its place a sign hangs a little lower, so that its head stays under the foot of a pin.
  switch (seat) {
    case 0: return { x: 0, z: -down };
    case 1: return { x: side, z: -p.h };
    case 2: return { x: -side, z: -p.h };
    case 3: return { x: side * 0.72, z: -down - 10 };
    case 4: return { x: -side * 0.72, z: -down - 10 };
    case 5: return { x: side + 26, z: p.h + 26 };
    case 6: return { x: -side - 26, z: p.h + 26 };
    case 7: return { x: side + 26, z: -down - 40 };
    default: return { x: -side - 26, z: -down - 40 };
  }
}
export const SEATS = 9;
/** Gives each sign a seat where it lies on no other sign, on no place and in no column of pins. A sign keeps its seat unless another is clearly better. */
export function fan(posts: Post[], width: number, height: number): void {
  const [cx, cy] = [posts.reduce((s, p) => s + p.x, 0) / Math.max(1, posts.length), posts.reduce((s, p) => s + p.y, 0) / Math.max(1, posts.length)];
  const cost = (own: number, seat: number): number => {
    const p = posts[own] as Post;
    const o = seatOf(p, seat);
    const [x, y] = [p.x + o.x, p.y + o.z];
    const over = (bx: number, by: number, bw: number, bh: number, air: number): boolean => Math.abs(x - bx) < p.w + bw + air && Math.abs(y - by) < p.h + bh + air;
    let sum = seat + (seat === p.seat ? -1.5 : 0);
    // Outwards from the middle of them all, so that their lines do not cross.
    const [ox, oy] = [p.x - cx, p.y - cy];
    const far = Math.hypot(ox, oy);
    // It matters where they lie close; one that stands alone has its sign below it.
    const next = posts.reduce((n, b) => (b === p ? n : Math.min(n, Math.hypot(b.x - p.x, b.y - p.y))), Infinity);
    if (far > 1) sum += 5 * Math.min(1, Math.max(0, (190 - next) / 100)) * (1 - (ox * o.x + oy * o.z) / (far * Math.hypot(o.x, o.z)));
    if (Math.abs(x) + p.w > width / 2 || Math.abs(y) + p.h > height / 2) sum += 30;
    posts.forEach((b, i) => {
      if (over(b.x, b.y + PINS.high / 2, PINS.wide, PINS.high / 2 - 2, 0)) sum += 60;
      if (i !== own && over(b.x, b.y, b.pw, b.ph, 3)) sum += 40;
      if (i < own) { const q = seatOf(b, b.seat); if (over(b.x + q.x, b.y + q.z, b.w, b.h, 5)) sum += 200; }
    });
    return sum;
  };
  for (let i = 0; i < posts.length; i += 1) {
    let [best, least] = [0, Infinity];
    for (let k = 0; k < SEATS; k += 1) { const c = cost(i, k); if (c < least) { least = c; best = k; } }
    (posts[i] as Post).seat = best;
  }
}

const WIDE = 1024;
const TALL = 2048;
/** The atlas is written larger than it is shown, for windows with two dots to a pixel. */
const FINE = 2;
const FACE = '"PT Sans Narrow", "Arial Narrow", "Helvetica Neue", sans-serif';
const PLATE = 46;

function emblem(c: CanvasRenderingContext2D, kind: Emblem, x: number, y: number, s: number): void {
  c.save();
  c.translate(x, y);
  c.scale(s / 100, s / 100);
  c.fillStyle = '#a81f1b';
  c.fillRect(0, 0, 100, 100);
  c.fillStyle = '#f0e4c6';
  c.strokeStyle = '#f0e4c6';
  c.lineCap = 'butt';
  if (kind === 'sheaf') {
    // Five ears bound in the middle.
    for (const k of [-2, -1, 0, 1, 2]) {
      c.save();
      c.translate(50, 92);
      c.rotate(k * 0.24);
      c.fillRect(-1.8, -60, 3.6, 60);
      for (let i = 0; i < 4; i += 1) for (const side of [-1, 1]) { c.beginPath(); c.ellipse(side * 4.4, -80 + i * 9 + Math.abs(k) * 2, 3.1, 6.4, side * 0.5, 0, Math.PI * 2); c.fill(); }
      c.restore();
    }
    c.fillStyle = '#a81f1b';
    c.fillRect(24, 60, 52, 9);
    c.fillStyle = '#f0e4c6';
    c.fillRect(30, 62, 40, 5);
  } else if (kind === 'crane') {
    c.lineWidth = 6;
    c.beginPath(); c.moveTo(28, 90); c.lineTo(38, 38); c.lineTo(48, 90); c.moveTo(33, 66); c.lineTo(44, 66); c.stroke();
    c.lineWidth = 7;
    c.beginPath(); c.moveTo(20, 50); c.lineTo(84, 12); c.stroke();
    c.lineWidth = 2.5;
    c.beginPath(); c.moveTo(80, 14); c.lineTo(80, 52); c.stroke();
    c.fillRect(70, 52, 20, 14);
    c.fillRect(14, 86, 74, 6);
  } else if (kind === 'cog') {
    c.beginPath();
    for (let i = 0; i < 40; i += 1) { const a = (i / 40) * Math.PI * 2; const r = i % 4 < 2 ? 40 : 30; c.lineTo(50 + Math.cos(a) * r, 50 + Math.sin(a) * r); }
    c.closePath();
    c.fill();
    c.fillStyle = '#a81f1b';
    c.beginPath(); c.arc(50, 50, 13, 0, Math.PI * 2); c.fill();
  } else if (kind === 'signal') {
    // A lower quadrant signal over two lines that meet.
    c.fillRect(44, 12, 7, 60);
    c.save(); c.translate(47, 20); c.rotate(-0.42); c.fillRect(0, -6, 42, 12); c.restore();
    c.lineWidth = 6;
    c.beginPath(); c.moveTo(12, 90); c.lineTo(88, 90); c.moveTo(16, 74); c.quadraticCurveTo(48, 74, 78, 90); c.stroke();
  } else {
    c.beginPath();
    for (let i = 0; i < 10; i += 1) { const a = -Math.PI / 2 + (i / 10) * Math.PI * 2; const r = i % 2 === 0 ? 40 : 15.5; c.lineTo(50 + Math.cos(a) * r, 53 + Math.sin(a) * r); }
    c.closePath();
    c.fill();
  }
  c.restore();
}

const VERTEX = /* glsl */ `
${LIGHT_GLSL}
uniform vec2 uWindow;
attribute vec4 iAt; attribute vec4 iPiece; attribute vec2 iBox; attribute vec2 iOff; attribute vec4 iLead;
varying vec2 vUv; varying float vSeen; varying float vLine;
void main() {
  // iAt: place and height, how far shown. iPiece: its piece of the atlas. In pixels: iBox its half size, iOff where its middle is, iLead the two ends of its line.
  vec4 p = projectionMatrix * viewMatrix * vec4(unfold(iAt.xyz), 1.0);
  vec2 px = position.xy * iBox + iOff;
  vLine = -9.0;
  // The last corners make the line that leads to the place.
  if (position.z > 0.5) {
    vec2 run = iLead.zw - iLead.xy;
    float long_ = length(run);
    vec2 out_ = long_ > 1.0 ? vec2(-run.y, run.x) / long_ : vec2(0.0);
    vLine = position.x * 2.5;
    px = iLead.xy + run * (position.y * 0.5 + 0.5) + out_ * vLine;
  }
  p.xy += px / uWindow * 2.0 * p.w;
  p.z = -p.w * 0.999;
  vUv = iPiece.xy + (position.xy * vec2(0.5, -0.5) + 0.5) * iPiece.zw;
  vSeen = iAt.w;
  gl_Position = vSeen > 0.004 ? p : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAGMENT = /* glsl */ `
uniform sampler2D uAtlas;
varying vec2 vUv; varying float vSeen; varying float vLine;
void main() {
  // Dark with a pale edge, so that it is seen on the map by day and on the globe by night.
  vec4 t = vLine > -5.0 ? vec4(mix(vec3(0.1), vec3(0.93, 0.88, 0.77), smoothstep(0.7, 1.3, abs(vLine))), 1.0) : texture2D(uAtlas, vUv);
  vec3 c = t.a > 0.0 ? t.rgb / t.a : t.rgb;
  gl_FragColor = vec4(c * c * 1.25, t.a * vSeen);
}`;

/** How far above its place the middle of a written name stands. */
const liftOf = (name: Name, half: number): number => (name.hand === 'board' ? half + 9 : name.hand === 'town' ? half + 5 : name.hand ? 0 : half + 4);

export class Names {
  private mesh: Mesh<InstancedBufferGeometry, ShaderMaterial> | null = null;
  private atlas: CanvasTexture | null = null;
  private names: Name[] = [];
  private spots: Spot[] = [];
  private seen = new Float32Array(0);
  private at: InstancedBufferAttribute | null = null;
  /** How high the land lies under each name, and as of which land. */
  private up: number[] = [];
  private lifted = -1;
  private off: InstancedBufferAttribute | null = null;
  private lead: InstancedBufferAttribute | null = null;
  private posts: Post[] = [];
  private readonly wanted: Post[] = [];
  private readonly p = { x: 0, y: 0, z: 0 };
  constructor(private readonly stage: Stage) {}

  /** Writes the names of a scenario anew. */
  write(names: Name[]): void {
    this.clear();
    this.names = names;
    const canvas = document.createElement('canvas');
    canvas.width = WIDE;
    canvas.height = TALL;
    const c = canvas.getContext('2d') as CanvasRenderingContext2D;
    const n = names.length;
    const piece = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
    const box = new InstancedBufferAttribute(new Float32Array(n * 2), 2);
    this.off = new InstancedBufferAttribute(new Float32Array(n * 2), 2).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    this.lead = new InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    this.posts = names.map(() => ({ x: 0, y: 0, pw: 0, ph: 0, w: 0, h: 0, seat: -1 }));
    this.at = new InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(DynamicDrawUsage) as InstancedBufferAttribute;
    this.spots = names.map(() => ({ x: 0, y: 0, w: 0, h: 0, wanted: false, shown: false }));
    this.seen = new Float32Array(n);
    const ink = (): void => {
      c.clearRect(0, 0, WIDE, TALL);
      c.textBaseline = 'middle';
      c.lineJoin = 'round';
      let [x, y, row] = [0, 0, 0];
      names.forEach((name, i) => {
        const size = name.size * FINE;
        const plate = PLATE * FINE;
        c.font = `${name.hand === 'river' ? 'italic ' : ''}700 ${name.sign ? size * 1.12 : size}px ${FACE}`;
        c.letterSpacing = name.hand === 'land' ? '9px' : name.hand === 'river' ? '2px' : '0px';
        const text = name.sign || name.hand === 'land' ? name.text.toLocaleUpperCase('en') : name.text;
        const long = c.measureText(text).width;
        const w = Math.ceil(name.sign ? plate + long + 34 : long + 16);
        const h = Math.ceil(name.sign ? plate : name.hand === 'board' ? size + 10 : size + 16);
        if (x + w > WIDE) { x = 0; y += row + 2; row = 0; }
        if (name.sign) {
          c.fillStyle = '#ece0c4';
          c.fillRect(x, y, w, h);
          c.fillStyle = '#1b1c1e';
          c.fillRect(x, y, w, 5);
          c.fillRect(x, y + h - 5, w, 5);
          emblem(c, name.sign, x, y, plate);
          c.fillStyle = '#1b1c1e';
          c.fillText(text, x + plate + 16, y + h / 2 + 2);
        } else if (name.hand === 'board') {
          c.fillStyle = '#1b1c1e';
          c.fillRect(x, y, w, h);
          c.fillStyle = '#ece0c4';
          c.fillRect(x + 2, y + 2, w - 4, h - 4);
          c.fillStyle = '#1b1c1e';
          c.fillText(text, x + 8, y + h / 2 + 1);
        } else if (name.hand) {
          // Ink on the paper of the map, with the paper left clear round each letter.
          c.strokeStyle = name.hand === 'land' ? 'rgba(221, 199, 152, 0.55)' : 'rgba(228, 208, 160, 0.92)';
          c.lineWidth = 7;
          c.strokeText(text, x + 8, y + h / 2);
          c.fillStyle = name.hand === 'river' ? '#1c4a66' : name.hand === 'land' ? '#6b3f22' : '#241a14';
          c.fillText(text, x + 8, y + h / 2);
        } else {
          c.strokeStyle = 'rgba(16, 17, 18, 0.92)';
          c.lineWidth = 7;
          c.strokeText(text, x + 8, y + h / 2);
          c.fillStyle = '#f6ecd2';
          c.fillText(text, x + 8, y + h / 2);
        }
        piece.setXYZW(i, x / WIDE, y / TALL, w / WIDE, h / TALL);
        box.setXY(i, w / 2 / FINE, h / 2 / FINE);
        const spot = this.spots[i] as Spot;
        spot.w = w / 2 / FINE;
        spot.h = h / 2 / FINE;
        x += w + 2;
        row = Math.max(row, h);
        if (y + row > TALL) throw new Error('more names than the sheet has room for');
      });
      piece.needsUpdate = true;
      box.needsUpdate = true;
      if (this.atlas) this.atlas.needsUpdate = true;
    };
    ink();
    this.atlas = new CanvasTexture(canvas);
    this.atlas.flipY = false;
    this.atlas.premultiplyAlpha = true;
    this.atlas.minFilter = LinearMipmapLinearFilter;
    this.atlas.magFilter = LinearFilter;
    const mine = this.atlas;
    // The face may still be on its way; the names are written again once it is here.
    document.fonts.load(`700 28px ${FACE}`).then(() => { if (this.atlas === mine) ink(); }, () => undefined);
    const g = new InstancedBufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 1, 1, -1, 1, 1, 1, 1, -1, 1, 1, -1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    g.setAttribute('iAt', this.at);
    g.setAttribute('iPiece', piece);
    g.setAttribute('iBox', box);
    g.setAttribute('iOff', this.off);
    g.setAttribute('iLead', this.lead);
    g.instanceCount = n;
    this.up = names.map(() => 0);
    this.lifted = -1;
    names.forEach((name, i) => this.at?.setXYZW(i, name.at.x, name.y, name.at.z, 0));
    this.mesh = new Mesh(g, new ShaderMaterial({
      name: 'names', vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthTest: false, depthWrite: false, side: DoubleSide,
      uniforms: { ...this.stage.light.uniforms, uAtlas: { value: this.atlas }, uWindow: { value: new Vector2(1, 1) } },
    }));
    this.mesh.name = 'names';
    this.mesh.layers.enable(1);
    this.mesh.renderOrder = 30;
    this.mesh.frustumCulled = false;
    this.stage.scene.add(this.mesh);
  }
  hide(): void { if (this.mesh) this.mesh.visible = false; }
  /** Call for each frame once the camera is set. */
  see(dt: number, boxes: readonly Insets[] = []): void {
    const { mesh, at, off, lead, stage, spots, names, p } = this;
    if (!mesh || !at || !off || !lead) return;
    const d = stage.distance;
    // Before the whole Earth the signs are smaller.
    const size = 1 - 0.26 * Math.min(1, Math.max(0, (d - 110000) / 190000));
    const e = stage.camera.matrixWorldInverse.elements;
    const q = stage.camera.projectionMatrix.elements;
    const [width, height] = [stage.width / size, stage.height / size];
    // Pixels to a metre at the point that is looked at.
    const scale = height / (d * 2 * Math.tan((LENS * Math.PI) / 360));
    const { heights } = stage;
    if (heights.version !== this.lifted) {
      this.lifted = heights.version;
      names.forEach((name, i) => { this.up[i] = heights.at(name.at.x, name.at.z); at.setY(i, name.y + (this.up[i] as number)); });
      at.needsUpdate = true;
    }
    this.wanted.length = 0;
    for (let i = 0; i < names.length; i += 1) {
      const name = names[i] as Name;
      const spot = spots[i] as Spot;
      spot.wanted = d > name.from && d < name.to;
      if (!spot.wanted) continue;
      const high = name.y + (this.up[i] as number);
      if (stage.fold) unfold(stage.fold, name.at.x, high, name.at.z, p); else { p.x = name.at.x; p.y = high; p.z = name.at.z; }
      const x = (e[0] as number) * p.x + (e[4] as number) * p.y + (e[8] as number) * p.z + (e[12] as number);
      const y = (e[1] as number) * p.x + (e[5] as number) * p.y + (e[9] as number) * p.z + (e[13] as number);
      const z = (e[2] as number) * p.x + (e[6] as number) * p.y + (e[10] as number) * p.z + (e[14] as number);
      if (z > -stage.camera.near) { spot.wanted = false; continue; }
      // Seen from low down, names far behind would lie in a heap on the horizon.
      if (!name.sign && -z > d * 2.6) { spot.wanted = false; continue; }
      spot.x = (((q[0] as number) * x) / -z - (q[8] as number)) * 0.5 * width;
      spot.y = (((q[5] as number) * y) / -z - (q[9] as number)) * 0.5 * height;
      if (Math.abs(spot.x) > width * 0.5 + spot.w || Math.abs(spot.y) > height * 0.5 + spot.h) { spot.wanted = false; continue; }
      if (!name.sign) { spot.y += liftOf(name, spot.h); continue; }
      const post = this.posts[i] as Post;
      // A ground that fills the window does not push its sign out of it.
      Object.assign(post, { x: spot.x, y: spot.y, w: spot.w, h: spot.h, pw: Math.min(150, (name.half?.w ?? 0) * scale), ph: Math.min(90, (name.half?.d ?? 0) * scale) });
      this.wanted.push(post);
    }
    fan(this.wanted, width, height);
    for (let i = 0; i < names.length; i += 1) {
      const spot = spots[i] as Spot;
      if (!spot.wanted) continue;
      const post = this.posts[i] as Post;
      const [to, own] = [off.array as Float32Array, lead.array as Float32Array];
      if (!(names[i] as Name).sign) { to[i * 2 + 1] = liftOf(names[i] as Name, spot.h); continue; }
      const seat = seatOf(post, post.seat);
      const fresh = (this.seen[i] as number) === 0;
      const ox = fresh ? seat.x : ease(to[i * 2] as number, seat.x, dt, 10);
      const oy = fresh ? seat.z : ease(to[i * 2 + 1] as number, seat.z, dt, 10);
      to[i * 2] = ox;
      to[i * 2 + 1] = oy;
      spot.x += ox;
      spot.y += oy;
      // The line goes from the edge of the ground to the nearest point of the sign.
      const [nx, ny] = [Math.min(ox + post.w, Math.max(ox - post.w, 0)), Math.min(oy + post.h, Math.max(oy - post.h, 0))];
      const k = Math.min(1, 1 / Math.max(1e-6, Math.abs(nx) / Math.max(1, post.pw), Math.abs(ny) / Math.max(1, post.ph)));
      own.set([nx * k, ny * k, nx, ny], i * 4);
    }
    off.needsUpdate = true;
    lead.needsUpdate = true;
    for (const spot of spots) {
      if (spot.wanted && underCaption(spot, boxes, stage.width, stage.height, size)) spot.wanted = false;
    }
    thin(spots);
    let some = false;
    for (let i = 0; i < names.length; i += 1) {
      const to = (spots[i] as Spot).shown ? 1 : 0;
      const now = this.seen[i] as number;
      this.seen[i] = Math.abs(now - to) < 0.004 ? to : ease(now, to, dt, 9);
      (at.array as Float32Array)[i * 4 + 3] = this.seen[i] as number;
      if ((this.seen[i] as number) > 0) some = true;
    }
    mesh.visible = some;
    at.needsUpdate = some;
    (mesh.material.uniforms.uWindow as { value: Vector2 }).value.set(width, height);
    this.size = size;
  }
  private size = 1;
  /** The district whose sign lies under a point of the window. */
  signUnder(at: ScreenPoint): RegionId | null {
    const [x, y] = [(at.x - this.stage.width / 2) / this.size, (this.stage.height / 2 - at.y) / this.size];
    const i = this.names.findIndex((n, k) => { const s = this.spots[k] as Spot; return n.region !== undefined && s.shown && Math.abs(x - s.x) < s.w && Math.abs(y - s.y) < s.h; });
    return this.names[i]?.region ?? null;
  }
  private clear(): void { this.mesh?.removeFromParent(); this.mesh?.geometry.dispose(); this.mesh?.material.dispose(); this.atlas?.dispose(); this.mesh = null; this.atlas = null; }
  dispose(): void { this.clear(); }
}
