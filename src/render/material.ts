// The materials. One shader draws everything built, grown or walking; variants
// are cut from it by defines, so that light, dust and shadow are the same on a
// wall, a sack and a field.
import { BackSide, DoubleSide, FrontSide, ShaderMaterial, type IUniform } from 'three';
import { LIGHT_GLSL, type Light } from './light';
import { REGION_GLSL } from './region';
import { SEASON_GLSL, SWEEP } from './season';

/** The height of the land at a point, for what moves over it. */
const HIGH = /* glsl */ `
// The land of grounds with hills: corner, metres from point to point, and whether there is one. See heights.ts.
precision highp sampler2DArray;
uniform sampler2DArray uHigh;
uniform vec4 uHighAt[4];
float highAt(vec2 p) {
  ivec2 size_ = textureSize(uHigh, 0).xy;
  for (int i = 0; i < 4; i++) {
    vec4 r = uHighAt[i];
    if (r.w < 0.5) continue;
    vec2 g = (p - r.xy) / r.z;
    if (min(g.x, g.y) < 0.0 || g.x >= float(size_.x - 1) || g.y >= float(size_.y - 1)) continue;
    ivec2 c = ivec2(g);
    vec2 f = g - vec2(c);
    return mix(mix(texelFetch(uHigh, ivec3(c, i), 0).r, texelFetch(uHigh, ivec3(c + ivec2(1, 0), i), 0).r, f.x), mix(texelFetch(uHigh, ivec3(c + ivec2(0, 1), i), 0).r, texelFetch(uHigh, ivec3(c + ivec2(1, 1), i), 0).r, f.x), f.y);
  }
  return 0.0;
}
`;

/** Moves of the things themselves, shared by the picture and the shadow. */
const MOVES = /* glsl */ `
attribute vec4 tone;
attribute vec4 bend;
#ifdef CROP
attribute vec4 lot;
attribute float base;
${SEASON_GLSL}
#endif
#ifdef USE_INSTANCING
attribute vec4 iTint;
attribute vec4 iWalk;
#endif

${HIGH}
mat2 spin(float a) { float c = cos(a), s = sin(a); return mat2(c, s, -s, c); }

// iWalk: metres of the way, metres a second (or strokes, standing), where in it, stride in metres. Wheels have no
// stride; below nought it says how their way is bent; see bowOf in scatter.ts.
void placed(out vec4 world, out vec3 n, out float foot) {
  vec3 p = position;
  n = normal;
  mat4 m = modelMatrix;
  float gone_ = 0.0, aside_ = 0.0;
  #ifdef USE_INSTANCING
  m = m * instanceMatrix;
  float limb = floor(bend.y * 255.0 + 0.5);
  // 5 is the body of a person. Whoever stands does it in a way of their own: the head turned, the weight on one leg, the arms not alike.
  // 6 is what turns round its own z: a rotor, a fan. With no strokes it stands as it was left.
  if (limb > 5.5) { mat2 r = spin(uTime * iWalk.y + iWalk.z * 6.2832); p.xy = r * p.xy; n.xy = r * n.xy; limb = 0.0; }
  bool body_ = limb > 4.5;
  if ((limb > 0.5 || body_) && iWalk.x <= 0.0 && iWalk.y <= 0.0) {
    float h1 = fract(iTint.a * 5.17 + m[3].x * 0.713), h2 = fract(h1 * 7.7 + m[3].z * 0.331), h3 = fract(h2 * 9.1 + h1);
    if (body_) {
      if (p.y > 1.4) { mat2 r = spin((h2 - 0.5) * 1.5 * smoothstep(1.42, 1.5, p.y)); p.xz = r * p.xz; n.xz = r * n.xz; }
    } else if (limb > 2.5) {
      float side = limb < 3.5 ? 1.0 : -1.0;
      float h = side > 0.0 ? h2 : h3;
      // Most hang; some are a little raised, as when one talks.
      mat2 r = spin(h > 0.8 ? -0.3 - 0.35 * h1 : 0.2 - 0.38 * h);
      p.zy = r * (p.zy - vec2(0.0, 1.33)) + vec2(0.0, 1.33);
      n.zy = r * n.zy;
      mat2 o = spin(side * (0.03 + 0.16 * h));
      p.xy = o * (p.xy - vec2(0.17 * side, 1.33)) + vec2(0.17 * side, 1.33);
    } else {
      float side = limb < 1.5 ? 1.0 : -1.0;
      mat2 r = spin(side * (h1 > 0.5 ? 1.0 : -1.0) * (0.04 + 0.13 * h3));
      p.zy = r * (p.zy - vec2(0.0, 0.9)) + vec2(0.0, 0.9);
    }
    p.x += (h1 - 0.5) * 0.13 * smoothstep(0.1, 0.95, p.y) * (1.0 - smoothstep(1.2, 1.7, p.y) * 0.6);
  }
  if (body_) limb = 0.0;
  if (iWalk.x > 0.0) {
    // There and back, with a halt at each end.
    float way = iWalk.x;
    float loop = mod(iWalk.z * way * 2.0 + uTime * iWalk.y, way * 2.0);
    bool back = loop > way;
    float s = back ? 2.0 * way - loop : loop;
    if (limb > 0.5 && iWalk.w > 0.0) {
      float swing = sin(loop / iWalk.w * 6.2832) * 0.55;
      float side = limb < 1.5 || (limb > 3.5 && limb < 4.5) ? 1.0 : -1.0;
      float pivot = limb < 2.5 ? 0.9 : 1.4;
      mat2 r = spin(swing * side * (limb < 2.5 ? 1.0 : 0.7));
      p.zy = r * (p.zy - vec2(0.0, pivot)) + vec2(0.0, pivot);
      n.zy = r * n.zy;
    }
    if (iWalk.w > 0.0) p.y += abs(cos(loop / iWalk.w * 6.2832)) * 0.03;
    if (back) { p.xz = -p.xz; n.xz = -n.xz; }
    if (iWalk.w < -0.5) {
      float t = s / way;
      float code = -iWalk.w - 1.0;
      float bow = mod(code, 512.0) * 0.25 - 64.0, wry = floor(code / 512.0) * 0.0625 - 16.0;
      aside_ = t * (1.0 - t) * (bow * 4.0 + wry * 10.4 * (1.0 - 2.0 * t));
      float a = atan((bow * 4.0 * (1.0 - 2.0 * t) + wry * 10.4 * (1.0 - 6.0 * t + 6.0 * t * t)) / way);
      mat2 r = mat2(cos(a), -sin(a), sin(a), cos(a));
      p.xz = r * p.xz; n.xz = r * n.xz;
      p.x += aside_;
    }
    p.z += s;
    gone_ = s;
  } else if (limb > 2.5 && iWalk.y > 0.0) {
    // Work on the spot: a stroke of the arms, quicker down than up.
    float t = uTime * iWalk.y + iWalk.z * 6.2832;
    float a = 0.35 * sin(t + 0.5 * sin(t));
    p.zy = spin(a) * (p.zy - vec2(0.1, 1.2)) + vec2(0.1, 1.2);
    n.zy = spin(a) * n.zy;
  }
  #endif
  world = m * vec4(p, 1.0);
  foot = m[3].y;
  // Who goes over hills goes up and down with them.
  if (gone_ > 0.0) world.y += highAt((m * vec4(aside_, 0.0, gone_, 1.0)).xz) - highAt(m[3].xz);
  #ifdef CROP
  world.y = base;
  if (p.y > 0.0) { float h = lot.x / 255.0; world.y += heightOf(standing(h, lot.y, uYear.x, sharesAt(world.xz)), h, p.y); }
  #endif
  n = normalize(mat3(m) * n);
  #if !defined(CROP) && !defined(RELIEF)
  float sway = bend.x;
  if (sway > 0.0) {
    float g = texture2D(uClouds, world.xz / 170.0 - vec2(uWind * 0.05, uWind * 0.012)).g;
    float t = uWind * 2.1 + world.x * 0.21 + world.z * 0.17;
    vec2 push = vec2(0.8, 0.45) * (g - 0.3) + vec2(sin(t), cos(t * 0.83)) * 0.16;
    world.xz += push * sway * 0.9;
  }
  #endif
}
`;

