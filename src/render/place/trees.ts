// Woods, mangrove, and the trees between houses and on the edge of fields. Each cell in sight holds so many trees at spots
// that chance gives; a tree that stands where no tree belongs folds up to nothing. One draw, and one for the shadows.
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type IUniform, type Matrix4, type Scene } from 'three';
import { COMMON, PLACE, vec } from './glsl';
import { SHADOWS } from './town';

/** Metres of a patch, trees in it, and metres from the eye at which they are gone and whole. */
const PATCH = 200, EACH = 64, GONE = 5200, WHOLE = 3400, ROOM = 1500;
const VERTEX = /* glsl */ `
${COMMON}
${PLACE}
uniform vec3 uShift;
attribute vec2 iPatch;
varying vec3 vPaint; varying float vLit; varying float vAway;
void main() {
  ivec2 c = ivec2(iPatch);
  int k = gl_InstanceID % ${EACH};
  vec4 r = texelFetch(uNoise, ivec2((c.x * 13 + k * 7) & 255, (c.y * 17 + k * 31) & 255), 0), s = texelFetch(uNoise, ivec2((c.x * 5 + k * 43 + 91) & 255, (c.y * 23 + k * 3 + 17) & 255), 0), t = texelFetch(uNoise, ivec2((c.x * 29 + k * 11 + 7) & 255, (c.y * 3 + k * 19 + 133) & 255), 0);
  vec2 p = (vec2(c) + vec2(r.a, s.a)) * ${PATCH}.0, uv = onSheet(p);
  vec4 kind = textureLod(uKinds, uv, 0.0);
  float shore = textureLod(uFacts, uv, 0.0).r, rag = ragged(p), high = highAt(p), away = length(vec3(p.x, high, p.y) - uEye);
  float wood = step(0.47, kind.g + rag), swamp = step(0.47, kind.a + rag * 0.7), town = step(0.5, max(kind.r, grownAt(p)) + rag * 0.8);
  float chance_ = max(max(wood, swamp * 0.9), mix(0.05, 0.16, town)) + kind.b * 0.05;
  float stands = step(t.a, chance_) * step(shore, -9.0) * step(textureLod(uClear, p / uGrid.xy, 0.0).r, 0.4) * (1.0 - smoothstep(${WHOLE}.0, ${GONE}.0, away));
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vPaint = vec3(0.0); vLit = 0.0; vAway = away;
  if (stands > 0.01) {
    float wide = mix(8.0, 15.0, s.a * t.a + 0.3 * r.a) * mix(0.62, 1.0, max(wood, swamp)) * mix(1.0, 0.72, swamp), tall = wide * mix(1.25, 0.8, swamp) * (0.8 + 0.5 * r.a);
    float a = r.a * 6.28;
    vec3 at = vec3(position.x * cos(a) - position.z * sin(a), position.y, position.x * sin(a) + position.z * cos(a)) * vec3(wide, tall * stands, wide) * 0.62 * (0.4 + 0.6 * stands);
    vec3 w = vec3(p.x + at.x, high + at.y, p.y + at.z);
#ifdef SHADOW
    w.xz += LEAN * at.y; w.y = highAt(w.xz) + 0.3 + away * 0.0004;
#endif
    vec3 n = normalize(vec3(at.x / wide, (at.y / tall - 0.55) * 1.1 + 0.25, at.z / wide));
    vLit = dot(n, SUN);
    vPaint = mix(mix(${vec('#566c38')}, ${vec('#8a9650')}, s.a), ${vec('#48664c')}, swamp) * (0.82 + 0.34 * t.a);
    vPaint = mix(vPaint, ${vec('#7a7d3e')}, step(0.9, t.a) * (1.0 - swamp) * 0.6);
    gl_Position = projectionMatrix * viewMatrix * vec4(w + uShift, 1.0);
  }
}`;
const FRAGMENT = /* glsl */ `
${COMMON}
varying vec3 vPaint; varying float vLit; varying float vAway;
void main() {
#ifdef SHADOW
  gl_FragColor = vec4(${vec('#332f35')}, 0.5);
#else
  gl_FragColor = inked(throughAir(vPaint * mix(SHADE * 0.9, vec3(1.16, 1.12, 0.94), smoothstep(-0.05, 0.75, vLit)), vAway));
#endif
}`;

