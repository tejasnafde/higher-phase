// The sheet a ground is worked out on: what is known of each cell, how far
// cells lie from things, and the cheapest way from one to another. Whole
// numbers and fixed order throughout.
import type { Terrain } from '../shared/works';

/** Cells from west to east and from north to south. */
export const WIDE = 48;
export const DEEP = 32;
export const CELLS = WIDE * DEEP;

/** The letter of a terrain, the other way round from TERRAIN in shared/works. */
export const LETTER: Readonly<Record<Terrain, string>> = { open: '.', field: 'f', common: 'c', yard: 'y', road: 'r', line: 'l', water: 'w', canal: 'k', built: 'h' };

/**
 * What stands or lies on a cell, more finely than its letter says. One letter each, and a blank where the letter is enough.
 * o old town, s town that grew to the station, g homes of those who had the choice, p homes of those who had none,
 * e the company's rows, v village, m works, d works given up, t tip or tailings, q pit, u open place in a town,
 * n land kept beside the track, j forest, b marsh, a terraced field.
 */
export type Mark = ' ' | 'o' | 's' | 'g' | 'p' | 'e' | 'v' | 'm' | 'd' | 't' | 'q' | 'u' | 'n' | 'j' | 'b' | 'a';

export interface Sheet {
  /** Decimetres above the low water. */
  height: Int32Array;
  terrain: Terrain[];
  mark: Mark[];
  /** 0 bare, 1 thin, 2 fair, 3 good. */
  soil: Uint8Array;
  /** 1 where the water comes in a bad year. */
  flood: Uint8Array;
  /** The most a cell differs from its neighbours, in decimetres. */
  slope: Int32Array;
  /** 0, or the number of a piece of land that is kept whole. */
  kept: Uint8Array;
  /** 0, or 1 where a bridge runs east and west and 2 where it runs north and south. */
  bridge: Uint8Array;
}

export const at = (x: number, y: number): number => y * WIDE + x;
export const xOf = (i: number): number => i % WIDE;
export const yOf = (i: number): number => (i / WIDE) | 0;
export const inside = (x: number, y: number): boolean => x >= 0 && y >= 0 && x < WIDE && y < DEEP;
export const apart = (a: number, b: number): number => Math.abs(xOf(a) - xOf(b)) + Math.abs(yOf(a) - yOf(b));
export const get = (list: ArrayLike<number>, i: number): number => list[i] as number;

const DX = [1, 0, -1, 0] as const;
const DY = [0, 1, 0, -1] as const;
/** The four neighbours of every cell, worked out once. */
const NEXT = new Int32Array(CELLS * 4);
for (let i = 0; i < CELLS; i += 1) for (const way of [0, 1, 2, 3]) {
  const [x, y] = [xOf(i) + (DX[way] as number), yOf(i) + (DY[way] as number)];
  NEXT[i * 4 + way] = inside(x, y) ? at(x, y) : -1;
}
/** The neighbour of a cell to the east, south, west or north, or -1 off the edge. */
export const step = (i: number, way: number): number => NEXT[i * 4 + way] as number;
export const WAYS = [0, 1, 2, 3] as const;
/** All cells, in the order of the rows. */
export const ALL: readonly number[] = Array.from({ length: CELLS }, (_, i) => i);
export const isEdge = (i: number): boolean => { const [x, y] = [xOf(i), yOf(i)]; return x === 0 || y === 0 || x === WIDE - 1 || y === DEEP - 1; };

export function emptySheet(): Sheet {
  return {
    height: new Int32Array(CELLS), terrain: new Array<Terrain>(CELLS).fill('open'), mark: new Array<Mark>(CELLS).fill(' '), soil: new Uint8Array(CELLS).fill(1),
    flood: new Uint8Array(CELLS), slope: new Int32Array(CELLS), kept: new Uint8Array(CELLS), bridge: new Uint8Array(CELLS),
  };
}

export const FAR = 9999;
/** Steps from the nearest of some cells, over cells that may be crossed. */
export function spread(from: Iterable<number>, open?: (i: number) => boolean): Int32Array {
  const out = new Int32Array(CELLS).fill(FAR);
  const queue: number[] = [];
  for (const i of from) if (out[i] !== 0) { out[i] = 0; queue.push(i); }
  for (let q = 0; q < queue.length; q += 1) {
    const i = queue[q] as number;
    for (let way = 0; way < 4; way += 1) {
      const n = step(i, way);
      if (n < 0 || out[n] !== FAR || (open && !open(n))) continue;
      out[n] = get(out, i) + 1;
      queue.push(n);
    }
  }
  return out;
}
export const where = (test: (i: number) => boolean): number[] => ALL.filter(test);
export const ofTerrain = (s: Sheet, ...kinds: readonly Terrain[]): number[] => where((i) => kinds.includes(s.terrain[i] as Terrain));

