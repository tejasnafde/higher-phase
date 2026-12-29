// The town and why it lies as it does. It began where a river could be
// crossed, a ship could lie or a shaft was sunk. The railway took the gentle
// line past it, and the town grew to its station. The works took track and
// water. Those who could choose went upwind and uphill. Those who could not
// got what was left: the flood land, the slope, the side of the track, the
// smoke. Nobody drew it so; it is what players find, and what they repair.
import type { SiteKind } from '../shared/scenario';
import { mix, type Dice } from './dice';
import { across, edgeOf, fromSide, STEEP, type Course, type Lay, type Side } from './land';
import type { GroundProfile } from './profiles';
import { ALL, apart, at, CELLS, cellsOf, DEEP, get, grow, inside, atEdge, isEdge, leastOf, middleOf, ofTerrain, placeBox, spread, where, WIDE, xOf, yOf, type Box, type Mark, type Sheet } from './sheet';
import { isSea, pave, railway } from './ways';

/** Who lives or works somewhere, for a scenario to say which of its groups that is. */
export type Folk = 'growers' | 'landless' | 'townspeople' | 'comfortable' | 'poor' | 'workers' | 'railway';

/** A quarter, a works, a village: a place with a name and a reason to be where it is. */
export interface Spot {
  key: string;
  name: string;
  kind: SiteKind;
  mark: Mark;
  folk: Folk | null;
  cells: number[];
  /** Why it is here, in one sentence for the map. */
  why: string;
}

export interface Station { /** The cell in its middle. */ mid: number; /** 0 when the line runs east and west there, 1 when north and south. */ run: 0 | 1; cells: number[] }
export interface Town { lay: Lay; centre: number; station: Station | null; line: Course | null; spots: Spot[]; halls: number[]; /** Halls, tips and pits: smoke, poison and ground that may sink. */ foul: number[] }

/** Numbers of the pieces of land that are kept whole. */
export const KEPT = { goods: 1, water: 2, road: 3, ruin: 4, landing: 5 } as const;

/** Something about this ground does not come out; it is made again from another seed. */
export class Unfit extends Error {}

