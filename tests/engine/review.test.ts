// Adversarial examples for ENGINE.md. See docs/research/30-engine-step-0-review.md.
import { describe, expect, it } from 'vitest';
import { type Act, playActs } from '../../src/engine/acts';
import { at, col, newBlock, put, SPANS } from '../../src/engine/block';
import { type Evidence, judge, overLimit } from '../../src/engine/goals';
import { asksOf, type Claim, grantAll, type Pair, type Supplies } from '../../src/engine/grant';
import { fullHash } from '../../src/engine/hash';
import { createCampaign } from '../../src/engine/index';
import { PLAY, WORDS } from '../../src/engine/layout';
import { balance, openLedger } from '../../src/engine/post';
import { advance, closing, evidenceOf, opening } from '../../src/engine/round';
import { STANDARD } from '../../src/engine/settings';
import { begin, step } from '../../src/engine/turn';
import { onHand, shut } from '../../src/engine/trip';
import { buildWorld, COAL, FINE_CHIPS, GOODS, GRAIN, MINUTES, STEEL, WATER, WIRE, type WorldData } from '../../src/engine/world';
import { dice } from './dice';
import { charged, promised, reserved, start, stretch, types, yard } from './trial';

interface Case {
  claims: Claim[];
  stock: number[];
  supplies: Supplies;
  river: number[];
  order: number[];
}

