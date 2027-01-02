// The houses. One draw for all of them: a piece of town is one instance, and each of its blocks reads its own place, size
// and roof from a small table. Only the three sides that face the eye are drawn. A block whose foot is not in the town, or
// where something has been built, folds up to nothing, so a town ends where the ground says and not at the edge of a piece.
import { ShaderMaterial, type IUniform } from 'three';
import { COMMON, PAINTS, PLACE, standing, vec } from './glsl';
import type { Kit } from './kit';
import { PIECE } from './fabric';

/** Corners and faces of a block: two halves of the roof, one long wall, and one end wall with the point of a gable. */
export const CORNERS = 17;
export const FACES = [0, 1, 2, 0, 2, 3, 4, 5, 6, 4, 6, 7, 8, 9, 10, 8, 10, 11, 12, 13, 14, 12, 14, 16, 16, 14, 15] as const;

const vertex = (kit: Kit): string => /* glsl */ `
${COMMON}
${PLACE}
${standing(kit)}
${PAINTS}
uniform vec3 uShift;
uniform sampler2D uBlocks;
uniform sampler2D uHouses;
uniform vec2 uGrow;     // metres from the eye at which houses are gone, and whole
attribute vec2 iCell;
varying vec3 vPaint; varying vec2 vWall; varying vec3 vKind; varying float vLit; varying float vAway;
void main() {
  int box = gl_VertexID / ${CORNERS}, v = gl_VertexID % ${CORNERS};
  ivec2 cell = ivec2(iCell);
  int turns;
  int piece = pieceOf(cell, turns);
  vec4 a = texelFetch(uBlocks, ivec2(box * 2, max(piece, 0)), 0), b = texelFetch(uBlocks, ivec2(box * 2 + 1, max(piece, 0)), 0);
  gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
  vPaint = vec3(0.0); vWall = vec2(0.0); vKind = vec3(0.0); vLit = 1.0; vAway = 0.0;
  if (piece >= 0 && a.z > 0.0) {
    // The piece is turned by quarters, as its picture on the ground is.
    vec2 o = a.xy - ${(PIECE / 2).toFixed(1)}, size = a.zw;
    float turn = b.y;
    if (turns > 1) o = -o;
    if ((turns & 1) == 1) { o = vec2(-o.y, o.x); turn += 1.5707963; }
    vec2 s = (vec2(cell) + 0.5) * ${PIECE.toFixed(1)} + o;
    vec2 p = fromStreets(s), ahead = fromStreets(s + vec2(8.0, 0.0)) - p;
    turn += atan(ahead.y, ahead.x);
    vec2 uv = onSheet(p);
    vec4 kind = textureLod(uKinds, uv, 0.0);
    float shore = textureLod(uFacts, uv, 0.0).r;
    float clear_ = textureLod(uClear, p / uGrid.xy, 0.0).r;
    float ground = highAt(p), away = length(vec3(p.x, ground, p.y) - uEye);
    float grow = smoothstep(uGrow.x, uGrow.y, away);
    if (max(kind.r, grownAt(p)) + ragged(p) * 0.8 > 0.5 && shore < -max(size.x, size.y) * 0.5 - 6.0 && clear_ < 0.5 && grow > 0.0) {
      int paint = int(b.w), house = box;
      float foot = 0.0;
#ifdef SMALL
      // Fittings stand on the roof of their house, which is the rest of their last number.
      house = paint / 32;
      paint = paint % 32;
#endif
      float own = lot(cell, 9 + house).a, high = b.x * (0.86 + 0.28 * own) * grow;
#ifdef SMALL
      foot = texelFetch(uHouses, ivec2(house * 2 + 1, piece), 0).x * (0.86 + 0.28 * own) * grow;
      high = foot + b.x * grow;
#endif
      float ridge = b.z > 0.5 && b.z < 1.5 ? min(size.x, size.y) * 0.2 * grow : 0.0;
      // The long side lies along x.
      if (size.y > size.x) { size = size.yx; turn += 1.5707963; }
      vec2 r = vec2(cos(turn), sin(turn)), h = size * 0.5;
#ifdef SHADOW
      vec2 to = vec2(SUN.x, SUN.z);
#else
      vec2 to = uEye.xz - p;
#endif
      vec2 side = vec2(dot(to, r), dot(to, vec2(-r.y, r.x)));
      float sx = side.x > 0.0 ? 1.0 : -1.0, sz = side.y > 0.0 ? 1.0 : -1.0;
      vec3 q, nor = vec3(0.0, 1.0, 0.0);
      if (v < 4) { q = vec3((v == 0 || v == 3) ? -h.x : h.x, v < 2 ? high : high + ridge, v < 2 ? h.y : 0.0); nor = normalize(vec3(0.0, h.y, ridge)); }
      else if (v < 8) { q = vec3((v == 4 || v == 7) ? h.x : -h.x, v < 6 ? high : high + ridge, v < 6 ? -h.y : 0.0); nor = normalize(vec3(0.0, h.y, -ridge)); }
      else if (v < 12) { float e = (v == 8 || v == 11) ? -1.0 : 1.0; q = vec3(e * h.x * sz, v < 10 ? foot : high, h.y * sz); nor = vec3(0.0, 0.0, sz); vWall = vec2(e * h.x, q.y - foot); }
      else { float e = (v == 12 || v == 16) ? 1.0 : v == 15 ? 0.0 : -1.0; q = vec3(h.x * sx, v < 14 ? foot : v == 15 ? high + ridge : high, e * h.y * sx); nor = vec3(sx, 0.0, 0.0); vWall = vec2(e * h.y, q.y - foot); }
      vec3 at = vec3(r.x * q.x - r.y * q.z, q.y, r.y * q.x + r.x * q.z);
      vec3 N = vec3(r.x * nor.x - r.y * nor.z, nor.y, r.y * nor.x + r.x * nor.z);
      vec3 w = vec3(p.x + at.x, ground + at.y, p.y + at.z);
#ifdef SHADOW
      w.xz += LEAN * at.y;
      w.y = highAt(w.xz) + 0.4 + away * 0.0004;
#endif
      vKind = vec3(v < 8 ? 0.0 : 1.0, b.z, own);
      vPaint = v < 8 ? ROOFS[paint] : WALLS[paint];
      if (v < 8) vWall = q.xz;
      vLit = max(dot(N, SUN), 0.0);
      vAway = away;
      gl_Position = projectionMatrix * viewMatrix * vec4(w + uShift, 1.0);
    }
  }
}`;
const FRAGMENT = /* glsl */ `
${COMMON}
${PAINTS}
varying vec3 vPaint; varying vec2 vWall; varying vec3 vKind; varying float vLit; varying float vAway;
void main() {
#ifdef SHADOW
  gl_FragColor = vec4(${vec('#3a3140')}, 0.52);
#else
  vec3 c = vPaint * (0.92 + 0.16 * vKind.z);
  vec2 fw = fwidth(vWall);
  if (vKind.x > 0.5) {
    // Windows, floor by floor, and a street side that lies in shade at its foot.
    vec2 g = vec2(vWall.x / 3.4, vWall.y / 3.2), k = fract(g), w = fwidth(g) + 0.001;
    float seen = clamp(1.4 - max(w.x, w.y) * 2.2, 0.0, 1.0);
    float pane = smoothstep(0.26 - w.x, 0.26 + w.x, k.x) * (1.0 - smoothstep(0.74 - w.x, 0.74 + w.x, k.x)) * smoothstep(0.34 - w.y, 0.34 + w.y, k.y) * (1.0 - smoothstep(0.80 - w.y, 0.80 + w.y, k.y));
    c = mix(c, ${vec('#3d4448')}, mix(0.24, pane * 0.85, seen) * step(vKind.y, 1.5));
    c *= 0.72 + 0.28 * smoothstep(0.0, 9.0, vWall.y);
  } else if (vKind.y > 1.5 && vKind.y < 2.5) {
    // Many small roofs of sheet, tile and tarpaulin.
    vec2 g = floor(vWall / vec2(5.2, 4.3));
    vec4 t = texelFetch(uNoise, ivec2(g + 64.0 + vKind.z * 190.0) & 255, 0);
    c = mix(c, ROOFS[int(mix(7.0, 15.9, t.a))], clamp(1.3 - max(fw.x, fw.y) / 3.0, 0.0, 1.0) * 0.9);
  }
  c *= mix(SHADE, vec3(1.12, 1.07, 0.98), smoothstep(0.02, 0.62, vLit));
  gl_FragColor = inked(throughAir(c, vAway));
#endif
}`;

export function townMaterial(uniforms: Record<string, IUniform>, kit: Kit, shadow: boolean, small: boolean): ShaderMaterial {
  return new ShaderMaterial({ name: `town${shadow ? ' shadow' : small ? ' fittings' : ''}`, vertexShader: vertex(kit), fragmentShader: FRAGMENT, uniforms, side: 2, defines: { PLACED: '', ...(shadow ? { SHADOW: '' } : {}), ...(small ? { SMALL: '' } : {}) }, ...(shadow ? SHADOWS : {}) });
}
/** A shadow falls once, however many things throw it. */
export const SHADOWS = { transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: 517 /* not equal */, stencilZPass: 7681 /* replace */ } as const;
