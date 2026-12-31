// Night printing of the world map. The dots stand for populations, never
// electricity consumption. The small lights are illustrative within a region.
import towns from './cities.json';
import { BALL } from './ink';
import { REGIONS, regionNear } from './planet';

interface Lamp { lat: number; lon: number; size: number; when: number }

// Spread consecutive steps across longitudes. Even a short load lights both
// sides of the Earth. A region's lights rise together over the next 6 percent.
export const order = (i: number): number => ((i * 0.61803398875) % 1) * 0.94;

export function lights(): Lamp[] {
  const lamps = REGIONS.map(({ centre: [lon, lat], people }, i) =>
    ({ lon, lat, size: 0.65 + Math.min(Math.sqrt(people) * 0.055, 0.5), when: order(i) }));
  for (const [, lon, lat, population] of towns as [string, number, number, number][]) {
    const i = regionNear(lat, lon, 0.8);
    if (i >= 0) lamps.push({ lon, lat, size: 0.9 + Math.sqrt(population) * 0.14, when: order(i) });
  }
  return lamps;
}

const NIGHT = /* glsl */ `
${BALL}
uniform sampler2D uRelief;
uniform vec3 uRight;
varying vec3 vAt;
uniform float uSpace;
// Fixed to the land so that the ink turns with the ball.
float seed(vec2 uv) {
  vec3 h = fract(vec3(uv.xyx)*vec3(0.1031,0.1030,0.0973));
  h += dot(h,h.yzx+33.33);
  return fract((h.x+h.y)*h.z);
}

float noiseAt(vec2 q) {
  vec2 k = floor(q), f = fract(q);
  f = f*f*(3.0-2.0*f);
  return mix(mix(seed(k),seed(k+vec2(1,0)),f.x),
             mix(seed(k+vec2(0,1)),seed(k+1.0),f.x),f.y);
}
// Longitude winds with latitude. Break up the bands at progressively
// smaller scales, leaving holes in the cloud even at the horizon.
vec3 atmosphere(vec3 p, vec3 surface) {
  float f = facing(p);
  float sun = clamp(0.44 - dot(p,uRight)*0.59 + p.y*0.43,0.0,1.0);
  vec2 q = vec2(atan(p.x,p.z),asin(clamp(p.y,-1.0,1.0)))*vec2(10.0,16.0);
  q.x += sin(q.y*0.55)*1.1;
  q.y += 1.2*noiseAt(q*0.43);
  q += (noiseAt(q*0.8)-0.5)*0.66;
  q += vec2(noiseAt(q*3.6),noiseAt(q*4.1))*0.19;
  float vapor = 0.0;
  float weight = 0.39;
  for (int i=0;i<6;i++) {
    vapor += noiseAt(q)*weight;
    weight *= 0.64;
    q = mat2(1.64,1.21,-1.21,1.64)*q;
  }
  float haze = smoothstep(0.53,0.86,vapor);
  vec3 cloud = vec3(0.53,0.67,0.80) * (0.32+sun*0.68);
  vec3 air = mix(surface,cloud,haze*0.52);
  air += vec3(0.028,0.18,0.38)*pow(1.0-f,2.6)*(0.28+sun);
  air += vec3(0.21,0.55,0.86)*pow(1.0-f,10.0)*sun;
  air += vec3(0.65,0.83,1.0)*pow(1.0-f,30.0)*sun;
  return air;
}
vec3 printNight(vec3 ink, vec3 p) {
  float f = facing(p);
  float west = clamp(0.44 - dot(p, uRight) * 0.52 + p.y * 0.38, 0.0, 1.0);
  float light = pow(1.0-f, 3.5) * west;
  ink *= 0.54 + 0.46 * smoothstep(0.0, 0.8, f);
  ink += light * vec3(0.18, 0.34, 0.39);
  ink += pow(1.0-f, 17.0) * west * vec3(0.60, 0.52, 0.29);
  return ink + (grain(gl_FragCoord.xy) - 0.5) * 0.034;
}`;

