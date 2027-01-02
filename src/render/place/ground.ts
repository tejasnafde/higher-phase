// The land: one mesh for each place, and under all of them one flat sheet of the country. Both are painted by the same
// words, so that the edge of the data does not show.
import { ShaderMaterial, type IUniform } from 'three';
import { COMMON, COUNTRY, PAINTS, PLACE, vec } from './glsl';
import { PIECE, STREET } from './fabric';

const P = PIECE.toFixed(1);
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

const FRAGMENT = /* glsl */ `
${COMMON}
#ifdef PLACED
${PLACE}
uniform sampler2DArray uPieces;
uniform sampler2D uReach;    // half minutes to the spot in the hand
uniform sampler2D uUnder;    // what the cells under it are
uniform vec4 uGhost;         // its cells in metres: west, north, east, south
uniform vec3 uHand;          // whether a building is held, whether it may stand, how strong the rings are
uniform vec4 uQuarters[16];  // x, z, a share from nought to one, and whether there is a quarter
uniform vec2 uLook;          // who travels too long; what is missing
#endif
${COUNTRY}
${PAINTS}
varying vec3 vAt;
void main() {
  vec2 p = vAt.xz;
  float px = max(length(dFdx(p)), length(dFdy(p)));
  vec4 n = roughAt(p, px), m = broadAt(p, px);
  vec4 here = countryAt(p, px);
  float sea = (0.5 - here.r) * 9000.0 + (n.g - 0.5) * 900.0 * smoothstep(3000.0, 300.0, px);
  vec3 c;
  float water;
#ifdef PLACED
  vec2 uv = onSheet(p);
  vec4 kind = texture(uKinds, uv), fact = texture(uFacts, uv);
  float edge = min(min(p.x, p.y), min(uGrid.x - p.x, uGrid.y - p.y));
  float known = smoothstep(300.0, 2400.0, edge + (m.g - 0.5) * 2600.0 + (n.g - 0.5) * 2400.0);
  float rag = ragged(p) * clamp(1.5 - px / 90.0, 0.0, 1.0);
  float w = clamp(px / 420.0, 0.012, 0.5);
  float town = smoothstep(0.47 - w, 0.47 + w, kind.r + rag * 0.8);
  c = fieldAt(p, n, m);
  c = mix(c, wildAt(p, n, m), smoothstep(0.46 - w, 0.46 + w, kind.b + rag));
  c = mix(c, woodAt(p, n, px), smoothstep(0.45 - w, 0.45 + w, kind.g + rag));
  // Mangrove: dark, with the mud of its creeks showing.
  vec4 t = texture(uNoise, p / 620.0);
  vec3 swamp = mix(${vec('#3c5a48')}, ${vec('#5f7c5c')}, t.g);
  swamp = mix(swamp, ${vec('#8d8a72')}, smoothstep(0.035, 0.0, abs(t.r - 0.5)) * clamp(1.2 - px / 30.0, 0.0, 1.0) * 0.8);
  c = mix(c, swamp, smoothstep(0.45 - w, 0.45 + w, kind.a + rag * 0.7));
  if (town > 0.003) {
    vec2 s = toStreets(p) / ${P};
    ivec2 cell = ivec2(floor(s));
    int turns;
    int piece = pieceOf(cell, turns);
    vec2 u = fract(s) - 0.5, dx = dFdx(toStreets(p) / ${P}), dy = dFdy(toStreets(p) / ${P});
    if ((turns & 1) == 1) { u = vec2(u.y, -u.x); dx = vec2(dx.y, -dx.x); dy = vec2(dy.y, -dy.x); }
    if (turns > 1) { u = -u; dx = -dx; dy = -dy; }
    vec3 h = textureGrad(uPieces, vec3(u + 0.5, float(piece)), dx, dy).rgb;
    // Main streets follow some of the lines of the grid.
    vec2 line = floor(s + 0.5), off = abs(s - line) * ${P};
    float px2 = px * 1.2;
    float main_ = max(step(0.62, lot(ivec2(int(line.x), 3), 5).a) * (1.0 - smoothstep(${(STREET / 2 - 1).toFixed(1)} - 0.5, ${(STREET / 2 - 1).toFixed(1)} + px2, off.x)), step(0.62, lot(ivec2(7, int(line.y)), 6).a) * (1.0 - smoothstep(${(STREET / 2 - 1).toFixed(1)} - 0.5, ${(STREET / 2 - 1).toFixed(1)} + px2, off.y)));
    h = mix(h, ${vec('#756b62')}, main_ * 0.8 * (1.0 - smoothstep(18.0, 60.0, px)));
    h *= 0.88 + 0.24 * texture(uNoise, p / 2600.0).g;
    c = mix(c, h, town);
  }
  c = mix(countryside(p, here, n, m, px), c * mix(0.16, 1.0, pow(min(fact.a, 1.5), 1.7) * 0.97 + 0.03), known);
  // Past the border the land goes on as it is. The border is one thin line with a faint band on its inner side.
  float in_ = fact.g, wi = max(fwidth(in_), 1e-5), off_ = (in_ - 0.5) / wi;
  c = mix(c, ${vec('#8c1a1a')}, smoothstep(7.0, 0.5, off_) * step(0.0, off_) * 0.22 * step(wi, 0.45));
  c = mix(c, ${vec('#5e1414')}, (1.0 - smoothstep(0.6, 1.5, abs(off_))) * 0.8 * known * (1.0 - smoothstep(500.0, 1400.0, px)));
  float out_ = fact.r;
#ifdef COAST
  float shore = out_;
#else
  float shore = mix(sea, out_, known);
#endif
#else
  c = countryside(p, here, n, m, px);
  float shore = sea;
#endif
#ifdef PLACED
  float inside = step(0.5, in_) * step(out_, 0.0);
  if (uLook.x + uLook.y > 0.01) {
    // The land steps back, and what is asked is printed over it in one ink.
    float l = dot(c, vec3(0.3, 0.6, 0.1)), on = max(uLook.x, uLook.y);
    c = mix(c, vec3(0.30 + l * 0.75) * vec3(1.02, 0.96, 0.84), on * 0.8);
    float a = 1e12, b = 1e12, share = 0.0;
    for (int i = 0; i < 16; i++) if (uQuarters[i].w > 0.5) { float d = length(p - uQuarters[i].xy); if (d < a) { b = a; a = d; share = uQuarters[i].z; } else b = min(b, d); }
    float u = (p.x + p.y) * 0.7071 / max(exp2(ceil(log2(px * 9.0))), 4.0), wu = fwidth(u), thick = share * 0.46;
    float ink = 1.0 - smoothstep(thick - wu, thick + wu, abs(fract(u) - 0.5));
    c = mix(c, ${vec('#a3121a')}, ink * inside * step(0.02, share) * on * (0.45 + 0.5 * max(kind.r, 0.25)));
    c = mix(c, ${vec('#2a2420')}, (1.0 - smoothstep(px * 0.8, px * 1.9, (b - a) * 0.5)) * inside * on * 0.65);
  }
  if (uHand.z > 0.01) {
    float t = texture(uReach, p / uGrid.xy).r * 127.5, wt = max(fwidth(t), 0.02);
    vec3 green = ${vec('#4f7d3a')}, amber = ${vec('#d08a1e')}, red = ${vec('#b3231d')};
    vec3 zone = t < 20.0 ? green : t < 45.0 ? amber : red;
    float u = (p.x - p.y) * 0.7071 / max(exp2(ceil(log2(px * 7.0))), 4.0), k = step(0.5, fract(u));
    c = mix(c, zone, inside * uHand.z * step(t, 90.0) * (0.20 + 0.14 * k));
    c = mix(c, c * 0.62 + 0.05, inside * uHand.z * smoothstep(90.0, 92.0, t));
    for (int i = 0; i < 3; i++) { float at = i == 0 ? 20.0 : i == 1 ? 45.0 : 90.0; float e = abs(t - at) / wt; c = mix(c, i == 0 ? green * 0.6 : i == 1 ? amber * 0.75 : red * 0.8, (1.0 - smoothstep(1.3, 2.4, e)) * inside * uHand.z); }
  }
  if (uHand.x > 0.5) {
    vec2 g = (p - uGhost.xy) / 250.0, n_ = (uGhost.zw - uGhost.xy) / 250.0;
    // The cells round it, so that one sees the grid it goes by.
    float far_ = length(max(max(-g, g - n_), 0.0)), wg = max(fwidth(g.x), fwidth(g.y));
    vec2 q = abs(fract(g + 0.5) - 0.5);
    float grid = (1.0 - smoothstep(0.0, wg * 1.3 + 0.008, min(q.x, q.y))) * (1.0 - smoothstep(0.5, 6.0, far_)) * (1.0 - smoothstep(0.15, 0.5, wg));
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
  float soft = max(px * 0.8, 1.5);
  water = smoothstep(-soft, soft, shore);
  // A strip of sand or stone along the shore, and one dark line where land and water meet.
  c = mix(c, ${vec('#d8c699')}, smoothstep(-34.0, -12.0, shore) * (1.0 - smoothstep(6.0, 20.0, px)) * 0.8);
  c = mix(c, waterAt(p, max(shore, 0.0), px, n), water);
  c = mix(c, ${vec('#1d2a2c')}, (1.0 - smoothstep(0.55, 1.5, abs(shore) / max(px, 0.8))) * 0.6 * (1.0 - smoothstep(500.0, 1500.0, px)));
  gl_FragColor = inked(throughAir(c, length(vAt - uEye)));
}`;

export function groundMaterial(uniforms: Record<string, IUniform>, placed: boolean, coast: boolean): ShaderMaterial {
  return new ShaderMaterial({ name: placed ? 'ground of a place' : 'country', vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, defines: { ...(placed ? { PLACED: '' } : {}), ...(coast ? { COAST: '' } : {}) } });
}
