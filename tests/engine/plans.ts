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

export interface Measure { day: number; travel: number; over: number; food: number; care: number; school: number; water: number; home: number; trust: number; people: number; atWork: number; noWork: number; crushed: number; working: number; way: number; childCare: number; training: number; post: number; season: number }
/** The window as one number for each measure, weighted by people. `day` falls when people lose their work, so it stands beside `atWork`, the day of who has work, weighted by them, and `noWork`, all who would work and are blocked. */
export function measure(sim: Campaign): Measure {
  const places = PLACES.map((name) => sim.state.place(name)), people = places.reduce((a, p) => a + p.people, 0), mean = (f: (p: (typeof places)[number]) => number) => Math.round(places.reduce((a, p) => a + f(p) * p.people, 0) / people * 10) / 10;
  const share = (f: (p: (typeof places)[number]) => number) => Math.round(places.reduce((a, p) => a + f(p), 0) / people * 1000) / 10, travel = places.reduce((a, p) => a + p.travel, 0);
  return {
    day: mean((p) => p.day), travel: Math.round(places.reduce((a, p) => a + p.meanMinutes * p.travel, 0) / travel * 10) / 10, over: Math.round(places.reduce((a, p) => a + p.overMark, 0) / travel * 1000) / 10,
    food: share((p) => p.without.food), care: share((p) => p.without.care), school: share((p) => p.without.school), water: share((p) => p.without.water), home: share((p) => p.homes.poor + p.homes.endangered), trust: mean((p) => p.trust), people,
    atWork: Math.round(places.reduce((a, p) => a + p.dayAtWork * p.travel, 0) / travel * 10) / 10, noWork: places.reduce((a, p) => a + p.noWork, 0), crushed: places.reduce((a, p) => a + p.crushed, 0), working: places.reduce((a, p) => a + p.looking.working, 0),
    season: places.reduce((a, p) => a + p.looking.waitingForSeason, 0), way: places.reduce((a, p) => a + p.looking.blocked.way, 0), childCare: places.reduce((a, p) => a + p.looking.blocked.childCare, 0), training: places.reduce((a, p) => a + p.looking.blocked.training, 0), post: places.reduce((a, p) => a + p.looking.blocked.post, 0),
  };
}

const CEMENT = 9, STEEL = 7, COPPER = 8, PARTS = 12, GRAIN = 0;
const FARMS = 0, KITCHENS = 2, CLINICS = 4, CLOTH = 6, MACHINES = 19, FITTERS = 20, WORKSHOPS = 32, BUILDERS = 33, OFFICES = 34, HOMES = 40;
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

type Here = { sim: Campaign; round: number; name: string; parts: Part[]; p: ReturnType<typeof purse>; quarters: ReturnType<Campaign['state']['quarters']>; lines: (kind: number) => number; people: number };
function here(sim: Campaign, round: number, name: string): Here {
  const parts: Part[] = [], s = sim.state, quarters = s.quarters(name), works = s.works(name), sites = s.sites(name);
  const lines = (kind: number) => (works.find((w) => w.kind === kind)?.lines ?? 0) + sites.filter((x) => x.kind === kind).reduce((n, x) => n + x.lines, 0);
  return { sim, round, name, parts, p: purse(sim, name, parts, name === 'Faridabad' ? 0 : Math.max(0, sim.state.stock('Faridabad', PARTS) - 1e6) / 3, 2.5), quarters, lines, people: quarters.reduce((n, q) => n + q.people, 0) };
}
/** The quarter where most of a kind stand. */
const where = (h: Here, kind: number): number => h.quarters.slice().sort((x, y) => (y.works.find((w) => w.kind === kind)?.lines ?? 0) - (x.works.find((w) => w.kind === kind)?.lines ?? 0) || x.q - y.q)[0]!.q;