export const NIGHT_SEA = /* glsl */ `
${NIGHT}
void main() {
  vec3 p = onBall(vAt);
  float shelf = relief(uRelief, p).g * 2.0;
  vec3 ink = vec3(0.024,0.070,0.112) + vec3(0.047,0.101,0.121) * shelf;
  float lat = degrees(asin(p.y)), lon = degrees(atan(p.x,p.z));
  float grid = max(line(lat/15.0, 0.8), line(lon/15.0, 0.8)*step(abs(lat),81.0));
  vec3 sea = printNight(ink + grid*0.052, p);
  if (uSpace > 0.0) {
    vec3 normal = normalize(normalize(uEye) - uRight*0.17 - vec3(0,0.48,0));
    float sheen = pow(max(0.0,dot(normal,p)),43.0);
    vec3 ocean = vec3(0.008,0.034,0.077) + vec3(0.013,0.071,0.086)*shelf*shelf;
    ocean += vec3(0.058,0.122,0.173)*sheen*(0.74+0.26*noiseAt(p.xy*vec2(177.0,520.0)));
    sea = mix(sea,atmosphere(p,ocean),uSpace);
  }
  gl_FragColor = vec4(sea,1.0);
}`;

export const NIGHT_LAND = /* glsl */ `
${NIGHT}
uniform highp sampler2D uFacts;
uniform float uProgress;
flat varying float vOwner;
void main() {
  vec3 p = onBall(vAt);
  vec3 r = relief(uRelief,p).rgb;
  vec3 ink = vec3(0.065,0.145,0.181) + vec3(0.16,0.22,0.23) * r.r;
  ink += vec3(0.08,0.06,0.02) * r.b;
  ink = printNight(ink,p);
  if (uSpace > 0.0) {
    vec3 ground = vec3(0.021,0.050,0.069) + r.r*vec3(0.083,0.104,0.12) + r.b*vec3(0.05,0.026,0.014);
    ink = mix(ink,atmosphere(p,ground),uSpace);
  }
  if (vOwner < 512.0) {
    vec2 facts = texelFetch(uFacts,ivec2(int(vOwner),1),0).xy;
    float on = smoothstep(facts.y, facts.y+0.06, uProgress);
    vec2 at = vec2(degrees(atan(p.x,p.z)),degrees(asin(p.y)));
    vec2 cell = at*2.0;
    float cluster = seed(floor(cell*0.25));
    float crowd = facts.x*0.135+0.045;
    float power = smoothstep(0.91,1.06,seed(floor(cell)) + crowd*(0.4+cluster));
    vec2 q = fract(cell)-0.5;
    q -= uSpace*0.71*(vec2(seed(floor(cell)+31.0),seed(floor(cell)-18.0))-0.5);
    float d = length(q);
    float w = clamp(fwidth(cell.y)*0.5,0.05,0.42);
    float dotInk = 1.0-smoothstep(0.16-w,0.16+w,d);
    ink += on * vec3(1.0,0.61,0.23) * (crowd*0.075 + power*(0.13+dotInk*0.81));
  }
  gl_FragColor = vec4(ink,1.0);
}`;

export const LAMP_VERTEX = /* glsl */ `
uniform vec3 uEye;
uniform vec2 uSize;
uniform float uProgress;
attribute vec2 aCorner;
attribute vec4 iAt;
attribute float iWhen;
varying vec2 vUv;
varying float vLit;
void main() {
  vec4 at = projectionMatrix * viewMatrix * vec4(iAt.xyz,1.0);
  float face = dot(iAt.xyz,normalize(uEye-iAt.xyz));
  vLit = smoothstep(0.0,0.3,face)*smoothstep(iWhen,iWhen+0.06,uProgress);
  vUv = aCorner;
  gl_Position = vec4(at.xy / at.w + aCorner * (0.037*iAt.w*uSize.y)/uSize,0.0,1.0);
}`;

export const LAMP_FRAGMENT = /* glsl */ `
varying vec2 vUv;
varying float vLit;
void main() {
  float d = length(vUv);
  float core = 1.0-smoothstep(0.055,0.145,d);
  float halo = pow(max(0.0,1.0-d),3.5);
  gl_FragColor = vec4(mix(vec3(1.0,0.49,0.09),vec3(1.0,0.95,0.72),core),vLit*(0.63*halo+core));
}`;
