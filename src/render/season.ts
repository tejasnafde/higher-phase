// The year of the fields. The shaders are told where in the year it is and how
// much land is under what; each field has a chance of its own and works out
// from that what stands on it. So the harvest goes over the land field by
// field, a round runs into the next, and no mesh is made anew for it.
//
// The calendar is that of the scenario: wheat is cut from April, the summer's
// crop goes in with the rains from July, it is cut from October, and wheat is
// sown on its stubble. What the summer's crop is, the council has decided.
import type { Scenario } from '../shared/scenario';
import type { WorldState } from '../shared/state';
import { roundOfYear } from '../shared/calendar';
import { TURNS_PER_ROUND } from '../shared/constants';
import { SURFACE, type Surface } from './surfaces';

/** Shares of the land: under paddy and under maize and pulses in summer, under wheat in winter. */
export interface Share { paddy: number; rows: number; wheat: number }
/** Where the fields stand: rounds since the first, and the place in the year from 0 to 4. */
export interface Year extends Share { rounds: number; at: number }

/** What a field may bear. The numbers are read by the shader. */
export const BEARS = { ripe: 0, stubble: 1, pond: 2, paddy: 3, rows: 4, sown: 5, young: 6, fallow: 7, always: 8 } as const;
/** Sorts of field: one that follows the year; one that is ahead of it in the first spring, cut or ploughed; one that is green all year. */
export const KIND = { main: 0, cut: 1, ploughed: 2, always: 3 } as const;
export interface Standing { bears: number; /** From 0 to 1. */ grown: number }

const fract = (v: number): number => v - Math.floor(v);
const clamp01 = (v: number): number => Math.min(1, Math.max(0, v));
export const smooth = (a: number, b: number, v: number): number => { const t = clamp01((v - a) / (b - a)); return t * t * (3 - 2 * t); };

// When in the year, from 0 to 4, each work begins, and over how long the fields take it up.
const CUT = [0.1, 0.62] as const;
const FLOOD = [1.01, 0.17] as const;
const PLANT = 0.08;
const REAP = [2.04, 0.26] as const;
const SOW = [2.36, 0.34] as const;
const UP = 0.14;
/** How much of the year passes while one work goes over one field. */
export const SWEEP = 0.045;

/** When the fields of a chance are cut, planted, reaped and sown. */
export const worksOf = (h: number): { cut: number; flood: number; plant: number; reap: number; sow: number } => {
  const flood = FLOOD[0] + FLOOD[1] * fract(h * 7.31 + 0.13);
  return { cut: CUT[0] + CUT[1] * h, flood, plant: flood + PLANT, reap: REAP[0] + REAP[1] * fract(h * 13.7 + 0.41), sow: SOW[0] + SOW[1] * h };
};
/** What stands on a field. The same as `standing` in the shader below. */
export function standing(h: number, kind: number, at: number, share: Share): Standing {
  if (kind === KIND.always) return { bears: BEARS.always, grown: 1 };
  const w = worksOf(h);
  const wheat = fract(h * 5.77 + 0.71) < share.wheat;
  if (at < w.flood) {
    if (kind === KIND.ploughed) return { bears: BEARS.sown, grown: 0 };
    if (kind === KIND.cut) return { bears: BEARS.stubble, grown: 0 };
    if (!wheat) return { bears: BEARS.fallow, grown: 0 };
    return at < w.cut ? { bears: BEARS.ripe, grown: 1 } : { bears: BEARS.stubble, grown: 0 };
  }
  const own = fract(h * 3.19 + 0.27);
  if (at < w.reap) {
    if (own >= share.paddy + share.rows) return { bears: BEARS.fallow, grown: 1 };
    const paddy = own < share.paddy;
    if (at < w.plant) return { bears: paddy ? BEARS.pond : BEARS.sown, grown: 0 };
    return { bears: paddy ? BEARS.paddy : BEARS.rows, grown: clamp01((at - w.plant) / 0.55) };
  }
  if (at < w.sow) return { bears: own < share.paddy + share.rows ? BEARS.stubble : BEARS.fallow, grown: 1 };
  if (!wheat) return { bears: BEARS.fallow, grown: 0.4 };
  return at < w.sow + UP ? { bears: BEARS.sown, grown: 0 } : { bears: BEARS.young, grown: clamp01((at - w.sow - UP) / 0.95) };
}

