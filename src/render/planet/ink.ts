// The shaders of the world map. Everything is flat ink on a ball: one draw for
// the sea, one for all land, one for all lines. A pixel finds its own true
// place on the ball, so the faces may be made of flat triangles.
import { MARKS } from './seats';

/** Regions the sheet of facts has room for; it is so many texels wide. */
export const ROOM = 512;
/** Seats there is room for: more than ten, so that a table of sixteen fits. */
export const SEATS_ROOM = 24;

export const BALL = /* glsl */ `
precision highp float;
uniform vec3 uEye; uniform float uPixel; uniform float uDeg; // Degrees under a pixel at the middle.
const float PI = 3.14159265;
vec3 onBall(vec3 at) {
  vec3 d = normalize(at - uEye);
  float b = dot(uEye, d), left = b * b - dot(uEye, uEye) + 1.0;
  return normalize(uEye + d * (-b - sqrt(max(left, 0.0))));
}
float grain(vec2 p) { return fract(sin(dot(floor(p), vec2(12.9898, 78.233))) * 43758.5453); }
float line(float x, float wide) { float f = abs(fract(x - 0.5) - 0.5) / max(fwidth(x), 1e-6); return 1.0 - smoothstep(wide * 0.5 - 0.5, wide * 0.5 + 0.5, f); }
/** How far a point has turned from the eye: 1 in the middle, 0 at the rim. */
float facing(vec3 p) { return max(dot(p, normalize(uEye - p)), 0.0); }
/** The rim is printed darker, in steps, with the last of dusk on the left. */
vec3 rim(vec3 c, vec3 p, vec3 right) {
  float f = facing(p);
  float edge = smoothstep(0.62, 0.0, f);
  float west = smoothstep(0.1, 0.9, -dot(p, right));
  c = mix(c, c * vec3(0.42, 0.47, 0.56), edge * 0.85);
  return mix(c, vec3(0.62, 0.22, 0.13), pow(1.0 - f, 4.0) * west * 0.75);
}
vec4 relief(sampler2D sheet, vec3 p) {
  float v = asin(clamp(p.y, -1.0, 1.0)) / PI + 0.5;
  float a = atan(p.x, p.z) / (2.0 * PI) + 0.5;
  // The seam at 180 would else be drawn from the smallest copy.
  float b = fract(a + 0.5) - 0.5;
  float u = fwidth(a) < fwidth(b) + 1e-5 ? a : b;
  return texture2D(sheet, vec2(u, v)).grba; // The finest detail is kept in green, which the file format spares most.
}`;

