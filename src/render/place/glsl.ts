// What the shaders of the map have in common: where a point of a place lies, how high, which piece of town is there, and
// the light and the air. Light is flat and hard, as in a print: three tones, and a shadow with an edge.
import { ROOFS, WALLS, PIECE, TOWNS, FIELDS } from './fabric';
import { SUN, STEEP } from './sheet';

export const linear = (hex: string): readonly [number, number, number] => [1, 3, 5].map((i) => { const v = parseInt(hex.slice(i, i + 2), 16) / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }) as unknown as readonly [number, number, number];
const f = (v: number): string => { const s = v.toFixed(5); return s.includes('.') ? s : `${s}.0`; };
export const vec = (hex: string): string => `vec3(${linear(hex).map(f).join(', ')})`;
const list = (name: string, all: readonly string[]): string => `const vec3 ${name}[${all.length}] = vec3[](${all.map(vec).join(', ')});`;

/** The air far off, and what lies behind the edge of the map: paper. */
export const AIR = '#d5cdb9';
/** Where the shadow of a metre of height falls. */
export const LEAN: readonly [number, number] = [-SUN[0] / SUN[1], -SUN[2] / SUN[1]];

export const COMMON = /* glsl */ `
precision highp float;
precision highp int;
precision highp sampler2DArray;
uniform sampler2D uNoise;
uniform vec3 uEye;       // where the eye is, in the metres of this sheet
uniform float uFar;      // metres from the eye to what it looks at
uniform float uTime;
uniform float uSeason;
const vec3 SUN = vec3(${SUN.map(f).join(', ')});
const vec2 LEAN = vec2(${LEAN.map(f).join(', ')});
const float STEEP = ${f(STEEP)};
const vec3 AIR = ${vec(AIR)};
const vec3 SHADE = vec3(0.50, 0.49, 0.56);
vec3 throughAir(vec3 c, float far) {
  // The farther behind what one looks at, the more paper.
  float a = smoothstep(1.25, 5.5, far / uFar);
  return mix(c, AIR, a * 0.9);
}
vec4 inked(vec3 c) { return vec4(pow(max(c, 0.0), vec3(1.0 / 2.2)), 1.0); }
`;

/** The sheet of one place. `p` is metres from its north-west corner. */
export const PLACE = /* glsl */ `
uniform sampler2D uKinds;
uniform sampler2D uFacts;
uniform sampler2D uHigh;
uniform sampler2D uClear;
uniform vec4 uSheet;     // metres it goes past the corner, west and north; its sides
uniform vec4 uGrid;      // sides of the place in metres; cosine and sine of the way its streets run
uniform vec4 uTowns;     // how many of its towns are lanes, towers and sheds; people on a hectare where towns grow high
vec2 onSheet(vec2 p) { return (p + uSheet.xy) / uSheet.zw; }
float highAt(vec2 p) { return textureLod(uHigh, p / uGrid.xy, 0.0).r * STEEP; }
// Streets run by a grid that the land has bent.
vec2 bent(vec2 q) { return vec2(sin(q.y * 0.00187 + 1.3) * 92.0 + sin(q.y * 0.00071 + q.x * 0.00042) * 150.0, sin(q.x * 0.00163 + 0.4) * 88.0 + sin(q.x * 0.00083 - q.y * 0.00037 + 2.0) * 140.0); }
vec2 toStreets(vec2 p) { vec2 q = vec2(p.x * uGrid.z + p.y * uGrid.w, -p.x * uGrid.w + p.y * uGrid.z); return q + bent(q); }
vec2 fromStreets(vec2 s) { vec2 q = s; for (int i = 0; i < 4; i++) q = s - bent(q); return vec2(q.x * uGrid.z - q.y * uGrid.w, q.x * uGrid.w + q.y * uGrid.z); }
vec4 lot(ivec2 c, int k) { return texelFetch(uNoise, ivec2((c.x * 7 + k * 53) & 255, (c.y * 11 + k * 29) & 255), 0); }
// Which list a piece of town follows, from how many live there and from chance.
int pieceOf(ivec2 c, out int turns) {
  vec2 mid = fromStreets((vec2(c) + 0.5) * ${f(PIECE)});
  float crowd = textureLod(uFacts, onSheet(mid), 0.0).b * (0.72 + 0.56 * texture(uNoise, mid / 5200.0).r) * uTowns.w;
  float a = lot(c, 0).a, b = lot(c, 1).a, hood = texture(uNoise, mid / 3900.0 + 0.37).g;
  turns = int(lot(c, 2).a * 3.99);
  int t;
  if (crowd < 26.0) t = ${TOWNS.indexOf('village')};
  else if (hood + a * 0.16 < uTowns.z) t = ${TOWNS.indexOf('sheds')};
  else if (hood + a * 0.16 > 1.0 - uTowns.x) t = ${TOWNS.indexOf('lanes')};
  else if (crowd < 95.0) t = a < 0.8 ? ${TOWNS.indexOf('sector')} : ${TOWNS.indexOf('slabs')};
  else if (a < uTowns.y) t = ${TOWNS.indexOf('towers')};
  else if (crowd < 260.0) t = b < 0.45 ? ${TOWNS.indexOf('sector')} : b < 0.8 ? ${TOWNS.indexOf('slabs')} : ${TOWNS.indexOf('courts')};
  else if (crowd < 520.0) t = b < 0.5 ? ${TOWNS.indexOf('courts')} : b < 0.75 ? ${TOWNS.indexOf('slabs')} : ${TOWNS.indexOf('centre')};
  else t = b < 0.55 ? ${TOWNS.indexOf('courts')} : ${TOWNS.indexOf('centre')};
  return t * 2 + int(b * 97.0) % 2;
}
// How ragged an edge is: a share to add to what a point is.
float ragged(vec2 p) { vec4 n = texture(uNoise, p / 1450.0), m = texture(uNoise, p / 390.0 + 0.2); return (n.g - 0.5) * 0.3 + (m.g - 0.5) * 0.2; }
`;
export const PAINTS = `${list('ROOFS', ROOFS)}\n${list('WALLS', WALLS)}`;