export function settle(s: Sheet, p: GroundProfile, d: Dice, lay: Lay): Town {
  const { terrain, mark, flood, slope, height, soil, kept } = s;
  const salt = d.below(1 << 30);
  const chance = (i: number, most: number): number => mix(i, salt) % most;
  const { began } = p.settlement;
  const [windX, windY] = p.wind;
  /** How far a cell lies upwind of another. */
  const upwind = (i: number, of: number): number => -((xOf(i) - xOf(of)) * windX + (yOf(i) - yOf(of)) * windY);
  const free = (i: number): boolean => terrain[i] === 'open' && get(kept, i) === 0 && (mark[i] === ' ' || mark[i] === 'j' || mark[i] === 'b');
  const firm = (i: number): boolean => free(i) && get(flood, i) === 0 && get(slope, i) < STEEP;
  const water = spread(ofTerrain(s, 'water'));
  const wet = spread(ofTerrain(s, 'water', 'canal'));
  const river = spread(lay.courses.filter((c) => c.kind === 'river' || c.kind === 'channel').flatMap((c) => c.cells));
  const sea = lay.sea === null ? null : spread(where((i) => isSea(s, i)));
  const middle = (i: number): number => { const [x, y] = [Math.abs(xOf(i) - (WIDE >> 1)), Math.abs(yOf(i) - (DEEP >> 1))]; return Math.max(0, x - 5) * 3 + Math.max(0, y - 3) * 4; };
  const wayIn = (i: number): boolean => xOf(i) >= 8 && xOf(i) < WIDE - 8 && yOf(i) >= 6 && yOf(i) < DEEP - 6;
  const best = (test: (i: number) => boolean, score: (i: number) => number): number => {
    let [to, least] = [-1, Infinity];
    for (const i of ALL) if (test(i)) { const v = score(i); if (v < least) { least = v; to = i; } }
    return to;
  };
  const roomRound = (i: number, by: number): number => {
    let n = 0;
    for (let y = -by; y <= by; y += 1) for (let x = -by; x <= by; x += 1) { const [cx, cy] = [xOf(i) + x, yOf(i) + y]; if (inside(cx, cy) && firm(at(cx, cy))) n += 1; }
    return n;
  };
  const spots: Spot[] = [];
  let halls: number[] = [];

  // ---------------------------------------------------------------- where it began
  let centre = -1;
  if (began === 'crossing') {
    centre = p.water === 'canal'
      // A mound above the plain where the tracks of the villages meet.
      ? best((i) => wayIn(i) && firm(i) && get(wet, i) >= 3, (i) => middle(i) * 2 - get(height, i) + chance(i, 8))
      // The bank that stays dry, close to where the water is narrow.
      : best((i) => wayIn(i) && firm(i) && get(river, i) >= 2 && roomRound(i, 2) >= 12, (i) => get(river, i) * 9 + middle(i) - roomRound(i, 3) + chance(i, 9));
  } else if (began === 'harbour' && sea) {
    // A bay: land on three sides of the water, so that a ship lies still.
    const shelter = (i: number): number => { let n = 0; for (let y = -6; y <= 6; y += 1) for (let x = -6; x <= 6; x += 1) { const [cx, cy] = [xOf(i) + x, yOf(i) + y]; if (inside(cx, cy) && !isSea(s, at(cx, cy))) n += 1; } return n; };
    centre = best((i) => wayIn(i) && free(i) && get(slope, i) < 40 && get(sea, i) >= 2 && get(sea, i) <= 5, (i) => -shelter(i) + middle(i) + get(flood, i) * 12 + chance(i, 14));
  }
  if (centre < 0 && (began === 'crossing' || began === 'harbour')) throw new Unfit('nowhere to begin');

  // ---------------------------------------------------------------- the railway and its station
  let line: Course | null = null;
  let station: Station | null = null;
  if (p.rail) {
    const course = lay.courses.find((c) => c.kind === 'river' || c.kind === 'stream' || c.kind === 'canal');
    const head = course?.cells[0];
    const along: Side = lay.sea !== null ? (((lay.sea + 1) % 4) as Side) : p.terrain === 'valley' ? 2
      : head !== undefined && d.odds(72) ? ([0, 1, 2, 3] as const).find((k) => fromSide(head, k) === 0) ?? 2 : d.of([2, 2, 3] as const);
    line = railway(s, edgeOf(along, 5), (i) => fromSide(i, across(along)) === 0 && !edgeOf(along, 0).includes(i) && (along % 2 === 0 ? yOf(i) > 4 && yOf(i) < DEEP - 5 : xOf(i) > 6 && xOf(i) < WIDE - 7), centre >= 0 ? spread([centre]) : null);
    if (!line) throw new Unfit('no way for the line');
    lay.courses.push(line);
    station = halt(line.cells);
    if (!station) throw new Unfit('nowhere for a station');
  }
  /** The best straight piece of the line for a station: near the town, dry, with room beside it. */
  function halt(cells: readonly number[]): Station | null {
    let to: Station | null = null;
    let least = Infinity;
    for (let k = 1; k + 11 < cells.length; k += 1) {
      const run = cells.slice(k, k + 11);
      const [a, b] = [run[0] as number, run[10] as number];
      if (apart(a, b) !== 10 || (xOf(a) !== xOf(b) && yOf(a) !== yOf(b))) continue;
      if (run.some((i) => get(river, i) === 0 || get(water, i) <= 0 || (terrain[i] !== 'line'))) continue;
      const mid = run[5] as number;
      const score = (centre >= 0 ? apart(mid, centre) * 6 : middle(mid) * 2) - roomRound(mid, 4) + run.reduce((n, i) => n + get(flood, i) * 4 + (get(water, i) <= 1 ? 12 : 0), 0);
      if (score < least) { least = score; to = { mid, run: yOf(a) === yOf(b) ? 0 : 1, cells: run }; }
    }
    return to;
  }
  const rails = spread(ofTerrain(s, 'line'));
  const bounded = (i: number): number | null => (free(i) && get(slope, i) < STEEP ? 0 : null);

  /** Puts something on a rectangle of land. */
  const take = (b: Box, letter: 'built' | 'yard' | 'open', sign: Mark, keep = 0): number[] => { const cells = cellsOf(b); for (const i of cells) { terrain[i] = letter; mark[i] = sign; kept[i] = keep; } return cells; };

  // ---------------------------------------------------------------- the works, when the town was built for them
  const { industry } = p;
  const nearTo = industry.beside;
  const hallsFor = (from: number | null): Box | null => placeBox(industry.halls.w, industry.halls.d, (i) => (bounded(i) === null ? null : get(flood, i) * (nearTo === 'both' || nearTo === 'water' ? 6 : 24) + Math.floor(get(slope, i) / 4) + (nearTo === 'road' ? (3 - get(soil, i)) * 8 : 0)), (b) => {
    const m = middleOf(b);
    if (atEdge(b)) return null;
    const pull = (nearTo === 'line' || nearTo === 'both' ? leastOf(b, rails) * 10 : 0) + (nearTo === 'water' || nearTo === 'both' ? leastOf(b, water) * 10 : 0);
    if (from === null) return pull + (station ? Math.max(0, apart(m, station.mid) - 7) * 5 + Math.max(0, 5 - apart(m, station.mid)) * 9 : middle(m)) + chance(m, 12);
    const off = apart(m, from);
    return pull + Math.max(0, 8 - off) * 9 + Math.max(0, off - 12) * 4 + Math.max(0, upwind(m, from)) * (nearTo === 'road' ? -1 : 2) + chance(m, 12);
  });
  const buildWorks = (from: number | null): void => {
    const b = hallsFor(from);
    if (!b) throw new Unfit('no room for the works');
    halls = take(b, 'built', 'm');
    const by = spread(halls);
    const yard = placeBox(industry.yard.w, industry.yard.d, (i) => (bounded(i) === null ? null : get(by, i) * 5 + get(rails, i) * (nearTo === 'water' ? 0 : 3) + (nearTo === 'water' || nearTo === 'both' ? get(water, i) * 3 : 0)), (y) => (leastOf(y, by) === 1 ? 0 : 60));
    if (!yard) throw new Unfit('no yard for the works');
    const ground = take(yard, 'yard', ' ');
    spots.push({ key: 'works', name: industry.name, kind: 'works', mark: 'm', folk: 'workers', cells: [...halls, ...ground], why: { line: 'It was put where a train can stand.', water: 'It was put where a boat can lie and water is at hand.', both: 'It was put between the track and the water, for it needs both.', road: 'It was given good fields, for it needs clean air and much water.' }[nearTo] });
    const m = middleOf(b);
    if (industry.tip) {
      const t = placeBox(industry.tip.w, industry.tip.d, (i) => (bounded(i) === null ? null : get(by, i) * 6 + upwind(i, m) * 2 - get(flood, i) * 10 + (centre >= 0 ? Math.max(0, 6 - apart(i, centre)) * 8 : 0)));
      if (t) spots.push({ key: 'tip', name: 'Tip', kind: 'restoration', mark: 't', folk: null, cells: take(t, 'open', 't'), why: 'What the works had no use for was thrown on the nearest low land.' });
    }
    if (industry.pit) {
      const q = placeBox(industry.pit.w, industry.pit.d, (i) => (terrain[i] === 'open' && mark[i] !== 't' && (p.terrain === 'valley' || get(slope, i) < STEEP) ? get(by, i) * 3 + (get(water, i) < 3 ? 30 : 0) + (p.terrain === 'valley' ? (get(slope, i) > 50 ? 0 : 30) : 0) : null), (y) => Math.max(0, 5 - leastOf(y, by)) * 6 + Math.max(0, 3 - leastOf(y, rails)) * 20 + (centre >= 0 ? Math.max(0, 9 - apart(middleOf(y), centre)) * 8 : 0));
      if (q) spots.push({ key: 'pit', name: 'Open pit', kind: 'mine', mark: 'q', folk: null, cells: take(q, 'open', 'q'), why: 'The seam comes near the surface here.' });
    }
  };
  if (began === 'works') {
    buildWorks(null);
    const m = halls[halls.length >> 1] as number;
    centre = best((i) => wayIn(i) && firm(i) && roomRound(i, 3) >= 24, (i) => Math.abs(apart(i, m) - 9) * 4 - upwind(i, m) * 2 + Math.abs(apart(i, station?.mid ?? m) - 5) * 2 + chance(i, 8));
  } else if (began === 'railway' && station) {
    const { mid, run } = station;
    const sides = [2, -2].map((o) => (run === 0 ? at(xOf(mid), yOf(mid) + o) : at(xOf(mid) + o, yOf(mid)))).filter((i) => firm(i));
    centre = sides.sort((a, b) => roomRound(b, 4) - roomRound(a, 4) || a - b)[0] ?? -1;
  }
  if (centre < 0) throw new Unfit('nowhere to live');
  const home = spread([centre]);

  // ---------------------------------------------------------------- land that the railway kept
  if (station) {
    const { run, mid } = station;
    let goods: Box | null = null;
    for (const [long, deep] of [[12, 4], [10, 4], [10, 3], [9, 3]] as const) {
      goods = placeBox(long, deep, (i) => (bounded(i) === null ? null : get(flood, i) * 5 + Math.floor(get(slope, i) / 6)), (b) => {
        if ((run === 0) !== (b.w === long)) return null;
        // One long side lies along the rails.
        const side = (o: number): boolean => Array.from({ length: long }, (_, k) => (run === 0 ? [b.x + k, o < 0 ? b.y - 1 : b.y + b.d] : [o < 0 ? b.x - 1 : b.x + b.w, b.y + k]) as [number, number]).every(([x, y]) => inside(x, y) && terrain[at(x, y)] === 'line');
        if (!side(-1) && !side(1)) return null;
        const m = middleOf(b);
        return apart(m, mid) * 5 + Math.max(0, 4 - leastOf(b, home)) * 20 - apart(m, centre);
      });
      if (goods) break;
    }
    if (!goods) throw new Unfit('no land beside the track');
    spots.push({ key: 'goodsLand', name: 'Railway land', kind: 'store', mark: 'n', folk: 'railway', cells: take(goods, 'open', 'n', KEPT.goods), why: 'The railway took more than it used. It is the only level ground with a track beside it.' });
  }

  // ---------------------------------------------------------------- roads out, and the works of a town that was there before them
  terrain[centre] = 'road';
  mark[centre] = ' ';
  if (station) { const near = spread([station.mid]); pave(s, lay, [centre], (i) => get(near, i) === 1, 'road', 14); }
  const sides = ([0, 1, 2, 3] as const).filter((k) => k !== lay.sea);
  for (const side of sides) {
    const open = edgeOf(side, side % 2 === 0 ? 5 : 8).filter((i) => !isSea(s, i) && terrain[i] !== 'water' && terrain[i] !== 'line');
    const ends = new Set(open);
    // Over the wall of a valley goes a mule track and no road.
    if (p.terrain === 'valley' && side % 2 === 1) continue;
    pave(s, lay, [centre], (i) => ends.has(i), 'road', 16);
  }
  if (began !== 'works') buildWorks(centre);
  const roads = spread(ofTerrain(s, 'road'));

  // ---------------------------------------------------------------- pieces of land that stayed whole, each for its own reason
  if (industry.ruin) {
    const { w, d: deep } = industry.ruin;
    const b = placeBox(w, deep, (i) => (bounded(i) === null ? null : get(flood, i) * 12), (r) => Math.max(0, leastOf(r, roads) - 1) * 12 + leastOf(r, rails) * 3 + Math.max(0, 5 - leastOf(r, home)) * 9 + Math.max(0, leastOf(r, home) - 9) * 5 + chance(middleOf(r), 10));
    if (b) {
      const cells = take(b, 'yard', 'd', KEPT.ruin);
      spots.push({ key: 'ruin', name: 'Closed works', kind: 'works', mark: 'd', folk: 'workers', cells, why: 'It was shut when it no longer paid. The halls were sold for scrap and the ground was fenced.' });
    }
  }
  /** The first size of a list for which there is room. */
  const room = (sizes: readonly (readonly [number, number])[], score: (i: number) => number | null, whole: (b: Box) => number | null): Box | null => { for (const [w, deep] of sizes) { const b = placeBox(w, deep, score, whole); if (b) return b; } return null; };
  const byWater = room([[7, 5], [6, 5], [5, 4]], (i) => (bounded(i) === null ? null : (mark[i] === 'b' ? 0 : 2) + get(soil, i)), (b) => (leastOf(b, wet) <= 2 ? Math.max(0, 7 - apart(middleOf(b), centre)) * 7 + Math.max(0, apart(middleOf(b), centre) - 13) * 2 + Math.max(0, leastOf(b, roads) - 2) * 3 + chance(middleOf(b), 16) : null));
  if (!byWater) throw new Unfit('no room by the water');
  for (const i of cellsOf(byWater)) kept[i] = KEPT.water;
  if (p.climate === 'polar') {
    // Everything here comes by sea in two months of the year, so a second beach was always kept clear for the boats.
    const beach = room([[8, 4], [4, 8], [7, 3], [3, 7], [6, 3], [3, 6]], (i) => bounded(i), (b) => (leastOf(b, wet) <= 2 ? Math.max(0, apart(middleOf(b), centre) - 6) * 3 + chance(middleOf(b), 9) : null));
    if (!beach) throw new Unfit('no second beach');
    for (const i of cellsOf(beach)) kept[i] = KEPT.landing;
  }
  // The larger the town, the further out its last free ground.
  const out = 9 + Math.floor(p.settlement.density / 4);
  const byRoad = room([[7, 5], [6, 4], [5, 4]], (i) => (bounded(i) === null ? null : get(flood, i) * 30 + get(soil, i) * 4 + Math.floor(get(slope, i) / 4)), (b) => (leastOf(b, roads) <= 1 && !atEdge(b) ? Math.max(0, out - apart(middleOf(b), centre)) * 9 + Math.max(0, apart(middleOf(b), centre) - out - 6) * 2 + chance(middleOf(b), 16) : null));
  if (!byRoad) throw new Unfit('no room by the road');
  for (const i of cellsOf(byRoad)) kept[i] = KEPT.road;

  // ---------------------------------------------------------------- the quarters
  const works = spread(halls);
  const spoilt = [...halls, ...spotCells(spots, 'tip'), ...spotCells(spots, 'pit')];
  const foul = spread(spoilt);
  const [shares, all] = [p.settlement.shares, Math.floor((CELLS * p.settlement.density) / 100)];
  const passable = (i: number): boolean => terrain[i] === 'road' || terrain[i] === 'line' || terrain[i] === 'canal';
  const quarter = (from: readonly number[], many: number, sign: Mark, of: Omit<Spot, 'cells' | 'mark'>, score: (i: number) => number | null, least = 1): number[] => {
    if (many < 2) return [];
    const cells = grow(from, many, (i) => (free(i) && !isEdge(i) ? score(i) : null), passable);
    if (cells.length < least) return [];
    for (const i of cells) { terrain[i] = 'built'; mark[i] = sign; }
    // Every quarter has a square or a yard where nothing was built.
    const own = new Set(cells);
    for (let n = 0; n < Math.max(1, Math.floor(cells.length / 26)); n += 1) {
      const room = placeBox(2, 2, (i) => (own.has(i) && terrain[i] === 'built' ? 0 : null), (b) => chance(at(b.x, b.y), 40));
      if (!room || cells.length < 9) break;
      for (const i of cellsOf(room)) { terrain[i] = 'open'; mark[i] = 'u'; }
      // Not two of them side by side.
      for (const i of cells) if (apart(i, middleOf(room)) <= 5) own.delete(i);
    }
    if (cells.length > 0) spots.push({ ...of, mark: sign, cells });
    return cells;
  };
  const core = Math.min(34, Math.max(7, Math.floor(all / 7)));
  const oldName = { crossing: 'Old town', harbour: 'Harbour town', railway: 'Station town', works: 'First camp' }[began];
  const oldWhy = { crossing: p.water === 'canal' ? 'The tracks of the villages met on the high ground.' : 'The bank is dry here and the water narrow enough to cross.', harbour: 'A ship lies still in the bay.', railway: 'There was nothing here before the train stopped.', works: 'It was pegged out in a week for the first shift.' }[began];
  const old = quarter([centre], core, 'o', { key: 'oldTown', name: oldName, kind: 'homes', folk: 'townspeople', why: oldWhy }, (i) => get(home, i) * 6 + get(flood, i) * 40 + Math.floor(get(slope, i) / 3) + chance(i, 7));

  // Those with a choice are asked before the town has filled up, and take the high side out of the smoke.
  const many = (share: number): number => Math.floor((all * share) / 100);
  const wish = (i: number): number => 90 + get(home, i) * 4 - upwind(i, halls[0] ?? centre) * 2 - upwind(i, centre) * 3 - Math.min(60, Math.floor(get(height, i) / 3)) + Math.max(0, 9 - get(foul, i)) * 9 + Math.max(0, 5 - get(rails, i)) * 6 + get(flood, i) * 90 + Math.floor(get(slope, i) / 5);
  const from = best((i) => firm(i) && !isEdge(i) && get(home, i) >= 5 && get(home, i) <= 12 && roomRound(i, 2) >= 14, (i) => wish(i) + chance(i, 8));
  if (from >= 0) quarter([from], many(shares.choice), 'g', { key: 'hill', name: p.climate === 'temperate' || p.climate === 'cold' ? 'Villa quarter' : 'Garden quarter', kind: 'homes', folk: 'comfortable', why: 'Upwind of the works and above the water. Those who gave the orders lived here.' }, (i) => (get(slope, i) < STEEP ? wish(i) + apart(i, from) * 8 : null));

  if (shares.company > 0) {
    const m = halls[0] as number;
    const row = best((i) => firm(i) && !isEdge(i) && get(works, i) >= 2 && roomRound(i, 2) >= 12, (i) => get(works, i) * 6 + get(home, i) * 3 + Math.max(0, -upwind(i, m)) * 3 + chance(i, 8));
    if (row >= 0) quarter([row], many(shares.company), 'e', { key: 'rows', name: 'Company rows', kind: 'homes', folk: 'workers', why: 'The company built them all alike, within sound of the siren.' }, (i) => (get(slope, i) < STEEP ? get(works, i) * 4 + get(home, i) * 3 + get(flood, i) * 40 + apart(i, row) * 3 : null));
  }

  // Homes for those who were given no choice, on the land that nobody wanted. Each piece has its own reason.
  const near = p.settlement.apart ? (i: number): boolean => get(home, i) >= 11 && get(home, i) <= 26 : (i: number): boolean => get(home, i) >= 3 && get(home, i) <= 17 + (p.settlement.density >> 2);
  type Reason = { key: string; names: readonly string[]; why: string; odds: number; is: (i: number) => boolean; score: (i: number) => number };
  const reasons: Reason[] = ([
    { key: 'lowTown', names: ['Low town', 'Lower banks', 'Ditch end'], why: 'The water comes in here every bad year, so no rent was asked for the ground.', odds: 5, is: (i) => get(flood, i) === 1, score: () => 0 },
    { key: 'trackSide', names: ['Trackside lanes', 'Signal lanes', 'Far side of the track'], why: 'A strip beside the rails that the railway never fenced.', odds: 3, is: (i) => get(rails, i) <= 2, score: (i) => get(rails, i) * 12 },
    { key: 'smokeSide', names: ['Lanes under the smoke', 'Works end', 'Ash lanes'], why: 'Downwind of the works, where nobody else would live.', odds: 4, is: (i) => get(foul, i) <= 5 && upwind(i, halls[halls.length >> 1] as number) < 0, score: (i) => get(foul, i) * 7 },
    { key: 'slopeSide', names: ['Homes on the slope', 'Upper steps', 'Ravine homes'], why: 'Too steep for a street or a pipe, so it was left to those who carry their water.', odds: 6, is: (i) => get(slope, i) >= 45 && get(slope, i) < 240, score: (i) => Math.max(0, 80 - get(slope, i)) },
    // Only where a town is so large that its edge is a day's journey.
    { key: 'busEnd', names: ['End of the bus line', 'Outer blocks', 'Far estate'], why: 'So far out that a part of every wage goes on the fare to it.', odds: p.settlement.density >= 20 ? 4 : 0, is: (i) => p.settlement.density >= 20 && get(home, i) >= 15, score: () => 0 },
  ] as Reason[]).filter((r) => where((i) => free(i) && near(i) && r.is(i)).length >= 12);
  let left = many(shares.none);
  if (p.settlement.apart) {
    const m = halls[halls.length >> 1] as number;
    const seed = best((i) => firm(i) && !isEdge(i) && near(i) && roomRound(i, 3) >= 30, (i) => upwind(i, m) * 3 + upwind(i, centre) * 2 + get(home, i) * 3 + Math.max(0, 4 - get(works, i)) * 20 + chance(i, 12));
    if (seed >= 0) quarter([seed], left, 'p', { key: 'location', name: 'The location', kind: 'homes', folk: 'poor', why: 'The law kept those who dug the coal outside the town, downwind, behind an empty strip with one road.' }, (i) => (near(i) && get(slope, i) < STEEP ? apart(i, seed) * 10 + get(flood, i) * 20 + chance(i, 6) : null));
    left = 0;
  }
  // Up to six pieces, for a large town has many of them; a pocket too small to live in is passed over.
  const shut = new Set<number>();
  const used = new Map<string, number>();
  for (let k = 0, tries = 0; reasons.length > 0 && left >= 4 && k < 6 && tries < 14; tries += 1) {
    let pick = d.below(reasons.reduce((n, r) => n + r.odds, 0));
    const r = reasons.find((q) => (pick -= q.odds) < 0) as Reason;
    const seed = best((i) => free(i) && !isEdge(i) && near(i) && r.is(i) && !shut.has(i), (i) => r.score(i) + get(home, i) * 5 + chance(i, 16));
    const nth = used.get(r.key) ?? 0;
    const name = r.names[nth];
    if (seed < 0 || !name) { reasons.splice(reasons.indexOf(r), 1); continue; }
    const size = left <= 16 ? left : Math.min(left, 60, Math.max(9, Math.floor((left * d.span(42, 60)) / 100)));
    const own = quarter([seed], size, 'p', { key: nth === 0 ? r.key : `${r.key}${nth + 1}`, name, kind: 'homes', folk: 'poor', why: r.why }, (i) => (get(slope, i) < 240 && get(home, i) >= 3 ? (r.is(i) ? 0 : 70) + r.score(i) + apart(i, seed) * 5 + get(home, i) * 2 + chance(i, 9) : null), 4);
    for (const i of ALL) if (apart(i, seed) <= (own.length === 0 ? 2 : 6)) shut.add(i);
    if (own.length === 0) continue;
    left -= own.length;
    used.set(r.key, nth + 1);
    k += 1;
  }

  // The rest of the town, from the old one towards the station and along the roads.
  const rest = all - core - many(shares.choice) - many(shares.none) - many(shares.company) + left;
  const stop = station ? spread([station.mid]) : null;
  quarter([...old, centre, ...(station?.cells ?? [])], Math.max(6, rest), 's', { key: 'newTown', name: station ? 'Town by the station' : 'Town along the road', kind: 'homes', folk: 'townspeople', why: station ? 'When the train came the town turned round and grew to meet it.' : 'It grew along the road, a house at a time.' }, (i) => (get(slope, i) < STEEP ? get(home, i) * 4 + (stop ? get(stop, i) * 3 : 0) + get(roads, i) * 4 + get(flood, i) * 60 + Math.max(0, 3 - get(works, i)) * 12 + chance(i, 9) : null));
  if (station) spots.push({ key: 'station', name: 'Station', kind: 'yard', mark: ' ', folk: 'railway', cells: station.cells, why: 'The line is straight and level here for a whole train.' });
  return { lay, centre, station, line, spots, halls, foul: spoilt };
}
const spotCells = (spots: readonly Spot[], key: string): number[] => spots.find((k) => k.key === key)?.cells ?? [];
