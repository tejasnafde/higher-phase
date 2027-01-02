// The four places played from a script (ENGINE.md section 8), and the sums that must close in every round (9.2).
import { describe, expect, it } from 'vitest';
import { at, type Block, col, cols, copyOf, SPANS } from '../../src/engine/block';
import { DAY, KINDS } from '../../src/engine/data';
import { type Campaign, createCampaign, type Part } from '../../src/engine/index';
import { PLAY, SIZE, SYSTEMS, TABLES } from '../../src/engine/layout';
import { restored } from '../../src/engine/save';
import { begin, step } from '../../src/engine/turn';
import { buildWorld } from '../../src/engine/world';
import { alone, careful, careless, measure, type Plan, play, PLACES, realWindow } from './plans';

const { A, C, G, Q, W } = SIZE;
const AGE = col('age', 'persons at home here, each once'), LIVING = col('living', 'persons at home in this quarter'), CREW = col('crew', 'persons by their one main trade');
const LIVES = cols('move', 'born, died this round'), USE = cols('use', 'minutes: works, field, building, mending, home, care, journey, guard, learning, governing, rest');
const RUN = col('lot', 'lines running'), SHUT = col('lot', 'lines shut'), STANDS = col('standing', 'lines that stand here'), MADE = cols('ledger', 'opened, made, used, eaten, spoiled, lost, salvaged, on the way')[1]!, RAN = col('ran', 'line-days run');
const HOMES = cols('home', 'persons in sound, poor, endangered homes, and empty places'), RESERVED = col('track', 'trips reserved'), LEFT = col('track', 'trips left');

/** The block as it stands. The picture of a save is taken at the opening, so a fresh save and its turns since are not needed: a run is read straight. */
const peopleOf = (block: Block, r: number): number => { let n = 0; for (let i = 0; i < C * A; i++) n += at(block, AGE, r * C * A + i); return n; };

/** Every sum of 9.2 that the block alone can show. The ledger of goods stops the engine by itself. */
function sums(block: Block, before: readonly number[], round: number): number[] {
  const now: number[] = [];
  PLACES.forEach((name, r) => {
    const people = peopleOf(block, r), say = `${name}, round ${round}`;
    now.push(people);
    expect(Array.from({ length: Q }, (_, q) => at(block, LIVING, r * Q + q)).reduce((a, b) => a + b, 0), `${say}: quarters`).toBe(people);
    expect([0, 1].reduce((n, land) => n + HOMES.slice(0, 3).reduce((m, c) => m + at(block, c, r * 2 + land), 0), 0), `${say}: homes`).toBe(people);
    for (let g = 0; g < C; g++) [[15, 25], [25, 50], [50, 65]].forEach(([from, to], band) => {
      let adults = 0, trades = 0;
      for (let age = from!; age < to!; age++) adults += at(block, AGE, (r * C + g) * A + age);
      for (let k = 0; k < W; k++) trades += at(block, CREW, ((r * W + k) * C + g) * 4 + band);
      expect(trades, `${say}: trades of group ${g}, band ${band}`).toBeLessThanOrEqual(adults);
    });
    for (let k = 0; k < W; k++) {
      let lots = 0, stands = 0;
      for (let p = 0; p < 8; p++) lots += at(block, RUN, (r * W + k) * 8 + p) + at(block, SHUT, (r * W + k) * 8 + p);
      for (let q = 0; q < Q; q++) stands += at(block, STANDS, (r * Q + q) * W + k);
      expect(lots, `${say}: ${KINDS[k]!.name} in lots and on the ground`).toBe(stands);
    }
  });
  // People move between places, so the sum is over all of them.
  const born = PLACES.reduce((n, _, r) => n + at(block, LIVES[0]!, r), 0), died = PLACES.reduce((n, _, r) => n + at(block, LIVES[1]!, r), 0), all = (list: readonly number[]) => list.reduce((a, b) => a + b, 0);
  expect(all(now), `round ${round}: last round and born less died`).toBe(all(before) + born - died);
  // Recipes: what was made is what ran, times the recipe. Grain comes from the fields.
  for (let good = 1; good < G; good++) {
    let made = 0;
    PLACES.forEach((_, r) => KINDS.forEach((k, kind) => { for (const [g, kg] of k.makes ?? []) if (g === good) made += at(block, RAN, r * W + kind) * kg; }));
    expect(at(block, MADE, good), `round ${round}: good ${good} made`).toBe(made);
  }
  for (let e = 0; e < 4; e++) expect(at(block, RESERVED, e), `round ${round}: trips of stretch ${e} that were paid for and never left`).toBe(at(block, LEFT, e));
  return now;
}