const VERTEX = /* glsl */ `
${LIGHT_GLSL}
${MOVES}
varying vec3 vAt;
varying vec3 vNormal;
varying vec2 vUv;
varying vec3 vTone;
varying float vOpen;
varying float vAbove;
flat varying float vLayer;
#ifdef RELIEF
varying vec3 vSkin;
#endif
#ifdef CROP
flat varying vec2 vDrill;
flat varying vec4 vLot;
flat varying vec3 vBears;
#endif
void main() {
  vec4 world;
  vec3 n;
  float foot;
  placed(world, n, foot);
  #ifdef RELIEF
  vSkin = bend.xzy;
  #endif
  vAt = world.xyz;
  // Over the ground it stands on, for the light of lamps. Fields and land are the ground.
  vAbove = 0.0;
  #if !defined(CROP) && !defined(LAND)
  if (uLamps > 0.0) {
    #ifdef USE_INSTANCING
    vAbove = world.y - foot;
    #else
    vAbove = world.y - highAt(world.xz);
    #endif
  }
  #endif
  vNormal = n;
  vUv = uv;
  vec3 paint = tone.rgb * tone.rgb;
  #ifdef USE_INSTANCING
  vec3 own = iTint.rgb * iTint.rgb;
  paint = mix(paint, own, bend.z);
  #ifdef LEAVES
  // No two trees are quite one green.
  #ifdef TUFT
  // Of one piece with the field they stand in: ripe where it is ripe, pale where the wind goes over.
  float w = texture2D(uClouds, world.xz / vec2(150.0, 210.0) - vec2(uWind * 0.055, uWind * 0.016)).g;
  float ripe = (texture2D(uClouds, world.xz / 760.0).g - 0.5) * 0.3 + (texture2D(uClouds, world.xz / 118.0 + 0.37).g - 0.5) * 0.34;
  paint *= (0.6 + 0.12 * iTint.a) * (1.0 + ripe + (w - 0.5) * 0.4);
  #else
  paint *= mix(vec3(0.82, 0.86, 0.8), vec3(1.2, 1.12, 0.96), iTint.a);
  #endif
  #else
  // Nor two walls of one age.
  paint *= mix(vec3(0.84, 0.82, 0.8), vec3(1.14, 1.15, 1.16), iTint.a);
  #endif
  #endif
  vTone = paint;
  vOpen = bend.w;
  vLayer = floor(tone.a * 255.0 + 0.5);
  #ifdef CROP
  vDrill = bend.xz * 2.0 - 1.0;
  vLot = vec4(lot.x / 255.0, lot.yzw);
  // A field is of one kind from edge to edge, but for the short time in which work goes over it. Then, and only then, each pixel has to ask for itself.
  vec3 share_ = sharesAt(world.xz);
  vec2 first_ = standing(vLot.x, vLot.y, uYear.x + ${SWEEP / 2}, share_), last_ = standing(vLot.x, vLot.y, uYear.x - ${SWEEP / 2}, share_);
  vBears = vec3(standing(vLot.x, vLot.y, uYear.x, share_), first_.x == last_.x ? 1.0 : 0.0);
  if (vBears.z > 0.5 && !asPainted(vBears.x, vLot.y)) vTone = toneOf(vBears.xy, vLot.x, uYear.x) * (0.86 + 0.28 * fract(vLot.x * 23.7));
  #endif
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;

/** The sea from high up is one deep tone. */
const DEEP = 'vec3 deepSea(vec2 at) { return vec3(0.05, 0.095, 0.115) * (0.88 + 0.24 * texture2D(uClouds, at / 17000.0).g); }';

const FRAGMENT = /* glsl */ `
${LIGHT_GLSL}
varying vec3 vAt;
varying vec3 vNormal;
varying vec2 vUv;
varying vec3 vTone;
varying float vOpen;
varying float vAbove;
flat varying float vLayer;
#ifdef CROP
flat varying vec2 vDrill;
flat varying vec4 vLot;
flat varying vec3 vBears;
#endif
#ifdef SIGN
uniform sampler2D uSigns;
#endif
#ifdef RELIEF
varying vec3 vSkin;
uniform vec4 uRock; // its colour, and how much of a steep slope it takes
#endif
#ifdef HOLES
uniform vec4 uHole[4];
#endif
#if defined(PLAIN) || defined(RELIEF)
// Where snow lies: between which corners, from which height on and from which whole, and how much of it on roofs.
uniform vec4 uSnow;
uniform vec4 uSnowLine;
float snowOn(vec3 at, float up, float uneven) {
  if (at.x < uSnow.x || at.z < uSnow.y || at.x > uSnow.z || at.z > uSnow.w) return 0.0;
  return smoothstep(uSnowLine.x, uSnowLine.y, at.y + uneven * (uSnowLine.y - uSnowLine.x) * 1.6) * smoothstep(0.66, 0.86, up + uneven * 0.12);
}
#endif
#ifdef LAND
uniform sampler2DArray uGroundMap;
uniform vec4 uGroundRect[4];
uniform vec2 uGroundPart[4];
uniform vec4 uCountry[5];
#ifdef SEA
uniform vec4 uSea[4];
${REGION_GLSL}
#endif
#endif

${DEEP}
#if defined(LAND) || defined(CROP)
${SEASON_GLSL}
float chance(vec2 id) { return fract(sin(dot(id, vec2(12.9898, 78.233))) * 43758.5453); }
// From high up, where the survey is not laid, the fields run together into one tone.
vec3 fromHigh(vec2 at) { return mix(vec3(0.34, 0.255, 0.135), vec3(0.42, 0.32, 0.17), smoothstep(0.3, 0.7, texture2D(uClouds, at / 41000.0 + 0.31).g)) * uMean; }
// How far the plain has become one from this distance.
float asOne(float far) { return smoothstep(5500.0, 13000.0, far); }
#endif

vec3 leaned(vec3 n, vec3 q0, vec3 q1, vec2 s0, vec2 s1, vec2 lean) {
  vec3 a = cross(q1, n), b = cross(n, q0);
  vec3 t = a * s0.x + b * s1.x, u = a * s0.y + b * s1.y;
  float d = max(dot(t, t), dot(u, u));
  float k = d == 0.0 ? 0.0 : inversesqrt(d);
  return normalize(n + (t * lean.x + u * lean.y) * k);
}

