// What the shaders of the map have in common: where a point of a place lies, how high, which piece of town is there, and
// the light and the air. Light is flat and hard, as in a print: three tones, and a shadow with an edge.
import { ROOFS, WALLS, PIECE, FIELDS } from './fabric';
import { SPOT, type Kit } from './kit';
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

/** How a town is laid out: the same in a place and in the country round it. */
export const STREETS = /* glsl */ `
uniform vec4 uGrid;      // sides of the place in metres; cosine and sine of the way its streets run
uniform vec4 uTowns;     // how many of its towns are lanes, towers and sheds; people on a hectare where towns grow high
uniform vec4 uKnots[8];   // old towns and colonies: the middle, along the streets; one over the radius; 1 for old, -1 for a colony, 0 ends the list
// How much a point belongs to an old town, and to a colony that nobody laid out.
vec2 knotAt(vec2 q) {
  vec2 k = vec2(0.0);
  for (int i = 0; i < 8; i++) {
    if (uKnots[i].w == 0.0) break;
    vec2 d = (q - uKnots[i].xy) * uKnots[i].z;
    float f = smoothstep(0.0, 0.7, 1.0 - dot(d, d));
    k = max(k, uKnots[i].w > 0.0 ? vec2(f, 0.0) : vec2(0.0, f));
  }
  return k;
}
// Streets run by a grid that the land has bent. In an old town they wind, in a colony they are crooked. The same sums are in one.ts.
vec2 bent(vec2 q) {
  vec2 k = knotAt(q), b = vec2(sin(q.y * 0.00187 + 1.3) * 92.0 + sin(q.y * 0.00071 + q.x * 0.00042) * 150.0, sin(q.x * 0.00163 + 0.4) * 88.0 + sin(q.x * 0.00083 - q.y * 0.00037 + 2.0) * 140.0);
  if (k.x > 0.0) b += k.x * vec2(sin(q.y * 0.0098 + 0.7) * 27.0 + sin(q.y * 0.021 + q.x * 0.004) * 6.0, sin(q.x * 0.0107 + 2.1) * 25.0 + sin(q.x * 0.019 - q.y * 0.005) * 6.0);
  if (k.y > 0.0) b += k.y * vec2(sin(q.y * 0.017 + 1.9) * 10.0 + sin(q.x * 0.006 + q.y * 0.011) * 11.0, sin(q.x * 0.0155 + 0.3) * 11.0 + sin(q.y * 0.007 - q.x * 0.010) * 11.0);
  return b;
}
vec2 alongGrid(vec2 p) { return vec2(p.x * uGrid.z + p.y * uGrid.w, -p.x * uGrid.w + p.y * uGrid.z); }
vec2 toStreets(vec2 p) { vec2 q = alongGrid(p); return q + bent(q); }
vec2 fromStreets(vec2 s) { vec2 q = s; for (int i = 0; i < 4; i++) q = s - bent(q); return vec2(q.x * uGrid.z - q.y * uGrid.w, q.x * uGrid.w + q.y * uGrid.z); }
vec4 lot(ivec2 c, int k) { return texelFetch(uNoise, ivec2((c.x * 7 + k * 53) & 255, (c.y * 11 + k * 29) & 255), 0); }
`;