/** Kg of grain a good player keeps at Rewari. Chosen out of ten ways to keep a store on seeds 1 to 8, and then checked on seeds 9 to 24. */
const STORE = 500e6;
/** Bread: a store beside the long line, so that trains leave early in a round and come back in the same one. Councils send it on. */
function bread({ sim, name, round, parts }: Here): void {
  const there = sim.state.stock('Rewari', GRAIN);
  if (name === 'Malwa' && round < 15 && there < STORE) for (let i = 0; i < 4; i++) parts.push({ type: 'send', good: GRAIN, from: 'Malwa', to: 'Rewari', kg: Math.floor((STORE - there) / 4) });
}
/** Lines in groups of four, kitchens in twos, which find room in a town where one large block does not. Gives what the purse had room for. */
function many(h: Here, kind: number, lines: number, quarter: number): number {
  const group = kind === KITCHENS ? 2 : 4;
  let n = 0;
  while (n < lines) { const k = h.p.build(kind, Math.min(group, lines - n), quarter); if (k === 0) break; n += k; }
  return n;
}
/** Kitchens, clinics and schools where fewest are served. */
function serve(h: Here, kind: number, serves: number, of: number, most: number): void {
  let lacking = Math.min(most, Math.ceil(of / serves) - h.lines(kind));
  const coming = new Map<number, number>();
  for (const x of h.sim.state.sites(h.name)) if (x.kind === kind) coming.set(x.quarter, (coming.get(x.quarter) ?? 0) + x.lines);
  const lack = (q: Here['quarters'][number]) => q.people / serves - (q.works.find((w) => w.kind === kind)?.lines ?? 0) - (coming.get(q.q) ?? 0);
  for (const q of h.quarters.slice().sort((a, b) => lack(b) - lack(a) || a.q - b.q)) {
    const n = Math.min(lacking, Math.max(1, Math.round(lack(q))), 12);
    if (lacking <= 0 || lack(q) < 0.3) break;
    lacking -= many(h, kind, n, q.q);
  }
}
/** Hands for what stands open: builders first, and the trades that are short. */
function teach(h: Here, kinds: readonly number[], base: number): void {
  if (h.round >= 13) return;
  if (h.lines(WORKSHOPS) === 0) h.p.build(WORKSHOPS, h.people > 5e6 ? 3 : 1, base);
  const seats = h.lines(WORKSHOPS) * 3000, short = h.sim.state.works(h.name).filter((w) => kinds.includes(w.kind) && w.lines * 90 * 0.995 > w.ran).sort((a, b) => a.ran / (a.lines + 1) - b.ran / (b.lines + 1));
  const kind = short[0]?.kind ?? kinds[h.round % kinds.length]!;
  if (seats > 0) h.parts.push({ type: 'train', at: h.name, kind, many: seats });
}
/** Ways where they are full. */
function widen(h: Here, most: number): void {
  const s = h.sim.state, sites = s.sites(h.name), laid = (a: number, b: number) => sites.some((x) => (x.kind === 42 || x.kind === 43) && ((x.quarter === a && x.other === b) || (x.quarter === b && x.other === a)));
  for (const l of s.lines(h.name).filter((x) => (x.kind === 42 || x.kind === 43) && x.riders * 10 >= x.room * 9 && !laid(x.from, x.to)).sort((x, y) => y.riders - x.riders || x.from - y.from).slice(0, most)) h.p.way(l.kind === 43 ? 'rail' : 'bus', l.from, l.to, l.kind === 43 ? 2 : 1);
}
const places = (f: (h: Here) => void): Plan => (sim, round) => PLACES.map((name) => { const h = here(sim, round, name); f(h); return h.parts; });

