// The land as it is held: every piece that can be built on is cut into plots,
// long and many where a family has a strip, few and vast where one house had
// it all. Then the ground is asked what it makes a council choose between.
import type { GroupId, PathId, RegionId, GroundId, PlotId, SiteId } from '../shared/ids';
import type { MapPoint, SiteKind } from '../shared/scenario';
import type { Cell, Holder, PlotDef } from '../shared/works';
import { STEEP } from './land';
import type { GroundProfile } from './profiles';
import { ALL, apart, at, CELLS, cellsOf, FAR, get, ofTerrain, spread, WIDE, xOf, yOf, type Box, type Mark, type Sheet } from './sheet';
import { KEPT, type Folk, type Town } from './town';

/** Where a ground goes in a scenario: its ids, its corner, and which of the scenario's groups its people are. */
export interface Where {
  ground: GroundId;
  region: RegionId;
  /** Its north-west corner, in the frame of RegionDef.at. */
  at: MapPoint;
  /** The first plot, site and stretch it may number. */
  plot: number;
  site: number;
  stretch: number;
  /** The paths its two stretches belong to: to the west or north, and to the east or south. */
  paths: readonly [PathId, PathId];
  groups: Partial<Record<Folk, GroupId>>;
}

/** A place, which a scenario makes a site of: `site` is the number its plots name. */
export interface Place { site: SiteId; key: string; name: string; kind: SiteKind; folk: Folk | null; mark: Mark; x: number; y: number; w: number; d: number; cells: Cell[]; why: string }

export interface Cut { plots: PlotDef[]; places: Place[]; /** Boxes of the plots, for those that go on counting. */ boxes: Box[] }

const boxOf = (cells: readonly number[]): Box => {
  const [xs, ys] = [cells.map(xOf), cells.map(yOf)];
  const [x, y] = [Math.min(...xs), Math.min(...ys)];
  return { x, y, w: Math.max(...xs) - x + 1, d: Math.max(...ys) - y + 1 };
};

/** Whether anybody may build on a cell at all. */
export function buildable(s: Sheet, i: number): boolean {
  const t = s.terrain[i];
  return (t === 'open' || t === 'field' || t === 'common' || t === 'yard') && get(s.slope, i) < STEEP && s.mark[i] !== 'q' && s.mark[i] !== 't';
}

/** Cuts all land that can be built on into rectangles of one sort each, the largest first. */
export function boxesOf(s: Sheet, p: GroundProfile): Box[] {
  const most: Readonly<Record<string, readonly [number, number]>> = { small: [8, 5], cooperative: [12, 8], estate: [16, 11] };
  const sort = new Int32Array(CELLS);
  for (const i of ALL) sort[i] = !buildable(s, i) ? 0 : get(s.kept, i) > 0 ? get(s.kept, i) : s.terrain[i]!.charCodeAt(0) * 65536 + s.mark[i]!.charCodeAt(0) * 256 + get(s.flood, i) + 16;
  const out: Box[] = [];
  const down = new Int32Array(CELLS);
  for (let size = Infinity; size > 0;) {
    // How far down each sort goes on from a cell.
    for (let i = CELLS - 1; i >= 0; i -= 1) down[i] = sort[i] === 0 ? 0 : i + WIDE < CELLS && sort[i + WIDE] === sort[i] ? get(down, i + WIDE) + 1 : 1;
    let best = 0;
    let found: Box[] = [];
    for (const i of ALL) {
      const k = get(sort, i);
      if (k === 0) continue;
      const field = s.terrain[i] === 'field' && s.kept[i] === 0;
      const [mw, md] = field ? most[p.tenure] as readonly [number, number] : [14, 9];
      let deep = md;
      for (let w = 1; w <= mw && xOf(i) + w <= WIDE; w += 1) {
        if (get(sort, i + w - 1) !== k) break;
        deep = Math.min(deep, get(down, i + w - 1));
        const area = w * deep;
        // Of two alike the squarer is worth more to whoever builds.
        const worth = area * 64 + Math.min(w, deep, 63);
        if (worth > best) { best = worth; found = []; }
        if (worth === best) found.push({ x: xOf(i), y: yOf(i), w, d: deep });
      }
    }
    size = found.length === 0 || best < 4 * 64 ? 0 : best;
    if (size === 0) break;
    for (const b of found) {
      const cells = cellsOf(b);
      if (cells.some((i) => get(sort, i) === 0)) continue;
      out.push(b);
      for (const i of cells) sort[i] = 0;
    }
  }
  return out;
}

const NAMES: Readonly<Record<string, string>> = { b: 'Marsh', j: 'Woodland', a: 'Terraces', d: 'Yard of the closed works', n: 'Railway land', u: 'Square' };

