// Scripted seats for the window, and what is measured of them.
import { type Act, type Campaign, catalogue, createCampaign, grainForMumbai, type Part } from '../../src/engine/index';

export const PLACES = ['Faridabad', 'Malwa', 'Mumbai', 'Rewari'] as const;
/** What the four seats do in a round, just after its opening, by seat. */
export type Plan = (sim: Campaign, round: number) => Part[][];
export const alone: Plan = () => [[], [], [], []];

export interface Run { sim: Campaign; refused: string[] }
/** Plays the window by turns, as the host does. Each part is an act of its own, so that one refusal does not take the others with it. */
export function play(plan: Plan, seed: number, rounds = 16, each?: (sim: Campaign, round: number) => void, sim = createCampaign(grainForMumbai(), seed)): Run {
  const refused: string[] = [];
  let n = 0;
  const all = (parts: Part[][]): Act[] => parts.flatMap((list, seat) => list.map((part) => ({ seat, n: n++, parts: [part] })));
  for (let round = 0; round < rounds; round++) {
    sim.step([]);
    const events = sim.step([...all(plan(sim, round)), ...[0, 1, 2, 3].map((seat) => ({ seat, n: n++, parts: [{ type: 'ready' as const, on: true }] }))]);
    for (const e of events) if (e.type === 'refused') refused.push(`${round} ${e.seat}: ${e.reason}${e.missing ? ` (${e.missing.amount} ${e.missing.what})` : ''}`);
    while (sim.state.next === 'play') sim.step([]);
    sim.step([]);
    each?.(sim, round);
  }
  return { sim, refused };
}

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
  const WAYS: Record<string, [round: number, way: 'bus' | 'rail', from: number, to: number, many: number][]> = {
    Faridabad: [[0, 'rail', 4, 1, 1], [0, 'rail', 1, 2, 1], [1, 'rail', 0, 3, 1], [1, 'rail', 4, 0, 1], [1, 'rail', 1, 3, 1]],
    Malwa: [[0, 'rail', 0, 4, 1], [0, 'rail', 1, 5, 1], [0, 'rail', 2, 6, 1], [0, 'rail', 3, 7, 1]],
    Mumbai: [[0, 'rail', 1, 2, 4], [0, 'rail', 2, 5, 3], [0, 'rail', 2, 6, 3], [1, 'rail', 3, 5, 3], [1, 'rail', 5, 6, 2], [1, 'rail', 6, 8, 2]],
    Rewari: [[0, 'rail', 0, 1, 1], [0, 'rail', 0, 4, 1], [0, 'rail', 0, 3, 1], [0, 'rail', 0, 2, 1]],
  };
  // Each once, as soon as its goods are there. A line that stands already at the opening is wanted wider.
  const wide = (from: number, to: number) => s.lines(name).filter((l) => l.kind === 43 && l.from + l.to === from + to && Math.abs(l.from - l.to) === Math.abs(from - to)).reduce((n, l) => n + Math.round(l.room / 54_000), 0), laid = (from: number, to: number) => sites.some((x) => x.kind === 43 && x.quarter === from && x.other === to);
  const OPEN: Record<string, number> = { '1-2': 9, '2-5': 5, '2-6': 3, '6-8': 2 };
  for (const [when, way, from, to, many] of WAYS[name]!) if (when <= round && round < 13 && !laid(from, to) && wide(from, to) < many + (name === 'Mumbai' ? OPEN[`${from}-${to}`] ?? 0 : 0)) p.way(way, from, to, many);
  // First who can build, then machines to make machines: they make everything else possible.
  const base = { Faridabad: 4, Malwa: 1, Mumbai: 4, Rewari: 0 }[name as string]!, maker = name === 'Faridabad' || name === 'Mumbai';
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
