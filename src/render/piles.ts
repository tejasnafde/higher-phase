// The piles of an overlay as printed blocks standing on the land. They keep
// their size on the screen as the camera rises, and hand over from places to
// whole districts on the way. All of them are one mesh.
import { BoxGeometry, DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial } from 'three';
import { PATTERN } from './ink';
import { LIGHT_GLSL } from './light';
import { MOST, type Pile } from './overlays';
import type { Stage } from './stage';

const ROOM = 1400;
/** Pixels across a block, and where the piles of places give way to those of districts, in metres of distance. */
const WIDE = 30;
const HANDOVER = [5200, 8200] as const;

const VERTEX = /* glsl */ `
${LIGHT_GLSL}
uniform vec3 uRight; uniform float uWide; uniform vec2 uShow;
attribute vec4 iAt; attribute vec4 iInk; attribute vec4 iLook;
varying vec3 vAt; varying vec3 vN; varying vec3 vIn; flat varying vec3 vInk; flat varying vec2 vLook; flat varying float vFace; flat varying float vTall;
void main() {
  vTall = iInk.w;
  vFace = abs(normal.y) > 0.5 ? 0.0 : abs(normal.x) > 0.5 ? 1.0 : 2.0;
  // iAt: spot, place in the row, level. iInk: colour and how full. iLook: pattern, frame or full, near, far or both, how high the land is.
  float show = iLook.z < 0.5 ? uShow.x : iLook.z < 1.5 ? uShow.y : 1.0;
  float w = uWide * show;
  vec3 p = position + vec3(0.0, 0.5, 0.0);
  vIn = p; vIn.y *= iInk.w;
  vec3 at = unfold(vec3(iAt.x, 0.6 + iLook.w, iAt.y)) + uRight * iAt.z * w;
  vec3 fore = vec3(-uRight.z, 0.0, uRight.x);
  at += (uRight * p.x + fore * p.z) * w * 0.86;
  at.y += (iAt.w * 0.46 + p.y * 0.4 * iInk.w) * w;
  vAt = at; vN = uRight * normal.x + fore * normal.z + vec3(0.0, normal.y, 0.0);
  vInk = iInk.rgb; vLook = iLook.xy;
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;
const FRAGMENT = /* glsl */ `
${LIGHT_GLSL}
varying vec3 vAt; varying vec3 vN; varying vec3 vIn; flat varying vec3 vInk; flat varying vec2 vLook; flat varying float vFace; flat varying float vTall;
float line(float x, float share) { float f = abs(fract(x) - 0.5) * 2.0; float w = fwidth(x) * 2.0 + 0.001; return 1.0 - smoothstep(share - w, share + w, f); }
void main() {
  bool top = vFace < 0.5;
  vec2 q = top ? vIn.xz : vec2(vFace < 1.5 ? vIn.z : vIn.x, vIn.y * 0.46);
  vec2 side = top ? 0.5 - abs(q) : vec2(0.5 - abs(q.x), min(q.y, vTall * 0.46 - q.y));
  float rim = min(side.x, side.y);
  float edge = 1.0 - smoothstep(0.035, 0.035 + fwidth(rim), rim);
  vec3 paper = vec3(0.78, 0.7, 0.52);
  int p = int(vLook.x + 0.5);
  if (vLook.y > 0.5) {
    // An empty place: only its frame.
    if (edge < 0.5) discard;
    gl_FragColor = vec4(throughAir(paper * 0.95, vAt), 0.9);
    return;
  }
  float on = 1.0;
  if (p == ${PATTERN.hatch}) on = line((q.x + q.y) * 5.0, 0.52);
  else if (p == ${PATTERN.crossHatch}) on = max(line((q.x + q.y) * 5.0, 0.4), line((q.x - q.y) * 5.0, 0.4));
  else if (p == ${PATTERN.dots}) { vec2 f = fract(q * 6.0) - 0.5; float r = length(f); on = 1.0 - smoothstep(0.3, 0.3 + fwidth(r) + 0.01, r); }
  else if (p == ${PATTERN.crosses}) { vec2 f = abs(fract(q * vec2(3.0, 4.35) + vec2(0.5, 0.0)) - 0.5); float x = abs(f.x - f.y); on = 1.0 - (1.0 - smoothstep(0.08, 0.08 + fwidth(x) + 0.01, x)) * step(max(f.x, f.y), 0.36); }
  else if (p == ${PATTERN.waves}) on = line(q.y * 7.0 + sin(q.x * 14.0) * 0.22, 0.55);
  vec3 c = mix(paper, vInk * vInk, on);
  c = mix(c, vec3(0.02, 0.02, 0.024), edge * 0.85);
  float sun = 0.5 + 0.75 * max(dot(vN, uSun), 0.0) + 0.3 * max(vN.y, 0.0);
  c *= sun * 1.25;
  gl_FragColor = vec4(mix(c, throughAir(c, vAt), 0.4), 1.0);
}`;

export class Piles {
  private readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly at: InstancedBufferAttribute;
  private readonly ink: InstancedBufferAttribute;
  private readonly look: InstancedBufferAttribute;
  constructor(private readonly stage: Stage) {
    const box = new BoxGeometry(1, 1, 1);
    const g = new InstancedBufferGeometry();
    g.setIndex(box.index);
    for (const k of ['position', 'normal']) g.setAttribute(k, box.attributes[k] as never);
    const attribute = (name: string, size: number): InstancedBufferAttribute => { const a = new InstancedBufferAttribute(new Float32Array(ROOM * size), size).setUsage(DynamicDrawUsage) as InstancedBufferAttribute; g.setAttribute(name, a); return a; };
    this.at = attribute('iAt', 4);
    this.ink = attribute('iInk', 4);
    this.look = attribute('iLook', 4);
    g.instanceCount = 0;
    const material = new ShaderMaterial({ name: 'piles', vertexShader: VERTEX, fragmentShader: FRAGMENT, transparent: true, uniforms: { ...stage.light.uniforms, uRight: { value: [1, 0, 0] }, uWide: { value: 20 }, uShow: { value: [1, 0] } } });
    this.mesh = new Mesh(g, material);
    this.mesh.name = 'piles';
    this.mesh.layers.enable(1);
    this.mesh.frustumCulled = false;
    this.mesh.visible = false;
    this.mesh.renderOrder = 26;
    stage.scene.add(this.mesh);
  }
  /** Sets the blocks of these piles. */
  lay(piles: readonly Pile[]): void {
    let n = 0;
    const block = (p: Pile, level: number, full: number, empty: boolean): void => {
      if (n >= ROOM) return;
      this.at.setXYZW(n, p.x, p.z, p.shift, level);
      this.ink.setXYZW(n, Math.sqrt(p.colour[0]), Math.sqrt(p.colour[1]), Math.sqrt(p.colour[2]), full);
      this.look.setXYZW(n, PATTERN[p.pattern], empty ? 1 : 0, p.at === 'near' ? 0 : p.at === 'far' ? 1 : 2, this.stage.heights.at(p.x, p.z));
      n += 1;
    };
    for (const p of piles) {
      const count = Math.min(MOST, Math.max(0, p.count));
      const whole = Math.floor(count + 0.02);
      for (let i = 0; i < whole; i += 1) block(p, i, 1, false);
      const rest = count - whole;
      if (rest > 0.02) block(p, whole, Math.max(0.12, rest), false);
      for (let i = whole + (rest > 0.02 ? 1 : 0); i < Math.min(MOST, Math.ceil(p.of - 0.001)); i += 1) block(p, i, 1, true);
    }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    for (const a of [this.at, this.ink, this.look]) a.needsUpdate = true;
  }
  /** Call for each frame. */
  see(heading: number): void {
    if (!this.mesh.visible) return;
    const u = this.mesh.material.uniforms as { uRight: { value: number[] }; uWide: { value: number }; uShow: { value: number[] } };
    const a = (heading * Math.PI) / 180;
    u.uRight.value[0] = Math.cos(a);
    u.uRight.value[2] = Math.sin(a);
    const d = this.stage.distance;
    u.uWide.value = d * this.stage.pixel.value * WIDE;
    const t = Math.min(1, Math.max(0, (d - HANDOVER[0]) / (HANDOVER[1] - HANDOVER[0])));
    u.uShow.value[0] = 1 - Math.min(1, t * 2);
    u.uShow.value[1] = Math.max(0, t * 2 - 1);
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