/** Longer shifts where machines are made, once a meeting has agreed to them, and what is made goes to who builds. */
function shareMachines(h: Here): void {
  if (h.name !== 'Faridabad') return;
  const s = h.sim.state;
  if (h.round === 2) h.parts.push({ type: 'meet', at: h.name, about: MACHINES, rounds: 6 });
  if (h.round > 2 && s.place(h.name).trust >= 400) h.parts.push({ type: 'run', at: h.name, kind: MACHINES, run: 'more' });
  const spare = s.stock(h.name, PARTS) - 1.2e6;
  if (h.round > 1 && h.round < 14 && spare > 3e5) for (const [to, part] of [['Mumbai', 0.7], ['Malwa', 0.3]] as const) h.parts.push({ type: 'send', good: PARTS, from: h.name, to, kg: Math.floor(spare * part) });
}
/** Cement and steel that the kitchens cannot use for want of machines: homes for those who live worst. */
function house(h: Here, lines: number): void {
  const need = (q: Here['quarters'][number]) => q.people - q.sound;
  for (const q of h.quarters.slice().sort((a, b) => need(b) - need(a) || a.q - b.q).slice(0, 4)) many(h, HOMES, lines, q.q);
}

/** The last round in which the kitchens plan begins anything. */
const LAST = 13;
/** Kitchens first: cooking goes out of the home, and with it the longest hours of the women. Ways wait, and homes get what is left. */
export const kitchens: Plan = places((h) => {
  bread(h);
  shareMachines(h);
  // Jigs for who makes machines at once, and a longer day in Mumbai too when a meeting agrees: kitchens wait for machines more than for cement.
  const s = h.sim.state;
  if (h.round === 0 && (h.name === 'Faridabad' || h.name === 'Mumbai')) h.parts.push({ type: 'tools', at: h.name, kind: MACHINES, lines: h.name === 'Mumbai' ? 1 : 4 });
  if (h.name === 'Mumbai' && h.round === 2) h.parts.push({ type: 'meet', at: h.name, about: MACHINES, rounds: 6 });
  if (h.name === 'Mumbai' && h.round > 2 && s.place(h.name).trust >= 400) h.parts.push({ type: 'run', at: h.name, kind: MACHINES, run: 'more' });
  if (h.round === 0 && h.name !== 'Rewari') h.p.build(BUILDERS, h.name === 'Mumbai' ? 10 : 4, where(h, BUILDERS));
  teach(h, [BUILDERS], where(h, BUILDERS));
  if (h.round > LAST) return;
  serve(h, KITCHENS, 50_000, h.people, 60);
  serve(h, CLINICS, 50_000, h.people, 4);
  if (h.round === (h.name === 'Mumbai' ? 3 : 6)) h.parts.push({ type: 'tools', at: h.name, kind: h.name === 'Mumbai' ? CLOTH : FARMS, lines: { Faridabad: 4, Malwa: 30, Mumbai: 11, Rewari: 8 }[h.name]! });
  if (h.round > 1) house(h, h.name === 'Mumbai' ? 24 : 3);
});

/** Near each other: work goes where people live without any, homes go where the work is, and the full lines between them are widened. */
export const near: Plan = places((h) => {
  bread(h);
  if (h.round === 0 && h.name !== 'Rewari') h.p.build(BUILDERS, h.name === 'Mumbai' ? 20 : 6, where(h, BUILDERS));
  teach(h, [BUILDERS], where(h, BUILDERS));
  if (h.round > 13) return;
  if (h.round > 0 && h.round < 6 && h.name !== 'Rewari') h.p.build(BUILDERS, h.name === 'Mumbai' ? 20 : 4, where(h, BUILDERS));
  widen(h, 3);
  // Homes go where there is more work than people who live there. Kitchens go where people have no work, and give it to them.
  const share = h.quarters.reduce((n, q) => n + q.posts, 0) / h.people, town = h.quarters.filter((q) => q.kind === 'town'), over = (q: (typeof town)[number]) => q.posts - q.people * share;
  const short = town.filter((q) => over(q) > 0).sort((a, b) => over(b) - over(a) || a.q - b.q).slice(0, 5);
  for (const q of short) many(h, HOMES, h.name === 'Mumbai' ? 40 : 12, q.q);
  if (h.round > 5 && h.name !== 'Mumbai') serve(h, KITCHENS, 50_000, h.people, 2);
});

