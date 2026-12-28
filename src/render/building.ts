// What the state has standing on a ground, as plain lists: buildings, what is
// being built with its goods and its gangs, sidings, and what lies in the
// stores. Pure. A project with nobody on it is drawn with nobody on it.
import { buildingCells } from '../shared/ground';
import { toNumber } from '../shared/fixed';
import type { Scenario } from '../shared/scenario';
import type { WorldState } from '../shared/state';
import type { BuildingSpot, BuildingTypeDef, GroundDef, ProjectState, StageDef, StretchDef, TrackSpot, WorksState } from '../shared/works';
import { BREACH, lowPlace, tornEnd } from './breach';
import { chance, type Chance } from './chance';
import { TRACK_Y, kitFor, type Kit, type Layout } from './lay';
import { BEDS, builtKey, type Phase } from './models/built';
import { GAP, shifted, Way, type Network } from './network';
import type { Flat } from './place';
import { track, turnAlong, wideBed } from './rails';
import type { ModelKey } from './registry';
import type { Stand } from './scatter';
import { Solid } from './solid';

/** People drawn for one shift a week that a gang had. */
const GANG = 3;
/** Stacks drawn for one load of grain, bays for one of steel, piles for one of masonry, beds for a kit. */
const PER_LOAD: Readonly<Record<string, number>> = { grain: 64, steelwork: 6, masonry: 8, kits: 4 };

/** How far a stage has come, 0 to 1. */
export const partOf = (p: Pick<ProjectState, 'done'>, stage: Pick<StageDef, 'rounds'> | undefined): number => Math.min(1, toNumber(p.done) / Math.max(1, stage?.rounds ?? 1));
/** What is drawn for a stage of a sort. Where one stage does the whole of it, that stage goes from the pit to the roof. */
export function phaseOf(stages: readonly Pick<StageDef, 'key'>[], stage: number, part: number): { phase: Phase; part: number } {
  const key = stages[stage]?.key;
  if (key === 'fitting') return { phase: 'fitting', part };
  if (key === 'frame') return { phase: 'frame', part };
  if (stages.some((s) => s.key === 'frame')) return { phase: 'ground', part };
  return part < 0.35 ? { phase: 'ground', part: part / 0.35 } : { phase: 'frame', part: (part - 0.35) / 0.65 };
}

/** Middle of a building's footprint in the scene, and its turn in degrees clockwise. */
export function footOf(ground: GroundDef, type: Pick<BuildingTypeDef, 'size'>, spot: BuildingSpot): Flat & { turn: number; w: number; d: number } {
  const odd = spot.turn % 2 === 1;
  const [cw, cd] = [odd ? type.size.d : type.size.w, odd ? type.size.w : type.size.d];
  return { x: ground.at.x + (spot.x + cw / 2) * ground.cell, z: -ground.at.y + (spot.y + cd / 2) * ground.cell, turn: spot.turn * 90, w: type.size.w * ground.cell, d: type.size.d * ground.cell };
}

/** Works in the frame of a footprint: its middle, turned with it. */
interface Place { w: number; d: number; turn: number; at(x: number, z: number): { x: number; z: number; turn: number; cell: number } }
function placeOn(kit: Kit, ground: GroundDef, type: Pick<BuildingTypeDef, 'size'>, spot: BuildingSpot): Place {
  const odd = spot.turn % 2 === 1;
  const [cw, cd] = [odd ? type.size.d : type.size.w, odd ? type.size.w : type.size.d];
  const [mx, mz] = [(spot.x + cw / 2) * ground.cell, (spot.y + cd / 2) * ground.cell];
  const a = (spot.turn * Math.PI) / 2;
  const [c, s] = [Math.round(Math.cos(a)), Math.round(Math.sin(a))];
  return { w: type.size.w * ground.cell, d: type.size.d * ground.cell, turn: spot.turn * 90, at: (x, z) => { const [px, pz] = [mx + x * c - z * s, mz + x * s + z * c]; return { x: px, z: pz, turn: spot.turn * 90, cell: kit.cellOf(px, pz) }; } };
}