/** The plots with their names, holders and places. */
export function cutPlots(s: Sheet, p: GroundProfile, t: Town, w: Where, boxes: readonly Box[]): Cut {
  const places: Place[] = t.spots.filter((k) => k.cells.length > 0).map((k, n) => ({
    site: (w.site + n) as SiteId, key: k.key, name: k.name, kind: k.kind, folk: k.folk, mark: k.mark, ...boxOf(k.cells), cells: k.cells.map((i) => ({ x: xOf(i), y: yOf(i) })), why: k.why,
  }));
  const fields = (w.site + places.length) as SiteId;
  const box = boxOf(ALL);
  places.push({ site: fields, key: 'fields', name: { small: 'Family fields', cooperative: 'Co-operative fields', estate: 'Estate land' }[p.tenure], kind: 'farm', folk: p.tenure === 'estate' ? 'landless' : 'growers', mark: ' ', ...box, cells: [], why: { small: 'Divided among the children in every generation.', cooperative: 'Worked together in large pieces.', estate: 'One owner, and those who worked it had none.' }[p.tenure] });
  // Whose week a building changes: those who live nearest. Steps are counted over land and roads, not through water.
  const homes = places.filter((k) => k.kind === 'homes');
  const walks = homes.map((h) => spread(h.cells.map((c) => at(c.x, c.y)), (i) => s.terrain[i] !== 'water'));
  const offs = places.map((k) => (k.cells.length > 0 ? spread(k.cells.map((c) => at(c.x, c.y))) : null));
  const group = (f: Folk | null): GroupId | null => (f === null ? null : w.groups[f] ?? null);
  const wet = spread(ofTerrain(s, 'water', 'canal'));
  const seen = new Map<string, number>();
  const plots = boxes.map((b, n): PlotDef => {
    const cells = cellsOf(b);
    const first = cells[0] as number;
    const m = at(b.x + (b.w >> 1), b.y + (b.d >> 1));
    const [terrain, mark] = [s.terrain[first], s.mark[first] as Mark];
    const nearest = (test: (k: Place) => boolean): Place | null => { let [to, least]: [Place | null, number] = [null, FAR]; places.forEach((k, i) => { const off = offs[i]; if (off && test(k) && get(off, m) < least) { least = get(off, m); to = k; } }); return to; };
    const own = places.find((k) => k.cells.some((c) => c.x === b.x && c.y === b.y));
    const rural = terrain === 'field' || mark === 'a' || mark === 'j' || mark === 'b';
    const place = own ?? (rural ? places[places.length - 1] : nearest((k) => k.kind === 'homes')) ?? places[places.length - 1] as Place;
    const holder: Holder = terrain === 'common' ? { kind: 'commons', group: group('growers') }
      : terrain === 'field' ? (p.tenure === 'small' ? { kind: 'households', group: group('growers') } : p.tenure === 'cooperative' ? { kind: 'cooperative', group: group('growers') } : { kind: 'public', group: null })
      : mark === 'u' && place.folk ? { kind: 'households', group: group(place.folk) } : { kind: 'public', group: null };
    const by = get(wet, m);
    const name = terrain === 'field' ? (s.kept[first] === KEPT.water ? 'Fields by the water' : mark === 'a' ? 'Terraces' : get(s.flood, first) === 1 ? 'Flood fields' : by <= 2 ? 'Water fields' : { small: 'Family strips', cooperative: 'Co-operative field', estate: 'Estate field' }[p.tenure])
      : terrain === 'common' ? 'Village common' : own && mark === ' ' ? own.name : NAMES[mark] ?? (get(s.flood, first) === 1 ? 'Flood land' : 'Open ground');
    const count = (seen.get(name) ?? 0) + 1;
    seen.set(name, count);
    const serves = homes.map((h, i) => ({ g: group(h.folk), off: Math.min(...cells.map((c) => get(walks[i] as Int32Array, c))) })).filter((h) => h.g !== null && h.off <= 6).map((h) => h.g as GroupId);
    return { id: (w.plot + n) as PlotId, key: `${w.ground}.${n}`, name: count === 1 ? name : `${name} ${count}`, ground: w.ground, site: place.site, ...b, holder, serves: [...new Set(serves)].sort((a, z) => a - z), yields: [] };
  });
  return { plots, places, boxes: [...boxes] };
}
/** What a piece of land for homes costs besides the building of it. */
export type Price = 'none' | 'soil' | 'flood' | 'track' | 'smoke' | 'poison' | 'wood';
export interface Option { price: Price; /** The box of four by three cells looked at. */ x: number; y: number; w: number; d: number; /** Steps from the middle of the town. */ away: number }
/** Two places for the same homes, neither of them simply better. */
export interface Dilemma { near: Option; free: Option | null }

/** The nearest room for a block of homes at each price, from the middle of the town. */
export function optionsOf(s: Sheet, t: Town, boxes: readonly Box[]): Option[] {
  const foul = spread(t.foul);
  const best = new Map<Price, Option>();
  for (const b of boxes) for (const [w, d] of [[4, 3], [3, 4]] as const) for (let y = b.y; y + d <= b.y + b.d; y += 1) for (let x = b.x; x + w <= b.x + b.w; x += 1) {
    const away = apart(at(x + (w >> 1), y + (d >> 1)), t.centre);
    // Far off nothing is near any more, and most of the land is far off.
    if (away > 26) continue;
    const share = (test: (i: number) => boolean): boolean => { let n = 0; for (let j = 0; j < d; j += 1) for (let k = 0; k < w; k += 1) if (test(at(x + k, y + j))) n += 1; return n * 2 >= w * d; };
    const price: Price = share((i) => s.kept[i] === KEPT.goods) ? 'track' : share((i) => s.flood[i] === 1) ? 'flood' : share((i) => s.mark[i] === 'd') ? 'poison' : share((i) => get(foul, i) <= 4) ? 'smoke' : share((i) => s.terrain[i] === 'field' && get(s.soil, i) >= 2) ? 'soil' : share((i) => s.mark[i] === 'j') ? 'wood' : 'none';
    const was = best.get(price);
    if (!was || away < was.away) best.set(price, { price, x, y, w, d, away });
  }
  return [...best.values()].sort((a, b) => a.away - b.away || (a.price < b.price ? -1 : 1));
}
/** A ground without one gives nobody anything to argue about. */
export function dilemmasOf(options: readonly Option[]): Dilemma[] {
  // One piece of land is no choice, whatever it costs.
  if (options.length < 2) return [];
  const free = options.find((o) => o.price === 'none') ?? null;
  return options.filter((o) => o.price !== 'none' && (free === null || o.away + 3 <= free.away)).map((near) => ({ near, free }));
}
