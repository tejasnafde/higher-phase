// Roads, bus lines and rails as ribbons on the land, and what runs on them. A ribbon is never thinner than a few points of
// the picture, so that the ways of a place can be read from far off, and near by it has its true width and its sleepers.
import { BufferAttribute, BufferGeometry, InstancedBufferAttribute, InstancedBufferGeometry, Mesh, ShaderMaterial, type IUniform, type Scene } from 'three';
import { Solid } from '../solid';
import type { Flat } from './frame';
import { COMMON, PLACE, vec } from './glsl';
import { Track } from './route';
import { RIVER } from './rivers';
import { joined } from './stock';
import { STREETS } from './streets';
import { Matrix4 } from 'three';

export const ROAD = 41, BUS = 42, RAIL = 43;
/** Where a line runs. On pillars it stands over the town, in a tunnel it is broken and shines through, on water it is a track of dashes. */
export type Level = 'surface' | 'raised' | 'tunnel' | 'water';
export type Paint = 'rail' | 'dots' | 'road' | 'street' | 'river' | 'band';
/** How one kind of line looks. */
export interface LineLook { /** Its true width, and the points of the picture it never goes under. */ metres: number; points: number; level: Level; paint: Paint; /** The colour of a band. */ ink?: string; /** What runs on it, if anything does. */ runs?: 'train' | 'bus' }
/** Every kind of line by its number. A new one (a metro, a tram, a ferry) is a row here, and in LINE_KINDS of placing.ts. */
export const LINE_LOOKS: Readonly<Record<number, LineLook>> = {
  [RIVER]: { metres: 210, points: 1.7, level: 'surface', paint: 'river' },
  [STREETS]: { metres: 30, points: 1.7, level: 'surface', paint: 'street' },
  [ROAD]: { metres: 13, points: 4.4, level: 'surface', paint: 'road' },
  [BUS]: { metres: 9, points: 3.4, level: 'surface', paint: 'dots', runs: 'bus' },
  [RAIL]: { metres: 11, points: 5.4, level: 'surface', paint: 'rail', runs: 'train' },
};
const LEVELS: readonly Level[] = ['surface', 'raised', 'tunnel', 'water'], PAINTS: readonly Paint[] = ['rail', 'dots', 'road', 'street', 'river', 'band'];
/** Metres over the land of a line on pillars. */
const RAISED = 14;
/** A line as the map draws it, through as many stops as it has. `stage` under one is a line that is being laid; `free` one that is only thought of. */
export interface Way { key: string; kind: number; line: readonly Flat[]; /** Where it stops between its ends and at them; marked when there are more than two. */ stops?: readonly Flat[]; stage: number; /** Share of its room that is taken. */ full: number; free?: boolean; bad?: boolean; /** How long they travel who use it, by travel.ts: its colour and the pattern of its line. */ reach?: number }

