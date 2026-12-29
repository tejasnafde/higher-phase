// The proof for docs/research/12: who takes over unpaid housework (homeOwed in src/sim/buildings.ts), as it is today and on one
// flat array of whole numbers. The same flat version is written in Rust, C and Blood under scripts/bench/kernel.
export interface Row { group: number; work: string; process: number | null; def: number; now: number }
export interface Rel { groups: readonly number[]; work: string; process: number | null; shifts: number }
export interface Ask { rows: Row[]; all: Rel[]; room: boolean }

/** The body of homeOwed, word for word but for its types: how much of each row is left over, or could still be handed over. */
export function today({ rows, all: rels, room }: Ask): number[] {
  const all = rels.map((r) => ({ ...r }));
  const at = <T>(a: readonly T[], i: number): T => a[i]!;
  const given = rows.map(() => all.map(() => 0));
  const place = (i: number, want: number, seen: Set<number>): number => {
    const x = at(rows, i);
    let left = want;
    all.forEach((r, k) => {
      if (left <= 0 || seen.has(k) || r.work !== x.work || r.process !== x.process || !r.groups.includes(x.group)) return;
      seen.add(k);
      const free = Math.min(left, r.shifts);
      r.shifts -= free;
      let got = free;
      given.forEach((row, j) => {
        if (got >= left || j === i || at(row, k) === 0) return;
        const moved = place(j, Math.min(left - got, at(row, k)), seen);
        row[k] = at(row, k) - moved;
        got += moved;
      });
      const mine = at(given, i);
      mine[k] = at(mine, k) + got;
      left -= got;
    });
    return want - left;
  };
  const take = (x: Row, want: number): number => {
    let left = want;
    for (let got = left; left > 0 && got > 0; left -= got) got = place(rows.indexOf(x), left, new Set());
    return left;
  };
  const out = rows.map((x) => take(x, Math.max(0, x.def - x.now)));
  return room ? rows.map((x) => x.now - take(x, x.now)) : out;
}

const code = (work: string, process: number | null): number => (work === 'care' ? 0 : 1) + (process === null ? 0 : (process + 1) * 2);
/** Header: rows, reliefs, groups, room, members, most pairs, where the answer begins. Then the inputs, then room to work in. */
export const HEAD = 8;
/** Lays a question out in `m` and gives its length, or 0 when `m` is too small. */
export function lay({ rows, all, room }: Ask, m: Int32Array): number {
  const R = rows.length;
  const K = all.length;
  let G = 0;
  let M = 0;
  for (const x of rows) G = Math.max(G, x.group + 1);
  for (const r of all) { M += r.groups.length; for (const g of r.groups) G = Math.max(G, g + 1); }
  const inputs = HEAD + 3 * R + 2 * G + 2 * K + K + 1 + M;
  if (inputs > m.length) return 0;
  const from = HEAD + 3 * R;
  const till = from + G;
  m.fill(0, from, till + G);
  for (let i = 0; i < R; i += 1) {
    const x = rows[i]!;
    m[HEAD + i] = code(x.work, x.process);
    m[HEAD + R + i] = x.def;
    m[HEAD + 2 * R + i] = x.now;
    // The rows of a group stand together.
    if (m[till + x.group] === 0) m[from + x.group] = i;
    m[till + x.group] = i + 1;
  }
  const key = till + G;
  const list = key + 2 * K;
  let at = 0;
  let E = 0;
  for (let k = 0; k < K; k += 1) {
    const r = all[k]!;
    m[key + k] = code(r.work, r.process);
    m[key + K + k] = r.shifts;
    m[list + k] = at;
    for (const g of r.groups) { m[list + K + 1 + at] = g; at += 1; E += m[till + g]! - m[from + g]!; }
  }
  m[list + K] = at;
  const answer = inputs + (R + 1) + (K + 1) + 4 * E + K;
  if (answer + R > m.length) return 0;
  m[0] = R; m[1] = K; m[2] = G; m[3] = room ? 1 : 0; m[4] = M; m[5] = E; m[6] = answer; m[7] = 0;
  return answer + R;
}

