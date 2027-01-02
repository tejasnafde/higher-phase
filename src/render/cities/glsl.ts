// The shaders of the cities. One of them draws every building, tree and landmark: an instance is eight faces of one thing, and
// the shader reads the corners of those faces from the texture that `Stock` wrote. So a new kind of house costs no draw call.
// What the light does is the same as on the map (`../place/glsl.ts`): flat, hard, three tones, a shadow with an edge.
import { ShaderMaterial, type IUniform } from 'three';

/** Faces that one instance draws, and faces in a row of the texture. */
export const EIGHT = 8;
export const ROW = 128;
/** Numbers of one instance: place and turn; stretch across and deep, first face, seed with age and sink; four inks. */
export const ONE = 12;

/** What the scene gives: the height of the ground at a point, in the metres of the town. */
export type HighAt = string;

const COMMON = /* glsl */ `
precision highp float; precision highp int; precision highp isampler2D;
uniform sampler2D uNoise;    // soft noise in three sizes, and a number for each point
uniform vec3 uEye;           // the eye, in the metres of the town
uniform vec3 uShift;         // what is added so that the eye's own place is the origin
uniform vec3 uSun;
uniform vec3 uAir;
uniform vec2 uHaze;          // metres at which the air begins and ends
uniform vec2 uGrow;          // metres at which houses are gone, and whole
uniform vec4 uCover;         // snow on roofs, wet, and two to spare
const vec3 SHADE = vec3(0.50, 0.49, 0.56);
vec3 throughAir(vec3 c, float far) { float a = smoothstep(uHaze.x, uHaze.y, far); return mix(c, uAir, a * 0.92); }
vec4 inked(vec3 c) { return vec4(pow(max(c, 0.0), vec3(1.0 / 2.2)), 1.0); }
vec3 paintOf(float v) { int i = int(v); vec3 c = vec3(float(i >> 16), float((i >> 8) & 255), float(i & 255)) / 255.0; return pow(c, vec3(2.2)); }
`;

const houseVertex = (highAt: HighAt): string => /* glsl */ `
${COMMON}
${highAt}
uniform isampler2D uFaces;
attribute vec4 iAt; attribute vec4 iBy; attribute vec4 iInk;
varying vec3 vPaint; varying vec2 vUv; varying float vLit; varying float vAway; varying float vFoot; varying vec3 vOwn; varying float vUp;
flat varying ivec2 vKind; flat varying float vAccent;
vec3 unoct(int v) {
  float a = float(v >> 8) / 127.0, b = float((v << 24) >> 24) / 127.0;
  vec3 n = vec3(a, 1.0 - abs(a) - abs(b), b);
  if (n.y < 0.0) n.xz = (1.0 - abs(n.zx)) * vec2(n.x < 0.0 ? -1.0 : 1.0, n.z < 0.0 ? -1.0 : 1.0);
  return normalize(n);
}
void main() {
  int c = gl_VertexID & 3, face = int(iBy.z) + (gl_VertexID >> 2), x = (face & ${ROW - 1}) * 8, y = face / ${ROW};
  ivec4 corner = texelFetch(uFaces, ivec2(x + c, y), 0), paint = texelFetch(uFaces, ivec2(x + 5, y), 0), what = texelFetch(uFaces, ivec2(x + 6, y), 0);
  int packed_ = int(iBy.w), seed = packed_ & 255, size = (packed_ >> 21) & 7, unit = size == 7 ? 1 : 1 << size;
  float age = float((packed_ >> 8) & 15) / 15.0, sink = float((packed_ >> 12) & 511) * 0.1;
  vec3 q = vec3(corner.xyz) * 0.01 * float(unit);
  vAway = length(iAt.xyz - uEye);
  float grow = smoothstep(uGrow.x, uGrow.y, vAway);
  float top = q.y;
  q.xz *= iBy.xy;
  // On a slope the foot of a house goes down to the lowest ground under it.
  if (corner.y <= 2) q.y -= sink;
  q.y *= grow;
  float ca = cos(iAt.w), sa = sin(iAt.w);
  vec3 w = vec3(iAt.x + ca * q.x - sa * q.z, iAt.y + q.y, iAt.z + sa * q.x + ca * q.z);
  if (size == 7) w.y += highAt(w.xz) - iAt.y;
#ifdef SHADOW
  float up = max(q.y, 0.0);
  w.xz -= uSun.xz / uSun.y * up;
  w.y = highAt(w.xz) + 0.12 + vAway * 0.0006;
  vPaint = vec3(0.0); vUv = vec2(0.0); vLit = 0.0; vFoot = 0.0; vOwn = vec3(0.0); vKind = ivec2(0); vUp = 0.0; vAccent = 0.0;
#else
  int lean = texelFetch(uFaces, ivec2(x + 4, y), 0)[c];
  vec3 n = unoct(lean), N = vec3(ca * n.x - sa * n.z, n.y, sa * n.x + ca * n.z);
  vec3 rgb = vec3(paint.rgb) / 255.0;
  vec4 ink = iInk;
  // An ink of the building, darker or lighter; or a colour of its own.
  vPaint = paint.a > 0 ? paintOf(ink[paint.a - 1]) * pow(rgb * 255.0 / 128.0, vec3(2.2)) : pow(rgb, vec3(2.2));
  vAccent = iInk.w;
  int kind = what.x & 65535;
  vKind = ivec2(kind & 31, kind >> 5);
  vUv = vec2(float(corner.w), float(c < 2 ? what.y : what.z)) / (vKind.y > 0 ? 256.0 : 100.0);
  vLit = dot(N, uSun);
  vUp = N.y;
  vFoot = top;
  vOwn = vec3(float(seed) / 255.0, age, float(face & 63) / 63.0);
#endif
  gl_Position = projectionMatrix * viewMatrix * vec4(w + uShift, 1.0);
}`;

