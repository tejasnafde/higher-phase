// The country between the districts as a printed map. Its coast, hills, rivers,
// canals and towns are the real ones (assets/map/region.py draws them into the
// folded space); its fields are a sign for fields, as on any map of this scale.
// The sheet comes in as single fields grow too small to be told apart, and goes
// over into the night of the globe.
import { BufferAttribute, BufferGeometry, LinearFilter, LinearMipmapLinearFilter, Mesh, ShaderMaterial, ShapeUtils, TextureLoader, Vector2, type IUniform, type Texture, Vector4 } from 'three';
import region from './globe/region.json';
import { colour, Ink } from './ink';
import { LIGHT_GLSL } from './light';
import { GRADES } from './pace';
import type { Flat } from './place';
import { inkMaterial, sheet } from './print';
import { REACH, REGION_GLSL, SHEET } from './region';
import { SEASON_GLSL } from './season';
import type { Stage } from './stage';

/** Undoes the short form of a line: steps of five metres, east and south. */
export function pathOf(steps: readonly number[]): Flat[] {
  const out: Flat[] = [];
  let [x, z] = [0, 0];
  for (let i = 0; i + 1 < steps.length; i += 2) { x += steps[i] as number; z += steps[i + 1] as number; out.push({ x: x * 5, z: z * 5 }); }
  return out;
}

const RIVER = colour('#2c6488');
const CANAL = colour('#256a86');
const PALE = colour('#d8c293');
const DRY = colour('#8a6a3f');
const BRICK = colour('#7d3f2b');
const DARK = colour('#33241c');

/** Metres of distance over which the small water goes again: from there it is thinner than a hair, and there is much of it. */
const FINE = [30000, 41000] as const;

/** Water and towns, a few hundred lines at a step: the small water, and all that is seen to the end. */
export function* waterAndTowns(): Generator<void, { fine: Ink; ink: Ink }> {
  const [fine, ink] = [new Ink(), new Ink()];
  const lay = function* (lines: readonly number[][], each: (p: Flat[]) => void): Generator<void> { for (let i = 0; i < lines.length; i += 1) { each(pathOf(lines[i] as number[])); if (i % 240 === 239) yield; } };
  yield* lay(region.seasonal, (p) => fine.line(p, 8, 1.9, DRY, 'thinDashed', 0.7));
  yield* lay(region.courses, (p) => fine.line(p, 16, 2.2, CANAL, 'thin', 1));
  yield* lay(region.canals, (p) => { ink.line(p, 60, 4.6, PALE, 'thin', 0.85); ink.line(p, 34, 2.7, CANAL, 'thin'); });
  yield* lay(region.small, (p) => ink.line(p, 40, 2, RIVER, 'thin'));
  yield* lay(region.ghaggar, (p) => ink.line(p, 56, 2.9, RIVER, 'thinDashed'));
  yield* lay(region.great, (p) => { ink.line(p, 120, 4.8, PALE, 'thin', 0.85); ink.line(p, 74, 2.8, RIVER, 'thin'); });
  yield* lay(region.towns, (p) => {
    const faces = ShapeUtils.triangulateShape(p.map((k) => new Vector2(k.x, k.z)), []);
    ink.shape(p, faces, BRICK, 'blocks', 1);
    ink.line([...p, p[0] as Flat], 10, 1.7, DARK, 'thin', 0.9);
  });
  return { fine, ink };
}

const VERTEX = /* glsl */ `
${LIGHT_GLSL}
varying vec2 vFlat; varying vec3 vAt;
void main() { vFlat = position.xz; vAt = unfold(position); gl_Position = projectionMatrix * viewMatrix * vec4(vAt, 1.0); }`;