/** The same answer as `today`, worked on the flat array: only the pairs that can meet are looked at. */
export function flat(m: Int32Array): void {
  const R = m[0]!, K = m[1]!, G = m[2]!, room = m[3]!, M = m[4]!, E = m[5]!, answer = m[6]!;
  const key = HEAD, def = key + R, now = def + R, from = now + R, till = from + G;
  const relKey = till + G, shifts = relKey + K, list = shifts + K, member = list + K + 1;
  const rowAt = member + M, relAt = rowAt + R + 1, edgeRow = relAt + K + 1, edgeRel = edgeRow + E, given = edgeRel + E, byRow = given + E, seen = byRow + E;
  m.fill(0, rowAt, answer);
  // Pairs of a relief and a row, by relief and then by row.
  let n = 0;
  for (let k = 0; k < K; k += 1) {
    const first = n;
    m[relAt + k] = n;
    for (let p = m[list + k]!; p < m[list + k + 1]!; p += 1) {
      const g = m[member + p]!;
      for (let i = m[from + g]!; i < m[till + g]!; i += 1) {
        if (m[key + i] !== m[relKey + k]) continue;
        let q = n;
        while (q > first && m[edgeRow + q - 1]! > i) { m[edgeRow + q] = m[edgeRow + q - 1]!; q -= 1; }
        if (q > first && m[edgeRow + q - 1] === i) { for (; q < n; q += 1) m[edgeRow + q] = m[edgeRow + q + 1]!; continue; }
        m[edgeRow + q] = i;
        n += 1;
      }
    }
    for (let e = first; e < n; e += 1) { m[edgeRel + e] = k; m[rowAt + m[edgeRow + e]! + 1]! += 1; }
  }
  m[relAt + K] = n;
  for (let i = 0; i < R; i += 1) m[rowAt + i + 1]! += m[rowAt + i]!;
  for (let e = 0; e < n; e += 1) { const i = m[edgeRow + e]!; m[byRow + m[rowAt + i]!] = e; m[rowAt + i]! += 1; }
  for (let i = R; i > 0; i -= 1) m[rowAt + i] = m[rowAt + i - 1]!;
  m[rowAt] = 0;
  let stamp = 0;
  const place = (i: number, want: number): number => {
    let left = want;
    for (let p = m[rowAt + i]!; p < m[rowAt + i + 1]! && left > 0; p += 1) {
      const e = m[byRow + p]!;
      const k = m[edgeRel + e]!;
      if (m[seen + k] === stamp) continue;
      m[seen + k] = stamp;
      let got = Math.min(left, m[shifts + k]!);
      m[shifts + k]! -= got;
      for (let f = m[relAt + k]!; f < m[relAt + k + 1]! && got < left; f += 1) {
        const j = m[edgeRow + f]!;
        if (j === i || m[given + f] === 0) continue;
        const moved = place(j, Math.min(left - got, m[given + f]!));
        m[given + f]! -= moved;
        got += moved;
      }
      m[given + e]! += got;
      left -= got;
    }
    return want - left;
  };
  const take = (i: number, want: number): number => {
    let left = want;
    for (let got = left; left > 0 && got > 0; left -= got) { stamp += 1; got = place(i, left); }
    return left;
  };
  for (let i = 0; i < R; i += 1) m[answer + i] = take(i, Math.max(0, m[def + i]! - m[now + i]!));
  if (room) for (let i = 0; i < R; i += 1) m[answer + i] = m[now + i]! - take(i, m[now + i]!);
}

/** A version of the kernel with the memory it works in. */
export interface Kernel { m: Int32Array; run: () => void }
export const flatKernel = (): Kernel => { const m = new Int32Array(1 << 22); return { m, run: () => flat(m) }; };
/** `owed(pointer, length)` in WebAssembly; `room` gives the pointer to that many numbers. */
export function wasmKernel(bytes: Uint8Array): Kernel {
  const made = new WebAssembly.Instance(new WebAssembly.Module(bytes as BufferSource), {}).exports as Record<string, CallableFunction> & { memory: WebAssembly.Memory };
  (made['__wasm_call_ctors'] as CallableFunction | undefined)?.();
  const size = 1 << 22;
  const page = 65536;
  // Memory of our own, after whatever the module holds.
  const start = made.memory.grow(Math.ceil((size * 4) / page)) * page;
  const m = new Int32Array(made.memory.buffer, start, size);
  return { m, run: () => { (made['owed'] as CallableFunction)(start, size); } };
}
export function ask(k: Kernel, q: Ask): number[] {
  if (lay(q, k.m) === 0) throw new Error('the kernel has too little room');
  k.run();
  const answer = k.m[6]!;
  return Array.from(k.m.subarray(answer, answer + q.rows.length));
}

/** A made-up question, the same for the same seed. */
export function madeAsk(seed: number): Ask {
  let x = seed * 7919 + 1;
  const pick = (n: number): number => { x = (x * 48271) % 2147483647; return Math.floor(x / 65536) % n; };
  const groups = 3 + pick(20);
  const sorts: [string, number | null][] = [['care', null], ['household', null], ['household', 3], ['household', 8]];
  const rows = Array.from({ length: groups }, (_, g) => sorts.map(([work, process]) => ({ group: g, work, process, def: pick(12), now: pick(9) }))).flat();
  const all = Array.from({ length: 1 + pick(14) }, () => {
    const [work, process] = sorts[pick(4)]!;
    return { work, process, shifts: pick(14), groups: Array.from({ length: groups }, (_, g) => g).filter(() => pick(3) === 0) };
  });
  return { rows, all, room: pick(2) === 1 };
}
