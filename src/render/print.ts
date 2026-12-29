// Puts ribbons, hatching and the ghost on the stage. What is printed changes
// only when the player or the state does; the marks of trains go with them.
import { BufferAttribute, BufferGeometry, DoubleSide, DynamicDrawUsage, FrontSide, GreaterDepth, LessEqualDepth, Mesh, ShaderMaterial, type IUniform } from 'three';
import type { Frame } from '../shared/net';
import type { MapOverlay, ViewState } from '../shared/view';
import { footOf } from './building';
import { ease } from './camera';
import { colour, CORNER, drape, type Ink, PATTERN } from './ink';
import { LIGHT_GLSL, type Light } from './light';
import { marksOf, type GhostModel, type Live, type Look } from './marks';
import { builtKey } from './models/built';
import type { Network } from './network';
import { overlayOf } from './overlays';
import { Piles } from './piles';
import type { Flat } from './place';
import type { Rails } from './places';
import { modelOf } from './registry';
import type { Stage } from './stage';

const VERTEX = /* glsl */ `
${LIGHT_GLSL}
uniform float uPixel;
attribute vec3 aOut; attribute vec4 aAlong; attribute vec2 aLeast;
varying vec3 vAt; varying vec2 vUv; varying float vWide; flat varying vec3 vInk; flat varying float vStrength; flat varying float vPattern;
void main() {
  vec3 at = (modelMatrix * vec4(position, 1.0)).xyz;
  vec3 on = unfold(at);
  float far = length(on - uEye);
  // Half the ribbon, in metres: never less than so many pixels.
  float half_ = max(aOut.z, far * uPixel * aLeast.y * 0.5);
  at.xz += aOut.xy * half_;
  at.y += min(far * 0.0009, 6.0);
  at = unfold(at);
  vAt = at; vUv = aAlong.xy; vWide = half_ * 2.0;
  vec3 c = floor(vec3(aAlong.z / 65536.0, mod(aAlong.z / 256.0, 256.0), mod(aAlong.z, 256.0))) / 255.0;
  vInk = c * c; vStrength = aAlong.w; vPattern = aLeast.x;
  gl_Position = projectionMatrix * viewMatrix * vec4(at, 1.0);
}`;
const FRAGMENT = /* glsl */ `
${LIGHT_GLSL}
uniform float uFaint; uniform float uHidden;
varying vec3 vAt; varying vec2 vUv; varying float vWide; flat varying vec3 vInk; flat varying float vStrength; flat varying float vPattern;
float band(float x, float a, float b) { float w = fwidth(x); return smoothstep(a - w, a + w, x) * (1.0 - smoothstep(b - w, b + w, x)); }
void main() {
  int p = int(vPattern + 0.5);
  vec3 c = vInk;
  float a = vStrength;
  float far = length(vAt - uEye);
  // Behind a building only lines show through; hatching there would seem painted on its wall.
  if (p >= 10 && uHidden > 0.5) discard;
  if (p < 10) {
    // Lengths go by powers of two of the width, so that dashes do not swim as the camera comes nearer.
    float unit = exp2(floor(log2(max(vWide, 0.01)) + 0.5));
    float u = vUv.x / unit;
    float v = abs(vUv.y);
    float soft = fwidth(vUv.y);
    float body = 1.0 - smoothstep(1.0 - soft * 1.5, 1.0, v);
    float rim = smoothstep(0.62 - soft, 0.62 + soft, v);
    if (p == ${PATTERN.dashed}) body *= band(fract(u / 7.0), 0.02, 0.62);
    else if (p == ${PATTERN.dotted}) { float d = length(vec2((fract(u / 2.4) - 0.5) * 4.8, vUv.y)); body = 1.0 - smoothstep(1.0 - soft * 1.5, 1.0, d); rim = smoothstep(0.62 - soft, 0.62 + soft, d); }
    else if (p == ${PATTERN.dashDot}) { float f = fract(u / 11.0); body *= max(band(f, 0.02, 0.6), band(f, 0.74, 0.86)); }
    else if (p == ${PATTERN.twoColour}) c = mix(c, vec3(0.9, 0.84, 0.68), step(0.5, fract(u / 8.0)));
    else if (p == ${PATTERN.ticks}) { body *= max(1.0 - smoothstep(0.34 - soft, 0.34 + soft, v), band(fract(u / 3.2), 0.02, 0.3)); rim = 0.0; }
    else if (p == ${PATTERN.double}) { body *= max(smoothstep(0.42 - soft, 0.42 + soft, v), 0.0); rim = 0.0; }
    else if (p == ${PATTERN.thin}) rim = 0.0;
    else if (p == ${PATTERN.thinDashed}) { body *= band(fract(u / 9.0), 0.02, 0.66); rim = 0.0; }
    // A dark edge, as in print: the line has to be read over wheat and over water.
    c = mix(c, vec3(0.012, 0.014, 0.016), rim * 0.82);
    a *= body;
  } else {
    float step_ = 7.0 * exp2(max(0.0, floor(log2(far / 420.0))));
    vec2 q = vAt.xz / step_;
    float on = 1.0;
    float d1 = fract((q.x + q.y) * 0.7071);
    float d2 = fract((q.x - q.y) * 0.7071);
    if (p == ${PATTERN.hatch}) on = 0.14 + 0.86 * band(d1, 0.28, 0.72);
    else if (p == ${PATTERN.crossHatch}) on = 0.16 + 0.84 * max(band(d1, 0.34, 0.66), band(d2, 0.34, 0.66));
    else if (p == ${PATTERN.crosses}) { vec2 f = abs(fract(q * 0.42) - 0.5); float x = abs(f.x - f.y); on = 0.12 + 0.88 * (1.0 - smoothstep(0.07, 0.07 + fwidth(x) + 0.01, x)) * step(max(f.x, f.y), 0.34); }
    else if (p == ${PATTERN.dots}) { float r = length(fract(q * 0.8) - 0.5); on = 0.16 + 0.84 * (1.0 - smoothstep(0.24, 0.24 + fwidth(r) + 0.01, r)); }
    else if (p == ${PATTERN.waves}) { float y = fract(q.y * 0.8 + sin(q.x * 2.2) * 0.13); on = 0.18 + 0.82 * band(y, 0.3, 0.66); }
    // Streets between blocks of houses.
    else if (p == ${PATTERN.blocks}) { vec2 k = vec2(q.x * 0.94 + q.y * 0.34, q.y * 0.94 - q.x * 0.34) * vec2(2.3, 3.1); k += sin(k.yx * vec2(0.7, 0.45)) * 0.35; vec2 b = abs(fract(k) - 0.5); vec2 w = fwidth(k); on = 1.0; c = mix(c, vec3(0.86, 0.66, 0.42), max(smoothstep(0.46 - w.x, 0.46 + w.x, b.x), smoothstep(0.46 - w.y, 0.46 + w.y, b.y)) * 0.42); }
    a *= on;
  }
  if (a < 0.004) discard;
  gl_FragColor = vec4(mix(c * 1.35, throughAir(c * 1.35, vAt), 0.45), a * uFaint);
}`;

