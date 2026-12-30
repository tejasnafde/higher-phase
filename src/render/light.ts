// The light and the air, shared by every material. One set of uniforms, so that
// a change of hour is one change. The GLSL here is pasted in front of each
// shader that is lit.
import { Color, DataArrayTexture, DataTexture, LinearFilter, LinearMipmapLinearFilter, Matrix4, RepeatWrapping, RGBAFormat, UnsignedByteType, Vector2, Vector3, Vector4, type IUniform, type Texture } from 'three';
import { ANCHORS, FOLD_GLSL, HOMES } from './fold';
import { noRegion } from './region';
import { LAYERS, paintClouds, paintSurfaces, TILE } from './surfaces';

/** The sun over the Malwa in the second week of April, an hour and a half after it is up. */
export const SUN = { heading: 84, height: 17 } as const;

/** Direction to the sun for a heading in degrees clockwise from north and a height above the horizon. */
export function sunDirection(heading: number, height: number): Vector3 {
  const a = (heading * Math.PI) / 180;
  const h = (height * Math.PI) / 180;
  return new Vector3(Math.sin(a) * Math.cos(h), Math.sin(h), -Math.cos(a) * Math.cos(h));
}

export interface Light {
  /** Uniforms by name; every material holds these same objects. */
  uniforms: Record<string, IUniform>;
  dispose(): void;
}

function tiled(t: DataArrayTexture | DataTexture, anisotropy: number): void {
  t.wrapS = RepeatWrapping;
  t.wrapT = RepeatWrapping;
  t.magFilter = LinearFilter;
  t.minFilter = LinearMipmapLinearFilter;
  t.generateMipmaps = true;
  t.anisotropy = anisotropy;
  t.format = RGBAFormat;
  t.type = UnsignedByteType;
  t.needsUpdate = true;
}

/** Paints the surfaces and sets the hour. */
export function createLight(anisotropy: number): Light {
  const data = paintSurfaces();
  const colour = new DataArrayTexture(data.colour, TILE, TILE, LAYERS);
  const relief = new DataArrayTexture(data.relief, TILE, TILE, LAYERS);
  const clouds = new DataTexture(paintClouds(), TILE, TILE);
  tiled(colour, Math.min(4, anisotropy));
  tiled(relief, Math.min(2, anisotropy));
  tiled(clouds, 2);
  const rgb = (r: number, g: number, b: number): Color => new Color().setRGB(r, g, b);
  return {
    uniforms: {
      uSurfaces: { value: colour },
      uRelief: { value: relief },
      uClouds: { value: clouds },
      uSun: { value: sunDirection(SUN.heading, SUN.height) },
      uSunColour: { value: rgb(5.0, 3.5, 2.12) },
      uSkyTop: { value: rgb(0.25, 0.37, 0.52) },
      uSkyEdge: { value: rgb(0.92, 0.79, 0.61) },
      uFarOff: { value: rgb(0.47, 0.62, 0.78) },
      uGlow: { value: rgb(2.1, 1.35, 0.72) },
      uBounce: { value: rgb(0.4, 0.29, 0.17) },
      uHaze: { value: 0.0002 },
      uQuiet: { value: 0 },
      // Where snow lies; see snowOn in material.ts. Nowhere, until a ground says so.
      uSnow: { value: new Vector4(0, 0, 0, 0) },
      uSnowLine: { value: new Vector4(0, 1, 0, 0) },
      uWet: { value: 0 },
      uFog: { value: 0 },
      uBroken: { value: 0 },
      uYear: { value: new Vector4(0, 1, 0, 1) },
      uMean: { value: new Vector3(1, 1, 1) },
      uLush: { value: 0 },
      /** 1 where one made ground is all there is, and its year is everybody's. */
      uAlone: { value: 0 },
      uFogOn: { value: new Vector4(0, 0, 1, 0) },
      uAnchors: { value: Array.from({ length: ANCHORS }, () => new Vector4()) },
      uLean: { value: [new Vector3(), new Vector3()] },
      uHomes: { value: Array.from({ length: HOMES }, () => new Vector2(1e9, 1e9)) },
      uRegion: { value: noRegion() as Texture },
      uFold: { value: new Vector4(1e6, 0, 0, 0) },
      uEye: { value: new Vector3() },
      uTime: { value: 0 },
      uWind: { value: 0 },
      uShadow0: { value: null as Texture | null },
      uShadow1: { value: null as Texture | null },
      uShadowFrom0: { value: new Matrix4() },
      uShadowFrom1: { value: new Matrix4() },
      uShadowTexel: { value: new Vector2(1, 1) },
      uShadowSize: { value: 2048 },
      uSpare: { value: 0 },
      // Whether lamps burn, and where; see lamps.ts.
      uLamps: { value: 0 },
      uLampMap: { value: null as Texture | null },
      uLampAt: { value: new Vector4(1e9, 1e9, 1, 1) },
    },
    dispose() {
      colour.dispose();
      relief.dispose();
      clouds.dispose();
    },
  };
}