function sample(seed: number): Case {
  const d = dice(seed);
  // Three regions. Water at 0 and 1 counts again at 2. Inputs 3 to 8 can be shared across borders.
  const sources = (): Pair[][] => Array.from({ length: 9 }, () =>
    d(5) ? [[3 + d(6), 1 + d(2)], [d(3), d(3)]] : []);
  const claims = Array.from({ length: 3 + d(8) }, (): Claim => ({
    rank: d(3) ? 1 : 5, place: d(3), units: d(9), noon: d(3), evening: d(3),
    takes: [[d(9), 1 + d(2)], [d(9), d(3)]],
  }));
  const order = [...claims.keys()];
  for (let i = order.length - 1; i > 0; i--) {
    const j = d(i + 1);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return { claims, order, stock: Array.from({ length: 9 }, () => d(21)), river: [2, 2, -1, -1, -1, -1, -1, -1, -1], supplies: { many: 3, noon: sources(), evening: sources() } };
}

// Section 4. Count each unit separately against a dense list of bills. A region crosses out
// the day's or night's current source only if that part of a bill came up short (section 13).
function allocation(input: Case): number[] {
  const { claims, order, supplies, river } = input;
  const stock = input.stock.slice(), got = claims.map(() => 0);
  const bill = (pairs: readonly Pair[], units: number) => {
    const cost = stock.map(() => 0);
    if (!units) return cost;
    for (const [origin, amount] of pairs) {
      for (let p = origin; p !== -1; p = river[p]!) {
        if (river[p] === undefined) throw new Error('missing river entry');
        cost[p]! += units * amount;
      }
    }
    return cost;
  };
  const menu = (sources: readonly Pair[][]) => Array.from({ length: 3 }, (_, r) =>
    sources.slice(r * supplies.many, (r + 1) * supplies.many).filter(s => s.length));
  for (let rank = 0; rank <= 6; rank++) {
    const day = menu(supplies.noon), night = menu(supplies.evening);
    let waiting = order.filter(i => claims[i]!.rank === rank && claims[i]!.units);
    while (waiting.length) {
      const bills = waiting.flatMap(i => {
        const c = claims[i]!, r = c.place ?? 0;
        if ((c.noon && !day[r]!.length) || (c.evening && !night[r]!.length)) return [];
        const base = bill(c.takes, 1), a = bill(day[r]![0] ?? [], c.noon ?? 0), b = bill(night[r]![0] ?? [], c.evening ?? 0);
        const cost = base.map((n, j) => n + a[j]! + b[j]!);
        return [{ i, r, cost, a, b, remaining: c.units - got[i]! }];
      });
      const picture = stock.slice();
      const total = stock.map((_, j) => bills.reduce((sum, x) => sum + x.remaining * x.cost[j]!, 0));
      const pay = (i: number, cost: number[]) => {
        cost.forEach((n, j) => { stock[j]! -= n; });
        got[i]!++;
      };
      for (const { i, cost, remaining } of bills) {
        // Is the kth whole unit within the claim's proportional entitlement for every input?
        for (let k = 1; k <= remaining; k++) {
          if (cost.some((n, j) => n && k * total[j]! > remaining * picture[j]!)) break;
          pay(i, cost);
        }
      }
      const changeDay = new Set<number>(), changeNight = new Set<number>();
      waiting = [];
      for (const { i, r, cost, a, b } of bills) {
        while (got[i]! < claims[i]!.units && cost.every((n, j) => n <= stock[j]!)) pay(i, cost);
        if (got[i] === claims[i]!.units) continue;
        const short = cost.map((n, j) => n > stock[j]!);
        if (short.some((v, j) => v && !a[j] && !b[j])) continue;
        if (short.some((v, j) => v && a[j])) changeDay.add(r);
        if (short.some((v, j) => v && b[j])) changeNight.add(r);
        waiting.push(i);
      }
      day.forEach((m, r) => { if (changeDay.has(r)) m.shift(); });
      night.forEach((m, r) => { if (changeNight.has(r)) m.shift(); });
    }
  }
  return [...got, ...stock];
}

function compare(input: Case): boolean {
  const got = new Float64Array(input.claims.length), left = Float64Array.from(input.stock);
  grantAll(asksOf(input.claims, Int32Array.from(input.order)), left, 3, input.supplies, Int32Array.from(input.river), got);
  const actual = [...got, ...left];
  return allocation(input).every((n, j) => n === actual[j]);
}

describe('independent grant', () => {
  it('shares whole units and debits the same resources in 5000 small worlds', () => {
    let failures = 0;
    for (let seed = 1; seed <= 5000; seed++) if (!compare(sample(seed))) failures++;
    expect(failures).toBe(0);
  });

  it('shares two units equally between two claims for three', () => {
    const claims: Claim[] = Array(2).fill({ rank: 1, units: 3, takes: [[0, 1]] });
    expect(compare({ ...sample(1), claims, stock: [2], river: [-1], order: [0, 1] })).toBe(true);
  });

  it('ignores zero demand even when a third claim has no water', () => {
    const claims: Claim[] = [
      { rank: 1, units: 2, takes: [[0, 1]] }, { rank: 1, units: 2, takes: [[0, 1], [1, 0]] },
      { rank: 1, units: 1, takes: [[1, 1]] },
    ];
    expect(compare({ ...sample(2), claims, stock: [2, 0], river: [-1, -1], order: [0, 1, 2] })).toBe(true);
  });

  it('keeps an exact half of ten trillion minutes', () => {
    const claims: Claim[] = Array(2).fill({ rank: 1, units: 1e8, takes: [[0, 100_000]] });
    const got = new Float64Array(2);
    grantAll(asksOf(claims), Float64Array.of(1e13), 1, { many: 0, noon: [], evening: [] }, Int32Array.of(-1), got);
    expect([...got]).toEqual([5e7, 5e7]);
  });
});

function route(): WorldData {
  return {
    key: 'bridge', seats: [{ name: 'West', regions: ['A'] }, { name: 'East', regions: ['B'], control: 'bot' }],
    regions: [{ name: 'A', people: 1, stock: [[STEEL, 1000]] }, { name: 'B', people: 1 }],
    stretches: [stretch('ab', 'A', 'B', 3, { paths: 1 })],
  };
}

const send: Act = { seat: 0, n: 1, parts: [{ type: 'send', from: 'A', to: 'B', good: STEEL, kg: 1000 }] };
const ready: Act = { seat: 0, n: 2, parts: [{ type: 'ready', on: true }] };
const speed: Act = { seat: 0, n: 3, parts: [{ type: 'speed', speed: 4 }] };

describe('reservations and closing', () => {
  it('combines both cooling withdrawals before reserving the water downstream', () => {
    const g = start({
      ...route(), river: [['A', 'B']],
      regions: [
        { ...route().regions[0]!, gives: [[WATER, 1]], noon: [[[WATER, 1]]], evening: [[[WATER, 1, 'B']]] },
        { name: 'B', people: 1, gives: [[WATER, 1]] },
      ],
      stretches: [stretch('ab', 'A', 'B', 3, { trip: { group: 0, minutes: 0, noon: 1, evening: 1 } })],
    });
    opening(g);
    playActs(g, [send]);
    expect([types(g), reserved(g, 'B', WATER)]).toEqual([['refused'], 0]);
  });

  it('refuses a full yard before writing its impossible tonnage or promising the goods', () => {
    const g = start({
      ...route(), regions: [{ name: 'A', people: 1, stock: [[GRAIN, 2e12], [STEEL, 1000]] }, route().regions[1]!],
    });
    opening(g);
    playActs(g, [send]);
    const grain: Act = { seat: 0, n: 2, parts: [{ type: 'send', from: 'A', to: 'B', good: GRAIN, kg: 2e12 }] };
    expect.soft(() => playActs(g, [grain])).not.toThrow();
    expect([types(g), promised(g, 'A', GRAIN), promised(g, 'A', STEEL)]).toEqual([['refused'], 0, 1000]);
  });

  it('can represent the trip limit computed from allowed paths, crews and sets', () => {
    const g = start({ ...route(), stretches: [stretch('ab', 'A', 'B', 1, { sets: 34_000, crews: 34_000, paths: 1_000_001 })] });
    opening(g);
    expect(at(g.block, col('track', 'trips possible'), 0)).toBe(1_000_001);
  });

  it('protects 110 percent of ten trillion minutes without overflowing scale', () => {
    const g = start({
      ...route(), regions: [{ ...route().regions[0]!, people: 200_000_000, gives: [[MINUTES, 12e12]] }, route().regions[1]!],
      stretches: [stretch('ab', 'A', 'B', 3, { trip: { group: 0, minutes: 1, noon: 0, evening: 0 } })],
      works: [{ name: 'clinic', at: 'A', rank: 1, units: 1e8, kind: 0, takes: [[MINUTES, 100_000]] }],
    });
    opening(g);
    advance(g, 600);
    closing(g);
    opening(g);
    playActs(g, [send]);
    expect(reserved(g, 'A', MINUTES)).toBe(1);
  });

  it('keeps a stopped train set occupied through the next opening', () => {
    const g = start({ ...route(), stretches: [stretch('ab', 'A', 'B', 1, { sets: 1 })] });
    opening(g);
    playActs(g, [send]);
    advance(g, 594);
    shut(g, 0, 690);
    advance(g, 600);
    closing(g);
    opening(g);
    // The set cannot work during the first 13 full days. Even ignoring the return it has <= 77 days.
    expect(at(g.block, col('track', 'trips possible'), 0)).toBeLessThanOrEqual(25);
  });

  it('does not spend the last available set twice when the line reopens', () => {
    const g = start({
      ...route(), regions: [{ name: 'A', people: 1, stock: [[STEEL, 3e6]] }, route().regions[1]!],
      stretches: [stretch('ab', 'A', 'B', 10, { sets: 1 })],
    });
    opening(g);
    playActs(g, [send]);
    advance(g, 540);
    shut(g, 0, 1020);
    advance(g, 600);
    closing(g);
    opening(g);
    advance(g, 420);
    // 27 days remain. The stopped trip still needs nine days out and eleven back.
    playActs(g, [{ seat: 0, n: 2, parts: [{ type: 'send', from: 'A', to: 'B', good: STEEL, kg: 2e6 }] }]);
    expect(types(g).at(-1)).toBe('refused');
  });

  it('sends all the fine chips that fit on one train', () => {
    const g = start({
      ...route(), regions: [
        { name: 'A', people: 1, stock: [[FINE_CHIPS, 10_000_000]] },
        { name: 'B', people: 1, needs: [[FINE_CHIPS, 10_000_000]] },
      ],
    });
    opening(g);
    advance(g, 600);
    closing(g);
    expect(yard(g, 'B', FINE_CHIPS)).toBe(10_000_000);
  });

  it('a full yard cannot accept another unit of production', () => {
    const g = start({
      ...route(), regions: [{ name: 'A', people: 1, stock: [[STEEL, 2e12]], gives: [[MINUTES, 1]] }, route().regions[1]!],
      works: [{ name: 'mill', at: 'A', rank: 5, units: 1, kind: 0, takes: [[MINUTES, 1]], makes: [[STEEL, 1]] }],
    });
    opening(g);
    advance(g, 600);
    closing(g);
    expect([yard(g, 'A', STEEL), at(g.block, col('ran', 'line-days run'), 0)]).toEqual([2e12, 0]);
  });

  it('books or refuses at the tick boundary and charges exactly once across the opening', () => {
    for (const tick of [0, 300, 450, 599, 600]) {
      const g = start({
        ...route(), regions: [
          { ...route().regions[0]!, gives: [[MINUTES, 5], [WIRE, 1]], noon: [[[WIRE, 1], [GOODS + COAL, 2, 'B']]] },
          { name: 'B', people: 1, stock: [[COAL, 2]] },
        ],
        stretches: [stretch('ab', 'A', 'B', 3, { trip: { group: 0, minutes: 5, noon: 1, evening: 0 } })],
      });
      opening(g);
      advance(g, tick);
      playActs(g, [send]);
      const goes = tick < 600 ? 1 : 0;
      expect([reserved(g, 'A', MINUTES), reserved(g, 'A', WIRE), promised(g, 'B', COAL)]).toEqual([5 * goes, goes, 2 * goes]);
      advance(g, 600);
      expect([charged(g, 'A', MINUTES), charged(g, 'A', WIRE), yard(g, 'B', COAL)]).toEqual([5 * goes, goes, 2 - 2 * goes]);
      expect(onHand(g)[WIRE]).toBe(1 - goes);
      closing(g);
      opening(g);
      advance(g, 600);
      closing(g);
      expect([yard(g, 'A', STEEL), yard(g, 'B', STEEL), yard(g, 'B', COAL)]).toEqual([1000 * (1 - goes), 1000 * goes, 2 - 2 * goes]);
    }
  });
});

describe('orders and peers', () => {
  it('refuses fractional goods before ranking them', () => {
    const sim = createCampaign(route(), 1);
    expect(sim.step([{ seat: 0, n: 1, parts: [{ type: 'send', from: 'A', to: 'B', kg: 1, good: 0.5 }] }]))
      .toMatchObject([{ type: 'refused' }]);
  });

  it('refuses pledge -1 instead of ranking it as promised and sending it as ordinary', () => {
    const sim = createCampaign(route(), 1);
    expect(sim.step([{ seat: 0, n: 1, parts: [{ type: 'send', from: 'A', to: 'B', good: STEEL, kg: 1, pledge: -1 }] }]))
      .toMatchObject([{ type: 'refused' }]);
  });

  it('does not issue a receipt for a pledge to East when West sends to itself', () => {
    const g = start({
      ...route(), seats: [{ name: 'West', regions: ['A', 'C'] }, { name: 'East', regions: ['B'] }],
      regions: [...route().regions, { name: 'C', people: 1 }], stretches: [stretch('ac', 'A', 'C', 3)],
    });
    opening(g);
    playActs(g, [{ seat: 0, n: 1, parts: [{ type: 'offer', to: 'East', from: 'A', at: 'B', good: STEEL, kg: 1000 }] }]);
    playActs(g, [{ seat: 1, n: 1, parts: [{ type: 'answer', pledge: 0, yes: true }] }]);
    playActs(g, [{ seat: 0, n: 2, parts: [{ type: 'send', from: 'A', to: 'C', good: STEEL, kg: 1000, pledge: 0 }] }]);
    advance(g, 600);
    const arrived = col('pledge', "promised, reserved, sent, arrived, released, in the good's own unit", 3);
    expect([types(g), at(g.block, arrived, 0)]).toEqual([['refused'], 0]);
  });

  it('conflicting copies of one act number cannot make packet order decide the speed', () => {
    const other: Act = { ...speed, parts: [{ type: 'speed', speed: 9 }] };
    const a = createCampaign(route(), 1), b = createCampaign(route(), 1);
    a.step([speed, other]);
    b.step([other, speed]);
    a.step([]);
    b.step([]);
    expect(a.state.tick).toBe(b.state.tick);
  });

  it('reversing region rows preserves the named load pushed off a train', () => {
    const outcomes = [false, true].map(reverse => {
      const regions = [{ name: 'A', people: 1, stock: [[STEEL, 4e6], [GRAIN, 2e6]] as const },
        { name: 'B', people: 1 }, { name: 'C', people: 1 }];
      const g = start({
        ...route(), regions: reverse ? regions.reverse() : regions, zones: ['J'],
        stretches: [stretch('aj', 'A', 'J', 1, { paths: 2 }), stretch('jb', 'J', 'B', 1, { home: 'A' }), stretch('jc', 'J', 'C', 1, { home: 'A' })],
      });
      opening(g);
      for (const [i, to] of ['B', 'C', 'B'].entries()) {
        playActs(g, [{ seat: 0, n: i, parts: [{ type: 'send', from: 'A', to, good: i === 2 ? GRAIN : STEEL, kg: 2e6 }] }]);
      }
      return g.events.find(e => e.type === 'givenBack');
    });
    expect(outcomes[0]).toMatchObject({ to: 'C' });
    expect(outcomes[1]).toEqual(outcomes[0]);
  });

  it('a packet for the old bot cannot act for a newly human seat', () => {
    const sim = createCampaign(route(), 1);
    sim.step([]);
    sim.step([{ seat: 0, n: 1, parts: [{ type: 'control', seat: 'East', control: 'player' }] }]);
    for (let i = 2; i < 150; i++) sim.step([], []);
    sim.step([], [{ ...speed, seat: 1 }]);
    sim.step([], []);
    expect(sim.state.tick).toBe(151);
  });

  it('a bot cannot hand out seats', () => {
    const sim = createCampaign(route(), 1);
    sim.step([ready]);
    sim.step([], [{ seat: 1, n: 1, parts: [{ type: 'control', seat: 'West', control: 'bot' }] }]);
    expect(sim.state.seats[0]!.control).toBe('player');
  });

  it('does not advance on a bot packet one turn late', () => {
    const sim = createCampaign(route(), 1);
    sim.step([]);
    for (let i = 0; i < 150; i++) sim.step([], []);
    const before = sim.hash();
    expect(() => sim.step([], [{ ...speed, seat: 1 }])).toThrow(/bots/);
    expect(sim.hash()).toBe(before);
  });

  it('a save owns the executed commands even if the caller recycles its array', () => {
    const sim = createCampaign(route(), 1);
    sim.step([]);
    const commands = [speed];
    sim.step(commands);
    commands.length = 0;
    const before = sim.hash();
    sim.restore(sim.snapshot());
    expect(sim.hash()).toBe(before);
  });

  it('refuses a bad cell in a correctly sized picture before changing a live world', () => {
    const sim = createCampaign(route(), 1);
    sim.step([]);
    const bytes = sim.snapshot(), before = sim.hash();
    new DataView(bytes.buffer).setInt32(16 + 4 * (col('stock', 'in the yard').low + STEEL), -1, true);
    expect.soft(() => sim.restore(bytes)).toThrow();
    expect(sim.hash()).toBe(before);
  });

  it('cannot replan a recorded turn whose bot list is missing', () => {
    let asked = 0;
    const sim = createCampaign(route(), 1, () => { asked++; return []; });
    sim.step([ready]);
    for (let i = 0; i < 4; i++) sim.step([], []);
    const bytes = sim.snapshot(), tail = bytes.subarray(16 + 4 * WORDS);
    const text = new TextDecoder().decode(tail);
    tail.set(new TextEncoder().encode(text.replace('"bots"', '"lost"')));
    expect.soft(() => sim.restore(bytes)).toThrow();
    expect(asked).toBe(0);
  });

  it('preserves acted across a save on a bot point', () => {
    const sim = createCampaign(route(), 1, () => [{ ...speed, seat: 1 }]);
    sim.step([ready]);
    sim.step([]);
    const before = sim.acted;
    sim.restore(sim.snapshot());
    expect(sim.acted).toEqual(before);
  });

  it('distinguishes two bot pictures that give different next orders from the same live block', () => {
    const sims = [false, true].map(on => {
      const data = { ...route(), seats: [...route().seats, { name: 'South', regions: [] }] };
      const sim = createCampaign(data, 1, (picture, seat) =>
        at(picture, col('seat', 'ready'), 0) ? [{ ...speed, seat }] : []);
      // Neither can skip tick 1 until South is ready. At tick 1 both histories agree again.
      sim.step([{ ...ready, parts: [{ type: 'ready', on }] }]);
      sim.step([ready, { ...ready, seat: 2 }]);
      return sim;
    });
    const hashes = sims.map(sim => sim.hash());
    for (const sim of sims) sim.step([]);
    expect(sims[0]!.acted).not.toEqual(sims[1]!.acted);
    expect(hashes[0]).not.toBe(hashes[1]);
  });

  it('can hand the game to a fresh peer before every kind of turn', () => {
    const world = buildWorld(route());
    const think = () => [{ ...speed, seat: 1 }];
    const host = begin(world, 1, think);
    const peer = createCampaign(route(), 1, think);
    const turns = [[send], [ready], [], [], [], [], [], []];
    for (const [i, acts] of turns.entries()) {
      const resumed = createCampaign(route(), 1, think);
      resumed.restore(peer.snapshot());
      const before = host.game.block.cells.slice();
      const events = step(host, acts);
      expect(peer.step(acts, host.acted)).toEqual(events);
      expect(resumed.step(acts)).toEqual(events);
      expect(resumed.acted).toEqual(host.acted);
      const block = host.game.block, hash = fullHash(block);
      expect([peer.hash(), resumed.hash(), host.hasher.hash(block)]).toEqual([hash, hash, hash]);
      if (i > 0 && i < 6) {
        for (const s of SPANS) if (!PLAY.includes(s.table)) {
          expect(block.cells.subarray(s.from, s.from + s.cells).every((x, k) => x === before[s.from + k]), s.table).toBe(true);
        }
      }
    }
  });
});

function evidence(): Evidence {
  // An empty block has nothing chosen in it, so the marks of a standard game are set here with the rest.
  const e = evidenceOf(newBlock(), 1, 23);
  e.marks = { day: STANDARD.day, gap: STANDARD.gap, missed: STANDARD.missed };
  Object.assign(e.world, { heat: 1_660_000, heatBefore: 1_670_000, free: 63, net: -1, founding: 1, takingPart: 1, living: 100, openingPeople: 100 });
  Object.assign(e.groups[0]!, { adults: 100, adultDays: 9000, minutes: 2_160_000, hadTurn: 10, decided: 1 });
  e.places[0]!.living = 100;
  for (const p of e.past) { p.opening = 500_000; p.ends.fill(500_000); }
  return e;
}

describe('proof', () => {
  const before = { passed: Array<number>(7).fill(7), hungry: 0, restored: 0, apart: 0 };
  it('fails for one missed person in every need, one missing voter, and one minute in a very large trade', () => {
    expect(judge(evidence(), before).won).toBe(true);
    for (let i = 0; i < 8; i++) {
      const e = evidence();
      e.groups[0]!.unserved[i] = 1;
      expect(judge(e, before).won).toBe(false);
    }
    const e = evidence();
    e.groups[0]!.hadTurn--;
    expect(judge(e, before).won).toBe(false);
    expect(overLimit(120 * 9e9, 9e9, 120 * 18e9 + 1, 18e9, 240)).toBe(1);
  });

  it('cannot win without the food record of the only populated group', () => {
    const e = evidence();
    e.groups[0]!.unserved = [];
    expect(judge(e, before).won).toBe(false);
  });

  it('does not reset seven hungry quarters when a different month is missing', () => {
    const e = evidence();
    e.groups[0]!.unserved = [50, 0];
    expect(judge(e, { ...before, hungry: 7 }).lost).toBe('hunger');
  });

  it('cannot prove healing without the year used as a baseline', () => {
    const e = evidence();
    e.past[0]!.ends.pop();
    expect(judge(e, before).won).toBe(false);
  });

  it('compares the fifth year with opening soil when six year ends do not yet exist', () => {
    const e = evidence();
    e.year = 4;
    e.past[0]!.ends = [499_999, 500_000, 500_000, 500_000, 500_000, 0];
    expect(judge(e, before).won).toBe(false);
  });

  it('rejudges December if the old standing already had its bit set', () => {
    const e = evidence();
    const old = judge(e, before);
    e.groups[0]!.unserved[2] = 1;
    const v = judge(e, old.standing);
    expect([v.won, v.standing.passed[1]]).toEqual([false, 7]);
  });
});

it('uses the first hungry month as the food deadline in the transport search', () => {
  const g = start({
    ...route(), ration: 1, regions: [
      { name: 'A', people: 0, stock: [[GRAIN, 3]] }, { name: 'D', people: 0, stock: [[GRAIN, 3]] },
      { name: 'B', people: 1 }, { name: 'C', people: 1 },
    ],
    stretches: [stretch('ab', 'A', 'B', 1), stretch('ac', 'A', 'C', 29), stretch('db', 'D', 'B', 29), stretch('dc', 'D', 'C', 31)],
  });
  opening(g);
  advance(g, 200);
  expect(at(g.block, col('unserved', 'persons without food in month 1, 2, 3'), 24)).toBe(0);
});

it('orders hand work by actual shortfall after rank one', () => {
  const outcomes = [1, 2].map(units => {
    const g = start({
      ...route(), regions: [{ name: 'A', people: 1, gives: [[MINUTES, 1]] }, route().regions[1]!],
      works: [
        { name: 'clinic', at: 'A', kind: 0, units, rank: 1, noon: 1 },
        { name: 'kitchen', at: 'A', kind: 1, units: 3 - units, rank: 1, noon: 1 },
        { name: 'care', instead: 'clinic', at: 'A', kind: 2, rank: 2, units: 0, takes: [[MINUTES, 1]] },
        { name: 'meals', instead: 'kitchen', at: 'A', kind: 3, rank: 2, units: 0, takes: [[MINUTES, 1]] },
      ],
    });
    opening(g);
    advance(g, 600);
    closing(g);
    return at(g.block, col('ran', 'line-days run'), 2);
  });
  expect(outcomes).toEqual([0, 1]);
});

it('detects one lost kg when ledger totals exceed the safe range but each field fits', () => {
  const block = newBlock();
  const site = col('project', 'goods brought', 1);
  for (let i = 0; i < 2300; i++) put(block, site, i, 2e12);
  openLedger(block);
  const flows = 'opened, made, used, eaten, spoiled, lost, salvaged, on the way';
  put(block, col('ledger', flows, 1), STEEL, 4_600_000_000_000_000);
  put(block, col('ledger', flows, 2), STEEL, 4_599_999_999_999_999);
  expect(() => balance(block, 0, 'Prove')).toThrow();
});

it('distinguishes moving one kg between adjacent yards at small and large stocks', () => {
  const g = start(route());
  const stock = col('stock', 'in the yard');
  const hashes = new Set<number>();
  for (const n of [0, 1, 2, 999_999_999, 1e9, 1e9 + 1, 2 ** 31 - 1, 2 ** 31, 2e12 - 1, 2e12]) {
    put(g.block, stock, STEEL, n);
    put(g.block, stock, 16 + STEEL, 2e12 - n);
    hashes.add(fullHash(g.block));
  }
  expect(hashes.size).toBe(10);
});

it('gives the slot to the waiting want when the bridge reopens at 301', () => {
  const g = start({
    ...route(), regions: [
      { name: 'A', people: 1, stock: [[STEEL, 4e6]] }, { name: 'B', people: 1, needs: [[STEEL, 2e6]] }, { name: 'C', people: 1 },
    ],
    stretches: [...route().stretches, stretch('bc', 'B', 'C', 1)],
  });
  opening(g);
  advance(g, 40);
  shut(g, 0, 301);
  advance(g, 302);
  playActs(g, [{ seat: 0, n: 1, parts: [{ type: 'send', from: 'A', to: 'C', good: STEEL, kg: 2e6 }] }]);
  advance(g, 600);
  expect([yard(g, 'B', STEEL), yard(g, 'C', STEEL)]).toEqual([2e6, 0]);
});

it('matches the independent answer where halves are exact and costs are positive', () => {
  for (let seed = 1; seed <= 5000; seed++) {
    const input = sample(seed);
    for (const c of input.claims) {
      c.units %= 3;
      c.takes = c.takes.filter(([, amount]) => amount > 0);
    }
    for (const bill of [...input.supplies.noon, ...input.supplies.evening]) {
      if (bill[1]?.[1] === 0) bill.pop();
    }
    if (!compare(input)) throw new Error(`grant mismatch at seed ${seed}`);
  }
});