type Colour = readonly [r: number, g: number, b: number];
/** A paint as the shaders take it: squared, which is near enough to light. */
const paint = (hex: string): Colour => [1, 3, 5].map((i) => (parseInt(hex.slice(i, i + 2), 16) / 255) ** 2) as unknown as Colour;
const COLOURS = {
  ripe: paint('#cfa866'), stubble: paint('#c2a878'), reaped: paint('#b49c6c'), mud: paint('#64533e'), seedling: paint('#8ea648'), paddy: paint('#7a9c38'), gold: paint('#c09c56'),
  shoot: paint('#7c8648'), maize: paint('#5e6d38'), pulses: paint('#76803e'), husk: paint('#a48d58'), sown: paint('#86694c'), young: paint('#7d9a45'), wheat: paint('#64853a'), fallow: paint('#ab9468'), weeds: paint('#7f8450'),
} as const;
const mix = (a: Colour, b: Colour, t: number): Colour => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

/** Which of the two row crops a field has: maize stands high, pulses low. */
const isMaize = (h: number): boolean => fract(h * 17.3 + 0.19) < 0.62;
/** Metres a field stands high. */
export function heightOf({ bears, grown }: Standing, h: number, always: number): number {
  switch (bears) {
    case BEARS.ripe: return 0.6;
    case BEARS.pond: return 0.05;
    case BEARS.paddy: return 0.08 + 0.72 * grown;
    case BEARS.rows: return 0.1 + (isMaize(h) ? 1.8 : 0.45) * grown;
    case BEARS.young: return 0.06 + 0.54 * grown;
    case BEARS.always: return always;
    default: return 0.12;
  }
}
/** Its colour, as light. */
export function toneOf({ bears, grown }: Standing, h: number, at: number): Colour {
  const c = COLOURS;
  switch (bears) {
    case BEARS.ripe: return c.ripe;
    case BEARS.stubble: return grown > 0.5 ? c.reaped : c.stubble;
    case BEARS.pond: return c.mud;
    case BEARS.paddy: return mix(mix(c.seedling, c.paddy, smooth(0.1, 0.7, grown)), c.gold, smooth(1.84, 2.1, at));
    case BEARS.rows: return mix(mix(c.shoot, isMaize(h) ? c.maize : c.pulses, smooth(0.05, 0.5, grown)), c.husk, smooth(1.84, 2.06, at));
    case BEARS.sown: return c.sown;
    case BEARS.young: return mix(mix(mix(c.sown, c.young, smooth(0, 0.22, grown)), c.wheat, smooth(0.3, 0.8, grown)), c.ripe, smooth(3.74, 4, at));
    default: return mix(c.fallow, c.weeds, grown);
  }
}
/** The land seen as one, against what it was when the first wheat stood: what is far off takes its colour from this. */
export function meanOf(year: Year): Colour {
  const add = (at: number, s: Share): Colour => {
    let sum: Colour = [0, 0, 0];
    for (let i = 0; i < 40; i += 1) { const h = (i + 0.5) / 40; const t = toneOf(standing(h, i % 6 === 5 ? KIND.cut : KIND.main, at, s), h, at); sum = [sum[0] + t[0], sum[1] + t[1], sum[2] + t[2]]; }
    return sum;
  };
  const [is, was] = [add(year.at, year), add(0, { paddy: 1, rows: 0, wheat: 1 })];
  return [is[0] / was[0], is[1] / was[1], is[2] / was[2]];
}

/** How the ground itself is green with the rains, 0 to 1. */
export const lushAt = (at: number): number => smooth(1.08, 1.45, at) * (1 - smooth(2.2, 2.75, at));
/** Whether this is the round of the rains. It comes round every year; how strong it is this time is another matter. */
export function rainsNow(scenario: Scenario, round: number): boolean {
  const season = scenario.conditions?.find((c) => c.key === 'monsoon')?.season;
  return season !== undefined && season.includes(roundOfYear(scenario.length, round));
}

/**
 * Where the fields stand by the state. The plan for the summer can be changed for the next year as soon as this one is
 * in, so what was planted is held until the wheat is sown; `was` is what stood there before.
 */