/** The sheet of one place. `p` is metres from its north-west corner. */
export const PLACE = /* glsl */ `
uniform sampler2D uKinds;
uniform sampler2D uFacts;
uniform sampler2D uHigh;
uniform sampler2D uClear;   // where no house may stand; and where a town has grown round what was built
uniform vec4 uSheet;     // metres it goes past the corner, west and north; its sides
${STREETS}
vec2 onSheet(vec2 p) { return (p + uSheet.xy) / uSheet.zw; }
float highAt(vec2 p) { return textureLod(uHigh, p / uGrid.xy, 0.0).r * STEEP; }
float grownAt(vec2 p) { return textureLod(uClear, p / uGrid.xy, 0.0).g; }
// How ragged an edge is: a share to add to what a point is.
float ragged(vec2 p) { vec4 n = texture(uNoise, p / 1450.0), m = texture(uNoise, p / 390.0 + 0.2); return (n.g - 0.5) * 0.3 + (m.g - 0.5) * 0.2; }
`;
/** The question a block asks, for the two shaders that need its answer: which list, less than nought for a park, and by how many quarters it is turned. */
export const standing = (kit: Kit): string => /* glsl */ `
${SPOT}
uniform int uCity;
${kit.choose}
int pieceFor(ivec2 c, vec2 mid, float people, float core, out int turns) {
  // Wards: blocks built together are of one kind and lie one way. Their edges wander, so that no larger grid shows.
  vec2 wander = texture(uNoise, mid / 2900.0 + 0.11).rg - 0.5;
  ivec2 ward = ivec2(floor((vec2(c) + wander * 7.0) / vec2(4.0, 3.0)));
  vec4 own = lot(c, 2);
  turns = int((own.a < 0.12 ? fract(own.a * 51.0) : lot(ward, 5).a) * 3.99);
  return standsHere(Spot(c, uCity, people * (0.72 + 0.56 * texture(uNoise, mid / 5200.0).r), core, texture(uNoise, mid / 3900.0 + 0.37).g, lot(ward, 4).a, lot(c, 0).a, lot(c, 1).a, knotAt(alongGrid(mid))));
}
#ifdef PLACED
uniform sampler2D uCore;   // metres to the middle of the nearest quarter, as a share of 20 km
int pieceOf(ivec2 c, out int turns) {
  vec2 mid = fromStreets((vec2(c) + 0.5) * ${f(PIECE)});
  // A town frays out: its last blocks are thin and green, whatever the count of their quarter says.
  float grown = grownAt(mid), fray = mix(0.28, 1.0, smoothstep(0.50, 0.92, textureLod(uKinds, onSheet(mid), 0.0).r));
  return pieceFor(c, mid, max(textureLod(uFacts, onSheet(mid), 0.0).b * fray, grown * 110.0), textureLod(uCore, mid / uGrid.xy, 0.0).r * 20000.0, turns);
}
#endif
`;
export const PAINTS = `${list('ROOFS', ROOFS)}\n${list('WALLS', WALLS)}`;

