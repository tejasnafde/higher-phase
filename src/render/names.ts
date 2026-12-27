// Names of places and the signs of districts. Far fewer than one could write:
// each has a range of heights in which it is of use, the important ones go
// first, and one that would lie on another gives way. From high up a district
// is its sign, a painted plate with what is made there.
import { CanvasTexture, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, BufferAttribute, LinearFilter, LinearMipmapLinearFilter, Mesh, ShaderMaterial, Vector2 } from 'three';
import type { Scenario } from '../shared/scenario';
import { ease } from './camera';
import { unfold } from './fold';
import { LIGHT_GLSL } from './light';
import { groundRect, middle, plotRect, flatOf, type Flat } from './place';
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
}
export type Emblem = 'sheaf' | 'crane' | 'cog' | 'signal' | 'star';
const EMBLEMS: Readonly<Record<string, Emblem>> = { plain: 'sheaf', harbour: 'crane', works: 'cog', junction: 'signal' };

/** The names of a scenario, the most important first. */
export function namesOf(scenario: Scenario, stations: readonly { name: string; at: Flat }[]): Name[] {
  const { map } = scenario;
  const out: Name[] = [];
  for (const r of scenario.regions) {
    const g = map?.grounds.find((k) => k.region === r.id);
    const at = g ? middle(groundRect(g)) : flatOf(r.at);
    out.push({ text: g?.name ?? r.name, at, y: 30, from: map ? 4600 : 0, to: Infinity, sign: EMBLEMS[r.key] ?? 'star', size: 17 });
  }
  for (const s of stations) out.push({ text: s.name, at: s.at, y: 20, from: 2600, to: 60000, sign: null, size: 14 });
  for (const p of map?.plots ?? []) {
    const g = map?.grounds[p.ground];
    if (g) out.push({ text: p.name, at: middle(plotRect(g, p)), y: 26, from: 750, to: 4600, sign: null, size: 14 });
  }
  if (!map) for (const s of scenario.sites) out.push({ text: s.name, at: flatOf(s.at), y: 20, from: 0, to: 9000, sign: null, size: 14 });
  return out;
}