/** Where doors, queues and work are, by sort, in the frame of the footprint. */
interface Front { doors: readonly (readonly [number, number])[]; people: number; lorries?: readonly (readonly [number, number, number])[]; smoke?: readonly (readonly [number, number, number])[]; crane: number }
const FRONT: Readonly<Record<string, Front>> = {
  railhead: { doors: [[-150, 66]], people: 20, lorries: [[60, 34, 90], [84, 34, 90], [108, 34, 90], [158, 34, 90]], smoke: [[56, 27, -52], [76, 27, -52]], crane: -14 },
  commonKitchen: { doors: [[-38, -11], [-2, -11], [34, -11]], people: 46, lorries: [[-82, -30, 0], [-82, -48, 0]], smoke: [[84, 34, -62]], crane: 6 },
  coveredStore: { doors: [], people: 16, lorries: [[-40, 0, 90], [-10, 0, 90], [40, 0, -90]], crane: 0 },
  canteen: { doors: [[-18, -3], [10, -3]], people: 26, smoke: [[38, 13, -24]], crane: 34 },
  creche: { doors: [[-20, -18], [6, -18]], people: 24, crane: 36 },
  housing: { doors: [[-45, -22], [30, -22], [-30, 24], [45, 24]], people: 22, crane: -6 },
  rechargeWell: { doors: [], people: 2, crane: 0 },
  linedCourse: { doors: [], people: 4, crane: 0 },
  schoolWorkshop: { doors: [[-45, -13], [0, -13], [48, 46]], people: 26, crane: 4 },
  jig: { doors: [[-40, 6], [20, 6]], people: 18, lorries: [[60, 34, 90], [30, 34, 90]], crane: 26 },
  openPlinth: { doors: [], people: 12, crane: 0 },
};
const PLAIN_FRONT: Front = { doors: [[0, 16]], people: 8, crane: 30 };
/** Sorts that stand low, for which no crane is brought. */
const LOW = new Set(['canteen', 'creche', 'rechargeWell', 'linedCourse', 'openPlinth']);

/** Where a site keeps what it has, in metres of its ground, when it has no store of its own standing: columns by rows from a corner. */
interface Heap { site: string; goods: readonly string[]; x: number; z: number; nx: number; nz: number; dx: number; dz: number; clears?: boolean }
const HEAPS: Readonly<Record<string, readonly Heap[]>> = {
  plain: [
    { site: 'mandi', goods: ['grain'], x: 1016, z: 1112, nx: 13, nz: 14, dx: 13.2, dz: 11.4, clears: true },
    { site: 'mandi', goods: ['steelwork', 'masonry', 'kits'], x: 926, z: 1016, nx: 2, nz: 14, dx: 47, dz: 20, clears: true },
    { site: 'seedStore', goods: ['grain'], x: 2412, z: 1412, nx: 24, nz: 12, dx: 13.2, dz: 11.4 },
  ],
  harbour: [
    { site: 'docks', goods: ['grain', 'steelwork', 'masonry', 'kits'], x: 2392, z: 420, nx: 9, nz: 88, dx: 12.6, dz: 13 },
    { site: 'borivali', goods: ['grain'], x: 812, z: 1460, nx: 44, nz: 3, dx: 13.2, dz: 12 },
    { site: 'millLand', goods: ['steelwork', 'masonry', 'kits'], x: 826, z: 816, nx: 2, nz: 4, dx: 47, dz: 22, clears: true },
  ],
  works: [{ site: 'kitShop', goods: ['steelwork', 'masonry', 'kits'], x: 627, z: 526, nx: 24, nz: 3, dx: 47.8, dz: 25 }],
  junction: [{ site: 'yard', goods: ['steelwork', 'masonry', 'kits'], x: 1027, z: 1330, nx: 26, nz: 2, dx: 48.8, dz: 24 }],
};
/** With rain about nothing stands open. */
const UNDER: readonly ModelKey[] = ['mandi.stackBlue', 'mandi.stackBlack'];
const GRAIN: readonly ModelKey[] = ['mandi.stackBlue', 'mandi.stackBlue', 'mandi.stackBlack', 'mandi.stackBlue', 'mandi.stackHalf'];
const BULK: Readonly<Record<string, readonly ModelKey[]>> = { steelwork: ['works.steelBayA', 'works.steelBayB'], masonry: ['site.masonry'], kits: ['works.kitOnBed'] };

export interface Built { layout: Layout; covered: Set<number> }

