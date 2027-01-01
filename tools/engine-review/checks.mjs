// node tools/engine-review/checks.mjs
// Executable counterexamples, not an engine. Assertions describe the design under review.
import assert from 'node:assert/strict';
import { check as layoutCheck, READS, TABLES, words } from '../engine-measure/layout.ts';

function check() {
  assert.deepEqual(layoutCheck(), []);
  // The first pass predates the revised tables. Retain both layout controls.
  const size = Object.fromEntries(TABLES.map(([name, , count]) => [name, count]));
  console.log('tables, cells, with header', TABLES.length, words, words + (size.head ? 0 : 64));
  assert(!READS.Z.split(' ').includes('rule'));
  if (size.head) {
    assert(READS.W.split(' ').includes('choice'));
    assert.equal(size.consignment / 10, 12288);
    assert.equal(size.loss / 3, 315 * 8 * 8);
  } else {
    assert(!READS.W.split(' ').includes('choice'));
    assert.equal(size.consignment / 14, 4096);
    assert.equal(size.cause / 10, 8192);
    console.log('four open rounds of one cause per group', 315 * 8 * 4);
  }

  const full = 1000;
  const lines = 10, run = 500, output = 100;
  const wanted = lines * run;
  const ran = Math.min(full, full, full, 10000 * 1000 / wanted);
  assert.equal(lines * ran * output / full, 1000);
  assert.equal(lines * run * output / full, 500);
  const coal = 58;
  assert.equal(coal * 100 / 58, 100);
  assert.equal(100 * 11 / 10, 110);
  const rig = 1000;
  assert.equal(Math.floor((750 + rig / 5) / full), 0);
  assert.equal(20 * (750 + rig / 5) / full, 19);
  assert.deepEqual([165, 54].map((kg) => 60 * kg), [9900, 3240]);
  const yieldT = 1000 * 4;
  console.log(
    'maize at +1 C without fertiliser, soil 80%, water 100%, will 100%, retained 90%',
    [800, 1000, 650, 926, 1000, 900].reduce((n, x) => n * x / 1000, yieldT),
  );
  assert.equal(1_500_000 + 1_000_000 * 45 / 100, 1_950_000);
  assert.equal(400000 / 20, 20000);
  console.log('heat minutes after +1 C, additive and compound', 300 * 1.6, 300 * 1.06 ** 10);
  assert.equal(1980 * 7 * 2080, 28_828_800);
  assert.equal(1980 * 2080, 4_118_400);

  const days = 90;
  assert.equal(days * 16 % 1000, 440);
  assert(2_000_000 * 365 * 5 > 2 ** 31 - 1);
  assert((2 ** 31 - 1) * (2 ** 21 - 1) < 2 ** 53);
  const unsafe = 1_999_999_999 * 999 * 999 * 999;
  console.log('unstaged M numerator error', BigInt(unsafe) - 1_999_999_999n * 999n ** 3n);
  // Tiny output at a coal station. Charge the exact input each round.
  let floor = 0, carry = 0, rem = 0;
  for (let t = 0; t < 160; t++) {
    floor += Math.floor(101 * 58 / 100);
    rem += 101 * 58;
    carry += Math.floor(rem / 100);
    rem %= 100;
  }
  console.log('coal tonnes floor, carried, hundredths left', floor, carry, rem);
  assert.equal(carry * 100 + rem, 160 * 101 * 58);
  const minutes = 243 - (37 + 44 + 85) / 2;
  console.log('minutes per person, spare per adult', minutes, 240 - minutes / .77);
  // kernel.ts:61 records the oldest deaths but never subtracts them.
  const age = new Int32Array(90);
  const oldest = age[89] = 10000;
  let deaths = 0, fraction = 0;
  for (let a = 89; a >= 0; a--) {
    const n = age[a], x = n * (a < 1 ? 250 : a < 50 ? 20 : a * a >> 2) + fraction;
    const d = Math.floor(x / 10000);
    fraction = x - d * 10000;
    deaths += d;
    if (a < 89) age[a + 1] = n - d + (a === 88 ? age[a + 1] : 0);
  }
  age[0] = 30000;
  assert.equal(age.reduce((a, b) => a + b) - (oldest + age[0] - deaths), 1980);
  console.log('oldest before, counted dead, still in row, expected', oldest, deaths, age[89], oldest - deaths);
  assert.equal(Math.floor(9 / 10), 0);
  assert.equal(100 * 500 * 800 / 1e6, 40);
  assert.equal(10 * 500 * (1000 - 600) / 1e6, 2);
  console.log('fitters', [500, 5000].map((h) => 1000 * 365 * 16 / h * 4 / 1000));
  assert.equal(5000 * 1000 * 1000 * 1000 / 1e9, 5000);
  assert.equal(350 + 10 * 40, 750);
  assert.equal(Math.min(1000, 980 + 80) - 980, 20);

  // Brief 21, lines 145-154. Interpolate from the left of each quarter.
  // Values of methane and haze are fractions of opening emissions.
  let carbon = 0, methane = 500000, haze = 400000, peak = 0, heat = 0;
  const temperatures = [];
  for (let q = 0; q < 160; q++) {
    const y = q / 4;
    const co2 = y < 5
      ? 43 - 21 * y / 5
      : y < 10
      ? 22 - 13 * (y - 5) / 5
      : y < 15
      ? 9 - 9 * (y - 10) / 5
      : -8 * (y - 15) / 25;
    const gas = y < 5
      ? 100 - 35 * y / 5
      : y < 10
      ? 65 - 15 * (y - 5) / 5
      : y < 20
      ? 50 - 5 * (y - 10) / 10
      : 45 - 5 * (y - 20) / 20;
    const smoke = y < 5 ? 100 - 50 * y / 5 : y < 10 ? 50 - 25 * (y - 5) / 5 : y < 20 ? 25 - 15 * (y - 10) / 10 : 10;
    carbon += co2 * 1000 / 4;
    methane += (5000 * gas - methane) / 48;
    haze += (4000 * smoke - haze) / 20;
    heat = 1.5 + (carbon * .45 + methane - 500000 + 400000 - haze) / 1e6;
    peak = Math.max(peak, heat);
    temperatures.push(heat);
  }
  console.log('fast road 2040, peak, 2065, end', temperatures[39], peak, temperatures[139], heat);
  assert(heat < temperatures[139]);

  // One unit on each undirected edge. The X-A stretch is shared.
  // Enumerate all paths of the four-node line, including detours.
  const paths = [
    ['A', 'X', 1, 0b010],
    ['A', 'Y', 2, 0b100],
    ['B', 'X', 2, 0b001],
    ['B', 'Y', 5, 0b111],
  ];
  let best = 0, greedy = 0;
  for (let mask = 0; mask < 16; mask++) {
    const used = new Set();
    let track = 0, count = 0, legal = true;
    for (const [i, [src, dst, , bits]] of paths.entries()) {
      if (mask & (1 << i)) {
        if (used.has(src) || used.has(dst) || (track & bits)) legal = false;
        used.add(src);
        used.add(dst);
        track |= bits;
        count++;
      }
    }
    if (legal) {
      best = Math.max(best, count);
      if (mask & 1) greedy = Math.max(greedy, count);
    }
  }
  assert.deepEqual([greedy, best], [1, 2]);
  console.log('greedy, feasible', greedy, best);
  // A carried ratio can display a full meal count despite a shortfall every turn.
  const credited = [0, 0, 0, 0, 0];
  let rest = 0;
  for (let t = 0; t < credited.length; t++) {
    const numerator = 9999 * 1000 + rest;
    credited[t] = Math.floor(numerator / 10000);
    rest = numerator % 10000;
  }
  assert.deepEqual(credited, [999, 1000, 1000, 1000, 1000]);
  console.log('share with a carried remainder', credited);
}
check();