export const SEA_VERTEX = /* glsl */ `
varying vec3 vAt;
void main() { vAt = position; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
export const SEA_FRAGMENT = /* glsl */ `
${BALL}
uniform sampler2D uRelief; uniform vec3 uRight;
varying vec3 vAt;
void main() {
  vec3 p = onBall(vAt);
  float deep = 1.0 - relief(uRelief, p).g * 2.0; // The root of the depth: 0 at the shore, 1 at 6500 metres.
  // The sea bed is printed in four flat tones.
  float w = fwidth(deep) + 0.012;
  vec3 c = vec3(0.335, 0.480, 0.490);
  c = mix(c, vec3(0.232, 0.385, 0.418), smoothstep(0.20 - w, 0.20 + w, deep));
  c = mix(c, vec3(0.178, 0.318, 0.362), smoothstep(0.56 - w, 0.56 + w, deep));
  c = mix(c, vec3(0.142, 0.268, 0.318), smoothstep(0.80 - w, 0.80 + w, deep));
  float lat = degrees(asin(clamp(p.y, -1.0, 1.0))), lon = degrees(atan(p.x, p.z));
  float step_ = uDeg > 0.02 ? 15.0 : 5.0;
  float net = max(line(lat / step_, 1.0), line(lon / step_, 1.0) * step(abs(fract(lon / 360.0 + 0.5) - 0.5), 0.4995) * step(abs(lat), 81.0));
  c = mix(c, vec3(0.86, 0.80, 0.64), net * 0.17);
  c += (grain(gl_FragCoord.xy / uPixel) - 0.5) * 0.018;
  gl_FragColor = vec4(rim(c, p, uRight), 1.0);
}`;

const FACTS = /* glsl */ `
uniform highp sampler2D uFacts;
vec4 fact(float region, float row) { return texture2D(uFacts, vec2((region + 0.5) / ${ROOM}.0, (row + 0.5) / 2.0)); }`;

export const LAND_VERTEX = /* glsl */ `
precision highp float;
attribute float aOwner;
varying vec3 vAt; flat varying float vOwner;
void main() { vAt = position; vOwner = aOwner; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.0); }`;
export const LAND_FRAGMENT = /* glsl */ `
${BALL}
${FACTS}
uniform sampler2D uRelief; uniform vec3 uRight;
uniform vec3 uMiddle[${SEATS_ROOM}];
uniform vec3 uLayer; // Relief, seats, people: how much of each is printed.
uniform float uHover; uniform float uPicked;
varying vec3 vAt; flat varying float vOwner;
float bar(float x, float share) { float f = abs(fract(x) - 0.5) * 2.0, w = fwidth(x) * 2.0; return smoothstep(1.0 - share - w, 1.0 - share + w, f); }
float spot(vec2 q, float r) { float d = length(fract(q) - 0.5), w = max(fwidth(q.x), fwidth(q.y)); return 1.0 - smoothstep(r - w, r + w, d); }
/** The mark of a seat: 1 where its ink is laid on. */
float mark(int kind, vec2 q) {
  if (kind == ${MARKS.indexOf('rise')}) return bar((q.x - q.y) * 0.7071, 0.34);
  if (kind == ${MARKS.indexOf('fall')}) return bar((q.x + q.y) * 0.7071, 0.34);
  if (kind == ${MARKS.indexOf('upright')}) return bar(q.x, 0.34);
  if (kind == ${MARKS.indexOf('level')}) return bar(q.y, 0.34);
  if (kind == ${MARKS.indexOf('lattice')}) return max(bar((q.x + q.y) * 0.6, 0.2), bar((q.x - q.y) * 0.6, 0.2));
  if (kind == ${MARKS.indexOf('dots')}) return max(spot(q * 0.9, 0.26), spot(q * 0.9 + 0.5, 0.26));
  if (kind == ${MARKS.indexOf('waves')}) return bar(q.y + sin(q.x * 2.6) * 0.2, 0.34);
  if (kind == ${MARKS.indexOf('crosses')}) { vec2 f = abs(fract(q * 0.8) - 0.5); float w = fwidth(q.x); return (1.0 - smoothstep(0.08, 0.08 + w, min(f.x, f.y))) * (1.0 - smoothstep(0.3, 0.3 + w, max(f.x, f.y))); }
  if (kind == ${MARKS.indexOf('bricks')}) { float row = floor(q.y); return max(bar(q.y, 0.2), bar(q.x * 0.5 + 0.5 * mod(row, 2.0), 0.1)); }
  return bar(q.y + abs(fract(q.x * 0.5) - 0.5) * 2.0, 0.34);
}
void main() {
  vec3 p = onBall(vAt);
  vec4 r = relief(uRelief, p);
  float high = max(r.g * 2.0 - 1.0, 0.0), dry = r.b, lit = r.r;
  bool nobody = vOwner > 60000.0;
  vec4 own = nobody ? vec4(0.80, 0.80, 0.74, -1.0) : fact(vOwner, 0.0);
  vec4 more = nobody ? vec4(-1.0) : fact(vOwner, 1.0);
  float lat = degrees(asin(clamp(p.y, -1.0, 1.0)));

  // Relief: paper, laid in tones by height; the slope away from the light is hatched in brown.
  vec3 low = mix(vec3(0.690, 0.655, 0.400), vec3(0.868, 0.770, 0.560), smoothstep(0.30, 0.55, dry));
  low = mix(low, vec3(0.640, 0.660, 0.520), smoothstep(50.0, 66.0, abs(lat)) * 0.8);
  float w = fwidth(high) + 0.012;
  vec3 land = low;
  land = mix(land, mix(vec3(0.800, 0.700, 0.420), vec3(0.878, 0.758, 0.530), dry), smoothstep(0.26 - w, 0.26 + w, high));
  land = mix(land, vec3(0.790, 0.612, 0.385), smoothstep(0.41 - w, 0.41 + w, high));
  land = mix(land, vec3(0.700, 0.490, 0.320), smoothstep(0.58 - w, 0.58 + w, high));
  land = mix(land, vec3(0.835, 0.760, 0.640), smoothstep(0.72, 1.0, high));
  float cold = nobody ? 1.0 : more.z;
  land = mix(land, vec3(0.850, 0.850, 0.790), cold);
  float shade = smoothstep(0.10, 1.0, clamp((0.5 - lit) * 3.6, 0.0, 1.0)), sun = smoothstep(0.05, 0.8, (lit - 0.5) * 2.2);
  // Where the paper is ruled for the seat, or for shade, the ruling keeps its place on the Earth and only its fineness follows the eye.
  float octave = log2(max(uDeg * 7.0, 1e-5));
  float fine = exp2(floor(octave));
  float over = smoothstep(0.7, 1.0, fract(octave));
  int seat = int(own.a + 0.5);
  vec3 mid = nobody || own.a < -0.5 ? vec3(0.0, 0.0, 1.0) : uMiddle[seat];
  vec3 east = normalize(vec3(mid.z, 0.0, -mid.x)), north = cross(mid, east);
  vec2 q = degrees(vec2(dot(p, east), dot(p, north)) * sqrt(2.0 / max(1.0 + dot(p, mid), 0.05)));
  // Dry land is stippled, as on an old survey.
  float sand = smoothstep(0.35, 0.6, dry) * (1.0 - smoothstep(0.3, 0.45, high)) * mix(spot(q / fine * 1.1, 0.10) + spot(q / fine * 1.1 + vec2(0.5), 0.10), spot(q / fine * 0.55, 0.10) + spot(q / fine * 0.55 + vec2(0.5), 0.10), over);
  land = mix(land, vec3(0.560, 0.400, 0.250), sand * 0.55);
  float slope = mix(bar((q.x + q.y * 0.35) / fine * 1.5, shade * 0.62), bar((q.x + q.y * 0.35) / fine * 0.75, shade * 0.62), over);
  slope = mix(slope * smoothstep(0.03, 0.09, shade), shade * 0.62, 0.35);

  // Seats: one ink each, with its own mark ruled in a darker cut of the same ink.
  vec3 ink = own.rgb;
  float laid = nobody || own.a < -0.5 ? 0.0 : mix(mark(int(more.w + 0.5), q / fine * 0.85), mark(int(more.w + 0.5), q / fine * 0.425), over);
  vec3 ofSeat = mix(ink, ink * vec3(0.60, 0.56, 0.54), laid * 0.62);

  // People: five tints by how many live on a square kilometre, in dots that grow, so that it reads without colour.
  float class_ = more.x;
  vec3 paper = vec3(0.880, 0.820, 0.670);
  float r_ = class_ < 0.5 ? 0.0 : 0.17 + class_ * 0.085;
  float tone = class_ < 0.0 ? 0.0 : mix(spot(mat2(0.7071, 0.7071, -0.7071, 0.7071) * q / fine * 1.5, r_), spot(mat2(0.7071, 0.7071, -0.7071, 0.7071) * q / fine * 0.75, r_), over);
  vec3 ofPeople = mix(paper, vec3(0.700, 0.250, 0.180), tone * (class_ < 0.5 ? 0.0 : 0.86));

  vec3 c = land * uLayer.x + ofSeat * uLayer.y + ofPeople * uLayer.z;
  c = mix(c, vec3(0.330, 0.190, 0.120), slope * (0.78 * uLayer.x + 0.30 * uLayer.y + 0.12 * uLayer.z));
  c = mix(c, vec3(0.950, 0.890, 0.740), sun * (0.40 * uLayer.x + 0.16 * uLayer.y));
  if (!nobody && abs(vOwner - uHover) < 0.5) c = mix(c, vec3(1.0, 0.965, 0.86), 0.30);
  if (!nobody && abs(vOwner - uPicked) < 0.5) c = mix(c, vec3(1.0, 0.95, 0.82), 0.38);
  c += (grain(gl_FragCoord.xy / uPixel) - 0.5) * 0.030;
  gl_FragColor = vec4(rim(c, p, uRight), 1.0);
}`;

/** Sorts of line, in the order they are drawn. The numbers are read by the shader. */
export const LINE = { river: 0, region: 1, lake: 2, seat: 3, coast: 4 } as const;

export const LINE_VERTEX = /* glsl */ `
precision highp float;
uniform vec3 uEye; uniform vec2 uSize; uniform float uPixel; uniform float uDeg;
uniform float uHover; uniform float uPicked; uniform float uOver; uniform vec3 uLayer;
attribute vec2 aCorner; attribute vec4 iEnds; attribute vec4 iSort; // Sort, region left, region right, weight.
varying vec4 vInk; varying float vAcross; varying float vHalf; varying vec3 vAt;
vec3 ball(vec2 s) { float lon = s.x * 6.2831853 - 3.14159265, lat = s.y * 3.14159265 - 1.57079633, c = cos(lat); return vec3(c * sin(lon), sin(lat), c * cos(lon)); }
void main() {
  vec3 a = ball(iEnds.xy), b = ball(iEnds.zw);
  float near = 1.0 / dot(uEye, uEye); // A point is seen when it faces the eye by more than this.
  float sort = iSort.x;
  bool mine = uOver > 0.5 && (iSort.y == uPicked || iSort.z == uPicked || iSort.y == uHover || iSort.z == uHover);
  bool picked = iSort.y == uPicked || iSort.z == uPicked;
  float close = smoothstep(0.11, 0.03, uDeg);
  float wide = 0.0; vec4 ink = vec4(0.0);
  if (uOver > 0.5) { if (mine && sort > 0.5) { wide = picked ? 3.4 : 2.0; ink = picked ? vec4(0.660, 0.090, 0.095, 1.0) : vec4(0.990, 0.950, 0.840, 1.0); } }
  else if (sort < 0.5) { wide = mix(0.5, 1.9, close) * iSort.w; ink = vec4(0.170, 0.350, 0.430, mix(0.62, 0.95, close) * (1.0 - 0.55 * uLayer.y - 0.7 * uLayer.z)); }
  else if (sort < 1.5) { wide = mix(0.75, 1.25, close); ink = vec4(0.200, 0.130, 0.100, mix(0.42, 0.72, close)); }
  else if (sort < 2.5) { wide = mix(0.7, 1.2, close); ink = vec4(0.110, 0.220, 0.270, 0.85); }
  else if (sort < 3.5) { wide = mix(2.0, 3.2, close); ink = vec4(0.085, 0.090, 0.100, 0.92); }
  else { wide = mix(0.9, 1.6, close); ink = vec4(0.070, 0.105, 0.130, 0.95); }
  vInk = ink; vAt = aCorner.x < 0.5 ? a : b;
  vec3 dir = uEye * near;
  if (wide == 0.0 || dot(a, uEye) < 1.0 || dot(b, uEye) < 1.0) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); vAcross = 0.0; vHalf = 0.0; return; }
  vec4 pa = projectionMatrix * viewMatrix * vec4(a, 1.0), pb = projectionMatrix * viewMatrix * vec4(b, 1.0);
  vec2 sa = pa.xy / pa.w * uSize * 0.5, sb = pb.xy / pb.w * uSize * 0.5;
  vec2 way = sb - sa; float long_ = length(way); way = long_ > 1e-4 ? way / long_ : vec2(1.0, 0.0);
  float half_ = wide * uPixel * 0.5 + 0.75;
  vec2 at = (aCorner.x < 0.5 ? sa - way * wide * uPixel * 0.4 : sb + way * wide * uPixel * 0.4) + vec2(-way.y, way.x) * aCorner.y * half_;
  vAcross = aCorner.y * half_; vHalf = wide * uPixel * 0.5;
  gl_Position = vec4(at / (uSize * 0.5), 0.0, 1.0);
}`;
export const LINE_FRAGMENT = /* glsl */ `
precision highp float;
uniform vec3 uEye;
varying vec4 vInk; varying float vAcross; varying float vHalf; varying vec3 vAt;
void main() {
  float a = clamp(vHalf + 0.5 - abs(vAcross), 0.0, 1.0) * min(1.0, vHalf * 2.0 + 0.2);
  float f = dot(normalize(vAt), normalize(uEye - vAt));
  gl_FragColor = vec4(vInk.rgb, vInk.a * a * smoothstep(0.0, 0.22, f));
}`;

/** Marks that stand on the map: a town, or a figure for so many people. */
export const STAMP_VERTEX = /* glsl */ `
precision highp float;
uniform vec3 uEye; uniform vec2 uSize; uniform float uPixel; uniform float uDeg;
attribute vec2 aCorner; attribute vec4 iAt; // Place on the ball and the size: degrees for a figure, a weight for a town.
varying vec2 vUv; varying float vFace; varying float vPx;
#ifdef TOWN
uniform float uShow;
#endif
void main() {
  vec4 at = projectionMatrix * viewMatrix * vec4(iAt.xyz, 1.0);
  vFace = dot(normalize(iAt.xyz), normalize(uEye - iAt.xyz));
#ifdef TOWN
  float px = clamp(iAt.w * mix(2.2, 6.0, smoothstep(0.12, 0.02, uDeg)), 2.4, 17.0) * uPixel * uShow;
#else
  // Close up a figure stops growing, so that figures of neighbouring regions stand clear of each other and of the names.
  float px = min(iAt.w / uDeg, 44.0) * uPixel * mix(0.55, 1.0, clamp(vFace, 0.0, 1.0));
#endif
  vUv = aCorner; vPx = px;
  if (vFace < 0.05) { gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
  gl_Position = vec4(at.xy / at.w + aCorner * px / uSize, 0.0, 1.0);
}`;
export const FIGURE_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv; varying float vFace; varying float vPx;
float box(vec2 p, vec2 c, vec2 h) { vec2 d = abs(p - c) - h; return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0); }
void main() {
  // A person, cut from paper: head, shoulders and arms, two legs.
  vec2 p = vec2(abs(vUv.x), vUv.y);
  float d = length(vUv - vec2(0.0, 0.70)) - 0.21;
  d = min(d, box(p, vec2(0.0, 0.10), vec2(0.23, 0.30)) - 0.05);
  d = min(d, box(p, vec2(0.36, 0.06), vec2(0.035, 0.30)) - 0.05);
  d = min(d, box(p, vec2(0.19, 0.38), vec2(0.17, 0.02)) - 0.05);
  d = min(d, box(p, vec2(0.145, -0.55), vec2(0.075, 0.38)) - 0.03);
  float w = 2.0 / max(vPx, 1.0);
  float body = 1.0 - smoothstep(-w * 0.5, w * 0.5, d), edge = 1.0 - smoothstep(w * 1.2 - w * 0.5, w * 1.2 + w * 0.5, d);
  float a = edge * smoothstep(0.05, 0.3, vFace);
  if (a < 0.01) discard;
  gl_FragColor = vec4(mix(vec3(0.930, 0.880, 0.750), vec3(0.090, 0.095, 0.110), body), a * mix(0.75, 1.0, body));
}`;
export const TOWN_FRAGMENT = /* glsl */ `
precision highp float;
varying vec2 vUv; varying float vFace; varying float vPx;
void main() {
  float m = max(abs(vUv.x), abs(vUv.y)), w = 2.0 / max(vPx, 1.0);
  vec3 c = mix(vec3(0.590, 0.110, 0.085), vec3(0.930, 0.870, 0.720), step(1.0 - w * 1.1, m) * step(6.0, vPx));
  gl_FragColor = vec4(c, smoothstep(0.05, 0.3, vFace) * 0.95);
}`;

/** Names, always upright and of one size on the screen. */
export const NAME_VERTEX = /* glsl */ `
precision highp float;
uniform vec2 uSize; uniform float uPixel;
attribute vec2 aCorner; attribute vec4 iPiece; attribute vec2 iBox; attribute vec3 iSpot; // Place in pixels from the top left, and how plain it is.
varying vec2 vUv; varying float vShown;
void main() {
  vShown = iSpot.z;
  vUv = iPiece.xy + (vec2(aCorner.x, -aCorner.y) * 0.5 + 0.5) * iPiece.zw;
  vec2 at = floor(iSpot.xy * uPixel + 0.5) + aCorner * iBox * uPixel * vec2(1.0, -1.0);
  gl_Position = vShown < 0.01 ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(at.x / uSize.x * 2.0 - 1.0, 1.0 - at.y / uSize.y * 2.0, 0.0, 1.0);
}`;
export const NAME_FRAGMENT = /* glsl */ `
precision highp float;
uniform sampler2D uSheet;
varying vec2 vUv; varying float vShown;
void main() { vec4 c = texture2D(uSheet, vUv); if (c.a < 0.004) discard; gl_FragColor = c * vShown; }`;
