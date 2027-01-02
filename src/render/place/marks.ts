// The marks of travel: at each quarter how they come and in how many minutes, small signs that move along the ways, and at the
// building ten figures for the hands it needs. All in the points of the picture, from one sheet of signs, in one draw.
import { CanvasTexture, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';
import { shapeOf } from './stock';
import type { By } from './travel';

const CELL = 64, SIGNS = ['foot', 'cycle', 'bus', 'train', 'figure', 'empty', 'cross', 'solid', 'round', '0', '1', '2', '3', '4', '5', '6', '7', '8', '9', 'min', 'min2', 'tail', 'tailUp', 'packed', 'packedBus', 'percent', 'thing'] as const, MOST = 700;
type Sign = (typeof SIGNS)[number];
/** Ink and paper of the four classes, by travel.ts. Each differs in lightness too, and the minutes say the same in figures. */
export const TRAVEL = [[], ['#2f6b3a', '#f6eed9'], ['#e0a02c', '#1b1a1c'], ['#a3121a', '#f6eed9'], ['#8d877c', '#efe6d0']] as const;
/**
 * The sign of a building, drawn from its own shape so that the two can never differ: seen from a corner, in one ink, its
 * roofs light and its walls dark. Not the whole yard, which would be crumbs at this size, but the corner of it where most
 * stands and stands highest.
 */
function drawn(g: CanvasRenderingContext2D, kind: number): void {
  const { geometry, wide, deep } = shapeOf(kind), side = Math.max(wide, deep) * 0.44, p = geometry.getAttribute('position'), index = geometry.index!, all: { at: number[]; x: number; z: number; weight: number; far: number; tone: number }[] = [];
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < index.count; i += 3) {
    const v = [0, 1, 2].map((k) => index.getX(i + k)), [a, b, c] = v.map((k) => [p.getX(k), p.getY(k), p.getZ(k)]) as [number[], number[], number[]];
    if (Math.max(a[1]!, b[1]!, c[1]!) < 4) continue;
    const u = [0, 1, 2].map((k) => b[k]! - a[k]!) as [number, number, number], w = [0, 1, 2].map((k) => c[k]! - a[k]!) as [number, number, number], n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]] as [number, number, number], long = Math.hypot(...n);
    if (long < 1e-6) continue;
    // Thin things, such as the blades of a windmill, are seen from behind too.
    if (n[0] + n[1] * 0.8 + n[2] < 0) for (let k = 0; k < 3; k += 1) n[k] = -n[k]!;
    const at = [a, b, c].flatMap((q) => [(q[0]! - q[2]!) * 0.707, (q[0]! + q[2]!) * 0.36 - q[1]! * 1.5]);
    all.push({ at, x: (a[0]! + b[0]! + c[0]!) / 3, z: (a[2]! + b[2]! + c[2]!) / 3, weight: long * (a[1]! + b[1]! + c[1]!), far: a[0]! + a[2]! + b[0]! + b[2]! + c[0]! + c[2]! + (a[1]! + b[1]! + c[1]!) * 0.8, tone: n[1] / long > 0.5 ? 0.34 : n[2] > n[0] ? 1 : 0.72 });
  }
  // The window over the yard that holds most, tried in steps of an eighth of its side.
  let most = -1, X = 0, Z = 0;
  for (let z = -deep / 2 + side / 2; z <= Math.max(-deep / 2 + side / 2, deep / 2 - side / 2); z += side / 8) for (let x = -wide / 2 + side / 2; x <= Math.max(-wide / 2 + side / 2, wide / 2 - side / 2); x += side / 8) { let n = 0; for (const f of all) if (Math.abs(f.x - x) < side / 2 && Math.abs(f.z - z) < side / 2) n += f.weight; if (n > most) { most = n; X = x; Z = z; } }
  const faces = all.filter((f) => Math.abs(f.x - X) < side / 2 && Math.abs(f.z - Z) < side / 2);
  for (const { at } of faces) for (let k = 0; k < 6; k += 2) { x0 = Math.min(x0, at[k]!); x1 = Math.max(x1, at[k]!); y0 = Math.min(y0, at[k + 1]!); y1 = Math.max(y1, at[k + 1]!); }
  const s = 46 / Math.max(x1 - x0, y1 - y0, 1), ox = 24 - ((x0 + x1) / 2) * s, oy = 24 - ((y0 + y1) / 2) * s;
  for (const f of faces.sort((a, b) => a.far - b.far)) { const v = Math.round(f.tone * 255); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(f.at[0]! * s + ox, f.at[1]! * s + oy); g.lineTo(f.at[2]! * s + ox, f.at[3]! * s + oy); g.lineTo(f.at[4]! * s + ox, f.at[5]! * s + oy); g.fill(); }
}
const rgb = (c: string): [number, number, number] => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255) as [number, number, number];