/** The lowest number first. Cost and place are one whole number, so equals always leave in the same order. */
export class Heap {
  private readonly a: number[] = [];
  get size(): number { return this.a.length; }
  push(v: number): void {
    const { a } = this;
    let i = a.length;
    a.push(v);
    while (i > 0) {
      const up = (i - 1) >> 1;
      if ((a[up] as number) <= v) break;
      a[i] = a[up] as number;
      i = up;
    }
    a[i] = v;
  }
  pop(): number {
    const { a } = this;
    const top = a[0] as number;
    const v = a.pop() as number;
    if (a.length === 0) return top;
    let i = 0;
    for (;;) {
      let k = i * 2 + 1;
      if (k >= a.length) break;
      if (k + 1 < a.length && (a[k + 1] as number) < (a[k] as number)) k += 1;
      if ((a[k] as number) >= v) break;
      a[i] = a[k] as number;
      i = k;
    }
    a[i] = v;
    return top;
  }
}

/**
 * The cheapest way from any of some cells to a goal. `cost` is what it takes to go on to a cell from the one before it, or
 * -1 where nobody can (`was` is the way on which one came to the cell before); `turn` is what a bend costs. An empty list when there is no way.
 */
export function route(from: readonly number[], goal: (i: number) => boolean, cost: (i: number, before: number, way: number, was: number) => number, turn: number): number[] {
  const states = CELLS * 4;
  const best = new Float64Array(states).fill(Infinity);
  const back = new Int32Array(states).fill(-1);
  const heap = new Heap();
  for (const i of from) for (const way of WAYS) { best[i * 4 + way] = 0; heap.push(i * 4 + way); }
  while (heap.size > 0) {
    const top = heap.pop();
    const state = top % states;
    const spent = (top - state) / states;
    if (spent > get(best, state)) continue;
    const i = state >> 2;
    if (goal(i)) {
      const out: number[] = [];
      for (let k = state; k >= 0; k = get(back, k)) if (out[out.length - 1] !== k >> 2) out.push(k >> 2);
      return out.reverse();
    }
    for (const way of WAYS) {
      if (way === ((state & 3) ^ 2)) continue;
      const n = step(i, way);
      if (n < 0) continue;
      const c = cost(n, i, way, state & 3);
      if (c < 0) continue;
      const total = spent + c + (way === (state & 3) ? 0 : turn);
      const next = n * 4 + way;
      if (total >= get(best, next)) continue;
      best[next] = total;
      back[next] = state;
      heap.push(total * states + next);
    }
  }
  return [];
}

/** A rectangle of cells. */
export interface Box { x: number; y: number; w: number; d: number }
export function cellsOf(b: Box): number[] {
  const out: number[] = [];
  for (let y = b.y; y < b.y + b.d; y += 1) for (let x = b.x; x < b.x + b.w; x += 1) out.push(at(x, y));
  return out;
}
/** The nearest any cell of a rectangle comes to something. */
export function leastOf(b: Box, off: Int32Array): number {
  let least = FAR;
  for (let y = b.y; y < b.y + b.d; y += 1) for (let i = at(b.x, y); i < at(b.x, y) + b.w; i += 1) if ((off[i] as number) < least) least = off[i] as number;
  return least;
}
/** Whether a rectangle lies at the edge of the ground. */
export const atEdge = (b: Box): boolean => b.x === 0 || b.y === 0 || b.x + b.w === WIDE || b.y + b.d === DEEP;
export const middleOf = (b: Box): number => at(b.x + (b.w >> 1), b.y + (b.d >> 1));

/** The best place for a rectangle, lying or standing: the lowest score, and of equals the first by rows. A cell that scores null rules a place out. */
export function placeBox(w: number, d: number, score: (i: number) => number | null, whole: (b: Box) => number | null = () => 0): Box | null {
  let best: Box | null = null;
  let least = Infinity;
  const each = new Float64Array(CELLS);
  for (const i of ALL) each[i] = score(i) ?? Infinity;
  for (const [bw, bd] of w === d ? [[w, d] as const] : [[w, d] as const, [d, w] as const]) {
    for (let y = 0; y + bd <= DEEP; y += 1) for (let x = 0; x + bw <= WIDE; x += 1) {
      let total = 0;
      for (let j = 0; j < bd && total < Infinity; j += 1) for (let k = 0; k < bw; k += 1) total += get(each, at(x + k, y + j));
      if (total === Infinity) continue;
      const box = { x, y, w: bw, d: bd };
      const more = whole(box);
      // Taken by the cell, so that a yard and a hall are weighed alike.
      if (more !== null && Math.floor(total / (bw * bd)) + more < least) { least = Math.floor(total / (bw * bd)) + more; best = box; }
    }
  }
  return best;
}

/** Cells taken one after another from some first ones, the cheapest neighbour next. */
export function grow(from: readonly number[], many: number, score: (i: number) => number | null, through: (i: number) => boolean = () => false): number[] {
  const seen = new Uint8Array(CELLS);
  const heap = new Heap();
  const out: number[] = [];
  const offer = (i: number): void => {
    if (get(seen, i) === 1) return;
    seen[i] = 1;
    const v = through(i) ? 0 : score(i);
    if (v !== null) heap.push(Math.max(0, v) * CELLS + i);
  };
  for (const i of from) offer(i);
  while (heap.size > 0 && out.length < many) {
    const i = heap.pop() % CELLS;
    if (!through(i)) out.push(i);
    for (const way of WAYS) { const n = step(i, way); if (n >= 0) offer(n); }
  }
  return out;
}
