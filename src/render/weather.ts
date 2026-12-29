// The weather as the round has it: rain at the harvest, the monsoon, water on
// the single line and winter fog. Only what has come is drawn; a forecast is
// nobody's knowledge yet, and the map keeps quiet about it. The sky and the
// light are set once a frame, so that most of it costs the GPU nothing.
import { BufferAttribute, BufferGeometry, type Color, LineSegments, Mesh, ShaderMaterial, Vector3, type Vector4 } from 'three';
import { TURNS_PER_ROUND } from '../shared/constants';
import { toNumber } from '../shared/fixed';
import type { Frame } from '../shared/net';
import type { Scenario } from '../shared/scenario';
import type { WorldState } from '../shared/state';
import type { StretchState } from '../shared/works';
import { lowPlace, washMaterial, washSheet } from './breach';
import { ease } from './camera';
import { LIGHT_GLSL } from './light';
import type { Network } from './network';
import type { Palette } from './palette';
import type { Look } from './grounds/made/looks';
import { lushAt, meanOf, rainsNow, yearOfFields, type Year } from './season';
import { TRACK_Y } from './lay';
import { Way } from './network';
import type { Flat } from './place';
import type { Stage } from './stage';

export interface Weather {
  /** How hard it rains now, how wet the ground is, and how grey the sky, 0 to 1. */
  rain: number;
  wet: number;
  grey: number;
  /** How broken the cloud is that goes over, as it is between the spells of the rains. */
  broken: number;
  /** Fog: how thick, 0 to 1, and the stretch it lies on. */
  fog: number;
  fogOn: number;
  /** Water over the rails: how high, 0 to 1, and the stretch. */
  flood: number;
  floodOn: number;
}
export const FAIR: Readonly<Weather> = { rain: 0, wet: 0, grey: 0, broken: 0, fog: 0, fogOn: -1, flood: 0, floodOn: -1 };

