// A believable ground for any kind of region, from what the region says of
// itself and a seed. Pure, whole numbers, fixed order: a ground is part of the
// game's state. Causes come first and everything follows from them: the land,
// then the water, the town, the line, the works, and who was left with what.
import { fx } from '../shared/fixed';
import type { GroundId, PathId, RegionId, StretchId } from '../shared/ids';
import type { Cell, GroundDef, StretchDef } from '../shared/works';
import { farm } from './country';
import { diceOf, hashOf, mix } from './dice';
import { shape, type Course } from './land';
import { boxesOf, cutPlots, dilemmasOf, optionsOf, type Cut, type Dilemma, type Place, type Where } from './plots';
import { kindIn, PROFILES, type GroundProfile, type Homes, type ProfileName } from './profiles';
import { ALL, at, cellsOf, DEEP, emptySheet, get, leastOf, LETTER, ofTerrain, spread, WIDE, xOf, yOf, type Sheet } from './sheet';
import { KEPT, settle, Unfit, type Town } from './town';
import { fromRoads, netOf, pave } from './ways';

export { guessOf, kindOf, profileFor, type RegionFacts } from './regions';
export { ATLAS, NAMED, type Entry } from './atlas';
export { kindIn, PROFILES, type GroundProfile, type Homes, type Industry, type ProfileName } from './profiles';
export { WIDE, DEEP, type Mark } from './sheet';
export type { Dilemma, Option, Place, Price, Where } from './plots';
export type { Folk } from './town';

/** What a ground is besides its letters, row by row from the north-west: for the renderer, the overlays and the tests. */
export interface Survey {
  /** Decimetres above the low water. */
  height: number[];
  /** Rows of letters that say more finely what stands on a cell; see Mark in sheet.ts. */
  marks: string[];
  /** 0 bare to 3 good. */
  soil: number[];
  /** 1 where the water comes in a bad year. */
  flood: number[];
  /** Everything that runs across the land, cell by cell, in the order in which it came. */
  courses: { kind: Course['kind']; cells: Cell[]; wide: number }[];
  /** The middle of the town. */
  centre: Cell;
  /** The middle of the station, and which way the line runs there; null without a railway. */
  station: (Cell & { run: 0 | 1 }) | null;
  /** The side of the sea: 0 east, 1 south, 2 west, 3 north; or null. */
  sea: number | null;
  /** Which seed the ground came from in the end: some do not come out and are made again. */
  tries: number;
}

export interface MadeGround {
  profile: GroundProfile;
  seed: number;
  ground: GroundDef;
  plots: Cut['plots'];
  /** The line from each edge of the ground on into the country; empty without a railway. */
  stretches: StretchDef[];
  places: Place[];
  survey: Survey;
  /** What building homes near the town would cost, one entry for each price. */
  dilemmas: Dilemma[];
}

export const NOWHERE: Where = { ground: 0 as GroundId, region: 0 as RegionId, at: { x: 0, y: 0 }, plot: 0, site: 0, stretch: 0, paths: [0 as PathId, 1 as PathId], groups: {} };
const CELL = 100;
const TRIES = 40;
/** The name of a ground, from which it can be made again: its kind, how people build there and the climate when they are not what is usual for the kind, and the seed. */
export function keyOf(p: GroundProfile, seed: number): string {
  const own: GroundProfile | undefined = PROFILES[p.key as ProfileName];
  const climate = own?.climate === p.climate ? '' : `-${p.climate}`;
  return `${p.key}${own?.homes === p.homes && climate === '' ? '' : `-${p.homes}`}${climate}.${seed}`;
}
/** The profile and the seed that a name stands for, or null when it is not the name of a made ground. */
export function madeFrom(key: string): { profile: GroundProfile; seed: number } | null {
  const [, kind = '', homes, climate, seed = ''] = /^(\w+)(?:-(\w+))?(?:-(\w+))?\.(\d+)$/.exec(key) ?? [];
  return kind in PROFILES && seed !== '' ? { profile: kindIn(kind as ProfileName, homes as Homes | undefined, climate as GroundProfile['climate'] | undefined), seed: Number(seed) } : null;
}

/** Makes the ground of a region. The same profile and seed give the same ground on every machine. */
export function generateGround(profile: GroundProfile, seed: number, where: Where = NOWHERE): MadeGround {
  let why = '';
  for (let n = 0; n < TRIES; n += 1) {
    try { return make(profile, seed, where, n); } catch (e) { if (!(e instanceof Unfit)) throw e; why = e.message; }
  }
  throw new Error(`no ground for ${profile.key} from seed ${seed}: ${why}`);
}