/** The country that nobody counted in cells: from the map of the whole Earth, and painted in with the same fields. */
export const COUNTRY = /* glsl */ `
uniform sampler2DArray uFields;
uniform sampler2D uCountry;   // land, how dry, towns, light on the hills
uniform vec4 uWindow;         // west, north, and degrees across and down
uniform vec3 uOn;             // the middle of the country sheet, and metres to a degree
uniform vec2 uCorner;         // where this sheet's corner lies on the country sheet
vec4 countryAt(vec2 p, float px) {
  vec2 on = p + uCorner;
  float lat = uOn.y - on.y / uOn.z;
  float lon = uOn.x + on.x / (uOn.z * cos(radians(lat)));
  return texture(uCountry, vec2(lon - uWindow.x, uWindow.y - lat) / uWindow.zw);
}
// Noise of two sizes that never falls into step with itself: a tile that comes again every mile would be seen from above.
vec4 roughAt(vec2 p, float px) {
  vec4 near_ = texture(uNoise, p / 1300.0), mid = texture(uNoise, vec2(p.x * 0.83 + p.y * 0.56, p.y * 0.83 - p.x * 0.56) / 7900.0 + 0.31), far_ = texture(uNoise, vec2(p.x * 0.6 - p.y * 0.8, p.y * 0.6 + p.x * 0.8) / 61000.0 + 0.17);
  vec4 farther = texture(uNoise, vec2(p.x * 0.34 + p.y * 0.94, p.y * 0.34 - p.x * 0.94) / 1700000.0 + 0.43);
  vec4 wide = mix(mix(mid, far_, smoothstep(60.0, 260.0, px) * 0.6), mix(far_, farther, 0.72), smoothstep(300.0, 1100.0, px));
  return mix(near_, wide, smoothstep(3.0, 22.0, px) * (0.72 + 0.14 * smoothstep(300.0, 1100.0, px)) + 0.14);
}
vec4 broadAt(vec2 p, float px) { return mix(texture(uNoise, p / 17000.0), texture(uNoise, vec2(p.x * 0.72 - p.y * 0.69, p.y * 0.72 + p.x * 0.69) / 730000.0 + 0.09), smoothstep(120.0, 600.0, px)); }
// A town that is not counted in cells: blocks of roofs between its streets, seen from too high up to tell them apart.
vec3 roofsAt(vec2 p, float px) {
  vec2 g = mat2(0.94, 0.34, -0.34, 0.94) * p / 250.0 + vec2(sin(p.y * 0.0007), sin(p.x * 0.0006)) * 0.5;
  float a = texelFetch(uNoise, ivec2(floor(g)) & 255, 0).a;
  vec3 c = a < 0.34 ? ${vec('#85655a')} : a < 0.6 ? ${vec('#a07364')} : a < 0.82 ? ${vec('#96897a')} : ${vec('#8c5448')};
  c = mix(c, ${vec('#8f6f62')}, clamp(px / 420.0, 0.0, 1.0));
  vec2 q = abs(fract(g) - 0.5);
  float w = px / 250.0;
  return mix(c, ${vec('#c2b49a')}, smoothstep(0.47 - w, 0.47, max(q.x, q.y)) * 0.7 * (1.0 - smoothstep(50.0, 200.0, px)));
}
vec3 fieldAt(vec2 p, vec4 n, vec4 m) {
  vec2 q = p / ${f(FIELDS)} + vec2(sin(p.y * 0.0011), sin(p.x * 0.0009)) * 0.035;
  vec3 c = texture(uFields, vec3(q, uSeason)).rgb;
  // From high up the same mile of fields must not show again and again.
  vec3 tone = mix(vec3(0.72, 0.90, 0.66), vec3(1.10, 1.02, 0.94), smoothstep(0.30, 0.66, m.g * 0.62 + n.g * 0.38));
  return c * tone * (0.84 + 0.22 * m.r + 0.12 * n.r);
}
vec3 woodAt(vec2 p, vec4 n, float px) {
  vec4 t = texture(uNoise, p / 210.0);
  float crowns = mix(0.5, t.b, clamp(1.4 - px / 9.0, 0.0, 1.0));
  return mix(${vec('#3e5532')}, ${vec('#6e8048')}, clamp(crowns * 0.75 + (n.r - 0.5) * 0.4 + 0.08, 0.0, 1.0));
}
vec3 wildAt(vec2 p, vec4 n, vec4 m) { return mix(${vec('#b7a579')}, ${vec('#cdbb90')}, n.g) * (0.86 + 0.24 * m.g); }
vec3 countryside(vec2 p, vec4 here, vec4 n, vec4 m, float px) {
  vec3 c = fieldAt(p, n, m);
  float dry = smoothstep(0.56, 0.86, here.g + (n.g - 0.5) * 0.1);
  c = mix(c, wildAt(p, n, m) * vec3(1.06, 1.0, 0.92), dry * 0.75);
  float steep = abs(here.a - 0.5) * 2.0;
  c = mix(c, woodAt(p, n, px), smoothstep(0.10, 0.42, steep + (n.g - 0.5) * 0.24) * (1.0 - dry * 0.7));
  float w = clamp(px / 600.0, 0.03, 0.5);
  // Villages: one to some square miles, never two alike.
  if (px < 420.0) {
    vec2 g = p / 2900.0, home = floor(g);
    vec4 a = texelFetch(uNoise, ivec2(home * vec2(3.0, 5.0)) & 255, 0);
    float big = 150.0 + 420.0 * a.a * a.a, far = length((g - home - 0.5 - (vec2(fract(a.a * 37.0), fract(a.a * 91.0)) - 0.5) * 0.6) * 2900.0) + (texture(uNoise, p / 1100.0).g - 0.5) * 520.0;
    c = mix(c, roofsAt(p, px), (1.0 - smoothstep(big - px, big + px, far)) * step(0.3, fract(a.a * 13.0)) * (1.0 - smoothstep(160.0, 420.0, px)) * (1.0 - dry * 0.6));
  }
  float city = here.b + (n.g - 0.5) * 0.5 + (n.b - 0.5) * 0.35;
  c = mix(c, roofsAt(p, px), smoothstep(0.42 - w * 0.6, 0.42 + w * 0.6, city));
  return c * (0.74 + 0.52 * here.a);
}
// Water as an engraver cuts it: dark and still, with lines that follow the shore and thin out.
vec3 waterAt(vec2 p, float out_, float px, vec4 n) {
  vec3 c = mix(${vec('#4d8084')}, ${vec('#1f4450')}, smoothstep(0.0, 2600.0, out_ + (n.r - 0.5) * 700.0));
  float gap = max(px * 9.0, 7.0), u = out_ / gap + sin(uTime * 0.35) * 0.16, k = fract(u), w = min(fwidth(u), 0.5);
  float line = smoothstep(0.5 - 0.13 - w, 0.5 - 0.13 + w, k) * (1.0 - smoothstep(0.5 + 0.13 - w, 0.5 + 0.13 + w, k));
  c = mix(c, ${vec('#a9c4b8')}, line * exp(-u / 3.6) * 0.62 * (1.0 - smoothstep(2600.0, 5200.0, out_)) * (1.0 - smoothstep(0.7, 1.4, w * 3.0)) * (1.0 - smoothstep(200.0, 520.0, px)));
  return c;
}
`;
