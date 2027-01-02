// Scripted seats for the window, and what is measured of them. All of them play through the headless runner of the engine.
import { type Campaign, catalogue, grainForMumbai, type Part, type Settings } from '../../src/engine/index';
import { runGame, type RunOptions, type RunResult, type Script } from '../../src/engine/runner';
import { SHEETS } from './sheets';

export const PLACES = ['Faridabad', 'Malwa', 'Mumbai', 'Rewari'] as const;
export type Plan = Script;
export const alone: Plan = () => [[], [], [], []];
/** The window on its real ground. */
export const realWindow = (settings: Partial<Settings> = {}) => grainForMumbai(undefined, 'player', SHEETS, settings);
export const play = (script: Plan, seed: number, rounds = 16, more: Partial<RunOptions> = {}): RunResult => runGame({ data: realWindow(), seed, rounds, script, ...more });

export interface Measure { day: number; travel: number; over: number; food: number; care: number; school: number; water: number; home: number; trust: number; people: number }
/** The window as one number for each measure, weighted by people. */
export function measure(sim: Campaign): Measure {
  const places = PLACES.map((name) => sim.state.place(name)), people = places.reduce((a, p) => a + p.people, 0), mean = (f: (p: (typeof places)[number]) => number) => Math.round(places.reduce((a, p) => a + f(p) * p.people, 0) / people * 10) / 10;
  const share = (f: (p: (typeof places)[number]) => number) => Math.round(places.reduce((a, p) => a + f(p), 0) / people * 1000) / 10, travel = places.reduce((a, p) => a + p.travel, 0);
  return {
    day: mean((p) => p.day), travel: Math.round(places.reduce((a, p) => a + p.meanMinutes * p.travel, 0) / travel * 10) / 10, over: Math.round(places.reduce((a, p) => a + p.overMark, 0) / travel * 1000) / 10,
    food: share((p) => p.without.food), care: share((p) => p.without.care), school: share((p) => p.without.school), water: share((p) => p.without.water), home: share((p) => p.homes.poor + p.homes.endangered), trust: mean((p) => p.trust), people,
  };
}

const CEMENT = 9, STEEL = 7, COPPER = 8, PARTS = 12, GRAIN = 0;
const KITCHENS = 2, CLINICS = 4, MACHINES = 19, WORKSHOPS = 32, BUILDERS = 33, HOMES = 40;
const OFFERS = Object.fromEntries(catalogue().map((o) => [o.kind, o]));
const km = (a: { east: number; north: number }, b: { east: number; north: number }) => Math.hypot(a.east - b.east, a.north - b.north) * 0.25 * 1.3;

/** What a seat can still spend in a place this round: kg of the four goods, and minutes of its builders. */
function purse(sim: Campaign, name: string, parts: Part[], borrowed = 0, rounds = 2) {
  const s = sim.state, left = [CEMENT, STEEL, COPPER, PARTS].map((g) => s.stock(name, g)), crews = s.quarters(name).reduce((n, q) => n + (q.works.find((w) => w.kind === BUILDERS)?.lines ?? 0), 0);
  let minutes = crews * 1000 * 411 * 90 * rounds;
  left[3]! += borrowed;
  const long = (from: number, to: number) => { const q = s.quarters(name); return km(q.find((x) => x.q === from)!, q.find((x) => x.q === to)!); };
  const cost = (kind: number, lines: number, length = 1) => OFFERS[kind]!.tonnes.map((t) => t * 1000 * lines * length);
  const spend = (kg: number[], share = 1) => { kg.forEach((n, i) => { left[i]! -= n * share; }); minutes -= kg[0]! * 11 * share; };
  for (const x of s.sites(name)) spend(cost(x.kind, x.lines, OFFERS[x.kind]!.perKilometre ? long(x.quarter, x.other) : 1), (100 - x.stage) / 100);
  const fits = (kg: number[]) => kg.every((n, i) => n <= left[i]!) && kg[0]! * 11 <= minutes;
  return {
    left,
    build(kind: number, lines: number, quarter: number, most = 40): number {
      let n = Math.min(lines, most);
      while (n > 0 && !fits(cost(kind, n))) n--;
      if (n > 0) { spend(cost(kind, n)); parts.push({ type: 'build', at: name, kind, lines: n, quarter }); }
      return n;
    },
    way(way: 'bus' | 'rail' | 'road', from: number, to: number, many: number): void {
      const kind = { road: 41, bus: 42, rail: 43 }[way], kg = cost(kind, many, long(from, to));
      if (fits(kg)) { spend(kg); parts.push({ type: 'way', at: name, way, from, to, many }); }
    },
  };
}

