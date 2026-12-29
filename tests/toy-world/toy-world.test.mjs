// The toy world must give the same game twice, and make nothing out of nothing.
import { describe, expect, it } from 'vitest';
import { B, F, G, S } from '../../tools/toy-world/figures.ts';
import { allMachines, careful, handsOff, KNOBS, schedule, selfish, TOPS } from '../../tools/toy-world/players.ts';
import { CELLS, copy, Dice, freshOrders, makeWorld, play, step } from '../../tools/toy-world/world.ts';

const sum = (a) => a.reduce((x, y) => x + y, 0);
const some = (a, first, by) => sum(Array.from({ length: S }, (_, i) => a[first + i * by]));
const wild = (seed) => { const d = new Dice(seed); return schedule(TOPS.map((top) => d.below(top))); };
const players = { careful: careful(), ordering: careful({ ...KNOBS, ask: 0, moves: 4, teachers: 6 }), selfish: selfish(), handsOff, allMachines, wild1: wild(1), wild2: wild(2), wild3: wild(3) };

/** What stands, lies, travels and lives. */
const count = (s) => ({
  people: sum(s.kids) + sum(s.adults) + sum(s.old),
  works: sum(s.W) + sum(s.site) + sum(s.coming),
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
});
