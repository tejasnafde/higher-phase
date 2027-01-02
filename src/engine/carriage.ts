// Which stores send to which wants, and by what way (ENGINE.md section 5, T). One good at a time, in whole numbers, over the room that is left.
//
// An arc is a stretch in one direction: 2 x stretch goes from its a to its b, 2 x stretch + 1 comes back. `turn` gives equal places their order, so
// that no answer hangs on a place's number.

export interface Graph {
  /** Places and stretches. */
  N: number;
  E: number;
  a: Int32Array;
  b: Int32Array;
  days: Int32Array;
  /** The arcs that leave place i are arc[first[i]] to arc[first[i + 1]]. */
  first: Int32Array;
  arc: Int32Array;
}

/** An amount that goes one way. */
export interface Way { from: number; to: number; amount: number; days: number; arcs: number[] }

/** Places that fit beside a distance in one key of the queue. */
const PLACES = 1024;

export function graph(N: number, links: readonly (readonly [a: number, b: number, days: number])[]): Graph {
  if (N > PLACES) throw new RangeError('too many places');
  const E = links.length;
  const g: Graph = { N, E, a: new Int32Array(E), b: new Int32Array(E), days: new Int32Array(E), first: new Int32Array(N + 1), arc: new Int32Array(2 * E) };
  links.forEach(([a, b, days], e) => { g.a[e] = a; g.b[e] = b; g.days[e] = days; g.first[a + 1]!++; g.first[b + 1]!++; });
  for (let i = 0; i < N; i++) g.first[i + 1]! += g.first[i]!;
  const next = g.first.slice();
  links.forEach(([a, b], e) => { g.arc[next[a]!++] = 2 * e; g.arc[next[b]!++] = 2 * e + 1; });
  return g;
}

/** Where an arc leads, and where it leaves from. */
export const headOf = (g: Graph, k: number): number => (k & 1 ? g.a[k >> 1]! : g.b[k >> 1]!);
export const tailOf = (g: Graph, k: number): number => headOf(g, k ^ 1);

/**
 * Trips a stretch can make. Each goes out and comes back, so a single track spends two paths on it, and it is counted once though it carries both
 * ways. A trip holds its set for the days out and back and one to load.
 */
export function trips(single: boolean, paths: number, setDays: number, days: number, byCrews: number): number {
  return Math.min(single ? paths >> 1 : paths, Math.floor(setDays / (2 * days + 1)), byCrews);
}

/** How much was worked, for the bench. */
export const count = { searches: 0, late: 0 };

// A queue of whole numbers, least first: distance x PLACES + turn. Working room, never saved.
let heap = new Float64Array(1 << 14), held = 0;
function push(key: number): void {
  if (held === heap.length) { const more = new Float64Array(2 * held); more.set(heap); heap = more; }
  let i = held++;
  while (i > 0) { const p = (i - 1) >> 1; if (heap[p]! <= key) break; heap[i] = heap[p]!; i = p; }
  heap[i] = key;
}
function pop(): number {
  const top = heap[0]!, last = heap[--held]!;
  let i = 0;
  for (;;) {
    let c = 2 * i + 1;
    if (c >= held) break;
    if (c + 1 < held && heap[c + 1]! < heap[c]!) c++;
    if (heap[c]! >= last) break;
    heap[i] = heap[c]!;
    i = c;
  }
  heap[i] = last;
  return top;
}

/** The place at each turn. */
function placesBy(turn: Int32Array, N: number): Int32Array {
  const place = new Int32Array(N);
  for (let i = 0; i < N; i++) place[turn[i]!] = i;
  return place;
}

/**
 * Best coverage: the most that can arrive, and of all ways to do that the fewest tonne-days. Takes from spare, want and room.
 * The flow on a stretch is one signed number, so a later load may turn an earlier one round.
 */