const HOUSE_FRAGMENT = /* glsl */ `
${COMMON}
uniform highp sampler2D uFronts;
varying vec3 vPaint; varying vec2 vUv; varying float vLit; varying float vAway; varying float vFoot; varying vec3 vOwn; varying float vUp;
flat varying ivec2 vKind; flat varying float vAccent;
float dice(vec2 c, float k) { return texelFetch(uNoise, ivec2(c * vec2(7.0, 13.0) + vec2(vOwn.x * 233.0 + k * 31.0, vOwn.z * 97.0 + k * 57.0)) & 255, 0).a; }
// A line of half width r round 0, soft by one point of the picture.
float line(float d, float r, float w) { return 1.0 - smoothstep(r - w, r + w, abs(d)); }
float within(float a, float b, float v, float w) { return smoothstep(a - w, a + w, v) * (1.0 - smoothstep(b - w, b + w, v)); }
void main() {
#ifdef SHADOW
  gl_FragColor = vec4(0.032, 0.026, 0.045, 0.52);
#else
  vec3 c = vPaint;
  vec2 m = vUv;
  int finish = vKind.x;
  float age = vOwn.y, gloss = 0.0;
  vec4 f0, f1, f2, f3;
  if (vKind.y > 0) { f3 = texelFetch(uFronts, ivec2(3, vKind.y - 1), 0); m = vUv * f3.xy; }
  vec2 fw = fwidth(m);
  float px = max(fw.x, fw.y);
  vec4 big = texture(uNoise, m / 23.0 + vOwn.xz * 7.0), fine = texture(uNoise, m / 3.1 + vOwn.zx * 3.0);
  c *= 0.93 + 0.14 * vOwn.x;
  if (finish == 1 || finish == 3 || finish == 17) {
    // Plaster and concrete: what rain and years do to them, more on old walls, and never the same twice.
    float streak = texture(uNoise, vec2(m.x / 9.0, m.y / 90.0) + vOwn.xz * 5.0).b;
    c *= 1.0 - age * (0.20 * smoothstep(0.5, 0.8, streak) * smoothstep(0.35, 0.7, big.r) + 0.26 * smoothstep(0.45, 0.85, big.g));
    c *= 1.0 + (fine.g - 0.5) * 0.09;
    if (finish == 17 && vKind.y > 0) { vec2 g = abs(fract(vUv + 0.5) - 0.5) * f3.xy; c *= 1.0 - 0.34 * max(line(g.x, 0.035, fw.x), line(g.y, 0.035, fw.y)) * clamp(1.5 - px * 4.0, 0.0, 1.0); }
  } else if (finish == 2) {
    float row = floor(m.y / 0.085), s = clamp(1.2 - px * 11.0, 0.0, 1.0);
    vec2 g = vec2(fract(m.x / 0.24 + mod(row, 2.0) * 0.5), fract(m.y / 0.085));
    c *= mix(1.0, 0.84 + 0.3 * texelFetch(uNoise, ivec2(floor(m.x / 0.24 + mod(row, 2.0) * 0.5), row) & 255, 0).a, s);
    c = mix(c, vec3(0.50, 0.45, 0.38), max(line(g.x, 0.03, 0.03), line(g.y, 0.09, 0.08)) * clamp(1.3 - px * 30.0, 0.0, 1.0) * 0.55);
    c *= 0.9 + 0.24 * big.r - age * 0.2 * smoothstep(0.5, 0.9, big.g);
  } else if (finish == 4) {
    // Sheet: ribs, seams from sheet to sheet, and rust.
    float s = clamp(1.3 - px * 9.0, 0.0, 1.0), rust = smoothstep(0.74 - age * 0.42, 0.95 - age * 0.3, big.g * 0.55 + fine.g * 0.45);
    c = mix(c, vec3(0.28, 0.115, 0.05) * (0.8 + 0.5 * fine.r), rust * 0.85);
    c *= 1.0 + 0.16 * sin(m.x * 41.9) * s;
    c *= 1.0 - 0.3 * line(fract(m.y / 2.4) - 0.5, 0.012, fw.y / 2.4) * clamp(1.4 - px * 4.0, 0.0, 1.0);
    c *= 0.9 + 0.2 * texelFetch(uNoise, ivec2(floor(m / vec2(0.85, 2.4) + 0.5)) & 255, 0).a;
  } else if (finish == 5 || finish == 18) {
    float pitch = finish == 5 ? 0.33 : 0.24, s = clamp(1.3 - px * 3.6, 0.0, 1.0), row = floor(m.y / pitch);
    float a = texelFetch(uNoise, ivec2(floor(m.x / 0.26), row) & 255, 0).a;
    c *= mix(1.0, (finish == 5 ? 0.80 + 0.2 * abs(sin(m.x * 12.08)) : 0.94) * (0.86 + 0.26 * a) * (0.74 + 0.3 * smoothstep(0.0, 0.35, fract(m.y / pitch))), s);
    c *= 0.90 + 0.2 * big.r;
    c = mix(c, c * vec3(0.50, 0.55, 0.48), age * smoothstep(0.55, 0.85, big.g));
  } else if (finish == 6) {
    float t = texture(uNoise, vec2(m.x * 1.9, m.y / 6.0)).b;
    c *= 0.74 + 0.5 * t; c *= 1.0 - 0.3 * line(fract(m.y / 0.8) - 0.5, 0.05, fw.y) * clamp(1.0 - px * 3.0, 0.0, 1.0);
  } else if (finish == 7 || finish == 20) {
    // Boards that lie, and planks that stand.
    float s = clamp(1.3 - px * 6.0, 0.0, 1.0), t = finish == 7 ? m.y / 0.19 : m.x / 0.17, b = floor(t);
    c *= mix(1.0, (0.78 + 0.34 * texelFetch(uNoise, ivec2(3, b) & 255, 0).a) * (1.0 - 0.45 * line(fract(t) - 0.5 + 0.45, 0.05, 0.08)), s);
    c *= 1.0 - age * 0.3 * smoothstep(0.5, 0.85, big.g);
  } else if (finish == 9) {
    // A roof that many hands laid over the years: sheet by sheet, a tarpaulin here, a tile patch there.
    vec2 g = m / vec2(1.9, 2.5) + vec2(vOwn.x * 9.0, vOwn.z * 5.0), id = floor(g), k = fract(g);
    float a = texelFetch(uNoise, ivec2(id) & 255, 0).a, s = clamp(1.5 - px * 0.9, 0.0, 1.0);
    vec3 tin = a < 0.34 ? vec3(0.30, 0.29, 0.28) : a < 0.56 ? vec3(0.24, 0.13, 0.085) : a < 0.72 ? vec3(0.36, 0.32, 0.26) : a < 0.86 ? vec3(0.055, 0.15, 0.28) : vec3(0.19, 0.20, 0.20);
    c = mix(c, mix(c, tin, 0.7) * (0.8 + 0.4 * fine.r), s);
    c *= 1.0 + 0.1 * sin(m.x * 41.9) * clamp(1.3 - px * 9.0, 0.0, 1.0) * step(a, 0.72);
    c *= 1.0 - 0.3 * max(line(k.x - 0.5, 0.02, fw.x), line(k.y - 0.5, 0.02, fw.y)) * s;
  } else if (finish == 11) {
    c *= 0.95 + 0.1 * big.r; c *= 1.0 - 0.1 * line(fract(m.y / 0.5) - 0.5, 0.06, fw.y * 2.0);
  } else if (finish == 12) {
    float row = floor(m.y / 0.42), s = clamp(1.4 - px * 3.0, 0.0, 1.0);
    vec2 g = vec2(fract(m.x / 0.9 + mod(row, 2.0) * 0.5), fract(m.y / 0.42));
    c *= mix(1.0, 0.9 + 0.18 * texelFetch(uNoise, ivec2(floor(m.x / 0.9 + mod(row, 2.0) * 0.5), row) & 255, 0).a, s) * (0.92 + 0.16 * big.r);
    c *= 1.0 - 0.2 * max(line(g.x, 0.015, fw.x), line(g.y, 0.035, fw.y * 2.4)) * s;
    c *= 1.0 - age * 0.25 * smoothstep(0.5, 0.9, big.g);
  } else if (finish == 13) {
    vec2 g = abs(fract(m / 0.28) - 0.5);
    c *= mix(0.62, mix(0.25, 1.0, step(0.27, max(g.x, g.y))), clamp(1.4 - px * 7.0, 0.0, 1.0));
  } else if (finish == 14) {
    // A sign. It is read as writing from the street, and says nothing.
    vec2 g = m / vec2(0.5, 0.56), k = fract(g);
    float s = clamp(1.4 - px * 3.0, 0.0, 1.0), t = texelFetch(uNoise, ivec2(g * 6.0 + vOwn.xz * 80.0) & 255, 0).a;
    c = mix(c, dot(c, vec3(0.33)) > 0.3 ? c * 0.16 : vec3(0.82, 0.79, 0.70), step(0.44, t) * within(0.16, 0.84, k.x, 0.02) * within(0.14, 0.86, k.y, 0.02) * s * 0.9 + (1.0 - s) * 0.22);
  } else if (finish == 15) {
    // A railing: bars, and what is behind them.
    float b = line(fract(m.x / 0.13) - 0.5, 0.16, fw.x / 0.13), top = smoothstep(0.80, 0.86, m.y - floor(m.y / 20.0) * 20.0);
    c *= mix(0.72, mix(0.30, 1.0, b), clamp(1.3 - px * 14.0, 0.0, 1.0));
  } else if (finish == 10 || finish == 19) {
    // Small leaves that part light from shade, finer the nearer one stands, and no blots.
    float l0 = texture(uNoise, m / 0.9 + vOwn.xz * 3.0).b, l1 = texture(uNoise, m / 2.1 + vOwn.zx * 5.0).g; c *= mix(0.94, 0.58 + 0.72 * smoothstep(0.25, 0.75, l0 * 0.6 + l1 * 0.4), clamp(1.4 - px * 3.0, 0.0, 1.0));
    c *= 0.90 + 0.22 * vOwn.z;
  } else if (finish == 16) {
    c *= 0.75 + 0.5 * texture(uNoise, vec2(m.x / 0.5, m.y / 3.0)).b;
  }
  if (finish == 8) {
    // Glass from floor to floor in its bars; the sky lies in it.
    vec2 g = vKind.y > 0 ? vUv : m / vec2(1.5, 3.6), k = fract(g), w = fwidth(g);
    float a = dice(floor(g), 2.0);
    vec3 pane = mix(c * 0.55, mix(c, uAir, 0.55), clamp(0.25 + 0.5 * a * a + 0.35 * big.r, 0.0, 1.0));
    float bars = max(line(min(k.x, 1.0 - k.x), 0.045, w.x), line(min(k.y, 1.0 - k.y), 0.09, w.y));
    c = mix(pane, c * 1.5 + 0.03, bars * clamp(1.4 - max(w.x, w.y) * 2.0, 0.25, 1.0) * 0.55);
    gloss = 1.0;
  } else if (vKind.y > 0) {
    f0 = texelFetch(uFronts, ivec2(0, vKind.y - 1), 0); f1 = texelFetch(uFronts, ivec2(1, vKind.y - 1), 0); f2 = texelFetch(uFronts, ivec2(2, vKind.y - 1), 0);
    vec4 f4 = texelFetch(uFronts, ivec2(4, vKind.y - 1), 0);
    vec2 cell = floor(vUv), k = fract(vUv), w = fwidth(vUv) + 1e-4;
    float seen = clamp(1.45 - max(w.x, w.y) * 2.1, 0.0, 1.0), here = step(dice(cell, 1.0), f2.w);
    float x0 = f0.x, x1 = f0.y, y0 = f0.z, y1 = f0.w, mid = (x0 + x1) * 0.5, half_ = (x1 - x0) * 0.5;
    // The head of the window: straight, or round.
    vec2 on = (k - vec2(mid, y0)) * f3.xy;
    float rad = half_ * f3.x, head = (y1 - y0) * f3.y, over = f1.w * rad, d = abs(on.x) - rad;
    float bow = head - over + over * sqrt(max(0.0, 1.0 - on.x * on.x / (rad * rad)));
    float pane = (1.0 - smoothstep(-fw.x, fw.x, d)) * smoothstep(-fw.y, fw.y, on.y) * (1.0 - smoothstep(-fw.y, fw.y, on.y - bow));
    // The plaster round it: moulding at the floor, ledge over the head with its shadow under it.
    float moulding = f2.y > 0.0 ? within(0.0, f2.y / f3.y, k.y, w.y) : 0.0;
    vec3 wall = c * (1.0 + 0.12 * moulding) * (1.0 - 0.28 * (f2.y > 0.0 ? within(1.0 - 0.10 / f3.y, 1.0, k.y, w.y) : 0.0));
    if (f2.x > 0.0) {
      float b = (1.0 - smoothstep(0.22 - fw.x, 0.22 + fw.x, d)) * here;
      wall = mix(wall, wall * 0.55, b * within(head - 0.02, head + 0.12, on.y, fw.y)); wall = mix(wall, c * 1.18, b * within(head + 0.12, head + 0.12 + f2.x, on.y, fw.y));
    }
    // Rain runs down from the sill.
    wall *= 1.0 - age * 0.35 * here * (1.0 - smoothstep(0.0, rad, abs(on.x))) * within(-1.4, 0.0, on.y, 0.1) * fine.b;
    float a = dice(cell, 3.0), b = dice(cell, 5.0);
    vec3 glassy = paintOf(f1.x), frame = paintOf(f1.y), inside = glassy * (0.55 + 0.9 * a);
    inside = mix(inside, vec3(0.62, 0.56, 0.46) * (0.5 + 0.5 * b), step(0.62, b) * step(head * (0.25 + 0.6 * a), on.y) * 0.8);
    inside = mix(inside, uAir, 0.10 + 0.14 * smoothstep(0.0, head, on.y));
    // The wall is thick: the head and one side of a window lie in its shadow.
    inside *= 1.0 - 0.45 * smoothstep(head - 0.42, head - 0.16, on.y);
    vec2 panes = f4.xy, t = vec2((on.x / rad * 0.5 + 0.5) * panes.x, on.y / head * panes.y), e = abs(fract(t + 0.5) - 0.5) * vec2(2.0 * rad, head) / panes;
    float bars = max(max(line(e.x, f1.z * 0.5, fw.x), line(e.y, f1.z * 0.5, fw.y)), smoothstep(-f1.z - fw.x, -f1.z + fw.x, d));
    inside = mix(inside, frame, bars * clamp(1.5 - px * 8.0, 0.0, 1.0));
    // Shutters stand beside it, or are shut.
    float shut = step(1.0 - f4.w, dice(cell, 7.0)) * step(0.001, f4.w), has = step(1.0 - f4.z, dice(cell, 9.0)) * step(0.001, f4.z) * here;
    if (f4.z > 0.0) {
      vec3 blind = paintOf(vAccent) * (0.80 + 0.2 * smoothstep(0.3, 0.5, abs(fract(on.y / 0.09) - 0.5) + (1.0 - clamp(1.3 - px * 22.0, 0.0, 1.0)) * 0.5));
      float side = within(0.03, rad * 0.95, d, fw.x) * within(0.0, head - over, on.y, fw.y) * has * (1.0 - shut);
      wall = mix(wall, blind, side * 0.95);
      inside = mix(inside, blind, shut * has);
    }
    vec3 near_ = mix(wall, inside, pane * here);
    if (f3.w > 0.0) { // a cooler or a cage under the window
      float box = step(1.0 - f3.w, dice(cell, 11.0)) * (1.0 - smoothstep(0.42 - fw.x, 0.42 + fw.x, abs(on.x + rad * 0.4))) * within(-0.72, -0.1, on.y, fw.y);
      near_ = mix(near_, vec3(0.50, 0.49, 0.45) * (0.7 + 0.5 * step(0.0, on.x + rad * 0.4)), box);
      near_ *= 1.0 - 0.35 * step(1.0 - f3.w, dice(cell, 11.0)) * (1.0 - smoothstep(0.42, 0.5, abs(on.x + rad * 0.4))) * within(-1.0, -0.72, on.y, fw.y);
    }
    if (f3.z > 0.0) { float r = within(0.0, f3.z / f3.y, k.y, w.y), bar = line(fract(m.x / 0.14) - 0.5, 0.17, fw.x / 0.14); near_ = mix(near_, frame, r * mix(0.45, max(bar, smoothstep(f3.z - 0.1, f3.z - 0.06, k.y * f3.y)), clamp(1.3 - px * 13.0, 0.0, 1.0))); }
    float share = (x1 - x0) * (y1 - y0) * f2.w;
    vec3 far_ = mix(c, mix(glassy, uAir, 0.1), share * 0.8);
    if (f4.z > 0.0) far_ = mix(far_, paintOf(vAccent), share * f4.z * 0.5);
    c = mix(far_, near_, seen);
  }
  if (uCover.x > 0.0 && finish != 10) c = mix(c, vec3(0.80, 0.84, 0.90), smoothstep(0.35, 0.72, vUp + (fine.g - 0.5) * 0.5) * uCover.x);
  if (uCover.x > 0.0 && finish == 10) c = mix(c, vec3(0.80, 0.84, 0.90), smoothstep(0.1, 0.75, vUp + (fine.g - 0.5) * 0.9) * uCover.x * 0.7);
  // The street lies in shade at the foot of its walls.
  c *= 0.74 + 0.26 * smoothstep(0.0, 7.0, vFoot + (vUp > 0.7 ? 5.0 : 0.0));
  c *= mix(SHADE, vec3(1.12, 1.07, 0.98), finish == 10 || finish == 19 ? smoothstep(-0.35, 0.8, vLit) : smoothstep(0.02, 0.62, vLit));
  gl_FragColor = inked(throughAir(c, vAway));
#endif
}`;