/** What is known of a name in a frame: where it falls on the window, its half size, and whether it is shown. */
export interface Spot { x: number; y: number; w: number; h: number; wanted: boolean; shown: boolean }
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
attribute vec4 iAt; attribute vec4 iPiece; attribute vec4 iBox;
varying vec2 vUv; varying float vSeen; varying float vStem;
void main() {
  // iAt: place and height, how far shown. iPiece: its piece of the atlas. iBox: half size and lift in pixels, and whether it is a sign.
  vec4 p = projectionMatrix * viewMatrix * vec4(unfold(iAt.xyz), 1.0);
  vec2 px = position.xy * iBox.xy + vec2(0.0, iBox.z + iBox.y);
  vStem = 0.0;
  // The last corners make the staff on which a sign stands.
  if (position.z > 0.5) { px = vec2(position.x * 1.0, (position.y * 0.5 + 0.5) * iBox.z); vStem = iBox.w > 0.5 ? 1.0 : 2.0; }
  p.xy += px / uWindow * 2.0 * p.w;
  p.z = -p.w * 0.999;
  vUv = iPiece.xy + (position.xy * vec2(0.5, -0.5) + 0.5) * iPiece.zw;
  vSeen = iAt.w;
  gl_Position = vSeen > 0.004 ? p : vec4(2.0, 2.0, 2.0, 1.0);
}`;
const FRAGMENT = /* glsl */ `
uniform sampler2D uAtlas;
varying vec2 vUv; varying float vSeen; varying float vStem;
void main() {
  if (vStem > 1.5) discard;
  vec4 t = vStem > 0.5 ? vec4(0.08, 0.075, 0.07, 1.0) : texture2D(uAtlas, vUv);
  vec3 c = t.a > 0.0 ? t.rgb / t.a : t.rgb;
  gl_FragColor = vec4(c * c * 1.25, t.a * vSeen);
}`;

export class Names {
  private mesh: Mesh<InstancedBufferGeometry, ShaderMaterial> | null = null;
  private atlas: CanvasTexture | null = null;
  private names: Name[] = [];
  private spots: Spot[] = [];
  private seen = new Float32Array(0);
  private at: InstancedBufferAttribute | null = null;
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
    const box = new InstancedBufferAttribute(new Float32Array(n * 4), 4);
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
        c.font = `700 ${name.sign ? size * 1.12 : size}px ${FACE}`;
        const text = name.sign ? name.text.toLocaleUpperCase('en') : name.text;
        const long = c.measureText(text).width;
        const w = Math.ceil(name.sign ? plate + long + 34 : long + 16);
        const h = Math.ceil(name.sign ? plate : size + 16);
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
        } else {
          c.strokeStyle = 'rgba(16, 17, 18, 0.92)';
          c.lineWidth = 7;
          c.strokeText(text, x + 8, y + h / 2);
          c.fillStyle = '#f6ecd2';
          c.fillText(text, x + 8, y + h / 2);
        }
        piece.setXYZW(i, x / WIDE, y / TALL, w / WIDE, h / TALL);
        box.setXYZW(i, w / 2 / FINE, h / 2 / FINE, name.sign ? 16 : 4, name.sign ? 1 : 0);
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
    g.setAttribute('position', new BufferAttribute(new Float32Array([-1, 0, 1, 1, 0, 1, 1, 2, 1, -1, 2, 1, -1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
    g.setIndex([0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7]);
    g.setAttribute('iAt', this.at);
    g.setAttribute('iPiece', piece);
    g.setAttribute('iBox', box);
    g.instanceCount = n;
    names.forEach((name, i) => this.at?.setXYZW(i, name.at.x, name.y, name.at.z, 0));
    this.mesh = new Mesh(g, new ShaderMaterial({
      name: 'names', vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, depthTest: false, depthWrite: false,
      uniforms: { ...this.stage.light.uniforms, uAtlas: { value: this.atlas }, uWindow: { value: new Vector2(1, 1) } },
    }));
    this.mesh.name = 'names';
    this.mesh.layers.enable(1);
    this.mesh.renderOrder = 30;
    this.mesh.frustumCulled = false;
    this.stage.scene.add(this.mesh);
  }
  /** Call for each frame once the camera is set. `quiet` leaves out the names that the ui has taken over. */
  see(dt: number): void {
    const { mesh, at, stage, spots, names, p } = this;
    if (!mesh || !at) return;
    const d = stage.distance;
    // Before the whole Earth the signs are smaller.
    const size = 1 - 0.26 * Math.min(1, Math.max(0, (d - 110000) / 190000));
    const e = stage.camera.matrixWorldInverse.elements;
    const q = stage.camera.projectionMatrix.elements;
    for (let i = 0; i < names.length; i += 1) {
      const name = names[i] as Name;
      const spot = spots[i] as Spot;
      spot.wanted = d > name.from && d < name.to;
      if (!spot.wanted) continue;
      if (stage.fold) unfold(stage.fold, name.at.x, name.y, name.at.z, p); else { p.x = name.at.x; p.y = name.y; p.z = name.at.z; }
      const x = (e[0] as number) * p.x + (e[4] as number) * p.y + (e[8] as number) * p.z + (e[12] as number);
      const y = (e[1] as number) * p.x + (e[5] as number) * p.y + (e[9] as number) * p.z + (e[13] as number);
      const z = (e[2] as number) * p.x + (e[6] as number) * p.y + (e[10] as number) * p.z + (e[14] as number);
      if (z > -stage.camera.near) { spot.wanted = false; continue; }
      // Seen from low down, names far behind would lie in a heap on the horizon.
      if (!name.sign && -z > d * 2.6) { spot.wanted = false; continue; }
      spot.x = (((q[0] as number) * x) / -z - (q[8] as number)) * 0.5 * stage.width;
      spot.y = (((q[5] as number) * y) / -z - (q[9] as number)) * 0.5 * stage.height + (spot.h + (name.sign ? 16 : 4)) * size;
      if (Math.abs(spot.x) > stage.width * 0.5 + spot.w || Math.abs(spot.y) > stage.height * 0.5 + spot.h) spot.wanted = false;
    }
    thin(spots, size);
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
    (mesh.material.uniforms.uWindow as { value: Vector2 }).value.set(stage.width / size, stage.height / size);
  }
  private clear(): void { this.mesh?.removeFromParent(); this.mesh?.geometry.dispose(); this.mesh?.material.dispose(); this.atlas?.dispose(); this.mesh = null; this.atlas = null; }
  dispose(): void { this.clear(); }
}