export function yearOfFields(scenario: Scenario, state: WorldState, was: Year | null = null): Year {
  const { round, progress } = state.clock;
  const { roundsPerYear } = scenario.length;
  const place = roundOfYear(scenario.length, round);
  const rounds = round + clamp01(progress / TURNS_PER_ROUND);
  const at = ((place - 1 + clamp01(progress / TURNS_PER_ROUND)) * 4) / roundsPerYear;
  const planned = (key: string, season: number): number => {
    const id = scenario.processes.findIndex((p) => p.key === key);
    return state.planned.runs.reduce((n, r) => n + (r.process === id ? (r.byRound[season - 1] ?? 0) : 0), 0);
  };
  const most = (key: string): number => {
    const id = scenario.processes.findIndex((p) => p.key === key);
    return scenario.sites.reduce((n, s) => n + s.capacity.reduce((k, c) => k + (c.process === id ? c.runs : 0), 0), 0) || 1;
  };
  const held = was !== null && rounds >= was.rounds && rounds - was.rounds < 1.5;
  // The summer.
  let { paddy, rows } = was ?? { paddy: 0, rows: 0 };
  if (!held || at < 2) {
    [paddy, rows] = [planned('paddy', 2) / most('paddy'), planned('otherCrop', 2) / most('otherCrop')];
    const all = paddy + rows;
    if (all > 1) { paddy /= all; rows /= all; }
  }
  // The winter: what is planned while it is sown, what is in the ground after that, and what stands ready in spring.
  const sows = scenario.processes.findIndex((p) => p.key === 'sowWheat');
  let wheat = was?.wheat ?? 1;
  if (at >= 3) wheat = state.actual.runs.reduce((n, r) => n + (r.process === sows ? r.runs : 0), 0) / most('sowWheat');
  else if (at >= 2) wheat = planned('sowWheat', 3) / most('sowWheat');
  else if (at < 1) {
    const crop = scenario.processes[sows]?.outputs[0]?.good;
    wheat = state.actual.stock.reduce((n, rows_) => n + rows_.reduce((k, q) => k + (q.good === crop ? q.amount : 0), 0), 0) / most('sowWheat');
  } else if (!held) wheat = 1;
  return { rounds, at, paddy: clamp01(paddy), rows: clamp01(rows), wheat: clamp01(wheat) };
}