/** A shadow falls once, however many things throw it. */
const ONCE = { transparent: true, depthWrite: false, stencilWrite: true, stencilRef: 1, stencilFunc: 517 /* not equal */, stencilZPass: 7681 /* replace */ } as const;

export function houseMaterial(uniforms: Record<string, IUniform>, highAt: HighAt, shadow: boolean): ShaderMaterial {
  return new ShaderMaterial({ name: shadow ? 'cities shadow' : 'cities', vertexShader: houseVertex(highAt), fragmentShader: HOUSE_FRAGMENT, uniforms, side: shadow ? 2 : 0, defines: shadow ? { SHADOW: '' } : {}, ...(shadow ? ONCE : {}) });
}

/** What the ground of a town is made of. */
export const FLOOR = { earth: 0, asphalt: 1, paving: 2, grass: 3, water: 4, cobble: 5, field: 6, sand: 7 } as const;
export type Floor = keyof typeof FLOOR;
/** Numbers of one piece of ground: four corners, then colour, floor, level, seed. */
export const PATCH = 12;

const streetVertex = (highAt: HighAt): string => /* glsl */ `
${COMMON}
${highAt}
attribute vec4 iA; attribute vec4 iB; attribute vec4 iC;
varying vec3 vPaint; varying vec2 vUv; varying vec2 vSide; varying float vAway; flat varying int vFloor; varying float vSeed;
void main() {
  int c = gl_VertexID;
  vec2 p = c == 0 ? iA.xy : c == 1 ? iA.zw : c == 2 ? iB.xy : iB.zw;
  float high = highAt(p);
  vAway = length(vec3(p.x, high, p.y) - uEye);
  vPaint = paintOf(iC.x); vUv = p; vFloor = int(iC.y); vSeed = iC.w;
  // Across the piece from side to side, in metres from its middle: for the lines on a road.
  float wide = (length(iA.xy - iB.zw) + length(iA.zw - iB.xy)) * 0.5;
  vSide = vec2(c < 2 ? -wide : wide, wide * 2.0) * 0.5;
  gl_Position = projectionMatrix * viewMatrix * vec4(vec3(p.x, high + 0.05 + iC.z * 0.03 + vAway * 0.0005, p.y) + uShift, 1.0);
}`;
const STREET_FRAGMENT = /* glsl */ `
${COMMON}
uniform float uTime; uniform vec3 uRoofs;
varying vec3 vPaint; varying vec2 vUv; varying vec2 vSide; varying float vAway; flat varying int vFloor; varying float vSeed;
void main() {
  vec3 c = vPaint;
  float px = max(fwidth(vUv.x), fwidth(vUv.y));
  vec4 big = texture(uNoise, vUv / 61.0), fine = texture(uNoise, vUv / 6.3);
  c *= 0.86 + 0.18 * big.r + 0.12 * fine.g;
  if (vFloor == 0 || vFloor == 7) { c *= 0.9 + 0.22 * fine.b * clamp(1.3 - px, 0.3, 1.0); c = mix(c, c * vec3(0.80, 0.83, 0.62), smoothstep(0.56, 0.75, big.g) * (vFloor == 0 ? 0.55 : 0.0)); }
  else if (vFloor == 1) { c *= 0.93 + 0.12 * texture(uNoise, vUv / 1.7).b; }
  else if (vFloor == 2) { vec2 g = abs(fract(vUv / 1.2) - 0.5); c *= 1.0 - 0.14 * smoothstep(0.47 - px, 0.49, max(g.x, g.y)) * clamp(1.2 - px * 2.0, 0.0, 1.0); }
  else if (vFloor == 3) { c *= 0.80 + 0.42 * mix(0.5, texture(uNoise, vUv / 9.0).b, clamp(1.3 - px * 0.5, 0.0, 1.0)); }
  else if (vFloor == 5) { float a = texelFetch(uNoise, ivec2(floor(vUv / 0.3)) & 255, 0).a; c *= mix(1.0, 0.84 + 0.3 * a, clamp(1.3 - px * 5.0, 0.0, 1.0)); }
  else if (vFloor == 6) { c *= 0.94 + 0.12 * step(0.5, fract((abs(vSeed) < 0.5 ? vUv.x : vUv.y) / 3.4)) * clamp(1.3 - px * 0.4, 0.0, 1.0); }
  else if (vFloor == 4) {
    c = mix(c, uAir, 0.10 + 0.12 * big.r);
    float w = fwidth(vUv.y) / 2.3, k = fract(vUv.y / 2.3 + 0.16 * sin(vUv.x * 0.21 + uTime * 0.4) + big.g * 2.0);
    c = mix(c, uAir, (smoothstep(0.42 - w, 0.42, k) - smoothstep(0.52, 0.52 + w, k)) * 0.24 * clamp(1.2 - w * 3.0, 0.0, 1.0));
  }
  if (uCover.x > 0.0 && vFloor != 4) c = mix(c, vec3(0.80, 0.84, 0.90), uCover.x * (vFloor == 1 ? 0.35 : 0.85) * smoothstep(0.2, 0.6, fine.g + 0.25));
  // Where the houses end for the eye the ground takes their colour, all but water and green.
  if (vFloor != 4 && vFloor != 3) c = mix(c, uRoofs * (0.66 + 0.6 * big.g), smoothstep(uGrow.y * 0.7, uGrow.x * 0.95, vAway) * 0.8);
  c *= vec3(1.0, 0.97, 0.92);
  gl_FragColor = inked(throughAir(c, vAway));
}`;
export function streetMaterial(uniforms: Record<string, IUniform>, highAt: HighAt): ShaderMaterial {
  return new ShaderMaterial({ name: 'cities streets', vertexShader: streetVertex(highAt), fragmentShader: STREET_FRAGMENT, uniforms, side: 2, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
}