/** A careful player: kitchens first, works and homes side by side, ways where lines are full, machines to make more machines, and grain on its way in time. */
export const careful: Plan = (sim, round) => PLACES.map((name) => {
  const parts: Part[] = [], s = sim.state, quarters = s.quarters(name), works = s.works(name), sites = s.sites(name);
  const p = purse(sim, name, parts, round === 0 ? 1e6 : name === 'Faridabad' ? 0 : Math.max(0, s.stock('Faridabad', PARTS) - 2e6) / 3, round === 0 ? 2 : 1.4);
  const lines = (kind: number) => (works.find((w) => w.kind === kind)?.lines ?? 0) + sites.filter((x) => x.kind === kind).reduce((n, x) => n + x.lines, 0);
  const people = quarters.reduce((n, q) => n + q.people, 0);
  /** Work in the quarter for each of its people: where homes shorten the way. */
  const byWork = quarters.filter((q) => q.kind === 'town').sort((a, b) => b.posts / b.people - a.posts / a.people);
  const first = quarters.slice().sort((a, b) => b.people - a.people)[round % Math.min(4, quarters.length)]!;
  /** Of a thousand people of a quarter, those its kitchens can serve. */
  const served = (q: (typeof quarters)[number]): number => q.serves[0]!.persons * 1000 / Math.max(1, q.people) - q.people / 1e6;
  // A way is widened where it is full, and laid between the quarter that most people reach late and the largest one within ten kilometres of it.
  const lineOf = (from: number, to: number) => s.lines(name).find((l) => l.kind === 43 && ((l.from === from && l.to === to) || (l.from === to && l.to === from))), laid = (from: number, to: number) => sites.some((x) => x.kind === 43 && ((x.quarter === from && x.other === to) || (x.quarter === to && x.other === from)));
  if (round < 13 && sites.filter((x) => x.kind === 43).length < 3) {
    const full = s.lines(name).filter((l) => l.kind === 43 && l.riders * 20 >= l.room * 19 && !laid(l.from, l.to)).sort((x, y) => y.riders - x.riders || x.from - y.from).slice(0, 2);
    for (const l of full) p.way('rail', l.from, l.to, Math.max(1, Math.round(l.room / 54_000 / 3)));
    const late = quarters.slice().sort((x, y) => y.overMark + y.beyond - x.overMark - x.beyond || x.q - y.q).slice(0, 2);
    for (const q of late) { const to = quarters.filter((x) => x.q !== q.q && km(x, q) > 3 && km(x, q) < 13 && !lineOf(x.q, q.q) && !laid(x.q, q.q)).sort((x, y) => y.people - x.people || x.q - y.q)[0]; if (to) p.way('rail', to.q, q.q, 1); }
  }
  // First who can build, then machines to make machines: they make everything else possible.
  const maker = name === 'Faridabad' || name === 'Mumbai', hasMost = (kind: number) => quarters.slice().sort((x, y) => (y.works.find((w) => w.kind === kind)?.lines ?? 0) - (x.works.find((w) => w.kind === kind)?.lines ?? 0) || x.q - y.q)[0]!.q, base = hasMost(round === 0 ? BUILDERS : MACHINES);
  if (round === 0) { p.build(WORKSHOPS, 1, base); p.build(BUILDERS, { Faridabad: 12, Malwa: 12, Mumbai: 12, Rewari: 4 }[name as string]!, base); }
  const seats = (works.find((w) => w.kind === WORKSHOPS)?.lines ?? 0) * 3000, crews = quarters.reduce((n, q) => n + (q.works.find((w) => w.kind === BUILDERS)?.lines ?? 0), 0);
  if (seats > 0 && round < 13) parts.push({ type: 'train', at: name, kind: maker && round > 6 ? MACHINES : BUILDERS, many: Math.min(seats, Math.floor(crews * 1000)) });
  if (maker) {
    if (round === 0) { parts.push({ type: 'tools', at: name, kind: MACHINES, lines: name === 'Mumbai' ? 1 : 4 }); }
    if (name === 'Faridabad' && round === 2) p.build(MACHINES, 8, base);
    if (round === 1) parts.push({ type: 'meet', at: name, about: MACHINES, rounds: 5 });
    if (round > 1 && s.place(name).trust >= 400) parts.push({ type: 'run', at: name, kind: MACHINES, run: 'more' });
  }
  const lacking = Math.ceil(people / 50_000) - lines(KITCHENS);
  if (lacking > 0 && round < 15) for (const q of quarters.slice().sort((a, b) => served(a) - served(b)).slice(0, 4)) p.build(KITCHENS, Math.ceil(lacking / 4), q.q, 10);
  if (Math.ceil(people / 50_000) > lines(CLINICS)) p.build(CLINICS, 2, first.q);
  if (round < 14) for (const q of byWork.slice(0, 2)) p.build(HOMES, round < 3 ? 40 : 20, q.q);
  if (name === 'Faridabad' && round > 2) for (const to of ['Mumbai', 'Malwa']) { const kg = Math.floor((s.stock(name, PARTS) - 3e6) / 2); if (kg > 1e5) parts.push({ type: 'send', good: PARTS, from: name, to, kg }); }
  if (name === 'Malwa' && round < 15 && s.stock('Mumbai', GRAIN) < 300e6) parts.push({ type: 'send', good: GRAIN, from: 'Malwa', to: 'Mumbai', kg: 10e6 });
  return parts;
});

/** A careless one: homes far out because land is free there, a longer day by order, large works that nobody can staff, and no kitchens. */
export const careless: Plan = (sim, round) => PLACES.map((name) => {
  const parts: Part[] = [], s = sim.state, p = purse(sim, name, parts), quarters = s.quarters(name), far = quarters.slice().sort((a, b) => a.posts / Math.max(1, a.people) - b.posts / Math.max(1, b.people));
  if (round === 0) for (const w of s.works(name)) if (w.lines > 0 && w.kind !== HOMES) parts.push({ type: 'run', at: name, kind: w.kind, run: 'more', order: true });
  if (round % 2 === 0 && round < 14) { p.build(HOMES, 30, far[0]!.q); p.build(MACHINES, 3, far[1]!.q); }
  return parts;
});