/** The ghost of a building: paper with the sun on it. One that may not stand is ruled through in red. */
const GHOST_VERTEX = /* glsl */ `
varying vec3 vAt; varying vec3 vN;
void main() { vec4 w = modelMatrix * vec4(position, 1.0); vAt = w.xyz; vN = mat3(modelMatrix) * normal; gl_Position = projectionMatrix * viewMatrix * w; }`;
const GHOST_FRAGMENT = /* glsl */ `
${LIGHT_GLSL}
uniform float uSound; uniform float uFoot;
varying vec3 vAt; varying vec3 vN;
void main() {
  // Its paving is left out, so that the cells under it can be read.
  if (vAt.y < uFoot + 1.0) discard;
  vec3 n = normalize(vN);
  float sun = max(dot(n, uSun), 0.0);
  float far = length(vAt - uEye);
  vec3 paper = mix(vec3(0.62, 0.34, 0.27), vec3(0.8, 0.64, 0.4), uSound);
  vec3 c = paper * (0.3 + sun * 1.25 + n.y * 0.16);
  float unit = 5.0 * exp2(max(0.0, floor(log2(far / 420.0))));
  float f = fract((vAt.x + vAt.y * 1.3 + vAt.z) / unit * 0.7071);
  float w = fwidth(f) + 0.01;
  float line = smoothstep(0.3 - w, 0.3, f) * (1.0 - smoothstep(0.42, 0.42 + w, f));
  c = mix(mix(c, vec3(0.6, 0.015, 0.025), line), c, uSound);
  gl_FragColor = vec4(throughAir(c, vAt), mix(0.8, 0.86, uSound));
}`;

export const inkMaterial = (light: Light, pixel: IUniform<number>, faint: number, hidden: boolean): ShaderMaterial => new ShaderMaterial({
  name: 'print', vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms: { ...light.uniforms, uPixel: pixel, uFaint: { value: faint }, uHidden: { value: hidden ? 1 : 0 } },
  transparent: true, depthWrite: false, side: DoubleSide, depthFunc: hidden ? GreaterDepth : LessEqualDepth,
});