/** Everything of one ground that the state decides. */
export function layBuilt(scenario: Scenario, state: Pick<WorldState, 'actual'>, works: WorksState, ground: GroundDef, net: Network, tarps = false, heaps: readonly Stand[] = []): Built {
  const kit = kitFor(ground, 1953 + ground.id, false);
  const { rnd, put, person, walker } = kit;
  const covered = new Set<number>();
  const bodies = [new Solid()];
  const body = bodies[0] as Solid;
  const map = net.map;
  const keyOf = (good: number): string => scenario.goods[good]?.key ?? '';
  const cover = (cells: readonly { x: number; y: number }[]): void => { for (const c of cells) covered.add(c.y * 1000 + c.x); };

  // ---------------------------------------------------------------- sidings
  const lay = (spot: TrackSpot, part: number): Flat[] => {
    const cells: { x: number; y: number }[] = [];
    const [dx, dz] = [[1, 0], [0, 1], [-1, 0], [0, -1]][spot.turn] as [number, number];
    for (let i = 0; i < spot.length; i += 1) cells.push({ x: spot.x + dx * i, y: spot.y + dz * i });
    const gate = net.gates(ground).find((g) => net.siding(ground, g, spot));
    const single = net.yardOf(ground)?.single ?? true;
    let line: Flat[];
    if (gate) {
      const side = net.siding(ground, gate, spot) as number;
      const main = single ? 0 : side < 0 ? -GAP / 2 : GAP / 2;
      line = net.berthLine(ground, gate, 0, spot, main);
      const mainline = dx !== 0 ? gate.z : gate.x;
      for (const p of line) {
        const off = Math.abs((dx !== 0 ? p.z : p.x) - mainline);
        if (off < GAP) continue;
        cells.push({ x: Math.floor((p.x - kit.ox) / ground.cell), y: Math.floor((p.z - kit.oz) / ground.cell) });
      }
      // The other main reaches it as well.
      if (!single) { const other = net.berthLine(ground, gate, 0, spot, -main); track(kit, other.slice(0, 16)); track(kit, other.slice(-16)); }
    } else {
      const n = Math.ceil((spot.length * ground.cell) / 12);
      const [x0, z0] = [(spot.x + 0.5 - dx / 2) * ground.cell + kit.ox, (spot.y + 0.5 - dz / 2) * ground.cell + kit.oz];
      line = Array.from({ length: n + 1 }, (_, i) => ({ x: x0 + dx * i * 12, z: z0 + dz * i * 12 }));
    }
    cover(cells);
    const upTo = Math.max(3, Math.round(line.length * part));
    wideBed(body, line.slice(0, Math.max(upTo, Math.round(line.length * Math.min(1, part * 1.6)))), () => 0, () => 0);
    track(kit, line.slice(0, upTo));
    return line;
  };
  for (const t of works.tracks) if (t.spot.ground === ground.id) {
    const lifted = works.projects.find((p) => p.what.kind === 'lift' && p.what.track === t.id);
    const line = lay(t.spot, lifted ? 1 - partOf(lifted, undefined) : 1);
    if (lifted) gangOnLine(lifted, line, 1 - partOf(lifted, undefined));
  }

  /** The gang at the end of the rails, with what it lays beside it. */
  function gangOnLine(p: ProjectState, line: readonly Flat[], part: number): void {
    const i = Math.min(line.length - 2, Math.max(1, Math.round(line.length * part)));
    const [a, b] = [line[i] as Flat, line[i + 1] as Flat];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const [hx, hz] = [(b.x - a.x) / l, (b.z - a.z) / l];
    const at = (s: number, o: number): { x: number; z: number } => ({ x: a.x + hx * s - hz * o - kit.ox, z: a.z + hz * s + hx * o - kit.oz });
    const turn = turnAlong(a, b);
    for (const q of p.delivered) for (let k = 0; k < Math.max(1, Math.round(toNumber(q.amount) * 4)); k += 1) put(keyOf(q.good) === 'steelwork' ? 'rail.railStack' : 'site.masonry', { ...at(k * 16, 8 + (keyOf(q.good) === 'steelwork' ? 0 : 7)), turn });
    if (p.status !== 'building') { for (const s of [-20, 30]) put('site.barrier', { ...at(s, 0), y: 0.8, turn: turn + 90 }); return; }
    const n = Math.round(toNumber(p.shiftsLast) * GANG);
    for (let k = 0; k < n; k += 1) { const s = rnd.span(-26, 34); const o = rnd.of([-2.6, 2.6, 0.3]) + rnd.span(-0.7, 0.7); const q = at(s, o); person(rnd.of(['manWorks', 'womanWorks', 'manWorks', 'womanBends', 'loader']), q.x, q.z, rnd.span(0, 360), { y: Math.abs(o) < 2 ? 0.75 : 0.5, walk: [0, rnd.span(1.4, 2.6), rnd.next(), 0] }); }
  }

  // ---------------------------------------------------------------- buildings that stand
  const stacks: { x: number; z: number; y: number; cell: number }[] = [];
  const stand = (type: BuildingTypeDef, spot: BuildingSpot, idle: 'shut' | 'noCrew' | 'noInputs' | 'comingDown' | null): void => {
    const p = placeOn(kit, ground, type, spot);
    cover(buildingCells(type, spot));
    const front = FRONT[type.key] ?? PLAIN_FRONT;
    put(builtKey(type.key, 'whole'), p.at(0, 0));
    if (type.key === 'openPlinth' || type.key === 'coveredStore') {
      const [nx, nz] = type.key === 'openPlinth' ? [14, 16] : [13, 14];
      for (let i = 0; i < nx; i += 1) for (let k = 0; k < nz; k += 1) if (k % 4 !== 3) { const q = p.at(-p.w / 2 + 14 + i * 13.2, -p.d / 2 + 15 + k * 11.4); stacks.push({ x: q.x, z: q.z, y: type.key === 'openPlinth' ? 0.85 : 0.45, cell: q.cell }); }
    }
    if (type.key !== 'linedCourse' && type.key !== 'openPlinth' && type.key !== 'coveredStore') for (let i = 0; i < 14; i += 1) {
      // Trees along the sides and the back.
      const t = rnd.span(-0.46, 0.46);
      const q = i < 6 ? p.at((i % 2 === 0 ? -1 : 1) * (p.w / 2 - 4), t * p.d) : p.at(t * p.w, i < 10 && type.key !== 'railhead' ? -p.d / 2 + 4 : p.d / 2 - 3);
      kit.tree(rnd.of(['neem', 'pipal', 'shisham', 'poplar']), q.x, q.z, rnd.span(0.55, 0.85), q.cell);
    }
    if (type.key === 'railhead') for (const [x0, x1, z0, z1] of BEDS) for (let x = x0 + 7; x < x1 - 4; x += rnd.span(11, 19)) { const q = p.at(x, (z0 + z1) / 2 + rnd.span(-1, 1)); kit.tree(rnd.of(['neem', 'shisham', 'neem', 'pipal']), q.x, q.z, rnd.span(0.5, 0.75), q.cell); }
    if (idle === 'shut' || idle === 'comingDown') {
      // Boards on the doors, and trestles across the whole front.
      for (const [x, z] of front.doors) put('site.shut', p.at(x, z + 0.4));
      for (let x = -p.w / 2 + 8; x < p.w / 2 - 4; x += 13) put('site.barrier', { ...p.at(x, p.d / 2 - 2), size: 1.3 });
      return;
    }
    // Three lanes of trolleys come up from the weighbridge to the shed; with nobody to unload them they stand along one.
    if (type.key === 'railhead') for (let i = 0; i < (idle === null ? 27 : 9); i += 1) {
      const q = p.at(idle === null ? 136 - Math.floor(i / 3) * 14.5 - (i % 3) * 4 : 120 - i * 13, idle === null ? 64.3 + (i % 3) * 7.8 : 80);
      put(idle === null && rnd.odds(0.8) ? 'machine.grainTrolley' : 'machine.parkedTrolley', { ...q, y: 0.12, turn: p.turn + 90, colour: rnd.of(['#b3231d', '#c25a1e', '#2f5f8a', '#2f6d4f']) });
      if (idle === null && i % 2 === 0) { const w = p.at(140 - Math.floor(i / 3) * 14.5, 68 + (i % 3) * 7.8 - 7.8); person(rnd.of(['manWalks', 'womanWalks', 'manWalks', 'sits']), w.x, w.z, rnd.span(0, 360)); }
    }
    if (idle !== null) {
      // Nobody at work: two or three sit by the door.
      const [x, z] = front.doors[0] ?? [0, p.d / 2 - 4];
      for (let i = 0; i < 3; i += 1) { const q = p.at(x + 4 + i * 1.3, z + 3); person('sits', q.x, q.z, rnd.span(-30, 30) + p.turn); }
      return;
    }
    for (let i = 0; i < front.people; i += 1) {
      const [x, z] = front.doors[i % Math.max(1, front.doors.length)] ?? [rnd.span(-0.4, 0.4) * p.w, p.d * 0.46];
      const small = type.key === 'creche' && i % 6 !== 0;
      if (i % 3 !== 0) { const a = p.at(x + rnd.span(-3, 3), z + 2); const b = p.at(x + rnd.span(-26, 26), Math.min(p.d / 2 - 3, z + rnd.span(10, 34))); if (small) person(rnd.of(['manWalks', 'womanWalks']), b.x, b.z, rnd.span(0, 360), { size: rnd.span(0.55, 0.7) }); else walker(rnd.of(['manWalks', 'womanWalks', 'womanWalks', type.key === 'railhead' ? 'manWalks' : 'womanBundle']), a.x, a.z, b.x, b.z); } else { const q = p.at(x + rnd.span(-22, 22), Math.min(p.d / 2 - 4, z + rnd.span(5, 30))); person(rnd.of(['sits', 'womanWorks', 'manWorks']), q.x, q.z, rnd.span(0, 360), { size: small ? 0.6 : rnd.span(0.93, 1.05) }); }
    }
    // Sacks go up on the shoulder, one after another.
    if (type.key === 'openPlinth' || type.key === 'coveredStore') for (let i = 0; i < 26; i += 1) { const [a, z] = [rnd.span(-0.44, 0.4) * p.w, -p.d / 2 + 48.5 + Math.floor(rnd.next() * 3) * 45.6]; const [q, r] = [p.at(a, z + rnd.span(-2, 2)), p.at(a + rnd.span(10, 24), z + rnd.span(-2, 2))]; if (i % 3 === 0) person(rnd.of(['manWorks', 'womanWorks', 'sits']), q.x, q.z, rnd.span(0, 360), { y: 0.86, walk: [0, rnd.span(0.8, 1.6), rnd.next(), 0] }); else walker('loader', q.x, q.z, r.x, r.z, 1, 0.86); }
    for (const [x, z, turn] of front.lorries ?? []) { const q = p.at(x, z); put(type.key === 'railhead' ? 'machine.grainTrolley' : type.key === 'jig' ? 'works.lorrySteel' : 'works.lorrySacks', { ...q, y: 0.08, turn: p.turn + turn, colour: rnd.of(['#b3231d', '#c25a1e', '#2f5f8a', '#2f6d4f']) }); }
    for (const [x, y, z] of front.smoke ?? []) { const q = p.at(x, z); kit.puffs.push({ x: q.x + kit.ox, y, z: q.z + kit.oz, life: 20, size: 15, rise: 1.4, thick: 0.18, ink: [0.72, 0.7, 0.67], many: 12 }); }
  };
  const pulled = new Map(works.projects.flatMap((p) => (p.what.kind === 'demolish' ? [[p.what.building, p] as const] : [])));
  for (const b of works.buildings) {
    if (b.spot.ground !== ground.id) continue;
    const type = map.buildingTypes[b.type];
    if (!type) continue;
    const down = pulled.get(b.id);
    if (down && down.status !== 'surveyed') raise(down, type, b.spot, { phase: 'frame', part: 1 - partOf(down, undefined) });
    else stand(type, b.spot, b.idle);
  }

  // ---------------------------------------------------------------- what is being built
  function raise(p: ProjectState, type: BuildingTypeDef, spot: BuildingSpot, now: { phase: Phase; part: number }): void {
    const at = placeOn(kit, ground, type, spot);
    const cells = buildingCells(type, spot);
    if (p.status === 'surveyed') {
      // Staked out and nothing more; what grows there stands yet.
      for (const c of cells) put('site.pegs', { x: (c.x + 0.5) * ground.cell, z: (c.y + 0.5) * ground.cell, cell: c.y * 1000 + c.x });
      return;
    }
    cover(cells);
    put(builtKey(type.key, now.phase, now.part), at.at(0, 0));
    const front = FRONT[type.key] ?? PLAIN_FRONT;
    const edge = at.d / 2 - 6;
    // Goods lie along the front, sorted.
    let x = -at.w / 2 + 12;
    for (const q of p.delivered) {
      const good = keyOf(q.good);
      const n = Math.max(1, Math.round(toNumber(q.amount) * PARTS_OF_LOAD));
      for (let k = 0; k < n && x < at.w / 2 - 8; k += 1) { put(good === 'steelwork' ? rnd.of(['works.beams', 'works.bars', 'works.plates']) : good === 'masonry' ? 'site.masonry' : 'works.kitOnBed', at.at(x, edge)); x += 11.5; }
    }
    if (now.phase === 'fitting' && p.kit !== null) for (const [dx, dz] of (front.doors.length > 0 ? front.doors : [[0, edge - 12] as const])) put('works.kitOnBed', { ...at.at(dx, dz + 9), turn: at.turn + 90 });
    // An empty bed says what is waited for.
    if (now.phase === 'fitting' && p.kit === null) for (const [dx, dz] of front.doors) put('rail.railStack', { ...at.at(dx, dz + 9), size: [0.5, 0.4, 1] });
    if (now.phase === 'frame' && !LOW.has(type.key)) put('site.crane', { ...at.at(-at.w / 2 + 18 + now.part * at.w * 0.7, front.crane), turn: p.status === 'building' ? 35 + p.id * 47 : 90 });
    if (p.status !== 'building') { for (let k = 0; k < Math.max(2, at.w / 50); k += 1) put('site.barrier', { ...at.at(-at.w / 2 + 14 + k * 24, at.d / 2 - 1.5) }); return; }
    const n = Math.round(toNumber(p.shiftsLast) * GANG);
    // They work in gangs of five or six round one thing, and carriers go from the goods to them.
    let [gx, gz] = [0, 0];
    for (let k = 0; k < n; k += 1) {
      if (k % 6 === 0) { gx = -at.w / 2 + 12 + Math.min(0.94, Math.max(0.04, now.part + rnd.span(-0.38, 0.24))) * (at.w - 24); gz = k % 12 === 0 ? edge - 7 : front.crane + rnd.span(-5, 5); }
      const q = at.at(gx + rnd.span(-4, 4), gz + rnd.span(-3, 3));
      if (k % 6 === 5) { const e = at.at(gx + rnd.span(-9, 9), edge - 2); walker('loader', e.x, e.z, q.x, q.z, 1.05); } else person(rnd.of(['manWorks', 'womanWorks', 'manWorks', 'womanBends']), q.x, q.z, rnd.span(0, 360), { walk: [0, rnd.span(1.2, 2.4), rnd.next(), 0] });
    }
  }
  for (const p of works.projects) {
    if (p.what.kind === 'building' && p.what.spot.ground === ground.id) {
      const type = map.buildingTypes[p.what.type];
      if (type) raise(p, type, p.what.spot, phaseOf(type.stages, p.stage, partOf(p, type.stages[p.stage])));
    } else if (p.what.kind === 'line' && p.what.place.kind === 'ground' && p.what.place.spot.ground === ground.id) {
      const { spot } = p.what.place;
      if (p.status === 'surveyed') { for (const c of Array.from({ length: spot.length }, (_, i) => ({ x: spot.x + ((([1, 0, -1, 0])[spot.turn]) as number) * i, y: spot.y + ((([0, 1, 0, -1])[spot.turn]) as number) * i }))) put('site.pegs', { x: (c.x + 0.5) * ground.cell, z: (c.y + 0.5) * ground.cell }); continue; }
      const part = partOf(p, map.lineWorks[p.what.work]?.stages[p.stage]);
      gangOnLine(p, lay(spot, part), part);
    }
  }

  // ---------------------------------------------------------------- what lies in the stores
  const store = (site: number, good: string): number => toNumber((state.actual.stock[site] ?? []).find((q) => keyOf(q.good) === good)?.amount ?? (0 as never));
  for (const heap of HEAPS[ground.key] ?? []) {
    const site = scenario.sites.find((s) => s.key === heap.site);
    if (!site) continue;
    let slot = 0;
    const next = (): { x: number; z: number; cell: number } | null => {
      while (slot < heap.nx * heap.nz) {
        // Filled across and then along, so that what is there stands together.
        const [i, k] = heap.nx < heap.nz ? [slot % heap.nx, Math.floor(slot / heap.nx)] : [Math.floor(slot / heap.nz), slot % heap.nz];
        slot += 1;
        const [x, z] = [heap.x + i * heap.dx, heap.z + k * heap.dz];
        const cell = kit.cellOf(x, z);
        if (!covered.has(cell)) return { x, z, cell };
      }
      return null;
    };
    const cleared = new Set<number>();
    for (const good of heap.goods) {
      let left = Math.round(store(site.id, good) * (PER_LOAD[good] ?? 4));
      if (good === 'grain' && heap.site === 'mandi') for (const s of stacks) { if (left <= 0) break; left -= 1; put(tarps ? rnd.of(UNDER) : left < 3 ? 'mandi.stackOpen' : rnd.of(GRAIN), { x: s.x, y: s.y, z: s.z, turn: rnd.of([0, 180]), size: [1, rnd.span(0.92, 1.06), 1], own: rnd.next(), cell: s.cell }); }
      for (; left > 0; left -= 1) {
        const at = next();
        if (!at) break;
        if (heap.clears) cleared.add(at.cell);
        put(good === 'grain' ? (tarps ? rnd.of(UNDER) : left < 3 ? 'mandi.stackOpen' : rnd.of(GRAIN)) : rnd.of(BULK[good] ?? ['site.masonry']), { ...at, y: 0.06, turn: good === 'grain' ? rnd.of([0, 180]) : 0, own: rnd.next(), size: good === 'masonry' ? 1.7 : 1 });
      }
    }
    for (const c of cleared) covered.add(c);
  }
  if (tarps) for (const h of heaps) if (h.cell === undefined || !covered.has(h.cell)) put('mandi.heapCover', { ...h, x: h.x - kit.ox, z: h.z - kit.oz, colour: rnd.of(['#3a6486', '#3a6486', '#3b4246', '#5f7f73']) });
  return { layout: { stands: kit.stands, bodies, water: [], ponds: [], parcels: { near: [], far: [] }, spans: kit.spans, puffs: kit.puffs, map: kit.map }, covered };
}
/** Piles drawn for one load brought to a site. */
const PARTS_OF_LOAD = 6;

