// Everything that was put up on purpose: works, services, homes and sites. Each kind is kept once, in full and as it looks
// from far off, and a small table says of each building where it stands, how far it has come and whether it runs. So a
// thousand of them are one draw, and a change is a few numbers.
import { BatchedMesh, DataTexture, FloatType, type Matrix4, NearestFilter, RGBAFormat, ShaderMaterial, type IUniform, type Scene } from 'three';
import type { Flat } from './frame';
import { COMMON, PLACE, vec } from './glsl';
import { LARGEST, MARK, type Item } from './stands';
import { shapeOf } from './stock';
import { SHADOWS } from './town';

const VERTEX = /* glsl */ `
${COMMON}
${PLACE}
uniform vec3 uShift;
uniform sampler2D uItems;
attribute vec4 tone;
#include <batching_pars_vertex>
varying vec3 vPaint; varying vec3 vNormal; varying vec3 vState; varying vec3 vOwn; varying float vAway; varying float vMade; varying vec3 vYard;
void main() {
  int which = int(getIndirectIndex(gl_DrawID)), row = which / 256, i = (which % 256) * 3;
  vec4 a = texelFetch(uItems, ivec2(i, row), 0), b = texelFetch(uItems, ivec2(i + 1, row), 0), d = texelFetch(uItems, ivec2(i + 2, row), 0);
  // a: x, z, cosine and sine of its turn times its size. b: longer side, how far it has come, idle, until. d: height, held, chosen.
  float ground = highAt(a.xy);
  float away = length(vec3(a.x, ground, a.y) - uEye);
  float size = length(a.zw), grow = clamp(away * ${MARK} / b.x, 1.0, ${LARGEST.toFixed(1)});
  float there = (1.0 - smoothstep(b.w * 0.9, b.w * 1.04, away)) * (1.0 - smoothstep(420000.0, 620000.0, away)) * step(0.001, b.x);
  float cut = b.y >= 1.0 ? 1e5 : 2.2 + d.x * b.y;
  vec3 at = position;
  at.y = min(at.y, cut);
  // Marks far off stand taller than they are wide, so that their shape tells against the land.
  at *= grow * there;
  vec2 xz = vec2(at.x * a.z - at.z * a.w, at.x * a.w + at.z * a.z);
  vec3 w = vec3(a.x + xz.x, ground + at.y * size, a.y + xz.y);
#ifdef SHADOW
  // The ground of a yard throws no shadow on itself.
  if (normal.y > 0.7 && position.y < 1.6) there = 0.0;
  w.xz += LEAN * at.y * size;
  w.y = highAt(w.xz) + 0.5 + away * 0.0005;
#endif
  vec2 n = vec2(normal.x * a.z - normal.z * a.w, normal.x * a.w + normal.z * a.z) / max(size, 0.001);
  vNormal = vec3(n.x, normal.y, n.y);
  vPaint = tone.rgb * tone.rgb; vMade = tone.a * 255.0;
  vState = vec3(b.y, b.z, d.y); vOwn = vec3(position.xz, position.y - cut); vAway = away; vYard = vec3(d.zw * 0.5, position.y);
  gl_Position = there <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w + uShift, 1.0);
}`;
const FRAGMENT = /* glsl */ `
${COMMON}
varying vec3 vPaint; varying vec3 vNormal; varying vec3 vState; varying vec3 vOwn; varying float vAway; varying float vMade; varying vec3 vYard;
void main() {
#ifdef SHADOW
  gl_FragColor = vec4(${vec('#3a3140')}, 0.55);
#else
  vec3 N = normalize(vNormal), c = vPaint;
  float wall = 1.0 - smoothstep(0.3, 0.6, abs(N.y));
  // Rows of windows on what is made of windows; panes stay as they are.
  if (vMade > 25.5 && vMade < 26.5 && wall > 0.5) { vec2 g = vec2(vOwn.x + vOwn.y, vOwn.z) / vec2(4.0, 4.2), k = fract(g), w = fwidth(g); float seen = clamp(1.5 - max(w.x, w.y) * 2.5, 0.0, 1.0); c = mix(c, ${vec('#39464a')}, mix(0.35, step(0.24, k.x) * step(0.3, k.y) * 0.85, seen)); }
  float floor_ = step(vYard.z, 0.6) * step(0.9, N.y);
  if (floor_ > 0.5 && vState.x >= 1.0) {
    // A yard is a piece of the town: trees along its wall, a road inside them, lanes across it, and ground that is used.
    float rim = min(vYard.x - abs(vOwn.x), vYard.y - abs(vOwn.y)), w = max(fwidth(rim), 0.01), green = smoothstep(0.0, 0.04, c.g - c.r);
    vec4 e = texture(uNoise, vOwn.xy / 170.0), f = texture(uNoise, vOwn.xy / 47.0);
    c *= 0.86 + 0.2 * e.g + 0.12 * f.a;
    // Small yards have trees of their own, and come without a width.
    if (vYard.x > 0.0) {
    vec2 g = abs(fract(vOwn.xy / vec2(125.0, 104.0)) - 0.5) * vec2(125.0, 104.0);
    float lane = 1.0 - smoothstep(4.5 - w * 0.5, 4.5 + w, min(g.x, g.y)), road = smoothstep(21.0 - w, 21.0 + w, rim) * (1.0 - smoothstep(31.0 - w, 31.0 + w, rim));
    c = mix(c, ${vec('#b3a58c')}, max(road * 0.9, lane * (1.0 - green) * step(31.0, rim) * 0.7));
    float crowns = smoothstep(0.36, 0.5, texture(uNoise, vOwn.xy / 96.0).b) * step(rim, 20.0);
    c = mix(c, mix(${vec('#8b9460')}, ${vec('#4f6a39')}, crowns), (1.0 - smoothstep(20.0 - w, 20.0 + w, rim)) * 0.92);
    }
  }
  if (vState.x < 1.0) {
    // A site: bare concrete, and red poles round it.
    c = mix(c, ${vec('#b9aa92')}, 0.8);
    vec2 g = vec2(vOwn.x + vOwn.y, vOwn.z) / 9.0, w = fwidth(g);
    float pole = max(1.0 - smoothstep(0.0, w.x * 1.2 + 0.06, abs(fract(g.x) - 0.5)), 1.0 - smoothstep(0.0, w.y * 1.2 + 0.06, abs(fract(g.y) - 0.5)));
    c = mix(c, vState.z > 0.5 ? ${vec('#a3121a')} : ${vec('#8a5a30')}, pole * wall * 0.75);
    if (floor_ > 0.5) {
      // Its yard: dug earth in strips, pale where it is dry, and the pegged lines the foundations will follow.
      vec4 e = texture(uNoise, vOwn.xy / 310.0), f = texture(uNoise, vec2(vOwn.x / 900.0, vOwn.y / 60.0));
      c = mix(${vec('#a38f70')}, ${vec('#b3a082')}, smoothstep(0.25, 0.75, e.g * 0.6 + f.g * 0.4));
      vec2 h = vOwn.xy / 125.0, wh = fwidth(h), peg = abs(fract(h) - 0.5);
      float thread = max(1.0 - smoothstep(0.012, 0.012 + wh.x, peg.x), 1.0 - smoothstep(0.012, 0.012 + wh.y, peg.y));
      c = mix(c, ${vec('#f0e6cc')}, thread * 0.3 * (1.0 - smoothstep(0.03, 0.1, max(wh.x, wh.y))));
    }
  }
  float lit = smoothstep(0.02, 0.66, dot(N, SUN));
  if (vState.y > 0.5) {
    // Nothing runs here: no colour, no light in it, and ruled through as a clerk rules out a line.
    c = vec3(dot(c, vec3(0.3, 0.6, 0.1))) * vec3(0.62, 0.62, 0.66);
    float u = (vOwn.x - vOwn.y) / max(vAway * 0.0075, 14.0), w = fwidth(u);
    c = mix(c, ${vec('#1b1a1c')}, (1.0 - smoothstep(0.16, 0.16 + w, abs(fract(u) - 0.5))) * 0.6);
  }
  c *= mix(SHADE * 0.96, vec3(1.16, 1.1, 1.0), lit);
  gl_FragColor = inked(throughAir(c, vAway));
#endif
}`;