/** Metres of distance from which trains are strokes, and the length that stands for a whole train. */
const STROKES = 3600;
const LONG = 1e4;
const STROKE: Readonly<Record<'held' | 'loaded' | 'empty' | 'people', Look>> = {
  held: { colour: colour('#d0281e'), pattern: 'dashed', width: 8, least: 1 },
  loaded: { colour: colour('#c9701c'), pattern: 'twoColour', width: 8, least: 0 },
  empty: { colour: colour('#d9a441'), pattern: 'double', width: 8, least: 0 },
  people: { colour: colour('#2f78a0'), pattern: 'solid', width: 8, least: -2 },
};
/** Marks of trains at once, and points along each. */
const LIVES = 18;
const POINTS = 26;

export function sheet(data: Float32Array, index: Uint32Array | Uint16Array): BufferGeometry {
  const g = new BufferGeometry();
  const n = data.length / CORNER;
  const take = (from: number, size: number, map = (i: number): number => i): BufferAttribute => { const a = new Float32Array(n * size); for (let i = 0; i < n; i += 1) for (let k = 0; k < size; k += 1) a[i * size + k] = data[i * CORNER + from + map(k)] as number; return new BufferAttribute(a, size); };
  g.setAttribute('position', take(0, 3));
  g.setAttribute('aOut', take(3, 3));
  g.setAttribute('aAlong', take(6, 4));
  g.setAttribute('aLeast', take(10, 2));
  g.setIndex(new BufferAttribute(index, 1));
  return g;
}

export class Print {
  private readonly front: ShaderMaterial;
  private readonly behind: ShaderMaterial;
  private readonly paper: ShaderMaterial;
  private readonly sheets: Mesh<BufferGeometry, ShaderMaterial>[];
  /** The overlay, under the marks of what is selected and lit. */
  private readonly over: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly piles: Piles;
  private overlay = '';
  private asked: MapOverlay = 'none';
  private asOf = -1;
  private quiet = 0;
  private readonly run: Mesh<BufferGeometry, ShaderMaterial>;
  private readonly model: Mesh<BufferGeometry, ShaderMaterial>;
  private lives: Live[] = [];
  private readonly now: Live[] = [];
  private readonly kept = new Map<number, Live>();
  private is = '';
  private selection: unknown = null;
  private highlights: unknown = null;
  private mode: unknown = null;
  private alerts: unknown = null;
  private turn = -1;
  private readonly p: Flat = { x: 0, z: 0 };
  private readonly q: Flat = { x: 0, z: 0 };

  constructor(private readonly stage: Stage, private readonly network: Network) {
    this.front = inkMaterial(stage.light, stage.pixel, 1, false);
    this.behind = inkMaterial(stage.light, stage.pixel, 0.3, true);
    this.paper = new ShaderMaterial({ name: 'ghost', vertexShader: GHOST_VERTEX, fragmentShader: GHOST_FRAGMENT, uniforms: { ...stage.light.uniforms, uSound: { value: 1 }, uFoot: { value: 0 } }, transparent: true, depthWrite: true, side: FrontSide });
    this.sheets = [this.front, this.behind].map((m, i) => { const mesh = new Mesh(new BufferGeometry(), m); mesh.renderOrder = 22 + i; return mesh; });
    this.over = new Mesh(new BufferGeometry(), this.front);
    this.over.renderOrder = 19;
    // Over the wheat and under the roofs.
    this.over.position.y = 1.2;
    this.piles = new Piles(stage);
    this.run = new Mesh(this.room(), this.front);
    this.run.renderOrder = 24;
    // Something to make its shader with, before there is a ghost.
    const speck = new BufferGeometry();
    for (const k of ['position', 'normal']) speck.setAttribute(k, new BufferAttribute(new Float32Array(9), 3));
    this.model = new Mesh(speck, this.paper);
    this.model.renderOrder = 21;
    this.model.matrixAutoUpdate = false;
    for (const m of [...this.sheets, this.over, this.run, this.model]) { m.name = 'print'; m.layers.enable(1); m.frustumCulled = false; m.visible = false; stage.scene.add(m); }
  }
  /** Room for the marks of trains, filled anew in each frame. */
  private room(): BufferGeometry {
    const index = new Uint16Array(LIVES * (POINTS - 1) * 6);
    let n = 0;
    for (let l = 0; l < LIVES; l += 1) for (let i = 1; i < POINTS; i += 1) { const k = (l * POINTS + i) * 2; index.set([k - 2, k - 1, k, k - 1, k + 1, k], n); n += 6; }
    const g = sheet(new Float32Array(LIVES * POINTS * 2 * CORNER), index);
    for (const a of Object.values(g.attributes)) (a as BufferAttribute).setUsage(DynamicDrawUsage);
    return g;
  }