/** Plays a plan and looks into the block after every closing. */
function watched(plan: Plan, seed: number, each: (block: Block, round: number) => void, rounds = 16): Campaign {
  const world = buildWorld(realWindow());
  return play(plan, seed, rounds, { each: (s, round) => each(blockOf(s, world, seed), round) }).sim;
}
/** A save is the last picture and the turns since. Played again they give the block. */
function blockOf(sim: Campaign, world: ReturnType<typeof buildWorld>, seed: number): Block {
  return restored(begin(world, seed, () => []), sim.snapshot()).game.block;
}

describe('grain for Mumbai on open ground', () => {
  it('every sum closes in 16 rounds on 20 seeds, whoever plays', () => {
    for (let seed = 1; seed <= 20; seed++) {
      let before: number[] = PLACES.map((_, r) => buildWorld(realWindow()).regions[r]!.people);
      watched([careful, alone, careless][seed % 3]!, seed, (block, round) => { before = sums(block, before, round); });
    }
  }, 240_000);

  // The script was tuned on seeds 1 to 8, so it is judged on 9 to 24. Tune on the first and never on these.
  // The bar is a share and no count of minutes: councils by themselves shorten the day in four years, and who leads well must add a quarter to that, or a
  // player could as well have looked on. It was set when the gain on these seeds was known (12.2 minutes in the mean, where a quarter was about 9; 11.2 and 8 since who cannot get to work no longer runs it), so it
  // guards against the plan getting worse. It does not prove the size of the gain. That the plan is better on every seed is asked apart.
  it('kitchens first adds a quarter to what councils alone win of the day, and is better on every seed; who orders about is worse', () => {
    const gains: number[] = [], own: number[] = [];
    for (let seed = 9; seed <= 24; seed++) {
      const first: ReturnType<typeof measure>[] = [], [good, councils, poor] = ([careful, alone, careless] as const).map((plan, i) => measure(play(plan, seed, 16, { each: (sim, round) => { if (i === 1 && round === 0) first.push(measure(sim)); } }).sim)) as [ReturnType<typeof measure>, ReturnType<typeof measure>, ReturnType<typeof measure>];
      gains.push(councils.day - good.day);
      own.push(first[0]!.day - councils.day);
      expect(good.day, `seed ${seed}`).toBeLessThan(councils.day);
      expect(councils.day, `seed ${seed}`).toBeLessThan(poor.day - 25);
      expect(good.travel, `seed ${seed}: mean minutes one way`).toBeLessThan(first[0]!.travel);
      expect(good.over, `seed ${seed}: over the mark`).toBeLessThan(Math.min(first[0]!.over - 1, councils.over));
      expect(good.trust, `seed ${seed}`).toBeGreaterThan(councils.trust);
      expect(poor.trust, `seed ${seed}`).toBeLessThan(50);
    }
    const mean = (list: number[]) => list.reduce((a, b) => a + b, 0) / list.length;
    expect(mean(gains), `minutes won, by seed: ${gains.map((x) => x.toFixed(1)).join(' ')}`).toBeGreaterThan(mean(own) / 4);
  }, 300_000);
});

