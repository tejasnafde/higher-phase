// Everything that was put up on purpose: works, services, homes and sites. All of them are one mesh, and a small table says
// of each where it stands, how far it has come and whether it runs. So two hundred works are one draw, and a change is
// a few numbers.
import { BufferAttribute, BufferGeometry, DataTexture, FloatType, Mesh, NearestFilter, RGBAFormat, ShaderMaterial, type IUniform, type Scene } from 'three';
import { COMMON, PLACE, vec } from './glsl';
import { LARGEST, MARK, type Item } from './stands';
import { shapeOf } from './stock';
import { SHADOWS } from './town';

/** Works of a place at most, and the corners it has room for at the start. */
export const ROOM = 420;

const VERTEX = /* glsl */ `
${COMMON}
${PLACE}
uniform vec3 uShift;
uniform sampler2D uItems;
attribute vec4 tone;
attribute float aItem;
varying vec3 vPaint; varying vec3 vNormal; varying vec3 vState; varying vec3 vOwn; varying float vAway; varying float vMade;
void main() {
  int i = int(aItem) * 3;
  vec4 a = texelFetch(uItems, ivec2(i, 0), 0), b = texelFetch(uItems, ivec2(i + 1, 0), 0), d = texelFetch(uItems, ivec2(i + 2, 0), 0);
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
  vState = vec3(b.y, b.z, d.y); vOwn = vec3(position.xz, position.y - cut); vAway = away;
  gl_Position = there <= 0.0 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w + uShift, 1.0);
}`;
const FRAGMENT = /* glsl */ `
${COMMON}
varying vec3 vPaint; varying vec3 vNormal; varying vec3 vState; varying vec3 vOwn; varying float vAway; varying float vMade;
void main() {
#ifdef SHADOW
  gl_FragColor = vec4(${vec('#3a3140')}, 0.55);
#else
  vec3 N = normalize(vNormal), c = vPaint;
  float wall = 1.0 - smoothstep(0.3, 0.6, abs(N.y));
  // Rows of windows on what is made of windows; panes stay as they are.
  if (vMade > 25.5 && vMade < 26.5 && wall > 0.5) { vec2 g = vec2(vOwn.x + vOwn.y, vOwn.z) / vec2(4.0, 4.2), k = fract(g), w = fwidth(g); float seen = clamp(1.5 - max(w.x, w.y) * 2.5, 0.0, 1.0); c = mix(c, ${vec('#39464a')}, mix(0.35, step(0.24, k.x) * step(0.3, k.y) * 0.85, seen)); }
  if (vState.x < 1.0) {
    // A site: bare concrete, and red poles round it.
    c = mix(c, ${vec('#b9aa92')}, 0.8);
    vec2 g = vec2(vOwn.x + vOwn.y, vOwn.z) / 9.0, w = fwidth(g);
    float pole = max(1.0 - smoothstep(0.0, w.x * 1.2 + 0.06, abs(fract(g.x) - 0.5)), 1.0 - smoothstep(0.0, w.y * 1.2 + 0.06, abs(fract(g.y) - 0.5)));
    c = mix(c, vState.z > 0.5 ? ${vec('#a3121a')} : ${vec('#8a5a30')}, pole * wall * 0.75);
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

export class Works {
  /** By number in the table. */
  items: readonly Item[] = [];
  private readonly table = new Float32Array(ROOM * 3 * 4);
  private readonly texture: DataTexture;
  private readonly slots = new Map<string, number>();
  private geometry = new BufferGeometry();
  private room = 0;
  private corners = 0;
  private faces = 0;
  private readonly meshes: Mesh[];
  constructor(scene: Scene, uniforms: Record<string, IUniform>) {
    const t = this.texture = new DataTexture(this.table, ROOM * 3, 1, RGBAFormat, FloatType);
    t.minFilter = NearestFilter; t.magFilter = NearestFilter; t.needsUpdate = true;
    const all = { ...uniforms, uItems: { value: t } };
    this.meshes = [false, true].map((shadow) => {
      const mesh = new Mesh(this.geometry, new ShaderMaterial({ name: `works${shadow ? ' shadow' : ''}`, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: all, side: shadow ? 2 : 0, defines: shadow ? { SHADOW: '' } : {}, ...(shadow ? SHADOWS : {}) }));
      mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = shadow ? 11 : 0;
      scene.add(mesh);
      return mesh;
    });
  }
  /** Shows these and no others. What is known already costs a few numbers; what is new is laid behind the rest. */
  show(items: readonly Item[]): void {
    const now = new Set(items.map((i) => i.key));
    for (const [key, slot] of this.slots) if (!now.has(key)) this.table.fill(0, slot * 12, slot * 12 + 12);
    const fresh = items.filter((i) => !this.slots.has(i.key)), corners = fresh.reduce((n, i) => n + shapeOf(i.kind).geometry.getAttribute('position').count, 0);
    if (this.corners + corners > this.room || this.slots.size + fresh.length > ROOM) { this.renew(items); } else for (const i of fresh) this.append(i);
    for (const i of items) this.write(i);
    this.items = items;
    this.texture.needsUpdate = true;
  }
  private write(i: Item): void {
    const slot = this.slots.get(i.key)!, a = (i.turn * Math.PI) / 180;
    this.table.set([i.x, i.z, Math.cos(a) * i.size, Math.sin(a) * i.size, i.long, i.stage, i.idle ? 1 : 0, Math.min(i.until, 1e9), shapeOf(i.kind).high, i.held ? 1 : 0, 0, 0], slot * 12);
  }
  private renew(items: readonly Item[]): void {
    const n = items.reduce((s, i) => s + shapeOf(i.kind).geometry.getAttribute('position').count, 0), f = items.reduce((s, i) => s + shapeOf(i.kind).geometry.index!.count, 0);
    this.room = Math.ceil(n * 1.25) + 150_000;
    this.slots.clear(); this.table.fill(0); this.corners = 0; this.faces = 0;
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.room * 3), 3));
    g.setAttribute('normal', new BufferAttribute(new Int8Array(this.room * 4), 4, true));
    g.setAttribute('tone', new BufferAttribute(new Uint8Array(this.room * 4), 4, true));
    g.setAttribute('aItem', new BufferAttribute(new Uint16Array(this.room), 1));
    g.setIndex(new BufferAttribute(new Uint32Array(Math.ceil(f * 1.25) + 260_000), 1));
    this.geometry.dispose();
    this.geometry = g;
    for (const m of this.meshes) m.geometry = g;
    for (const i of items) this.append(i, false);
  }
  private append(i: Item, later = true): void {
    const from = shapeOf(i.kind).geometry, g = this.geometry, n = from.getAttribute('position').count, slot = this.slots.size, start = this.corners;
    this.slots.set(i.key, slot);
    for (const [name, size] of [['position', 3], ['normal', 4], ['tone', 4]] as const) {
      const to = g.getAttribute(name) as BufferAttribute;
      (to.array as Float32Array).set((from.getAttribute(name) as BufferAttribute).array as Float32Array, start * size);
      if (later) { to.addUpdateRange(start * size, n * size); to.needsUpdate = true; }
    }
    const own = g.getAttribute('aItem') as BufferAttribute, index = g.index!, source = from.index!.array as Uint32Array;
    (own.array as Uint16Array).fill(slot, start, start + n);
    for (let k = 0; k < source.length; k += 1) (index.array as Uint32Array)[this.faces + k] = source[k]! + start;
    if (later) { own.addUpdateRange(start, n); own.needsUpdate = true; index.addUpdateRange(this.faces, source.length); index.needsUpdate = true; }
    this.corners += n; this.faces += source.length;
    g.setDrawRange(0, this.faces);
  }
  set visible(on: boolean) { for (const m of this.meshes) m.visible = on && this.items.length > 0; }
  dispose(): void { this.geometry.dispose(); this.texture.dispose(); for (const m of this.meshes) { (m.material as ShaderMaterial).dispose(); m.removeFromParent(); } }
}