function make(p: GroundProfile, seed: number, w: Where, tries: number): MadeGround {
  const d = diceOf(mix(hashOf(p.key), seed, tries));
  const s = emptySheet();
  const lay = shape(s, p, d);
  const town = settle(s, p, d, lay);
  farm(s, p, d, town);
  // A plot no road comes near gets a lane; the lane may cut another plot in two, so it is looked at again.
  let boxes = boxesOf(s, p);
  for (let n = 0; n < 12; n += 1) {
    const off = fromRoads(s);
    const lost = boxes.filter((b) => cellsOf(b).every((i) => get(off, i) > 2));
    if (lost.length === 0) break;
    for (const b of lost) {
      const cells = cellsOf(b);
      // A corner of marsh or wood is nobody's plot; a real piece of land gets its lane.
      const near = cells.reduce((a, i) => (get(off, i) < get(off, a) ? i : a), cells[0] as number);
      const worth = cells.length >= 9 && s.mark[near] !== 'j' && s.mark[near] !== 'b';
      if (!worth || pave(s, lay, [near], (i) => s.terrain[i] === 'road', 'lane', 14).length === 0) for (const i of cells) s.kept[i] = 9;
    }
    boxes = boxesOf(s, p).filter((b) => cellsOf(b).every((i) => s.kept[i] !== 9));
  }
  const dilemmas = dilemmasOf(optionsOf(s, town, boxes));
  examine(s, town, boxes, dilemmas);
  for (const spot of town.spots) spot.cells = spot.cells.filter((i) => s.terrain[i] !== 'road' || spot.key === 'station');
  const cut = cutPlots(s, p, town, w, boxes);
  const rows = Array.from({ length: DEEP }, (_, y) => Array.from({ length: WIDE }, (_, x) => LETTER[s.terrain[at(x, y)] as keyof typeof LETTER]).join(''));
  const ground: GroundDef = { id: w.ground, key: keyOf(p, seed), name: p.name, region: w.region, at: w.at, cell: CELL, rows, loading: fx(p.rail ? 2 : 1) };
  const cell = (i: number): Cell => ({ x: xOf(i), y: yOf(i) });
  return {
    profile: p, seed, ground, plots: cut.plots, places: cut.places, dilemmas,
    stretches: stretchesOf(ground, town, w, cut),
    survey: {
      height: Array.from(s.height), marks: Array.from({ length: DEEP }, (_, y) => s.mark.slice(y * WIDE, (y + 1) * WIDE).join('')), soil: Array.from(s.soil), flood: Array.from(s.flood),
      courses: lay.courses.map((c) => ({ kind: c.kind, wide: c.wide, cells: c.cells.map(cell) })), centre: cell(town.centre),
      station: town.station ? { ...cell(town.station.mid), run: town.station.run } : null, sea: lay.sea, tries,
    },
  };
}

/** Looks at a ground as a player would: can one get everywhere, is there room for large works, is anything to be decided. */
function examine(s: Sheet, t: Town, boxes: Cut['boxes'], dilemmas: readonly Dilemma[]): void {
  const net = netOf(s);
  if (ALL.some((i) => s.terrain[i] === 'road' && get(net, i) === 0)) throw new Unfit('a road that leads nowhere');
  const walk = fromRoads(s);
  if (boxes.some((b) => cellsOf(b).every((i) => get(walk, i) > 2))) throw new Unfit('a plot no road comes near');
  const [wet, roads] = [spread(ofTerrain(s, 'water', 'canal')), spread(ofTerrain(s, 'road'))];
  const large = (b: Cut['boxes'][number], long: number, deep: number): boolean => Math.max(b.w, b.d) >= long && Math.min(b.w, b.d) >= deep;
  const kept = (piece: number): Cut['boxes'] => boxes.filter((b) => s.kept[at(b.x, b.y)] === piece);
  const water = kept(KEPT.water).find((b) => large(b, 5, 4) && leastOf(b, wet) <= 3);
  if (!water) throw new Unfit('the land by the water was cut up');
  if (!kept(KEPT.road).some((b) => large(b, 5, 4) && leastOf(b, roads) <= 2)) throw new Unfit('the land by the road was cut up');
  if (t.station) {
    // A siding of seven cells runs out from the rails along the plot, with room beside it for what is loaded there.
    const rails = spread(ofTerrain(s, 'line'));
    if (!kept(KEPT.goods).some((b) => large(b, 8, 3) && cellsOf(b).filter((i) => get(rails, i) === 1).length >= 7)) throw new Unfit('the land beside the track was cut up');
  } else if (!boxes.some((b) => b !== water && s.kept[at(b.x, b.y)] !== KEPT.road && large(b, 6, 3) && leastOf(b, wet) <= 2)) throw new Unfit('no second place where a boat can lie');
  if (dilemmas.length === 0) throw new Unfit('nothing to decide');
}

/** The line from the two edges of the ground into the country, for a scenario to join to its neighbours. */
function stretchesOf(ground: GroundDef, t: Town, w: Where, cut: Cut): StretchDef[] {
  if (!t.line) return [];
  const { cells } = t.line;
  const site = cut.places.find((k) => k.key === 'goodsLand')?.site ?? cut.places[0]!.site;
  const gate = (i: number, last: boolean): StretchDef['at'] => {
    const [x, y] = [xOf(i), yOf(i)];
    const [ox, oy] = x === 0 ? [-1, 0] : x === WIDE - 1 ? [1, 0] : y === 0 ? [0, 1] : [0, -1];
    const here = { x: ground.at.x + x * CELL + CELL / 2 + (ox * CELL) / 2, y: ground.at.y - y * CELL - CELL / 2 + (oy * CELL) / 2 };
    const there = { x: here.x + ox * 4000, y: here.y + oy * 4000 };
    return last ? [here, there] : [there, here];
  };
  return [cells[0] as number, cells[cells.length - 1] as number].map((i, n): StretchDef => ({
    id: (w.stretch + n) as StretchId, path: w.paths[n as 0 | 1], name: n === 0 ? 'Up line' : 'Down line', km: null, at: gate(i, n === 1), tracks: 1, loops: 0, mostLoops: 2, slots: { single: fx(3), perLoop: fx(1), double: fx(8) }, site,
  }));
}