export function best(g: Graph, spare: Float64Array, want: Float64Array, room: Float64Array, turn: Int32Array, out?: Way[]): number {
  const { N, E } = g, place = placesBy(turn, N);
  const flow = new Float64Array(E), rise = new Float64Array(N), d = new Float64Array(N);
  const next = new Int32Array(N), level = new Int32Array(N), queue = new Int32Array(N), back = new Int32Array(N);
  const spare0 = spare.slice(), want0 = want.slice();
  const along = (k: number) => (k & 1 ? -flow[k >> 1]! : flow[k >> 1]!);
  const left = (k: number) => { const x = along(k); return x < 0 ? -x : room[k]! - x; };
  const price = (k: number) => (along(k) < 0 ? -g.days[k >> 1]! : g.days[k >> 1]!);
  let moved = 0;
  for (;;) {
    count.searches++;
    held = 0;
    for (let i = 0; i < N; i++) if (spare[i]! > 0) { d[i] = 0 - rise[i]!; push(d[i]! * PLACES + turn[i]!); } else d[i] = Infinity;
    while (held > 0) {
      const top = pop(), far = Math.floor(top / PLACES), u = place[top - far * PLACES]!;
      if (far > d[u]!) continue;
      for (let q = g.first[u]!; q < g.first[u + 1]!; q++) {
        const k = g.arc[q]!;
        if (left(k) <= 0) continue;
        const v = headOf(g, k), to = far + price(k) + rise[u]! - rise[v]!;
        if (to < d[v]!) { d[v] = to; push(to * PLACES + turn[v]!); }
      }
    }
    // In true days: only the wants at the least distance are served in this go.
    let least = Infinity;
    for (let i = 0; i < N; i++) if (want[i]! > 0 && d[i]! < Infinity) least = Math.min(least, d[i]! + rise[i]!);
    if (least === Infinity) break;
    for (let i = 0; i < N; i++) rise[i] = Math.min(d[i]! + rise[i]!, least);
    // Fill every shortest way: breadth first for the levels, then depth first.
    for (;;) {
      level.fill(-1);
      let head = 0, tail = 0, hit = false;
      for (let j = 0; j < N; j++) { const i = place[j]!; if (spare[i]! > 0 && rise[i] === 0) { level[i] = 0; queue[tail++] = i; } }
      while (head < tail) {
        const u = queue[head++]!;
        if (want[u]! > 0 && rise[u] === least) hit = true;
        for (let q = g.first[u]!; q < g.first[u + 1]!; q++) {
          const k = g.arc[q]!, v = headOf(g, k);
          if (level[v]! < 0 && left(k) > 0 && rise[v] === rise[u]! + price(k)) { level[v] = level[u]! + 1; queue[tail++] = v; }
        }
      }
      if (!hit) break;
      for (let i = 0; i < N; i++) next[i] = g.first[i]!;
      for (let j = 0; j < N; j++) {
        const s = place[j]!;
        if (level[s] !== 0) continue;
        let u = s;
        while (spare[s]! > 0) {
          if (want[u]! > 0 && rise[u] === least) {
            let can = Math.min(spare[s]!, want[u]!);
            for (let v = u; v !== s; v = tailOf(g, back[v]!)) can = Math.min(can, left(back[v]!));
            spare[s]! -= can; want[u]! -= can; moved += can;
            for (let v = u; v !== s; v = tailOf(g, back[v]!)) { const k = back[v]!; flow[k >> 1]! += k & 1 ? -can : can; }
            u = s;
            continue;
          }
          let went = false;
          for (; next[u]! < g.first[u + 1]!; next[u]!++) {
            const k = g.arc[next[u]!]!, v = headOf(g, k);
            if (level[v] === level[u]! + 1 && left(k) > 0 && rise[v] === rise[u]! + price(k)) { back[v] = k; u = v; went = true; break; }
          }
          if (went) continue;
          if (u === s) break;
          u = tailOf(g, back[u]!);
          next[u]!++;
        }
      }
    }
  }
  // Take the room, and name the loads: walk the flow from each store until nothing is left of it.
  for (let e = 0; e < E; e++) if (flow[e]! !== 0) room[2 * e + (flow[e]! < 0 ? 1 : 0)]! -= Math.abs(flow[e]!);
  if (!out) return moved;
  const got = new Float64Array(N);
  for (let i = 0; i < N; i++) { got[i] = want0[i]! - want[i]!; next[i] = g.first[i]!; }
  for (let j = 0; j < N; j++) {
    const s = place[j]!;
    let sent = spare0[s]! - spare[s]!;
    while (sent > 0) {
      let u = s, can = sent, days = 0;
      while (got[u]! <= 0) {
        while (along(g.arc[next[u]!]!) <= 0) next[u]!++;
        const k = g.arc[next[u]!]!;
        can = Math.min(can, along(k));
        days += g.days[k >> 1]!;
        u = headOf(g, k);
        back[u] = k;
      }
      can = Math.min(can, got[u]!);
      got[u]! -= can;
      sent -= can;
      const arcs: number[] = [];
      for (let v = u; v !== s; v = tailOf(g, back[v]!)) { const k = back[v]!; arcs.push(k); flow[k >> 1]! += k & 1 ? can : -can; }
      out.push({ from: s, to: u, amount: can, days, arcs: arcs.reverse() });
    }
  }
  return moved;
}

