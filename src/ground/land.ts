// The land before anybody came: how high it lies, where the water runs, where
// it comes in a bad year, what the soil is worth, and what grows by itself.
// Water is not drawn on the land; it looks for its way over it.
import { swell, type Dice } from './dice';
import type { GroundProfile } from './profiles';
import { ALL, apart, at, DEEP, FAR, get, grow, isEdge, ofTerrain, route, spread, step, WAYS, where, WIDE, xOf, yOf, type Sheet } from './sheet';

/** Something that runs across the land, cell after cell. */
export interface Course { kind: 'river' | 'channel' | 'creek' | 'canal' | 'stream' | 'line' | 'road' | 'lane'; cells: number[]; /** Cells it is wide. */ wide: number }

/** An edge of the ground: 0 east, 1 south, 2 west, 3 north. */
export type Side = 0 | 1 | 2 | 3;
/** Cells from an edge, and along it. */
export const fromSide = (i: number, side: Side): number => [WIDE - 1 - xOf(i), DEEP - 1 - yOf(i), xOf(i), yOf(i)][side] as number;
const along = (i: number, side: Side): number => (side % 2 === 0 ? yOf(i) : xOf(i));
const lengthOf = (side: Side): number => (side % 2 === 0 ? DEEP : WIDE);
export const across = (side: Side): Side => ((side + 2) % 4) as Side;
/** The cells of an edge, its corners left out by `clear` cells. */
export const edgeOf = (side: Side, clear = 0): number[] => where((i) => fromSide(i, side) === 0 && along(i, side) >= clear && along(i, side) < lengthOf(side) - clear);

/** Decimetres in a hundred metres over which nobody builds or ploughs in rows. */
export const STEEP = 100;

export interface Lay { courses: Course[]; /** Where the sea is, or null. */ sea: Side | null; /** The side from which the land falls. */ high: Side }