/** Gangs at a bank that water took: they tip earth and stone from both ends, sacks go from hand to hand to the edge, and the new rails lie ready. */
function mendBreach(kit: Kit, g: Solid, rnd: Chance, line: readonly Flat[], share: number, people: number, part: number): void {
  const way = new Way(line);
  const s0 = way.length * share;
  for (const side of [-1, 1] as const) {
    // From the last whole ground on this side: `s` metres towards the gap, `o` metres to where the water comes from.
    const reach = BREACH + 4;
    const [a, b] = [way.at(s0 + side * reach, { x: 0, z: 0 }), way.at(s0 + side * (reach + 6), { x: 0, z: 0 })];
    const l = Math.hypot(a.x - b.x, a.z - b.z) || 1;
    const [hx, hz] = [(a.x - b.x) / l, (a.z - b.z) / l];
    const up = side === -1 ? 1 : -1;
    const at = (s: number, o: number): { x: number; z: number } => ({ x: a.x + hx * s + hz * o * up, z: a.z + hz * s - hx * o * up });
    const turn = turnAlong(b, a);
    const out = 8 + part * 14;
    g.within(a.x, 0, a.z, turn, (k) => tornEnd(k, TRACK_Y, 31 + side, out));
    // Sacks along the edge that the water works on, and stone and rails behind.
    for (let i = 0; i < 4; i += 1) kit.put('mandi.sackPile', { ...at(out - 9 + i * 4.6, 5.2 + rnd.span(-0.4, 0.4)), y: 0.2, turn: turn + rnd.span(-8, 8), size: 0.9, own: rnd.next() });
    kit.put('site.masonry', { ...at(-22, -8), turn: turn + 12, size: 1.2 });
    kit.put('site.masonry', { ...at(-33, 9), turn: turn - 20 });
    kit.put('rail.railStack', { ...at(-26, 8.5), turn });
    kit.put('mandi.sackPile', { ...at(-38, -7.5), turn: turn + 4 });
    if (side === 1) kit.put('machine.parkedTrolley', { ...at(-46, -9), turn: turn + 90, colour: '#2f5f8a' });
    kit.put('site.barrier', { ...at(-58, 0), y: 0.6, turn: turn + 90, size: 0.6 });
    if (people === 0) { kit.put('site.barrier', { ...at(-4, 0), y: 0.7, turn: turn + 90, size: 0.6 }); continue; }
    const n = Math.round(people / 2);
    for (let i = 0; i < n; i += 1) {
      const own = { own: rnd.next(), y: TRACK_Y - 0.05 };
      if (i % 3 === 0) {
        // Up with a load and back for the next.
        const [p, q] = [at(-34 + rnd.span(-3, 3), rnd.span(-1.8, 1.8)), at(out - 3 + rnd.span(-1.5, 1), rnd.span(-1.8, 1.8))];
        kit.person('loader', p.x, p.z, (Math.atan2(-(q.x - p.x), q.z - p.z) * 180) / Math.PI, { ...own, walk: [Math.hypot(q.x - p.x, q.z - p.z), rnd.span(1, 1.3), rnd.next(), 1.45] });
      } else if (i % 3 === 1) {
        const q = at(out - 1 + rnd.span(-3.5, 0.6), rnd.span(-3.4, 3.4));
        kit.person(rnd.of(['manWorks', 'womanWorks', 'manWorks', 'womanBends']), q.x, q.z, turn - 90 + rnd.span(-50, 50), { ...own, y: 0.55, walk: [0, rnd.span(1.3, 2.4), rnd.next(), 0] });
      } else {
        const q = at(rnd.span(-24, 2), rnd.odds(0.5) ? rnd.span(6, 8.5) : rnd.span(-8.5, -5.5));
        kit.person(rnd.of(['womanWorks', 'manWorks', 'womanBends', 'manWalks']), q.x, q.z, rnd.span(0, 360), { ...own, y: 0.1, walk: [0, rnd.span(1.1, 2.2), rnd.next(), 0] });
      }
    }
  }
}