const HEIGHT = /* glsl */ `
#ifndef PLACED
float highAt(vec2 p) { return 0.0; }
#endif`;
const VERTEX = /* glsl */ `
${COMMON}
#ifdef PLACED
${PLACE}
#endif
${HEIGHT}
uniform vec3 uShift;
uniform float uPoint;      // metres under one point of the picture, for a metre of distance
attribute vec4 aSide;      // the way out to the side, metres along, and which side
attribute vec4 aSort;      // its paint, how far laid, how full, and whether it is only a thought
attribute vec3 aLook;      // metres wide, points wide, level
attribute vec3 aInk;
varying vec2 vOn; varying vec4 vSort; varying vec3 vInk; varying float vLevel; varying float vAway; varying float vWide;
void main() {
  vec2 p = position.xz;
  float y = highAt(p), away = length(vec3(p.x, y, p.y) - uEye);
  float metres = aLook.x, points = aLook.y;
  if (aSort.w > 0.5) points = aSort.w > 5.5 ? 6.0 : aSort.w > 2.5 ? 9.0 : 7.0;
  if (aSort.w > 2.5) metres = min(metres, 9.0);
#ifndef PLACED
  if (aSort.x < 0.5) points = mix(5.5, 3.6, smoothstep(400000.0, 2500000.0, uFar));
#endif
  float wide = max(metres, away * uPoint * points);
  p += aSide.xy * wide * 0.5 * aSide.w;
  // A bus line runs beside the rail or on the road, not under it.
  p += aSide.xy * (aSort.x > 0.5 && aSort.x < 1.5 ? wide * 0.95 : 0.0);
  vOn = vec2(aSide.z, aSide.w); vSort = aSort; vAway = away; vWide = wide; vInk = aInk * aInk; vLevel = aLook.z;
  gl_Position = projectionMatrix * viewMatrix * vec4(vec3(p.x, highAt(p) + 1.2 + (aLook.z > 0.5 && aLook.z < 1.5 ? ${RAISED.toFixed(1)} : 0.0) + away * 0.0012, p.y) + uShift, 1.0);
}`;
const FRAGMENT = /* glsl */ `
${COMMON}
varying vec2 vOn; varying vec4 vSort; varying vec3 vInk; varying float vLevel; varying float vAway; varying float vWide;
void main() {
  float v = abs(vOn.y), s = fwidth(vOn.y), k = vSort.x, along = vOn.x / exp2(floor(log2(vWide) + 0.5)), a = 1.0 - smoothstep(1.0 - s, 1.0, v);
  vec3 c;
  if (k > 5.5) {
    // A stop: a white round with a dark rim.
    float r = length(vOn), w = fwidth(r);
    a = 1.0 - smoothstep(1.0 - w, 1.0, r);
    c = mix(${vec('#f6eed9')}, ${vec('#1b1c1e')}, smoothstep(0.62 - w, 0.62 + w, r));
  } else if (k > 4.5) {
    c = mix(vInk, ${vec('#f6eed9')}, smoothstep(0.64 - s, 0.64 + s, v));
  } else if (k > 3.5) {
    c = mix(${vec('#4d8084')}, ${vec('#1d3a40')}, smoothstep(1.0 - s * 1.7, 1.0 - s * 0.9, v) * 0.6);
  } else if (k > 2.5) {
    // A main street, and from high up a pale line that holds the town together.
    c = mix(${vec('#d9ccb0')}, ${vec('#7a6c60')}, smoothstep(0.70 - s, 0.70 + s, v) * 0.7);
    a *= 1.0 - smoothstep(60000.0, 110000.0, vAway);
    c = mix(${vec('#8d8276')}, c, smoothstep(32.0, 50.0, vWide));
  } else if (k < 0.5) {
    // Rail: a black line with white in it, as on every map; near by its two rails on their sleepers.
    float w = fwidth(along), dash = smoothstep(0.5 - w, 0.5 + w, abs(fract(along / 5.0) * 2.0 - 1.0));
    vec3 far_ = mix(${vec('#1b1c1e')}, ${vec('#efe6d0')}, dash * (1.0 - smoothstep(0.58 - s, 0.58 + s, v)) * (1.0 - smoothstep(0.35, 0.9, w)));
    float sleeper = step(0.45, fract(vOn.x / 1.6)) * step(v, 0.62), rail = 1.0 - smoothstep(0.03, 0.03 + s, abs(v - 0.3));
    vec3 near_ = mix(mix(${vec('#8d8172')}, ${vec('#5b4636')}, sleeper * 0.8), ${vec('#c9cbc8')}, rail);
    c = mix(near_, far_, smoothstep(13.0, 19.0, vWide));
    c = mix(c, ${vec('#a3121a')}, smoothstep(0.9, 1.0, vSort.z) * step(0.74, v));
  } else if (k < 1.5) {
    // Buses: a row of ochre dots, red where there is no room left in them.
    float u = fract(along / 2.6) - 0.5; vec2 d = vec2(u * 2.6, vOn.y); float r = length(d), w = fwidth(r);
    a = 1.0 - smoothstep(0.92 - w, 0.92, r);
    c = mix(mix(${vec('#d99a2b')}, ${vec('#a3121a')}, smoothstep(0.9, 1.0, vSort.z)), ${vec('#2a2018')}, smoothstep(0.6 - w, 0.6, r));
  } else c = mix(${vec('#eadfc4')}, ${vec('#5d5046')}, smoothstep(0.66 - s, 0.66 + s, v));
  if (vLevel > 1.5 && k < 5.5) { float w = fwidth(along); a *= 0.2 + 0.8 * smoothstep(0.4 - w, 0.4 + w, abs(fract(along / (vLevel > 2.5 ? 3.0 : 2.2)) - 0.5) * 2.0); }
  if (vSort.y < 1.0) { float w = fwidth(along); a *= 0.25 + 0.75 * smoothstep(0.36 - w, 0.36 + w, abs(fract(along / 4.0) - 0.5) * 2.0); c = mix(c, ${vec('#b0461f')}, 0.6); }
  if (vSort.w > 2.5) {
    // A way to work. Near is a whole line, farther is broken into long strokes, far into short ones, and arrows run along it to the spot.
    float of = vSort.w - 2.0, w = fwidth(along), on = of < 1.5 ? 1.0 : of < 2.5 ? 1.0 - smoothstep(0.40 - w * 0.2, 0.40 + w * 0.2, abs(fract(along / 6.0) - 0.5)) : 1.0 - smoothstep(0.28 - w * 0.4, 0.28 + w * 0.4, abs(fract(along / 2.6) - 0.5));
    c = of < 1.5 ? ${vec('#2f6b3a')} : of < 2.5 ? ${vec('#e0a02c')} : of < 3.5 ? ${vec('#a3121a')} : ${vec('#4a4640')};
    float u = fract((along + v * 0.55) / 3.0 - uTime * 0.55), uw = fwidth((along + v * 0.55) / 3.0), arrow = smoothstep(0.36 - uw, 0.36, u) * (1.0 - smoothstep(0.56, 0.56 + uw, u)) * step(of, 3.5) * (1.0 - smoothstep(0.3, 0.6, uw));
    c = mix(c, ${vec('#f6eed9')}, arrow * (1.0 - smoothstep(0.6 - s, 0.6, v)) * 0.85);
    c = mix(c, of < 3.5 ? ${vec('#1b1a1c')} : ${vec('#efe6d0')}, smoothstep(0.66 - s, 0.66 + s, v));
    a = (1.0 - smoothstep(1.0 - s, 1.0, v)) * on;
  } else if (vSort.w > 0.5) { c = vSort.w > 1.5 ? ${vec('#a3121a')} : ${vec('#f4ecd8')}; c = mix(c, ${vec('#1b1c1e')}, smoothstep(0.62 - s, 0.62 + s, v)); }
  if (a < 0.01) discard;
  gl_FragColor = vec4(inked(throughAir(c, vAway)).rgb, a);
}`;