/** The cheaper way: each search serves every want it reaches from the store its branch hangs on. Searches repeat until nothing moves, without a limit. */
export function near(g: Graph, spare: Float64Array, want: Float64Array, room: Float64Array, turn: Int32Array, out?: Way[]): number {
  const { N } = g, place = placesBy(turn, N), d = new Int32Array(N), by = new Int32Array(N);
  let moved = 0;
  for (;;) {
    count.searches++;
    held = 0;
    let did = false;
    for (let i = 0; i < N; i++) { by[i] = -1; if (spare[i]! > 0) { d[i] = 0; push(turn[i]!); } else d[i] = 2e9; }
    while (held > 0) {
      const top = pop(), far = Math.floor(top / PLACES), u = place[top - far * PLACES]!;
      if (far > d[u]!) continue;
      if (want[u]! > 0) {
        let can = want[u]!, v = u;
        while (by[v]! >= 0) { can = Math.min(can, room[by[v]!]!); v = tailOf(g, by[v]!); }
        can = Math.min(can, spare[v]!);
        if (can > 0) {
          spare[v]! -= can; want[u]! -= can; moved += can; did = true;
          const arcs: number[] | null = out ? [] : null;
          for (let x = u; by[x]! >= 0; x = tailOf(g, by[x]!)) { room[by[x]!]! -= can; arcs?.push(by[x]!); }
          if (arcs) out!.push({ from: v, to: u, amount: can, days: far, arcs: arcs.reverse() });
        }
      }
      for (let q = g.first[u]!; q < g.first[u + 1]!; q++) {
        const k = g.arc[q]!;
        if (room[k]! <= 0) continue;
        const v = headOf(g, k), to = far + g.days[k >> 1]!;
        if (to < d[v]!) { d[v] = to; by[v] = k; push(to * PLACES + turn[v]!); }
      }
    }
    if (!did) return moved;
  }
}

/**
 * Shortest ways from one place over arcs with at least `least` room. No farther than `most` days. Fills days (Infinity where
 * none leads) and the arc that came last.
 */
export function reach(g: Graph, from: number, room: Float64Array, least: number, turn: Int32Array, days: Float64Array, by: Int32Array, most = Infinity): void {
  const place = placesBy(turn, g.N);
  days.fill(Infinity); by.fill(-1);
  days[from] = 0;
  held = 0;
  push(turn[from]!);
  while (held > 0) {
    const top = pop(), far = Math.floor(top / PLACES), u = place[top - far * PLACES]!;
    if (far > days[u]!) continue;
    for (let q = g.first[u]!; q < g.first[u + 1]!; q++) {
      const k = g.arc[q]!, v = headOf(g, k), to = far + g.days[k >> 1]!;
      if (to <= most && room[k]! >= least && to < days[v]!) { days[v] = to; by[v] = k; push(to * PLACES + turn[v]!); }
    }
  }
}
/** The arcs of the way that `reach` found to a place, first one first. */
export function wayTo(g: Graph, from: number, to: number, by: Int32Array): number[] {
  const arcs: number[] = [];
  for (let v = to; v !== from; v = tailOf(g, by[v]!)) arcs.push(by[v]!);
  return arcs.reverse();
}

