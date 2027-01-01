// node tools/engine-review/second-pass.ts
// Small rule traces, no timing runs. Only grant is the prototype.
// Copy of round.ts:85-100 at 4689b97 to avoid triggering its benchmark on import.
import assert from 'node:assert/strict';
import { check as checkLayout, READS, SENDS, TABLES } from '../engine-measure/layout.ts';
export type Asks = {
  n: number;
  rank: Int32Array;
  units: Float64Array;
  from: Int32Array;
  thing: Int32Array;
  per: Float64Array;
  turn: Int32Array;
};
export function grant(asks: Asks, have: Float64Array, ranks: number, below: Int32Array, got: Float64Array): void {
  const { rank, units, from, thing, per } = asks,
    sum = new Float64Array(have.length),
    share = new Float64Array(asks.n),
    start = new Int32Array(ranks + 1);
  for (let i = 0; i < asks.n; i++) start[rank[i]! + 1]!++;
  for (let r = 0; r < ranks; r++) start[r + 1]! += start[r]!;
  const line = new Int32Array(asks.n), fill = start.slice();
  for (let j = 0; j < asks.n; j++) {
    const i = asks.turn[j]!;
    line[fill[rank[i]!]!++] = i;
  }
  const take = (i: number, n: number) => {
    got[i]! += n;
    for (let q = from[i]!; q < from[i + 1]!; q++) {
      const x = n * per[q]!;
      for (let t = thing[q]!; t >= 0; t = below[t]!) have[t]! -= x;
    }
  };
  for (let pass = 0; pass < 2; pass++) {
    for (let r = 0; r < ranks; r++) {
      const a = start[r]!, b = start[r + 1]!;
      sum.fill(0);
      for (let j = a; j < b; j++) {
        const i = line[j]!, n = units[i]! - got[i]!;
        if (n > 0) {
          for (let q = from[i]!; q < from[i + 1]!; q++) {
            const x = n * per[q]!;
            for (let t = thing[q]!; t >= 0; t = below[t]!) sum[t]! += x;
          }
        }
      }
      for (let t = 0; t < sum.length; t++) {
        sum[t] = sum[t]! > have[t]! ? Math.floor(have[t]! * 1000 / sum[t]!) : 1000; // now the share, from one picture, before anyone takes
      }
      for (let j = a; j < b; j++) {
        const i = line[j]!;
        let s = 1000;
        for (let q = from[i]!; q < from[i + 1]!; q++) {
          for (let t = thing[q]!; t >= 0; t = below[t]!) if (sum[t]! < s) s = sum[t]!;
        }
        share[j] = Math.floor((units[i]! - got[i]!) * s / 1000);
      }
      for (let j = a; j < b; j++) if (share[j]! > 0) take(line[j]!, share[j]!);
      for (let j = a; j < b; j++) {
        const i = line[j]!;
        let n = units[i]! - got[i]!;
        for (let q = from[i]!; n > 0 && q < from[i + 1]!; q++) {
          for (let t = thing[q]!; t >= 0; t = below[t]!) {
            const x = have[t]!;
            if (x < n * per[q]!) n = Math.floor(x / per[q]!);
          }
        }
        if (n > 0) take(i, n);
      }
    }
  }
}

type Claim = [rank: number, units: number, ...inputs: [thing: number, amount: number][]];
function run(stock: number[], claims: Claim[], downstream?: number[]): number[] {
  const rank = [], units = [], from = [0], thing = [], per = [];
  for (const [priority, wanted, ...inputs] of claims) {
    rank.push(priority);
    units.push(wanted);
    for (const [id, amount] of inputs) {
      thing.push(id);
      per.push(amount);
    }
    from.push(thing.length);
  }
  const n = claims.length, got = new Float64Array(n), have = Float64Array.from(stock);
  grant(
    {
      n,
      rank: Int32Array.from(rank),
      units: Float64Array.from(units),
      from: Int32Array.from(from),
      thing: Int32Array.from(thing),
      per: Float64Array.from(per),
      turn: Int32Array.from(claims.keys()),
    },
    have,
    7,
    Int32Array.from(downstream ?? stock.map(() => -1)),
    got,
  );
  assert(have.every((x) => x >= 0));
  return [...got];
}

