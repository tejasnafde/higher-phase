// The land: one mesh for each place, and under all of them one flat sheet of the country. Both are painted by the same
// words, so that the edge of the data does not show.
import { ShaderMaterial, type IUniform } from 'three';
import type { Kit } from './kit';
import { COMMON, countryOf, PAINTS, PLACE, vec } from './glsl';
import { SIZE } from '../../engine/layout';

const VERTEX = /* glsl */ `
${COMMON}
uniform vec3 uShift;
#ifdef PLACED
${PLACE}
#endif
varying vec3 vAt;
void main() {
  vec3 at = position;
#ifdef PLACED
  at.y = highAt(at.xz);
#endif
  vAt = at;
  gl_Position = projectionMatrix * viewMatrix * vec4(at + uShift, 1.0);
#ifndef PLACED
  // The country lies behind everything.
  gl_Position.z = gl_Position.w * 0.99999;
#endif
}`;

/** Zones of land that must stay empty, at most. */
export const KEPT = 8;
const fragment = (kit: Kit): string => /* glsl */ `
${COMMON}
#ifdef PLACED
${PLACE}
uniform vec4 uKeep[${KEPT}];   // land that must stay empty: its middle and how far round
uniform float uWay[${SIZE.Q}];   // how long they travel from each quarter, by travel.ts
uniform sampler2D uUnder;    // what the cells under it are
uniform vec4 uGhost;         // its cells in metres: west, north, east, south
uniform vec3 uHand;          // whether a building is held, whether it may stand, whether the towns show how long they travel
uniform vec4 uQuarters[${SIZE.Q}];  // x, z, a share from nought to one, and whether there is a quarter
#endif
uniform vec2 uLook;          // who travels too long; what is missing
${countryOf(kit)}
${PAINTS}
varying vec3 vAt;
void main() {
  vec2 p = vAt.xz, q = p + uCorner;
  float px = max(length(dFdx(p)), length(dFdy(p)));
  vec4 n = roughAt(q, px);
  float soft = max(px * 0.8, 1.5), known = 0.0;
  vec3 c = vec3(0.0);
#ifdef PLACED
  vec2 uv = onSheet(p);
  vec4 own = texture(uKinds, uv), fact = texture(uFacts, uv);
  float edge = min(min(p.x, p.y), min(uGrid.x - p.x, uGrid.y - p.y)), in_ = fact.g, out_ = fact.r, wi = max(fwidth(in_), 1e-5);
  // What was counted in cells goes over into what was counted from afar, kind by kind, so that a wood goes on as a wood.
  known = smoothstep(200.0, 3600.0, edge + (n.g - 0.5) * 2600.0 + (n.r - 0.5) * 1800.0) * (1.0 - smoothstep(450.0, 1300.0, px));
  Beyond b = Beyond(vec4(0.0), out_, 1.0, 0.0);
  if (known < 0.999) b = beyondAt(q, px, n);
#ifdef COAST
  float shore = out_;
#else
  float shore = mix(b.sea, out_, max(known, step(0.0, out_) * step(1200.0, edge) * (1.0 - smoothstep(450.0, 1300.0, px))));
#endif
#else
  Beyond b = beyondAt(q, px, n);
  float shore = b.sea;
#endif
  float water = smoothstep(-soft, soft, shore);
  // Under the sea there is nothing to paint.
  if (water < 0.997) {
  float light = b.light, crowd = b.crowd;
  // The edges of what was counted from afar are drawn by chance.
  vec4 kind = b.kind;
  kind.rgb += ((n.g - 0.5) * 0.42 + (texture(uNoise, q / 610.0).g - 0.5) * 0.24) * clamp(1.5 - px / 160.0, 0.0, 1.0) * step(0.03, b.kind.rgb);
#ifdef PLACED
  float rag = ragged(p) * clamp(1.5 - px / 90.0, 0.0, 1.0);
  kind = mix(kind, own + rag * vec4(0.8, 1.0, 1.0, 0.7), known);
  light = mix(light, mix(0.16, 1.0, pow(min(fact.a, 1.5), 1.7) * 0.97 + 0.03), known);
  crowd = mix(crowd, fact.b, known);
#endif
  c = landAt(p, q, kind, crowd, n, px);
#ifdef PLACED
  // Where houses gave way to a street or a yard there is trodden earth and weeds, and not the picture of their roofs.
  float bare = smoothstep(0.42, 0.58, texture(uClear, p / uGrid.xy).r) * kind.r * (1.0 - smoothstep(9.0, 26.0, px));
  if (bare > 0.01) { vec4 e = texture(uNoise, q / 130.0); c = mix(c, mix(${vec('#ab9878')}, ${vec('#8f9560')}, smoothstep(0.5, 0.68, e.g)) * (0.92 + 0.16 * e.a), bare); }
#endif
  c *= light;
#ifdef PLACED
  // Past the border the land goes on as it is. The border is one thin line with a faint band on its inner side.
  float off_ = (in_ - 0.5) / wi;
  c = mix(c, ${vec('#8c1a1a')}, smoothstep(7.0, 0.5, off_) * step(0.0, off_) * 0.22 * step(wi, 0.45));
  c = mix(c, ${vec('#5e1414')}, (1.0 - smoothstep(0.6, 1.5, abs(off_))) * 0.8 * known * (1.0 - smoothstep(500.0, 1400.0, px)));
#endif
  // Under a question the land steps back, and what is asked is printed over it in one ink.
  float on = max(uLook.x, uLook.y);
  c = mix(c, vec3(0.30 + dot(c, vec3(0.3, 0.6, 0.1)) * 0.75) * vec3(1.02, 0.96, 0.84), on * 0.8);
#ifdef PLACED
  float inside = step(0.5, in_) * step(out_, 0.0);
  if (on > 0.01) {
    float a = 1e12, b = 1e12, share = 0.0;
    for (int i = 0; i < ${SIZE.Q}; i++) if (uQuarters[i].w > 0.5) { float d = length(p - uQuarters[i].xy); if (d < a) { b = a; a = d; share = uQuarters[i].z; } else b = min(b, d); }
    float u = (p.x + p.y) * 0.7071 / max(exp2(ceil(log2(px * 9.0))), 4.0), wu = fwidth(u), thick = share * 0.46;
    float ink = 1.0 - smoothstep(thick - wu, thick + wu, abs(fract(u) - 0.5));
    c = mix(c, ${vec('#a3121a')}, ink * inside * step(0.02, share) * on * 0.9 * smoothstep(0.3, 0.6, own.r));
    c = mix(c, ${vec('#2a2420')}, (1.0 - smoothstep(px * 0.8, px * 1.9, (b - a) * 0.5)) * inside * on * 0.65);
  }
  // Only where people live is anything said of their way: the town takes the colour of its quarter, and no field does.
  if (uHand.z > 0.01) {
    float a = 1e12, of = 0.0;
    for (int i = 0; i < ${SIZE.Q}; i++) if (uQuarters[i].w > 0.5) { float d = length(p - uQuarters[i].xy); if (d < a) { a = d; of = uWay[i]; } }
    vec3 ink = of < 1.5 ? ${vec('#4f8a4c')} : of < 2.5 ? ${vec('#dc9a24')} : of < 3.5 ? ${vec('#b02a22')} : ${vec('#9a958a')};
    c = mix(c, ink * (0.55 + 0.9 * dot(c, vec3(0.3, 0.6, 0.1))), inside * uHand.z * smoothstep(0.35, 0.65, kind.r) * smoothstep(6.0, 20.0, px) * 0.62);
  }
  // Land that must stay empty looks like a closed road: black and yellow bars along its edge, and crossed thin inside. Travel never looks so.
  for (int i = 0; i < ${KEPT}; i++) if (uKeep[i].z > 0.0) {
    // Its bars keep one size on the ground, so that they do not bend with the distance.
    vec2 o = p - uKeep[i].xy; float d = length(o) - uKeep[i].z, wide = exp2(floor(log2(uFar * 0.011) + 0.5)), band = wide * 0.9;
    if (d < px * 2.0) {
      float u = (p.x + p.y) * 0.7071 / (wide * 2.2), v = (p.x - p.y) * 0.7071 / (wide * 2.2), line = max(1.0 - smoothstep(0.03, 0.09, abs(fract(u) - 0.5)), 1.0 - smoothstep(0.03, 0.09, abs(fract(v) - 0.5)));
      c = mix(c, ${vec('#1b1a1c')}, line * 0.5 * smoothstep(-band, -band - px, d));
      float round_ = atan(o.y, o.x) * floor(uKeep[i].z * 3.0 / wide + 0.5) * 0.15915 * 2.0, bar = smoothstep(0.42, 0.58, abs(fract(round_) - 0.5) * 2.0);
      c = mix(c, mix(${vec('#1b1a1c')}, ${vec('#e8b62c')}, bar), smoothstep(-band - px, -band, d) * (1.0 - smoothstep(0.0, px, d)));
    }
  }
  if (uHand.x > 0.5) {
    vec2 g = (p - uGhost.xy) / 250.0, n_ = (uGhost.zw - uGhost.xy) / 250.0;
    // The cells round it, so that one sees the grid it goes by.
    float far_ = length(max(max(-g, g - n_), 0.0)), wg = max(fwidth(g.x), fwidth(g.y));
    vec2 q = abs(fract(g + 0.5) - 0.5);
    float grid = (1.0 - smoothstep(0.0, wg * 1.3 + 0.008, min(q.x, q.y))) * (1.0 - smoothstep(0.3, 2.5, far_)) * (1.0 - smoothstep(0.15, 0.5, wg));
    c = mix(c, ${vec('#f6eed9')}, grid * 0.6);
    if (far_ <= 0.0) {
      float what = floor(texture(uUnder, g / n_).r * 255.0 + 0.5);
      vec3 ink = what < 1.5 ? ${vec('#5d8a45')} : what < 2.5 ? ${vec('#d08a1e')} : ${vec('#b3231d')};
      float u = (g.x + g.y) * 4.0, wu = fwidth(u);
      // Farmland that would go is ruled; a cell that refuses is crossed both ways.
      float rule = what < 1.5 ? 1.0 : smoothstep(0.24 - wu, 0.24 + wu, abs(fract(u) - 0.5));
      if (what > 2.5) { float v = (g.x - g.y) * 4.0; rule = max(rule, smoothstep(0.24 - wu, 0.24 + wu, abs(fract(v) - 0.5))); }
      c = mix(c, ink, 0.34 + 0.5 * rule * (what < 1.5 ? 0.5 : 1.0));
    }
    vec2 rim = abs(p - (uGhost.xy + uGhost.zw) * 0.5) - (uGhost.zw - uGhost.xy) * 0.5;
    float line = abs(max(rim.x, rim.y));
    c = mix(c, uHand.y > 0.5 ? ${vec('#f6eed9')} : ${vec('#b3231d')}, 1.0 - smoothstep(px * 1.4, px * 2.6, line));
  }
#endif
  // A strip of sand or stone along the shore, and one dark line where land and water meet.
  c = mix(c, ${vec('#d8c699')}, smoothstep(-34.0, -12.0, shore) * (1.0 - smoothstep(6.0, 20.0, px)) * 0.8);
  }
  if (water > 0.003) c = mix(c, waterAt(q, max(shore, 0.0), px, n), water);
  c = mix(c, ${vec('#1d2a2c')}, (1.0 - smoothstep(0.55, 1.5, abs(shore) / max(px, 0.8))) * 0.6 * (1.0 - smoothstep(500.0, 1500.0, px)));
  gl_FragColor = inked(throughAir(c, length(vAt - uEye)));
}`;

export function groundMaterial(uniforms: Record<string, IUniform>, kit: Kit, placed: boolean, coast: boolean): ShaderMaterial {
  return new ShaderMaterial({ name: placed ? 'ground of a place' : 'country', vertexShader: VERTEX, fragmentShader: fragment(kit), uniforms, defines: { ...(placed ? { PLACED: '' } : {}), ...(coast ? { COAST: '' } : {}) } });
}