void main() {
  #ifdef HOLES
  for (int i = 0; i < 4; i++) if (vAt.x > uHole[i].x && vAt.z > uHole[i].y && vAt.x < uHole[i].z && vAt.z < uHole[i].w) discard;
  #endif
  vec3 n = normalize(vNormal);
  #ifdef LEAVES
  if (!gl_FrontFacing) n = normalize(mix(n, -n, 0.12));
  #else
  if (!gl_FrontFacing) n = -n;
  #endif
  vec3 toEye = uEye - vAt;
  float far = length(toEye);
  toEye /= far;
  vec3 paint = vTone;
  #ifdef SIGN
  vec4 look = vec4(pow(texture2D(uSigns, vUv).rgb, vec3(2.2)) * 0.5, 1.0);
  #elif defined(LAND)
  vec4 look = vec4(0.5);
  #elif defined(CROP)
  // Work goes over a field from one side to the other, a few drills at a time.
  vec2 stands_ = vBears.xy;
  if (vBears.z < 0.5) {
  float place = n.y > 0.5 ? clamp((floor(vUv.y / 4.4) * 4.4) / max(vLot.z, 1.0), 0.0, 1.0) : 0.5;
  float when = uYear.x - ${SWEEP} * (place - 0.5);
  stands_ = standing(vLot.x, vLot.y, when, sharesAt(vAt.xz));
  if (!asPainted(stands_.x, vLot.y)) paint = toneOf(stands_, vLot.x, uYear.x) * (0.86 + 0.28 * fract(vLot.x * 23.7));
  }
  vec2 skin = surfaceOf(stands_);
  float layer = skin.x;
  vec2 skinUv = vUv / skin.y;
  vec2 skinX = dFdx(vUv) / skin.y, skinY = dFdy(vUv) / skin.y;
  vec4 look = texture(uSurfaces, vec3(skinUv, layer));
  #else
  vec4 look = texture(uSurfaces, vec3(vUv, vLayer));
  #endif
  float water = 0.0;
  float open = vOpen;
  float glow = 0.0;

  #ifdef CUT
  // Leaves drawn small would thin out; they are kept as full as they are near by.
  vec2 px = vUv * 512.0;
  float mip = max(0.0, 0.5 * log2(max(dot(dFdx(px), dFdx(px)), dot(dFdy(px), dFdy(px)))));
  float solid = look.a * (1.0 + mip * 0.2);
  solid = (solid - 0.42) / max(fwidth(solid), 0.0001) + 0.5;
  if (solid < 0.08) discard;
  #endif

  // The grain of a surface is read only where it can be seen; the slopes are taken outside of the branch, as they must be.
  float rough = 0.9;
  vec3 face = n;
  #if !defined(LEAVES) && !defined(LAND)
  #ifdef CROP
  float nearby = 1.0 - smoothstep(60.0, 300.0, far);
  #else
  float nearby = 1.0 - smoothstep(120.0, 480.0, far);
  #endif
  #ifdef CROP
  vec2 at_ = skinUv, gx = skinX, gy = skinY;
  #else
  vec2 at_ = vUv, gx = dFdx(vUv), gy = dFdy(vUv);
  float layer = vLayer;
  #endif
  vec3 q0 = dFdx(vAt), q1 = dFdy(vAt);
  if (nearby > 0.0 && uSpare < 0.5) {
    vec4 lean = textureGrad(uRelief, vec3(at_, layer), gx, gy);
    face = leaned(n, q0, q1, gx, gy, (lean.xy * 2.0 - 1.0) * nearby);
    rough = mix(0.9, lean.b, nearby);
    open *= mix(1.0, lean.a, nearby);
  }
  #endif
  vec3 body = paint * look.rgb * 2.0;

  #ifdef CROP
  if (n.y > 0.5) {
    vec4 wide = texture2D(uClouds, vAt.xz / 760.0);
    vec4 near = texture2D(uClouds, vAt.xz / 118.0 + 0.37);
    // Drills and the wheel marks between them, which carry the eye along a field from the air.
    float across = dot(vAt.xz, vec2(-vDrill.y, vDrill.x));
    // From high up they are finer than a pixel, and are not asked for.
    float low_ = 1.0 - smoothstep(700.0, 1300.0, uEye.y), closeBy = 0.0, drills = 0.5;
    if (low_ > 0.0) { closeBy = (texture2D(uClouds, vAt.xz / 21.0).b - 0.5) * low_; drills = mix(0.5, texture2D(uClouds, vec2(across / 26.0, dot(vAt.xz, vDrill) / 900.0)).b, low_); }
    float ripe = (wide.g - 0.5) * 0.3 + (near.g - 0.5) * 0.34 * (1.0 - smoothstep(1800.0, 6000.0, far)) + (closeBy * 0.24 + (drills - 0.5) * 0.4) * (1.0 - smoothstep(300.0, 1600.0, far) * 0.75);
    // What is green is of a more even age than what is ripe.
    bool gold_ = stands_.x < 1.5;
    if (!gold_) ripe *= 0.7;
    body *= 1.0 + ripe;
    body.b *= 1.0 - ripe * 0.35;
    body.g *= 1.0 + (0.5 - near.r) * 0.1;
    // Seen from high up a district of ripe wheat is not one yellow: soils differ, some was sown late, some is cut.
    float high = smoothstep(900.0, 5000.0, far);
    if (high > 0.0) {
      vec4 land = texture2D(uClouds, vAt.xz / 5300.0);
      vec3 calm = mix(vec3(dot(body, vec3(0.3, 0.55, 0.15))), body, 0.66) * vec3(0.96, 0.93, 0.98);
      body = mix(body, calm * mix(vec3(0.72, 0.8, 0.7), vec3(1.1, 1.02, 0.94), smoothstep(0.3, 0.7, land.g)), high);
      float one = asOne(far);
      if (one > 0.0) { body = mix(body, fromHigh(vAt.xz), one); face = n; }
    }
    float wheel = abs(fract(across / 18.0) - 0.5) * 18.0;
    float marks = 1.0 - smoothstep(0.25, 0.5, abs(wheel - 1.0));
    body *= 1.0 - marks * 0.3 * (1.0 - smoothstep(400.0, 1400.0, far)) * (stands_.x < 0.5 || stands_.x > 5.5 && stands_.x < 6.5 ? 1.0 : 0.0);
    #ifdef STANDING
    // Rows of maize and pulses are wide apart, and the earth is seen between them until they close.
    if (stands_.x > 3.5 && stands_.x < 4.5) {
      float row = abs(fract(across / 0.75) - 0.5) * 2.0;
      float bare_ = (1.0 - smoothstep(0.1, 0.8, stands_.y) * 0.75);
      body = mix(body, vec3(0.2, 0.13, 0.075), mix(smoothstep(0.35, 0.65, row), 0.5, smoothstep(40.0, 160.0, far)) * bare_ * 0.8);
    }
    water = waterOf(stands_, uYear.x);
    // The bund round a paddy: a low wall of earth with grass on it, which keeps the water in.
    if (stands_.x > 1.5 && stands_.x < 3.5) {
      float side = min(min(vUv.y, vLot.z - vUv.y), min(vUv.x, vLot.w - vUv.x));
      if (vLot.z > 254.0 || vLot.w > 254.0) side = min(vUv.y, vUv.x);
      float wide_ = max(fwidth(side), 0.01);
      float bund = 1.0 - smoothstep(0.75 - wide_ * 0.5, 0.75 + wide_ * 0.5, side);
      body = mix(body, vec3(0.2, 0.19, 0.075), bund);
      water *= 1.0 - bund;
    }
    body = mix(body, vec3(0.15, 0.098, 0.05), water * 0.8);
    if (stands_.x < 0.5 || stands_.x > 2.5 && stands_.x < 3.5 && stands_.y > 0.5 || stands_.x > 5.5 && stands_.x < 6.5 && stands_.y > 0.5) {
      // Wind goes over ripe wheat in long pale waves.
      float w = texture2D(uClouds, vAt.xz / vec2(150.0, 210.0) - vec2(uWind * 0.055, uWind * 0.016)).g;
      float w2 = texture2D(uClouds, vAt.zx / 47.0 - vec2(uWind * 0.03, uWind * 0.1)).b;
      float wave = ((w - 0.5) * 1.1 + (w2 - 0.5) * 0.5) * (1.0 - smoothstep(1500.0, 5500.0, far));
      body *= 1.0 + wave * 0.34;
      face = normalize(face + vec3(0.8, 0.0, 0.45) * wave * 0.4);
      glow = stands_.x < 0.5 ? 0.55 : 0.55 * max(smoothstep(3.74, 4.0, uYear.x), smoothstep(1.84, 2.1, uYear.x) * step(stands_.x, 3.5));
    }
    #endif
  }
  #endif

  #ifdef PLAIN
  // Floors and roads are never of one piece: dust gathers, feet polish, oil stains.
  if (n.y > 0.8 && vLayer > 8.5 && vLayer < 11.5) {
    vec4 broad = texture2D(uClouds, vAt.xz / 83.0);
    vec4 small = texture2D(uClouds, vAt.xz / 12.7 + 0.2);
    body *= 0.7 + 0.6 * mix(broad.g, small.b, 0.45);
    body = mix(body, vec3(0.44, 0.335, 0.21), smoothstep(0.42, 0.8, broad.b * 0.6 + small.g * 0.4) * 0.6);
  }
  // Snow on roofs, and little of it where it is swept and driven on.
  if (uSnowLine.z > 0.0 && n.y > 0.4 && vLayer < 27.5) {
    float lies = snowOn(vAt, min(1.0, n.y + 0.3), texture2D(uClouds, vAt.xz / 31.0).g - 0.5) * uSnowLine.z;
    bool floor_ = vLayer > 8.5 && vLayer < 11.5;
    body = mix(body, floor_ ? vec3(0.36, 0.37, 0.39) : vec3(0.72, 0.76, 0.8), lies * (floor_ ? 0.6 * smoothstep(0.3, 0.7, texture2D(uClouds, vAt.xz / 17.0).b) : 1.0));
  }
  #endif

  #ifdef LAND
  vec2 gx = dFdx(vAt.xz), gy = dFdy(vAt.xz);
  #ifdef SEA
  // The sea lies lower than the land, so the land leaves a hole for it.
  // Round the port the coast is where the ground has it; further off it is that of the survey.
  float off_ = 1e9;
  for (int i = 0; i < 4; i++) { vec2 o = max(uGroundRect[i].xy - vAt.xz, vAt.xz - uGroundRect[i].xy - uGroundRect[i].zw); off_ = min(off_, length(max(o, 0.0))); }
  float laid = 0.0;
  for (int i = 0; i < 4; i++) { vec2 q = (vAt.xz - uSea[i].xy) / uSea[i].zw; if (min(q.x, q.y) > 0.0 && max(q.x, q.y) < 1.0) laid = 1.0; }
  float drowned = off_ < 250.0 ? laid : step(shoreAt(vAt.xz), 0.0);
  // The water itself is there as long as its district is; elsewhere the land paints it.
  if (drowned * laid > 0.0 && far < 12000.0) discard;
  #endif
  vec4 map = vec4(0.5, 1.0, 0.0, 0.0);
  float beyond = 1e9;
  // Which ground it is comes first and the read after it: a read inside the loop is paid for four times by every pixel of the land.
  int at_ = -1;
  for (int i = 0; i < 4; i++) { vec2 g = (vAt.xz - uGroundRect[i].xy) / uGroundRect[i].zw; if (min(g.x, g.y) > 0.0 && max(g.x, g.y) < 1.0) at_ = i; }
  if (at_ >= 0) { vec4 r = uGroundRect[at_]; vec2 part = uGroundPart[at_] / r.zw; map = textureGrad(uGroundMap, vec3((vAt.xz - r.xy) * part, float(at_)), gx * part, gy * part); }
  for (int i = 0; i < 5; i++) {
    vec4 r = uCountry[i];
    vec2 off = max(r.xy - vAt.xz, vAt.xz - r.xy - r.zw);
    beyond = min(beyond, max(off.x, off.y));
  }
  beyond = smoothstep(-300.0, 20.0, beyond);
  vec4 wide = texture2D(uClouds, vAt.xz / 640.0);
  vec4 near = texture2D(uClouds, vAt.xz / 73.0);
  // Seen from the air a tile would show as a net, so it gives way to larger, uneven fields.
  float seen = 1.0 - smoothstep(120.0, 600.0, far);
  float even = 1.0 - smoothstep(350.0, 1300.0, far);
  vec4 close = vec4(0.5);
  float fine = 0.5;
  if (even > 0.0) close = mix(close, textureGrad(uClouds, vAt.xz / 11.0, gx / 11.0, gy / 11.0), even);
  vec3 flatTone = vec3(0.43 + (near.b - 0.5) * 0.16 + (close.g - 0.5) * 0.2 * even);
  vec3 grass = flatTone * vec3(1.06, 1.0, 0.9);
  vec3 soil = flatTone * 1.12;
  vec4 leanG = vec4(0.5, 0.5, 0.9, 1.0), leanS = leanG;
  if (seen > 0.0) {
    fine = textureGrad(uClouds, vAt.xz / 3.1, gx / 3.1, gy / 3.1).b;
    grass = mix(grass, textureGrad(uSurfaces, vec3(vAt.xz / 4.0, 14.0), gx / 4.0, gy / 4.0).rgb, seen);
    soil = mix(soil, textureGrad(uSurfaces, vec3(vAt.xz / 7.0, 11.0), gx / 7.0, gy / 7.0).rgb, seen);
    if (uSpare < 0.5) {
    leanG = mix(leanG, textureGrad(uRelief, vec3(vAt.xz / 4.0, 14.0), gx / 4.0, gy / 4.0), seen);
    leanS = mix(leanS, textureGrad(uRelief, vec3(vAt.xz / 7.0, 11.0), gx / 7.0, gy / 7.0), seen);
    }
  }
  float green = smoothstep(0.22, 0.78, map.r + (near.g - 0.5) * 0.42 + (close.b - 0.5) * 0.5 + (fine - 0.5) * 0.4);
  green = max(green, uLush * smoothstep(0.1, 0.4, map.r + (near.g - 0.5) * 0.3) * 0.85);
  vec3 grassy = mix(mix(vec3(0.27, 0.215, 0.1), vec3(0.175, 0.235, 0.062), uLush), mix(vec3(0.15, 0.155, 0.056), vec3(0.125, 0.19, 0.048), uLush), smoothstep(0.35, 0.8, wide.g * 0.25 + near.r * 0.25 + map.r * 0.55)) * grass * 2.0;
  vec3 earthy = mix(vec3(0.33, 0.235, 0.145), vec3(0.43, 0.33, 0.215), near.g) * soil * 2.0;
  // Where feet and wheels go the ground is pale and beaten; where water stands it is dark.
  earthy *= mix(1.0, 1.22, map.b);
  body = mix(earthy, grassy, green * (1.0 - map.b * 0.85));
  body *= mix(1.0, 0.42, map.a);
  #ifdef RELIEF
  // What it is made of here: sand of a shore, coal of a pit, woods too far off for trees.
  body = mix(body, vTone * (0.72 + 0.34 * near.g + 0.24 * close.g), vSkin.y);
  // Steep land sheds its soil: rock in its beds, which lie nearly level and are broken by gullies.
  float lie = 1.0 - n.y;
  float bare = smoothstep(0.05, 0.17, lie + (near.g - 0.5) * 0.09 + (wide.b - 0.5) * 0.07) * uRock.a;
  // What people have heaped up or dug is of its own stuff all through.
  bare *= 1.0 - smoothstep(0.78, 0.9, vSkin.y);
  if (bare > 0.0) {
    float bed = vAt.y / 11.0 + (wide.g - 0.5) * 4.0 + dot(vAt.xz, vec2(0.0013, 0.0019));
    float band = texture2D(uClouds, vec2(bed * 0.13, 0.37)).g;
    vec3 rock = uRock.rgb * (0.5 + 0.95 * band) * (0.78 + 0.44 * near.b) * (0.8 + 0.4 * close.g);
    body = mix(body, rock, bare);
  }
  if (vSkin.z > 0.01) {
    // Cut rock shows its beds in the face of each bench; the floors are ground to dust by wheels.
    float face_ = smoothstep(0.02, 0.16, lie);
    float beds = texture2D(uClouds, vec2(vAt.y * 0.043 + near.g * 0.03, 0.61)).b * 0.6 + texture2D(uClouds, vec2(vAt.y * 0.21, 0.13)).g * 0.4;
    float scars = texture2D(uClouds, vec2((vAt.x + vAt.z) / 23.0, vAt.y / 70.0)).b;
    body *= mix(1.0, mix(1.28, (0.42 + 0.9 * beds) * (0.78 + 0.44 * scars), face_), vSkin.z * vSkin.y);
  }
  if (vSkin.x > 0.01) {
    // Terraces follow the height of the land: a wall of stone, and behind it a strip somebody tends.
    float rung = vAt.y / 2.1 + (near.r - 0.5) * 0.12;
    float thin = fwidth(rung);
    float f = fract(rung);
    float h = chance(vec2(floor(rung), floor((vAt.x + vAt.z * 0.35) / 83.0)));
    vec3 grown = h < 0.36 ? vec3(0.2, 0.235, 0.07) : h < 0.62 ? vec3(0.36, 0.29, 0.1) : h < 0.82 ? vec3(0.27, 0.165, 0.09) : vec3(0.3, 0.12, 0.08);
    float stone = (1.0 - smoothstep(0.1, 0.16 + thin, f)) * (1.0 - smoothstep(0.35, 0.9, thin));
    float on = smoothstep(0.3, 0.6, vSkin.x);
    // On land that hardly rises a wall would be as wide as a field; there it is only a field.
    stone *= smoothstep(0.05, 0.12, length(n.xz) / max(n.y, 0.1));
    body = mix(body, grown * (0.8 + 0.4 * near.b), on * 0.85);
    body = mix(body, vec3(0.2, 0.165, 0.13), stone * on * 0.85);
  }
  #endif
  // Past the fields that are drawn one by one the country goes on as a quilt.
  // From high up the strips that people sow on common ground show as a fainter one.
  float strips = smoothstep(2200.0, 5200.0, far) * 0.6 * smoothstep(0.3, 0.55, map.r) * (1.0 - map.b) * (1.0 - map.a);
  #ifdef RELIEF
  strips *= 1.0 - smoothstep(0.004, 0.02, lie);
  strips *= 1.0 - vSkin.y;
  #endif
  beyond = max(beyond, strips);
  if (beyond > 0.0) {
    vec2 id = floor(vAt.xz / vec2(230.0, 130.0));
    float h = chance(id);
    vec3 quilt = vec3(0.13, 0.2, 0.05);
    if (h < 0.88 && asOne(far) < 1.0) {
      float own = fract(h * 37.1);
      vec2 s = standing(own, h < 0.74 ? 0.0 : 1.0, uYear.x, sharesAt(vAt.xz));
      quilt = s.x < 0.5 ? vec3(0.62, 0.32, 0.075) * (0.85 + h * 0.4) : s.x < 1.5 && s.y < 0.5 ? vec3(0.5, 0.33, 0.13) : toneOf(s, own, uYear.x) * vec3(0.9, 0.84, 0.72);
      if (uYear.x > 3.74 && s.x > 5.5 && s.x < 6.5) quilt = mix(quilt, vec3(0.62, 0.32, 0.075) * (0.85 + h * 0.4), smoothstep(3.74, 4.0, uYear.x));
      water = waterOf(s, uYear.x) * beyond * 0.9;
    }
    quilt = mix(vec3(dot(quilt, vec3(0.3, 0.55, 0.15))), quilt, 0.66) * mix(vec3(0.69, 0.74, 0.69), vec3(1.06, 0.95, 0.92), smoothstep(0.3, 0.7, texture2D(uClouds, vAt.xz / 5300.0).g));
    quilt *= 0.8 + near.g * 0.4;
    float one = asOne(far);
    if (one > 0.0) quilt = mix(quilt, fromHigh(vAt.xz), one);
    body = mix(body, quilt, beyond);
  }
  rough = mix(0.95, 0.35, map.a);
  open = mix(map.g * mix(leanS.a, leanG.a, green), 1.0, asOne(far) * beyond);
  vec2 l = mix(leanS.xy, leanG.xy, green) * 2.0 - 1.0;
  face = normalize(vec3(l.x, 1.0, l.y));
  #ifdef RELIEF
  face = normalize(n + vec3(l.x, 0.0, l.y));
  float lies = snowOn(vAt, n.y, (near.g - 0.5) * 0.7 + (wide.g - 0.5) * 0.6);
  if (lies > 0.0) {
    // Trodden it is grey, and by the water it is ice.
    vec3 white = mix(vec3(0.7, 0.745, 0.8), vec3(0.34, 0.345, 0.36), map.b * 0.8) * (0.9 + 0.2 * near.b);
    body = mix(body, white, lies);
    rough = mix(rough, 0.72, lies);
    face = normalize(mix(face, n, lies * 0.7));
  }
  #endif
  #endif

  #ifndef LEAVES
  if (uWet > 0.0) {
    // Wet earth and wet jute are darker; water stands where the ground is trodden and flat.
    float up = smoothstep(0.2, 0.8, n.y);
    #ifdef LAND
    float stands = smoothstep(0.56, 0.7, near.b * 0.55 + wide.g * 0.45) * (1.0 - green * 0.8) * (1.0 - smoothstep(900.0, 3000.0, far));
    body *= 1.0 - uWet * (0.34 + 0.25 * stands);
    rough = mix(rough, 0.16, stands * uWet);
    face = normalize(mix(face, vec3(0.0, 1.0, 0.0), stands * uWet));
    #else
    float jute = step(23.5, vLayer) * step(vLayer, 24.5);
    body *= 1.0 - uWet * mix(0.12 + 0.2 * up, 0.42, jute);
    #ifdef PLAIN
    rough = mix(rough, 0.42, uWet * up * 0.8);
    #endif
    #endif
  }
  #endif

  float cloud = cloudOver(vAt);
  float shade = sunOn(vAt, n) * cloud;
  float lit = dot(face, uSun);
  #ifdef LEAVES
  // Light comes through a leaf from behind.
  float through = pow(max(dot(-toEye, uSun), 0.0), 3.0);
  #ifdef TUFT
  lit = (0.42 + lit * 0.72) * mix(0.55, 1.0, open) + through * 0.3;
  body = mix(body, body * vec3(1.12, 1.04, 0.84), through * 0.6);
  #else
  lit = clamp(lit * 0.54 + 0.46, 0.0, 1.0) * mix(0.72, 1.0, open) + through * 0.36;
  body = mix(body, body * vec3(1.2, 1.1, 0.68), through * 0.7);
  #endif
  #else
  lit = max(lit, 0.0);
  #ifdef CROP
  // Low light catches the ears, and they shine when one looks towards the sun.
  float into = max(dot(normalize(-toEye.xz), normalize(uSun.xz)), 0.0);
  lit = mix(lit, 0.34 + lit * 0.72, glow) + glow * into * into * 0.62;
  body = mix(body, body * vec3(1.14, 1.04, 0.78), glow * into);
  #endif
  #endif

  vec3 light = uSunColour * lit * shade + ambientOn(face) * open;
  if (uLamps > 0.0) light += lampsOn(vAt, face, vAbove);
  vec3 c = body * light;
  #ifndef LEAVES
  vec3 half_ = normalize(toEye + uSun);
  float gloss = 1.0 - rough;
  if (gloss > 0.11) {
  float power = exp2(2.0 + gloss * 8.0);
  float edge = pow(1.0 - max(dot(face, toEye), 0.0), 5.0);
  float shine = pow(max(dot(face, half_), 0.0), power) * (power + 8.0) * 0.012 * gloss * gloss * (0.2 + edge);
  c += uSunColour * shine * shade * step(0.0, dot(n, uSun));
  c += skyAlong(reflect(-toEye, face)) * gloss * gloss * (0.05 + 0.5 * edge) * open;
  }
  #endif
  #ifdef PLAIN
  // A lamp that burns.
  if (vLayer > 27.5) c = paint * 5.0;
  // Of panes that have no lights of their own some burn, bay by bay.
  else if (uLamps > 0.0 && vLayer > 25.5 && vLayer < 26.5) {
    // The same in a wall painted with windows: only the glass, and from far off its share of the wall.
    vec3 one_ = vec3(floor(vUv), dot(floor(vAt.xz / 19.0), vec2(1.0, 7.0)));
    float glass = mix(1.0 - smoothstep(0.13, 0.2, look.g), 0.12, smoothstep(450.0, 1500.0, far));
    if (fract(sin(dot(one_, vec3(12.9898, 78.233, 37.719))) * 43758.5453) > 0.62) c += vec3(0.95, 0.52, 0.22) * 1.1 * glass;
  }
  else if (uLamps > 0.0 && vLayer > 26.5 && abs(n.y) < 0.5) {
    vec3 bay = floor(vAt / vec3(3.7, 3.1, 3.7) + 0.13);
    if (fract(sin(dot(bay, vec3(12.9898, 78.233, 37.719))) * 43758.5453) > 0.7) c += vec3(0.95, 0.5, 0.2) * (0.35 + look.g);
  }
  #endif
  #ifdef SEA
  if (drowned > 0.0) c = deepSea(vAt.xz);
  #endif
  #if defined(CROP) || defined(LAND)
  // Water in the bunds holds the sky, the more so the flatter one looks along it.
  if (water > 0.0) {
    vec3 up_ = normalize(vec3((texture2D(uClouds, vAt.xz / 9.0 + uWind * 0.02).ba - 0.5) * 0.03, 1.0).xzy);
    float flat_ = 0.04 + 0.96 * pow(1.0 - max(dot(up_, toEye), 0.0), 5.0);
    vec4 breath = texture2D(uClouds, vAt.xz / 46.0 + uWind * 0.004);
    c = mix(c, skyAlong(reflect(-toEye, up_)) * vec3(0.84, 0.97, 1.08) * mix(0.5, 0.72, shade), clamp(flat_ * 1.6 * (0.88 + 0.24 * breath.g), 0.0, 0.8) * water * (1.0 - 0.75 * smoothstep(1500.0, 6000.0, far)));
  }
  #endif
  c = throughAir(quiet(c), vAt);
  #ifdef CUT
  gl_FragColor = vec4(c, clamp(solid, 0.0, 1.0));
  #else
  gl_FragColor = vec4(c, 1.0);
  #endif
}
`;

const SHADOW_VERTEX = /* glsl */ `
uniform sampler2D uClouds;
uniform float uTime;
uniform float uWind;
${MOVES}
varying vec2 vUv;
flat varying float vLayer;
void main() {
  vec4 world;
  vec3 n;
  float foot;
  placed(world, n, foot);
  vUv = uv;
  vLayer = floor(tone.a * 255.0 + 0.5);
  gl_Position = projectionMatrix * viewMatrix * world;
}
`;
const SHADOW_FRAGMENT = /* glsl */ `
precision highp sampler2DArray;
uniform sampler2DArray uSurfaces;
varying vec2 vUv;
flat varying float vLayer;
void main() {
  #ifdef CUT
  if (texture(uSurfaces, vec3(vUv, vLayer)).a < 0.32) discard;
  #endif
  gl_FragColor = vec4(1.0);
}
`;

/** Sorts of material. */
export type Finish = 'solid' | 'leaves' | 'stalks' | 'crop' | 'standing' | 'land' | 'sign';

const DEFINES: Record<Finish, Record<string, string>> = {
  solid: { PLAIN: '' }, leaves: { LEAVES: '', CUT: '' }, stalks: { LEAVES: '', CUT: '', TUFT: '' }, crop: { CROP: '' }, standing: { CROP: '', STANDING: '' }, land: { LAND: '' }, sign: { SIGN: '' },
};

/** A material for the picture. */
export function finish(light: Light, kind: Finish, extra: Record<string, IUniform> = {}, defines: Record<string, string> = {}): ShaderMaterial {
  const cut = kind === 'leaves' || kind === 'stalks';
  return new ShaderMaterial({
    name: kind, vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...light.uniforms, ...extra }, defines: { ...DEFINES[kind], ...defines },
    side: cut ? DoubleSide : FrontSide, alphaToCoverage: cut, polygonOffset: kind === 'land', polygonOffsetFactor: 1, polygonOffsetUnits: 8,
  });
}

/** What casts the same shape as a shadow. */
export function shadowOf(light: Light, kind: Finish, more: Record<string, string> = {}): ShaderMaterial {
  const cut = kind === 'leaves' || kind === 'stalks';
  return new ShaderMaterial({
    name: `${kind} shadow`, vertexShader: SHADOW_VERTEX, fragmentShader: SHADOW_FRAGMENT, uniforms: light.uniforms, defines: { ...(cut ? { CUT: '' } : kind === 'crop' ? { CROP: '' } : {}), ...more },
    side: DoubleSide, colorWrite: false,
  });
}

/** Only the depth of a thing, a hair further off than it is: drawn first, it spares the GPU from painting what stands behind. */
export function veilOf(light: Light): ShaderMaterial {
  return new ShaderMaterial({ name: 'veil', vertexShader: SHADOW_VERTEX, fragmentShader: SHADOW_FRAGMENT, uniforms: light.uniforms, colorWrite: false, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 4 });
}

/** Water that moves along x of its own frame. uv is in metres: along, and across from -1 to 1. */
export function waterMaterial(light: Light, look: { flow: number; colour: readonly [number, number, number]; under?: boolean; reef?: boolean }): ShaderMaterial {
  return new ShaderMaterial({
    // The land is drawn a little further off than it is. Seen from high up that is more than the sea lies below it, so the sea goes further still.
    name: 'water', polygonOffset: look.under === true, polygonOffsetFactor: 3, polygonOffsetUnits: 24,
    uniforms: { ...light.uniforms, uFlow: { value: look.flow }, uDeep: { value: look.colour } }, defines: look.reef ? { REEF: 1 } : {},
    vertexShader: /* glsl */ `
      varying vec3 vAt; varying vec2 vUv;
      void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; vUv = uv; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${LIGHT_GLSL}
      uniform float uFlow; uniform vec3 uDeep;
      ${DEEP}
      varying vec3 vAt; varying vec2 vUv;
      vec2 ripple(vec2 p) { vec4 a = texture2D(uClouds, p); return vec2(a.b - 0.5, a.a - 0.5); }
      void main() {
        vec3 v = vAt - uEye; float far = length(v); v /= far;
        vec2 run = vec2(uTime * uFlow, 0.0);
        vec2 r = ripple((vAt.xz - run) / 23.0) + ripple((vAt.zx * vec2(1.0, 1.3) - run.yx * 0.7) / 9.0 + 0.4) * 0.8 + ripple((vAt.xz - run * 1.3) / 61.0) * 0.9;
        float calm = 1.0 / (1.0 + far * 0.0011);
        vec3 n = normalize(vec3(r.x * 0.17 * calm, 1.0, r.y * 0.17 * calm));
        vec3 back = reflect(v, n); back.y = abs(back.y);
        float edge = 0.03 + 0.97 * pow(1.0 - max(dot(-v, n), 0.0), 5.0);
        float shade = sunOn(vAt, vec3(0.0, 1.0, 0.0)) * cloudOver(vAt);
        float side = abs(vUv.y);
        // Silt stays in the slow water by the bank.
        vec3 deep = uDeep * (0.75 + 0.5 * texture2D(uClouds, (vAt.xz - run) / vec2(180.0, 40.0)).g);
        deep = mix(deep, vec3(0.2, 0.17, 0.1), smoothstep(0.7, 1.0, side) * 0.5);
        #ifdef REEF
        // Pale sand under a few metres of clear water, darker where coral heads and weed stand in it.
        vec2 turned = vec2(vAt.x * 0.8 - vAt.z * 0.6, vAt.x * 0.6 + vAt.z * 0.8);
        float heads = texture2D(uClouds, vAt.xz / 5300.0).g * 0.45 + texture2D(uClouds, turned / 1900.0).g * 0.4 + texture2D(uClouds, vAt.zx / 430.0).g * 0.15;
        float shoal = clamp(vUv.x, 0.0, 1.0);
        vec3 clear_ = mix(vec3(0.05, 0.2, 0.2), vec3(0.2, 0.42, 0.36), smoothstep(0.35, 1.0, shoal)) * mix(0.7, 1.06, smoothstep(0.36, 0.6, heads));
        deep = mix(uDeep, clear_, smoothstep(0.05, 0.5, shoal));
        #endif
        vec3 c = deep * (uSunColour * uSun.y * shade + ambientOn(vec3(0.0, 1.0, 0.0)));
        // The banks and their trees stand in it.
        vec3 mirror = skyAlong(back) * mix(1.0, 0.45, smoothstep(0.35, 0.95, side) * (1.0 - smoothstep(0.1, 0.5, back.y)));
        c = mix(c, mirror, clamp(edge, 0.0, 0.85));
        float glint = pow(max(dot(back, uSun), 0.0), 260.0) * 14.0 + pow(max(dot(back, uSun), 0.0), 30.0) * 0.35;
        c += uSunColour * glint * shade * edge * 2.4;
        #ifdef REEF
        c = mix(c, mix(deepSea(vAt.xz), deep * 0.95, smoothstep(0.05, 0.5, shoal)), smoothstep(2000.0, 9000.0, far));
        #else
        c = mix(c, deepSea(vAt.xz), smoothstep(2000.0, 9000.0, far));
        #endif
        gl_FragColor = vec4(throughAir(quiet(c), vAt), 1.0);
      }`,
  });
}

/** The sky as the inside of a ball round the eye. */
export function skyMaterial(light: Light): ShaderMaterial {
  return new ShaderMaterial({
    name: 'sky', uniforms: light.uniforms, side: BackSide, depthWrite: false, depthTest: true,
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() { vDir = position; vec4 p = projectionMatrix * vec4(mat3(viewMatrix) * position, 1.0); gl_Position = p.xyww; }`,
    fragmentShader: /* glsl */ `
      ${LIGHT_GLSL}
      varying vec3 vDir;
      void main() {
        vec3 d = normalize(vDir);
        vec3 c = skyAlong(d) * mix(vec3(1.0), vec3(0.8, 1.04, 1.22), smoothstep(0.04, 0.3, d.y));
        float up = max(d.y, 0.02);
        vec2 p = d.xz / up * 0.05;
        float veil = texture2D(uClouds, p * vec2(0.5, 1.7) + vec2(uWind * 0.0004, 0.2)).g * 0.6 + texture2D(uClouds, p * vec2(1.6, 5.0) + 0.3).b * 0.4;
        c = mix(c, uSkyEdge * 1.15 + uGlow * 0.12, smoothstep(0.5, 0.85, veil) * smoothstep(0.03, 0.2, d.y) * 0.5);
        if (uBroken > 0.0) {
          // Heaped cloud of the rains: bright where the sun gets at it, slate below, with holes of sky between.
          vec2 q = d.xz / (up + 0.12) * 0.11 + vec2(uWind * 0.0005, 0.0);
          float heap = texture2D(uClouds, q).g * 0.62 + texture2D(uClouds, q * 3.7 + 0.2).b * 0.26 + texture2D(uClouds, q * 11.0).b * 0.12;
          float thick = smoothstep(0.43, 0.62, heap), deep_ = smoothstep(0.52, 0.74, heap);
          float sunny = 0.5 + 0.5 * dot(d, uSun);
          vec3 cloud_ = mix(uSkyEdge * 1.05 + uGlow * 0.16 * sunny, vec3(0.3, 0.335, 0.37), deep_ * 0.85);
          c = mix(c, cloud_, thick * smoothstep(0.0, 0.05, d.y) * 0.92 * uBroken);
        }
        float s = max(dot(d, uSun), 0.0);
        c += uGlow * smoothstep(0.99985, 0.99995, s) * 16.0;
        // The dust that lies on the land lies on the foot of the sky as well.
        vec3 haze = hazeAlong(d);
        // Long flat banks of cloud low over the land, lit along their lower edge.
        // They go round without a break: a whole number of times, and at the place where the angle begins anew the slope is taken from the other side.
        float a = atan(d.x, d.z), b = atan(-d.x, -d.z);
        vec2 ga = vec2(dFdx(a), dFdy(a)), gb = vec2(dFdx(b), dFdy(b)), gy = vec2(dFdx(d.y), dFdy(d.y));
        if (dot(gb, gb) < dot(ga, ga)) ga = gb;
        a *= 0.159155;
        ga *= 0.159155;
        float bank = textureGrad(uClouds, vec2(a * 3.0, d.y * 5.5 + 0.12), vec2(ga.x * 3.0, gy.x * 5.5), vec2(ga.y * 3.0, gy.y * 5.5)).g * 0.65
          + textureGrad(uClouds, vec2(a * 11.0, d.y * 17.0), vec2(ga.x * 11.0, gy.x * 17.0), vec2(ga.y * 11.0, gy.y * 17.0)).b * 0.35;
        c = mix(c, uSkyEdge * 1.08 + uGlow * (0.1 + 0.3 * pow(s, 3.0)), smoothstep(0.47, 0.72, bank) * smoothstep(0.004, 0.035, d.y) * (1.0 - smoothstep(0.2, 0.4, d.y)) * 0.85);
        c = mix(haze, c, smoothstep(-0.006, 0.026, d.y));
        if (uFog > 0.0) c = mix(c, vec3(0.66, 0.68, 0.69), fogAt(uEye) * 0.9 * (1.0 - smoothstep(0.05, 0.6, d.y)));
        gl_FragColor = vec4(mix(c, vec3(0.0035, 0.006, 0.0105), uFold.w), 1.0);
      }`,
  });
}