/** Ribbons of a place, or of the country between the places when `placed` is false. */
export class Ways {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  constructor(scene: Scene, uniforms: Record<string, IUniform>, placed: boolean, order = 6) {
    this.mesh = new Mesh(new BufferGeometry(), new ShaderMaterial({ name: placed ? 'ways' : 'railway', vertexShader: VERTEX, fragmentShader: FRAGMENT, uniforms, transparent: true, depthWrite: false, side: 2, defines: placed ? { PLACED: '' } : {} }));
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false; this.mesh.renderOrder = order; this.mesh.visible = false;
    scene.add(this.mesh);
  }
  show(ways: readonly Way[]): void {
    const at: number[] = [], side: number[] = [], sort: number[] = [], look: number[] = [], ink: number[] = [], index: number[] = [];
    for (const w of [...ways].sort((a, b) => a.kind - b.kind)) {
      const own = LINE_LOOKS[w.kind]!, paint = PAINTS.indexOf(own.paint), level = LEVELS.indexOf(own.level), colour = [1, 3, 5].map((i) => parseInt((own.ink ?? '#a3121a').slice(i, i + 2), 16) / 255), say = (p: number, wide: number): void => { sort.push(p, w.stage, w.full, w.reach ? 2 + w.reach : w.bad ? 2 : w.free ? 1 : 0); look.push(own.metres * wide, own.points * wide, level); ink.push(...colour); };
      let along = 0;
      w.line.forEach((p, i) => {
        const a = w.line[Math.max(0, i - 1)]!, b = w.line[Math.min(w.line.length - 1, i + 1)]!, l = Math.hypot(b.x - a.x, b.z - a.z) || 1, n = at.length / 3;
        if (i > 0) along += Math.hypot(p.x - w.line[i - 1]!.x, p.z - w.line[i - 1]!.z);
        for (const s of [-1, 1]) { at.push(p.x, 0, p.z); side.push(-(b.z - a.z) / l, (b.x - a.x) / l, along, s); say(paint, 1); }
        if (i > 0) index.push(n - 2, n - 1, n, n, n - 1, n + 1);
      });
      // Its stops lie on it.
      if ((w.stops?.length ?? 0) > 2) for (const p of w.stops!) { const n = at.length / 3; for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const) { at.push(p.x, 0, p.z); side.push(x * z, 1, x, z); say(6, 1.9); } index.push(n, n + 2, n + 1, n + 1, n + 2, n + 3); }
    }
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(new Float32Array(at), 3));
    g.setAttribute('aSide', new BufferAttribute(new Float32Array(side), 4));
    g.setAttribute('aSort', new BufferAttribute(new Float32Array(sort), 4));
    g.setAttribute('aLook', new BufferAttribute(new Float32Array(look), 3));
    g.setAttribute('aInk', new BufferAttribute(new Float32Array(ink), 3));
    g.setIndex(index);
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
    this.mesh.visible = index.length > 0;
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}