/** Uniforms, the sky, the air between and the shadow of the sun. */
export const LIGHT_GLSL = /* glsl */ `
precision highp sampler2DArray;
precision highp sampler2DShadow;
uniform sampler2DArray uSurfaces;
uniform sampler2DArray uRelief;
uniform sampler2D uClouds;
uniform vec3 uSun;
uniform vec3 uSunColour;
uniform vec3 uSkyTop;
uniform vec3 uSkyEdge;
uniform vec3 uFarOff;
uniform vec3 uGlow;
uniform vec3 uBounce;
uniform float uHaze;
// Rain on the ground, and fog: how thick, and the two ends of the line it lies on.
uniform float uWet;
uniform float uFog;
// Broken cloud of the rains, 0 to 1.
uniform float uBroken;
uniform vec4 uFogOn;
// How far the land steps back behind what is printed over it, 0 to 1.
uniform float uQuiet;
vec3 quiet(vec3 c) {
  float l = dot(c, vec3(0.25, 0.65, 0.1));
  return mix(c, mix(vec3(0.25, 0.215, 0.15), vec3(l) * vec3(1.14, 1.0, 0.76), 0.66), uQuiet);
}
${FOLD_GLSL}
uniform vec3 uEye;
uniform float uTime;
uniform float uWind;
uniform sampler2DShadow uShadow0;
uniform sampler2DShadow uShadow1;
uniform mat4 uShadowFrom0;
uniform mat4 uShadowFrom1;
uniform vec2 uShadowTexel;
uniform float uShadowSize;
// 1 on the low grade: one look into the shadow map, and no grain on walls.
uniform float uSpare;
// Lamplight; see lamps.ts. The last number is metres over the ground.
uniform float uLamps;
uniform sampler2D uLampMap;
uniform vec4 uLampAt;
vec3 lampsOn(vec3 at, vec3 n, float above) {
  vec2 g = (at.xz - uLampAt.xy) / uLampAt.zw;
  float k = texture2D(uLampMap, g).r * step(max(abs(g.x - 0.5), abs(g.y - 0.5)), 0.5);
  return vec3(1.0, 0.56, 0.23) * uLamps * k * (0.35 + k) * mix(0.55, 1.0, clamp(n.y, 0.0, 1.0)) * (1.0 - smoothstep(2.2, 8.5, above));
}

vec3 skyAlong(vec3 d) {
  float up = max(d.y, 0.0);
  vec3 c = mix(uSkyEdge, uSkyTop, 1.0 - exp(-up * 6.5));
  float s = max(dot(d, uSun), 0.0);
  c += uGlow * (pow(s, 5.0) * 0.16 + pow(s, 38.0) * 0.4) * exp(-up * 1.8);
  return c;
}
// Towards the sun the dust is gold; away from it the sky shows through, and it is blue.
vec3 hazeAlong(vec3 d) {
  float s = dot(d, uSun);
  vec3 c = mix(uSkyEdge * 0.86, uFarOff, 0.72 * smoothstep(0.75, -0.5, s));
  return c + uGlow * (pow(max(s, 0.0), 4.0) * 0.26);
}
// A bank of fog lies along one stretch, thinning out to its sides and upwards.
float fogAt(vec3 at) {
  vec2 run = uFogOn.zw - uFogOn.xy, to = at.xz - uFogOn.xy;
  float off = length(to - run * clamp(dot(to, run) / dot(run, run), 0.0, 1.0));
  float fog = 0.0;
  if (off <= 2300.0) {
    float ragged = texture2D(uClouds, at.xz / 2900.0 - vec2(uWind * 0.0016, 0.0)).g;
    fog = uFog * smoothstep(2300.0, 700.0, off + (ragged - 0.5) * 1300.0) * exp(-max(at.y, 0.0) / 90.0);
  }
  return fog;
}
// Dust hangs low: the higher the eye, the thinner the air it looks through.
vec3 throughAir(vec3 c, vec3 at) {
  vec3 v = at - uEye;
  float far = length(v);
  vec3 d = v / max(far, 0.001);
  float h = max(uEye.y - at.y, 0.0) / 260.0;
  float thin = h > 0.01 ? (1.0 - exp(-h)) / h : 1.0;
  float air = (1.0 - exp(-uHaze * far * thin)) * (1.0 - uFold.w);
  c = mix(c, hazeAlong(d), air);
  if (uFog > 0.0) c = mix(c, vec3(0.66, 0.68, 0.69), fogAt(at) * 0.86 * (1.0 - exp(-far / 170.0)) * (1.0 - uFold.w));
  return c;
}
float taps(sampler2DShadow map, vec3 p) {
  float e = 1.0 / uShadowSize;
  float a = texture(map, p);
  if (uSpare <= 0.5) {
    a += texture(map, p + vec3(1.3 * e, 0.5 * e, 0.0));
    a += texture(map, p + vec3(-0.5 * e, 1.3 * e, 0.0));
    a += texture(map, p + vec3(-1.3 * e, -0.5 * e, 0.0));
    a += texture(map, p + vec3(0.5 * e, -1.3 * e, 0.0));
    a *= 0.2;
  }
  return a;
}
// One way out: Direct3D takes a value returned from within a branch for one that may be missing.
float sunOn(vec3 at, vec3 n) {
  float lit = 1.0;
  float slope = 1.0 - clamp(dot(n, uSun), 0.0, 1.0);
  vec3 p = (uShadowFrom0 * vec4(at + n * uShadowTexel.x * (0.6 + 1.6 * slope), 1.0)).xyz;
  vec2 e = abs(p.xy - 0.5);
  if (max(e.x, e.y) < 0.49 && p.z < 1.0) lit = taps(uShadow0, p);
  else {
    p = (uShadowFrom1 * vec4(at + n * uShadowTexel.y * (0.6 + 1.6 * slope), 1.0)).xyz;
    e = abs(p.xy - 0.5);
    float edge = smoothstep(0.42, 0.495, max(e.x, e.y));
    if (edge < 1.0 && p.z < 1.0) lit = mix(texture(uShadow1, p), 1.0, edge);
  }
  return lit;
}
// Thin cloud passes over the plain; the land under it is a shade cooler.
float cloudOver(vec3 at) {
  float c = texture2D(uClouds, at.xz / 5200.0 + vec2(uWind * 0.0011, 0.13)).r;
  // From high up the same few clouds would show as a pattern.
  return 1.0 - (0.34 + 0.3 * uBroken) * smoothstep(0.56 - 0.13 * uBroken, 0.82 - 0.2 * uBroken, c) * (1.0 - smoothstep(7000.0, 18000.0, uEye.y));
}
vec3 ambientOn(vec3 n) {
  float up = n.y * 0.5 + 0.5;
  vec3 dome = mix(uSkyEdge * 0.4, uSkyTop * 0.95, up * up);
  vec3 side = uGlow * 0.1 * max(dot(n, normalize(vec3(uSun.x, 0.1, uSun.z))), 0.0);
  return mix(uBounce, dome, smoothstep(0.0, 0.75, up)) + side;
}
`;