/** The country that nobody counted in cells of 250 m: counted in points of a kilometre, and painted in the same way. */
export const countryOf = (kit: Kit): string => /* glsl */ `
#ifndef PLACED
${STREETS}
#endif
${standing(kit)}
const vec3 TINT[${kit.tint.length}] = vec3[](${kit.tint.map((t) => `vec3(${t.map(f).join(', ')})`).join(', ')});
uniform sampler2DArray uFields;
uniform sampler2DArray uPieces;
uniform sampler2D uLand;      // trees, town and open land, as shares
uniform sampler2D uLight;     // light on the hills, water
uniform sampler2D uCountry;   // beyond that window, from the map of the Earth: land, how dry, towns, light on the hills
uniform vec4 uWindow;         // west, north, and degrees across and down: of the map of the Earth
uniform vec4 uNear;           // and of the finer two
uniform vec3 uOn;             // the middle of the country sheet, and metres to a degree
uniform vec2 uCorner;         // where this sheet's corner lies on the country sheet
struct Beyond { vec4 kind; float sea; float light; float crowd; };
// Noise of several sizes that never falls into step with itself: a tile that comes again every mile would be seen from above.
vec4 roughAt(vec2 q, float px) {
  vec4 near_ = texture(uNoise, q / 1300.0), mid = texture(uNoise, vec2(q.x * 0.83 + q.y * 0.56, q.y * 0.83 - q.x * 0.56) / 7900.0 + 0.31), far_ = texture(uNoise, vec2(q.x * 0.6 - q.y * 0.8, q.y * 0.6 + q.x * 0.8) / 61000.0 + 0.17);
  vec4 farther = texture(uNoise, vec2(q.x * 0.34 + q.y * 0.94, q.y * 0.34 - q.x * 0.94) / 1700000.0 + 0.43);
  vec4 wide = mix(mix(mid, far_, smoothstep(60.0, 260.0, px) * 0.6), mix(far_, farther, 0.72), smoothstep(300.0, 1100.0, px));
  return mix(near_, wide, smoothstep(3.0, 22.0, px) * (0.72 + 0.14 * smoothstep(300.0, 1100.0, px)) + 0.14);
}
// How much is built at a point, and round it for some miles.
vec2 builtAt(vec2 q) { float lat = uOn.y - q.y / uOn.z; vec2 uv = vec2(uOn.x + q.x / (uOn.z * cos(radians(lat))) - uNear.x, uNear.y - lat) / uNear.zw; return vec2(textureLod(uLand, uv, 0.0).g, textureLod(uLand, uv, 3.0).g); }
Beyond beyondAt(vec2 q, float px, vec4 n) {
  float lat = uOn.y - q.y / uOn.z, lon = uOn.x + q.x / (uOn.z * cos(radians(lat)));
  vec2 uv = vec2(lon - uNear.x, uNear.y - lat) / uNear.zw;
  vec2 rim = min(uv, 1.0 - uv) * uNear.zw;
  float fine = smoothstep(0.0, 0.7, min(rim.x, rim.y));
  Beyond b;
  // Between its points, a kilometre apart, chance draws the edge.
  float near_ = smoothstep(700.0, 120.0, px);
  vec2 off = (vec2(n.g, n.b) - 0.5) * 0.016 * near_;
  vec3 land = texture(uLand, uv + off / uNear.zw).rgb;
  vec2 light = texture(uLight, uv).rg;
  float broad = textureLod(uLight, uv, 4.5).g;
  b.kind = vec4(land.g, land.r, land.b, 0.0);
  b.sea = light.g < 0.97 ? (light.g - 0.5) * 2300.0 : 1081.0 + max(broad - 0.55, 0.0) * 11000.0;
  b.sea += (n.g - 0.5) * 520.0 * near_ * step(b.sea, 1000.0);
  b.light = mix(1.0, pow(min(light.r * 2.0, 1.5), 1.25), 0.85);
  b.crowd = 50.0 + 300.0 * textureLod(uLand, uv, 3.0).g;
  if (fine < 1.0) {
    vec4 e = texture(uCountry, vec2(lon - uWindow.x, uWindow.y - lat) / uWindow.zw);
    vec4 kind = vec4(e.b, smoothstep(0.1, 0.42, abs(e.a - 0.5) * 2.0), smoothstep(0.5, 0.85, e.g), 0.0);
    b.kind = mix(kind, b.kind, fine);
    b.sea = mix((0.5 - e.r) * 6000.0, b.sea, fine);
    b.light = mix(0.74 + 0.52 * e.a, b.light, fine);
  }
  // Villages: none is a point of its own up there, but every point knows how much of it is built on.
  if (px < 420.0) {
    vec2 g = q / 2300.0, home = floor(g);
    vec4 a = texelFetch(uNoise, ivec2(home * vec2(3.0, 5.0)) & 255, 0);
    float far = length((g - home - 0.5 - (vec2(fract(a.a * 37.0), fract(a.a * 91.0)) - 0.5) * 0.6) * 2300.0) + (texture(uNoise, q / 1100.0).g - 0.5) * 420.0;
    b.kind.r = max(b.kind.r, 0.5 + (90.0 + 900.0 * sqrt(land.g) * (0.35 + 0.65 * a.a) - far) / 700.0 * step(0.02, land.g));
  }
  return b;
}
// Fields: plots from the picture, and groups of plots that ripen together, each a few hundred metres with edges of its own.
vec3 fieldAt(vec2 q, vec4 n, float px) {
  vec2 bend = vec2(sin(q.y * 0.0011), sin(q.x * 0.0009));
  vec3 c = texture(uFields, vec3(q / ${f(FIELDS)} + bend * 0.035, uSeason)).rgb;
  vec2 g = vec2(q.x * 0.97 + q.y * 0.24, q.y * 0.97 - q.x * 0.24) + bend * 140.0;
  float a = texelFetch(uNoise, ivec2(floor(g / vec2(520.0, 390.0) + vec2(0.0, 0.31 * floor(g.x / 520.0)))) & 255, 0).a, b = texelFetch(uNoise, ivec2(floor(g / vec2(210.0, 260.0) + vec2(0.37 * floor(g.y / 260.0), 0.0))) & 255, 0).a;
  vec3 group = a < 0.22 ? vec3(0.80, 0.93, 0.70) : a < 0.46 ? vec3(1.10, 1.03, 0.90) : a < 0.64 ? vec3(0.95, 0.88, 0.80) : vec3(1.02, 1.0, 0.98);
  c *= mix(vec3(0.98, 0.97, 0.88), group, 1.0 - smoothstep(110.0, 420.0, px));
  c *= 1.0 + (b - 0.5) * 0.24 * smoothstep(1.5, 6.0, px) * (1.0 - smoothstep(50.0, 190.0, px));
  return c * (0.95 + 0.10 * n.r);
}
vec3 woodAt(vec2 q, vec4 n, float px) {
  vec4 t = texture(uNoise, q / 210.0);
  float crowns = mix(0.5, t.b, clamp(1.4 - px / 9.0, 0.0, 1.0));
  return mix(${vec('#3e5532')}, ${vec('#6e8048')}, clamp(crowns * 0.75 + (n.r - 0.5) * 0.4 + 0.08, 0.0, 1.0));
}
vec3 wildAt(vec2 q, vec4 n) { return mix(${vec('#b7a579')}, ${vec('#cdbb90')}, n.g) * (0.92 + 0.12 * n.r); }
// A town from above. Close quarters are dark and red, wide ones pale and green, so that one finds one's way from high up.
vec3 townAt(vec2 p, vec2 q, float crowd, float px) {
  vec2 s = toStreets(p) / ${f(PIECE)}, ds = dFdx(s), dt = dFdy(s), u = fract(s) - 0.5;
  ivec2 cell = ivec2(floor(s));
  int turns;
  vec2 mid = fromStreets((vec2(cell) + 0.5) * ${f(PIECE)});
  int piece;
#ifdef PLACED
  vec2 rim = min(mid, uGrid.xy - mid);
  if (min(rim.x, rim.y) > 900.0) piece = pieceOf(cell, turns); else {
#endif
  vec2 share = builtAt(mid + uCorner);
  piece = pieceFor(cell, mid, (36.0 + 300.0 * share.y * share.y) * mix(0.5, 1.0, smoothstep(0.34, 0.85, share.x)), 16000.0 * (1.0 - smoothstep(0.1, 0.9, share.y)), turns);
#ifdef PLACED
  }
#endif
  if ((turns & 1) == 1) { u = vec2(u.y, -u.x); ds = vec2(ds.y, -ds.x); dt = vec2(dt.y, -dt.x); }
  if (turns > 1) { u = -u; ds = -ds; dt = -dt; }
  vec3 h;
  if (piece < 0) {
    // A park: lawn, two paths across it, and crowns along the edge.
    vec2 e = abs(u);
    float w = px / 250.0, path = 1.0 - smoothstep(0.012, 0.012 + w, min(abs(u.x + u.y * 0.4), abs(u.y - u.x * 0.3))), crowns = smoothstep(0.44, 0.60, texture(uNoise, q / 170.0).b * 0.6 + max(e.x, e.y) * 0.8);
    h = mix(mix(${vec('#7f9450')}, ${vec('#50693a')}, crowns), ${vec('#d6c8a4')}, path * 0.8);
    h = mix(h, ${vec('#b9a98c')}, smoothstep(0.462 - w, 0.466, max(e.x, e.y)) * (1.0 - smoothstep(0.03, 0.2, w)));
    h = mix(h, ${vec('#94906c')}, smoothstep(12.0, 55.0, px) * 0.75);
  } else {
    h = textureGrad(uPieces, vec3(u + 0.5, float(piece)), ds, dt).rgb;
    h *= mix(vec3(1.0), TINT[piece], smoothstep(5.0, 22.0, px));
    // From high up a town is one body in which its parts differ, not a board of squares.
    if (px > 12.0) {
      vec2 k = knotAt(alongGrid(p));
      vec3 body = mix(mix(${vec('#a59278')}, ${vec('#94765f')}, smoothstep(60.0, 420.0, crowd)), ${vec('#94705a')}, k.y);
      h = mix(h, mix(body, ${vec('#8c5546')}, k.x), smoothstep(12.0, 55.0, px) * 0.62);
    }
    h *= mix(vec3(1.0), mix(vec3(1.16, 1.13, 1.04), vec3(0.74, 0.63, 0.60), smoothstep(60.0, 620.0, crowd)), smoothstep(9.0, 40.0, px) * 0.85);
  }
  return h * (0.92 + 0.16 * texture(uNoise, q / 2600.0).g);
}
// Everything that is dry. kind: town, trees, open, marsh, with the noise of their edges in them already.
vec3 landAt(vec2 p, vec2 q, vec4 kind, float crowd, vec4 n, float px) {
  float w = clamp(px / 420.0, 0.012, 0.5);
  // Each is worked out only where it shows. This runs for every point of the picture, and most of them show one thing.
  float wild = smoothstep(0.46 - w, 0.46 + w, kind.b), wood = smoothstep(0.45 - w, 0.45 + w, kind.g), swampy = smoothstep(0.45 - w, 0.45 + w, kind.a), town = smoothstep(0.47 - w, 0.47 + w, kind.r);
  float over = max(max(wood, swampy), town);
  vec3 c = vec3(0.0);
  if (over < 0.997) {
    if (wild < 0.997) c = fieldAt(q, n, px);
    if (wild > 0.003) c = mix(c, wildAt(q, n), wild);
  }
  if (wood > 0.003) c = mix(c, woodAt(q, n, px), wood);
  // Mangrove: dark, with the mud of its creeks showing.
  if (swampy > 0.003) {
    vec4 t = texture(uNoise, q / 620.0);
    vec3 swamp = mix(${vec('#3c5a48')}, ${vec('#5f7c5c')}, t.g);
    swamp = mix(swamp, ${vec('#8d8a72')}, smoothstep(0.035, 0.0, abs(t.r - 0.5)) * clamp(1.2 - px / 30.0, 0.0, 1.0) * 0.8);
    c = mix(c, swamp, swampy);
  }
  if (town > 0.003) c = mix(c, townAt(p, q, crowd, px), town);
  return c;
}
// Water as an engraver cuts it: dark and still, with lines that follow the shore and thin out.
vec3 waterAt(vec2 q, float out_, float px, vec4 n) {
  vec3 c = mix(${vec('#4d8084')}, ${vec('#1f4450')}, smoothstep(0.0, mix(2600.0, 5200.0, smoothstep(200.0, 900.0, px)), out_ + (n.r - 0.5) * 700.0 * smoothstep(500.0, 100.0, px)));
  float gap = max(px * 9.0, 7.0), u = out_ / gap + sin(uTime * 0.35) * 0.16, k = fract(u), w = min(fwidth(u), 0.5);
  float line = smoothstep(0.5 - 0.13 - w, 0.5 - 0.13 + w, k) * (1.0 - smoothstep(0.5 + 0.13 - w, 0.5 + 0.13 + w, k));
  c = mix(c, ${vec('#a9c4b8')}, line * exp(-u / 3.6) * 0.62 * (1.0 - smoothstep(2600.0, 5200.0, out_)) * (1.0 - smoothstep(0.7, 1.4, w * 3.0)) * (1.0 - smoothstep(200.0, 520.0, px)));
  return c;
}
`;