/** A crown cut with a few strokes: a top, two rings and a foot. */
function crown(): BufferGeometry {
  const at: number[] = [0, 1.66, 0], index: number[] = [], N = 6;
  for (const [y, r, turn] of [[1.2, 0.72, 0], [0.5, 1, 0.5]] as const) for (let i = 0; i < N; i += 1) { const a = ((i + turn) / N) * Math.PI * 2, k = 1 + 0.16 * Math.sin(i * 2.4 + y); at.push(Math.cos(a) * r * k, y * (1 + 0.1 * Math.cos(i * 1.7)), Math.sin(a) * r * k); }
  at.push(0, 0.04, 0);
  for (let i = 0; i < N; i += 1) { const j = (i + 1) % N; index.push(0, 1 + j, 1 + i, 1 + i, 1 + j, 1 + N + i, 1 + j, 1 + N + j, 1 + N + i, 1 + N + i, 1 + N + j, 1 + 2 * N); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
  g.setIndex(index);
  return g;
}

export class Trees {
  private readonly meshes: Mesh[];
  private readonly patches = new InstancedBufferAttribute(new Float32Array(ROOM * 2), 2, false, EACH).setUsage(35048);
  private readonly geometry = new InstancedBufferGeometry();
  constructor(scene: Scene, uniforms: Record<string, IUniform>, private readonly wide: number, private readonly deep: number) {
    const from = crown();
    this.geometry.setAttribute('position', from.getAttribute('position')); this.geometry.setIndex(from.index); this.geometry.setAttribute('iPatch', this.patches); this.geometry.instanceCount = 0;
    this.meshes = [false, true].map((shadow) => {
      const m = new Mesh(this.geometry, new ShaderMaterial({ name: `trees${shadow ? ' shadow' : ''}`, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, side: shadow ? 2 : 0, defines: shadow ? { SHADOW: '' } : {}, ...(shadow ? SHADOWS : {}) }));
      m.frustumCulled = false; m.matrixAutoUpdate = false; m.renderOrder = shadow ? 12 : 0;
      scene.add(m);
      return m;
    });
  }
  turn(eye: { x: number; y: number; z: number }, shift: { x: number; z: number }, all: Matrix4): void {
    let n = 0;
    const e = all.elements, a = this.patches.array as Float32Array, flat = Math.sqrt(Math.max(0, GONE * GONE - eye.y * eye.y));
    if (eye.y < GONE) for (let j = Math.max(0, Math.floor((eye.z - flat) / PATCH)); j <= Math.min(Math.floor(this.deep / PATCH), (eye.z + flat) / PATCH); j += 1) for (let i = Math.max(0, Math.floor((eye.x - flat) / PATCH)); i <= Math.min(Math.floor(this.wide / PATCH), (eye.x + flat) / PATCH) && n < ROOM; i += 1) {
      const X = (i + 0.5) * PATCH + shift.x, Z = (j + 0.5) * PATCH + shift.z, w = e[3]! * X + e[11]! * Z + e[15]!;
      if (w < -PATCH) continue;
      const x = e[0]! * X + e[8]! * Z + e[12]!, y = e[1]! * X + e[9]! * Z + e[13]!, r = PATCH * 3.4;
      // Hills stand over the flat land that is asked here, so the lower edge is given more room.
      if (Math.abs(x) > w + r || y > w + r || y < -w - r * 3) continue;
      a[n * 2] = i; a[n * 2 + 1] = j; n += 1;
    }
    this.geometry.instanceCount = n * EACH;
    this.patches.clearUpdateRanges(); this.patches.addUpdateRange(0, n * 2); this.patches.needsUpdate = true;
    for (const m of this.meshes) m.visible = n > 0;
  }
  dispose(): void { this.geometry.dispose(); for (const m of this.meshes) { m.removeFromParent(); (m.material as ShaderMaterial).dispose(); } }
}
