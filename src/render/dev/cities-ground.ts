// The ground of the page of cities: the lie of the land from a place's sketch, its water, and the look of its woods. The game
// has its own ground (`../place/ground.ts`); only the colours of the wood are shared.
import { BufferAttribute, BufferGeometry, Color, DataTexture, DataUtils, HalfFloatType, LinearFilter, Mesh, RGBAFormat, ShaderMaterial, Vector3, Vector4, type IUniform } from 'three';
import type { Place } from '../cities/place';
import { CELLS, type Lie } from '../cities/sketch';

export const HIGH_AT = /* glsl */ `
uniform sampler2D uLie;   // metres high, metres to the shore, town, wood
uniform float uHalf;
vec4 lieAt(vec2 p) { return textureLod(uLie, ((p + uHalf) / (2.0 * uHalf) * ${CELLS}.0 + 0.5) / ${CELLS + 1}.0, 0.0); }
float highAt(vec2 p) { return lieAt(p).r; }
`;
export function lieTexture(l: Lie): DataTexture {
  const N = CELLS + 1, out = new Uint16Array(N * N * 4), h = DataUtils.toHalfFloat;
  for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) { const x = -l.half + i * l.size, z = -l.half + j * l.size, k = (j * N + i) * 4; out[k] = h(l.heights[j * N + i]!); out[k + 1] = h(Math.max(-9999, Math.min(9999, l.shores[j * N + i]!))); out[k + 2] = h(l.town(x, z)); out[k + 3] = h(l.wood(x, z)); }
  const t = new DataTexture(out, N, N, RGBAFormat, HalfFloatType);
  t.minFilter = LinearFilter; t.magFilter = LinearFilter; t.needsUpdate = true;
  return t;
}
const rgb = (css: string): Vector3 => { const c = new Color(css); return new Vector3(c.r, c.g, c.b); };
export function groundMesh(p: Place, l: Lie, uniforms: Record<string, IUniform>): Mesh {
  const N = CELLS + 1, at = new Float32Array(N * N * 3), index = new Uint32Array(CELLS * CELLS * 6), w = p.wood, out = (v: number, i: number): number => (i === 0 ? -140_000 : i === CELLS ? 140_000 : v);
  for (let j = 0; j < N; j += 1) for (let i = 0; i < N; i += 1) at.set([out(-l.half + i * l.size, i), 0, out(-l.half + j * l.size, j)], (j * N + i) * 3);
  for (let j = 0, n = 0; j < CELLS; j += 1) for (let i = 0; i < CELLS; i += 1, n += 6) { const a = j * N + i; index.set([a, a + N, a + 1, a + 1, a + N, a + N + 1], n); }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(at, 3)); g.setIndex(new BufferAttribute(index, 1));
  const own: Record<string, IUniform> = { ...uniforms, uWet: { value: rgb(w.ground[0]) }, uDry: { value: rgb(w.ground[1]) }, uRock: { value: rgb(w.rock) }, uTown: { value: rgb(p.quarters[0]?.ground ?? '#a59b88') }, uRoof: { value: rgb(p.inks.roof[0]!) }, uWild: { value: new Vector4(w.steps ?? 0, w.snow ?? 1e6, w.fields ?? 0, 0) } };
  const m = new ShaderMaterial({ name: 'cities ground', uniforms: own, vertexShader: /* glsl */ `
precision highp float; uniform vec3 uShift; uniform vec3 uEye; ${HIGH_AT}
varying vec2 vAt; varying float vAway;
void main() { vec2 p = position.xz; float h = highAt(p); vAt = p; vAway = length(vec3(p.x, h, p.y) - uEye); gl_Position = projectionMatrix * viewMatrix * vec4(vec3(p.x, h, p.y) + uShift, 1.0); }`, fragmentShader: /* glsl */ `
precision highp float; uniform sampler2D uNoise; uniform vec3 uSun; uniform vec3 uAir; uniform vec2 uHaze; uniform float uTime; uniform vec4 uCover; uniform vec2 uGrow;
uniform vec3 uWet; uniform vec3 uDry; uniform vec3 uRock; uniform vec3 uTown; uniform vec3 uRoof; uniform vec4 uWild; ${HIGH_AT}
varying vec2 vAt; varying float vAway;
float hash(vec2 p) { vec3 q = fract(p.xyx * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main() {
  vec4 l = lieAt(vAt); float px = max(fwidth(vAt.x), fwidth(vAt.y)) + 1e-4;
  vec4 a = texture(uNoise, vAt / 1700.0), b = texture(uNoise, vAt / 290.0), c = texture(uNoise, vAt / 23.0);
  float e = max(uHalf / 115.0, px), hx = highAt(vAt + vec2(e, 0.0)) - highAt(vAt - vec2(e, 0.0)), hz = highAt(vAt + vec2(0.0, e)) - highAt(vAt - vec2(0.0, e));
  vec3 n = normalize(vec3(-hx, 2.0 * e, -hz)); float steep = 1.0 - n.y;
  vec3 g = mix(uWet, uDry, smoothstep(0.3, 0.7, a.g * 0.7 + b.g * 0.3)) * (0.84 + 0.2 * b.r + 0.14 * c.b);
  g = mix(g, uRock * (0.8 + 0.4 * b.b), smoothstep(0.10, 0.28, steep + (b.g - 0.5) * 0.12));
  g = mix(g, uWet * 0.72, smoothstep(0.3, 0.9, l.a) * 0.55);
  if (uWild.x > 0.0) { float s = l.r / uWild.x, k = fract(s), w = fwidth(s); g *= 1.0 - 0.45 * (1.0 - smoothstep(0.1, 0.1 + w, k)) * smoothstep(0.012, 0.05, steep) * clamp(1.5 - w * 2.0, 0.0, 1.0); }
  // Snow on the heights, and everywhere in winter.
  g = mix(g, vec3(0.80, 0.84, 0.90), max(smoothstep(-60.0, 60.0, l.r - uWild.y + (b.g - 0.5) * 260.0) * (1.0 - smoothstep(0.25, 0.42, steep)), uCover.x * 0.9));
  // Fields: strips of one crop each, laid along the ditches, as far as one sees.
  vec2 q = mat2(0.94, 0.34, -0.34, 0.94) * (vAt + vec2(sin(vAt.y / 610.0), sin(vAt.x / 530.0)) * 60.0) / vec2(230.0, 120.0); q.x += hash(vec2(floor(q.y), 3.0)) * 5.0; float f = hash(floor(q));
  g = mix(g, mix(uWet, uDry, f) * (0.78 + 0.34 * hash(floor(q) + 7.0)), uWild.z * 0.75 * (1.0 - smoothstep(0.02, 0.05, steep)) * (1.0 - smoothstep(0.4, 0.7, l.a)) * (1.0 - smoothstep(60.0, 150.0, px)));
  float town = smoothstep(0.46, 0.54, l.b + (b.g - 0.5) * 0.12);
  // Where houses are no longer drawn one by one the ground takes their colour.
  vec3 roofs = mix(uTown, uRoof, 0.16 + 0.24 * b.g) * (0.58 + 0.26 * b.r + 0.36 * a.g) * (1.0 + (hash(floor(vAt / vec2(46.0, 34.0))) - 0.5) * 0.45 * (1.0 - smoothstep(8.0, 30.0, px))); roofs = mix(roofs, uWet * 0.8, 0.7 * smoothstep(0.60, 0.68, a.b));
  g = mix(g, mix(uTown * (0.86 + 0.2 * b.r), roofs, smoothstep(uGrow.y * 0.8, uGrow.x, vAway)), town);
  float lit = smoothstep(0.35, 0.95, dot(n, uSun)); g *= mix(vec3(0.50, 0.49, 0.56), vec3(1.12, 1.07, 0.98), lit);
  // The beach, and the water with the lines of an engraver along the shore.
  g = mix(g, vec3(0.62, 0.52, 0.36), smoothstep(-26.0, -8.0, l.g));
  vec3 deep = mix(vec3(0.075, 0.215, 0.23), vec3(0.012, 0.058, 0.08), smoothstep(0.0, 2600.0, l.g + (a.r - 0.5) * 700.0));
  float gap = max(px * 9.0, 7.0), u = max(l.g, 0.0) / gap + sin(uTime * 0.35) * 0.16, k = fract(u), w = min(fwidth(u), 0.5);
  deep = mix(deep, vec3(0.40, 0.55, 0.48), smoothstep(0.37 - w, 0.37 + w, k) * (1.0 - smoothstep(0.63 - w, 0.63 + w, k)) * exp(-u / 2.0) * 0.34 * clamp(1.6 - px / 9.0, 0.0, 1.0));
  deep = mix(deep, uAir, 0.05 + 0.08 * c.g + 0.25 * smoothstep(400.0, 9000.0, vAway));
  g = mix(g, deep, smoothstep(-1.0, 1.0, l.g));
  float far = smoothstep(uHaze.x, uHaze.y, vAway);
  gl_FragColor = vec4(pow(mix(g, uAir, far * 0.95), vec3(1.0 / 2.2)), 1.0);
}` });
  const mesh = new Mesh(g, m);
  mesh.frustumCulled = false; mesh.matrixAutoUpdate = false; mesh.renderOrder = 5;
  return mesh;
}