/** Wires: ribbons that never get thinner than the screen can draw, but paler. */
export function wireMaterial(light: Light, pixel: IUniform<number>): ShaderMaterial {
  return new ShaderMaterial({
    name: 'wire', uniforms: { ...light.uniforms, uPixel: pixel }, transparent: true, depthWrite: false, side: DoubleSide,
    vertexShader: /* glsl */ `
      ${LIGHT_GLSL}
      uniform float uPixel;
      attribute vec4 along;
      varying vec3 vAt; varying float vThin;
      void main() {
        vec3 at = (modelMatrix * vec4(position, 1.0)).xyz;
        vec3 v = at - uEye; float far = length(v);
        float least = far * uPixel * 0.55;
        float r = max(abs(along.w), least);
        vThin = abs(along.w) / r;
        vec3 side = normalize(cross(along.xyz, v));
        at += side * r * sign(along.w);
        vAt = at;
        gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${LIGHT_GLSL}
      varying vec3 vAt; varying float vThin;
      void main() { gl_FragColor = vec4(throughAir(vec3(0.045, 0.04, 0.035), vAt), sqrt(vThin) * 0.85); }`,
  });
}

/** Dust and smoke: soft round puffs that are born, drift with the wind, grow and go. */
export function puffMaterial(light: Light): ShaderMaterial {
  return new ShaderMaterial({
    name: 'puffs', uniforms: light.uniforms, transparent: true, depthWrite: false,
    vertexShader: /* glsl */ `
      ${LIGHT_GLSL}
      attribute vec4 iFrom; // where it rises, and when in its life it starts
      attribute vec4 iWay;  // heading of the thing that raises it, metres of its way, metres a second, where in it
      attribute vec4 iPuff; // seconds it lasts, size at the end, rise, how thick
      attribute vec3 iInk;
      attribute vec2 iWhen; // between which times of the year
      uniform vec4 uYear;
      ${HIGH}
      varying vec2 vUv; varying float vThick; varying vec3 vAt; varying vec3 vInk; varying float vSeed;
      void main() {
        float life = iPuff.x;
        float age = mod(uTime + iFrom.w * life, life);
        float born = uTime - age;
        vec3 at = iFrom.xyz;
        if (iWay.y > 0.0) {
          float loop = mod(iWay.w * iWay.y * 2.0 + born * iWay.z, iWay.y * 2.0);
          float s = loop > iWay.y ? 2.0 * iWay.y - loop : loop;
          at.xz += vec2(sin(iWay.x), cos(iWay.x)) * s;
          at.y += highAt(at.xz) - highAt(iFrom.xz);
        }
        float t = age / life;
        float size = iPuff.y * (0.12 + 0.88 * sqrt(t)) * step(iWhen.x, uYear.x) * step(uYear.x, iWhen.y);
        at += vec3(1.7, iPuff.z, 0.8) * age * (0.6 + 0.5 * fract(iFrom.w * 7.3)) + vec3(sin(iFrom.w * 40.0), 0.0, cos(iFrom.w * 31.0)) * size * 0.3;
        vec3 v = normalize(at - uEye);
        vec3 r = normalize(cross(v, vec3(0.0, 1.0, 0.0)));
        vec3 u = cross(r, v);
        vUv = position.xy;
        vSeed = iFrom.w;
        vThick = iPuff.w * smoothstep(0.0, 0.08, t) * (1.0 - t) * (1.0 - t);
        // Near the eye they lie many deep over the whole picture. The low grade draws every other one, and thicker.
        if (uSpare > 0.5) { vThick *= 1.8; if (gl_InstanceID % 2 == 1) vThick = size = 0.0; }
        vInk = iInk;
        vAt = at + (r * position.x + u * position.y) * size;
        gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0);
      }`,
    fragmentShader: /* glsl */ `
      ${LIGHT_GLSL}
      varying vec2 vUv; varying float vThick; varying vec3 vAt; varying vec3 vInk; varying float vSeed;
      void main() {
        float d = length(vUv);
        float n = texture2D(uClouds, vUv * 0.23 + vSeed * 7.0 - vec2(uTime * 0.012, 0.0)).g;
        float a = vThick * smoothstep(1.0, 0.1, d + (n - 0.5) * 1.1);
        if (a < 0.004) discard;
        vec3 v = normalize(vAt - uEye);
        float s = pow(max(dot(v, uSun), 0.0), 3.0);
        vec3 c = vInk * (uSunColour * (0.32 + 0.22 * vUv.y + s * 0.5) + uSkyTop * 0.6);
        gl_FragColor = vec4(throughAir(c, vAt), a);
      }`,
  });
}