/** The longest row of cars and buses that is drawn at once. */
const CARS = 900;
const CAR_VERTEX = /* glsl */ `
${COMMON}
#ifdef PLACED
${PLACE}
#endif
${HEIGHT}
uniform vec3 uShift;
attribute vec4 tone;
attribute vec4 iCar;     // where it is, and the way ahead
attribute vec2 iSort;    // how many times its size, and bus or train
varying vec3 vPaint; varying vec3 vNormal; varying float vAway;
void main() {
  float bus = iSort.y; vec3 at = position;
  // A bus is the same box, shorter and yellow.
  at.z *= mix(1.0, 0.5, bus); at *= iSort.x;
  vec2 r = iCar.zw, xz = vec2(-at.x * r.y + at.z * r.x, at.x * r.x + at.z * r.y), p = iCar.xy + xz;
  vec3 w = vec3(p.x, highAt(iCar.xy) + 1.6 + at.y, p.y);
  vAway = length(w - uEye);
  w.y += vAway * 0.0016;
  vPaint = tone.rgb * tone.rgb;
  if (bus > 0.5) vPaint = mix(vPaint, ${vec('#d99a2b')}, step(vPaint.g, vPaint.r * 0.5));
  vNormal = vec3(-normal.x * r.y + normal.z * r.x, normal.y, normal.x * r.x + normal.z * r.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(w + uShift, 1.0);
}`;
const CAR_FRAGMENT = /* glsl */ `
${COMMON}
varying vec3 vPaint; varying vec3 vNormal; varying float vAway;
void main() { gl_FragColor = inked(throughAir(vPaint * mix(SHADE, vec3(1.14, 1.08, 1.0), smoothstep(0.0, 0.6, dot(normalize(vNormal), SUN))), vAway)); }`;

/** A carriage of the suburban railway: cream over red, a dark row of windows, twenty metres long, its length along z. */
function carriage(): BufferGeometry {
  const g = new Solid();
  g.paint('#a3121a', 'enamel').box(-1.7, 0.5, -10, 1.7, 1.9, 10, 'ud').paint('#2b3438', 'enamel').box(-1.68, 1.9, -9.9, 1.68, 3, 9.9, 'ud').paint('#e6dcc2', 'enamel').box(-1.7, 3, -10, 1.7, 3.7, 10, 'd').paint('#8f8c84', 'enamel').box(-1, 3.7, -7, 1, 4.1, 7, 'd');
  return joined([{ g: g.build(), m: new Matrix4() }]);
}