const smooth = (a: number, b: number, v: number): number => { const t = Math.min(1, Math.max(0, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
/** How hard it rains in a wet round, and which part of the round it rains for. */
const RAINS: Readonly<Record<string, readonly [hard: number, share: number]>> = {
  'harvestRain.showers': [0.55, 0.35], 'harvestRain.heavy': [1, 0.72], 'monsoon.good': [1, 0.62], 'monsoon.ordinary': [0.8, 0.45], 'monsoon.weak': [0.4, 0.16],
};
/**
 * The rains as they are every year, for as long as nobody knows how strong they are this time. This hangs on the round
 * alone: a map that drew what the likelihoods say would tell a player what the council has not been told.
 */
const EVERY_YEAR = [0.75, 0.34] as const;
/** The step of a condition that has come in the round the clock shows, or null: also for a forecast. */
function cameIn(scenario: Scenario, state: WorldState, key: string): string | null {
  const at = scenario.conditions?.findIndex((c) => c.key === key) ?? -1;
  if (at < 0) return null;
  const now = state.conditions?.find((c) => c.condition === at && c.round === state.clock.round);
  return now && now.step !== null ? (scenario.conditions?.[at]?.steps[now.step]?.key ?? null) : null;
}
/** Whether the stacks are under their covers: in a harvest with rain, and through the monsoon. */
export function tarpsOut(scenario: Scenario, state: WorldState): boolean {
  const harvest = cameIn(scenario, state, 'harvestRain');
  return (harvest !== null && harvest !== 'dry') || rainsNow(scenario, state.clock.round);
}
/** The weather at the moment the clock shows. Pure. */
export function weatherOf(scenario: Scenario, state: WorldState, out: Weather = { ...FAIR }): Weather {
  Object.assign(out, FAIR);
  const { round, progress } = state.clock;
  const falling = (hard: number, share: number): void => {
    // Three spells in a round, each beginning somewhat early or late.
    const t = progress / 200 + 0.17 * Math.sin(round * 5.1);
    const spell = t - Math.floor(t);
    const falls = smooth(0, 0.07, spell) * (1 - smooth(share, share + 0.1, spell));
    out.rain = Math.max(out.rain, hard * falls);
    out.wet = Math.max(out.wet, Math.min(1, 0.35 + hard * 0.4 + falls * 0.25));
    out.grey = Math.max(out.grey, hard * (0.38 + 0.62 * falls));
  };
  if (rainsNow(scenario, round)) {
    if (cameIn(scenario, state, 'monsoon') === null) falling(...EVERY_YEAR);
    out.broken = 1;
  }
  for (const now of state.conditions ?? []) {
    if (now.round !== round || now.step === null) continue;
    const def = scenario.conditions?.[now.condition];
    const step = def?.steps[now.step];
    if (!def || !step) continue;
    const falls = RAINS[`${def.key}.${step.key}`];
    if (falls) falling(falls[0], falls[1]);
    for (const e of step.effects) {
      if (e.kind !== 'closes') continue;
      const there = 1 - smooth(e.until - 50, e.until + 10, progress);
      if (def.key === 'winterFog') { out.fog = there * (progress >= e.from ? 1 : 0); out.fogOn = e.stretch; } else { out.flood = there * (progress >= e.from ? 1 : 0); out.floodOn = e.stretch; }
    }
  }
  return out;
}

/** A sheet of water with an uneven edge, longer along x than along z. */
function pool(long: number, wide: number): BufferGeometry {
  const pos = [0, 0, 0];
  const uv = [0, 0];
  const index: number[] = [];
  const n = 144;
  for (let i = 0; i < n; i += 1) {
    const a = (i / n) * Math.PI * 2;
    const r = 1 + 0.13 * Math.sin(a * 3 + 1) + 0.09 * Math.sin(a * 5 + 2) + 0.05 * Math.sin(a * 11) + 0.03 * Math.sin(a * 23) + 0.02 * Math.sin(a * 41 + 1);
    pos.push(Math.cos(a) * long * r, 0, -Math.sin(a) * wide * r);
    uv.push(0, 1);
    index.push(0, i + 1, ((i + 1) % n) + 1);
  }
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3));
  g.setAttribute('uv', new BufferAttribute(new Float32Array(uv), 2));
  g.setIndex(index);
  return g;
}

/** Streaks of rain round the eye: each has a place in a box that goes with the camera, and falls through it. */
const DROPS = 16000;
function rainMesh(stage: Stage): LineSegments<BufferGeometry, ShaderMaterial> {
  const pos = new Float32Array(DROPS * 6);
  for (let i = 0; i < DROPS; i += 1) {
    const at = [0.7548777, 0.5698403, 0.3819661].map((k) => (i * k) % 1);
    pos.set([at[0] as number, at[1] as number, 0, at[0] as number, at[1] as number, 1], i * 6);
  }
  const more = new Float32Array(DROPS * 2).map((_, i) => ((i >> 1) * 0.3819661) % 1);
  const g = new BufferGeometry();
  g.setAttribute('position', new BufferAttribute(pos, 3));
  g.setAttribute('deep', new BufferAttribute(more, 1));
  const material = new ShaderMaterial({
    name: 'rain', transparent: true, depthWrite: false,
    uniforms: { ...stage.light.uniforms, uBox: { value: new Vector3() }, uFalls: { value: 0 }, uStreak: { value: 1 } },
    vertexShader: /* glsl */ `
      ${LIGHT_GLSL}
      uniform vec3 uBox; uniform float uStreak; attribute float deep; varying float vThin;
      void main() {
        // Fixed to the land and not to the camera: the box only says which of them are seen.
        float size = uBox.x;
        vec3 p = vec3(position.x, position.y - uTime * 14.0 / size * (0.85 + 0.3 * deep), deep) * size;
        p = mod(p - uEye, size) - size * 0.5;
        p += position.z * vec3(0.16, 1.0, 0.07) * uStreak;
        vThin = smoothstep(size * 0.5, size * 0.22, length(p.xz)) * (1.0 - position.z * 0.75);
        gl_Position = projectionMatrix * viewMatrix * vec4(uEye + p, 1.0);
      }`,
    fragmentShader: 'uniform float uFalls; varying float vThin; void main() { gl_FragColor = vec4(0.62, 0.66, 0.68, vThin * uFalls * 0.34); }',
  });
  const m = new LineSegments(g, material);
  m.name = 'rain';
  m.renderOrder = 15;
  m.frustumCulled = false;
  m.visible = false;
  stage.scene.add(m);
  return m;
}

const GREY = { sun: [0.95, 0.9, 0.82], top: [0.36, 0.385, 0.4], edge: [0.6, 0.6, 0.58], far: [0.5, 0.52, 0.525], glow: [0.1, 0.1, 0.1], bounce: [0.22, 0.2, 0.16] } as const;
type Tone = keyof typeof GREY;
const NAMES: readonly (readonly [Tone, string])[] = [['sun', 'uSunColour'], ['top', 'uSkyTop'], ['edge', 'uSkyEdge'], ['far', 'uFarOff'], ['glow', 'uGlow'], ['bounce', 'uBounce']];

export class Skies {
  private readonly to: Weather = { ...FAIR };
  private readonly now: Weather = { ...FAIR };
  private readonly fair: { is: Color; was: Color; tone: Tone }[];
  private readonly rain: LineSegments<BufferGeometry, ShaderMaterial>;
  private readonly flood: Mesh;
  private readonly breaches: Mesh[] = [];
  private readonly channel = washSheet();
  /** How far the gangs have closed the gap, 0 to 1. */
  private readonly mended = { value: 0 };
  private closing = 0;
  private readonly wash: ShaderMaterial;
  private readonly speck: Mesh;
  private readonly spot: Flat & { turn: number } = { x: 0, z: 0, turn: 0 };
  /** The year of the fields: where it is by the state, and as it is drawn, which goes there without a jump. */
  private fields: Year | null = null;
  /** Where all the land is made and none of it the Plain's, it keeps the time of year its climate is shown in. */
  own: Pick<Look, 'year' | 'far' | 'lush'> | null = null;
  readonly year: Year = { rounds: 0, at: 0, paddy: 1, rows: 0, wheat: 1 };
  private told = Number.NaN;
  private shaded = Number.NaN;
  private state: WorldState | null = null;
  private turn = -1;
  private round = -1;
  private stretches: readonly StretchState[] | null = null;
  constructor(private readonly stage: Stage, palette: Palette, private readonly network: Network) {
    const u = stage.light.uniforms as unknown as Record<string, { value: Color }>;
    this.fair = NAMES.map(([tone, name]) => { const is = (u[name] as { value: Color }).value; return { is, was: is.clone(), tone }; });
    this.rain = rainMesh(stage);
    this.wash = washMaterial(stage.light, this.mended);
    this.flood = new Mesh(pool(330, 120), palette.mud);
    this.flood.renderOrder = 7;
    this.flood.visible = false;
    stage.scene.add(this.flood);
    // Never seen: it is there so that the shader is made with the others, long before a bank is washed out.
    this.speck = new Mesh(this.channel, this.wash);
    this.speck.visible = false;
    stage.scene.add(this.speck);
  }
  /** The low place of a stretch and the way the line runs there. */
  private low(stretch: number, loops: number): Flat & { turn: number } {
    const line = this.network.lines[stretch] as Flat[];
    const way = new Way(line);
    const s = way.length * lowPlace(loops);
    const [a, b] = [way.at(s - 5, { x: 0, z: 0 }), way.at(s + 5, { x: 0, z: 0 })];
    return Object.assign(this.spot, { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2, turn: -Math.atan2(b.z - a.z, b.x - a.x) });
  }
  private place(mesh: Mesh, stretch: number, y: number): void {
    const p = this.low(stretch, this.stretches?.find((s) => s.id === stretch)?.loops ?? 0);
    mesh.position.set(p.x, y, p.z);
    mesh.rotation.y = p.turn;
  }
  /** Call for each frame, before anything is drawn. `still` holds the drops, not the greyness. */
  see(frame: Frame | null, dt: number, still: boolean, distance: number): void {
    const { to, now, stage } = this;
    const u = stage.light.uniforms;
    if (frame && (frame.state !== this.state || frame.state.clock.turn !== this.turn)) {
      const { state, scenario } = frame;
      // A state that did not follow from the last one, and a new round, begin as they are; the rest comes and goes.
      const anew = state !== this.state || state.clock.round !== this.round;
      this.state = state;
      this.turn = state.clock.turn;
      this.round = state.clock.round;
      weatherOf(scenario, state, to);
      const before = this.fields;
      this.fields = yearOfFields(scenario, state, before);
      // Another game, or one taken up again: the fields are as they are there.
      if (!before || this.fields.rounds < before.rounds || this.fields.rounds > before.rounds + 1.01) Object.assign(this.year, this.fields);
      const list = state.works?.stretches ?? null;
      if (list && (anew || list !== this.stretches)) { this.stretches = list; this.breach(list); }
      // While gangs are at it the gap narrows with the clock of the round.
      const gangs = state.works?.projects.find((p) => p.what.kind === 'line' && p.status === 'building' && scenario.map?.lineWorks[p.what.work]?.kind === 'repair');
      this.closing = gangs ? Math.min(0.95, 0.2 + toNumber(gangs.done) + (0.6 * state.clock.progress) / TURNS_PER_ROUND) : 0;
      if (anew) { Object.assign(now, to); this.mended.value = this.closing; }
      if (to.floodOn >= 0) { now.floodOn = to.floodOn; this.place(this.flood, to.floodOn, 0); }
      if (to.fogOn >= 0 && (to.fogOn !== now.fogOn || anew)) {
        now.fogOn = to.fogOn;
        const line = this.network.lines[to.fogOn] as Flat[];
        const [a, b] = [line[0] as Flat, line[line.length - 1] as Flat];
        (u.uFogOn as { value: Vector4 }).value.set(a.x, a.z, b.x, b.z);
      }
    }
    this.grow(dt);
    this.mended.value = ease(this.mended.value, this.closing, dt, 0.8);
    now.broken = ease(now.broken, to.broken, dt, 0.5);
    now.rain = ease(now.rain, to.rain, dt, 0.9);
    now.wet = ease(now.wet, to.wet, dt, 0.35);
    now.grey = ease(now.grey, to.grey, dt, 0.5);
    now.fog = ease(now.fog, to.fog, dt, 0.8);
    now.flood = ease(now.flood, to.flood, dt, 0.8);

    const grey = Math.max(now.grey, now.fog * 0.3);
    for (const f of this.fair) {
      const g = GREY[f.tone];
      f.is.setRGB(f.was.r + (g[0] - f.was.r) * grey, f.was.g + (g[1] - f.was.g) * grey, f.was.b + (g[2] - f.was.b) * grey);
    }
    (u.uHaze as { value: number }).value = 0.0002 * (1 + 0.3 * now.grey + 0.7 * now.rain);
    (u.uBroken as { value: number }).value = now.broken;
    (u.uWet as { value: number }).value = now.wet < 0.01 ? 0 : now.wet;
    (u.uFog as { value: number }).value = now.fog < 0.01 ? 0 : now.fog;

    const falls = still ? 0 : now.rain * Math.min(1, Math.max(0, (1500 - distance) / 700));
    this.rain.visible = falls > 0.02;
    if (this.rain.visible) {
      const size = Math.min(260, Math.max(46, distance * 0.8));
      const r = this.rain.material.uniforms;
      (r.uBox as { value: Vector3 }).value.set(size, size, size);
      (r.uFalls as { value: number }).value = falls;
      (r.uStreak as { value: number }).value = size * 0.014;
    }
    // The water sinks and draws in as it runs off.
    this.flood.visible = now.flood > 0.03 && distance < 60000;
    if (this.flood.visible) {
      this.flood.position.y = 0.1 + (TRACK_Y + 0.14) * now.flood;
      const s = 0.55 + 0.45 * now.flood;
      this.flood.scale.set(s, 1, s);
    }
    for (const b of this.breaches) b.visible = distance < 60000;
  }
  /** Moves the fields on to where the state has them, and tells the shaders. */
  private grow(dt: number): void {
    const { fields, year, stage } = this;
    if (!fields) return;
    // The clock goes in steps; and when a round is closed early the rest of it passes in a few seconds.
    year.rounds = ease(year.rounds, fields.rounds, dt, 1.6);
    if (fields.rounds - year.rounds < 0.0004) year.rounds = fields.rounds;
    year.at = (((fields.at - (fields.rounds - year.rounds)) % 4) + 4) % 4;
    // What is chosen for the summer shows before it is planted only in the plan; so a change can go over while fields lie bare.
    for (const k of ['paddy', 'rows', 'wheat'] as const) { year[k] = ease(year[k], fields[k], dt, 1.2); if (Math.abs(year[k] - fields[k]) < 0.002) year[k] = fields[k]; }
    if (this.own) { const [at, paddy, rows, wheat] = this.own.year; Object.assign(year, { at, paddy, rows, wheat }); }
    const sum = year.at * 8 + year.paddy + year.rows * 2 + year.wheat * 4;
    if (sum === this.told) return;
    this.told = sum;
    const u = stage.light.uniforms as unknown as { uYear: { value: Vector4 }; uMean: { value: Vector3 }; uLush: { value: number } };
    u.uYear.value.set(year.at, year.paddy, year.rows, year.wheat);
    u.uMean.value.fromArray(meanOf(this.own ? { ...year, at: 0, paddy: 1, rows: 0, wheat: 1 } : year));
    u.uLush.value = this.own?.lush ?? lushAt(year.at);
    if (this.own) { const [r, g, b] = this.own.far; u.uMean.value.multiply(new Vector3(r, g, b)); }
    // Tall crops throw shadows; the kept ones are drawn again when the crop has grown a little.
    if (Math.abs(year.at - this.shaded) > 0.05 || Number.isNaN(this.shaded)) { this.shaded = year.at; if (stage.distance < 1500) for (const s of stage.shadows) s.stale = true; }
  }
  /** Where a bank is washed out the water stands in the gap until the gangs have closed it. */
  private breach(stretches: readonly StretchState[]): void {
    let n = 0;
    for (const s of stretches) {
      if (!s.damage) continue;
      let m = this.breaches[n];
      if (!m) { m = new Mesh(this.channel, this.wash); m.renderOrder = 7; this.stage.scene.add(m); this.breaches.push(m); }
      this.place(m, s.id, 0.06);
      n += 1;
    }
    for (const m of this.breaches.splice(n)) m.removeFromParent();
  }
  dispose(): void {
    for (const m of [this.rain, this.flood, this.speck, ...this.breaches]) m.removeFromParent();
    this.rain.geometry.dispose(); this.rain.material.dispose(); this.flood.geometry.dispose(); this.channel.dispose(); this.wash.dispose();
  }
}