export function shape(s: Sheet, p: GroundProfile, d: Dice): Lay {
  const seed = d.below(1 << 30);
  const n = (i: number, wide: number, most: number, k = 0): number => (swell(xOf(i), yOf(i), wide, seed + k) * most) >> 10;
  const lay: Lay = { courses: [], sea: null, high: d.of([3, 3, 1, 2, 0] as const) };
  const { height } = s;

  // ---------------------------------------------------------------- height
  if (p.water === 'coast' || p.water === 'delta') {
    lay.sea = p.water === 'delta' ? d.of([1, 1, 0, 2] as const) : p.strip ? d.of([1, 3] as const) : d.of([0, 1, 2, 3] as const);
    lay.high = across(lay.sea);
    const long = lay.sea % 2 === 0;
    const [base, reach] = p.water === 'delta' ? [1, 4] : long ? [4, 9] : [2, 6];
    for (const i of ALL) {
      const shore = base + ((swell(along(i, lay.sea), 0, 11, seed + 1) * reach) >> 10) + ((swell(along(i, lay.sea), 0, 4, seed + 2) * 3) >> 10);
      const up = fromSide(i, lay.sea) - shore;
      // The lagoon on the far side of a strip of coral, which is no more than what the waves have thrown up.
      const back = p.strip ? p.strip + ((swell(along(i, lay.sea), 0, 10, seed + 6) * 6) >> 10) - 3 : FAR;
      if (up > back) { height[i] = -6 - Math.min(up - back, 6) * 3; continue; }
      const plain = (long ? 12 : 11) + ((swell(along(i, lay.sea), 0, 9, seed + 3) * 9) >> 10);
      if (up <= 0) height[i] = up * 12 - 8;
      else if (p.terrain === 'hills' && up > plain) height[i] = plain * 5 + (up - plain) * (70 + n(i, 6, 110)) + n(i, 4, 90, 5);
      else height[i] = p.water === 'delta' ? 8 + n(i, 9, 14) : up * 4 + n(i, 10, 26);
    }
  } else if (p.terrain === 'valley') {
    for (const i of ALL) {
      const [x, y] = [xOf(i), yOf(i)];
      const axis = 11 + ((swell(x, 0, 14, seed) * 10) >> 10);
      const off = Math.abs(y - axis);
      const floor = 4 + ((swell(x, y > axis ? 1 : 0, 9, seed + 4) * 4) >> 10);
      height[i] = off <= floor ? off * 7 + n(i, 5, 8) : floor * 7 + Math.min(off - floor, 4) * 72 + Math.max(0, off - floor - 4) * (230 + n(i, 7, 160)) + n(i, 4, 60, 3);
    }
  } else {
    const [wide, most] = p.terrain === 'rolling' ? [14, 330] : [13, 26];
    for (const i of ALL) height[i] = 20 + fromSide(i, across(lay.high)) * (p.terrain === 'rolling' ? 3 : 1) + n(i, wide, most) + n(i, 6, most >> 3, 9);
  }

  // ---------------------------------------------------------------- water
  const level = (i: number): number => Math.max(0, height[i] as number);
  /** Water goes down, and where the land is even any small thing turns it. */
  const flow = (i: number): number => 3 + (level(i) >> 2) + n(i, 5, 46, 11) + n(i, 11, 40, 12);
  /** On level land a river swings from side to side of its own accord. How far a cell lies off the line it keeps to, as a cost. */
  const swing = (from: Side): ((i: number) => number) => {
    const across1 = lengthOf(from);
    const [mid, by] = [(across1 >> 1) - 5 + n(at(1, 1), 3, 11, 61), Math.floor(across1 / 3)];
    return (i) => {
      const t = fromSide(i, from);
      const to = p.terrain === 'valley' ? 11 + ((swell(t, 0, 14, seed) * 10) >> 10) + ((swell(t, 0, 5, seed + 62) * 7) >> 10) - 3 : mid - (by >> 1) + ((swell(t, 0, 8, seed + 63) * by) >> 10);
      return Math.min(60, Math.abs(along(i, from) - to) * 9);
    };
  };
  const wet = (cells: readonly number[], deep = -4): void => { for (const i of cells) { s.terrain[i] = 'water'; height[i] = Math.min(height[i] as number, deep); } };
  /** Makes a course as many cells wide as it should be. */
  const widen = (cells: readonly number[], wide: number): number[] => {
    const out = new Set(cells);
    if (wide >= 2) for (const i of cells) for (const way of wide === 2 ? [0, 1] : WAYS) { const k = step(i, way); if (k >= 0) out.add(k); }
    return [...out].sort((a, b) => a - b);
  };
  /** The land beside a river lies low, on one bank further out than on the other. */
  const carve = (cells: readonly number[], rise: number): void => {
    const off = spread(cells);
    for (const i of ALL) { const o = get(off, i); if (o > 0 && o < 14) height[i] = Math.min(height[i] as number, o * o * (1 + n(i, 9, rise, 15)) + o * 5); }
  };
  if (lay.sea !== null) {
    const { sea } = lay;
    const shore = where((i) => (height[i] as number) < 0);
    // What lies low behind the shore and is not reached by the sea is only low land.
    const reached = spread([...edgeOf(sea), ...(p.strip ? edgeOf(across(sea)) : [])].filter((i) => (height[i] as number) < 0), (i) => (height[i] as number) < 0);
    for (const i of shore) if (get(reached, i) === FAR) height[i] = 3; else s.terrain[i] = 'water';
  }
  if (p.water === 'river') {
    const from: Side = p.terrain === 'valley' ? 2 : d.of([2, 2, 3] as const);
    const bend = swing(from);
    const cells = route(edgeOf(from, 7), (i) => fromSide(i, across(from)) === 0 && along(i, from) >= 6 && along(i, from) < lengthOf(from) - 6, (i) => flow(i) + bend(i), 2);
    const wide = p.river ?? 2;
    if (p.terrain !== 'valley') carve(cells, 4);
    wet(widen(cells, wide));
    lay.courses.push({ kind: 'river', cells, wide });
  } else if (p.water === 'delta' && lay.sea !== null) {
    const { sea } = lay;
    const isSea = (i: number): boolean => s.terrain[i] === 'water' && (height[i] as number) <= -8;
    const seaWas = new Set(where(isSea));
    const bend = swing(lay.high);
    const main = route(edgeOf(lay.high, 14), (i) => seaWas.has(i), (i) => flow(i) + bend(i), 2);
    wet(widen(main, 2));
    lay.courses.push({ kind: 'river', cells: main, wide: 2 });
    const many = d.span(2, 3);
    for (let k = 0; k < many; k += 1) {
      const start = main[Math.floor((main.length * (18 + k * 17 + d.below(9))) / 100)] as number;
      const others = spread(ofTerrain(s, 'water'));
      const side = (sea + (k % 2 === 0 ? 1 : 3)) % 4 as Side;
      const goal = (i: number): boolean => apart(i, main[main.length - 1] as number) > 10 && (seaWas.has(i) || (fromSide(i, side) === 0 && fromSide(i, sea) < lengthOf(side) * 0.75));
      const cells = route([start], goal, (i) => flow(i) + (get(others, i) < 5 ? (5 - get(others, i)) * 14 : 0), 2);
      if (cells.length < 6) continue;
      wet(cells);
      lay.courses.push({ kind: 'channel', cells, wide: 1 });
    }
    // Every flood leaves its silt beside the channel first. So the banks are the high ground here, and the land between two channels a bowl.
    const off = spread(ofTerrain(s, 'water').filter((i) => !seaWas.has(i)));
    for (const i of ALL) if (s.terrain[i] !== 'water') height[i] = get(off, i) <= 2 && n(i, 5, 100, 21) > 22 ? 22 + n(i, 7, 8) : Math.max(4, 15 - get(off, i) * 2 + n(i, 7, 6));
  } else if (p.water === 'canal') {
    // The canal keeps to the high side, so that water runs from it to every field by its own weight.
    const { high } = lay;
    const depth = lengthOf(((high + 1) % 4) as Side);
    const [near, far] = [Math.floor(depth / 9), Math.floor(depth / 4)];
    const ends = ((high + 1) % 4) as Side;
    const main = route(edgeOf(ends).filter((i) => fromSide(i, high) >= near && fromSide(i, high) <= far), (i) => fromSide(i, across(ends)) === 0 && fromSide(i, high) >= near && fromSide(i, high) <= far, (i) => 12 + Math.max(0, near - fromSide(i, high), fromSide(i, high) - far) * 30 - (n(i, 12, 9, 31)), 40);
    for (const i of main) s.terrain[i] = 'canal';
    lay.courses.push({ kind: 'canal', cells: main, wide: 1 });
    const gap = d.span(13, 16);
    for (let t = d.span(4, 9); t < lengthOf(high) - 3; t += gap) {
      const head = main.find((i) => along(i, high) === t);
      if (head === undefined) continue;
      const long = depth - far - d.span(2, 9);
      const cells = [head];
      for (let i = step(head, across(high)); i >= 0 && cells.length < long; i = step(i, across(high))) { if (s.terrain[i] === 'canal') { cells.length = 1; continue; } cells.push(i); }
      for (const i of cells) s.terrain[i] = 'canal';
      lay.courses.push({ kind: 'canal', cells, wide: 1 });
    }
  } else if (p.water === 'none') {
    // No river, but the rains run off somewhere. That is the best soil and the worst place for a house, and there the dam was thrown up.
    const from: Side = d.of([2, 3] as const);
    const cells = route(edgeOf(from, 5), (i) => fromSide(i, across(from)) === 0 && along(i, from) > 3 && along(i, from) < lengthOf(from) - 4, flow, 2);
    carve(cells, 4);
    lay.courses.push({ kind: 'stream', cells, wide: 1 });
    const dam = Math.floor((cells.length * d.span(32, 66)) / 100);
    const pond = new Set<number>();
    for (const i of cells.slice(dam - 4, dam)) { pond.add(i); for (const way of WAYS) { const k = step(i, way); if (k >= 0) pond.add(k); } }
    wet([...pond]);
  }
  if (p.water === 'coast' && p.settlement.density >= 30 && lay.sea !== null) {
    // The tide goes up a creek, and nobody ever paid for the mud beside it.
    const { sea } = lay;
    const mouth = d.of(where((i) => s.terrain[i] === 'water' && along(i, sea) > 5 && along(i, sea) < lengthOf(sea) - 6 && WAYS.some((w) => { const k = step(i, w); return k >= 0 && s.terrain[k] !== 'water'; })));
    const deep = fromSide(mouth, sea) + d.span(11, 15);
    const cells = route([mouth], (i) => fromSide(i, sea) >= deep, (i) => flow(i) + (isEdge(i) ? 200 : 0), 1);
    wet(cells);
    lay.courses.push({ kind: 'creek', cells, wide: 1 });
  }

  // ---------------------------------------------------------------- flood, slope, soil, wild growth
  const water = spread(ofTerrain(s, 'water'));
  const stream = spread(lay.courses.filter((c) => c.kind === 'stream').flatMap((c) => c.cells));
  const creek = spread(lay.courses.filter((c) => c.kind === 'creek').flatMap((c) => c.cells));
  const canal = spread(ofTerrain(s, 'canal'));
  for (const i of ALL) {
    if (s.terrain[i] === 'water') continue;
    const h = height[i] as number;
    let most = 0;
    for (const way of WAYS) { const k = step(i, way); if (k >= 0 && s.terrain[k] !== 'water') most = Math.max(most, Math.abs((height[k] as number) - h)); }
    s.slope[i] = most;
    const [w, st, c] = [get(water, i), get(stream, i), get(canal, i)];
    s.flood[i] = (p.water === 'delta' ? h < 13 : p.water === 'coast' ? (w <= 3 && h < 16) || get(creek, i) <= 2 : p.terrain === 'valley' ? w <= 2 && h < 14 : (w <= 4 && h < 34) || (st <= 1 && h < 22)) ? 1 : 0;
    const rich = n(i, 8, 100, 41);
    s.soil[i] = most > STEEP ? 0
      // In a desert the water goes as far as the ditches can carry it, and there the green ends.
      : p.climate === 'desert' ? (p.water === 'canal' ? (c <= 5 ? 3 : 0) : st <= 1 || w <= 1 ? 1 : 0)
      : p.water === 'canal' ? (c <= 6 ? 3 : 2)
      : p.water === 'delta' ? (lay.sea !== null && fromSide(i, lay.sea) < 7 ? 1 : 3)
      : p.climate === 'polar' ? 0
      : p.climate === 'cold' ? (w <= 5 && rich > 40 ? 2 : rich > 72 ? 1 : 0)
      : p.climate === 'savanna' ? (st <= 2 ? 3 : rich > 52 ? 2 : 1)
      : p.climate === 'highland' ? (p.terrain === 'valley' ? (w <= 5 ? 3 : most > 60 ? 2 : 1) : st <= 2 ? 3 : rich > 44 ? 2 : 1)
      : p.climate === 'temperate' ? (w <= 6 ? 3 : rich > 30 ? 2 : 1)
      : p.climate === 'rainforest' ? (w <= 3 ? 2 : rich > 70 ? 1 : 0)
      : p.terrain === 'hills' ? (most > 40 ? 1 : 3)
      : rich > 50 ? 2 : 1;
    const wild = n(i, 7, 100, 51);
    const dry = s.flood[i] === 0;
    s.mark[i] = p.climate === 'cold' ? (h < 38 && w > 2 && wild < 44 ? 'b' : wild > 42 ? 'j' : ' ')
      // The ground is frozen to a great depth, and where it lies low its top turns to mire every summer.
      : p.climate === 'polar' ? (h < 70 && w > 1 && wild < 50 ? 'b' : ' ')
      : p.climate === 'desert' ? ' '
      : p.terrain === 'hills' ? (p.climate !== 'dry' && (most > 40 || (h > 110)) ? 'j' : ' ')
      : p.terrain === 'valley' ? ' '
      : p.climate === 'temperate' ? (dry && wild > 66 ? 'j' : ' ')
      : p.climate === 'savanna' ? (dry && wild > 66 ? 'j' : ' ')
      : p.climate === 'rainforest' ? (h < 26 && w > 1 && wild < 30 ? 'b' : wild > 34 ? 'j' : ' ')
      // Coconuts everywhere, and in the middle the pit where taro stands in its sweet water.
      : p.strip ? (wild > 40 ? 'j' : ' ')
      : p.water === 'delta' ? (lay.sea !== null && fromSide(i, lay.sea) < 9 && w <= 2 && wild > 40 ? 'b' : h < 7 && wild > 52 ? 'b' : ' ')
      : get(creek, i) <= 2 ? 'b' : ' ';
    if (s.mark[i] === 'b') { s.flood[i] = 1; s.soil[i] = Math.min(1, s.soil[i] as number); }
  }
  if (p.water === 'canal') {
    // Below the canal the ground has drunk for a hundred years, and salt has come up where it lies lowest.
    const low = where((i) => get(canal, i) >= 2 && get(canal, i) <= 4 && !isEdge(i)).sort((a, b) => (height[a] as number) - (height[b] as number) || a - b)[0];
    if (low !== undefined) for (const i of grow([low], d.span(26, 40), (k) => (s.terrain[k] === 'open' ? (height[k] as number) * 3 + apart(k, low) * 6 : null))) { s.mark[i] = 'b'; s.flood[i] = 1; s.soil[i] = 0; height[i] = (height[i] as number) - 4; }
  }
  return lay;
}