/** What runs on the ways of a place. It moves by the clock of the picture and says nothing about the plan. */
export class Traffic {
  readonly mesh: Mesh<InstancedBufferGeometry, ShaderMaterial>;
  private readonly cars = new InstancedBufferAttribute(new Float32Array(CARS * 4), 4).setUsage(35048);
  private readonly sorts = new InstancedBufferAttribute(new Float32Array(CARS * 2), 2).setUsage(35048);
  private tracks: { track: Track; rail: boolean; runs: number; cars: number; speed: number }[] = [];
  constructor(scene: Scene, uniforms: Record<string, IUniform>, placed: boolean) {
    const g = new InstancedBufferGeometry(), from = carriage();
    for (const n of ['position', 'normal', 'tone']) g.setAttribute(n, from.getAttribute(n));
    g.setIndex(from.index); g.setAttribute('iCar', this.cars); g.setAttribute('iSort', this.sorts); g.instanceCount = 0;
    this.mesh = new Mesh(g, new ShaderMaterial({ name: 'traffic', vertexShader: CAR_VERTEX, fragmentShader: CAR_FRAGMENT, uniforms, defines: placed ? { PLACED: '' } : {}, side: 2 }));
    this.mesh.frustumCulled = false; this.mesh.matrixAutoUpdate = false;
    scene.add(this.mesh);
  }
  /** Lines that stand and are ridden. More riders, more trains. */
  run(ways: readonly Way[], cars = 9, speed = 24): void {
    this.tracks = ways.filter((w) => w.stage >= 1 && LINE_LOOKS[w.kind]?.runs && !w.free).map((w) => { const track = new Track(w.line), rail = LINE_LOOKS[w.kind]!.runs === 'train'; return { track, rail, runs: Math.max(2, Math.min(rail ? 7 : 9, Math.round((track.length / (rail ? 4200 : 2600)) * (0.5 + w.full)))), cars: rail ? cars : 1, speed: rail ? speed : 11 }; });
  }
  /** Sets every car where the clock has it. `grow` is how many times its true size it is drawn. */
  step(time: number, grow: number): void {
    const out: [number, number, number, number] = [0, 0, 0, 0], a = this.cars.array as Float32Array, b = this.sorts.array as Float32Array;
    let n = 0;
    for (const t of this.tracks) for (let r = 0; r < t.runs * 2; r += 1) {
      const long = t.track.length, back = r % 2 === 1, head = (time * t.speed * Math.min(grow, 3) + ((r >> 1) / t.runs) * long * 1.0 + (back ? long * 0.37 : 0)) % long, gap = 21.5 * grow;
      for (let c = 0; c < t.cars && n < CARS; c += 1) {
        const m = head - c * gap;
        if (m < 0) break;
        t.track.at(back ? long - m : m, out);
        const off = (t.rail ? 3.1 : 2.6) * grow * (back ? -1 : 1);
        // Up trains keep to one side and down trains to the other.
        a[n * 4] = out[0] - out[3] * off; a[n * 4 + 1] = out[1] + out[2] * off; a[n * 4 + 2] = out[2]; a[n * 4 + 3] = out[3];
        b[n * 2] = grow; b[n * 2 + 1] = t.rail ? 0 : 1;
        n += 1;
      }
    }
    this.mesh.geometry.instanceCount = n;
    this.mesh.visible = n > 0;
    for (const x of [this.cars, this.sorts]) { x.clearUpdateRanges(); x.addUpdateRange(0, n * x.itemSize); x.needsUpdate = true; }
  }
  dispose(): void { this.mesh.removeFromParent(); this.mesh.geometry.dispose(); this.mesh.material.dispose(); }
}