describe('two peers', () => {
  it('have equal hashes in every turn, and after a save in the middle', () => {
    const a = createCampaign(realWindow(), 5), b = createCampaign(realWindow(), 5), c = createCampaign(realWindow(), 5);
    let n = 0;
    for (let round = 0; round < 6; round++) {
      const turn = (acts: Parameters<Campaign['step']>[0]) => { const e = a.step(acts); expect(b.step(JSON.parse(JSON.stringify(acts)) as typeof acts)).toEqual(e); expect(b.hash()).toBe(a.hash()); };
      turn([]);
      const acts = careful(a, round).flatMap((list, seat) => list.map((part) => ({ seat, n: n++, parts: [part] })));
      turn(acts.slice().reverse());
      if (round >= 3) { c.restore(a.snapshot()); expect(c.hash()).toBe(a.hash()); }
      turn([0, 1, 2, 3].map((seat) => ({ seat, n: n++, parts: [{ type: 'ready' as const, on: true }] })));
      while (a.state.next === 'play') turn([]);
      turn([]);
    }
    // The one that was opened from a save goes on to the same end.
    c.restore(a.snapshot());
    for (let round = 6; round < 9; round++) for (const sim of [a, c]) {
      sim.step([]);
      sim.step([...careful(sim, round).flatMap((list, seat) => list.map((part, i) => ({ seat, n: 10_000 + round * 1000 + seat * 200 + i, parts: [part] }))), ...[0, 1, 2, 3].map((seat) => ({ seat, n: 20_000 + round * 10 + seat, parts: [{ type: 'ready' as const, on: true }] }))]);
      while (sim.state.next === 'play') sim.step([]);
      sim.step([]);
    }
    expect(c.hash()).toBe(a.hash());
  }, 120_000);
});

describe('one writer for each table', () => {
  it('a system writes its own tables and no others, and the eleven uses are all the minutes there are', () => {
    const owner = new Map(TABLES.map((x) => [x[0], x[1]])), ids = Object.fromEntries(Object.entries(SYSTEMS).map(([id, name]) => [name, id])) as Record<string, string>;
    // Stores books goods wherever they stand. A way that washes out gives back what was promised to its loads. The frame keeps the lists of free rows.
    const MAY: Record<string, string[]> = { S: ['project', 'power'], T: ['stock'] };
    const open: { name: string; cells: Int32Array }[] = [], wrong = new Set<string>();
    let block: Block | null = null, counted = 0;
    const probe = {
      begin(name: string) { if (block) open.push({ name, cells: copyOf(block).cells }); },
      end(name: string) {
        const last = open.pop(), id = ids[name];
        if (!block || !last || !id) return;
        if (id === 'H') PLACES.forEach((place, r) => { for (let g = 0; g < C; g++) {
          let adults = 0;
          for (let age = DAY.grown; age < A; age++) adults += at(block!, AGE, (r * C + g) * A + age);
          expect(USE.reduce((m, c) => m + at(block!, c, r * C + g), 0), `${place}, group ${g}: the eleven uses`).toBe(adults * 90 * DAY.awake);
          counted++;
        } });
        for (const s of SPANS) {
          if (s.table === 'head' || owner.get(s.table) === id || MAY[id]?.includes(s.table)) continue;
          for (let i = s.from; i < s.from + s.cells; i++) if (block.cells[i] !== last.cells[i]) { wrong.add(`${name} writes ${s.table}`); break; }
        }
      },
    };
    const run = begin(buildWorld(realWindow()), 4, () => [], probe);
    block = run.game.block;
    let n = 0;
    for (let turn = 0; turn < 48; turn++) {
      const next = at(run.game.block, col('head', 'next turn (close, open, play)'), 0);
      // Extra shifts by order from the start, so that the longest days are among those counted.
      const more = (seat: number): Part[] => (turn < 4 ? [2, 19, 21].map((kind) => ({ type: 'run', at: PLACES[seat]!, kind, run: 'more', order: true })) : []);
      step(run, next === 2 ? [0, 1, 2, 3].flatMap((seat) => [...more(seat), { type: 'ready' as const, on: true }].map((part) => ({ seat, n: n++, parts: [part] }))) : []);
    }
    expect(counted).toBeGreaterThan(4 * C * 3);
    expect([...wrong]).toEqual([]);
    expect(PLAY.length).toBeGreaterThan(20);
  }, 60_000);
});
