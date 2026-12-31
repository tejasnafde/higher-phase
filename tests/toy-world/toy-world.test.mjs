// The toy world must give the same game twice, and make nothing out of nothing.
import { describe, expect, it } from 'vitest';
import { B, F, G, S, variant } from '../../tools/toy-world/figures.ts';
import { allMachines, careful, handsOff, KNOBS, rule, schedule, selfish, tops } from '../../tools/toy-world/players.ts';
import { HABITS, minutes, report, seats } from '../../tools/toy-world/seats.ts';
import { yearly } from '../../tools/toy-world/yearly.ts';
import { CELLS, copy, Dice, freshOrders, makeWorld, play, step } from '../../tools/toy-world/world.ts';

const sum = (a) => a.reduce((x, y) => x + y, 0);
const some = (a, first, by) => sum(Array.from({ length: S }, (_, i) => a[first + i * by]));
const wild = (seed) => { const d = new Dice(seed); return schedule(tops().map((top) => d.below(top))); };
const players = { careful: careful(), ordering: careful({ ...KNOBS, ask: 0, moves: 4, teachers: 6 }), selfish: selfish(), handsOff, allMachines, wild1: wild(1), wild2: wild(2), wild3: wild(3) };

/** What stands, lies, travels and lives. */
const count = (s) => ({
  people: sum(s.kids) + sum(s.adults) + sum(s.old),
  works: sum(s.W) + sum(s.site) + sum(s.coming) + sum(s.idle),
  goods: Array.from({ length: G }, (_, g) => some(s.stock, g, G) + Array.from({ length: 4 }, (_, k) => some(s.goodsOut, k * S * G + g, G)).reduce((a, b) => a + b, 0)),
});