  /** On land with hills what is printed goes over them. */
  private drape(ink: Ink): Ink {
    const { heights } = this.stage;
    if (heights.any) drape(ink, (x, z) => heights.at(x, z), (x, z) => heights.over(x, z));
    return ink;
  }
  private lay(ink: Ink): void {
    this.drape(ink);
    const [a, b] = this.sheets as [Mesh<BufferGeometry, ShaderMaterial>, Mesh<BufferGeometry, ShaderMaterial>];
    a.geometry.dispose();
    const some = ink.index.length > 0;
    const g = some ? sheet(new Float32Array(ink.data), ink.corners > 65535 ? new Uint32Array(ink.index) : new Uint16Array(ink.index)) : new BufferGeometry();
    a.geometry = g;
    b.geometry = g;
    a.visible = some;
    b.visible = some;
  }
  private place(ghost: GhostModel | null, frame: Frame): void {
    const type = ghost && frame.scenario.map?.buildingTypes[ghost.type];
    const ground = ghost?.spot && frame.scenario.map?.grounds[ghost.spot.ground];
    this.model.visible = Boolean(type && ground);
    if (!ghost?.spot || !type || !ground) return;
    const at = footOf(ground, type, ghost.spot);
    const whole = modelOf(builtKey(type.key, 'whole')).lods[0];
    if (whole) this.model.geometry = whole.geometry;
    this.model.matrix.makeRotationY((-at.turn * Math.PI) / 180).setPosition(at.x, 0.5 + this.stage.heights.at(at.x, at.z), at.z);
    (this.paper.uniforms.uFoot as { value: number }).value = this.stage.heights.at(at.x, at.z);
    this.model.matrixWorld.copy(this.model.matrix);
    (this.paper.uniforms.uSound as { value: number }).value = ghost.sound ? 1 : 0;
  }