/** How large a thing looks, its longer side by its distance, from which it is drawn in full; and from which it throws a shadow. */
const FULL = 0.11, SHADE = 0.02;
/** Buildings to a row of the table. */
const ROW = 256;

interface Stood { item: Item; slot: number; fine: boolean; seen: boolean; shaded: boolean; high: number }

export class Works {
  /** By number in the table. */
  items: readonly Item[] = [];
  private room = ROW;
  private table = new Float32Array(ROW * 3 * 4);
  private readonly uItems: { value: DataTexture };
  private readonly stood = new Map<string, Stood>();
  /** Where each kind lies in the meshes, in full and as it looks from far off. */
  private readonly forms = new Map<number, readonly [full: number, far: number]>();
  private readonly meshes: readonly [BatchedMesh, BatchedMesh];
  private corners = 0;
  private faces = 0;
  private space: [corners: number, faces: number] = [1, 3];
  private on = true;
  constructor(scene: Scene, uniforms: Record<string, IUniform>, private readonly high: (x: number, z: number) => number) {
    this.uItems = { value: this.sheet() };
    const all = { ...uniforms, uItems: this.uItems }, made = [false, true].map((shadow) => {
      const mesh = new BatchedMesh(ROW, ...this.space, new ShaderMaterial({ name: `works${shadow ? ' shadow' : ''}`, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: all, side: shadow ? 2 : 0, defines: shadow ? { SHADOW: '' } : {}, extensions: { multiDraw: true, clipCullDistance: false }, ...(shadow ? SHADOWS : {}) }));
      // What is in sight is found here, by the eye of the map and not by a camera that stands still.
      mesh.frustumCulled = false; mesh.perObjectFrustumCulled = false; mesh.sortObjects = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = shadow ? 11 : 0;
      scene.add(mesh);
      return mesh;
    });
    this.meshes = [made[0]!, made[1]!];
  }
  private sheet(): DataTexture {
    const t = new DataTexture(this.table, ROW * 3, this.room / ROW, RGBAFormat, FloatType);
    t.minFilter = NearestFilter; t.magFilter = NearestFilter; t.needsUpdate = true;
    return t;
  }
  /** Shows these and no others. A kind is laid down once; every building of it is a few numbers. */
  show(items: readonly Item[]): void {
    const now = new Set(items.map((i) => i.key));
    for (const [key, s] of this.stood) if (!now.has(key)) { for (const m of this.meshes) m.deleteInstance(s.slot); this.stood.delete(key); }
    this.learn(new Set(items.map((i) => i.kind)));
    if (items.length > this.room) {
      while (this.room < items.length) this.room *= 2;
      const old = this.table;
      this.table = new Float32Array(this.room * 3 * 4); this.table.set(old);
      this.uItems.value.dispose(); this.uItems.value = this.sheet();
      for (const m of this.meshes) m.setInstanceCount(this.room);
    }
    for (const i of items) {
      let s = this.stood.get(i.key);
      if (!s) {
        const far = this.forms.get(i.kind)![1], [slot] = this.meshes.map((m) => { const n = m.addInstance(far); m.setVisibleAt(n, false); return n; });
        s = { item: i, slot: slot!, fine: false, seen: false, shaded: false, high: 0 };
        this.stood.set(i.key, s);
      }
      s.item = i; s.high = this.high(i.x, i.z);
      const a = (i.turn * Math.PI) / 180, form = shapeOf(i.kind);
      this.table.set([i.x, i.z, Math.cos(a) * i.size, Math.sin(a) * i.size, i.long, i.stage, i.idle ? 1 : 0, Math.min(i.until, 1e9), form.high, i.held ? 1 : 0, form.yards.length > 1 ? 0 : form.wide, form.deep], s.slot * 12);
    }
    this.items = items;
    this.uItems.value.needsUpdate = true;
  }
  /** Lays down the shapes of kinds that were not here before. */
  private learn(kinds: ReadonlySet<number>): void {
    const fresh = [...kinds].filter((k) => !this.forms.has(k)).sort((a, b) => a - b).map((k) => ({ k, both: [shapeOf(k).geometry, shapeOf(k).far] as const }));
    if (fresh.length === 0) return;
    for (const { both } of fresh) for (const g of both) { this.corners += g.getAttribute('position').count; this.faces += g.index!.count; }
    if (this.corners > this.space[0] || this.faces > this.space[1]) {
      this.space = [Math.ceil(this.corners * 1.2), Math.ceil(this.faces * 1.2)];
      // Before the first shape a mesh has no corners to keep, and is given its room as it takes that shape.
      for (const m of this.meshes) m.setGeometrySize(...this.space);
    }
    for (const { k, both } of fresh) { const [full, far] = both.map((g) => this.meshes.map((m) => m.addGeometry(g))[0]!); this.forms.set(k, [full!, far!]); }
  }
  /** Picks what is in sight, and how finely. `all` takes map metres round what the eye looks at to the picture. */
  turn(eye: { x: number; y: number; z: number }, shift: Flat, all: Matrix4): void {
    if (!this.on) return;
    const e = all.elements, [works, shade] = this.meshes;
    for (const s of this.stood.values()) {
      const { item: i, slot, high } = s, away = Math.hypot(i.x - eye.x, high - eye.y, i.z - eye.z), big = i.long * Math.min(Math.max((away * MARK) / i.long, 1), LARGEST);
      let seen = away < i.until * 1.05;
      if (seen) {
        // A ball round it against the four sides of the picture, with room for its shadow.
        const X = i.x + shift.x, Z = i.z + shift.z, r = big * 1.1 + 300, w = e[3]! * X + e[7]! * high + e[11]! * Z + e[15]!, x = e[0]! * X + e[4]! * high + e[8]! * Z + e[12]!, y = e[1]! * X + e[5]! * high + e[9]! * Z + e[13]!;
        seen = w > -r && Math.abs(x) < w + r * 3 && Math.abs(y) < w + r * 3;
      }
      const look = big / Math.max(away, 1), fine = look > (s.fine ? FULL * 0.92 : FULL), shaded = seen && look > SHADE;
      if (seen !== s.seen) { works.setVisibleAt(slot, seen); s.seen = seen; }
      if (shaded !== s.shaded) { shade.setVisibleAt(slot, shaded); s.shaded = shaded; }
      if (fine !== s.fine) { const form = this.forms.get(i.kind)![fine ? 0 : 1]; works.setGeometryIdAt(slot, form); shade.setGeometryIdAt(slot, form); s.fine = fine; }
    }
  }
  set visible(on: boolean) { this.on = on; for (const m of this.meshes) m.visible = on && this.items.length > 0; }
  dispose(): void { this.uItems.value.dispose(); for (const m of this.meshes) { m.dispose(); (m.material as ShaderMaterial).dispose(); m.removeFromParent(); } }
}