/**
 * What can still arrive in time comes first, each want by its own `due`, counted like the days of the graph, then the most that arrives at all, then the fewest tonne-days.
 * If every load of the best coverage is in time, no other plan can have more in time, and it stands. Only else are stores and wants paired within
 * their time, sent by the shortest ways with room, and the rest covered as before; the better of the two plans is taken. Good, and not exact.
 */
export function timely(g: Graph, spare: Float64Array, want: Float64Array, room: Float64Array, turn: Int32Array, due: ArrayLike<number>, out: Way[] = []): number {
  type Stand = [spare: Float64Array, want: Float64Array, room: Float64Array];
  const copy = (): Stand => [spare.slice(), want.slice(), room.slice()];
  const total = (ways: Way[], worth: (w: Way) => number) => ways.reduce((n, w) => n + worth(w), 0);
  const keep = (ways: Way[], [s, w, r]: Stand) => { spare.set(s); want.set(w); room.set(r); out.push(...ways); return total(ways, (x) => x.amount); };

  const a = copy(), first: Way[] = [];
  best(g, ...a, turn, first);
  if (first.every((w) => w.days <= due[w.to]!)) return keep(first, a);

  count.late++;
  const b = copy(), second: Way[] = [], days = new Float64Array(g.N), by = new Int32Array(g.N);
  let farthest = 0;
  for (let t = 0; t < g.N; t++) if (want[t]! > 0) farthest = Math.max(farthest, due[t]!);
  for (;;) {
    const pairs: [number, number, number][] = [];
    for (let s = 0; s < g.N; s++) {
      if (b[0][s]! <= 0) continue;
      reach(g, s, b[2], 1, turn, days, by, farthest);
      for (let t = 0; t < g.N; t++) if (b[1][t]! > 0 && days[t]! <= due[t]!) pairs.push([s, t, days[t]!]);
    }
    if (pairs.length === 0) break;
    // Pair stores with wants as if each pair had a stretch of its own, and then send what really has room.
    const direct = new Float64Array(2 * pairs.length), match: Way[] = [], searches = count.searches;
    pairs.forEach(([s, t], e) => { direct[2 * e] = Math.min(b[0][s]!, b[1][t]!); });
    best(graph(g.N, pairs), b[0].slice(), b[1].slice(), direct, turn, match);
    count.searches = searches;
    let did = false;
    for (const m of match) {
      for (let need = m.amount; need > 0;) {
        reach(g, m.from, b[2], 1, turn, days, by, due[m.to]!);
        if (days[m.to] === Infinity) break;
        const arcs = wayTo(g, m.from, m.to, by), can = arcs.reduce((n, k) => Math.min(n, b[2][k]!), need);
        for (const k of arcs) b[2][k]! -= can;
        b[0][m.from]! -= can; b[1][m.to]! -= can;
        need -= can;
        did = true;
        second.push({ from: m.from, to: m.to, amount: can, days: days[m.to]!, arcs });
      }
    }
    if (!did) break;
  }
  best(g, ...b, turn, second);
  // In time, then in all, then the fewest days.
  const worth = (w: Way[]) => [total(w, (x) => (x.days <= due[x.to]! ? x.amount : 0)), total(w, (x) => x.amount), -total(w, (x) => x.days * x.amount)];
  const x = worth(first), y = worth(second), i = x.findIndex((n, j) => n !== y[j]);
  return i >= 0 && y[i]! > x[i]! ? keep(second, b) : keep(first, a);
}