describe('the toy world', () => {
  it('plays the same game twice, and the same from a copy taken in the middle', () => {
    for (const p of Object.values(players)) {
      const w = makeWorld(3), a = play(w, p), b = play(makeWorld(3), p);
      expect(b.end.all$).toEqual(a.end.all$);
      const half = play(w, p, undefined, 70);
      expect(play(w, p, copy(half.end)).end.all$).toEqual(a.end.all$);
    }
  });

  it.each(Object.entries(players))('makes nothing from nothing: %s', (_name, player) => {
    for (const seed of [1, 2]) {
      const w = makeWorld(seed), s = copy(w.open), o = freshOrders(), was = count(s);
      while (s.t < 160) {
        player(s, o);
        step(s, w, o);
        const now = count(s);
        expect(now.people).toBe(was.people + s.born[0] - s.died[0]);
        expect(now.works).toBe(was.works + s.kitsMade[0] + s.unboxed[0] - sum(s.worn));
        now.goods.forEach((n, g) => expect(n).toBe(was.goods[g] + s.goodsMade[g] - s.goodsUsed[g]));
        expect(sum(s.coming)).toBe(sum(s.kitsOut) + sum(s.plantOut));
        expect(sum(s.teach)).toBe(sum(s.stayEnds));
        expect(sum(s.awayBack)).toBe(sum(s.stayEnds));
        for (const field of ['W', 'crew', 'site', 'stock', 'kids', 'adults', 'old', 'dirty', 'teach']) expect(Math.min(...s[field]), field).toBeGreaterThanOrEqual(0);
        for (let i = 0; i < S; i++) {
          expect(s.dirty[i]).toBeLessThanOrEqual(s.W[i * B + 5]);
          // The six groups, weighted by size, work the hours of their seat. Rounding may lose a few hundredths, never add them.
          let hours = 0;
          for (let c = 0; c < CELLS; c++) hours += s.cell[i * CELLS + c] * F.groupShare[i * 3 + (c >> 1)];
          expect(Math.abs(hours / 2000 - s.day[i])).toBeLessThan(4);
        }
      }
    }
  });

  it('throws the same blows at every player', () => {
    const w = makeWorld(5), before = w.rolls.slice();
    play(w, players.careful); play(w, handsOff);
    expect(w.rolls).toEqual(before);
    expect(makeWorld(5).open.all$).toEqual(w.open.all$);
  });

  it.each(['ways', 'differ', 'plant', 'spares', 'question'])('second round, balances with %s, and gives the same game twice', (name) => {
    variant[name] = 1;
    try {
      for (const p of [careful({ ...KNOBS, moves: 8 }), rule({ kind: 1, build: 100, learn: 20, govern: 24 }), wild(4), wild(5)]) {
        const w = makeWorld(4), s = copy(w.open), o = freshOrders(), was = count(s);
        while (s.t < 160) {
          p(s, o);
          step(s, w, o);
          const now = count(s);
          expect(now.people).toBe(was.people + s.born[0] - s.died[0]);
          expect(now.works).toBe(was.works + s.kitsMade[0] + s.unboxed[0] - sum(s.worn));
          now.goods.forEach((n, g) => expect(n).toBe(was.goods[g] + s.goodsMade[g] - s.goodsUsed[g]));
          expect(sum(s.coming)).toBe(sum(s.kitsOut) + sum(s.plantOut));
          expect(sum(s.spare$) + sum(s.spareComing)).toBe(s.sparesMade[0] - s.sparesUsed[0]);
          for (const field of ['W', 'crew', 'site', 'stock', 'idle', 'alt', 'coming', 'wind', 'dirty', 'spare$']) expect(Math.min(...s[field]), field).toBeGreaterThanOrEqual(0);
          for (let c = 0; c < S * B; c++) if (s.alt[c] > s.W[c]) throw new Error('more of one way than stands');
        }
        expect(play(makeWorld(4), p).end.all$).toEqual(s.all$);
        if (name === 'plant') expect(s.moved[0]).toBeGreaterThan(0);
        if (name === 'spares') expect(s.inTime[0]).toBeGreaterThan(0);
      }
    } finally { variant[name] = 0; }
  });

  it('seats ten: the same game twice, from true reports only where they are true, and nothing out of nothing', () => {
    variant.ways = variant.differ = variant.plant = 1;
    try {
      const w = makeWorld(4), ends = [];
      for (const table of [{}, { talk: 'all' }, { talk: 'two' }, { veteran: true }, { veteran: true, asks: true }]) {
        const p = seats(HABITS, table), s = copy(w.open), o = freshOrders(), was = count(s);
        Object.assign(minutes, { on: true, opened: 0, yes: 0, changed: 0, refused: 0, unheard: 0 });
        while (s.t < 160) {
          const before = s.all$.slice();
          p(s, o);
          expect(s.all$).toEqual(before); // a head may think, and may not touch the world
          step(s, w, o);
        }
        minutes.on = false;
        expect(minutes.opened).toBe(minutes.yes + minutes.changed + minutes.refused + minutes.unheard);
        expect(minutes.opened > 0).toBe(!!table.talk);
        expect(count(s).people).toBe(was.people + s.born[0] - s.died[0]);
        expect(count(s).works).toBe(was.works + s.kitsMade[0] + s.unboxed[0] - sum(s.worn));
        expect(play(w, p).end.all$).toEqual(s.all$);
        ends.push(s.all$.join());
      }
      expect(new Set(ends).size).toBe(ends.length);
      const past = [w.open], told = report(past, 0, 1), exact = report(past, 0, 1, true);
      expect(exact.all$).toEqual(w.open.all$);
      expect(told.W).not.toEqual(w.open.W);
      told.idle.forEach((n, c) => expect(n).toBeLessThanOrEqual(w.open.idle[c]));
    } finally { variant.ways = variant.differ = variant.plant = 0; }
  });

  it.each([['joint'], ['weighty'], ['joint', 'weighty']])('needs two hands for a removal: %s %s', (...names) => {
    const on = [...names, 'ways', 'differ', 'plant'];
    for (const n of on) variant[n] = 1;
    try {
      const w = makeWorld(4);
      for (const meet of [0, 1, 2, 3, 4]) for (const table of [{}, { talk: 'all' }, { veteran: true, asks: true }]) {
        const p = seats({ ...HABITS, meet }, table), s = copy(w.open), o = freshOrders(), was = count(s);
        while (s.t < 160) {
          p(s, o); step(s, w, o);
          const now = count(s);
          expect(now.works).toBe(was.works + s.kitsMade[0] + s.unboxed[0] - sum(s.worn));
          expect(sum(s.coming)).toBe(sum(s.kitsOut) + sum(s.plantOut));
          expect(Math.min(...s.idle, ...s.owe, ...s.coming)).toBeGreaterThanOrEqual(0);
        }
        expect(play(w, p).end.all$).toEqual(s.all$);
      }
      // one removal, once with ground ready and once without
      const from = Array.from({ length: S }, (_, i) => i).sort((a, b) => w.open.idle[b * B] - w.open.idle[a * B])[0];
      const send = (ready) => {
        const s = copy(w.open), o = freshOrders(), to = Array.from({ length: S }, (_, i) => i).filter((i) => i !== from).sort((a, b) => s.cover[a * B] - s.cover[b * B])[0];
        s.trust.fill(600); s.guard.fill(0); o.hours.fill(100); o.ask = 1; s.hours.fill(100);
        o.moves.push(from, to, 0, 4); if (ready) o.ready.push(to, from, variant.weighty ? F.lot : 4, 1);
        step(s, w, o); return s;
      };
      const good = send(true), bad = send(false);
      expect(good.moved[0]).toBeGreaterThan(0);
      expect(good.rained[0]).toBe(0);
      if (variant.joint) { expect(bad.rained[0]).toBeGreaterThan(0); expect(bad.moved[0]).toBeLessThan(good.moved[0]); } else expect(bad.moved[0]).toBe(good.moved[0]);
    } finally { for (const n of on) variant[n] = 0; }
  });

  it('a plan by years sends what is written for that year', () => {
    const plan = tops().map(() => 0), row = [...plan, ...new Array(40 * 32).fill(0)], o = freshOrders(), s = copy(makeWorld(1).open);
    row.splice(plan.length + 7 * 32, 4, 1, 2, 3, 4);
    s.t = 27; yearly(row)(s, o); expect(o.moves).toEqual([]);
    s.t = 28; yearly(row)(s, o); expect(o.moves).toEqual([1, 2, 3, 4]);
  });
});