const v3 = (c: Colour): string => `vec3(${c.map((v) => v.toFixed(4)).join(', ')})`;
const f = (v: number): string => (Number.isInteger(v) ? `${v}.0` : `${v}`);
const surface = (s: Surface): string => `vec2(${f(SURFACE[s].layer)}, ${f(SURFACE[s].size)})`;
const C = COLOURS;
/** The same for the shaders. uYear: place in the year, and the shares of paddy, row crops and wheat on the Plain. */
export const SEASON_GLSL = /* glsl */ `
uniform vec4 uYear;
uniform vec3 uMean;
uniform float uLush;
uniform float uAlone;
// The council of the Plain decides for the Plain. South of it the rains bring millet and maize, and the coast has had its paddy always.
vec3 sharesAt(vec2 at) { return uAlone > 0.5 ? uYear.yzw : at.y > 6400.0 ? vec3(0.9, 0.0, 0.1) : at.y < -3400.0 && at.x < 2700.0 ? uYear.yzw : vec3(0.0, 1.0, 1.0); }
// What stands on a field, and how far it has grown.
vec2 standing(float h, float kind, float at, vec3 share) {
  if (kind > 2.5) return vec2(8.0, 1.0);
  float flood = ${f(FLOOD[0])} + ${f(FLOOD[1])} * fract(h * 7.31 + 0.13);
  bool wheat = fract(h * 5.77 + 0.71) < share.z;
  if (at < flood) {
    if (kind > 1.5) return vec2(5.0, 0.0);
    if (kind > 0.5) return vec2(1.0, 0.0);
    if (!wheat) return vec2(7.0, 0.0);
    return at < ${f(CUT[0])} + ${f(CUT[1])} * h ? vec2(0.0, 1.0) : vec2(1.0, 0.0);
  }
  float own = fract(h * 3.19 + 0.27);
  if (at < ${f(REAP[0])} + ${f(REAP[1])} * fract(h * 13.7 + 0.41)) {
    if (own >= share.x + share.y) return vec2(7.0, 1.0);
    bool paddy = own < share.x;
    if (at < flood + ${f(PLANT)}) return vec2(paddy ? 2.0 : 5.0, 0.0);
    return vec2(paddy ? 3.0 : 4.0, clamp((at - flood - ${f(PLANT)}) / 0.55, 0.0, 1.0));
  }
  float sow = ${f(SOW[0])} + ${f(SOW[1])} * h;
  if (at < sow) return vec2(own < share.x + share.y ? 1.0 : 7.0, 1.0);
  if (!wheat) return vec2(7.0, 0.4);
  return at < sow + ${f(UP)} ? vec2(5.0, 0.0) : vec2(6.0, clamp((at - sow - ${f(UP)}) / 0.95, 0.0, 1.0));
}
bool isMaize(float h) { return fract(h * 17.3 + 0.19) < 0.62; }
float heightOf(vec2 s, float h, float always) {
  if (s.x < 0.5) return 0.6;
  if (s.x < 1.5) return 0.12;
  if (s.x < 2.5) return 0.05;
  if (s.x < 3.5) return 0.08 + 0.72 * s.y;
  if (s.x < 4.5) return 0.1 + (isMaize(h) ? 1.8 : 0.45) * s.y;
  if (s.x > 5.5 && s.x < 6.5) return 0.06 + 0.54 * s.y;
  return s.x > 7.5 ? always : 0.12;
}
vec3 toneOf(vec2 s, float h, float at) {
  if (s.x < 0.5) return ${v3(C.ripe)};
  if (s.x < 1.5) return s.y > 0.5 ? ${v3(C.reaped)} : ${v3(C.stubble)};
  if (s.x < 2.5) return ${v3(C.mud)};
  if (s.x < 3.5) return mix(mix(${v3(C.seedling)}, ${v3(C.paddy)}, smoothstep(0.1, 0.7, s.y)), ${v3(C.gold)}, smoothstep(1.84, 2.1, at));
  if (s.x < 4.5) return mix(mix(${v3(C.shoot)}, isMaize(h) ? ${v3(C.maize)} : ${v3(C.pulses)}, smoothstep(0.05, 0.5, s.y)), ${v3(C.husk)}, smoothstep(1.84, 2.06, at));
  if (s.x < 5.5) return ${v3(C.sown)};
  if (s.x < 6.5) return mix(mix(mix(${v3(C.sown)}, ${v3(C.young)}, smoothstep(0.0, 0.22, s.y)), ${v3(C.wheat)}, smoothstep(0.3, 0.8, s.y)), ${v3(C.ripe)}, smoothstep(3.74, 4.0, at));
  return mix(${v3(C.fallow)}, ${v3(C.weeds)}, s.y);
}
// In the first spring a field has the paint it was given; so has what is green all year.
bool asPainted(float bears, float kind) { return bears > 7.5 || uYear.x < 1.0 && (bears < 0.5 || kind > 0.5 && bears < 1.5 || bears > 4.5 && bears < 5.5); }
// The picture of its surface, by layer, and the metres that picture is wide.
vec2 surfaceOf(vec2 s) {
  if (s.x < 0.5) return ${surface('wheat')};
  if (s.x < 1.5) return ${surface('stubble')};
  if (s.x < 2.5) return ${surface('plain')};
  if (s.x < 5.5 && s.x > 4.5) return ${surface('furrow')};
  if (s.x > 5.5 && s.x < 6.5) return s.y > 0.72 ? ${surface('wheat')} : ${surface('fodder')};
  return s.x > 6.5 && s.x < 7.5 ? ${surface('soil')} : ${surface('fodder')};
}
// How much open water one sees between what stands in it.
float waterOf(vec2 s, float at) { return s.x > 1.5 && s.x < 2.5 ? 1.0 : s.x > 2.5 && s.x < 3.5 ? (1.0 - 0.9 * smoothstep(0.08, 0.9, s.y)) * (1.0 - smoothstep(1.7, 1.9, at)) : 0.0; }
`;