const VERTEX = /* glsl */ `
precision highp float;
uniform vec2 uSize;
attribute vec4 iAt;    // middle and size in points of the picture
attribute vec4 iInk;   // colour, and the number of the sign
varying vec2 vUv; varying vec3 vInk;
void main() { vec2 c = vec2(float(gl_VertexID % 2), float(gl_VertexID / 2)), p = iAt.xy + (c - 0.5) * iAt.zw; vUv = vec2((iInk.w + mix(0.015, 0.985, c.x)) / ${SIGNS.length}.0, 1.0 - c.y); vInk = iInk.rgb; gl_Position = vec4(p.x / uSize.x * 2.0 - 1.0, 1.0 - p.y / uSize.y * 2.0, 0.0, 1.0); }`;
const FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uSigns;
varying vec2 vUv; varying vec3 vInk;
void main() { float a = texture2D(uSigns, vUv).r; if (a < 0.02) discard; gl_FragColor = vec4(vInk, a); }`;

/** Drawn on 48 by 48 as docs/UI.md asks: one ink, nothing thinner than 2.5, three things at most. */
function sheet(): CanvasTexture {
  const c = document.createElement('canvas');
  c.width = CELL * SIGNS.length; c.height = CELL;
  const g = c.getContext('2d')!, put = (s: Sign, draw: () => void): void => { g.save(); g.translate(SIGNS.indexOf(s) * CELL, 0); g.beginPath(); g.rect(0, 0, CELL, CELL); g.clip(); g.scale(CELL / 48, CELL / 48); g.beginPath(); draw(); g.restore(); }, line = (wide: number, ...p: number[]): void => { g.lineWidth = wide; g.beginPath(); g.moveTo(p[0]!, p[1]!); for (let i = 2; i < p.length; i += 2) g.lineTo(p[i]!, p[i + 1]!); g.stroke(); }, dot = (x: number, y: number, r: number): void => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); };
  g.fillStyle = '#000'; g.fillRect(0, 0, c.width, CELL);
  g.fillStyle = '#fff'; g.strokeStyle = '#fff'; g.lineCap = 'round'; g.lineJoin = 'round';
  // One who walks: a stride, an arm before and an arm behind.
  put('foot', () => { dot(26, 7.5, 5); line(8, 25, 18, 23, 29); line(5, 23, 29, 30, 36, 31, 45); line(5, 23, 29, 19, 37, 11, 44); line(4, 26, 17, 33, 23, 38, 24); line(4, 24, 17, 16, 21, 13, 28); });
  put('cycle', () => { g.lineWidth = 3.6; for (const x of [11, 37]) { g.beginPath(); g.arc(x, 34, 8.5, 0, 7); g.stroke(); } line(3.4, 11, 34, 19, 22, 31, 22, 24, 34, 11, 34); line(3.4, 24, 34, 18, 18); line(3.4, 37, 34, 30, 16, 35, 14); line(4, 13.5, 17.5, 22, 17.5); });
  // From the front: the glass, two lamps and the wheels under it.
  put('bus', () => { g.fillRect(8, 5, 32, 34); g.fillRect(11, 38, 7, 6); g.fillRect(30, 38, 7, 6); g.fillRect(3.5, 14, 3, 10); g.fillRect(41.5, 14, 3, 10); g.fillStyle = '#000'; g.fillRect(12, 12, 24, 14); g.fillRect(15, 7.2, 18, 2.6); dot(14.5, 32.5, 2.6); dot(33.5, 32.5, 2.6); });
  put('train', () => { g.moveTo(10, 36); g.lineTo(10, 14); g.quadraticCurveTo(10, 4, 24, 4); g.quadraticCurveTo(38, 4, 38, 14); g.lineTo(38, 36); g.fill(); line(3.4, 14, 38, 8, 45); line(3.4, 34, 38, 40, 45); line(3, 11, 42, 37, 42); g.fillStyle = '#000'; g.fillRect(14, 13, 8.5, 11); g.fillRect(25.5, 13, 8.5, 11); dot(16.5, 30.5, 2.5); dot(31.5, 30.5, 2.5); });
  // From the side, with heads in every window and two who hang on at the doors: more people than places.
  const full = (bus: boolean): void => {
    g.beginPath(); g.roundRect(6, 9, 36, 28, bus ? 7 : 3); g.fill();
    if (bus) { dot(15, 39, 5); dot(33, 39, 5); } else { for (const x of [12, 19, 29, 36]) dot(x, 40, 3.2); line(2.6, 3, 45, 45, 45); }
    g.fillStyle = '#000'; g.fillRect(9, 13, 30, 13); g.fillStyle = '#fff';
    for (const x of [12.5, 20.2, 27.9, 35.6]) { dot(x, 18.6, 3.3); g.fillRect(x - 3.3, 22.6, 6.6, 4); }
    dot(3.6, 15, 3.2); line(4, 3.6, 21, 3.2, 31); dot(44.4, 15, 3.2); line(4, 44.4, 21, 44.8, 31);
  };
  put('packed', () => full(false)); put('packedBus', () => full(true));
  const body = (): void => { g.beginPath(); g.arc(24, 9, 6, 0, 7); g.moveTo(14, 18); g.lineTo(34, 18); g.lineTo(34, 33); g.lineTo(30.5, 33); g.lineTo(30.5, 46); g.lineTo(17.5, 46); g.lineTo(17.5, 33); g.lineTo(14, 33); g.closePath(); };
  put('figure', () => { body(); g.fill(); });
  put('empty', () => { body(); g.lineWidth = 2.8; g.setLineDash([4, 4.6]); g.stroke(); });
  put('cross', () => { line(8, 10, 10, 38, 38); line(8, 38, 10, 10, 38); });
  put('solid', () => { g.fillRect(-2, -2, 52, 52); });
  put('round', () => { dot(24, 24, 22.5); });
  put('tail', () => { g.moveTo(6, 0); g.lineTo(42, 0); g.lineTo(24, 26); g.fill(); });
  put('tailUp', () => { g.moveTo(6, 48); g.lineTo(42, 48); g.lineTo(24, 22); g.fill(); });
  g.textAlign = 'center'; g.textBaseline = 'middle';
  for (let d = 0; d < 10; d += 1) put(String(d) as Sign, () => { g.font = '700 46px "PT Sans Narrow", sans-serif'; g.fillText(String(d), 24, 26); });
  put('percent', () => { g.font = '700 42px "PT Sans Narrow", sans-serif'; g.fillText('%', 24, 26); });
  // One word over two cells.
  for (const [s, x] of [['min', 1], ['min2', -47]] as const) put(s, () => { g.textAlign = 'left'; g.font = '700 40px "PT Sans Narrow", sans-serif'; g.fillText('min', x, 27); });
  const t = new CanvasTexture(c);
  t.generateMipmaps = true;
  return t;
}

export class Marks {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly at = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(35048);
  private readonly ink = new InstancedBufferAttribute(new Float32Array(MOST * 4), 4).setUsage(35048);
  private n = 0;
  private kind = -1;
  private shown = -1;
  constructor() {
    const g = new InstancedBufferGeometry();
    g.setIndex([0, 2, 1, 1, 2, 3]); g.setAttribute('iAt', this.at); g.setAttribute('iInk', this.ink); g.instanceCount = 0;
    this.mesh = new Mesh(g, new ShaderMaterial({ name: 'marks of travel', vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthTest: false, depthWrite: false, side: 2, uniforms: { uSize: { value: [1, 1] }, uSigns: { value: null } } }));
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = 110; this.mesh.visible = false;
  }
  begin(): void { this.n = 0; }
  private put(sign: Sign, x: number, y: number, w: number, h: number, colour: string): void {
    if (this.n >= MOST) return;
    (this.at.array as Float32Array).set([x, y, w, h], this.n * 4); (this.ink.array as Float32Array).set([...rgb(colour), SIGNS.indexOf(sign)], this.n * 4);
    this.n += 1;
  }
  private plate(x: number, y: number, w: number, h: number, colour: string, tail: 1 | -1, at = x): void {
    const e = Math.max(2, Math.round(h * 0.07));
    const sign = tail > 0 ? 'tail' : 'tailUp';
    this.put(sign, at, y + tail * (h * 0.86), h * 0.62, h * 0.72 + e * 2, '#1b1a1c');
    this.put('solid', x, y, w + e * 2, h + e * 2, '#1b1a1c');
    this.put('solid', x, y, w, h, colour);
    this.put(sign, at, y + tail * (h * 0.83 - 1), h * 0.5, h * 0.66, colour);
  }
  /** The points of the picture a mark takes, from its middle. */
  static wide(minutes: number | null, h: number): number { return minutes === null ? h * 1.15 : h * (1.12 + 0.48 * String(minutes).length + 0.98); }
  /** How they come to work from here, and the minutes; null says that they cannot. */
  quarter(x: number, y: number, h: number, of: number, by: By, minutes: number | null): void {
    const [paper, ink] = TRAVEL[of] as readonly [string, string], w = Marks.wide(minutes, h), left = x - w / 2;
    this.plate(x, y, w, h, paper, 1);
    this.put(by, left + h * 0.54, y, h * 0.84, h * 0.84, ink);
    if (minutes === null) { this.put('cross', x, y, h * 1.05, h * 1.05, '#1b1a1c'); return; }
    const figures = String(minutes);
    for (let i = 0; i < figures.length; i += 1) this.put(figures[i] as Sign, left + h * (1.28 + 0.48 * i), y, h * 0.94, h * 0.94, ink);
    const m = left + h * (1.12 + 0.48 * figures.length + 0.4);
    this.put('min', m, y + h * 0.05, h * 0.66, h * 0.66, ink); this.put('min2', m + h * 0.66 * 0.97, y + h * 0.05, h * 0.66, h * 0.66, ink);
  }
  static packedWide(percent: number, h: number): number { return h * (1.62 + 0.48 * String(percent).length + 0.62); }
  /** On a line with more riders than places: a train or bus that is packed, and its riders for every hundred places. On plain paper, since the colours tell of minutes. */
  packed(x: number, y: number, h: number, bus: boolean, percent: number): void {
    const ink = '#1b1a1c', w = Marks.packedWide(percent, h), left = x - w / 2, e = Math.max(2, Math.round(h * 0.07)), figures = String(percent);
    this.put('solid', x, y, w + e * 2, h * 1.16 + e * 2, ink); this.put('solid', x, y, w, h * 1.16, '#f6eed9');
    this.put(bus ? 'packedBus' : 'packed', left + h * 0.72, y, h * 1.1, h * 1.1, ink);
    for (let i = 0; i < figures.length; i += 1) this.put(figures[i] as Sign, left + h * (1.62 + 0.48 * i), y, h * 0.94, h * 0.94, ink);
    this.put('percent', left + h * (1.66 + 0.48 * figures.length + 0.06), y, h * 0.86, h * 0.86, ink);
  }
  /** One who is on the way. */
  mover(x: number, y: number, h: number, of: number, by: By): void { const [paper, ink] = TRAVEL[of] as readonly [string, string]; this.put('round', x, y, h * 1.22, h * 1.22, '#1b1a1c'); this.put('round', x, y, h * 1.06, h * 1.06, paper); this.put(by, x, y, h * 0.66, h * 0.66, ink); }
  cross(x: number, y: number, h: number): void { this.put('round', x, y, h * 1.3, h * 1.3, '#efe6d0'); this.put('cross', x, y, h, h, '#4a4640'); }
  /** At the building, clear of the ways: its own sign, and ten figures for the hands it needs. Those who can come wear the colours of their ways; the rest are places nobody can fill. Homes need no hands and have the sign alone. */
  hands(x: number, y: number, h: number, parts: readonly number[] | null, to: number, below: boolean, kind: number): void {
    this.kind = kind;
    const step = h * 0.62, own = h * 1.24, w = parts ? step * 10 + h * 0.5 + own : own + h * 0.2, left = x - w / 2;
    this.plate(x, y, w, h * 1.3, '#f6eed9', below ? -1 : 1, Math.max(x - w / 2 + h * 0.5, Math.min(x + w / 2 - h * 0.5, to)));
    this.put('thing', left + own / 2 + h * 0.1, y, own, own, '#1b1a1c');
    if (!parts) return;
    this.put('solid', left + own + h * 0.22, y, Math.max(2, h * 0.05), h * 1.3, '#1b1a1c');
    let i = 0;
    parts.forEach((many, k) => { for (let j = 0; j < many; j += 1, i += 1) this.put(k === 3 ? 'empty' : 'figure', left + own + h * 0.36 + (i + 0.5) * step, y, h, h, k === 3 ? '#6b655c' : k === 1 ? '#b57708' : TRAVEL[k + 1]![0]!); });
  }
  end(width: number, height: number): void {
    const u = this.mesh.material.uniforms;
    const signs = (u.uSigns!.value ??= sheet()) as CanvasTexture;
    if (this.n > 0 && this.kind !== this.shown && this.kind >= 0) {
      const g = (signs.image as HTMLCanvasElement).getContext('2d')!;
      g.save(); g.translate(SIGNS.indexOf('thing') * CELL, 0); g.beginPath(); g.rect(0, 0, CELL, CELL); g.clip(); g.fillStyle = '#000'; g.fillRect(0, 0, CELL, CELL); g.scale(CELL / 48, CELL / 48); drawn(g, this.kind); g.restore();
      signs.needsUpdate = true; this.shown = this.kind;
    }
    (u.uSize!.value as number[])[0] = width; (u.uSize!.value as number[])[1] = height;
    this.mesh.geometry.instanceCount = this.n; this.mesh.visible = this.n > 0;
    for (const a of [this.at, this.ink]) { a.clearUpdateRanges(); a.addUpdateRange(0, this.n * 4); a.needsUpdate = true; }
  }
  dispose(): void { (this.mesh.material.uniforms.uSigns!.value as CanvasTexture | null)?.dispose(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