/** Loops and second tracks under construction, on the line itself. */
export function layLineWorks(works: WorksState, net: Network): Layout {
  const kit = kitFor({ at: { x: 0, y: 0 }, cell: 100, rows: [''] }, 1959, false);
  const rnd = chance(1960);
  const body = new Solid();
  for (const p of works.projects) {
    if (p.what.kind !== 'line' || p.what.place.kind !== 'stretch') continue;
    const def = net.map.stretches[p.what.place.stretch] as StretchDef;
    const work = net.map.lineWorks[p.what.work];
    const full = net.lines[def.id] as Flat[];
    const now = works.stretches.find((s) => s.id === def.id);
    if (work?.kind === 'repair') {
      mendBreach(kit, body, rnd, full, lowPlace(now?.loops ?? def.loops), p.status === 'building' ? Math.max(14, Math.round(toNumber(p.shiftsLast) * GANG)) : 0, partOf(p, work.stages[p.stage]));
      continue;
    }
    // A loop is laid about the place where it will lie; a second track from one end to the other.
    const middle = Math.round((full.length * ((now?.loops ?? 0) + 1)) / ((now?.loops ?? 0) + 2));
    const line = work?.kind === 'loop' ? full.slice(Math.max(0, middle - 36), middle + 36) : full;
    const stage = work?.stages[p.stage];
    const part = partOf(p, stage);
    const bed = stage?.key === 'track' ? 1 : work && work.stages.length > 1 ? part : Math.min(1, part * 1.6);
    const rails = stage?.key === 'track' ? part : work && work.stages.length > 1 ? 0 : part;
    const beside = shifted(line, () => GAP);
    const cut = (share: number): number => Math.max(3, Math.round(line.length * share));
    if (p.status === 'surveyed') { for (let i = 0; i < beside.length; i += 6) { const q = beside[i] as Flat; kit.put('site.barrier', { x: q.x, z: q.z, turn: turnAlong(line[Math.max(0, i - 1)] as Flat, line[i] as Flat), size: 0.5 }); } continue; }
    wideBed(body, line.slice(0, cut(bed)), () => 0, () => GAP);
    if (rails > 0) track(kit, beside.slice(0, cut(rails)));
    const i = Math.min(line.length - 2, cut(rails > 0 ? rails : bed));
    const [a, b] = [beside[i] as Flat, beside[i + 1] as Flat];
    const l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
    const [hx, hz] = [(b.x - a.x) / l, (b.z - a.z) / l];
    const at = (s: number, o: number): { x: number; z: number } => ({ x: a.x + hx * s - hz * o, z: a.z + hz * s + hx * o });
    for (let k = 0; k < 8; k += 1) kit.put(k % 3 === 2 ? 'site.masonry' : 'rail.railStack', { ...at(-60 + k * 18, 12), turn: turnAlong(a, b) });
    if (p.status !== 'building') { for (const s of [-10, 40]) kit.put('site.barrier', { ...at(s, 0), y: 0.6, turn: turnAlong(a, b) + 90 }); continue; }
    for (let k = 0; k < Math.round(toNumber(p.shiftsLast) * GANG); k += 1) { const q = at(rnd.span(-70, 60), rnd.span(-1.6, 7)); kit.person(rnd.of(['manWorks', 'womanWorks', 'manWorks', 'womanBends', 'loader']), q.x, q.z, rnd.span(0, 360), { y: 0.5, walk: [0, rnd.span(1.3, 2.5), rnd.next(), 0] }); }
  }
  return { stands: kit.stands, bodies: [body], water: [], ponds: [], parcels: { near: [], far: [] }, spans: [], puffs: [], map: kit.map };
}