/** Machines and fitters first: a year and a half of trades learnt, better tools and more machines, and then kitchens with what they make. */
export const machines: Plan = places((h) => {
  bread(h);
  shareMachines(h);
  const maker = h.name === 'Faridabad' || h.name === 'Mumbai', base = where(h, maker ? MACHINES : BUILDERS);
  if (h.round === 0 && maker) h.parts.push({ type: 'tools', at: h.name, kind: MACHINES, lines: h.name === 'Faridabad' ? 4 : 1 });
  if (h.round === 2 && maker) h.parts.push({ type: 'tools', at: h.name, kind: FITTERS, lines: 1 });
  if (h.round === 4) h.parts.push({ type: 'tools', at: h.name, kind: h.name === 'Mumbai' ? CLOTH : FARMS, lines: { Faridabad: 4, Malwa: 30, Mumbai: 11, Rewari: 8 }[h.name]! });
  teach(h, maker ? [MACHINES, FITTERS] : [BUILDERS], base);
  if (h.name === 'Faridabad' && h.round > 0 && h.round < 9 && h.round % 2 === 1) h.p.build(MACHINES, 6, base);
  if (h.name === 'Mumbai' && h.round > 1 && h.round < 9 && h.round % 2 === 0) h.p.build(MACHINES, 4, base);
  if (h.round < 5 || h.round > 13) return;
  serve(h, KITCHENS, 50_000, h.people, 60);
});

/** The plan the other tests play when they only need a player who knows what he does. */
export const careful = kitchens;

/** Works far out, where land is free, and nobody lives there. */
export const farOut: Plan = places((h) => {
  bread(h);
  if (h.round > 13) return;
  // One quarter of works some ten kilometres out, with a bus from the two largest quarters near it. Whoever works there has to ride.
  const s = h.sim.state, { wide, deep, land } = s.ground(h.name), lived = h.quarters.filter((q) => q.people > 0), out = h.quarters.find((q) => q.name.startsWith('New quarter'));
  const lines = { Faridabad: 24, Malwa: 24, Mumbai: 160, Rewari: 8 }[h.name]!;
  if (out) {
    const from = lived.slice().sort((a, b) => km(a, out) - km(b, out) || a.q - b.q).slice(0, 4).sort((a, b) => b.people - a.people || a.q - b.q).slice(0, 2);
    for (const q of from) if (h.round % 3 === 1) h.p.way('bus', q.q, out.q, h.name === 'Mumbai' ? 4 : 1);
    many(h, OFFICES, lines, out.q);
    return;
  }
  const away = (x: number, y: number) => Math.min(...lived.map((q) => Math.hypot(q.east - x, q.north - y))), open = (x: number, y: number) => { for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) if (![2, 3].includes(land[(y + j) * wide + x + i]!)) return false; return true; };
  let best: [number, number] | null = null;
  for (let y = 4; y < deep - 8; y += 2) for (let x = 4; x < wide - 8; x += 2) if (open(x, y) && away(x, y) <= 32 && (!best || away(x, y) > away(...best))) best = [x, y];
  if (best && away(...best) > 12) h.parts.push({ type: 'build', at: h.name, kind: OFFICES, lines: 8, cell: best });
});

/** A careless one: homes far out because land is free there, a longer day by order, large works that nobody can staff, and no kitchens. */
export const careless: Plan = (sim, round) => PLACES.map((name) => {
  const parts: Part[] = [], s = sim.state, p = purse(sim, name, parts), quarters = s.quarters(name), far = quarters.slice().sort((a, b) => a.posts / Math.max(1, a.people) - b.posts / Math.max(1, b.people));
  if (round === 0) for (const w of s.works(name)) if (w.lines > 0 && w.kind !== HOMES) parts.push({ type: 'run', at: name, kind: w.kind, run: 'more', order: true });
  if (round % 2 === 0 && round < 14) { p.build(HOMES, 30, far[0]!.q); p.build(MACHINES, 3, far[1]!.q); }
  return parts;
});