function check(): void {
  assert.deepEqual(checkLayout(), []);
  const coal = run([58000], [[0, 100, [0, 580]], [5, 58, [0, 1000]]]);
  const river = run([100, 100], [[1, 80, [0, 1]], [1, 80, [1, 1]]], [1, -1]);
  assert.deepEqual(coal, [100, 0]);
  assert.deepEqual(river, [50, 50]);
  console.log('coal, river', coal, river);

  // Rank 0 requests cooling for the sole consumer, a rank 5 mill.
  // The second grant here consumes the generated MWh, not an opening stock.
  const water = run([1], [[0, 1, [0, 1]], [1, 1, [0, 1]]]);
  const mill = run([water[0]!], [[5, 1, [0, 1]]]);
  assert.deepEqual([...water, ...mill], [1, 0, 1]);
  // One worker can run either the generator or a powered clinic.
  // Testing every joint assignment rules out a powered service.
  const joint = [];
  for (const gen of [0, 1]) {
    for (const service of [0, 1]) {
      if (gen + service <= 1 && gen === service) joint.push([gen, service]);
    }
  }
  assert.deepEqual(joint, [[0, 0]]);
  const fallback = run([1], [[0, 1, [0, 1]], [1, 1, [0, 1]], [2, 1, [0, 1]]]);
  assert.deepEqual(fallback, [1, 0, 0]);
  console.log('cooling, drinking, mill', ...water, ...mill, 'shared worker, provisional', fallback, 'joint', joint);

  // A play-time arrival versus the rank 3 traction claim at close.
  const traction = run([1], [[1, 1, [0, 1]], [3, 1, [0, 1]]]);
  assert.deepEqual(traction, [1, 0]);
  assert(SENDS.some(([a, b, c]) => a === 'T' && b === 'S' && c === 'tick'));
  assert(SENDS.some(([a, b, c]) => a === 'T' && b === 'E' && c === 'ask'));
  console.log('clinic and already arrived train, MWh', traction);

  // Fix distinct keyed draws, so the trace makes no assumption about the mixer.
  for (const bids of [[['A', 17], ['B', 42]], [['B', 42], ['A', 17]]] as [string, number][][]) {
    const winner = bids.sort((a, b) => a[1] - b[1])[0]![0];
    assert.equal(winner, 'A');
    const closed = { next: 'open', booked: winner, stock: 10, late: [3] };
    for (const state of [closed, JSON.parse(JSON.stringify(closed)) as typeof closed]) {
      for (const loss of state.late.splice(0)) state.stock -= loss;
      assert.equal(state.stock, 7);
      assert.equal(state.late.length, 0);
    }
  }
  // At 301 a cancellation leaves one slot. An older equal-rank load waits.
  // At 302 a new act takes free room. No second booking follows before 600.
  let bypass = 0;
  for (let round = 0; round < 160; round++) {
    let room = 0;
    const queue = ['old'];
    room++; // cancellation
    if (room) room--; // new act
    if (queue.length && !room) bypass++;
  }
  assert.equal(bypass, 160);
  console.log('same winner A, restored stock 7, possible queue bypasses', bypass);

  // Both matchings deliver two eventually. Compare by total days and by deadline.
  const matchings = [[1, 5], [4, 4]].map((trips) => ({
    days: trips[0]! + trips[1]!,
    onTime: trips.filter((t) => t <= 4).length,
  }));
  assert.deepEqual(matchings, [{ days: 6, onTime: 1 }, { days: 8, onTime: 2 }]);
  console.log('four days left', matchings);

  const cells = Object.fromEntries(TABLES.map(([name, , size]) => [name, size]));
  assert.equal(cells.reported, 315 * (16 + 32 + 3));
  assert(!READS.C.split(' ').includes('stock'));
  assert(!READS.C.split(' ').includes('ground'));
  const cement = 220000 * 60 * 165;
  assert(2_147_483_647 < cement && cement < 2e12);
  console.log('cement kg, possible late rows, capacity', cement, 315 * 16, cells.late / 10);

  // Independent residual service failures, not raw weather frequencies.
  for (const p of [0.001, 0.005, 0.01]) {
    for (const regions of [16, 315]) {
      const clean = (1 - p) ** (4 * regions);
      console.log('p, regions, clean year, at least one in ten', p, regions, clean, 1 - (1 - clean) ** 10);
    }
  }
  const turns = [25, 25, 25, 25];
  console.log(
    'identical annual counts',
    turns,
    'distinct voters if repeated or rotated',
    turns[0],
    turns.reduce((a, b) => a + b),
  );
  // Two unannounced routes. Static prediction costs 20 extra in half of 40 years.
  // The working route is observed only by the answering seat. Across a pair of
  // complementary worlds any fixed calendar gets exactly half wrong.
  let base = 0, wrong = 0;
  for (let year = 0; year < 40; year++) {
    const calendar = year % 2;
    for (const world of [0, 1]) {
      const open = ((year * 7 + Math.floor(year / 3)) % 2) ^ world;
      base += 40 / 2;
      if (calendar !== open) wrong += 20 / 2;
    }
  }
  assert.equal((base + wrong) / base, 1.25);
  console.log('forced reply, fixed/silent, waiting reduction', base, base + wrong, wrong / (base + wrong));
}
check();
