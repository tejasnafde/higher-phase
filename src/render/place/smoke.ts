// Smoke and steam over the works that run: round puffs, flat and with an edge, as on a poster. A works that stands idle has
// none, and that is seen from farther off than anything else about it. One draw for a place.
import { DynamicDrawUsage, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type IUniform, type Scene } from 'three';
import { COMMON, PLACE, vec } from './glsl';
import { LARGEST, MARK, type Item } from './stands';
import { shapeOf } from './stock';

const PUFFS = 7, ROOM = 2400;
const VERTEX = /* glsl */ `
${COMMON}
${PLACE}
uniform vec3 uShift;
attribute vec4 iFrom;   // x and z of the works, longer side, until how far it is drawn
attribute vec4 iPuff;   // from the middle of the works: x, height, z; and its turn in the row
attribute vec2 iInk;    // size, and how dark
varying vec2 vOn; varying float vInk; varying float vAway; varying float vAge;
void main() {
  float ground = highAt(iFrom.xy), away = length(vec3(iFrom.x, ground, iFrom.y) - uEye), grow = clamp(away * ${MARK} / iFrom.z, 1.0, ${LARGEST.toFixed(1)});
  float age = fract(uTime / 13.0 + iPuff.w), size = iInk.x * (0.35 + 1.0 * age) * (1.0 - smoothstep(0.62, 1.0, age));
  // The wind is the same everywhere, and it takes more of what has risen higher.
  vec3 at = iPuff.xyz + vec3(1.0, 0.0, 0.42) * 150.0 * age * age + vec3(0.0, 105.0 * (1.0 - (1.0 - age) * (1.0 - age)), 0.0);
  at.x += sin(iPuff.w * 40.0 + age * 3.0) * 6.0;
  vec2 c = vec2(float(gl_VertexID % 2), float(gl_VertexID / 2)) * 2.0 - 1.0;
  vec3 ahead = normalize(uEye - vec3(iFrom.x, ground, iFrom.y)), right = normalize(vec3(ahead.z, 0.0, -ahead.x)), up = cross(ahead, right);
  vec3 w = vec3(iFrom.x, ground, iFrom.y) + (at + (right * c.x + up * c.y) * size) * grow;
  vOn = c; vInk = iInk.y; vAway = away; vAge = age;
  float there = step(away, iFrom.w) * (1.0 - step(260000.0, away));
  gl_Position = there < 0.5 ? vec4(2.0, 2.0, 2.0, 1.0) : projectionMatrix * viewMatrix * vec4(w + uShift, 1.0);
}`;
const FRAGMENT = /* glsl */ `
${COMMON}
varying vec2 vOn; varying float vInk; varying float vAway; varying float vAge;
void main() {
  if (dot(vOn, vOn) > 1.0) discard;
  // Lit from the upper left, in two tones.
  float lit = step(0.12, dot(vOn, vec2(-0.55, 0.83)) + 0.55);
  vec3 c = mix(${vec('#f3ecdc')}, ${vec('#5d5652')}, vInk);
  gl_FragColor = inked(throughAir(mix(c * vec3(0.74, 0.73, 0.78), c, lit), vAway));
}`;

export class Smoke {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly from = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(DynamicDrawUsage);
  private readonly puff = new InstancedBufferAttribute(new Float32Array(ROOM * 4), 4).setUsage(DynamicDrawUsage);
  private readonly ink = new InstancedBufferAttribute(new Float32Array(ROOM * 2), 2).setUsage(DynamicDrawUsage);
  private count = 0;
  constructor(scene: Scene, uniforms: Record<string, IUniform>) {
    const g = new InstancedBufferGeometry();
    g.setIndex([0, 1, 2, 2, 1, 3]);
    g.setAttribute('iFrom', this.from); g.setAttribute('iPuff', this.puff); g.setAttribute('iInk', this.ink);
    g.instanceCount = 0;
    this.mesh = new Mesh(g, new ShaderMaterial({ name: 'smoke', vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, side: 2 }));
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.visible = false;
    scene.add(this.mesh);
  }
  show(items: readonly Item[]): void {
    let n = 0;
    for (const i of items) {
      if (i.stage < 1 || i.idle) continue;
      const a = (i.turn * Math.PI) / 180, c = Math.cos(a) * i.size, s = Math.sin(a) * i.size;
      shapeOf(i.kind).plumes.forEach((p, k) => {
        for (let m = 0; m < PUFFS && n < ROOM; m += 1, n += 1) {
          this.from.setXYZW(n, i.x, i.z, i.long, Math.min(i.until, 1e9));
          this.puff.setXYZW(n, p.x * c - p.z * s, p.y * i.size, p.x * s + p.z * c, (m / PUFFS + k * 0.37 + (i.x % 977) / 977) % 1);
          this.ink.setXY(n, p.size * i.size, 1 - p.ink[0]);
        }
      });
    }
    this.count = n;
    this.mesh.geometry.instanceCount = n;
    for (const x of [this.from, this.puff, this.ink]) { x.clearUpdateRanges(); x.addUpdateRange(0, n * x.itemSize); x.needsUpdate = true; }
  }
  set visible(on: boolean) { this.mesh.visible = on && this.count > 0; }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