const FRAGMENT = /* glsl */ `
${LIGHT_GLSL}
${SEASON_GLSL}
${REGION_GLSL}
uniform sampler2DArray uGroundMap;
uniform vec4 uGroundRect[4];
uniform vec2 uGroundPart[4];
uniform vec4 uInsets[4];
uniform float uLaid;
varying vec2 vFlat; varying vec3 vAt;
float one(vec2 p) { vec3 q = fract(vec3(p.xyx) * 0.1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
vec2 two(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(0.1031, 0.1030, 0.0973)); q += dot(q, q.yzx + 33.33); return fract((q.xx + q.yz) * q.zy); }
// A line of so many pixels at a distance given in metres.
float stroke(float metres, float dot_, float wide) { return 1.0 - smoothstep(wide * 0.5 - 0.5, wide * 0.5 + 0.5, metres / dot_); }
const float VILLAGE = 2700.0;
void main() {
  vec2 p = vFlat;
  vec2 gx = dFdx(p), gy = dFdy(p);
  // Metres of the map to a pixel.
  float dot_ = max(0.5 * (length(gx) + length(gy)), 0.01);
  vec2 uv = onSheet(p);
  vec3 lie = texture2D(uRegion, uv).rgb;
  float shore = (lie.r - 0.5) * ${(REACH * 2).toFixed(1)};
  float hills = abs(textureLod(uRegion, uv, 3.0).g - 0.5) * 2.0;
  float wet = lie.b;
  vec4 grain = texture2D(uClouds, p / 5200.0);
  wet += (grain.g - 0.5) * 0.16;

  // The districts are insets, drawn from the picture of their own ground.
  vec4 plan = vec4(0.0);
  float inset = 0.0;
  vec3 share_ = vec3(0.0);
  int at_ = -1;
  for (int i = 0; i < 4; i++) { vec2 k = (p - uInsets[i].xy) / uInsets[i].zw; if (min(k.x, k.y) >= 0.0 && max(k.x, k.y) <= 1.0) at_ = i; }
  // Read once and after the loop: a read inside it is paid for four times by every pixel of the sheet.
  if (at_ >= 0) {
    vec4 r = uGroundRect[at_];
    vec2 part = uGroundPart[at_] / r.zw;
    plan = textureGrad(uGroundMap, vec3((p - r.xy) * part, float(at_)), gx * part, gy * part);
    inset = 1.0;
    share_ = sharesAt(r.xy + r.zw * 0.5);
  }

  // Whose village the land belongs to, and how far it is to the next one's.
  vec2 cell = floor(p / VILLAGE), in_ = p / VILLAGE - cell;
  vec2 own = vec2(0.0), seat = vec2(0.0);
  float least = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 r = g + 0.15 + 0.7 * two(cell + g) - in_; float d = dot(r, r); if (d < least) { least = d; seat = r; own = cell + g; } }
  float bound = 9.0;
  for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) { vec2 g = vec2(float(i), float(j)); vec2 r = g + 0.15 + 0.7 * two(cell + g) - in_; vec2 to = r - seat; if (dot(to, to) > 1e-4) bound = min(bound, dot(0.5 * (seat + r), normalize(to))); }
  bound *= VILLAGE;
  seat *= VILLAGE;
  if (inset > 0.0) { own = vec2(3.0); seat = -p; bound = 1e6; }
  vec2 who = two(own + 7.0);
  float there = textureLod(uRegion, onSheet(p + seat), 2.0).b;

  // Its fields. By the canals they were laid out square to the north; elsewhere each village has its own way.
  float turn = (who.x - 0.5) * mix(1.4, 0.2, smoothstep(0.42, 0.62, there) * step(there, 0.86)) * (1.0 - inset);
  mat2 way = mat2(cos(turn), sin(turn), -sin(turn), cos(turn));
  vec2 q = way * -seat;
  float deep = mix(120.0, 190.0, who.y) * mix(1.0, 0.72, smoothstep(0.84, 0.94, there));
  // Lots lie in blocks with a lane between them; in a block they are cut by halves and quarters.
  vec2 block = vec2(deep * 4.0, deep * 4.0);
  vec2 b = floor(q / block);
  vec2 f = fract(q / block) * 4.0;
  vec2 cut = two(b + own * 5.0);
  bool lies = cut.x > 0.5;
  if (lies) f = f.yx;
  float line_ = floor(f.y);
  float wide = one(vec2(line_, cut.y * 91.0)) < 0.55 ? 2.0 : one(vec2(line_ + 9.0, cut.y * 57.0)) < 0.6 ? 1.0 : 4.0;
  vec2 low = vec2(floor(f.x / wide) * wide, line_);
  vec2 in2 = min(f - low, low + vec2(wide, 1.0) - f) * deep;
  float side = min(in2.x, in2.y);
  vec2 lot = two(b * 4.0 + low + own * vec2(13.0, 17.0));
  // The land is asked in the middle of a lot, so that a field is of one kind from edge to edge.
  vec2 mid_ = low + vec2(wide * 0.5, 0.5);
  if (lies) mid_ = mid_.yx;
  vec2 heart = p + seat + ((b + mid_ / 4.0) * block) * way;
  vec3 lieIn = textureLod(uRegion, onSheet(heart), 1.0).rgb;
  float rough = max(abs(textureLod(uRegion, onSheet(heart), 2.0).g - 0.5) * 2.0, 0.0);
  vec4 patch_ = texture2D(uClouds, heart / 6100.0);

  float irrigated = smoothstep(0.42, 0.62, wet), sand = (1.0 - smoothstep(0.16, 0.42, wet)) * (1.0 - inset), coast = smoothstep(0.82, 0.95, wet) * (1.0 - inset);
  float tilled = smoothstep(0.42, 0.62, lieIn.b + (patch_.g - 0.5) * 0.16), dunes = 1.0 - smoothstep(0.16, 0.42, lieIn.b + (patch_.g - 0.5) * 0.2);
  float bare = smoothstep(0.16, 0.42, hills) * (1.0 - inset);
  vec3 ground = mix(vec3(0.6, 0.41, 0.215), vec3(0.545, 0.405, 0.18), irrigated);
  ground = mix(ground, vec3(0.8, 0.55, 0.295), sand);
  ground = mix(ground, vec3(0.27, 0.32, 0.14), coast);
  ground = mix(ground, mix(vec3(0.52, 0.355, 0.2), vec3(0.24, 0.29, 0.14), smoothstep(0.55, 0.8, wet)), bare * 0.9);
  // Inks of the crops: ripe wheat, straw that is cut, berseem and trees, bare earth. Neighbours sow alike.
  float share = fract(lot.x * 0.62 + smoothstep(0.25, 0.75, patch_.b) * 0.38);
  vec3 crop = mix(vec3(0.76, 0.445, 0.105), vec3(0.88, 0.575, 0.19), lot.y);
  // By the canals of the Plain it is what its council has planted; on the dry land what the rain brings up.
  if (inset < 0.5) share_ = coast > 0.5 ? vec3(0.9, 0.0, 0.1) : vec3(uYear.y * irrigated, mix(0.75, uYear.z, irrigated), mix(1.0, uYear.w, irrigated));
  float own_ = fract(lot.x * 7.77 + lot.y * 3.1);
  float kind = share < mix(0.05, 0.17, tilled) ? 3.0 : share < mix(0.2, 0.23, tilled) ? 2.0 : share < mix(0.55, 0.4, tilled) ? 1.0 : 0.0;
  vec2 bears = standing(own_, kind, uYear.x, share_);
  if (kind > 2.5) crop = mix(vec3(0.3, 0.33, 0.11), vec3(0.4, 0.4, 0.145), lot.y);
  else if (kind > 1.5 && uYear.x < 1.0) crop = vec3(0.5, 0.295, 0.165);
  else if (bears.x > 0.5 && bears.x < 1.5) crop = vec3(0.86, 0.63, 0.33);
  else if (bears.x > 0.5) {
    // Paddy is the bluest green on the sheet, with the water in it; row crops are dark and dull.
    float gold = max(smoothstep(1.84, 2.1, uYear.x) * step(uYear.x, 2.5), smoothstep(3.74, 4.0, uYear.x));
    vec3 ripe_ = crop;
    crop = bears.x < 2.5 ? vec3(0.3, 0.42, 0.4) : bears.x < 3.5 ? mix(vec3(0.35, 0.5, 0.33), vec3(0.24, 0.46, 0.15), smoothstep(0.1, 0.6, bears.y)) : bears.x < 4.5 ? (isMaize(own_) ? vec3(0.25, 0.27, 0.085) : vec3(0.42, 0.36, 0.13))
      : bears.x < 5.5 ? vec3(0.46, 0.28, 0.16) : bears.x < 6.5 ? mix(vec3(0.47, 0.42, 0.2), vec3(0.3, 0.44, 0.13), smoothstep(0.05, 0.5, bears.y)) : mix(vec3(0.72, 0.54, 0.3), vec3(0.46, 0.43, 0.2), bears.y);
    crop = mix(crop, ripe_ * (bears.x < 4.5 ? vec3(0.95, 1.05, 1.1) : vec3(1.0)), bears.x < 5.0 || bears.x > 5.5 ? gold * step(bears.x, 6.5) : 0.0);
    crop *= 0.92 + 0.16 * lot.y;
  }
  vec3 paddy = share < 0.4 ? vec3(0.22, 0.33, 0.125) : share < 0.72 ? vec3(0.32, 0.385, 0.14) : share < 0.86 ? vec3(0.47, 0.27, 0.15) : vec3(0.58, 0.47, 0.2);
  crop = mix(crop, paddy, step(0.86, lieIn.b) * (1.0 - inset) * (uYear.x < 1.0 ? 1.0 : 0.0));
  // Not all land is sown: little in the sand, none on the hills, all of it by the canals.
  float sown = step(one(lot * 71.0 + 3.0), mix(mix(0.8, 1.0, tilled), 0.05, dunes * (1.0 - inset))) * step(rough, 0.3);
  if (inset > 0.0) sown = step(plan.b, 0.06) * step(0.93, plan.g) * step(0.55, plan.r) * step(plan.r, 0.625) * step(plan.a, 0.05);
  // Single fields go before they are too small to be crisp.
  float told = smoothstep(deep / 2.4, deep / 6.0, dot_);
  vec3 c = mix(ground, crop, sown * mix(0.42, 0.88, told));
  c = mix(c, mix(ground, vec3(0.7, 0.46, 0.17) * mix(vec3(1.0), uMean, 0.85), 0.45 * (1.0 - coast) * (1.0 - sand) * (1.0 - bare)), 1.0 - told);
  c *= 1.0 - 0.38 * stroke(side, dot_, 0.95) * told * sown;
  // Between blocks a lane, between villages a wider one, and in the middle the village itself, lanes going out from it.
  vec2 lane = min(fract(q / block), 1.0 - fract(q / block)) * block;
  c = mix(c, vec3(0.93, 0.76, 0.5), stroke(min(lane.x, lane.y), dot_, 1.3) * 0.5 * told * sown);
  float quiet_ = (1.0 - bare) * (1.0 - 0.5 * sand) * (1.0 - inset) * (1.0 - smoothstep(24.0, 60.0, dot_));
  c = mix(c, vec3(0.33, 0.215, 0.12), stroke(bound, dot_, 1.3) * 0.5 * quiet_);
  float house = length(seat) + (one(floor(q / 26.0)) - 0.5) * 90.0;
  float homes = step(house, mix(60.0, 140.0, who.x)) * step(0.34, one(floor(q / 26.0) + 11.0)) * step(0.0, shore - 200.0) * step(who.y, mix(0.96, 0.6, sand));
  c = mix(c, vec3(0.34, 0.15, 0.095), homes * quiet_ * 0.92);

  // Sand is dotted, as it always was on such maps.
  float step_ = exp2(ceil(log2(dot_ * 5.5)));
  if (sand > 0.01) {
    vec2 k = floor(p / step_);
    vec2 to = (fract(p / step_) - 0.25 - 0.5 * two(k)) * step_;
    float dune = texture2D(uClouds, p * vec2(1.0, 2.6) / 9000.0).g;
    c = mix(c, vec3(0.4, 0.22, 0.09), stroke(length(to), dot_, 1.7) * sand * (1.0 - sown) * step(one(k + 5.0), smoothstep(0.3, 0.7, dune)) * 0.6);
  }
  // Hills are ruled: the darker the slope, the broader the rule. Rules halve in number as the eye goes up, one in two fading out.
  vec2 t = vec2(0.6 / 1024.0, 0.0);
  float slope = (texture2D(uRegion, uv + t).g + texture2D(uRegion, uv - t).g + texture2D(uRegion, uv + t.yx).g + texture2D(uRegion, uv - t.yx).g) * 0.5 - 1.0;
  slope *= 1.0 - inset;
  if (abs(slope) > 0.03) {
    float l = log2(max(dot_ * 3.0, 1.0));
    float gap = exp2(floor(l));
    float u = dot(p, vec2(0.34, 0.94)) / gap;
    float n = floor(u + 0.5);
    float away = abs(u - n) * gap;
    float shade = smoothstep(0.05, 0.85, -slope);
    float odd = mod(n, 2.0) > 0.5 ? 1.0 - fract(l) : 1.0;
    c *= 1.0 - 0.3 * shade * vec3(1.0, 0.96, 0.9);
    c = mix(c, vec3(0.15, 0.085, 0.045), (1.0 - smoothstep(shade * 1.15 - 0.5, shade * 1.15 + 0.6, away / dot_)) * smoothstep(0.02, 0.2, shade) * odd * 0.5);
    c = mix(c, vec3(0.95, 0.74, 0.47), smoothstep(0.08, 0.9, slope) * 0.42);
  }

  // What is built, trodden and wet on a district's ground.
  if (inset > 0.0) {
    c = mix(c, mix(vec3(0.6, 0.45, 0.24), vec3(0.36, 0.36, 0.15), smoothstep(0.35, 0.8, plan.r)), 1.0 - sown);
    c = mix(c, vec3(0.86, 0.68, 0.45), plan.b * 0.75);
    vec2 roofs = abs(fract(p / vec2(58.0, 41.0)) - 0.5);
    c = mix(c, mix(vec3(0.34, 0.15, 0.095), vec3(0.6, 0.4, 0.25), step(0.41, max(roofs.x, roofs.y)) * smoothstep(14.0, 7.0, dot_)), smoothstep(0.12, 0.4, 1.0 - plan.g));
    c = mix(c, vec3(0.1, 0.23, 0.31), plan.a);
  }

  // The sea, with lines along the shore that open out.
  float edge = dot_ * 0.75;
  if (shore < edge) {
    float out_ = max(-shore, 0.0);
    vec3 sea = mix(vec3(0.115, 0.205, 0.225), vec3(0.05, 0.1, 0.125), smoothstep(0.0, 2400.0, out_));
    float ripple = 0.0;
    float at = 0.0;
    for (int i = 1; i < 6; i++) { at += (3.0 + float(i) * 1.7) * dot_; ripple = max(ripple, stroke(abs(out_ - at), dot_, 1.0) * (1.0 - float(i) * 0.15)); }
    sea = mix(sea, vec3(0.3, 0.44, 0.47), ripple * 0.62 * step(out_, 2300.0));
    c = mix(c, sea, smoothstep(edge, -edge, shore));
  }
  c = mix(c, vec3(0.035, 0.045, 0.05), stroke(abs(shore), dot_, 1.7) * 0.85);

  // Ink sits unevenly on paper.
  c *= 0.965 + 0.07 * texture2D(uClouds, gl_FragCoord.xy / 341.0).b;
  c *= 1.0 - 0.3 * uWet;
  c = throughAir(quiet(c * 0.92), vAt);
  vec2 rim = abs(uv - 0.5);
  gl_FragColor = vec4(c, uLaid * (1.0 - smoothstep(0.44, 0.495, max(rim.x, rim.y))));
}`;