  /** Prints the overlay that is asked for, and looks at the state again once a second. */
  private lie(frame: Frame, kind: MapOverlay, dt: number, heading: number): void {
    const { turn } = frame.state.clock;
    if (kind !== this.asked || (kind !== 'none' && Math.floor(turn / 5) !== this.asOf)) {
      this.asked = kind;
      this.asOf = Math.floor(turn / 5);
      const { ink, piles } = overlayOf(kind, frame, this.network.lines);
      const is = kind === 'none' ? '' : `${kind}${JSON.stringify([ink.data, piles])}`;
      if (is !== this.overlay) {
        this.overlay = is;
        this.over.geometry.dispose();
        this.drape(ink);
        this.over.visible = ink.index.length > 0;
        this.over.geometry = this.over.visible ? sheet(new Float32Array(ink.data), ink.corners > 65535 ? new Uint32Array(ink.index) : new Uint16Array(ink.index)) : new BufferGeometry();
        this.piles.lay(piles);
      }
    }
    // The land steps back and comes forward again in a moment, not at once.
    this.quiet = ease(this.quiet, kind === 'none' ? 0 : 0.8, dt, 9);
    (this.stage.light.uniforms.uQuiet as { value: number }).value = this.quiet < 0.004 ? 0 : this.quiet;
    this.piles.see(heading);
  }
  /** Call for each frame, once the trains have been moved. */
  see(frame: Frame | null, view: ViewState, dt: number, heading: number, rails: Rails & { into(service: number, behind: number, out: Flat): boolean; long(service: number): number }): void {
    if (frame) {
      this.lie(frame, view.overlay, dt, heading);
      const { turn } = frame.state.clock;
      // The ui makes its lists anew when it likes; only what is in them counts.
      if (view.selection !== this.selection || view.highlights !== this.highlights || view.mode !== this.mode || view.alerts !== this.alerts || turn !== this.turn) {
        this.selection = view.selection; this.highlights = view.highlights; this.mode = view.mode; this.alerts = view.alerts; this.turn = turn;
        const works = frame.state.works;
        const bare = view.selection === null && view.highlights.length === 0 && (view.mode === undefined || view.mode.kind === 'inspect') && (view.alerts?.length ?? 0) === 0;
        const is = bare ? '' : JSON.stringify([view.selection, view.highlights, view.mode, view.alerts?.map((a) => [a.at, a.urgency]), works?.projects.map((p) => p.id), works?.buildings.length, works?.tracks.length, works?.trains.map((t) => [t.service, t.stretch])]);
        if (is !== this.is) {
          this.is = is;
          const marks = marksOf(frame, view, this.network, rails);
          this.lay(marks.ink);
          this.lives = marks.live.slice(0, LIVES);
          this.place(marks.ghost, frame);
        }
      }
    }
    this.follow(rails, frame);
  }
  /** From high up a train is a stroke: banded when it is loaded, hollow when it runs empty, red and broken while it is held. */
  private strokes(frame: Frame | null): readonly Live[] {
    const trains = frame?.state.works?.trains;
    if (!trains || this.stage.distance < STROKES) return this.lives;
    const { now } = this;
    now.length = 0;
    for (const l of this.lives) now.push(l);
    for (const t of trains) {
      if (this.lives.some((l) => l.service === t.service)) continue;
      const look = t.status === 'held' ? STROKE.held : t.loads.some((l) => l.amount > 0) ? STROKE.loaded : (frame.scenario.services[t.service]?.freightSlots ?? 0) > 0 ? STROKE.empty : STROKE.people;
      let own = this.kept.get(t.service);
      if (!own) { own = { service: t.service, from: 0, to: LONG, look }; this.kept.set(t.service, own); }
      own.look = look;
      now.push(own);
    }
    return now;
  }
  private follow(rails: { into(service: number, behind: number, out: Flat): boolean; long(service: number): number }, frame: Frame | null): void {
    const lives = this.strokes(frame);
    const { heights } = this.stage;
    const hilly = heights.any;
    // Never shorter than so many pixels.
    const high = Math.min(1, Math.max(0, (this.stage.distance - 60000) / 150000));
    const shortest = this.stage.distance * this.stage.pixel.value * (22 - 14 * high);
    const wide = 10 - 6 * high;
    const g = this.run.geometry;
    const [at, out, along, least] = ['position', 'aOut', 'aAlong', 'aLeast'].map((k) => (g.attributes[k] as BufferAttribute).array as Float32Array) as [Float32Array, Float32Array, Float32Array, Float32Array];
    let n = 0;
    for (const l of lives) {
      if (n >= LIVES) break;
      const to = l.to < LONG ? Math.min(l.to, rails.long(l.service) + 6) : Math.max(rails.long(l.service) + 6, shortest);
      const c = l.look.colour;
      const packed = Math.round(Math.sqrt(c[0]) * 255) * 65536 + Math.round(Math.sqrt(c[1]) * 255) * 256 + Math.round(Math.sqrt(c[2]) * 255);
      if (to <= l.from || !rails.into(l.service, l.from, this.p)) continue;
      for (let i = 0; i < POINTS; i += 1) {
        const s = l.from + ((to - l.from) * i) / (POINTS - 1);
        rails.into(l.service, s, this.p);
        rails.into(l.service, s + 4, this.q);
        const up = hilly ? heights.rail(this.p.x, this.p.z) : 0;
        const long = Math.hypot(this.q.x - this.p.x, this.q.z - this.p.z) || 1;
        const [ox, oz] = [-(this.q.z - this.p.z) / long, (this.q.x - this.p.x) / long];
        for (const e of [0, 1]) {
          const k = (n * POINTS + i) * 2 + e;
          const side = e === 0 ? 1 : -1;
          at[k * 3] = this.p.x; at[k * 3 + 1] = 0.9 + up; at[k * 3 + 2] = this.p.z;
          out[k * 3] = ox * side; out[k * 3 + 1] = oz * side; out[k * 3 + 2] = 6.5;
          along[k * 4] = s; along[k * 4 + 1] = -side; along[k * 4 + 2] = packed; along[k * 4 + 3] = 1;
          least[k * 2] = PATTERN[l.look.pattern]; least[k * 2 + 1] = l.look.least * (1 - 0.5 * high) + wide;
        }
      }
      n += 1;
    }
    this.run.visible = n > 0;
    if (n === 0) return;
    g.setDrawRange(0, n * (POINTS - 1) * 6);
    for (const k in g.attributes) (g.attributes[k] as BufferAttribute).needsUpdate = true;
  }
  dispose(): void {
    for (const m of [...this.sheets, this.over, this.run, this.model]) m.removeFromParent();
    this.piles.dispose();
    this.over.geometry.dispose();
    this.sheets[0]?.geometry.dispose();
    this.run.geometry.dispose();
    this.front.dispose(); this.behind.dispose(); this.paper.dispose();
  }
}