export class Survey {
  private readonly ground: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly ink: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly fine: Mesh<BufferGeometry, ShaderMaterial>;
  private picture: Texture | null = null;
  /** How far the sheet has come in, 0 to 1. */
  laid = 0;
  constructor(private readonly stage: Stage, grounds: Record<string, IUniform>, insets: readonly Vector4[]) {
    const n = 96;
    const pos = new Float32Array((n + 1) ** 2 * 3);
    const index: number[] = [];
    for (let j = 0; j <= n; j += 1) for (let i = 0; i <= n; i += 1) {
      const k = j * (n + 1) + i;
      pos.set([SHEET.x + (i / n) * SHEET.side, 0, SHEET.z + (j / n) * SHEET.side], k * 3);
      if (i > 0 && j > 0) index.push(k - 1, k, k - n - 1, k - 1, k - n - 1, k - n - 2);
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(pos, 3));
    g.setIndex(index);
    this.ground = new Mesh(g, new ShaderMaterial({
      name: 'survey', transparent: true, depthTest: false, depthWrite: false, vertexShader: VERTEX, fragmentShader: FRAGMENT,
      uniforms: { ...stage.light.uniforms, ...grounds, uLaid: { value: 0 }, uInsets: { value: Array.from({ length: 4 }, (_, i) => insets[i] ?? new Vector4(1e9, 1e9, 1, 1)) } },
    }));
    [this.fine, this.ink] = [0, 1].map(() => { const m = new Mesh(new BufferGeometry(), inkMaterial(stage.light, stage.pixel, 1, false)); m.material.depthTest = false; return m; }) as [Mesh<BufferGeometry, ShaderMaterial>, Mesh<BufferGeometry, ShaderMaterial>];
    this.ground.renderOrder = 14;
    this.fine.renderOrder = 14.5;
    this.ink.renderOrder = 15;
    for (const m of [this.ground, this.fine, this.ink]) { m.name = 'survey'; m.frustumCulled = false; m.visible = false; stage.scene.add(m); }
  }
  /** Fetches the picture and draws the water and the towns, a part at each step. */
  *raise(): Generator<void> {
    new TextureLoader().load(new URL('./globe/region.png', import.meta.url).href, (t) => {
      t.flipY = false;
      t.minFilter = LinearMipmapLinearFilter;
      t.magFilter = LinearFilter;
      t.anisotropy = 4;
      this.picture = t;
      (this.stage.light.uniforms.uRegion as IUniform<Texture>).value = t;
    });
    yield;
    const { fine, ink } = yield* waterAndTowns();
    yield;
    this.fine.geometry = sheet(new Float32Array(fine.data), new Uint32Array(fine.index));
    yield;
    this.ink.geometry = sheet(new Float32Array(ink.data), new Uint32Array(ink.index));
  }
  /** Call for each frame. */
  see(): void {
    const { distance, fold } = this.stage;
    const { laid: over } = GRADES[this.stage.quality];
    const t = this.picture && fold ? Math.min(1, Math.max(0, (distance - over[0]) / (over[1] - over[0]))) : 0;
    const laid = t * t * (3 - 2 * t);
    this.laid = laid;
    (this.ground.material.uniforms.uLaid as IUniform<number>).value = laid;
    (this.ink.material.uniforms.uFaint as IUniform<number>).value = laid;
    const seen = laid > 0 && (fold?.night ?? 0) < 1;
    this.ground.visible = seen;
    this.ink.visible = seen;
    const small = laid * Math.min(1, Math.max(0, (FINE[1] - distance) / (FINE[1] - FINE[0])));
    (this.fine.material.uniforms.uFaint as IUniform<number>).value = small;
    this.fine.visible = small > 0;
  }
  dispose(): void { for (const m of [this.ground, this.fine, this.ink]) { m.removeFromParent(); m.geometry.dispose(); m.material.dispose(); } this.picture?.dispose(); }
}
